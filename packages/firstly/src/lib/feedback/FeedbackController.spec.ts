import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { InMemoryDataProvider, remult } from 'remult'

import { FeedbackController } from './FeedbackController'

const ok = (data: unknown) => new Response(JSON.stringify({ data }), { status: 200 })
const rateLimited = () =>
	new Response(JSON.stringify({ message: 'You have exceeded a secondary rate limit' }), {
		status: 403,
	})

describe('feedback createIssue', () => {
	beforeEach(() => {
		// Not a proxy: backend methods run in-process instead of over HTTP.
		remult.dataProvider = new InMemoryDataProvider()
		remult.context.feedbackOptions = {
			GITHUB_API_TOKEN: 'token',
			repo: { owner: 'o', name: 'r' },
		}
		vi.spyOn(console, 'error').mockImplementation(() => {})
	})
	afterEach(() => vi.restoreAllMocks())

	it('returns the created issue when the metadata comment fails', async () => {
		const fetch = vi
			.spyOn(globalThis, 'fetch')
			.mockResolvedValueOnce(ok({ repository: { id: 'R1', labels: { nodes: [] } } }))
			.mockResolvedValueOnce(ok({ createIssue: { issue: { id: 'I1', number: 151 } } }))
			.mockResolvedValueOnce(rateLimited())

		const issue = await FeedbackController.createIssue('M1', 'title', 'body', { page: '/x' })

		expect(issue).toEqual({ id: 'I1', number: 151 })
		expect(fetch).toHaveBeenCalledTimes(3)
	})

	it('throws a clear error when GitHub answers without data', async () => {
		vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(rateLimited())

		await expect(FeedbackController.createIssue('M1', 't', 'b', { page: '/x' })).rejects.toThrow(
			'GitHub request failed (403)',
		)
	})
})

describe('feedback attachments', () => {
	const asset = 'https://github.com/user-attachments/assets/abc'

	beforeEach(() => {
		remult.dataProvider = new InMemoryDataProvider()
		remult.context.feedbackOptions = {
			GITHUB_API_TOKEN: 'token',
			repo: { owner: 'o', name: 'r' },
		}
		vi.spyOn(console, 'error').mockImplementation(() => {})
	})
	afterEach(() => vi.restoreAllMocks())

	it('appends attachments to the issue body', async () => {
		const fetch = vi
			.spyOn(globalThis, 'fetch')
			.mockResolvedValueOnce(ok({ repository: { id: 'R1', labels: { nodes: [] } } }))
			.mockResolvedValueOnce(ok({ createIssue: { issue: { id: 'I1', number: 1 } } }))
			.mockResolvedValue(rateLimited())

		await FeedbackController.createIssue(
			'M1',
			't',
			'body',
			{ page: '/x' },
			[],
			[{ url: asset, name: 'shot', contentType: 'image/png' }],
		)

		const sent = JSON.parse(fetch.mock.calls[1][1]!.body as string)
		expect(sent.variables.input.body).toBe(`body\n\n![shot](${asset})`)
	})

	it('refuses a foreign attachment URL', async () => {
		const fetch = vi.spyOn(globalThis, 'fetch')
		await expect(
			FeedbackController.createIssue(
				'M1',
				't',
				'b',
				{ page: '/x' },
				[],
				[{ url: 'https://evil.com/x.png', name: 'x', contentType: 'image/png' }],
			),
		).rejects.toThrow()
		expect(fetch).not.toHaveBeenCalled()
	})

	it('uploads to GitHub and returns the asset URL', async () => {
		const fetch = vi
			.spyOn(globalThis, 'fetch')
			.mockResolvedValueOnce(new Response(JSON.stringify({ id: 42 })))
			.mockResolvedValueOnce(new Response(JSON.stringify({ url: asset })))

		const url = await FeedbackController.uploadAttachment(btoa('png'), 'a.png', 'image/png')

		expect(url).toBe(asset)
		expect(String(fetch.mock.calls[1][0])).toContain('repository_id=42')
	})

	it('refuses a file type GitHub would not take', async () => {
		await expect(
			FeedbackController.uploadAttachment(btoa('x'), 'a.exe', 'application/x-msdownload'),
		).rejects.toThrow()
	})
})
