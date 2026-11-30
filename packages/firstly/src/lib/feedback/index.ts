import { FeedbackController } from './FeedbackController'
import type { FeedbackOptions } from './types'

export { FeedbackController }
export type { FeedbackOptions }
export {
	ATTACHMENT_MAX_COUNT,
	ATTACHMENT_MAX_MB,
	ATTACHMENT_TYPES,
	attachmentMarkdown,
	isAssetUrl,
	withAttachments,
	type FeedbackAttachment,
} from './attachments'

declare module 'remult' {
	export interface RemultContext {
		feedbackOptions: FeedbackOptions
	}
}
