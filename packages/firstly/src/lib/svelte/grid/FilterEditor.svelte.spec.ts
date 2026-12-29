import { flushSync, mount, unmount } from 'svelte'
import { describe, expect, it, vi } from 'vitest'

import FilterEditor from './FilterEditor.svelte'
import type { FilterField, FilterValue } from './filterModel.js'

class Row {
	amount = 0
}

// a number filter on screen, its value held by the test as a grid holds it
const editor = (value: FilterValue | undefined) => {
	const props = $state({
		entity: Row,
		f: { key: 'amount', label: 'Amount', kind: 'number' } as FilterField,
		value,
		scope: {},
		onchange: (next: FilterValue | undefined) => {
			props.value = next
		},
	})
	const target = document.createElement('div')
	document.body.append(target)
	const shown = mount(FilterEditor<Row>, { target, props })
	flushSync()
	const [min, max] = target.querySelectorAll('input')
	return {
		props,
		min,
		max,
		type: (input: HTMLInputElement, text: string) => {
			input.value = text
			input.dispatchEvent(new Event('input', { bubbles: true }))
		},
		done: () => {
			void unmount(shown)
			target.remove()
		},
	}
}

describe('FilterEditor, a number', () => {
	it('should keep a lone minus typed over a set filter: the filter empties, the field does not', async () => {
		const { props, min, type, done } = editor({ min: 5 })
		type(min, '-')
		await vi.waitFor(() => expect(props.value).toBeUndefined())
		flushSync()
		expect(min.value).toBe('-')
		done()
	})

	it('should empty its fields when the filter is emptied from outside', () => {
		const { props, min, max, done } = editor({ min: 5, max: 9 })
		expect([min.value, max.value]).toEqual(['5', '9'])
		props.value = undefined
		flushSync()
		expect([min.value, max.value]).toEqual(['', ''])
		done()
	})
})
