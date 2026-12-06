import { describe, expect, it } from 'vitest'

import { Entity, Fields, Relations, repo } from 'remult'

import { buildCells, displayCell } from './buildCells.js'
import type { CellComponent } from './cellTypes.js'

@Entity('bc_item')
class Item {
	@Fields.id() id = ''
	@Fields.string({ caption: 'Title' }) title = ''
	@Fields.number({ ui: { width: 50, align: 'right' } }) amount = 0
	@Fields.boolean() done = false
	@Fields.string({ href: (row: Item) => `/x/${row.id}` }) ref = ''
	@Fields.createdAt() createdAt = new Date()
}

@Entity('bc_owner')
class Owner {
	@Fields.id() id = ''
	@Relations.toMany(() => Task, 'ownerId') tasks?: Task[]
}

@Entity('bc_task')
class Task {
	@Fields.id() id = ''
	@Fields.string() title = ''
	@Fields.string() ownerId = ''
	@Relations.toOne<Task, Owner>(() => Owner, 'ownerId') owner?: Owner
	@Fields.string({ serverExpression: (t: Task) => t.title }) label = ''
}

describe('buildCells', () => {
	const meta = repo(Item).metadata

	it('auto: builds a cell per field, caption from metadata', () => {
		const cells = buildCells(meta)
		const byCol = Object.fromEntries(cells.map((c) => [c.col, c]))
		expect(byCol['title'].caption).toBe('Title')
		expect(byCol['title'].kind).toBe('field')
	})

	it('selected: terse keys + config object, in order', () => {
		const cells = buildCells(meta, ['title', { col: 'amount', class: 'col-span-2' }])
		expect(cells.map((c) => c.col)).toEqual(['title', 'amount'])
		expect(cells[1].class).toBe('col-span-2')
	})

	it('reads % width + align from field ui option (SSoT)', () => {
		const c = buildCells(meta, ['amount'])[0]
		expect(c.ui.width).toBe(50)
		expect(c.align).toBe('right')
	})

	it('href field defaults to field_link kind', () => {
		expect(buildCells(meta, ['ref'])[0].kind).toBe('field_link')
	})

	it('per-cell ui override beats the field option', () => {
		const c = buildCells(meta, [{ col: 'amount', ui: { width: 25 } }])[0]
		expect(c.ui.width).toBe(25)
	})

	it('_spacer makes an empty spacer cell', () => {
		const c = buildCells(meta, [{ col: '_spacer' }])[0]
		expect(c.kind).toBe('spacer')
		expect(c.col).toBeUndefined()
	})

	it('explicit kind wins (slot escape hatch)', () => {
		expect(buildCells(meta, [{ col: 'title', kind: 'slot' }])[0].kind).toBe('slot')
	})

	it('resolves inputType from field metadata (number/boolean/text), ui override wins', () => {
		const byCol = Object.fromEntries(buildCells(meta).map((c) => [c.col, c]))
		expect(byCol['title'].inputType).toBe('text')
		expect(byCol['amount'].inputType).toBe('number')
		expect(byCol['done'].inputType).toBe('checkbox')
		expect(buildCells(meta, [{ col: 'title', ui: { inputType: 'textarea' } }])[0].inputType).toBe(
			'textarea',
		)
	})

	it('sortable: on by default, configurable via defaultSortable, per-cell wins', () => {
		const byCol = Object.fromEntries(buildCells(meta).map((c) => [c.col, c]))
		expect(byCol['title'].sortable).toBe(true) // default on
		expect(buildCells(meta, [{ col: 'title', sortable: false }])[0].sortable).toBe(false) // per-cell off
		expect(buildCells(meta, ['title'], { defaultSortable: false })[0].sortable).toBe(false) // config off
		expect(
			buildCells(meta, [{ col: 'title', sortable: true }], { defaultSortable: false })[0].sortable,
		).toBe(true) // per-cell beats config
	})

	it('firstSort: desc for dates + numbers, asc otherwise, per-cell wins', () => {
		const cells = buildCells(meta, ['title', 'done', 'amount', 'createdAt'])
		const byCol = Object.fromEntries(cells.map((c) => [c.col, c]))
		expect(byCol['title'].firstSort).toBe('asc')
		expect(byCol['done'].firstSort).toBe('asc')
		expect(byCol['amount'].firstSort).toBe('desc')
		expect(byCol['createdAt'].firstSort).toBe('desc')
		expect(buildCells(meta, [{ col: 'amount', firstSort: 'asc' }])[0].firstSort).toBe('asc')
	})

	it('threads component (thunk) + props + rowToProps onto the cell', () => {
		const comp = (() => null) as unknown as CellComponent
		const rtp = (r: Item) => ({ x: r.id })
		const c = buildCells(meta, [
			{ col: 'amount', component: comp, props: { a: 1 }, rowToProps: rtp },
		])[0]
		expect(c.component).toBe(comp)
		expect(c.props).toEqual({ a: 1 })
		expect(c.rowToProps).toBe(rtp)
	})

	it('threads visible(row) onto the cell', () => {
		const visible = (r: Item) => r.done
		expect(buildCells(meta, [{ col: 'title', visible }])[0].visible).toBe(visible)
		expect(buildCells(meta, ['title'])[0].visible).toBeUndefined()
	})

	it('a toOne relation stays editable and replaces its key; computed fields do not', () => {
		const taskMeta = repo(Task).metadata
		expect(buildCells(taskMeta).map((c) => c.col)).toEqual(['title', 'owner'])
		const byCol = Object.fromEntries(buildCells(taskMeta, ['owner', 'label']).map((c) => [c.col, c]))
		expect(byCol['owner'].computed).toBe(false)
		expect(byCol['label'].computed).toBe(true)
		expect(buildCells(repo(Owner).metadata, ['tasks'])[0].computed).toBe(true)
	})
})

describe('displayCell', () => {
	const meta = repo(Item).metadata
	it('uses remult displayValue for a primitive', () => {
		const c = buildCells(meta, ['title'])[0]
		expect(displayCell(c, { title: 'Hello' } as Item)).toBe('Hello')
	})
	it('returns empty string when no field/value', () => {
		const c = buildCells(meta, [{ col: '_spacer' }])[0]
		expect(displayCell(c, {} as Item)).toBe('')
	})
})
