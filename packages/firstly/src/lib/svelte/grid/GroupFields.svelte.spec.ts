import { flushSync, mount, unmount } from 'svelte'
import { afterEach, describe, expect, it } from 'vitest'

import { Entity, Fields, repo } from 'remult'

import GroupFields from './GroupFields.svelte'

@Entity('gf_row')
class Row {
	@Fields.id() id = ''
	@Fields.boolean() hasNote = false
	@Fields.string() note = ''
}

let target: HTMLElement
afterEach(() => target?.remove())

describe('GroupFields', () => {
	it('hides a cell while visible(draft) is false, live on the draft', () => {
		target = document.createElement('div')
		document.body.appendChild(target)
		const draft = $state({ id: '1', hasNote: false, note: '' })
		const comp = mount(GroupFields, {
			target,
			props: {
				meta: repo(Row).metadata,
				draft,
				mode: 'readonly',
				cells: ['hasNote', { col: 'note', visible: (r: Row) => r.hasNote }],
			} as never,
		})
		flushSync()
		const labels = () =>
			Array.from(target.querySelectorAll('[data-ff-cell-label]'), (l) => l.textContent?.trim())
		expect(labels()).toEqual(['Has Note'])

		draft.hasNote = true
		flushSync()
		expect(labels()).toEqual(['Has Note', 'Note'])
		unmount(comp)
	})
})
