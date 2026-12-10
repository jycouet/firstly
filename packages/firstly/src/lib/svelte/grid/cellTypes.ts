import type { Component, Snippet } from 'svelte'

import type {
	ClassType,
	EntityFilter,
	EntityOrderBy,
	FieldMetadata,
	FindOptionsBase,
	MembersToInclude,
	Repository,
} from 'remult'

import type { BaseItem, IconData } from '../../core/BaseEnum.js'
import type { DialogResult } from '../dialog.svelte.js'
import type { AggregateOptions } from '../ff.svelte.js'
import type { FilterInput, GridViewInput } from './gridConfig.js'

/**
 * A component to render in a cell or as a form input. Always a THUNK, so an isomorphic entity `hub`
 * never statically pulls UI into the server graph:
 *   eager (in .svelte):  `() => Badge`
 *   lazy  (server-safe): `() => import('./Badge.svelte')`
 * The renderer resolves it once (cached) and unwraps a `{ default }` module.
 */
export type CellComponent = () => Component | Promise<Component> | Promise<{ default: Component }>

/** Per-field UI hints. width/margins are PERCENTAGES of the parent row. */
export interface CellUI {
	/** Override the resolved input type ('text'|'number'|'date'|'checkbox'|'select'|'multiSelect'|...). */
	inputType?: string
	width?: number
	marginLeft?: number
	marginRight?: number
	/** Independent geometry for screens <= 40rem. */
	mobile?: { width?: number; marginLeft?: number; marginRight?: number }
	/** Column alignment in a grid. */
	align?: 'left' | 'center' | 'right'
	order?: number
}

/** How a resolved cell renders. */
export type MetaKind =
	| 'field' // remult displayValue of a primitive/enum field
	| 'field_link' // a field whose `options.href` makes it a link
	| 'relation' // a relation field (display via the related row)
	| 'enum' // single value-list
	| 'enum_multi' // array value-list
	| 'slot' // app owns the render (via cellSnippet)
	| 'component' // render an explicit component
	| 'header' // a static label cell (no field)
	| 'spacer' // empty layout cell
	| 'entity_link' // the row, or a relation's target, as its `displayValue` link
	| 'baseItem' // a value that is already a `BaseItem`

/** Resolved, headless cell descriptor consumed by FF_Grid / FF_Form. */
export interface Cell<E = any> {
	col?: keyof E & string
	field?: FieldMetadata<unknown, E>
	kind: MetaKind
	caption: string
	ui: CellUI
	/** Resolved input type for edit (getInputType). */
	inputType: string
	/** Computed by the server (isComputedField): shown as a value in edit mode too. */
	computed: boolean
	align: 'left' | 'center' | 'right'
	/** Whether this column is sortable by header click (resolved; opt in via `sortable: true`). */
	sortable: boolean
	/** Direction of the first header click on an unsorted column. */
	firstSort: 'asc' | 'desc'
	/** Tailwind/CSS passthrough (e.g. 'col-span-2'). */
	class?: string
	// ----- escape hatches (metadata SSoT, escape when needed) -----
	cellSnippet?: Snippet<[{ row: E; cell: Cell<E> }]>
	/** Render a component for this cell. Static `props` + per-row `rowToProps()` are merged into it. */
	component?: CellComponent
	props?: Record<string, unknown>
	rowToProps?: (row: E) => Record<string, unknown>
	/** Form only: the cell hides while this returns false (live on the draft). */
	visible?: (row: E) => boolean
	/** Px. Without one, the column shares the room the others leave. */
	width?: number
	/** Px. A column that shares the room never gets narrower. */
	min?: number
	/** The shares of the room this column takes beside the others (2: twice a plain one). */
	grow?: number
	/** A long value takes the lines it needs and the row grows, nothing is cut. */
	wrap?: boolean
	/** Px. The column goes when the grid is narrower than this. */
	hideBelow?: number
	/** A second, quieter line under the value. */
	sub?: (row: E) => string | undefined
	/** A copy key beside the value. */
	copy?: boolean
	cellClass?: (row: E) => string | undefined
	cellTitle?: (row: E) => string | undefined
}

/** A cell's place in the grid and its rendering, as an author writes them. */
type CellGridInput<E> = Pick<
	Cell<E>,
	'width' | 'min' | 'grow' | 'wrap' | 'hideBelow' | 'sub' | 'copy' | 'cellClass' | 'cellTitle'
>

/** Terse author input: a bare field key, or a config object, or '_spacer'. */
export type CellInput<E> =
	| (keyof E & string)
	| (CellGridInput<E> & {
			col: (keyof E & string) | '_spacer'
			kind?: MetaKind
			caption?: string
			ui?: CellUI
			align?: 'left' | 'center' | 'right'
			class?: string
			/** Set true to make this column sortable by header click (default: not sortable). */
			sortable?: boolean
			/** First header click direction. Default: `desc` for Date/Number fields, else `asc`. */
			firstSort?: 'asc' | 'desc'
			cellSnippet?: Snippet<[{ row: E; cell: Cell<E> }]>
			/** Render a component for this cell (thunk). `props` + `rowToProps()` are merged into it. */
			component?: CellComponent
			props?: Record<string, unknown>
			rowToProps?: (row: E) => Record<string, unknown>
			/** Form only: the cell hides while this returns false (live on the draft). */
			visible?: (row: E) => boolean
	  })

/** Geometry config for one of a cell's four sub-elements. */
export interface CellElementConfig {
	width?: number
	order?: number
	align?:
		| 'TopLeft'
		| 'TopCenter'
		| 'TopRight'
		| 'MiddleLeft'
		| 'MiddleCenter'
		| 'MiddleRight'
		| 'BottomLeft'
		| 'BottomCenter'
		| 'BottomRight'
	class?: string
	style?: string
}

/** App-level default geometry for the label/error/content/hint sub-elements. */
export interface CellConfig {
	label?: CellElementConfig
	error?: CellElementConfig
	content?: CellElementConfig
	hint?: CellElementConfig
}

// ---- remult metadata augmentation: per-field UI hints live ON the field (SSoT) ----
declare module 'remult' {
	interface FieldOptions<entityType, valueType> {
		/** firstly cell UI hints (width %, inputType, mobile, align). */
		ui?: CellUI
		/** Input placeholder. */
		placeholder?: string
		/** For multiSelect value-lists: the element value-list class. */
		valueTypeArray?: ClassType<valueType>
		/** When set, the field renders as a link (field_link kind). */
		href?: (row: entityType) => string
		/** `true` offers the field as a filter in every grid of its entity, `false` in none. Unset: the grid decides (its `filters`, its columns). */
		filterable?: boolean
		/** `true` sorts on a header click, `false` never. Unset: the grid decides. */
		sortable?: boolean
		/** Enum field: the values it offers (edit and filter) when not all of its enum's. */
		enumValues?: (row?: any) => { id: string }[]
		/** The label of a relation filter's "no value" pick. */
		filterNobodyLabel?: string
		/** Never the caption of a row without `displayValue`. */
		skipForDefaultField?: boolean
		/** Narrows a relation's options (`findOptions` narrows every read). */
		findOptionsForEdit?:
			| ((entity: entityType) => FindOptionsBase<valueType>)
			| FindOptionsBase<valueType>
		/** A relation's options list shows at most this many rows, the search does the rest. */
		findOptionsLimit?: number
	}
}

/** Per-action (create/edit/delete) config. Omit `cells` to inherit the list `cells`. */
export interface ActionConfig<E = any> {
	/** Fields shown in this action's form. Omit = inherit the list `cells`. */
	cells?: CellInput<E>[]
	/** Dialog title (e.g. from the row being edited). */
	title?: (row: E) => string
	/** The row key's tooltip. */
	label?: string
	/** Edit: the row is read again with these relations before its form opens. */
	include?: MembersToInclude<E>
	/** Edit with a `component`: the grid reads its rows again whenever the dialog closes. */
	alwaysRefresh?: boolean
	/** Override the action's button icon (`<Icon data>`). */
	icon?: IconData
	/** Escape: render a custom dialog component instead of the generated form. */
	component?: CellComponent
	props?: Record<string, unknown>
	rowToProps?: (row: E) => Record<string, unknown>
}

/**
 * Entity-level grid/form config, the SSoT. Declared on the entity (`@FF_Entity('x', { hub: {...} })`)
 * and read by FF_Grid as DEFAULTS; every prop overrides it. Keep it a plain,
 * cheap object: `cells` (strings), `where`, `orderBy`, `sortable`, action toggles + `title` fns are all
 * server-safe. Any UI `component` must be a lazy {@link CellComponent} thunk so the isomorphic entity
 * file never statically pulls Svelte into the server graph.
 */
export interface HubConfig<E = any> {
	/** Entity icon (`<Icon data>`). */
	icon?: IconData
	/** Grid columns + the default fields for the create/edit forms. */
	cells?: CellInput<E>[]
	/** Default for column sorting on this entity (a per-cell `sortable` overrides). Default true. */
	defaultSortable?: boolean
	where?: EntityFilter<E>
	orderBy?: EntityOrderBy<E>
	strategy?: 'paginate' | 'listen' | 'load'
	pageSize?: number
	/** Create action; `false` to disable. Omit = on, using the list `cells`. */
	insert?: ActionConfig<E> | false
	/** Edit action; `false` to disable. */
	update?: ActionConfig<E> | false
	/** Delete action; `false` to disable. */
	delete?: ActionConfig<E> | false
	include?: MembersToInclude<E>
	aggregate?: AggregateOptions<E>
	/** `true`: what the columns can filter. A list: those, then the columns'. */
	filters?: FilterInput<E>[] | boolean
	searchFields?: (keyof E & string)[]
	views?: GridViewInput<E>[]
}

// ---- entity-level config lives ON the entity (same SSoT idea as FieldOptions.ui, on EntityOptions) ----
declare module 'remult' {
	interface EntityOptions<entityType> {
		/** firstly grid/form config, read as defaults by FF_Grid, overridable per call. */
		hub?: HubConfig<entityType>
		/** The row as a link: caption, icon, href. */
		displayValue?: (item: entityType) => BaseItem
		/** A relation select's options for the typed text. */
		searchableFind?: (str: string) => FindOptionsBase<entityType>
	}
}

/** Opens the form of the grid's `+` and pencil; `FF_Config.grid.openForm` swaps firstly's default dialog. */
export type GridOpenForm = <T>(args: {
	type: 'insert' | 'update'
	repo: Repository<T>
	/** update: the row, read again with `action.include` if present. insert: `defaults`. */
	row?: Partial<T>
	action: ActionConfig<T>
	cells?: CellInput<T>[]
	canDelete: boolean
	deleteTopic: string
}) => Promise<DialogResult<T>>

export interface CellContentProps {
	component?: Component
	componentReadonly?: Component
	props?: Record<string, unknown>
	children?: string | Component
	config?: CellElementConfig
}
export interface CellElementProps {
	html?: string
	config?: CellElementConfig
}
/** Edit/readonly mode for a cell, group, or grid. Extensible: a future `'filter'` member (the cell
 *  renders a filter input instead of a record input) slots in here. */
export type CellMode = 'edit' | 'readonly'

export type CellProps = {
	key?: string
	mode?: CellMode
	label?: CellElementProps
	error?: CellElementProps
	hint?: CellElementProps
	content?: CellContentProps
	value?: unknown
	ui?: CellUI
}
