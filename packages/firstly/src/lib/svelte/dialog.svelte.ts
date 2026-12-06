import { getContext, setContext, type Component, type ComponentProps, type Snippet } from 'svelte'

import type { BaseItemLight } from '../core/BaseEnum.js'
import { resolveMessage, type LocalizedMessage } from '../core/FF_Validators.js'

export { resolveMessage }

/**
 * `dialog` - firstly's headless async dialog layer (Svelte 5 runes).
 *
 * It owns the *logic* only - the queue, the async resolution, the dismissal rules. It ships
 * **no markup**: mount `<FF_DialogManager>` once and give it your own `shell` / `confirm` /
 * `prompt` snippets, so each app styles the dialog however it likes (Tailwind or otherwise)
 * while sharing this behaviour. The dialog body is a snippet receiving a `close(result?)` callback.
 *
 * One result contract for all three: `show` / `confirm` / `prompt` resolve a `DialogResult`
 * (`{ ok: true, data } | { ok: false }`). `confirm` carries no `data` (read `.ok`); `prompt`'s
 * `data` is the trimmed string. So `{ ok }` always means "went through" and `ok: false` means
 * cancelled/dismissed - no per-method `boolean` / `null` special-casing.
 *
 * ```svelte
 * import { dialog } from 'firstly/svelte'
 *
 * {#snippet body(close)}
 *   <input bind:value={name} />
 *   <button onclick={() => close({ ok: true, data: { name } })}>OK</button>
 *   <button onclick={() => close()}>Cancel</button>
 * {/snippet}
 *
 * const r = await dialog.show(body, { dismissible: true })
 * if (r.ok) { ...r.data }
 * ```
 */

/**
 * The unified result of every `dialog.*` call. `{ ok: true, data }` = went through (confirmed /
 * submitted), `{ ok: false }` = cancelled or dismissed. `confirm` uses `DialogResult<void>` (no
 * meaningful `data` - read `.ok`); `prompt` is `DialogResult<string>`; `show<T>` is `DialogResult<T>`.
 */
export type DialogResult<T = void> = { ok: true; data: T } | { ok: false }

export type DialogClose<T = unknown> = (result?: { ok: true; data: T } | { ok: false } | T) => void

export type DialogOptions = {
	/** Allow closing via Escape / backdrop / close button. Default true. */
	dismissible?: boolean
	/** Hook to confirm closure (e.g. dirty-form check). Return false to keep it open. */
	allowClose?: () => boolean | Promise<boolean>
	/** Width preset, passed through to your shell snippet. */
	width?: 'sm' | 'md' | 'lg'
	/** Heading on the title line: a label, or an item (`caption`, `icon`, `href`). */
	title?: LocalizedMessage | BaseItemLight
	/** Classes for the body wrapper, e.g. `w-[90vw]`. */
	class?: string
	/** A delete key on the title line: removes what the dialog edits, `true` once it is gone (the dialog closes). */
	remove?: () => Promise<boolean>
}

type DialogItemOptions = Required<Pick<DialogOptions, 'dismissible' | 'width'>> &
	Pick<DialogOptions, 'allowClose' | 'title' | 'class' | 'remove'>

const itemOptions = (o: DialogOptions): DialogItemOptions => ({
	dismissible: o.dismissible ?? true,
	width: o.width ?? 'md',
	allowClose: o.allowClose,
	title: o.title,
	class: o.class,
	remove: o.remove,
})

/** A title label (string or message fn) as an item, so a shell renders one shape. */
export const dialogTitleItem = (
	title: LocalizedMessage | BaseItemLight | undefined,
): BaseItemLight | undefined =>
	title === undefined
		? undefined
		: typeof title === 'object'
			? title
			: { caption: resolveMessage(title) }

const TITLE_ACTIONS = Symbol('ff-dialog-title-actions')

/** Internal (manager): where one dialog's body hands over its title-line actions. */
export const provideDialogTitleActions = (set: (actions: Snippet) => void) =>
	setContext(TITLE_ACTIONS, set)

/** From a dialog body, during init: puts `actions` on the title line, outside what scrolls. */
export const dialogTitleActions = (actions: Snippet) =>
	getContext<((actions: Snippet) => void) | undefined>(TITLE_ACTIONS)?.(actions)

/** How a `show`/`open` dialog body is rendered: an inline snippet, or a component + props. */
export type DialogRender =
	| { kind: 'snippet'; body: Snippet<[DialogClose]> }
	| { kind: 'component'; component: Component<any>; props: Record<string, unknown> }

/** Infer the close-data type a component resolves, from its `close: DialogClose<T>` prop. */
export type DialogDataOf<C extends Component<any>> =
	ComponentProps<C> extends { close?: DialogClose<infer T> } ? T : unknown

export type DialogItem = {
	id: number
	render: DialogRender
	options: DialogItemOptions
	resolve: (r: DialogResult<unknown>) => void
}

/** Confirms are rendered by `FF_DialogManager` via your `confirm` snippet - no body to write, just a string. */
export type ConfirmItem = {
	id: number
	/** Omitted only by `confirmDelete`: `<FF_Config>`'s `messages.delete.message(topic)` (then the built-in). */
	message?: LocalizedMessage
	/** Set by `confirmDelete`: unset labels fall back to `messages.delete` before the generic ones. */
	delete?: { topic?: string }
	title?: LocalizedMessage
	/** Omitted = fall back to `<FF_Config>`'s `messages.confirm` (then the built-in). */
	confirmLabel?: LocalizedMessage
	/** Omitted = fall back to `<FF_Config>`'s `messages.cancel` (then the built-in). */
	cancelLabel?: LocalizedMessage
	/** Style the confirm action as destructive. */
	danger: boolean
	resolve: (r: DialogResult<void>) => void
}

/** A single-text-input prompt, rendered by `FF_DialogManager` (built-in default or your `prompt` snippet). */
export type PromptItem = {
	id: number
	title?: LocalizedMessage
	label?: LocalizedMessage
	placeholder?: string
	initial: string
	/** Omitted = fall back to `<FF_Config>`'s `messages.ok` (then the built-in). */
	confirmLabel?: LocalizedMessage
	/** Omitted = fall back to `<FF_Config>`'s `messages.cancel` (then the built-in). */
	cancelLabel?: LocalizedMessage
	/** Optional live hint under the field (e.g. a derived key preview). */
	hint?: (value: string) => string
	resolve: (r: DialogResult<string>) => void
}

/** Args handed to your dialog `shell` snippet - render a backdrop + panel, then `{@render body(close)}`. */
export type DialogShellArgs = {
	id: number
	body: Snippet<[DialogClose]>
	/** Close with an explicit result, e.g. `close({ ok: true, data })`. */
	close: DialogClose
	/** Dismiss (Esc / backdrop / close button) - honours `dismissible` + `allowClose`. */
	dismiss: () => void
	dismissible: boolean
	width: 'sm' | 'md' | 'lg'
	isTop: boolean
	/** Render it in `FF_DialogTitle`, so the dialog is named after it. */
	title?: BaseItemLight
	/** What the body handed over with `dialogTitleActions`, for the title line. */
	actions?: Snippet
	/** Runs the `remove` option, then closes once it reports success. */
	remove?: () => Promise<void>
	/** Classes for the body wrapper. */
	class?: string
}

/** Args handed to your `confirm` snippet. Labels arrive already resolved to strings. */
export type DialogConfirmArgs = {
	id: number
	message: string
	title?: string
	confirmLabel: string
	cancelLabel: string
	danger: boolean
	confirm: () => void
	cancel: () => void
	isTop: boolean
}

/** Args handed to your `actions` snippet (the cancel / save footer of `<FF_DialogActions>`). */
export type DialogActionsArgs = {
	cancel: () => void
	cancelLabel: string
	saveLabel: string
	/** A save is running: disable submit. */
	saving: boolean
	/** Submit can't run yet (e.g. a required field is empty). */
	disabled: boolean
	class?: string
}

/** Args handed to your `prompt` snippet. Labels arrive already resolved to strings. */
export type DialogPromptArgs = {
	id: number
	title?: string
	label?: string
	placeholder?: string
	initial: string
	confirmLabel: string
	cancelLabel: string
	submit: (value: string) => void
	cancel: () => void
}

let _dialogs = $state<DialogItem[]>([])
let _confirms = $state<ConfirmItem[]>([])
let _prompts = $state<PromptItem[]>([])
let _nextId = 1

async function tryClose(d: DialogItem, result: DialogResult<unknown>, force = false) {
	if (!result.ok && !force && d.options.allowClose) {
		const allowed = await d.options.allowClose()
		if (!allowed) return false
	}
	d.resolve(result)
	_dialogs = _dialogs.filter((x) => x.id !== d.id)
	return true
}

function normaliseResult<T>(arg: unknown): DialogResult<T> {
	if (arg === undefined) return { ok: false }
	if (typeof arg === 'object' && arg !== null && 'ok' in arg) {
		return arg as DialogResult<T>
	}
	return { ok: true, data: arg as T }
}

type ConfirmOptions = {
	title?: LocalizedMessage
	confirmLabel?: LocalizedMessage
	cancelLabel?: LocalizedMessage
	danger?: boolean
}

// Labels left undefined fall back to `<FF_Config>` (then the built-in) at render.
function pushConfirm(item: Omit<ConfirmItem, 'id' | 'resolve'>) {
	return new Promise<DialogResult<void>>((resolve) => {
		_confirms = [..._confirms, { ...item, id: _nextId++, resolve }]
	})
}

export const dialog = {
	get list(): readonly DialogItem[] {
		return _dialogs
	},
	get confirmList(): readonly ConfirmItem[] {
		return _confirms
	},
	get promptList(): readonly PromptItem[] {
		return _prompts
	},

	/** Open a dialog. Resolves when it closes. `body` is a snippet receiving `close(result?)`. */
	show<T = unknown>(
		body: Snippet<[DialogClose<T>]>,
		options: DialogOptions = {},
	): Promise<DialogResult<T>> {
		return new Promise<DialogResult<T>>((resolve) => {
			_dialogs = [
				..._dialogs,
				{
					id: _nextId++,
					render: { kind: 'snippet', body: body as Snippet<[DialogClose]> },
					options: itemOptions(options),
					resolve: resolve as (r: DialogResult<unknown>) => void,
				},
			]
		})
	},

	/**
	 * Open a dialog from a **component + props** (the natural door for reusable dialogs).
	 * `close` is injected as a prop; declare it as `close: DialogClose<T>` and `open` infers
	 * the resolved `data` type from it - no call-site generic, no cast. `props` is a snapshot
	 * at open time; for reactive bodies use `show(snippet)`.
	 */
	open<C extends Component<any>>(
		component: C,
		options: DialogOptions & { props?: Omit<ComponentProps<C>, 'close'> } = {},
	): Promise<DialogResult<DialogDataOf<C>>> {
		return new Promise<DialogResult<DialogDataOf<C>>>((resolve) => {
			_dialogs = [
				..._dialogs,
				{
					id: _nextId++,
					render: {
						kind: 'component',
						component: component as Component<any>,
						props: (options.props ?? {}) as Record<string, unknown>,
					},
					options: itemOptions(options),
					resolve: resolve as (r: DialogResult<unknown>) => void,
				},
			]
		})
	},

	/**
	 * Yes/no confirmation, rendered via the manager's `confirm` snippet. Resolves a
	 * `DialogResult` - `{ ok: true }` when confirmed, `{ ok: false }` when cancelled/dismissed
	 * (no `data`). Same `{ ok }` shape as `show`/`prompt`, so `if ((await dialog.confirm(...)).ok)`.
	 * Labels accept a `LocalizedMessage` (a string, or a paraglide/i18next message fn).
	 */
	confirm(message: LocalizedMessage, opts: ConfirmOptions = {}): Promise<DialogResult<void>> {
		return pushConfirm({ ...opts, message, danger: opts.danger ?? false })
	},

	/**
	 * Destructive confirm for deleting `topic` (e.g. the row's caption). Message, title and confirm
	 * label come from `<FF_Config>`'s `messages.delete` (then the built-in), unless given here.
	 */
	confirmDelete(
		topic?: string | null,
		opts: ConfirmOptions & { message?: LocalizedMessage } = {},
	): Promise<DialogResult<void>> {
		return pushConfirm({
			...opts,
			delete: { topic: topic ?? undefined },
			danger: opts.danger ?? true,
		})
	},

	/**
	 * Ask for a single text value. Resolves a `DialogResult<string>` - `{ ok: true, data }` with the
	 * (trimmed) value, or `{ ok: false }` if cancelled/dismissed. The `{ ok }` flag disambiguates
	 * "cancelled" from "submitted an empty string" (both would collapse to a falsy value otherwise).
	 * Rendered via the manager's `prompt` snippet, or a built-in default.
	 */
	prompt(
		opts: {
			title?: LocalizedMessage
			label?: LocalizedMessage
			placeholder?: string
			initial?: string
			confirmLabel?: LocalizedMessage
			cancelLabel?: LocalizedMessage
			hint?: (value: string) => string
		} = {},
	): Promise<DialogResult<string>> {
		return new Promise<DialogResult<string>>((resolve) => {
			_prompts = [
				..._prompts,
				{
					id: _nextId++,
					title: opts.title,
					label: opts.label,
					placeholder: opts.placeholder,
					initial: opts.initial ?? '',
					// Labels left undefined fall back to `<FF_Config>` (then the built-in) at render.
					confirmLabel: opts.confirmLabel,
					cancelLabel: opts.cancelLabel,
					hint: opts.hint,
					resolve,
				},
			]
		})
	},

	/** Internal (manager): resolve a prompt with a value (or null to cancel). */
	_resolvePrompt(id: number, value: string | null) {
		const p = _prompts.find((x) => x.id === id)
		if (!p) return
		p.resolve(value === null ? { ok: false } : { ok: true, data: value })
		_prompts = _prompts.filter((x) => x.id !== id)
	},

	/** Dismiss the topmost prompt (resolves `{ ok: false }`). */
	dismissTopPrompt() {
		const p = _prompts.at(-1)
		if (!p) return
		p.resolve({ ok: false })
		_prompts = _prompts.filter((x) => x.id !== p.id)
	},

	/** Internal (manager): resolve a dialog with an explicit result. */
	async _close(id: number, result: unknown) {
		const d = _dialogs.find((x) => x.id === id)
		if (!d) return
		await tryClose(d, normaliseResult(result))
	},

	/** Internal (manager): run the `remove` option; once it reports success, close without `allowClose` (nothing left to guard). */
	async _remove(id: number) {
		const d = _dialogs.find((x) => x.id === id)
		if (!d?.options.remove) return
		if (await d.options.remove()) await tryClose(d, { ok: false }, true)
	},

	/** Internal (manager): dismiss a specific dialog (Esc / backdrop / close button) - honours `dismissible` + `allowClose`. */
	async requestClose(id: number) {
		const d = _dialogs.find((x) => x.id === id)
		if (!d || !d.options.dismissible) return
		await tryClose(d, { ok: false })
	},

	/** Internal (manager): resolve a confirm. */
	_resolveConfirm(id: number, yes: boolean) {
		const c = _confirms.find((x) => x.id === id)
		if (!c) return
		c.resolve(yes ? { ok: true, data: undefined } : { ok: false })
		_confirms = _confirms.filter((x) => x.id !== id)
	},

	/** Dismiss the topmost dialog (honours `dismissible`). */
	async dismissTop() {
		const d = _dialogs.at(-1)
		if (!d || !d.options.dismissible) return
		await tryClose(d, { ok: false })
	},

	/** Dismiss the topmost confirm (resolves `{ ok: false }`). */
	dismissTopConfirm() {
		const c = _confirms.at(-1)
		if (!c) return
		c.resolve({ ok: false })
		_confirms = _confirms.filter((x) => x.id !== c.id)
	},

	/** Force-close everything (e.g. on full-page navigation). All resolve `{ ok: false }`. */
	closeAll() {
		for (const d of _dialogs) d.resolve({ ok: false })
		for (const c of _confirms) c.resolve({ ok: false })
		for (const p of _prompts) p.resolve({ ok: false })
		_dialogs = []
		_confirms = []
		_prompts = []
	},
}
