import { describe, expect, it } from 'vitest'

import {
	arrToStr,
	displayPhone,
	extractMailInfo,
	formatNumber,
	mask,
	nameify,
	slugify,
	splitTrim,
	suffixWithS,
	toTitleCase,
} from './strings'

describe('splitTrim', () => {
	it('splits on commas and newlines, trims, drops empties', () => {
		expect(splitTrim('a, b\n,c')).toEqual(['a', 'b', 'c'])
	})
	it('handles undefined / null / empty', () => {
		expect(splitTrim(undefined)).toEqual([])
		expect(splitTrim(null)).toEqual([])
		expect(splitTrim('   ')).toEqual([])
	})
	it('honours a custom separator', () => {
		expect(splitTrim('a|b| c ', '|')).toEqual(['a', 'b', 'c'])
	})
})

describe('slugify', () => {
	it('should convert a string to lowercase', () => {
		expect(slugify('HELLO WORLD')).toBe('hello-world')
	})

	it('should replace spaces with hyphens', () => {
		expect(slugify('hello world')).toBe('hello-world')
	})

	it('should remove non-word characters except hyphens', () => {
		expect(slugify('hello@world!')).toBe('hello-world')
	})

	it('should replace multiple spaces, underscores, and hyphens with a single hyphen', () => {
		expect(slugify('hello   world___test---example')).toBe('hello-world-test-example')
	})

	it('should remove leading and trailing hyphens', () => {
		expect(slugify('-hello-world-')).toBe('hello-world')
	})

	it('should handle empty strings', () => {
		expect(slugify('')).toBe('')
	})

	it('should return undefined for undefined input', () => {
		expect(slugify(undefined)).toBeUndefined()
	})

	it('should handle strings with only non-word characters', () => {
		expect(slugify('!@#$%^&*()')).toBe('')
	})

	it('should handle strings with mixed case and special characters', () => {
		expect(slugify('Hello World! This is a Test_String 123')).toBe(
			'hello-world-this-is-a-test-string-123',
		)
	})

	it('should handle dots', () => {
		expect(slugify('DP.Mollier')).toBe('dp.mollier')
	})

	it('should handle 🎉', () => {
		expect(slugify('Jo🎉')).toBe('jo')
	})
})

describe('nameify', () => {
	it('should capitalize the first letter', () => {
		expect(nameify('hello')).toBe('Hello')
	})
	it('should . become a space', () => {
		expect(nameify('jy.c')).toBe('Jy C')
	})
	it('should - become a -', () => {
		expect(nameify('j-y.c')).toBe('J-Y C')
	})
	it('should handle multiple spaces', () => {
		expect(nameify('j  y  c')).toBe('J Y C')
	})

	it('should capitalize each word after a space or hyphen', () => {
		expect(nameify('hello world-example')).toBe('Hello World-Example')
	})

	it('should handle mixed case input', () => {
		expect(nameify('jOHn dOE')).toBe('John Doe')
	})

	it('should trim leading and trailing spaces', () => {
		expect(nameify('  alice smith  ')).toBe('Alice Smith')
	})

	it('should handle input with multiple dots', () => {
		expect(nameify('a.b.c')).toBe('A B C')
	})

	it('should return undefined for undefined input', () => {
		expect(nameify(undefined)).toBeUndefined()
	})

	it('should handle empty string', () => {
		expect(nameify('')).toBe('')
	})

	it('should handle string with only special characters', () => {
		expect(nameify('.-_')).toBe('-_')
	})

	it('should handle complex mixed input', () => {
		expect(nameify('jOHn.dOE-SMITH   jr.')).toBe('John Doe-Smith Jr')
	})

	it("should handle maybe do better, ha no it's good", () => {
		expect(nameify('no ho')).toBe('No Ho')
	})

	it('should handle email', () => {
		expect(nameify('no ho@gmail.com')).toBe('No Ho')
	})
})

describe('formatNumber', () => {
	it('uses comma decimals and space thousands', () => {
		expect(formatNumber(1234567.891)).toBe('1 234 567,89')
		expect(formatNumber(1000, 0)).toBe('1 000')
		expect(formatNumber(999.5, 1)).toBe('999,5')
	})
	it('zeroes invalid input', () => {
		expect(formatNumber(NaN)).toBe('0.00')
		expect(formatNumber(undefined as any, 1)).toBe('0.0')
		expect(formatNumber(null as any)).toBe('0.00')
	})
})

describe('displayPhone', () => {
	it('passes through, empties undefined', () => {
		expect(displayPhone(null, '0601020304')).toBe('0601020304')
		expect(displayPhone(null, undefined)).toBe('')
	})
})

describe('arrToStr', () => {
	it('joins truthy parts', () => {
		expect(arrToStr(['a', undefined, '', 'b'])).toBe('a - b')
		expect(arrToStr('x')).toBe('x')
		expect(arrToStr(undefined)).toBe('')
		expect(arrToStr([])).toBe('')
	})
})

describe('mask', () => {
	it('keeps the last 4 chars', () => {
		expect(mask('1234567890')).toBe('******7890')
		expect(mask('abc')).toBe('abc')
		expect(mask(undefined)).toBe('')
	})
})

describe('suffixWithS', () => {
	it('pluralizes above 1', () => {
		expect(suffixWithS(2, 'jour')).toBe('jours')
		expect(suffixWithS(1.5, 'jour')).toBe('jours')
	})
	it('stays singular at 0, 1 and below', () => {
		expect(suffixWithS(0, 'jour')).toBe('jour')
		expect(suffixWithS(1, 'jour')).toBe('jour')
		expect(suffixWithS(0.5, 'jour')).toBe('jour')
		expect(suffixWithS(-3, 'jour')).toBe('jour')
	})
	it('never pluralizes units ending with ²', () => {
		expect(suffixWithS(10, 'm²')).toBe('m²')
	})
})

describe('toTitleCase', () => {
	it('handles dashes, underscores and camelCase', () => {
		expect(toTitleCase('hello-world_fooBar')).toBe('Hello World Foo Bar')
		expect(toTitleCase('HELLO')).toBe('Hello')
	})
})

describe('extractMailInfo', () => {
	it('parses "First Last <email>"', () => {
		expect(extractMailInfo('jean yves  Couet <JY@Firstly.Fun>')).toEqual({
			firstName: 'Jean-Yves',
			lastName: 'COUET',
			email: 'jy@firstly.fun',
		})
	})
	it('derives names from first.last@ emails', () => {
		expect(extractMailInfo('<Jean.Couet@Firstly.fun>,')).toEqual({
			firstName: 'Jean',
			lastName: 'COUET',
			email: 'jean.couet@firstly.fun',
		})
	})
	it('uses the local part as last name without a dot', () => {
		expect(extractMailInfo('couet@firstly.fun')).toEqual({
			firstName: '',
			lastName: 'COUET',
			email: 'couet@firstly.fun',
		})
	})
	it('keeps a plain name as last name', () => {
		expect(extractMailInfo(' <Couet>, ')).toEqual({ firstName: '', lastName: 'Couet', email: '' })
	})
	it('throws or empties on missing input', () => {
		expect(() => extractMailInfo('')).toThrow('No mail provided')
		expect(extractMailInfo('', false)).toEqual({ firstName: '', lastName: '', email: '' })
	})
})
