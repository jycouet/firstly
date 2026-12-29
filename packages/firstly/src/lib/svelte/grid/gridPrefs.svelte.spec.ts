import { afterEach, describe, expect, it, vi } from 'vitest'

import { remult, type UserInfo } from 'remult'

import { gridPrefs } from './gridPrefs.svelte.js'

type Prefs = { pinned: string[] }

afterEach(() => {
	vi.restoreAllMocks()
	localStorage.clear()
	remult.user = undefined
})

describe('gridPrefs', () => {
	it('starts empty when storage holds something that is not an object', () => {
		localStorage.setItem('ff.grid:-:tasks', '[1]')
		expect(gridPrefs<Prefs>('tasks').value).toEqual({})
	})

	it('starts empty when storage holds something that is not JSON', () => {
		localStorage.setItem('ff.grid:-:tasks', '{oops')
		expect(gridPrefs<Prefs>('tasks').value).toEqual({})
	})

	it('starts empty and keeps the choice for the visit when storage throws', () => {
		vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
			throw new Error('blocked')
		})
		vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
			throw new Error('blocked')
		})
		const prefs = gridPrefs<Prefs>('tasks')
		expect(prefs.value).toEqual({})
		expect(() => prefs.set({ pinned: ['a'] })).not.toThrow()
		expect(prefs.value.pinned).toEqual(['a'])
	})

	it('keys by user and grid', () => {
		remult.user = { id: 'u1' } as UserInfo
		gridPrefs<Prefs>('tasks').set({ pinned: ['a'] })
		expect(JSON.parse(localStorage.getItem('ff.grid:u1:tasks')!)).toEqual({ pinned: ['a'] })
	})

	it('reads back what was kept', () => {
		gridPrefs<Prefs>('tasks').set({ pinned: ['a'] })
		expect(gridPrefs<Prefs>('tasks').value).toEqual({ pinned: ['a'] })
	})
})
