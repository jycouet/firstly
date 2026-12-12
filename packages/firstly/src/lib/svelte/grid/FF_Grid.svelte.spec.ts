import { createRawSnippet, mount, unmount } from 'svelte'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { userEvent } from 'vitest/browser'

import { Entity, Fields, InMemoryDataProvider, Relations, remult, repo } from 'remult'

import { FF_Entity } from '../../core/FF_Entity.js'
import { dialog } from '../dialog.svelte.js'
import GridConfig from './_test/GridConfig.svelte'
import FF_Grid from './FF_Grid.svelte'

const REGEX_FRUIT = /^the fruit (Kiwi|Mango)$/

@Entity('ffg_owner', { allowApiCrud: true })
class Owner {
	@Fields.id() id = ''
	@Fields.string() name = ''
}

@Entity('ffg_folder', { allowApiCrud: true, allowApiInsert: false })
class Folder {
	@Fields.id() id = ''
	@Fields.string() name = ''
}

@Entity('ffg_row', { allowApiCrud: true })
class Row {
	@Fields.id() id = ''
	@Fields.string() name = ''
	@Fields.boolean() done = false
	@Fields.number() size = 0
	@Fields.string({ includeInApi: false }) secret = ''
	@Fields.string() ownerId = ''
	@Relations.toOne<Row, Owner>(() => Owner, 'ownerId') owner?: Owner
}

@FF_Entity<Chore>('ffg_chore', {
	allowApiCrud: true,
	filters: {
		// nobody's chores are on the "no" side
		mine: {
			caption: 'Mine',
			where: (on) =>
				on ? { ownerId: 'me' } : { $or: [{ ownerId: { $ne: 'me' } }, { ownerId: null }] },
		},
	},
})
class Chore {
	@Fields.id() id = ''
	@Fields.string() name = ''
	@Fields.string({ allowNull: true }) ownerId: string | null = null
}

@Entity('ffg_visit', { allowApiCrud: true })
class Visit {
	@Fields.id() id = ''
	@Fields.date() a = new Date()
	@Fields.date() b = new Date()
	@Fields.date() c = new Date()
	@Fields.date() d = new Date()
	@Fields.date() e = new Date()
	@Fields.date() f = new Date()
}

const PAUSE_MS = 450

let target: HTMLElement
let shown: Record<string, unknown> | undefined

beforeEach(() => {
	remult.dataProvider = new InMemoryDataProvider()
	localStorage.clear()
})
afterEach(() => {
	if (shown) void unmount(shown)
	shown = undefined
	target?.remove()
})

const settled = () =>
	vi.waitFor(() => expect(target.querySelector('tbody tr.row, tbody tr.none')).not.toBeNull())

const grid = async (props: Record<string, unknown>) => {
	target = document.createElement('div')
	document.body.appendChild(target)
	shown = mount(FF_Grid, { target, props: { entity: Row, ...props } as never })
	await settled()
}
const configured = async (config: Record<string, unknown>, props: Record<string, unknown>) => {
	target = document.createElement('div')
	document.body.appendChild(target)
	shown = mount(GridConfig, { target, props: { config, grid: { entity: Row, ...props } } as never })
	await settled()
}

const rows = () => target.querySelectorAll('tbody tr.row')
const type = (input: HTMLInputElement, text: string) => {
	input.value = text
	input.dispatchEvent(new Event('input', { bubbles: true }))
}
const searchBox = () => target.querySelector<HTMLInputElement>('input[type="search"]')
const slotLabels = () => Array.from(target.querySelectorAll('.sl'), (s) => s.textContent?.trim())
const seed = () =>
	repo(Row).insert([
		{ name: 'Kiwi', done: true, size: 2 },
		{ name: 'Mango', done: false, size: 5 },
	])
const rowOf = (name: string) =>
	[...rows()].find((r) => r.textContent?.includes(name)) as HTMLTableRowElement
const firstDataPad = (name: string) =>
	parseFloat(getComputedStyle(rowOf(name).querySelector('td:not(.act)')!).paddingLeft)
/** Opens a menu by its trigger and picks the item of that caption. */
const pick = async (trigger: Element, caption: string) => {
	await userEvent.click(trigger)
	const item = await vi.waitFor(() => {
		const found = [...document.querySelectorAll<HTMLElement>('[role="menuitem"]')].find((i) =>
			i.textContent?.includes(caption),
		)
		expect(found).toBeTruthy()
		return found!
	})
	await userEvent.click(item)
}

describe('FF_Grid', () => {
	it('renders the default columns of an entity without hub or cells', async () => {
		await seed()
		await grid({})
		await vi.waitFor(() => expect(rows().length).toBe(2))
		const heads = Array.from(target.querySelectorAll('thead th'), (t) => t.textContent?.trim())
		expect(heads).toEqual(expect.arrayContaining(['Name', 'Done', 'Size']))
	})

	it('hides the bar and is compact when nothing feeds the bar', async () => {
		await seed()
		await grid({})
		expect(searchBox()).toBeNull()
		expect(target.querySelector('[role="group"]')).toBeNull()
		expect(target.querySelector('.gv.dense')).not.toBeNull()
	})

	it('shows the bar with searchFields and narrows on what is typed', async () => {
		await seed()
		await grid({ searchFields: ['name'] })
		expect(target.querySelector('.gv.dense')).toBeNull()
		type(searchBox()!, 'man')
		await vi.waitFor(() => expect(rows().length).toBe(1))
		expect(rows()[0].textContent).toContain('Mango')
	})

	it('keeps its bar when a search finds nothing in a grid that hides when empty', async () => {
		await seed()
		await grid({ searchFields: ['name'], hideIfNoData: true })
		type(searchBox()!, 'zzz')
		await vi.waitFor(() => expect(rows().length).toBe(0))
		expect(target.querySelector('.gv.gone')).toBeNull()
	})

	it('hides when it has no row and nothing narrows it', async () => {
		await grid({ searchFields: ['name'], hideIfNoData: true })
		expect(target.querySelector('.gv.gone')).not.toBeNull()
	})

	it('offers its views in the bar when it has no filter field', async () => {
		await seed()
		await grid({ searchFields: ['name'], views: [{ id: 'k', name: 'Kiwis', search: 'kiwi' }] })
		expect(target.querySelector('[aria-label="Views and favourites"]')).not.toBeNull()
		expect(target.querySelector('[aria-label="All filters"]')).toBeNull()
	})

	it('opens on a store that holds something else', async () => {
		await seed()
		localStorage.setItem('ff.grid:-:ffg_row', JSON.stringify({ pinned: 3, views: {} }))
		await grid({ filters: ['done'] })
		expect(rows().length).toBe(2)
	})

	it('opens on a kept view whose values do not parse', async () => {
		await seed()
		const views = [{ id: 'u1', name: 'Mine', values: { done: { set: 'junk' }, size: { min: 'x' } } }]
		localStorage.setItem('ff.grid:-:ffg_row', JSON.stringify({ views }))
		await grid({ filters: ['done', 'size'], view: 'u1' })
		expect(rows().length).toBe(2)
	})

	it('says the first sort only with aria-sort', async () => {
		await seed()
		await grid({ orderBy: { name: 'asc', size: 'desc' } })
		expect(target.querySelectorAll('th[aria-sort]').length).toBe(1)
	})

	it('names the add key from insert.label', async () => {
		await grid({ insert: { label: 'New row' } })
		expect(target.querySelector('th.act button')?.getAttribute('aria-label')).toBe('New row')
	})

	it('offers a declared filter in the bar', async () => {
		await seed()
		await grid({ filters: ['done'] })
		expect(slotLabels()).toEqual(['Done'])
	})

	it('filters: true offers what the columns can filter', async () => {
		await seed()
		await grid({ cells: ['name', 'done'], filters: true })
		expect(target.querySelector('[role="group"][aria-label="Filters"]')).not.toBeNull()
		expect(slotLabels()).toEqual([])
		expect(target.querySelector('button[aria-label="All filters"]')).not.toBeNull()
	})

	it('opens on a view given by the filters shorthand', async () => {
		await seed()
		await grid({
			filters: ['done'],
			views: [{ id: 'open', name: 'Open', filters: { done: ['false'] } }],
			view: 'open',
		})
		await vi.waitFor(() => expect(rows().length).toBe(1))
		expect(rows()[0].textContent).toContain('Mango')
	})

	it('sorts on a header click and says so with aria-sort', async () => {
		await seed()
		await grid({ cells: ['name', 'size'] })
		const th = [...target.querySelectorAll('thead th')].find((t) => t.textContent?.includes('Name'))!
		th.querySelector('button')!.click()
		await vi.waitFor(() => expect(th.getAttribute('aria-sort')).toBe('ascending'))
		th.querySelector('button')!.click()
		await vi.waitFor(() => expect(th.getAttribute('aria-sort')).toBe('descending'))
		await vi.waitFor(() => expect(rows()[0].textContent).toContain('Mango'))
	})

	it('gives no sort key to a column with sortable: false', async () => {
		await seed()
		await grid({ cells: [{ col: 'name', sortable: false }, 'size'] })
		const [name, size] = target.querySelectorAll('thead th:not(.act)')
		expect(name.querySelector('button')).toBeNull()
		expect(size.querySelector('button')).not.toBeNull()
	})

	it('has no action column when mode is readonly', async () => {
		await seed()
		await grid({ mode: 'readonly' })
		expect(target.querySelector('.act')).toBeNull()
		expect(target.querySelector('button[aria-label="Add"]')).toBeNull()
	})

	it('asks FF_Config grid.openForm for the insert form', async () => {
		const openForm = vi.fn(async () => ({ ok: false }) as const)
		await configured({ grid: { openForm } }, { defaults: { size: 3 } })
		target.querySelector<HTMLButtonElement>('button[aria-label="Add"]')!.click()
		await vi.waitFor(() => expect(openForm).toHaveBeenCalledTimes(1))
		expect(openForm).toHaveBeenCalledWith(
			expect.objectContaining({ type: 'insert', row: { size: 3 }, canDelete: false }),
		)
	})

	it('lets onCreate win over FF_Config grid.openForm', async () => {
		const openForm = vi.fn(async () => ({ ok: false }) as const)
		const onCreate = vi.fn()
		await configured({ grid: { openForm } }, { onCreate })
		target.querySelector<HTMLButtonElement>('button[aria-label="Add"]')!.click()
		await vi.waitFor(() => expect(onCreate).toHaveBeenCalledTimes(1))
		expect(openForm).not.toHaveBeenCalled()
	})

	it('labels in English by default and through messages.grid when given', async () => {
		await grid({})
		expect(target.querySelector('button[aria-label="Add"]')).not.toBeNull()
		void unmount(shown!)
		target.remove()
		await configured({ messages: { grid: { add: 'Ajouter' } } }, {})
		expect(target.querySelector('button[aria-label="Ajouter"]')).not.toBeNull()
	})

	it('tells onUse once for a search typed twice', async () => {
		await seed()
		const onUse = vi.fn()
		await grid({ searchFields: ['name'], onUse })
		type(searchBox()!, 'k')
		await vi.waitFor(() => expect(onUse).toHaveBeenCalledTimes(1))
		type(searchBox()!, 'ki')
		await new Promise((r) => setTimeout(r, PAUSE_MS))
		expect(onUse).toHaveBeenCalledTimes(1)
		expect(onUse).toHaveBeenCalledWith({ by: 'search' })
	})

	it('reads the name of a relation that came by id in values', async () => {
		await repo(Owner).insert({ id: 'o1', name: 'Ada' })
		await repo(Row).insert({ name: 'Kiwi', ownerId: 'o1' })
		await grid({
			filters: ['owner'],
			values: { owner: { set: [{ id: 'o1', caption: '…' }] } },
		})
		await vi.waitFor(() => expect(target.querySelector('.slot .vt')?.textContent).toBe('Ada'))
		expect(rows().length).toBe(1)
	})

	it('renders the empty snippet with the message and the clear action', async () => {
		await repo(Row).insert({ name: 'Kiwi', done: false })
		const empty = createRawSnippet(
			(a: () => { message: string; clear?: { label: string; run: () => void } }) => ({
				render: () => `<p class="mine">${a().message} <button>${a().clear?.label ?? ''}</button></p>`,
				setup: (el: Element) => {
					el.querySelector('button')!.addEventListener('click', () => a().clear?.run())
				},
			}),
		)
		await grid({
			filters: ['done'],
			values: { done: { set: [{ id: 'true', caption: 'Yes' }] } },
			empty,
		})
		const mine = target.querySelector('.mine')!
		expect(mine.textContent).toContain('Nothing with these filters.')
		expect(mine.textContent).toContain('Clear all')
		mine.querySelector('button')!.click()
		await vi.waitFor(() => expect(rows().length).toBe(1))
	})

	it('reads the name of a relation the screen binds later, by its id alone', async () => {
		await repo(Owner).insert({ id: 'o1', name: 'Ada' })
		await repo(Row).insert({ name: 'Kiwi', ownerId: 'o1' })
		const props = $state<Record<string, unknown>>({ entity: Row, filters: ['owner'], values: {} })
		target = document.createElement('div')
		document.body.appendChild(target)
		shown = mount(FF_Grid, { target, props: props as never })
		await settled()
		props.values = { owner: { set: [{ id: 'o1' }] } }
		await vi.waitFor(() => expect(target.querySelector('.slot .vt')?.textContent).toBe('Ada'))
	})

	it('keeps its count when the screen asks for the bar, dense or not', async () => {
		await seed()
		await grid({ bar: true, compact: true })
		expect(target.querySelector('.gv.dense')).not.toBeNull()
		await vi.waitFor(() => expect(target.querySelector('.count')?.textContent?.trim()).toBe('2'))
		expect(searchBox()).toBeNull()
	})

	it('has no bar for a grid that is only told it is not dense', async () => {
		await seed()
		await grid({ compact: false })
		expect(target.querySelector('.gv.dense')).toBeNull()
		expect(target.querySelector('.count')).toBeNull()
	})

	it('has no bar when the screen says so, even with a search', async () => {
		await seed()
		await grid({ bar: false, searchFields: ['name'] })
		expect(target.querySelector('.count')).toBeNull()
		expect(searchBox()).toBeNull()
	})

	it('styles the way to clear that the app gives in empty', async () => {
		await repo(Row).insert({ name: 'Kiwi', done: false })
		const empty = createRawSnippet(() => ({
			render: () => `<button type="button" class="ff-link">Clear</button>`,
		}))
		await grid({
			filters: ['done'],
			values: { done: { set: [{ id: 'true', caption: 'Yes' }] } },
			empty,
		})
		const key = await vi.waitFor(() => {
			const found = target.querySelector<HTMLElement>('tr.none button.ff-link')
			expect(found).not.toBeNull()
			return found!
		})
		expect(getComputedStyle(key).borderTopWidth).toBe('0px')
		expect(getComputedStyle(key).paddingLeft).toBe('0px')
	})

	it('names the row in the delete confirm with delete.title', async () => {
		await seed()
		const confirm = vi.spyOn(dialog, 'confirmDelete').mockResolvedValue({ ok: false })
		await grid({ update: false, delete: { title: (r: Row) => `the fruit ${r.name}` } })
		target.querySelector<HTMLButtonElement>('.rowbtn.del')!.click()
		await vi.waitFor(() => expect(confirm).toHaveBeenCalledTimes(1))
		expect(confirm.mock.calls[0][0]).toMatch(REGEX_FRUIT)
		confirm.mockRestore()
	})

	it('says a search field under the name its column shows', async () => {
		await seed()
		await grid({ searchFields: ['name'], cells: [{ col: 'name', caption: 'Fruit' }, 'size'] })
		expect(searchBox()!.placeholder).toBe('Fruit')
	})

	it('steps the first column of a row in by its level', async () => {
		await seed()
		await grid({ cells: ['name', 'size'], level: (r: Row) => (r.name === 'Mango' ? 2 : 0) })
		expect(firstDataPad('Mango') - firstDataPad('Kiwi')).toBe(28)
	})

	it('drops the steps once a header sorts', async () => {
		await seed()
		await grid({ cells: ['name', 'size'], level: (r: Row) => (r.name === 'Mango' ? 2 : 0) })
		const th = [...target.querySelectorAll('thead th')].find((t) => t.textContent?.includes('Name'))!
		th.querySelector('button')!.click()
		await vi.waitFor(() => expect(firstDataPad('Mango')).toBe(firstDataPad('Kiwi')))
	})

	it('gives a row its menu key only when it has items, and runs the picked one', async () => {
		await seed()
		const onSelect = vi.fn()
		const rowMenu = (r: Row) => (r.name === 'Mango' ? [{ caption: 'Move', onSelect }] : [])
		await grid({ rowMenu })
		expect(target.querySelector('[aria-label="More Kiwi"]')).toBeNull()
		await pick(target.querySelector('[aria-label="More Mango"]')!, 'Move')
		await vi.waitFor(() => expect(onSelect).toHaveBeenCalledTimes(1))
	})

	it('gives a row its menu key in readonly mode', async () => {
		await seed()
		await grid({ mode: 'readonly', rowMenu: () => [{ caption: 'Open' }] })
		expect(target.querySelector('[aria-label="More Kiwi"]')).not.toBeNull()
		expect(target.querySelector('button[aria-label="Add"]')).toBeNull()
	})

	it('opens the createMenu from the + of an entity that refuses insert', async () => {
		const onSelect = vi.fn()
		await grid({ entity: Folder, createMenu: [{ caption: 'New folder', onSelect }] })
		const add = target.querySelector<HTMLButtonElement>('button[aria-label="Add"]')!
		expect(add.disabled).toBe(false)
		await pick(add, 'New folder')
		await vi.waitFor(() => expect(onSelect).toHaveBeenCalledTimes(1))
	})

	it('keeps the + disabled on an entity that refuses insert, without createMenu', async () => {
		await grid({ entity: Folder })
		expect(target.querySelector<HTMLButtonElement>('button[aria-label="Add"]')!.disabled).toBe(true)
	})

	it('shows the createMenu with insert: false and in readonly mode', async () => {
		await grid({ mode: 'readonly', insert: false, createMenu: [{ caption: 'New task' }] })
		expect(target.querySelector('button[aria-label="Add"]')).not.toBeNull()
	})

	it('cycles a named filter key in the bar: everything, yes, no, everything', async () => {
		await repo(Chore).insert([
			{ name: 'Kiwi', ownerId: 'me' },
			{ name: 'Mango', ownerId: null },
			{ name: 'Pear', ownerId: 'you' },
		])
		await grid({ entity: Chore, filters: [{ filter: 'mine', key: true }] })
		const key = () => target.querySelector<HTMLButtonElement>('.keys button[aria-label^="Mine"]')!
		expect(slotLabels()).toEqual([])
		expect(target.querySelector('[aria-label="All filters"]')).toBeNull()
		expect(key().getAttribute('aria-label')).toBe('Mine: All')
		await vi.waitFor(() => expect(rows().length).toBe(3))
		for (const [label, count] of [
			['Mine: Yes', 1],
			['Mine: No', 2],
			['Mine: All', 3],
		] as const) {
			key().click()
			await vi.waitFor(() => expect(rows().length).toBe(count))
			expect(key().getAttribute('aria-label')).toBe(label)
		}
	})

	it('opens on a view that sets a named filter', async () => {
		await repo(Chore).insert([
			{ name: 'Kiwi', ownerId: 'me' },
			{ name: 'Mango', ownerId: null },
		])
		await grid({
			entity: Chore,
			filters: [{ filter: 'mine', key: true }],
			views: [{ id: 'mine', name: 'Mine', filters: { mine: ['true'] } }],
			view: 'mine',
		})
		await vi.waitFor(() => expect(rows().length).toBe(1))
		expect(rows()[0].textContent).toContain('Kiwi')
		expect(target.querySelector('.keys button[aria-label="Mine: Yes"]')).not.toBeNull()
	})

	it('searches no field the caller cannot read', async () => {
		await seed()
		await grid({ searchFields: ['name', 'secret'], filters: ['secret'] })
		expect(searchBox()!.placeholder).toBe('Name')
		expect(slotLabels()).not.toContain('Secret')
	})

	const visits = (box: number) => {
		target = document.createElement('div')
		target.style.width = `${box}px`
		document.body.appendChild(target)
		const cells = (['a', 'b', 'c', 'd', 'e', 'f'] as const).map((col) => ({
			col,
			cellSnippet: createRawSnippet(() => ({ render: () => '<span>2d ago</span>' })),
		}))
		shown = mount(FF_Grid, { target, props: { entity: Visit, cells, mode: 'readonly' } as never })
	}
	const fits = (box: number) => {
		expect(target.querySelector('.tw.narrow')).toBeNull()
		expect(target.querySelector('table')!.getBoundingClientRect().width).toBeLessThanOrEqual(box)
	}

	it('sizes a snippet column by what it prints, not by its field type', async () => {
		await repo(Visit).insert({})
		visits(800)
		await settled()
		// six timestamps at their own width would not fit: the grid would scroll sideways
		await vi.waitFor(() => fits(800))
	})

	it('keeps its loading rows inside its box, before any value is read', async () => {
		// a find that never answers: the grid stays on its skeleton
		vi.spyOn(repo(Visit), 'find').mockReturnValue(new Promise(() => {}))
		visits(800)
		await vi.waitFor(() => expect(target.querySelectorAll('tbody tr.sk').length).toBe(25))
		fits(800)
	})
})

describe('FF_Grid writeParams', () => {
	const chores = () =>
		repo(Chore).insert([
			{ name: 'Kiwi', ownerId: 'me' },
			{ name: 'Mango', ownerId: null },
			{ name: 'Pear', ownerId: 'you' },
		])
	const mine = {
		entity: Chore,
		filters: [{ filter: 'mine', key: true }],
		searchFields: ['name'],
		views: [{ id: 'mine', name: 'Mine', filters: { mine: ['true'] } }],
	}
	const key = () => target.querySelector<HTMLButtonElement>('.keys button[aria-label^="Mine"]')!
	const writer = () => vi.fn<(params: URLSearchParams) => void>()
	const last = (fn: ReturnType<typeof writer>) =>
		vi.waitFor(() => {
			expect(fn).toHaveBeenCalled()
			return fn.mock.lastCall![0]
		})

	it('writes nothing at mount', async () => {
		await chores()
		const writeParams = writer()
		await grid({ ...mine, view: 'mine', params: new URLSearchParams('mine=false'), writeParams })
		await vi.waitFor(() => expect(rows().length).toBe(2))
		await new Promise((r) => setTimeout(r, PAUSE_MS))
		expect(writeParams).not.toHaveBeenCalled()
	})

	it('writes the key of a filter picked', async () => {
		await chores()
		const writeParams = writer()
		await grid({ ...mine, views: [], writeParams })
		key().click()
		await vi.waitFor(() => expect(rows().length).toBe(1))
		const written = await last(writeParams)
		expect([written.get('mine'), written.has('view'), written.has('search')]).toEqual([
			'true',
			false,
			false,
		])
	})

	it('writes an empty key for a filter the view sets and the user clears', async () => {
		await chores()
		const writeParams = writer()
		await grid({ ...mine, view: 'mine', writeParams })
		key().click()
		key().click()
		await vi.waitFor(() => expect(key().getAttribute('aria-label')).toBe('Mine: All'))
		await vi.waitFor(() => expect(writeParams.mock.lastCall?.[0].get('mine')).toBe(''))
		expect(writeParams.mock.lastCall![0].get('view')).toBe('mine')
	})

	it('says a view the key landed on by its filter: read back, it is left the same way', async () => {
		await chores()
		const said = (fn: ReturnType<typeof writer>) => {
			const written = fn.mock.lastCall?.[0]
			return [written?.get('view'), written?.get('mine')]
		}
		const first = writer()
		await grid({ ...mine, writeParams: first })
		key().click()
		await vi.waitFor(() => expect(said(first)).toEqual([null, 'true']))
		void unmount(shown!)
		target.remove()

		const writeParams = writer()
		await grid({ ...mine, params: first.mock.lastCall![0], writeParams })
		await vi.waitFor(() => expect(key().getAttribute('aria-label')).toBe('Mine: Yes'))
		key().click()
		await vi.waitFor(() => expect(said(writeParams)).toEqual([null, 'false']))
		key().click()
		await vi.waitFor(() => expect(said(writeParams)).toEqual([null, null]))
		const clear = target.querySelector<HTMLButtonElement>('button[aria-label="Clear all"]')!
		expect(clear.disabled).toBe(true)
	})

	it('keeps the view key when a filter bears the same name', async () => {
		await chores()
		const writeParams = writer()
		await grid({ ...mine, view: 'mine', paramKeys: { view: 'mine' }, writeParams })
		type(searchBox()!, 'ki')
		const written = await last(writeParams)
		expect([written.get('mine'), written.get('search')]).toEqual(['mine', 'ki'])
	})

	it('writes an empty view when the default view is left with nothing set', async () => {
		await chores()
		const writeParams = writer()
		await grid({ ...mine, view: 'mine', writeParams })
		target.querySelector<HTMLButtonElement>('button[aria-label="Clear all"]')!.click()
		await vi.waitFor(() => expect(rows().length).toBe(3))
		const written = await last(writeParams)
		expect([written.get('view'), written.has('mine'), written.has('search')]).toEqual([
			'',
			false,
			false,
		])
	})

	it('writes a favourite in full: another browser does not know it', async () => {
		await chores()
		const views = [
			{ id: 'u1', name: 'Kiwis', values: { mine: { set: [{ id: 'true' }] } }, search: 'ki' },
		]
		localStorage.setItem('ff.grid:-:ffg_chore', JSON.stringify({ views }))
		const writeParams = writer()
		await grid({ ...mine, views: [], view: 'u1', writeParams })
		await vi.waitFor(() => expect(rows().length).toBe(1))
		type(searchBox()!, 'kiw')
		const written = await last(writeParams)
		expect([written.get('view'), written.get('mine'), written.get('search')]).toEqual([
			'u1',
			'true',
			'kiw',
		])
		void unmount(shown!)
		target.remove()
		localStorage.clear()

		await grid({ ...mine, views: [], params: written })
		await vi.waitFor(() => expect(rows().length).toBe(1))
		expect(key().getAttribute('aria-label')).toBe('Mine: Yes')
		expect(searchBox()!.value).toBe('kiw')
	})

	it("keeps the page's other params", async () => {
		const before = window.location.href
		const url = new URL(before)
		url.searchParams.set('keep', '1')
		history.replaceState(history.state, '', url)
		try {
			await chores()
			const writeParams = writer()
			await grid({ ...mine, views: [], writeParams })
			key().click()
			const written = await last(writeParams)
			expect([written.get('keep'), written.get('mine')]).toEqual(['1', 'true'])
		} finally {
			history.replaceState(history.state, '', before)
		}
	})

	it('reads and writes the view and the search under paramKeys', async () => {
		await chores()
		const writeParams = writer()
		await grid({
			...mine,
			paramKeys: { view: 'v', search: 'q' },
			params: new URLSearchParams('v=mine'),
			writeParams,
		})
		await vi.waitFor(() => expect(rows().length).toBe(1))
		expect(key().getAttribute('aria-label')).toBe('Mine: Yes')
		type(searchBox()!, 'ki')
		const written = await last(writeParams)
		expect([written.get('v'), written.get('q'), written.has('view'), written.has('search')]).toEqual([
			'mine',
			'ki',
			false,
			false,
		])
	})

	it('opens a new grid on what it wrote, with the same rows', async () => {
		await chores()
		const writeParams = writer()
		await grid({ ...mine, view: 'mine', writeParams })
		key().click()
		type(searchBox()!, 'pe')
		await vi.waitFor(() => expect(writeParams.mock.lastCall?.[0].get('search')).toBe('pe'))
		const written = writeParams.mock.lastCall![0]
		expect([written.get('view'), written.get('mine')]).toEqual(['mine', 'false'])
		void unmount(shown!)
		target.remove()

		await grid({ ...mine, view: 'mine', params: written })
		await vi.waitFor(() => expect(rows().length).toBe(1))
		expect(rows()[0].textContent).toContain('Pear')
		expect(key().getAttribute('aria-label')).toBe('Mine: No')
		expect(searchBox()!.value).toBe('pe')
	})
})
