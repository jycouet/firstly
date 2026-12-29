import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { InMemoryDataProvider, remult } from 'remult'

import { FeedbackController } from './FeedbackController'

const ok = (data: unknown) => new Response(JSON.stringify({ data }), { status: 200 })
const rateLimited = () =>
	new Response(JSON.stringify({ message: 'You have exceeded a secondary rate limit' }), {
		status: 403,
	})

const repoInfo = {
	repository: { id: 'R1', labels: { nodes: [] } },
	milestone: { title: 'Sprint', repository: { id: 'R1' } },
}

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
			.mockResolvedValueOnce(ok(repoInfo))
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
			.mockResolvedValueOnce(ok(repoInfo))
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

describe('feedback scope', () => {
	const repository = { name: 'r', owner: { login: 'o' } }
	const feedbackIssue = {
		id: 'I1',
		number: 1,
		title: 'mine',
		repository,
		milestone: { title: '[FB] Sprint' },
		labels: {
			nodes: [
				{ id: 'L_FB', name: 'fb' },
				{ id: 'L_WAIT', name: 'Waiting' },
			],
		},
	}

	let sent: { query: string; variables: Record<string, any> }[]
	const github = (node: unknown) =>
		vi.spyOn(globalThis, 'fetch').mockImplementation(async (_url, init) => {
			const body = JSON.parse(init!.body as string)
			sent.push(body)
			if (body.query.includes('FeedbackIssue')) return ok({ node })
			return ok({ any: { issue: { id: 'x' } } })
		})
	const mutations = () => sent.filter((c) => c.query.trim().startsWith('mutation'))

	beforeEach(() => {
		sent = []
		remult.dataProvider = new InMemoryDataProvider()
		remult.context.feedbackOptions = {
			GITHUB_API_TOKEN: 'token',
			repo: { owner: 'o', name: 'r' },
			milestones: { title_filter: '[FB]' },
			highlight_label: 'Waiting',
		}
		vi.spyOn(console, 'error').mockImplementation(() => {})
	})
	afterEach(() => vi.restoreAllMocks())

	it.each([
		['an issue of another repo', { ...feedbackIssue, repository: { ...repository, name: 'other' } }],
		['a pull request', {}],
		['an unknown id', null],
		['an issue outside a feedback milestone', { ...feedbackIssue, milestone: { title: 'Roadmap' } }],
	])('refuses to act on %s', async (_, node) => {
		github(node)
		await expect(FeedbackController.close('X', [])).rejects.toThrow('not a feedback issue')
		await expect(FeedbackController.reOpen('X')).rejects.toThrow('not a feedback issue')
		await expect(
			FeedbackController.addCommentOnIssue('X', 1, 't', 'b', { page: '/' }, []),
		).rejects.toThrow('not a feedback issue')
		expect(mutations()).toEqual([])
	})

	it('labels_filters narrows the scope, create_label stays in it', async () => {
		const { feedbackOptions } = remult.context
		feedbackOptions.milestones = { title_filter: '[FB]', labels_filters: ['app'] }
		github(feedbackIssue)
		await expect(FeedbackController.reOpen('I1')).rejects.toThrow('not a feedback issue')
		feedbackOptions.create_label = 'fb'
		await expect(FeedbackController.reOpen('I1')).resolves.toBe('done')
	})

	it('closes with labels re-read server-side', async () => {
		github(feedbackIssue)
		await FeedbackController.close('I1', [{ id: 'L_OTHER', name: 'other' }])
		const [close] = mutations()
		expect(close.variables.inputIssue).toEqual({ id: 'I1', labelIds: ['L_FB'] })
		expect(close.variables.inputClose).toEqual({ issueId: 'I1' })
	})

	it('comments with labels, number and title re-read server-side', async () => {
		github(feedbackIssue)
		const saved = vi.fn()
		remult.context.feedbackOptions.saved = saved
		await FeedbackController.addCommentOnIssue('I1', 999, 'fake', 'b', { page: '/' }, [
			{ id: 'L_OTHER', name: 'other' },
		])
		const [comment] = mutations()
		expect(comment.variables.inputIssue).toEqual({ id: 'I1', labelIds: ['L_FB'] })
		expect(saved).toHaveBeenCalledWith(expect.objectContaining({ number: 1, title: 'mine' }))
	})

	it.each([
		['outside title_filter', { title: 'Roadmap', repository: { id: 'R1' } }],
		['of another repo', { title: '[FB] Sprint', repository: { id: 'R2' } }],
		['that does not exist', null],
	])('createIssue refuses a milestone %s', async (_, milestone) => {
		const fetch = vi
			.spyOn(globalThis, 'fetch')
			.mockResolvedValueOnce(ok({ repository: { id: 'R1', labels: { nodes: [] } }, milestone }))
			.mockResolvedValue(ok({ createIssue: { issue: { id: 'I1', number: 1 } } }))
		await expect(FeedbackController.createIssue('M', 't', 'b', { page: '/' })).rejects.toThrow(
			'not a feedback milestone',
		)
		expect(fetch).toHaveBeenCalledTimes(1)
	})

	it('getIssue refuses an issue outside a feedback milestone', async () => {
		vi
			.spyOn(globalThis, 'fetch')
			.mockResolvedValueOnce(
				ok({ repository: { issue: { ...feedbackIssue, milestone: null, comments: { nodes: [] } } } }),
			)
		await expect(FeedbackController.getIssue(1)).rejects.toThrow('not a feedback issue')
	})

	it('getIssues refuses a milestone outside title_filter', async () => {
		vi
			.spyOn(globalThis, 'fetch')
			.mockResolvedValueOnce(
				ok({ repository: { milestone: { title: 'Roadmap', issues: { nodes: [] } } } }),
			)
		await expect(FeedbackController.getIssues(3, 'OPEN')).rejects.toThrow('not a feedback milestone')
	})
})
