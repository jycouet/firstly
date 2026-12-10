import type { ToastRegionOptions } from '@ui-sdk/svelte/toast'
import { getContext, setContext } from 'svelte'
import type { Component, Snippet } from 'svelte'

import type { LocalizedMessage } from '../core/FF_Validators.js'
import type {
	DialogActionsArgs,
	DialogConfirmArgs,
	DialogPromptArgs,
	DialogShellArgs,
} from './dialog.svelte.js'
import type { CellConfig, GridOpenForm, MetaKind } from './grid/cellTypes.js'
import { BUILTIN_GRID_MESSAGES, type GridMessages } from './grid/gridMessages.js'
import type { IconOptions } from './ui/icon.js'

/**
 * App-wide config for firstly's Svelte components, provided once via `<FF_Config>` and read by
 * components (e.g. `FF_DialogManager`) during init.
 *
 * It is **context-scoped**, so it is SSR-safe (no module-level mutable state shared across
 * requests) and nestable (a sub-tree can override). Pass message **functions** (paraglide /
 * i18next) for labels: they re-resolve on every render, so locale changes are picked up for free.
 *
 * Precedence everywhere is: explicit prop on the component > `<FF_Config>` > firstly built-in.
 */
export type FF_ConfigValue = {
	/** Default labels for firstly's built-in UI (dialog confirm / cancel / ok, ...). */
	messages?: {
		confirm?: LocalizedMessage
		cancel?: LocalizedMessage
		ok?: LocalizedMessage
		/** `<FF_DialogActions>` submit. */
		save?: LocalizedMessage
		/** `dialog.confirmDelete` (and `confirmRemove`) labels. */
		delete?: {
			title?: LocalizedMessage
			confirm?: LocalizedMessage
			/** `topic` is what `confirmDelete(topic)` got, if anything. */
			message?: (topic?: string) => string
		}
		/**
		 * Per-kind default title (the bold heading) shown by `toast.*` when the call
		 * omits `opts.title`. Pass message functions for locale-aware titles.
		 */
		toast?: {
			success?: LocalizedMessage
			error?: LocalizedMessage
			info?: LocalizedMessage
			warning?: LocalizedMessage
		}
		/** `<FF_Select>` labels (aria labels included). */
		select?: {
			empty?: LocalizedMessage
			loading?: LocalizedMessage
			error?: LocalizedMessage
			create?: LocalizedMessage
			clear?: LocalizedMessage
			toggle?: LocalizedMessage
			remove?: LocalizedMessage
		}
		/** `<FF_DateInput>`: the empty field's part names (`dd/mm/yyyy`) and the calendar button. */
		date?: {
			day?: LocalizedMessage
			month?: LocalizedMessage
			year?: LocalizedMessage
			openCalendar?: LocalizedMessage
		}
		/** `<FF_Grid>` labels. */
		grid?: Partial<GridMessages>
	}
	/** `<FF_Grid>`: swap the dialog that the `+` and the pencil open. */
	grid?: { openForm?: GridOpenForm }
	/** `<FF_DateInput>` default: the locale (BCP 47 tag) that orders the day, `en-US` if none. */
	date?: { locale?: string }
	/** Dialog skin: your own shell / confirm / prompt / actions snippets (override the built-in defaults). */
	dialog?: {
		shell?: Snippet<[DialogShellArgs]>
		confirm?: Snippet<[DialogConfirmArgs]>
		prompt?: Snippet<[DialogPromptArgs]>
		/** The cancel / save footer rendered by `<FF_DialogActions>`. */
		actions?: Snippet<[DialogActionsArgs]>
	}
	/** Toast region defaults applied by `<FF_ToastManager>` (side, align, maxVisible, …). */
	toast?: Partial<ToastRegionOptions>
	/**
	 * Cell/Grid/Form skin, applied once at the app root. firstly ships no styled input -
	 * register your own per-inputType components here so the app keeps its look.
	 */
	cell?: {
		/** App-level geometry defaults for the label/error/content/hint sub-elements. */
		config?: CellConfig
		/** Per-inputType edit component (receives `bind:value` + { id, type, placeholder, valueConverter }). */
		inputs?: Partial<Record<string, Component>>
		/** Optional per-kind display override for grid/readonly cells. */
		display?: Partial<Record<MetaKind, Snippet<[{ row: unknown; value: unknown }]>>>
		/** App-wide default for column sorting (a hub or per-cell `sortable` overrides). Default true. */
		defaultSortable?: boolean
	}
	/** `<Icon>` defaults (server rendering, Lucide stroke width). */
	icon?: IconOptions
}

const KEY = Symbol('ff-config')

/** firstly's fallback labels, used when neither a call-site label nor `<FF_Config>` provides one. */
const BUILTIN_MESSAGES = {
	confirm: 'Confirm',
	cancel: 'Cancel',
	ok: 'OK',
	save: 'Save',
	delete: {
		title: 'Delete',
		confirm: 'Delete',
		message: (topic?: string) => (topic ? `Delete ${topic}?` : 'Delete this item?'),
	},
	toast: { success: 'Success', error: 'Error', info: 'Info', warning: 'Warning' },
	select: {
		empty: 'No results',
		loading: 'Loading…',
		error: 'Could not load',
		create: 'Create',
		clear: 'Clear',
		toggle: 'Show options',
		remove: 'Remove',
	},
	date: { day: 'dd', month: 'mm', year: 'yyyy', openCalendar: 'Open calendar' },
} as const

/**
 * Provide config to descendants. Takes a **getter** (not a snapshot) so reads stay reactive -
 * `<FF_Config>` calls it with `() => ({ messages, dialog })` over its own props.
 */
export function setFFConfig(get: () => FF_ConfigValue): void {
	setContext(KEY, get)
}

/**
 * Read the nearest config, merged over firstly's built-ins. Call during component init; the
 * returned object exposes **getters**, so reading them in markup re-invokes the provider and
 * stays reactive (and locale-correct, since labels are message functions resolved at render).
 */
export function ffConfig() {
	const get = getContext<(() => FF_ConfigValue) | undefined>(KEY)
	return {
		get messages() {
			const m = get?.().messages
			// Deep-merge sub-objects so a partial override (e.g. just `error`) keeps the other built-ins.
			return {
				...BUILTIN_MESSAGES,
				...m,
				delete: { ...BUILTIN_MESSAGES.delete, ...m?.delete },
				toast: { ...BUILTIN_MESSAGES.toast, ...m?.toast },
				select: { ...BUILTIN_MESSAGES.select, ...m?.select },
				date: { ...BUILTIN_MESSAGES.date, ...m?.date },
				grid: { ...BUILTIN_GRID_MESSAGES, ...m?.grid },
			}
		},
		get grid() {
			return get?.().grid ?? {}
		},
		get date() {
			return get?.().date ?? {}
		},
		get dialog() {
			return get?.().dialog ?? {}
		},
		get toast() {
			return get?.().toast ?? {}
		},
		get cell() {
			return get?.().cell ?? {}
		},
		get icon() {
			return get?.().icon ?? {}
		},
		/** Identity of the nearest `<FF_Config>` (one per render). */
		scope: get,
	}
}
