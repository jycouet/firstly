import { mount, unmount } from 'svelte'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { userEvent } from 'vitest/browser'

import FF_Menu from './FF_Menu.svelte'
import FF_Select from './FF_Select.svelte'

const fruits = [
	{ id: 'apple', caption: 'Apple' },
	{ id: 'banana', caption: 'Banana' },
	{ id: 'cherry', caption: 'Cherry' },
]

let cleanup: (() => void) | undefined
afterEach(() => {
	cleanup?.()
	cleanup = undefined
})

const render = (component: any, props: Record<string, unknown>) => {
	const target = document.createElement('div')
	document.body.appendChild(target)
	const app = mount(component, { target, props })
	cleanup = () => {
		unmount(app)
		target.remove()
	}
	return target
}

// Filtered-out options stay in the page, hidden.
const option = (name: string) =>
	[...document.querySelectorAll<HTMLElement>('[role="option"]:not([hidden])')].find((o) =>
		o.textContent?.includes(name),
	)

describe('FF_Select', () => {
	it('single: typing filters and choosing sets the value', async () => {
		const onValueChange = vi.fn()
		const target = render(FF_Select, { items: fruits, onValueChange, 'aria-label': 'Fruit' })
		const input = target.querySelector('input')!

		await userEvent.click(input)
		await userEvent.type(input, 'ban')
		await vi.waitFor(() => expect(option('Banana')).toBeTruthy())
		expect(option('Apple')).toBeFalsy()

		await userEvent.click(option('Banana')!)
		expect(onValueChange).toHaveBeenLastCalledWith('banana')
		await vi.waitFor(() => expect(input.value).toBe('Banana'))
	})

	it('multiple: the list toggles, the input sums up the selection', async () => {
		const onValueChange = vi.fn()
		const target = render(FF_Select, {
			items: fruits,
			multiple: true,
			value: ['apple'],
			onValueChange,
			'aria-label': 'Fruits',
		})
		const input = target.querySelector('input')!
		await vi.waitFor(() => expect(input.placeholder).toBe('Apple'))

		await userEvent.click(input)
		await vi.waitFor(() => expect(option('Cherry')).toBeTruthy())
		await userEvent.click(option('Cherry')!)
		expect(onValueChange).toHaveBeenLastCalledWith(['apple', 'cherry'])
		await vi.waitFor(() => expect(input.placeholder).toBe('Apple, Cherry'))

		await userEvent.click(option('Apple')!)
		expect(onValueChange).toHaveBeenLastCalledWith(['cherry'])
	})

	it('multiple: a narrow input shows what fits, then +N', async () => {
		const target = render(FF_Select, {
			items: fruits,
			multiple: true,
			value: ['apple', 'banana', 'cherry'],
			'aria-label': 'Fruits',
		})
		const input = target.querySelector('input')!
		// No Tailwind in specs: size the input itself.
		input.style.width = '5rem'
		await vi.waitFor(() => expect(input.placeholder).toMatch(/^Apple.* \+\d$/))
		expect(input.title).toBe('Apple, Banana, Cherry')
	})

	it('loadOptions: searches the server with the typed query', async () => {
		const loadOptions = vi.fn(async (q: string) =>
			fruits.filter((f) => f.caption.toLowerCase().includes(q.toLowerCase())),
		)
		const target = render(FF_Select, { loadOptions, 'aria-label': 'Fruit' })
		const input = target.querySelector('input')!

		await userEvent.click(input)
		await userEvent.type(input, 'ch')
		await vi.waitFor(() => expect(loadOptions).toHaveBeenLastCalledWith('ch'))
		await vi.waitFor(() => expect(option('Cherry')).toBeTruthy())
		expect(option('Apple')).toBeFalsy()
	})

	it('loadOptions: a preset value shows its caption once loaded', async () => {
		const loadOptions = async () => {
			await new Promise((r) => setTimeout(r, 20))
			return fruits
		}
		const target = render(FF_Select, { loadOptions, value: 'banana', 'aria-label': 'Fruit' })

		await vi.waitFor(() => expect(target.querySelector('input')!.value).toBe('Banana'))
	})

	it('loadOptions: a preset selection shows its captions once loaded', async () => {
		const loadOptions = async () => {
			await new Promise((r) => setTimeout(r, 20))
			return fruits
		}
		const target = render(FF_Select, {
			loadOptions,
			multiple: true,
			value: ['apple', 'cherry'],
			'aria-label': 'Fruits',
		})

		await vi.waitFor(() => expect(target.querySelector('input')!.placeholder).toBe('Apple, Cherry'))
	})

	it('onCreate: selects the returned item', async () => {
		const onValueChange = vi.fn()
		const onCreate = vi.fn((q: string) => ({ id: 'kiwi', caption: q }))
		const target = render(FF_Select, {
			items: fruits,
			onCreate,
			onValueChange,
			'aria-label': 'Fruit',
		})
		const input = target.querySelector('input')!

		await userEvent.click(input)
		await userEvent.type(input, 'Kiwi')
		await userEvent.keyboard('{Enter}')
		await vi.waitFor(() => expect(onCreate).toHaveBeenCalledWith('Kiwi'))
		await vi.waitFor(() => expect(onValueChange).toHaveBeenLastCalledWith('kiwi'))
	})
})

describe('FF_Menu', () => {
	it('runs the chosen item and renders links as anchors', async () => {
		const onSelect = vi.fn()
		const { createRawSnippet } = await import('svelte')
		const target = render(FF_Menu, {
			'aria-label': 'Actions',
			items: [{ caption: 'Rename', onSelect }, 'separator', { caption: 'Docs', href: '/docs' }],
			children: createRawSnippet(() => ({ render: () => '<span>⋯</span>' })),
		})

		await userEvent.click(target.querySelector('[aria-label="Actions"]')!)
		await vi.waitFor(() => expect(document.querySelector('[role="menu"]')).toBeTruthy())
		expect(document.querySelector<HTMLAnchorElement>('[role="menuitem"][href="/docs"]')).toBeTruthy()

		const rename = [...document.querySelectorAll<HTMLElement>('[role="menuitem"]')].find((i) =>
			i.textContent?.includes('Rename'),
		)!
		await userEvent.click(rename)
		expect(onSelect).toHaveBeenCalledOnce()
	})

	it('shows the hint of an item', async () => {
		const { createRawSnippet } = await import('svelte')
		const target = render(FF_Menu, {
			'aria-label': 'Actions',
			items: [{ caption: 'Archive', disabled: true, hint: 'Admins only' }],
			children: createRawSnippet(() => ({ render: () => '<span>⋯</span>' })),
		})

		await userEvent.click(target.querySelector('[aria-label="Actions"]')!)
		await vi.waitFor(() => expect(document.querySelector('[role="menu"]')).toBeTruthy())
		expect(document.querySelector('[role="menuitem"]')?.textContent).toContain('Admins only')
	})
})
