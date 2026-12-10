import { describe, expect, it, vi } from 'vitest'

import type { FilterField, FilterValues, GridView } from './filterModel.js'
import { BUILTIN_GRID_MESSAGES } from './gridMessages.js'
import { gridViews } from './gridViews.svelte.js'

const fields = [
	{ key: 'status', kind: 'relation' },
	{ key: 'type', kind: 'relation' },
] as FilterField[]
const set = (id: string) => ({ set: [{ id, caption: id }] })

const setup = (start: FilterValues, more: GridView[] = []) => {
	let values = $state<FilterValues>(start)
	const vw = gridViews({
		declared: () => [
			{ id: 'confirmed', name: 'All confirmed', values: { status: set('C') } },
			...more,
		],
		mine: () => [],
		keep: () => {},
		fields: () => fields,
		values: () => values,
		search: () => '',
		apply: (next) => (values = next),
	})
	return { vw, change: (next: FilterValues) => ((values = next), undefined) }
}

describe('gridViews', () => {
	it('should keep the view filters landed on when a hand adds one', () => {
		const { vw, change } = setup({ status: set('C') })
		expect(vw.current?.id).toBe('confirmed')

		vw.hold()
		change({ status: set('C'), type: set('X') })
		expect(vw.current?.id).toBe('confirmed')
		expect(vw.changed).toBe(1)

		vw.clear()
		expect(vw.current?.id).toBe('confirmed')
		expect(vw.changed).toBe(0)
	})

	it('should leave a view the filters landed on once a hand undoes what it sets', () => {
		const { vw, change } = setup({ status: set('C') })
		vw.hold()
		change({ status: set('D') })
		expect(vw.current).toBeUndefined()

		vw.hold()
		change({})
		expect([vw.current, vw.changed, vw.canClear]).toEqual([undefined, 0, false])
	})

	it('should keep a picked view as the base when a hand undoes what it sets', () => {
		const { vw, change } = setup({})
		vw.pick('confirmed')
		vw.hold()
		change({})
		expect([vw.current?.id, vw.changed, vw.picked]).toEqual(['confirmed', 1, true])
	})

	it('should tell a view asked for from one the filters landed on', () => {
		const { vw, change } = setup({ status: set('C') })
		expect([vw.current?.id, vw.picked]).toEqual(['confirmed', false])
		vw.hold()
		change({ status: set('C'), type: set('X') })
		expect([vw.current?.id, vw.picked]).toEqual(['confirmed', false])
		vw.open(undefined, { status: set('C') })
		expect([vw.current?.id, vw.picked]).toEqual(['confirmed', false])
		vw.open('confirmed', {})
		expect([vw.current?.id, vw.picked]).toEqual(['confirmed', true])
	})

	it('should open no view on a link that says nothing, next to a view that sets nothing', () => {
		const { vw } = setup({ type: set('X') }, [{ id: 'all', name: 'All' }])
		vw.open(undefined, {})
		expect(vw.current).toBeUndefined()
	})

	it('should hold nothing when no view says the filters', () => {
		const { vw, change } = setup({ type: set('X') })
		vw.hold()
		change({ type: set('X'), status: set('C') })
		expect(vw.current).toBeUndefined()
	})

	it('opens a saved view that names a field the grid no longer has', () => {
		const mine: GridView[] = [{ id: 'u1', name: 'Old', values: { gone: { text: 'x' } } }]
		const apply = vi.fn()
		const vw = gridViews({
			declared: () => [],
			mine: () => mine,
			keep: () => {},
			fields: () => fields,
			values: () => ({}),
			search: () => '',
			apply,
		})
		expect(() => vw.pick('u1')).not.toThrow()
		expect(apply).toHaveBeenCalledWith({}, '')
		expect(Object.keys(apply.mock.calls[0][0])).not.toContain('gone')
	})

	it('says "clear all", or the way back to the view, in English by default', () => {
		const { vw, change } = setup({})
		expect(vw.clearLabel).toBe('Clear all')
		vw.pick('confirmed')
		change({})
		expect(vw.clearLabel).toBe('Back to "All confirmed"')
	})

	it('opens a view as a link asks: its own search unless the link says one, even empty', () => {
		const apply = vi.fn()
		const vw = gridViews({
			declared: () => [{ id: 'a', name: 'A', values: { status: set('C') }, search: 'kiwi' }],
			mine: () => [],
			keep: () => {},
			fields: () => fields,
			values: () => ({}),
			search: () => '',
			apply,
		})
		vw.open('a', {})
		expect(apply).toHaveBeenLastCalledWith({ status: set('C') }, 'kiwi')
		vw.open('a', {}, '')
		expect(apply).toHaveBeenLastCalledWith({ status: set('C') }, '')
		vw.open('a', { status: undefined }, 'mango')
		expect(apply.mock.lastCall).toStrictEqual([{ status: undefined }, 'mango'])
	})

	it('says it through the messages it is given', () => {
		const vw = gridViews({
			declared: () => [{ id: 'a', name: 'A', values: { status: set('C') } }],
			mine: () => [],
			keep: () => {},
			fields: () => fields,
			values: () => ({}),
			search: () => '',
			apply: () => {},
			t: () => ({ ...BUILTIN_GRID_MESSAGES, clearAll: 'Reset all' }),
		})
		expect(vw.clearLabel).toBe('Reset all')
	})
})
