import { describe, expect, it } from 'vitest'

import {
	displayCurrency,
	displayCurrencyK,
	displayCurrencyWOSuffix,
	displayPercent,
} from './numbers'

// fr locale: narrow no-break space for thousands, no-break space before €
const FR_SPACES = new RegExp('[\\u202f\\u00a0]', 'g')
const s = (str: string) => str.replace(FR_SPACES, ' ')

describe('displayCurrency', () => {
	it('formats euros', () => {
		expect(s(displayCurrency(null, 1234.5))).toBe('1 234,50 €')
		expect(s(displayCurrency(null, 0))).toBe('0,00 €')
	})
	it('dashes undefined', () => {
		expect(displayCurrency(null, undefined)).toBe('- €')
	})
})

describe('displayCurrencyWOSuffix', () => {
	it('drops the € sign', () => {
		expect(s(displayCurrencyWOSuffix(null, 1234.5))).toBe('1 234,50')
	})
	it('dashes undefined', () => {
		expect(displayCurrencyWOSuffix(null, undefined)).toBe('-')
	})
})

describe('displayCurrencyK', () => {
	it('keeps plain euros under 1000', () => {
		expect(s(displayCurrencyK(null, 999))).toBe('999,00 €')
		expect(s(displayCurrencyK(null, -999))).toBe('-999,00 €')
	})
	it('switches to k€ from 1000, both signs', () => {
		expect(s(displayCurrencyK(null, 1000))).toBe('1 k€')
		expect(s(displayCurrencyK(null, 12345))).toBe('12 k€')
		expect(s(displayCurrencyK(null, -2500))).toBe('-3 k€')
	})
	it('dashes undefined', () => {
		expect(displayCurrencyK(null, undefined)).toBe('- €')
	})
})

describe('displayPercent', () => {
	it('formats with 2 digits, fr by default', () => {
		expect(s(displayPercent(12.345))).toBe('12,35 %')
		expect(s(displayPercent(1234.5))).toBe('1 234,50 %')
	})
	it('follows the locale and digits', () => {
		expect(displayPercent(12.345, { locale: 'en' })).toBe('12.35%')
		expect(displayPercent(-1234.5, { locale: 'en', digits: 1 })).toBe('-1,234.5%')
		expect(displayPercent(12.5, { locale: 'tr', digits: 0 })).toBe('%13')
	})
	it('dashes null and undefined', () => {
		expect(displayPercent(undefined)).toBe('- %')
		expect(displayPercent(null)).toBe('- %')
	})
})
