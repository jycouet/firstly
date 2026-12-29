import { describe, expect, it } from 'vitest'

import { errorMessage } from './helper'

describe('errorMessage', () => {
	it('falls back on null / undefined / empty string', () => {
		expect(errorMessage(null)).toBe('Unknown error')
		expect(errorMessage(undefined)).toBe('Unknown error')
		expect(errorMessage('')).toBe('Unknown error')
		expect(errorMessage(null, 'Oops')).toBe('Oops')
	})

	it('returns strings as-is', () => {
		expect(errorMessage('boom')).toBe('boom')
	})

	it('reads Error.message', () => {
		expect(errorMessage(new Error('bad'))).toBe('bad')
	})

	it('reads ErrorInfo.message', () => {
		expect(errorMessage({ message: 'from server' })).toBe('from server')
	})

	it('falls back to the first non-empty modelState entry', () => {
		expect(
			errorMessage({ message: '', modelState: { a: '', b: 42, c: 'Required', d: 'other' } }),
		).toBe('Required')
	})

	it('stringifies unknown shapes', () => {
		expect(errorMessage({ code: 1 })).toBe('{"code":1}')
		expect(errorMessage({ modelState: { a: '' } })).toBe('{"modelState":{"a":""}}')
		expect(errorMessage(new Error(''))).toBe('{}')
		expect(errorMessage(42)).toBe('42')
	})

	it('survives circular objects', () => {
		const o: any = {}
		o.self = o
		expect(errorMessage(o)).toBe('[object Object]')
	})
})
