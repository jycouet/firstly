import { describe, expect, it } from 'vitest'

import { attachmentMarkdown, isAssetUrl, withAttachments } from './attachments'

const asset = 'https://github.com/user-attachments/assets/0a1b-2c3d'

describe('feedback attachments', () => {
	it('only accepts GitHub asset URLs', () => {
		expect(isAssetUrl(asset)).toBe(true)
		expect(isAssetUrl('https://evil.com/user-attachments/assets/x')).toBe(false)
		expect(isAssetUrl(`${asset})![x](https://evil.com`)).toBe(false)
	})

	it('renders images as markdown, videos as a bare URL', () => {
		expect(attachmentMarkdown({ url: asset, name: 'a [b](c)', contentType: 'image/png' })).toBe(
			`![a  b  c ](${asset})`,
		)
		expect(attachmentMarkdown({ url: asset, name: 'v', contentType: 'video/mp4' })).toBe(asset)
	})

	it('appends attachments to the body', () => {
		expect(withAttachments('hello', [{ url: asset, name: 'v', contentType: 'video/mp4' }])).toBe(
			`hello\n\n${asset}`,
		)
		expect(withAttachments('', [{ url: asset, name: 'v', contentType: 'video/mp4' }])).toBe(asset)
		expect(withAttachments('hello')).toBe('hello')
	})

	it('throws on foreign URLs or too many files', () => {
		expect(() =>
			withAttachments('x', [{ url: 'https://evil.com/a.png', name: 'a', contentType: 'image/png' }]),
		).toThrow()
		const six = Array.from({ length: 6 }, () => ({ url: asset, name: 'a', contentType: 'image/png' }))
		expect(() => withAttachments('x', six)).toThrow()
	})
})
