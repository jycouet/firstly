import { mount, tick, unmount } from 'svelte'
import { afterEach, describe, expect, expectTypeOf, it, vi } from 'vitest'

import { dialog, type DialogClose, type DialogResult } from './dialog.svelte'
import DialogOpenTest from './DialogOpenTest.svelte'
import FF_DialogManager from './FF_DialogManager.svelte'

// The store only stores the body/component reference; it never renders here, so a
// no-op snippet/component reference is enough for store-level assertions.
const noopSnippet = (() => {}) as unknown as import('svelte').Snippet<[DialogClose<any>]>

afterEach(() => dialog.closeAll())

describe('dialog.show (render union)', () => {
	it('queues a snippet item and resolves with its result', async () => {
		const p = dialog.show<{ name: string }>(noopSnippet)
		expect(dialog.list.length).toBe(1)
		const item = dialog.list[0]
		expect(item.render.kind).toBe('snippet')

		dialog._close(item.id, { ok: true, data: { name: 'Ada' } })
		await expect(p).resolves.toEqual({ ok: true, data: { name: 'Ada' } })
		expect(dialog.list.length).toBe(0)
	})
})

describe('dialog.open (component)', () => {
	it('queues a component item with its props and resolves typed data', async () => {
		const p = dialog.open(DialogOpenTest, { props: { label: 'Hi' } })
		expect(dialog.list.length).toBe(1)
		const item = dialog.list[0]
		expect(item.render.kind).toBe('component')
		if (item.render.kind === 'component') {
			expect(item.render.component).toBe(DialogOpenTest)
			expect(item.render.props).toEqual({ label: 'Hi' })
		}

		dialog._close(item.id, { ok: true, data: 7 })
		await expect(p).resolves.toEqual({ ok: true, data: 7 })
		expect(dialog.list.length).toBe(0)
	})

	it('props is optional and defaults to {}', () => {
		dialog.open(DialogOpenTest)
		const item = dialog.list[0]
		if (item.render.kind === 'component') expect(item.render.props).toEqual({})
	})

	it('resolves { ok: false } on dismiss', async () => {
		const p = dialog.open(DialogOpenTest, { props: { label: 'x' } })
		await dialog.requestClose(dialog.list[0].id)
		await expect(p).resolves.toEqual({ ok: false })
	})

	it('infers the result type from the component close prop', () => {
		expectTypeOf(dialog.open(DialogOpenTest, { props: { label: 'x' } })).resolves.toEqualTypeOf<
			DialogResult<number>
		>()
	})

	it('Esc closes only the topmost layer and focus walks back', async () => {
		const host = document.createElement('div')
		document.body.appendChild(host)
		const trigger = document.createElement('button')
		document.body.appendChild(trigger)
		trigger.focus()
		const app = mount(FF_DialogManager, { target: host })
		const esc = () =>
			document.activeElement?.dispatchEvent(
				new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }),
			)
		try {
			const outer = dialog.open(DialogOpenTest, { props: { label: 'Outer' } })
			await vi.waitFor(() => expect(document.activeElement?.closest('[role="dialog"]')).toBeTruthy())
			const inner = dialog.confirm('Sure?')
			await vi.waitFor(() =>
				expect(document.activeElement?.closest('[role="alertdialog"]')).toBeTruthy(),
			)

			esc()
			await expect(inner).resolves.toEqual({ ok: false })
			expect(dialog.list.length).toBe(1)
			await vi.waitFor(() => expect(document.activeElement?.closest('[role="dialog"]')).toBeTruthy())

			esc()
			await expect(outer).resolves.toEqual({ ok: false })
			await vi.waitFor(() => expect(document.activeElement).toBe(trigger))
		} finally {
			unmount(app)
			host.remove()
			trigger.remove()
		}
	})

	it('renders the component through the manager and resolves on its button', async () => {
		const host = document.createElement('div')
		document.body.appendChild(host)
		const app = mount(FF_DialogManager, { target: host })
		try {
			const p = dialog.open(DialogOpenTest, { props: { label: 'Mounted' } })
			await tick()
			expect(document.querySelector('[data-testid="open-label"]')?.textContent).toBe('Mounted')
			;(document.querySelector('[data-testid="open-ok"]') as HTMLButtonElement).click()
			await expect(p).resolves.toEqual({ ok: true, data: 7 })
		} finally {
			unmount(app)
			host.remove()
		}
	})
})

describe('dialog.confirmDelete', () => {
	it('queues a destructive confirm carrying the topic', async () => {
		const p = dialog.confirmDelete('Invoice 12')
		const c = dialog.confirmList[0]
		expect(c.delete).toEqual({ topic: 'Invoice 12' })
		expect(c.danger).toBe(true)
		expect(c.message).toBeUndefined()
		dialog._resolveConfirm(c.id, true)
		await expect(p).resolves.toEqual({ ok: true, data: undefined })
	})

	it('cancels with the focused ✕, no cancel button', async () => {
		const host = document.createElement('div')
		document.body.appendChild(host)
		const app = mount(FF_DialogManager, { target: host })
		const box = () => document.querySelector('[role="alertdialog"]')
		try {
			const p = dialog.confirmDelete('Invoice 12')
			await vi.waitFor(() => expect(document.activeElement?.getAttribute('aria-label')).toBe('Cancel'))
			expect(Array.from(box()!.querySelectorAll('button'), (b) => b.textContent?.trim())).toEqual([
				'✕',
				'Delete',
			])
			;(document.activeElement as HTMLButtonElement).click()
			await expect(p).resolves.toEqual({ ok: false })
		} finally {
			unmount(app)
			host.remove()
		}
	})

	it('renders the built-in delete labels, call-site ones win', async () => {
		const host = document.createElement('div')
		document.body.appendChild(host)
		const app = mount(FF_DialogManager, { target: host })
		const box = () => document.querySelector('[role="alertdialog"]')
		const buttons = () => Array.from(box()!.querySelectorAll('button'), (b) => b.textContent?.trim())
		try {
			const p = dialog.confirmDelete('Invoice 12')
			await vi.waitFor(() => expect(box()?.textContent).toContain('Delete Invoice 12?'))
			expect(buttons()).toContain('Delete')
			dialog._resolveConfirm(dialog.confirmList[0].id, false)
			await expect(p).resolves.toEqual({ ok: false })

			void dialog.confirmDelete(null, { message: 'Remove it?', confirmLabel: 'Remove' })
			await vi.waitFor(() => expect(box()?.textContent).toContain('Remove it?'))
			expect(buttons()).toContain('Remove')
		} finally {
			unmount(app)
			host.remove()
		}
	})
})

describe('titled dialog', () => {
	const withManager = async (run: () => Promise<void>) => {
		const host = document.createElement('div')
		document.body.appendChild(host)
		const app = mount(FF_DialogManager, { target: host })
		try {
			await run()
		} finally {
			unmount(app)
			host.remove()
		}
	}
	const box = () => document.querySelector('[role="dialog"]')
	const titleText = () =>
		document.getElementById(box()!.getAttribute('aria-labelledby')!)?.textContent?.trim()

	it('names the dialog after its title, the body still takes the initial focus', () =>
		withManager(async () => {
			void dialog.open(DialogOpenTest, {
				props: { label: 'x' },
				title: { caption: 'Invoice 12', href: '/invoices/12' },
			})
			await vi.waitFor(() => expect(document.activeElement?.textContent).toBe('ok'))
			expect(titleText()).toBe('Invoice 12')
			expect(box()!.querySelector('a')?.getAttribute('href')).toBe('/invoices/12')
		}))

	it('resolves a message function title', () =>
		withManager(async () => {
			void dialog.open(DialogOpenTest, { props: { label: 'x' }, title: () => 'Hello' })
			await vi.waitFor(() => expect(titleText()).toBe('Hello'))
		}))

	it('puts the body actions on the title line', () =>
		withManager(async () => {
			void dialog.open(DialogOpenTest, { props: { label: 'x', withAction: true }, title: 'T' })
			await vi.waitFor(() =>
				expect(document.querySelector('[data-testid="title-action"]')).toBeTruthy(),
			)
			const line = document.querySelector('[data-testid="title-action"]')!.parentElement!
			expect(line.textContent).toContain('T')
			expect(line.contains(document.querySelector('[data-testid="open-label"]'))).toBe(false)
		}))

	it('remove closes once it succeeds, without asking allowClose', () =>
		withManager(async () => {
			let gone = false
			const allowClose = vi.fn(() => false)
			const p = dialog.open(DialogOpenTest, {
				props: { label: 'x' },
				allowClose,
				remove: async () => gone,
			})
			const del = () => box()?.querySelector<HTMLButtonElement>('button[aria-label="Delete"]')
			await vi.waitFor(() => expect(del()).toBeTruthy())

			del()!.click()
			await tick()
			expect(dialog.list.length).toBe(1)

			gone = true
			del()!.click()
			await expect(p).resolves.toEqual({ ok: false })
			expect(allowClose).not.toHaveBeenCalled()
		}))

	it('FF_DialogActions: save submits the form, cancel dismisses', () =>
		withManager(async () => {
			const formButtons = () => [...(box()?.querySelectorAll<HTMLButtonElement>('form button') ?? [])]
			const saved = dialog.open(DialogOpenTest, { props: { label: 'x', withForm: true } })
			await vi.waitFor(() => expect(formButtons().length).toBe(2))
			expect(formButtons().map((b) => b.textContent?.trim())).toEqual(['Cancel', 'Save'])
			formButtons()[1].click()
			await expect(saved).resolves.toEqual({ ok: true, data: 8 })

			await vi.waitFor(() => expect(box()).toBeNull())
			const cancelled = dialog.open(DialogOpenTest, { props: { label: 'y', withForm: true } })
			await vi.waitFor(() => expect(formButtons().length).toBe(2))
			formButtons()[0].click()
			await expect(cancelled).resolves.toEqual({ ok: false })
		}))
})
