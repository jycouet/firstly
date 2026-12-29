import { describe, expect, it, vi } from 'vitest'

import { FeedbackAttachmentPicker } from './FeedbackAttachmentPicker.svelte'

const asset = 'https://github.com/user-attachments/assets/abc'
const png = (name = 'a.png') => new File(['x'], name, { type: 'image/png' })

describe('FeedbackAttachmentPicker', () => {
	it('uploads each file and exposes the attachments', async () => {
		const upload = vi.fn().mockResolvedValue(asset)
		const picker = new FeedbackAttachmentPicker({ upload })

		await picker.attach([png()])

		expect(upload).toHaveBeenCalledWith('eA==', 'a.png', 'image/png')
		expect(picker.uploading).toBe(false)
		expect(picker.attachments).toEqual([{ url: asset, name: 'a.png', contentType: 'image/png' }])
	})

	it('rejects by type, count and failed upload', async () => {
		const onReject = vi.fn()
		const upload = vi.fn().mockResolvedValue(asset)
		const picker = new FeedbackAttachmentPicker({ upload, onReject })

		await picker.attach([new File(['x'], 'a.exe', { type: 'application/x-msdownload' })])
		await picker.attach(Array.from({ length: 6 }, (_, i) => png(`${i}.png`)))
		expect(picker.full).toBe(true)
		upload.mockRejectedValueOnce(new Error('boom'))
		picker.remove(picker.picked[0].id)
		await picker.attach([png('fail.png')])

		expect(onReject.mock.calls.map(([f, r]) => `${f.name}:${r}`)).toEqual([
			'a.exe:type',
			'5.png:count',
			'fail.png:upload',
		])
		expect(picker.picked).toHaveLength(4)
	})
})
