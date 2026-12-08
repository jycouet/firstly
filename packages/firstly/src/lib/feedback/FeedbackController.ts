import { Allow, BackendMethod, EntityError, remult } from 'remult'
import { stry } from '@kitql/helpers'

import {
	ATTACHMENT_MAX_MB,
	ATTACHMENT_TYPES,
	withAttachments,
	type FeedbackAttachment,
} from './attachments'

async function getGitHub(query: string, variables?: Record<string, any>) {
	if (import.meta.env.SSR) {
		if (!remult.context.feedbackOptions.GITHUB_API_TOKEN) {
			console.error(`GITHUB_API_TOKEN not found in .env`)
			throw new EntityError({ message: 'Feedback module not well configured' })
		}

		const headers: Headers = new Headers({
			Authorization: 'Bearer ' + remult.context.feedbackOptions.GITHUB_API_TOKEN,
			'Content-Type': 'application/json',
		})
		const body = stry({ query, variables }, 0)
		const GITHUB_GRAPHQL_ENDPOINT = 'https://api.github.com/graphql'
		const response = await fetch(GITHUB_GRAPHQL_ENDPOINT, { method: 'POST', headers, body })
		const result = await response.json().catch(() => ({}))
		if (!response.ok || result.errors) {
			console.error(`GitHub ${response.status}`, body, stry(result))
		}
		// Rate limits (403) and outages come back without `data`: fail loud, not with a TypeError later.
		if (!result.data) {
			throw new EntityError({ message: `GitHub request failed (${response.status})` })
		}
		return result.data
	}
	return null
}

// Best-effort: the issue or comment already exists, a lost metadata comment must not fail the call.
async function addMetaData(issueId: string, obj: Record<string, any>) {
	if (import.meta.env.SSR) {
		try {
			await addMinimizedComment(issueId, obj)
		} catch (error) {
			console.error(`feedback metadata not saved on ${issueId}`, stry(obj), error)
		}
	}
}

async function addMinimizedComment(issueId: string, obj: Record<string, any>) {
	if (import.meta.env.SSR) {
		const commentToMinimize = await getGitHub(
			`mutation AddComment($input: AddCommentInput!) {
      addComment(input: $input) {
        commentEdge {
          node {
            id
          }
        }
      }
    }
    `,
			{
				input: {
					subjectId: issueId,
					body: `<pre>\n${JSON.stringify(obj, null, 2)}\n</pre>`,
				},
			},
		)

		await getGitHub(
			`mutation MinimizeComment($input: MinimizeCommentInput!) {
      minimizeComment(input: $input) {
        minimizedComment {
          isMinimized
        }
      }
    }
    `,
			{
				input: {
					subjectId: commentToMinimize.addComment.commentEdge.node.id,
					classifier: 'OFF_TOPIC',
				},
			},
		)
	}
}

type Label = { id: string; name: string }
type GitHubRepo = { name: string; owner: { login: string } }

/** Labels that make an issue feedback: what `getIssues` lists. */
function scopeLabels() {
	const o = remult.context.feedbackOptions
	if (o.milestones?.labels_filters?.length) return o.milestones.labels_filters
	return o.create_label ? [o.create_label] : []
}

function inFeedbackMilestone(milestone?: { title: string } | null) {
	const filter = remult.context.feedbackOptions.milestones?.title_filter
	return !!milestone && (!filter || milestone.title.includes(filter))
}

function inFeedbackScope(issue: {
	milestone?: { title: string } | null
	labels: { nodes: Label[] }
}) {
	const labels = scopeLabels()
	return (
		inFeedbackMilestone(issue.milestone) &&
		(labels.length === 0 || issue.labels.nodes.some((l) => labels.includes(l.name)))
	)
}

function isFeedbackRepo(r?: GitHubRepo) {
	const { repo } = remult.context.feedbackOptions
	return (
		!!r &&
		r.owner.login.toLowerCase() === repo.owner.toLowerCase() &&
		r.name.toLowerCase() === repo.name.toLowerCase()
	)
}

const notFeedbackIssue = () => new EntityError({ message: 'feedback: not a feedback issue' })
const notFeedbackMilestone = () =>
	new EntityError({ message: 'feedback: not a feedback milestone' })

// The token can write far more than feedback (node ids are global): never trust the caller's id.
async function feedbackIssue(issueId: string) {
	const data = await getGitHub(
		`query FeedbackIssue($id: ID!) {
      node(id: $id) {
        ... on Issue {
          id
          number
          title
          repository { name owner { login } }
          milestone { title }
          labels(first: 25) { nodes { id name } }
        }
      }
    }`,
		{ id: issueId },
	)
	const issue = data.node as {
		id: string
		number: number
		title: string
		repository?: GitHubRepo
		milestone?: { title: string } | null
		labels: { nodes: Label[] }
	} | null
	if (!issue || !isFeedbackRepo(issue.repository) || !inFeedbackScope(issue))
		throw notFeedbackIssue()
	return issue
}

/** Drops the highlight label: the user answered. */
function keptLabelIds(labels: Label[]) {
	const highlight = remult.context.feedbackOptions.highlight_label
	return (highlight ? labels.filter((c) => c.name !== highlight) : labels).map((c) => c.id)
}

export class FeedbackController {
	@BackendMethod({ allowed: Allow.authenticated, apiPrefix: 'ff/feedback' })
	static async getMilestones() {
		if (import.meta.env.SSR) {
			const data = await getGitHub(
				`query Milestones(
	      $repository: String!
	      $owner: String!
	      $filter: String
	      $take: Int = 25
	      $cursor: String
	    ) {
	      repository(name: $repository, owner: $owner) {
	        milestones(query: $filter, last: $take, after: $cursor, states: OPEN) {
	          pageInfo {
	            endCursor
	          }
	          nodes {
	            id
	            number
	            title
	          }
	        }
	      }
	    }
	    `,
				{
					repository: remult.context.feedbackOptions.repo.name,
					owner: remult.context.feedbackOptions.repo.owner,
					filter: remult.context.feedbackOptions.milestones?.title_filter ?? '',
				},
			)
			return (data.repository.milestones.nodes as { id: string; number: number; title: string }[]).map(
				(c) => {
					return {
						...c,
						title: c.title
							.replaceAll(remult.context.feedbackOptions.milestones?.title_filter ?? '', '')
							.trim(),
					}
				},
			)
		}
		throw new Error('feedback.getMilestones: server-only')
	}

	@BackendMethod({ allowed: Allow.authenticated, apiPrefix: 'ff/feedback' })
	static async getIssues(milestoneNumber: number, issueState: 'OPEN' | 'CLOSED') {
		if (import.meta.env.SSR) {
			const issueOrder =
				issueState === 'CLOSED'
					? { field: 'UPDATED_AT', direction: 'DESC' } // When close, the last issue updated.
					: null // When open take milestone order
			const data = await getGitHub(
				`query Issues(
	        $repository: String!
	        $owner: String!
	        $filters: IssueFilters
	        $milestoneNumber: Int!
	        $take: Int = 25
	        $cursor: String
	        $issueOrder: IssueOrder
	      ) {
	        repository(name: $repository, owner: $owner) {
	          milestone(number: $milestoneNumber) {
	            title
	            issues(first: $take, after: $cursor, filterBy: $filters, orderBy: $issueOrder) {
	              nodes {
	                id
	                number
	                titleHTML
	                state
	                createdAt
	                updatedAt
	                labels(first:10){
	                  nodes {
	                    name
	                  }
	                }
	              }
	            }
	          }
	        }
	      }			
	    `,
				{
					repository: remult.context.feedbackOptions.repo.name,
					owner: remult.context.feedbackOptions.repo.owner,
					milestoneNumber,
					filters: {
						// GitHub treats `labels: []` as "match nothing", so omit the key when unset.
						labels: scopeLabels().length ? scopeLabels() : undefined,
						states: [issueState],
					},
					issueOrder,
				},
			)
			if (!inFeedbackMilestone(data.repository.milestone)) throw notFeedbackMilestone()

			return data.repository.milestone.issues.nodes.map((issue: any) => {
				const labels: string[] = issue.labels.nodes.map((label: any) => label.name)
				const hasWaitingForAnswerLabel = remult.context.feedbackOptions.highlight_label
					? labels.some((name) => name.includes(remult.context.feedbackOptions.highlight_label!))
					: false
				return {
					id: issue.id,
					number: issue.number,
					titleHTML: issue.titleHTML,
					state: issue.state,
					createdAt: issue.createdAt,
					updatedAt: issue.updatedAt,
					labels,
					highlight: hasWaitingForAnswerLabel,
				}
			}) as {
				id: string
				number: number
				titleHTML: string
				state: string
				createdAt: string
				updatedAt: string
				/** GitHub label names. */
				labels: string[]
				highlight: boolean
			}[]
		}
		throw new Error('feedback.getIssues: server-only')
	}

	@BackendMethod({ allowed: Allow.authenticated, apiPrefix: 'ff/feedback' })
	static async getIssue(issueNumber: number) {
		if (import.meta.env.SSR) {
			const data = await getGitHub(
				`query Issue($repository: String!, $owner: String!, $issueNumber: Int!) {
	repository(name: $repository, owner: $owner) {
	  issue(number: $issueNumber) {
	    id
	    createdAt
	    bodyHTML
	    state
	    title
	    milestone { title }
	    labels(first: 25){
	      nodes{
	        id
	        name
	      }
	    }
	    comments(first: 100) {
	      nodes {
	        id
	        isMinimized
	        createdAt
	        body
	        bodyHTML
	        reactionGroups {
	          content
	          reactors(first: 1) {
	            totalCount
	          }
	        }
	      }
	    }
	  }
	}
	}
	    `,
				{
					repository: remult.context.feedbackOptions.repo.name,
					owner: remult.context.feedbackOptions.repo.owner,
					issueNumber,
				},
			)
			if (!data.repository.issue || !inFeedbackScope(data.repository.issue)) throw notFeedbackIssue()

			type Item = { bodyHTML: string; who?: string; createdAt: Date; public: boolean; title: string }
			const items: Item[] = []
			const firstItem: Item = {
				bodyHTML: data.repository.issue.bodyHTML,
				createdAt: data.repository.issue.createdAt,
				public: true,
				title: data.repository.issue.title,
			}
			items.push(firstItem)

			const comments = data.repository.issue.comments.nodes as {
				id: string
				isMinimized: boolean
				createdAt: string
				body: string
				bodyHTML: string
				reactionGroups: [
					{ content: 'THUMBS_UP'; reactors: { totalCount: number } },
					{ content: 'THUMBS_DOWN'; reactors: { totalCount: number } },
					{ content: 'LAUGH'; reactors: { totalCount: number } },
					{ content: 'HOORAY'; reactors: { totalCount: number } },
					{ content: 'CONFUSED'; reactors: { totalCount: number } },
					{ content: 'HEART'; reactors: { totalCount: number } },
					{ content: 'ROCKET'; reactors: { totalCount: number } },
					{ content: 'EYES'; reactors: { totalCount: number } },
				]
			}[]

			for (let i = 0; i < comments.length; i++) {
				if (comments[i].isMinimized) {
					const parsed = JSON.parse(
						comments[i].body.replaceAll('<pre>\n', '').replaceAll('\n</pre>', ''),
					)
					const last = items.at(-1)!
					last.who = parsed?.author ?? '???'
					last.public = true
				} else {
					const nbEye = comments[i].reactionGroups.find((c) => c.content === 'EYES')?.reactors.totalCount

					items.push({
						bodyHTML: comments[i].bodyHTML,
						createdAt: new Date(comments[i].createdAt),
						public: nbEye && nbEye > 0 ? true : false,
						title: data.repository.issue.title,
					})
				}
			}

			const hasWaitingForAnswerLabel = remult.context.feedbackOptions.highlight_label
				? data.repository.issue.labels.nodes.some((label: any) =>
						label.name.includes(remult.context.feedbackOptions.highlight_label),
					)
				: false

			const toRet = {
				id: data.repository.issue.id,
				state: data.repository.issue.state,
				items: items.filter((c) => c.public),
				labels: data.repository.issue.labels.nodes,
				highlight: hasWaitingForAnswerLabel,
				title: data.repository.issue.title,
			}
			return toRet
		}
		throw new Error('feedback.getIssue: server-only')
	}

	@BackendMethod({ allowed: Allow.authenticated, apiPrefix: 'ff/feedback' })
	static async createIssue(
		milestoneId: string,
		title: string,
		body: string,
		metadata: { page: string },
		/** Extra label names applied on top of `create_label` (unknown names are ignored). */
		labels: string[] = [],
		attachments: FeedbackAttachment[] = [],
	) {
		if (import.meta.env.SSR) {
			const fullBody = withAttachments(body, attachments)
			const repoInfo = await getGitHub(
				`query RepoInfo(
	        $repository: String!
	        $owner: String!
	        $milestoneId: ID!
	      ) {
	        repository(name: $repository, owner: $owner) {
	          id
	          labels(first: 25){
	            nodes{
	              id
	              name
	            }
	          }
	        }
	        milestone: node(id: $milestoneId) {
	          ... on Milestone { title repository { id } }
	        }
	      }`,
				{
					repository: remult.context.feedbackOptions.repo.name,
					owner: remult.context.feedbackOptions.repo.owner,
					milestoneId,
				},
			)

			const repoInfoData = repoInfo.repository as {
				id: string
				labels: { nodes: { id: string; name: string }[] }
			}
			const milestone = repoInfo.milestone as { title: string; repository?: { id: string } } | null
			if (milestone?.repository?.id !== repoInfoData.id || !inFeedbackMilestone(milestone)) {
				throw notFeedbackMilestone()
			}

			const wanted = new Set([remult.context.feedbackOptions.create_label, ...labels])
			const labelIds = repoInfoData.labels.nodes.filter((c) => wanted.has(c.name)).map((c) => c.id)

			const newIssue = await getGitHub(
				`mutation CreateIssue($input: CreateIssueInput!) {
	      createIssue(input: $input) {
	        issue {
	          id
	          number
	        }
	      }
	    }
	    `,
				{
					input: {
						repositoryId: repoInfoData.id,
						milestoneId: milestoneId,
						labelIds,
						title: title ?? 'New Feedback (wo title...)',
						body: fullBody,
					},
				},
			)

			const toRet = newIssue.createIssue.issue as { id: string; number: number }

			const feedbackMetadata =
				remult.context.feedbackOptions.transformMetadata?.({
					user: remult.user,
					metadata,
				}) ?? metadata
			await addMetaData(toRet.id, feedbackMetadata)

			remult.context.feedbackOptions.saved?.({
				number: toRet.number,
				title: title,
				body: fullBody,
				metadata: feedbackMetadata,
			})

			return toRet
		}
		throw new Error('feedback.createIssue: server-only')
	}

	@BackendMethod({ allowed: Allow.authenticated, apiPrefix: 'ff/feedback' })
	static async addCommentOnIssue(
		issueId: string,
		/** Ignored: re-read server-side. */
		_issueNumber: number,
		/** Ignored: re-read server-side. */
		_title: string,
		body: string,
		metadata: { page: string },
		/** Ignored: re-read server-side. */
		_labels: Label[],
		attachments: FeedbackAttachment[] = [],
	) {
		if (import.meta.env.SSR) {
			const fullBody = withAttachments(body, attachments)
			const issue = await feedbackIssue(issueId)
			const inputComment: { subjectId: string; body: string } = {
				subjectId: issue.id,
				body: fullBody,
			}

			const inputIssue: { id: string; labelIds: string[] } = {
				id: issue.id,
				labelIds: keptLabelIds(issue.labels.nodes),
			}

			await getGitHub(
				`mutation AddComment($inputComment: AddCommentInput!, $inputIssue: UpdateIssueInput!) {
	        addComment(input: $inputComment) {
	          commentEdge {
	            node {
	              id
	            }
	          }
	        }
	        updateIssue(input: $inputIssue) {
	          issue {
	            id
	          }
	        }
	      }
	      `,
				{
					inputComment,
					inputIssue,
				},
			)

			const feedbackMetadata =
				remult.context.feedbackOptions.transformMetadata?.({
					user: remult.user,
					metadata,
				}) ?? metadata
			await addMetaData(issue.id, feedbackMetadata)

			remult.context.feedbackOptions.saved?.({
				number: issue.number,
				title: issue.title,
				body: fullBody,
				metadata: feedbackMetadata,
			})

			return 'done'
		}
		throw new Error('feedback.addCommentOnIssue: server-only')
	}

	@BackendMethod({ allowed: Allow.authenticated, apiPrefix: 'ff/feedback' })
	static async close(
		issueId: string,
		/** Ignored: re-read server-side. */
		_labels: Label[] = [],
	) {
		if (import.meta.env.SSR) {
			const issue = await feedbackIssue(issueId)
			const inputClose: { issueId: string } = {
				issueId: issue.id,
			}

			const inputIssue: { id: string; labelIds: string[] } = {
				id: issue.id,
				labelIds: keptLabelIds(issue.labels.nodes),
			}

			await getGitHub(
				`mutation CloseIssue($inputIssue: UpdateIssueInput!, $inputClose: CloseIssueInput!) {
	        updateIssue(input: $inputIssue) {
	          issue {
	            id
	          }
	        }
	        closeIssue(input: $inputClose) {
	          issue {
	            id
	          }
	        }
	      }
	      `,
				{
					inputIssue,
					inputClose,
				},
			)

			return 'done'
		}
		throw new Error('feedback.close: server-only')
	}

	@BackendMethod({ allowed: Allow.authenticated, apiPrefix: 'ff/feedback' })
	static async reOpen(issueId: string) {
		if (import.meta.env.SSR) {
			const issue = await feedbackIssue(issueId)
			const input: { issueId: string } = {
				issueId: issue.id,
			}

			await getGitHub(
				`mutation ReOpenIssue($input: ReopenIssueInput!) {
	        reopenIssue(input: $input) {
	          issue {
	            id
	          }
	        }
	      }
	      `,
				{
					input,
				},
			)

			return 'done'
		}
		throw new Error('feedback.reOpen: server-only')
	}

	/**
	 * One file per call, as it is picked: each gets the whole body limit, and a refused
	 * file shows before Send. @returns the asset URL to pass back as an attachment.
	 */
	@BackendMethod({ allowed: Allow.authenticated, apiPrefix: 'ff/feedback', transactional: false })
	static async uploadAttachment(base64: string, name: string, contentType: string) {
		if (import.meta.env.SSR) {
			if (!ATTACHMENT_TYPES.includes(contentType))
				throw new EntityError({ message: 'feedback.uploadAttachment: type' })
			const bytes = Buffer.from(base64, 'base64')
			if (bytes.length > ATTACHMENT_MAX_MB * 1024 * 1024)
				throw new EntityError({ message: 'feedback.uploadAttachment: size' })
			const { uploadGithubAttachment } = await import('./server/uploadGithubAttachment')
			const { GITHUB_API_TOKEN, repo } = remult.context.feedbackOptions
			return uploadGithubAttachment({ token: GITHUB_API_TOKEN, repo, bytes, name, contentType })
		}
		throw new Error('feedback.uploadAttachment: server-only')
	}
}
