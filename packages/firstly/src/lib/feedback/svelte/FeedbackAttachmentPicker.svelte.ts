import {
	ATTACHMENT_MAX_COUNT,
	ATTACHMENT_MAX_MB,
	ATTACHMENT_TYPES,
	type FeedbackAttachment,
} from '../attachments'
import { FeedbackController } from '../FeedbackController'

export type FeedbackAttachmentReject = 'type' | 'size' | 'upload'

export type FeedbackAttachmentPickerOptions = {
	/** Defaults to firstly's `FeedbackController.uploadAttachment`. @returns the asset URL. */
	upload?: (base64: string, name: string, contentType: string) => Promise<string>
	onReject?: (file: File, reason: FeedbackAttachmentReject) => void
}

type Picked = { id: number; name: string; contentType: string; url?: string }

function fileToBase64(file: File): Promise<string> {
	return new Promise((resolve, reject) => {
		const reader = new FileReader()
		reader.onload = () => {
			const result = String(reader.result)
			resolve(result.slice(result.indexOf(',') + 1))
		}
		reader.onerror = () => reject(reader.error)
		reader.readAsDataURL(file)
	})
}

export class FeedbackAttachmentPicker {
	picked = $state<Picked[]>([])
	uploading = $derived(this.picked.some((p) => !p.url))
	#nextId = 0
	#upload: NonNullable<FeedbackAttachmentPickerOptions['upload']>
	#onReject: FeedbackAttachmentPickerOptions['onReject']

	constructor(o: FeedbackAttachmentPickerOptions = {}) {
		this.#upload = o.upload ?? FeedbackController.uploadAttachment
		this.#onReject = o.onReject
	}

	/** The uploaded ones, ready for `createIssue` / `addCommentOnIssue`. */
	get attachments(): FeedbackAttachment[] {
		return this.picked.flatMap((p) =>
			p.url ? [{ url: p.url, name: p.name, contentType: p.contentType }] : [],
		)
	}

	// Uploaded as picked, so a refused file shows now and Send only waits on the issue.
	attach = async (files: File[]) => {
		for (const file of files) {
			if (this.picked.length >= ATTACHMENT_MAX_COUNT) return
			if (!ATTACHMENT_TYPES.includes(file.type)) {
				this.#onReject?.(file, 'type')
				continue
			}
			if (file.size > ATTACHMENT_MAX_MB * 1024 * 1024) {
				this.#onReject?.(file, 'size')
				continue
			}
			const id = this.#nextId++
			this.picked.push({ id, name: file.name, contentType: file.type })
			try {
				const url = await this.#upload(await fileToBase64(file), file.name, file.type)
				const p = this.picked.find((x) => x.id === id)
				if (p) p.url = url
			} catch {
				this.picked = this.picked.filter((x) => x.id !== id)
				this.#onReject?.(file, 'upload')
			}
		}
	}

	onpaste = (e: ClipboardEvent) => {
		const files = [...(e.clipboardData?.files ?? [])]
		if (!files.length) return
		e.preventDefault()
		void this.attach(files)
	}

	remove = (id: number) => {
		this.picked = this.picked.filter((x) => x.id !== id)
	}

	clear = () => {
		this.picked = []
	}
}
