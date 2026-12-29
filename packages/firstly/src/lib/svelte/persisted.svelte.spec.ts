import { flushSync } from 'svelte'
import { afterEach, describe, expect, it } from 'vitest'

import { persisted } from './persisted.svelte'

let n = 0
const key = () => `ff-persisted-${++n}`
const stored = (k: string) => JSON.parse(localStorage.getItem(k) ?? 'null')

afterEach(() => localStorage.clear())

describe('persisted', () => {
	it('starts from defaults and writes changes, nested ones included', () => {
		const k = key()
		const prefs = persisted(k, { size: 10, series: { hr: true, pace: false } })
		expect(prefs).toEqual({ size: 10, series: { hr: true, pace: false } })

		prefs.size = 20
		prefs.series.pace = true
		flushSync()
		expect(stored(k)).toEqual({ size: 20, series: { hr: true, pace: true } })
	})

	it('hydrates from storage', () => {
		const k = key()
		localStorage.setItem(k, JSON.stringify({ size: 42, tags: ['a'] }))
		expect(persisted(k, { size: 10, tags: [] as string[] })).toEqual({ size: 42, tags: ['a'] })
	})

	it('drops unknown keys, resets wrong types, fills new keys', () => {
		const k = key()
		localStorage.setItem(
			k,
			JSON.stringify({ old: 1, size: 'big', tags: 'a', series: { hr: false, gone: true } }),
		)
		const prefs = persisted(k, {
			size: 10,
			tags: ['x'],
			series: { hr: true, pace: false },
			split: null as boolean | null,
		})
		expect(prefs).toEqual({ size: 10, tags: ['x'], series: { hr: false, pace: false }, split: null })
	})

	it('accepts any stored value for a null default', () => {
		const k = key()
		localStorage.setItem(k, JSON.stringify({ split: true }))
		expect(persisted(k, { split: null as boolean | null }).split).toBe(true)
	})

	it('falls back to defaults on unreadable storage', () => {
		const k = key()
		localStorage.setItem(k, '{not json')
		expect(persisted(k, { size: 10 })).toEqual({ size: 10 })
	})

	it('never mutates the defaults', () => {
		const defaults = { tags: ['x'], series: { hr: true } }
		const prefs = persisted(key(), defaults)
		prefs.tags.push('y')
		prefs.series.hr = false
		expect(defaults).toEqual({ tags: ['x'], series: { hr: true } })
	})
})
