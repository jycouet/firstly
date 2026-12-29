import { describe, expect, it } from 'vitest'

import { checkEmail, createValidators, resolveMessage } from './FF_Validators'

describe('checkEmail', () => {
	it('accepts empty (required is a separate concern)', () => {
		expect(checkEmail('')).toBe(true)
	})

	it.each(['jy@firstly.fun', 'a.b+c@sub.domain.io', 'JY@FIRSTLY.FUN'])('accepts %s', (v) => {
		expect(checkEmail(v)).toBe(true)
	})

	it.each(['nope', 'a@b', 'a b@c.de', '@c.de', 'a@.de', 'a@ c.de', 'a@b.de x'])(
		'rejects shape %s',
		(v) => {
			expect(checkEmail(v)).toBe('Invalid email')
		},
	)

	it.each(['a@b..de', 'a@.b.de', 'a@b.de.'])('rejects domain %s', (v) => {
		expect(checkEmail(v)).toBe('Invalid domain')
	})

	it('rejects a one-letter tld', () => {
		expect(checkEmail('a@b.c')).toBe('Invalid domain')
	})

	it.each(
		[
			'example.com',
			'EXAMPLE.net',
			'example.org',
			'test.com',
			'test.net',
			'test.org',
			'foo.com',
			'foo.bar',
			'bar.com',
			'baz.com',
			'domain.com',
			'mail.com',
		].map((d) => `a@${d}`),
	)('blocks domain %s', (v) => {
		expect(checkEmail(v)).toBe('Test/example email not accepted')
	})

	it.each(['a@my.test', 'a@site.example', 'a@x.invalid', 'a@box.localhost', 'a@pc.local'])(
		'blocks tld %s',
		(v) => {
			expect(checkEmail(v)).toBe('Test/example TLD not accepted')
		},
	)
})

describe('createValidators', () => {
	it('overrides a subset of messages, keeps defaults for the rest', () => {
		const v = createValidators({ email: { invalid: 'Email invalide' } })
		expect(v.checkEmail('nope')).toBe('Email invalide')
		expect(v.checkEmail('a@example.com')).toBe('Test/example email not accepted')
	})

	it('resolves function messages at validation time', () => {
		let locale = 'en'
		const v = createValidators({
			email: { blockedTld: () => (locale === 'fr' ? 'TLD refusé' : 'TLD no') },
		})
		expect(v.checkEmail('a@b.test')).toBe('TLD no')
		locale = 'fr'
		expect(v.checkEmail('a@b.test')).toBe('TLD refusé')
	})

	it('exposes a remult validator', () => {
		expect(createValidators().email).toBeTypeOf('function')
	})
})

describe('resolveMessage', () => {
	it('returns literals and calls functions', () => {
		expect(resolveMessage('x')).toBe('x')
		expect(resolveMessage(() => 'y')).toBe('y')
	})
})
