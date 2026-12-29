import type { Snippet } from 'svelte'

import { repo } from 'remult'
import type {
	ClassType,
	EntityFilter,
	EntityOrderBy,
	FieldMetadata,
	MembersToInclude,
} from 'remult'

import type { AggregateOptions, ManyStrategy } from '../ff.svelte.js'
import type { FF_MenuItem } from '../ui/FF_Menu.svelte'
import { buildCells } from './buildCells.js'
import type { ActionConfig, Cell, CellInput, CellMode, HubConfig } from './cellTypes.js'
import {
	askable,
	searchClause,
	viewOf,
	type DeclaredFilter,
	type FilterValues,
	type GridPrefs,
	type GridView,
	type LinkParams,
	type ListViewFilters,
} from './filterModel.js'
import type { GridPrefsStore } from './gridPrefs.svelte.js'
import type { GridUse } from './gridUsage.js'

/** A grid filter: a key, or a key with its label, or a filter the entity declares. */
export type FilterInput<T> =
	| (keyof T & string)
	| {
			col: keyof T & string
			caption?: string
			/** `false` leaves it out of the bar until the user pins it. */
			pinned?: boolean
			/** A boolean field as a 3-state key among the bar's keys (everything, yes, no), not a slot. */
			key?: boolean
	  }
	| {
			/** A filter the entity declares in `filters`, by name. */
			filter: string
			caption?: string
			pinned?: boolean
			/** A yes / no filter as a 3-state key among the bar's keys (everything, yes, no), not a slot. */
			key?: boolean
	  }

/** A view as a grid takes it: whole, or with `filters` by key and ids (their captions and icons are the field's). */
export type GridViewInput<T> = GridView<T> & {
	filters?: ListViewFilters<T>
}

export type FF_GridProps<T> = {
	entity: ClassType<T>
	/** Grid columns + the default fields for the create/edit forms. Defaults to the entity hub. */
	cells?: CellInput<T>[]
	where?: EntityFilter<T>
	orderBy?: EntityOrderBy<T>
	/** 'paginate' (pages on scroll, the default), 'load' (every row at once) or 'listen' (follows the database). */
	strategy?: ManyStrategy
	pageSize?: number
	/** `false` holds the query: the last rows stay. */
	enabled?: boolean
	/** `'readonly'`: nothing to add, edit or delete. */
	mode?: CellMode
	insert?: ActionConfig<T> | false
	update?: ActionConfig<T> | false
	delete?: ActionConfig<T> | false
	skeletonRows?: number
	include?: MembersToInclude<T>
	aggregate?: AggregateOptions<T>
	/** Values a new row starts with (its parent key). */
	defaults?: Partial<T>
	/** Hides rows on the client, without a fetch. */
	rowFilter?: (row: T) => boolean
	/** Whether a row's pencil is on. Default: the update permission, always with `onEdit`. */
	editable?: (row: T) => boolean
	/** A list in tree order: the level of a row indents its first column. */
	level?: (row: T) => number
	/** The screen's own actions on a row, behind a ⋮ key beside the pencil. */
	rowMenu?: (row: T) => FF_MenuItem[]
	/** What the `+` offers in place of the form: the screen's own creations. Each item says itself whether it is disabled. */
	createMenu?: FF_MenuItem[]
	/** Replace the built-in forms and delete: the screen refreshes the grid itself. */
	onCreate?: () => void
	onEdit?: (row: T) => void
	/** The row then shows its own delete key. */
	onDelete?: (row: T) => void
	/** After every read, with the rows. */
	onItems?: (rows: T[]) => void
	/** Absent or `false`: no filter. `true`: what the columns can filter. A list: those pinned, then the columns'. */
	filters?: FilterInput<T>[] | boolean
	/** What the search box looks into. */
	searchFields?: (keyof T & string)[]
	/** The views this grid offers to everyone, before the ones each user saves. */
	views?: GridViewInput<T>[]
	/** The filters, by field key. Bind it to start filtered or to read what is picked. */
	values?: FilterValues
	/** What is typed in the search box. */
	search?: string
	/** The id of the view the grid opens on. None: no filter. */
	view?: string
	/** What the link asks for, read once: the view, the search, filters by key. It wins over `view`. */
	params?: LinkParams
	/** Every change goes back to the page's link, as `params` reads it: replaced, never pushed, the page's other params left alone. A function: the screen writes the link itself. */
	writeParams?: boolean | ((params: URLSearchParams) => void)
	/** The link's names for the view and the search: `view` and `search` unless said otherwise. */
	paramKeys?: { view?: string; search?: string }
	/** Names this grid for the user's favourites and views, the entity key by default. */
	gridKey?: string
	/** Where the user's pins and views are kept. Default: this browser's storage. */
	prefs?: GridPrefsStore<GridPrefs>
	/** One line per row, nothing sticky: a grid inside a record. Default: when the bar is hidden. */
	compact?: boolean
	/** `true`: the bar is always there, the count at least. `false`: never. Unset: when something feeds it, or past one page. */
	bar?: boolean
	/** Where the `+` and the row keys sit: before the first column unless said otherwise. */
	actions?: 'first' | 'last'
	hideSums?: boolean
	/** Without a row, the grid makes room for `nodata`. */
	hideIfNoData?: boolean
	/** A new row with a page of its own (its `displayValue` href) opens it. */
	openNew?: boolean
	onSaved?: (row: T) => void
	/** Told once per use when a hand narrows the grid: a filter, the search, a view. */
	onUse?: (use: GridUse) => void
	/** Renders a `kind: 'slot'` cell. */
	cell?: Snippet<[{ row: T; field: FieldMetadata<unknown, T> | undefined; cell: Cell<T> }]>
	/** A column's name, in place of its caption (`index` in the cells). */
	header?: Snippet<[{ cell: Cell<T>; index: number }]>
	/** The screen's own filters, in the bar before the count. */
	toolbar?: Snippet
	tagline?: Snippet
	/** The "nothing to show" row: the grid gives the message and the way to clear, the app dresses it. */
	empty?: Snippet<[{ message: string; clear?: { label: string; run: () => void } }]>
	/** With `hideIfNoData`: rendered in place of the grid. */
	nodata?: Snippet
}

const actionOf = <T>(
	readonly: boolean,
	own: ActionConfig<T> | false | undefined,
	hub: ActionConfig<T> | false | undefined,
) => {
	if (readonly) return undefined
	const action = own ?? hub ?? {}
	return action === false ? undefined : action
}

/** The props over the entity `hub`: what the grid reads, in one shape. */
export const resolveGrid = <T>(
	p: Pick<
		FF_GridProps<T>,
		| 'entity'
		| 'cells'
		| 'where'
		| 'orderBy'
		| 'pageSize'
		| 'mode'
		| 'insert'
		| 'update'
		| 'delete'
		| 'include'
		| 'aggregate'
		| 'filters'
		| 'searchFields'
		| 'views'
	>,
	opts?: { defaultSortable?: boolean },
) => {
	const repoCurrent = repo(p.entity)
	const hub = (repoCurrent.metadata.options.hub ?? {}) as HubConfig<T>
	const fields = repoCurrent.fields as unknown as Record<string, FieldMetadata<unknown, T>>
	const cellInputs = p.cells ?? hub.cells
	const filtersIn = p.filters ?? hub.filters ?? false
	// a key that is not a field (a getter) has nothing to filter on
	const filters = (Array.isArray(filtersIn) ? filtersIn : [])
		.map((f): DeclaredFilter =>
			typeof f !== 'object'
				? { field: fields[f] }
				: 'filter' in f
					? { filter: f.filter, header: f.caption, pinned: f.pinned, key: f.key }
					: { field: fields[f.col], header: f.caption, pinned: f.pinned, key: f.key },
		)
		.filter((f) => f.field || f.filter)
	const searchFields = (p.searchFields ?? hub.searchFields ?? [])
		.map((k) => fields[k])
		.filter((f) => f && askable(p.entity as ClassType<unknown>, f))
	const defaultWhere = p.where ?? hub.where
	const readonly = p.mode === 'readonly'

	return {
		repoCurrent,
		cellInputs,
		cells: buildCells(repoCurrent.metadata, cellInputs, opts),
		include: p.include ?? hub.include,
		aggregate: p.aggregate ?? hub.aggregate,
		pageSize: p.pageSize ?? hub.pageSize ?? 25,
		/** No filter at all: not even the fields declared `filterable`. */
		filterBar: filtersIn !== false,
		filters,
		searchFields,
		views: (p.views ?? hub.views ?? []).map((v) => (v.filters ? viewOf<T>(v) : v)) as GridView<T>[],

		/** The grid's filter and the search: the picked filters are the grid's (`clauseOf`). */
		where: (search?: string) =>
			({
				$and: [
					...(defaultWhere ? [defaultWhere] : []),
					...(search ? [searchClause(p.entity, searchFields as FieldMetadata[], search)] : []),
				],
			}) as EntityFilter<T>,

		orderBy: p.orderBy ?? hub.orderBy ?? repoCurrent.metadata.options.defaultOrderBy,

		insert: actionOf(readonly, p.insert, hub.insert),
		update: actionOf(readonly, p.update, hub.update),
		delete: actionOf(readonly, p.delete, hub.delete),
	}
}
