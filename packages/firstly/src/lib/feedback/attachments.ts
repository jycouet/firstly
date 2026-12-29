/** What GitHub's attachment upload takes. */
export const ATTACHMENT_TYPES = [
	'image/png',
	'image/jpeg',
	'image/gif',
	'image/webp',
	'image/svg+xml',
	'video/mp4',
	'video/quicktime',
	'video/webm',
]

// GitHub takes 10 MB, but the file rides the RPC as base64 (+33%) under SvelteKit's
// 10M BODY_SIZE_LIMIT, so 7 MB is what fits.
export const ATTACHMENT_MAX_MB = 7
export const ATTACHMENT_MAX_COUNT = 5

export type FeedbackAttachment = { url: string; name: string; contentType: string }

const REGEX_ASSET_URL = /^https:\/\/github\.com\/user-attachments\/assets\/[\w-]+$/
const REGEX_ALT_UNSAFE = /[[\]()\n\r]/g

export function isAssetUrl(url: string) {
	return REGEX_ASSET_URL.test(url)
}

/** GitHub renders a bare asset URL on its own line as a video player. */
export function attachmentMarkdown(a: FeedbackAttachment) {
	if (a.contentType.startsWith('video/')) return a.url
	return `![${a.name.replace(REGEX_ALT_UNSAFE, ' ')}](${a.url})`
}

/** Throws on anything but GitHub assets: the URLs come from the client. */
export function withAttachments(body: string, attachments: FeedbackAttachment[] = []) {
	if (attachments.length > ATTACHMENT_MAX_COUNT || !attachments.every((a) => isAssetUrl(a.url)))
		throw new Error('feedback: invalid attachments')
	return [body, ...attachments.map(attachmentMarkdown)].filter(Boolean).join('\n\n')
}
