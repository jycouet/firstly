<script lang="ts" generics="T extends object">
	// The grid of an entity: filters, views, search, sort and sums. Defaults are read on the entity `hub`, every prop overrides them. Needs `firstly/svelte/skin.css`.
	import { BROWSER } from 'esm-env'
	import { untrack } from 'svelte'

	import { getEntityRef, repo } from 'remult'
	import type { ClassType, EntityFilter, EntityOrderBy } from 'remult'
	import { getRelationFieldInfo } from 'remult/internals'

	import type { BaseItemLight } from '../../core/BaseEnum.js'
	import { resolveMessage } from '../../core/FF_Validators.js'
	import { isError } from '../../core/helper.js'
	import { dialog } from '../dialog.svelte.js'
	import type { DialogClose, DialogResult } from '../dialog.svelte.js'
	import { ff } from '../ff.svelte.js'
	import type { FF_Many } from '../ff.svelte.js'
	import FF_Config from '../FF_Config.svelte'
	import { ffConfig } from '../ffConfig.svelte.js'
	import { nextParams, replaceParams } from '../helpers/linkParams.js'
	import { toast } from '../toast.js'
	import FF_Menu from '../ui/FF_Menu.svelte'
	import Icon from '../ui/Icon.svelte'
	import { resolveCellComponent } from './cellComponent.js'
	import type { ActionConfig, Cell, HubConfig } from './cellTypes.js'
	import { shareColumns } from './columnShare.js'
	import DefaultInput from './DefaultInput.svelte'
	import { entityItem } from './entityItem.js'
	import FF_CellValue from './FF_CellValue.svelte'
	import FilterBar from './FilterBar.svelte'
	import {
		changedKeys,
		clauseOf,
		filterFieldsOf,
		isOn,
		namePicked,
		paramOf,
		soundPrefs,
		valuesFromParams,
		valuesOf,
		withNames,
		type GridPrefs,
	} from './filterModel.js'
	import { resolveGrid, type FF_GridProps } from './gridConfig.js'
	import GridIcon from './GridIcon.svelte'
	import { gridPrefs, type GridPrefsStore } from './gridPrefs.svelte.js'
	import { onceEach } from './gridUsage.js'
	import { gridViews } from './gridViews.svelte.js'
	import GroupFields from './GroupFields.svelte'
	import { namesOnTwoLines, twoLineWidth } from './headName.js'
	import { getFieldMetaType } from './metaKind.js'
	import { suffixOf } from './suffix.js'
	import { tellWhole } from './tellWhole.js'

	const SEARCH_MS = 300
	const COPIED_MS = 1200
	const SCROLLS = ['auto', 'scroll']
	const DESC_FIRST: ('asc' | 'desc' | undefined)[] = ['desc', 'asc', undefined]
	const ASC_FIRST: ('asc' | 'desc' | undefined)[] = ['asc', 'desc', undefined]
	/** The next page loads this far before the end shows: a few rows, so a page that fills the screen does not pull the next one unasked. */
	const END_MARGIN_PX = 300
	/** A value up to this wide is never cut: a longer one may end in an ellipsis. */
	const SHORT_PX = 130
	/** A value up to this wide (a name, a number) is shown whole before a longer one gets more than its floor. */
	const MID_PX = 220
	/** A table that scrolls sideways anyway shows a value up to this wide whole: a name with its icon fits, a text is still cut. */
	const WIDE_PX = 320
	/** A cell's two paddings, and a hair. */
	const CELL_PAD_PX = 26
	/** The copy glyph and its margin. */
	const COPY_PX = 24
	/** Rows read for what the values ask for. */
	const MEASURED_ROWS = 50
	/** What a line keeps whole: it may end after a hyphen or a slash. */
	const REGEX_WORD = /[^\s\-/]+[-/]?/g
	const REGEX_GAPS = /\s+/g
	/** What has a box of its own in a cell, beside its words. */
	const BOXES = 'svg, img, button, .si, .ff-key, .ff-tag, .ff-tile'
	const FIELDS = 'input:not([type="checkbox"]), select, textarea'
	/** A key in a cell (the copy glyph is not one): its column never cuts it. */
	const KEYS = '.ff-key, button:not(.cg)'
	/** A header's letter, on average. */
	const HEAD_CHAR_PX = 7.4
	/** A level's step in, in a list in tree order. */
	const LEVEL_PX = 14
	const MAX_LEVEL = 6

	let {
		entity,
		cells: cellsProp,
		where: whereProp,
		orderBy: orderByProp,
		strategy: strategyProp,
		pageSize,
		enabled = true,
		mode = 'edit',
		insert: insertProp,
		update: updateProp,
		delete: deleteProp,
		skeletonRows = 25,
		include,
		aggregate,
		defaults,
		rowFilter,
		editable,
		level,
		rowMenu,
		createMenu,
		onCreate,
		onEdit,
		onDelete,
		onItems,
		filters: filtersProp,
		searchFields,
		views,
		values = $bindable({}),
		search = $bindable(''),
		view,
		params,
		writeParams = false,
		paramKeys,
		gridKey,
		prefs: prefsProp,
		compact: compactProp,
		bar: barProp,
		actions = 'first',
		hideSums = false,
		hideIfNoData = false,
		openNew = false,
		onSaved,
		onUse,
		cell: cellSnippet,
		header,
		toolbar,
		tagline,
		empty: emptySnippet,
		nodata,
	}: FF_GridProps<T> = $props()

	const hub = untrack(() => (repo(entity).metadata.options.hub ?? {}) as HubConfig<T>)
	const strategy = untrack(() => strategyProp ?? hub.strategy ?? 'paginate')

	const cfg = ffConfig()
	const t = $derived(cfg.messages.grid)
	const defaultSortable = $derived(hub.defaultSortable ?? cfg.cell?.defaultSortable)

	const fullMeta = $derived(
		resolveGrid(
			{
				entity,
				cells: cellsProp,
				where: whereProp,
				orderBy: orderByProp,
				pageSize,
				mode,
				insert: insertProp,
				update: updateProp,
				delete: deleteProp,
				include,
				aggregate,
				filters: filtersProp,
				searchFields,
				views,
			},
			{ defaultSortable },
		),
	)
	const repoCurrent = $derived(fullMeta.repoCurrent)

	// which grid is narrowed by what, by hand: a filter, the search, a view
	const used = onceEach((use) => onUse?.(use))

	let searchApplied = $state(untrack(() => search))
	$effect(() => {
		const q = search
		// the list follows once the typing pauses
		const timer = setTimeout(
			() => {
				// a view or a link sets both at once: only what is typed counts as a search
				if (q && q !== searchApplied) used({ by: 'search' })
				searchApplied = q
			},
			q ? SEARCH_MS : 0,
		)
		return () => clearTimeout(timer)
	})
	const filterFields = $derived(
		fullMeta.filterBar
			? filterFieldsOf(
					repoCurrent,
					fullMeta.filters,
					fullMeta.cells.map((c) => c.field),
					t,
				)
			: [],
	)
	const stored = untrack(
		() => prefsProp ?? gridPrefs<GridPrefs>(gridKey ?? repoCurrent.metadata.key),
	)
	// a store is read through `soundPrefs`: what it holds may not be what this grid wrote
	const prefs: GridPrefsStore<GridPrefs> = {
		get value() {
			return soundPrefs(stored.value)
		},
		set: (patch) => stored.set(patch),
	}
	const vw = gridViews<T>({
		declared: () => fullMeta.views,
		mine: () => prefs.value.views ?? [],
		keep: (mine) => prefs.set({ views: mine }),
		fields: () => filterFields,
		values: () => values,
		search: () => search,
		apply: (next, text) => {
			values = next
			search = text
			// a view is not typed: no wait before it shows
			searchApplied = text
		},
		start: untrack(() => view),
		t: () => t,
	})
	const keys = $derived({ view: paramKeys?.view ?? 'view', search: paramKeys?.search ?? 'search' })
	// a filter under the key of the view or of the search has no link key of its own
	const linked = $derived(filterFields.filter((f) => f.key !== keys.view && f.key !== keys.search))
	// the grid opens on its view, unless the page came with filters of its own
	untrack(() => {
		const asked = params ? valuesFromParams(linked, params, t) : {}
		const viewParam = params?.get(keys.view)
		// a view that is gone (an old bookmark) asks for nothing: the screen's own view opens
		const askedView = vw.all.find((v) => v.id === viewParam)?.id
		// `view=` is no view at all, the screen's own one included
		const noView = viewParam === ''
		const askedSearch = params?.get(keys.search) ?? undefined
		if (askedView || noView || askedSearch !== undefined || Object.keys(asked).length)
			vw.open(askedView, asked, askedSearch)
		else if (view && !Object.keys(values).length) vw.pick(view)
	})
	// the grid's own params, said against the view asked for: `''` is an explicit "none", `undefined` no param
	const ownParams = $derived.by(() => {
		// a view the filters only landed on is said by its filters: read back, it lands the same way
		const shown = vw.picked ? vw.current : undefined
		const out: Record<string, string | undefined> = { [keys.view]: shown?.id }
		// a favourite is known in this browser only: its link says it all, to read the same anywhere
		const whole = vw.isMine(shown)
		const differ = changedKeys(values, valuesOf(filterFields, shown?.values, t))
		let said = false
		for (const f of linked) {
			const v = values[f.key]
			const on = isOn(v)
			out[f.key] = differ.includes(f.key) || (whole && on) ? (on ? paramOf(f, v) : '') : undefined
			said ||= out[f.key] !== undefined
		}
		const text = searchApplied.trim()
		if (text !== (shown?.search ?? '') || (whole && text)) {
			out[keys.search] = text
			said = true
		} else out[keys.search] = undefined
		// with nothing said, a reload would fall back to the screen's own view
		if (!shown && !said && vw.all.some((v) => v.id === view)) out[keys.view] = ''
		return out
	})
	// landing on a page never rewrites its link
	let lastParams = untrack(() => JSON.stringify(ownParams))
	$effect(() => {
		const write = writeParams
		if (!write) return
		const own = ownParams
		const mark = JSON.stringify(own)
		if (mark === lastParams) return
		lastParams = mark
		untrack(() => {
			const next = nextParams(own)
			if (typeof write === 'function') write(next)
			else void replaceParams(next)
		})
	})
	// a link, a view or the screen knows a relation by its id: its name is read, and given back
	$effect(() => {
		const asked = values
		untrack(() => {
			void namePicked(filterFields, asked)
				.then((named) => {
					if (Object.keys(named).length) values = withNames(values, named)
				})
				.catch(() => undefined)
		})
	})

	const baseWhere = $derived({
		$and: [fullMeta.where(searchApplied), vw.current?.where ?? {}],
	} as EntityFilter<T>)
	const where = $derived({
		$and: [baseWhere, ...filterFields.flatMap((f) => clauseOf(entity, f, values[f.key]) ?? [])],
	} as EntityFilter<T>)

	// sort: the grid's order until a header is clicked; shift adds a second key
	type Sort = { key: string; dir: 'asc' | 'desc' }
	let userSorts = $state<Sort[]>()
	const listSorts = $derived(
		Object.entries(fullMeta.orderBy ?? {}).map(([key, dir]) => ({ key, dir }) as Sort),
	)
	const sorts = $derived(userSorts ?? listSorts)
	const orderBy = $derived(Object.fromEntries(sorts.map((s) => [s.key, s.dir])) as EntityOrderBy<T>)
	// one key that says what the grid's order starts with is the grid's order: its tie-breaks stay
	const settle = (next: Sort[]) =>
		!next.length ||
		(next.length === 1 && next[0].key === listSorts[0]?.key && next[0].dir === listSorts[0]?.dir)
			? undefined
			: next
	// a header goes the way one expects first (A to Z for words, the biggest or the latest for
	// the rest), then the other way, then back to the grid's order
	const sortBy = (key: string, second: boolean) => {
		const first = sorts[0]
		const add = second && !!first && first.key !== key
		const held = add ? sorts[1] : userSorts?.[0]
		const steps = columns.find((c) => c.key === key)?.b.firstSort === 'asc' ? ASC_FIRST : DESC_FIRST
		let at = steps.indexOf(held?.key === key ? held.dir : undefined)
		for (let i = 0; i < steps.length; i++) {
			at = (at + 1) % steps.length
			const dir = steps[at]
			const mine: Sort[] = dir ? [{ key, dir }] : []
			const next = settle(add ? [first, ...mine] : mine)
			// a step that shows what is already there is no step: the next one
			if (JSON.stringify(next ?? listSorts) === JSON.stringify(sorts)) continue
			userSorts = next
			return
		}
	}

	// after a write, the rows already loaded are read again in one page: the scroll stays.
	// Held for this filter and this sort only: a new one starts at one page.
	// Not reactive: `reload` asks for the read itself, and waits for it.
	let kept: { size: number; where: unknown; orderBy: unknown } | undefined
	const m = untrack(() =>
		ff(entity).many(
			() => ({
				where,
				include: fullMeta.include,
				orderBy,
				pageSize:
					kept && kept.where === where && kept.orderBy === orderBy ? kept.size : fullMeta.pageSize,
				aggregate: fullMeta.aggregate,
				enabled,
			}),
			strategy,
		),
	) as unknown as FF_Many<T, 'paginate'>
	m.onItems((rows: T[]) => onItems?.(rows))
	const count = $derived(m.aggregates?.$count ?? m.items.length)
	const rows = $derived(rowFilter ? m.items.filter(rowFilter) : m.items)
	const empty = $derived(!m.loading.init && m.items.length === 0)
	const idOf = (row: T) => m.meta.idMetadata.getId(row)
	// a sort by hand undoes the tree order: no row steps in then
	const levelOf = (row: T) => {
		const n = level && !userSorts ? level(row) : 0
		return Number.isFinite(n) ? Math.min(Math.max(n, 0), MAX_LEVEL) : 0
	}

	/** Reads the rows on screen again, the pages already loaded included. */
	const reload = async (added = 0) => {
		if (strategy === 'listen') return
		if (strategy === 'paginate')
			kept = { size: Math.max(fullMeta.pageSize, m.items.length + added), where, orderBy }
		await m.refresh()
	}
	// a write through firstly re-reads every list that shows its row, pages kept: nothing more to fetch then
	const follow = async (before: T[], added = 0) => {
		if (m.items !== before || m.loading.fetching) return
		await reload(added)
	}

	export const refresh = () => reload()
	export const items = () => m.items
	export const aggregates = () => m.aggregates as Record<string, { sum?: number }> | undefined

	let gridWidth = $state(0)
	let table = $state<HTMLTableElement>()
	let fontsIn = $state(false)
	if (BROWSER) void document.fonts?.ready.then(() => (fontsIn = true))
	// a name's width in the head's own font, measured again once that font is in: counting letters cuts the wide ones
	const textWidth = $derived.by(() => {
		void fontsIn
		const th = table?.querySelector('th')
		const ctx = BROWSER ? document.createElement('canvas').getContext('2d') : null
		if (!th || !ctx) return (s: string) => s.length * HEAD_CHAR_PX
		const cs = getComputedStyle(th)
		ctx.font = `${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`
		// a skin may draw the names in capitals, spaced: the canvas knows neither
		const spacing = parseFloat(cs.letterSpacing) || 0
		const cased =
			cs.textTransform === 'uppercase'
				? (s: string) => s.toUpperCase()
				: cs.textTransform === 'lowercase'
					? (s: string) => s.toLowerCase()
					: (s: string) => s
		return (s: string) => ctx.measureText(cased(s)).width + spacing * s.length
	})
	const nameOf = (b: Cell<T>) => b.caption
	/** Beside a name in its cell: the paddings, and the sort glyph of a sortable one. */
	const besideName = (b: Cell<T>) => (sortableOf(b) ? 48 : 28)
	/** Px a name takes on one line. */
	const nameLine = (b: Cell<T>) => Math.ceil(textWidth(nameOf(b))) + besideName(b)
	/** Px a name takes on two lines: its wider half. */
	const nameHalf = (b: Cell<T>) => Math.ceil(twoLineWidth(nameOf(b), textWidth)) + besideName(b)
	// a number and a day have a width of their own, a day with its hour a wider one; none is narrower than its name
	const widthOf = (b: Cell<T>, name: number) => {
		if (b.width) return b.width
		// a snippet prints its own value: its column is measured like any free one
		if (b.cellSnippet || b.component) return undefined
		const f = b.field
		const own =
			f?.valueType === Number
				? 132
				: f?.valueType === Date
					? f.valueConverter.fieldTypeInDb === 'date'
						? 124
						: 196
					: undefined
		return own && Math.max(own, name)
	}
	const sortableOf = (b: Cell<T>) => {
		const f = b.field
		// the database sorts its columns, not a relation nor what the server computes
		if (!f || f.isServerExpression || getRelationFieldInfo(f)) return false
		return b.sortable
	}
	const sumKeys = $derived(((fullMeta.aggregate?.sum ?? []) as unknown[]).map(String))
	const cells = $derived(
		fullMeta.cells
			.map((b, index) => ({
				b,
				index,
				id: `${String(b.field?.key ?? b.kind)}-${index}`,
				key: b.field?.key,
				caption: nameOf(b),
				align: b.align,
				nameLine: nameLine(b),
				sortable: sortableOf(b),
				sum: !!b.field && sumKeys.includes(b.field.key),
			}))
			.filter((c) => !c.b.hideBelow || !gridWidth || gridWidth >= c.b.hideBelow),
	)
	// a column's set width and its floor, with its name on one line or on two
	const sized = (two: boolean) =>
		cells.map((c) => {
			const name = two ? nameHalf(c.b) : c.nameLine
			return { ...c, width: widthOf(c.b, name), min: Math.max(name, c.b.min ?? 0) }
		})
	const lined = $derived(sized(false))
	const halved = $derived(sized(true))
	type Col = (typeof lined)[number]
	// `squeeze`, further down, needs what the values ask for
	const columns = $derived.by(() => (squeeze ? halved : lined))
	const hasSums = $derived(!hideSums && columns.some((c) => c.sum))
	const sumOf = (c: Col) => {
		const sum = c.key && (m.aggregates as Record<string, { sum?: number }> | undefined)?.[c.key]?.sum
		if (!c.b.field || sum === undefined || sum === null) return ''
		// written as a cell is, its unit included
		return displayText(c.b.field, { [c.b.field.key]: sum } as T)
	}

	// the bar shows when it has something to show: filters, a search, views or the screen's own
	const barHidden = $derived(
		!filterFields.length && !fullMeta.searchFields.length && !fullMeta.views.length && !toolbar,
	)
	// a grid without a bar is a list inside a record
	const compact = $derived(compactProp ?? !(barProp ?? !barHidden))
	// a field is searched under the name its column shows
	const searchNames = $derived(
		fullMeta.searchFields
			.map((f) => fullMeta.cells.find((c) => c.field?.key === f.key)?.caption ?? f.caption)
			.join(', '),
	)
	// the screen decides, else: without a bar, the count still shows once there is more than a page
	const showBar = $derived(
		barProp ?? (!barHidden || (strategy === 'paginate' && count > fullMeta.pageSize)),
	)

	const canInsert = $derived(!!fullMeta.insert)
	const canEdit = $derived(!!fullMeta.update)
	const canDelete = $derived(!!fullMeta.delete)
	// the edit dialog deletes too: a row gets a trash of its own only when it has no dialog, or when the screen deletes itself
	const rowDelete = $derived(canDelete && (!canEdit || !!onDelete))
	const createItems = $derived(createMenu?.length ? createMenu : undefined)
	// a menu is the screen's own: it shows whatever the grid itself allows
	const hasActions = $derived(canInsert || canEdit || rowDelete || !!rowMenu || !!createItems)
	const actionsFirst = $derived(actions === 'first')
	// a menu opens over the grid, not off its edge
	const menuAlign = $derived(actionsFirst ? 'start' : 'end')
	/** One key wide, and one more per other key a row carries. */
	const actionsWidth = $derived(
		46 + 28 * Math.max(0, (canEdit ? 1 : 0) + (rowDelete ? 1 : 0) + (rowMenu ? 1 : 0) - 1),
	)
	/** Px a cell's content takes on one line, cut or not: from its first word or glyph to its last. `zoom`: how much what holds the table is scaled on screen (a dialog while it opens). */
	const contentWidth = (td: HTMLElement, zoom: number) => {
		let left = Infinity
		let right = -Infinity
		const take = (r: DOMRect) => {
			if (!r.width) return
			left = Math.min(left, r.left)
			right = Math.max(right, r.right)
		}
		const words = document.createTreeWalker(td, NodeFilter.SHOW_TEXT)
		const range = document.createRange()
		while (words.nextNode()) {
			range.selectNodeContents(words.currentNode)
			take(range.getBoundingClientRect())
		}
		// the copy glyph sits inside a cut value's extent: it is counted apart, so the value keeps its own room
		// an inline-block, -flex or -grid is as wide as what it holds: a row of tiles or dots counts whole, not only its words
		for (const el of td.querySelectorAll('*'))
			if (
				!el.closest('.cg') &&
				(el.matches(BOXES) || getComputedStyle(el).display.startsWith('inline-'))
			)
				take(el.getBoundingClientRect())
		const copy = td.querySelector('.cg') ? COPY_PX : 0
		return right > left ? Math.ceil((right - left) / zoom) + copy + CELL_PAD_PX : 0
	}
	// no canvas on the server
	const pen = BROWSER ? document.createElement('canvas').getContext('2d') : null
	/** Px a wrapped cell needs: `word` to keep its longest word whole (where that word's line starts, the word, the cell's end), `line` to hold each of its texts on one line. Measured in the text's own font, so a word already broken counts whole. */
	const wrapWidths = (td: HTMLElement, zoom: number) => {
		if (!pen) return { word: 0, line: 0 }
		const start = td.getBoundingClientRect().left
		const nodes = document.createTreeWalker(td, NodeFilter.SHOW_TEXT)
		const range = document.createRange()
		let word = 0
		let line = 0
		while (nodes.nextNode()) {
			const node = nodes.currentNode
			const text = node.textContent ?? ''
			const words = text.match(REGEX_WORD)
			if (!words || !node.parentElement) continue
			range.selectNodeContents(node)
			const box = range.getBoundingClientRect()
			if (!box.width) continue
			const cs = getComputedStyle(node.parentElement)
			pen.font = `${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`
			const lead = (box.left - start) / zoom
			word = Math.max(word, lead + Math.max(...words.map((w) => pen.measureText(w).width)))
			line = Math.max(line, lead + pen.measureText(text.replace(REGEX_GAPS, ' ').trim()).width)
		}
		const end = (td.querySelector('.cg') ? COPY_PX : 0) + CELL_PAD_PX / 2
		return { word: word ? Math.ceil(word) + end : 0, line: line ? Math.ceil(line) + end : 0 }
	}
	// what the values ask for, per free column, read on the first page. It only grows: a column moves to make room for a longer value, never back
	let wants = $state.raw<{
		of?: ClassType<T>
		cols?: string
		px: Record<string, number>
		keys: string[]
		/** A wrapped column's values on one line. */
		lines: Record<string, number>
	}>({ px: {}, keys: [], lines: {} })
	const colsKey = $derived(cells.map((c) => c.id).join('|'))
	const mine = $derived(wants.of === entity && wants.cols === colsKey)
	const asked = $derived(mine ? wants.px : {})
	const keyed = $derived(mine ? wants.keys : [])
	const lines = $derived(mine ? wants.lines : {})
	// the rows last read: a live list that pushes the same rows again is not read again
	let read = ''
	$effect(() => {
		if (m.loading.init || !rows.length || !table) return
		const firsts = rows.slice(0, Math.min(fullMeta.pageSize, MEASURED_ROWS))
		const now = `${colsKey}:${firsts.map(idOf).join(',')}`
		if (now === read) return
		read = now
		const trs = [...table.querySelectorAll<HTMLTableRowElement>('tbody tr.row')]
		// rects are read on screen: a dialog still growing in would have its values asking for less than they need
		const zoom = table.offsetWidth ? table.getBoundingClientRect().width / table.offsetWidth : 1
		untrack(() => {
			const px = { ...asked }
			const keys = [...keyed]
			const flat = { ...lines }
			const lead = hasActions && actionsFirst ? 1 : 0
			let grew = false
			for (const tr of trs.slice(0, firsts.length)) {
				columns.forEach((c, i) => {
					const td = tr.cells[i + lead]
					// a field in a cell has no width of its own: its column takes what it is given
					if (!td || c.width || td.querySelector(FIELDS)) return
					const wrapped = c.b.wrap ? wrapWidths(td, zoom || 1) : undefined
					if (wrapped && wrapped.line > (flat[c.id] ?? -1)) {
						flat[c.id] = wrapped.line
						grew = true
					}
					// a wrapped measure starts at the cell's edge: only the extent misses the step in
					const w = wrapped
						? wrapped.word
						: contentWidth(td, zoom || 1) +
							(i === 0 ? LEVEL_PX * Number(tr.style.getPropertyValue('--ff-level') || 0) : 0)
					if (w <= (px[c.id] ?? -1)) return
					px[c.id] = w
					if (td.querySelector(KEYS) && !keys.includes(c.id)) keys.push(c.id)
					grew = true
				})
			}
			if (grew) wants = { of: entity, cols: colsKey, px, keys, lines: flat }
		})
	})
	// a short value is never cut, a key never: a column keeps room for them, and for its name
	const floorOf = (c: Col, cap: number) => {
		// values not read yet (loading): its name is all a column is known to need, so the skeleton fits as the rows will
		const ask = asked[c.id] ?? 0
		// a wrapped value breaks between its words: its column keeps room for the longest one
		if (c.b.wrap) return Math.max(c.min, Math.min(ask, MID_PX))
		return Math.max(c.min, keyed.includes(c.id) ? ask : Math.min(ask, cap))
	}
	const floorsOf = (cols: Col[], cap: number) =>
		cols.reduce((sum, c) => sum + (c.width ?? floorOf(c, cap)), hasActions ? actionsWidth : 0)
	/** Every name and every value whole, on one line. */
	const whole = $derived(
		lined.reduce(
			(sum, c) => sum + (c.width ?? Math.max(c.min, (c.b.wrap ? lines[c.id] : asked[c.id]) ?? 0)),
			hasActions ? actionsWidth : 0,
		),
	)
	// a long name over short values takes a second line and leaves the room to the columns that lack it. A page that draws its own names lays them out itself
	// the floors with names on two lines: folding a name cuts no value, a sideways scroll hides whole columns
	const squeeze = $derived(!header && namesOnTwoLines(gridWidth, whole, floorsOf(halved, SHORT_PX)))
	const setWidth = $derived(
		columns.reduce((sum, c) => sum + (c.width ?? 0), hasActions ? actionsWidth : 0),
	)
	const floors = (cap: number) => floorsOf(columns, cap)
	// the floors fit, or the table scrolls sideways inside the panel, never the page; scrolling anyway, it shows a name whole too
	const narrow = $derived(gridWidth > 0 && gridWidth < floors(SHORT_PX))
	const cap = $derived(narrow ? WIDE_PX : SHORT_PX)
	const need = $derived(floors(cap))
	// the free columns share what the set ones leave: each up to what its values ask for, the longest cut first, what is left spread on all
	const shares = $derived.by(() => {
		const free = columns.filter((c) => !c.width)
		const widths = shareColumns(
			free.map((c) => ({
				low: floorOf(c, cap),
				// a wrapped column asks for all the room: its measure is its longest word, a floor
				ask: c.b.wrap ? Infinity : (asked[c.id] ?? Infinity),
				grow: c.b.grow,
			})),
			Math.max(gridWidth, need) - setWidth,
			MID_PX,
		)
		return Object.fromEntries(free.map((c, i) => [c.id, widths[i]]))
	})
	// a name on two lines: the band grows for every column, the sums stick under it
	const tall = $derived(
		squeeze && columns.some((c) => (c.width ?? shares[c.id] ?? Infinity) < c.nameLine),
	)

	// the dialog is portaled outside <FF_Config>: re-provide the captured config, with default inputs an app's own override
	const dialogCellConfig = $derived({
		...cfg.cell,
		inputs: {
			text: DefaultInput,
			number: DefaultInput,
			checkbox: DefaultInput,
			date: DefaultInput,
			...cfg.cell?.inputs,
		},
	})
	let creating = $state(false)

	/** The form of the `+` and the pencil: the app's (`FF_Config.grid.openForm`), else firstly's dialog. */
	const formOf = (type: 'insert' | 'update', action: ActionConfig<T>, row?: T) => {
		const openForm = cfg.grid.openForm
		if (openForm)
			return openForm<T>({
				type,
				repo: repoCurrent,
				row: type === 'update' ? row : defaults,
				action,
				cells: action.cells ?? fullMeta.cellInputs,
				canDelete: !!row && canDelete && repoCurrent.metadata.apiDeleteAllowed(row),
				deleteTopic: row ? deleteTopic(row) : '',
			})
		creating = type === 'insert'
		return type === 'insert'
			? m.createInDialog<T>(dialogBody, { defaults })
			: m.editInDialog<T>(row!, dialogBody, { title: action.title?.(row!) })
	}

	const insert = async () => {
		if (onCreate) return onCreate()
		const action = fullMeta.insert
		if (!action) return
		const before = m.items
		const r: DialogResult<T> = action.component
			? ((await dialog.open(await resolveCellComponent(action.component), {
					props: { ...action.props },
				})) as DialogResult<T>)
			: await formOf('insert', action)
		if (!r.ok) return
		if (r.data) onSaved?.(r.data)
		const item = r.data ? entityItem(repoCurrent, r.data) : undefined
		// a new row with a page of its own opens it
		if (openNew && item?.href && item.href !== window.location.pathname) {
			// lazy: only a grid whose new rows have a page needs the router
			const { goto } = await import('$app/navigation')
			await goto(item.href)
		} else await follow(before, 1)
	}
	const edit = async (row: T) => {
		if (onEdit) return onEdit(row)
		const update = fullMeta.update
		if (!update) return
		const before = m.items
		if (update.component) {
			let gone = false
			const res = await dialog.open(await resolveCellComponent(update.component), {
				title: update.title?.(row),
				props: { ...update.props, ...(update.rowToProps ? update.rowToProps(row) : {}) },
				// a form of its own has no delete: its footer takes this one, next to save
				remove:
					canDelete && !onDelete && repoCurrent.metadata.apiDeleteAllowed(row)
						? async () => (gone = await remove(row))
						: undefined,
			})
			if (gone) return
			if (update.alwaysRefresh || res.ok) {
				if (res.ok && res.data) onSaved?.(res.data as T)
				// asked for every time: the dialog may write what no list is told about
				if (update.alwaysRefresh) await reload()
				else await follow(before)
			}
			return
		}
		// a relation edited from the list row would be dropped: the form needs it loaded
		const fresh = update.include
			? ((await repoCurrent.findId(idOf(row), { include: update.include })) ?? row)
			: row
		const res = await formOf('update', update, fresh)
		if (res.ok) {
			// the form closes the same way on a delete: nothing was saved then
			if (res.data && !getEntityRef(res.data, false)?.wasDeleted()) onSaved?.(res.data)
			await follow(before)
		}
	}
	// what the confirm names: the delete action's own title, else the row as a link says it
	const deleteTopic = (row: T) =>
		fullMeta.delete?.title?.(row) ?? entityItem(repoCurrent, row).caption ?? ''
	/** `true` once the row is gone. */
	const remove = async (row: T) => {
		if (!(await dialog.confirmDelete(deleteTopic(row))).ok) return false
		try {
			await repoCurrent.delete(row)
			await reload()
			return true
		} catch (error) {
			if (isError(error)) toast.error(error.message ?? '')
			return false
		}
	}
	const canEditRow = (row: T) =>
		editable ? editable(row) : onEdit ? true : repoCurrent.metadata.apiUpdateAllowed(row)
	// a row that cannot be edited never opens the dialog that deletes: its trash takes the pencil's place
	const trashOnly = (row: T) =>
		canEdit &&
		canDelete &&
		!rowDelete &&
		!canEditRow(row) &&
		repoCurrent.metadata.apiDeleteAllowed(row)

	const displayText = (field: NonNullable<Cell<T>['field']>, row: T) => {
		const value = (row as Record<string, unknown>)[field.key]
		if (value === undefined || value === null) return ''
		return [field.displayValue(row), suffixOf(field.options, value)].filter(Boolean).join(' ')
	}
	const subOf = (item: BaseItemLight | undefined) =>
		Array.isArray(item?.captionSub) ? item.captionSub.filter(Boolean).join(' - ') : item?.captionSub
	const toneOf = (item: BaseItemLight | undefined) =>
		[item?.icon?.class].flat().filter(Boolean).join(' ')

	let copied = $state<string>()
	const copy = async (text: string) => {
		try {
			await navigator.clipboard.writeText(text)
			copied = text
			setTimeout(() => (copied = undefined), COPIED_MS)
		} catch {
			toast.error(resolveMessage(t.copyFailed))
		}
	}

	// once a search or a filter narrowed the grid it stays: its bar is the way back from nothing found
	let narrowed = $state(false)
	$effect(() => {
		if (vw.changed || vw.current || search) narrowed = true
	})
	const gone = $derived(hideIfNoData && empty && !narrowed)

	const emptyMessage = $derived(
		resolveMessage(vw.changed ? t.emptyFiltered : vw.current ? t.emptyView : t.emptyNone),
	)
	const emptyClear = $derived(
		vw.changed ? { label: vw.clearLabel, run: () => vw.clear() } : undefined,
	)

	// infinite scroll, on whatever scrolls the page
	// TODO: move to firstly (its `infiniteScroll` waits for the end to come in sight: a first page shorter than the screen never loads the next)
	let nearEnd = $state(false)
	/** Pixels between the end of the list and the bottom of what scrolls. */
	let endRoom = () => Infinity
	const watchEnd = (node: HTMLElement) => {
		let root = node.parentElement
		while (root && root !== document.body && !SCROLLS.includes(getComputedStyle(root).overflowY))
			root = root.parentElement
		const scroller = root === document.body ? null : root
		endRoom = () =>
			node.getBoundingClientRect().top -
			(scroller ? scroller.getBoundingClientRect().bottom : innerHeight)
		const io = new IntersectionObserver((entries) => (nearEnd = !!entries[0]?.isIntersecting), {
			root: scroller,
			rootMargin: `${END_MARGIN_PX}px 0px`,
		})
		io.observe(node)
		return () => {
			io.disconnect()
			endRoom = () => Infinity
		}
	}
	$effect(() => {
		// the observer speaks after the page has landed: its last word is one page old, the measure is not
		if (nearEnd && m.hasNextPage && !m.isBusy && endRoom() <= END_MARGIN_PX) untrack(() => m.more())
	})
</script>

{#snippet dialogBody(close: DialogClose<T>)}
	{#if m.draft}
		{@const draft = m.draft}
		{@const action = creating ? fullMeta.insert : fullMeta.update}
		<FF_Config cell={dialogCellConfig}>
			<GroupFields
				meta={m.meta}
				{draft}
				cells={action?.cells ?? fullMeta.cellInputs}
				mode="edit"
				errors={m.errors}
				error={m.error}
				busy={m.isWriting}
				saveLabel={resolveMessage(creating ? t.create : cfg.messages.save)}
				canSave={creating ? m.meta.apiInsertAllowed() : m.meta.apiUpdateAllowed(draft)}
				onsave={async () => {
					const saved = await m.save()
					if (saved) close({ ok: true, data: saved })
				}}
				ondelete={!creating && canDelete
					? async () => {
							const res = await m.confirmRemove(draft)
							if (res.ok) close({ ok: true, data: draft })
						}
					: undefined}
			/>
		</FF_Config>
	{/if}
{/snippet}

{#snippet copyKey(text: string | undefined)}
	{#if text}
		<button
			type="button"
			class="cg"
			class:done={copied === text}
			title={resolveMessage(t.copy)}
			aria-label={t.copyValue(text)}
			onclick={() => copy(text)}
		>
			<GridIcon name={copied === text ? 'check' : 'copy'} small />
		</button>
	{/if}
{/snippet}

<!-- a row's label: its icon in front (a status keeps its BaseEnum icon and tone), a quieter line under -->
{#snippet label(
	item: BaseItemLight | undefined,
	sub: string | undefined,
	withIcon: boolean,
	c: Col,
)}
	{#if item}
		<span class="item">
			{#if withIcon && item.icon?.data}
				<span class="si {toneOf(item)}" title={item.icon.caption}>
					<Icon data={item.icon.data} size={compact ? 15 : 17} />
				</span>
			{/if}
			<span class="tx">
				<span class="cpv">
					{#if item.href}
						<a class="ff-link cl" href={item.href}>{item.caption}</a>
					{:else}
						<span class="cl {item.class ?? ''}">{item.caption ?? '-'}</span>
					{/if}
					{#if c.b.copy}{@render copyKey(item.caption)}{/if}
				</span>
				{#if sub && !compact}<small>{sub}</small>{/if}
			</span>
		</span>
	{/if}
{/snippet}

{#snippet cellView(c: Col, row: T)}
	{@const b = c.b}
	{@const meta = getFieldMetaType(b.field)}
	{@const value = b.field ? (row as Record<string, unknown>)[b.field.key] : undefined}
	{@const sub = b.sub?.(row)}
	{#if b.cellSnippet || b.component}
		<FF_CellValue cell={b} {row} />
	{:else if meta.kind === 'slot' || b.kind === 'slot'}
		{@render cellSnippet?.({ row, field: b.field, cell: b })}
	{:else if meta.kind === 'relation'}
		{@const item = value ? entityItem(meta.repoTarget, value) : undefined}
		{@const href = b.field?.options.href ? b.field.options.href(row) : item?.href}
		<!-- an icon with a tone is a state: shown. The same plain icon on every row says nothing, unless the grid asks for it -->
		{@render label(
			item && { ...item, href },
			sub ?? subOf(item),
			b.kind === 'entity_link' || !!toneOf(item),
			c,
		)}
	{:else if b.kind === 'baseItem'}
		{@render label(value as BaseItemLight, sub ?? subOf(value as BaseItemLight), true, c)}
	{:else if b.kind === 'field_link' && b.field}
		{@render label(
			{ caption: b.field.displayValue(row), href: b.field.options.href?.(row) },
			sub,
			false,
			c,
		)}
	{:else if b.kind === 'entity_link'}
		{@const item = entityItem(repoCurrent, row)}
		{@render label(item, sub ?? subOf(item), true, c)}
	{:else if meta.kind === 'enum' && meta.subKind === 'single'}
		{@render label({ ...(value as BaseItemLight), href: undefined }, sub, true, c)}
	{:else if meta.kind === 'enum'}
		<!-- every value on one line: a row keeps its height -->
		{((value as BaseItemLight[] | undefined) ?? []).map((v) => v.caption).join(', ')}
	{:else if b.field && (b.field.valueType === Boolean || b.field.inputType === 'checkbox')}
		{resolveMessage(value ? t.yes : t.no)}
	{:else if b.field}
		{@const text = displayText(b.field, row)}
		<span class="tx" class:end={c.align === 'right'} class:mid={c.align === 'center'}>
			<span class="cpv">
				<span class="cl">{text}</span>
				{#if b.copy}{@render copyKey(text)}{/if}
			</span>
			{#if sub && !compact}<small>{sub}</small>{/if}
		</span>
	{/if}
{/snippet}

{#snippet actionsHead()}
	{@const addLabel = fullMeta.insert?.label ?? resolveMessage(t.add)}
	{#snippet addIcon()}
		{#if fullMeta.insert?.icon}
			<Icon data={fullMeta.insert.icon} size={18} />
		{:else}
			<GridIcon name="plus" />
		{/if}
	{/snippet}
	<th class="act" class:first={actionsFirst}>
		<!-- the screen's own creations: each item says itself whether it can, not the entity -->
		{#if createItems}
			<span class="cm" title={addLabel}>
				<FF_Menu items={createItems} class="ff-key pri sm sq" aria-label={addLabel} align={menuAlign}>
					{@render addIcon()}
				</FF_Menu>
			</span>
		{:else if canInsert}
			<button
				type="button"
				class="ff-key pri sm sq"
				title={addLabel}
				aria-label={addLabel}
				disabled={!repoCurrent.metadata.apiInsertAllowed()}
				onclick={insert}
			>
				{@render addIcon()}
			</button>
		{/if}
	</th>
{/snippet}

{#snippet actionsCell(row: T)}
	{@const name = entityItem(repoCurrent, row).caption ?? ''}
	{@const noPencil = trashOnly(row)}
	{@const editLabel = fullMeta.update?.label ?? resolveMessage(t.edit)}
	{@const deleteLabel = fullMeta.delete?.label ?? resolveMessage(t.delete)}
	<td class="act" class:first={actionsFirst}>
		{#if canEdit && !noPencil}
			<button
				type="button"
				class="rowbtn"
				title={editLabel}
				aria-label="{editLabel} {name}"
				disabled={!canEditRow(row)}
				onclick={() => edit(row)}
			>
				{#if fullMeta.update?.icon}
					<Icon data={fullMeta.update.icon} size={15} />
				{:else}
					<GridIcon name="pencil" small />
				{/if}
			</button>
		{/if}
		{#if rowDelete || noPencil}
			<button
				type="button"
				class="rowbtn del"
				title={deleteLabel}
				aria-label="{deleteLabel} {name}"
				disabled={!repoCurrent.metadata.apiDeleteAllowed(row)}
				onclick={() => (onDelete ? onDelete(row) : remove(row))}
			>
				{#if fullMeta.delete?.icon}
					<Icon data={fullMeta.delete.icon} size={15} />
				{:else}
					<GridIcon name="trash" small />
				{/if}
			</button>
		{/if}
		{#if rowMenu}
			{@const items = rowMenu(row)}
			{@const moreLabel = resolveMessage(t.more)}
			{#if items.length}
				<span class="rm" title={moreLabel}>
					<FF_Menu {items} aria-label="{moreLabel} {name}" align={menuAlign}>
						<GridIcon name="more" small />
					</FF_Menu>
				</span>
			{:else}
				<!-- the keys of every row stay in line -->
				<span class="rowgap" aria-hidden="true"></span>
			{/if}
		{/if}
	</td>
{/snippet}

{#if gone}
	{@render nodata?.()}
{/if}
<div class="gv" class:dense={compact} class:tall class:gone bind:clientWidth={gridWidth}>
	{#if tagline}<p class="tag">{@render tagline()}</p>{/if}
	<section class="panel">
		{#if showBar}
			<FilterBar
				{entity}
				fields={barHidden ? [] : filterFields}
				bind:values
				bind:search
				searchPlaceholder={barHidden ? '' : searchNames}
				{baseWhere}
				{prefs}
				{vw}
				{count}
				loading={m.loading.init}
				toolbar={barHidden ? undefined : toolbar}
				onuse={used}
			/>
		{/if}
		{#if m.error && !m.draft}<p class="err">{m.error}</p>{/if}

		<div class="tw" class:narrow>
			<table
				bind:this={table}
				class:busy={m.loading.fetching && !m.loading.init}
				style:min-width={narrow ? `${need}px` : undefined}
			>
				<colgroup>
					{#if hasActions && actionsFirst}<col style:width="{actionsWidth}px" />{/if}
					{#each columns as c (c.id)}
						{@const w = c.width ?? shares[c.id]}
						<col style:width={w ? `${w}px` : undefined} />
					{/each}
					{#if hasActions && !actionsFirst}<col style:width="{actionsWidth}px" />{/if}
				</colgroup>
				<thead>
					<tr>
						{#if hasActions && actionsFirst}{@render actionsHead()}{/if}
						{#each columns as c (c.id)}
							{@const s = sorts.findIndex((x) => x.key === c.key)}
							<th
								class:r={c.align === 'right'}
								class:c={c.align === 'center'}
								class:s={s >= 0}
								class:own={!!header}
								aria-sort={s !== 0 ? undefined : sorts[0].dir === 'asc' ? 'ascending' : 'descending'}
								title={header ? undefined : c.caption}
							>
								{#if c.sortable && c.key}
									{@const key = c.key}
									<button
										type="button"
										class="hl"
										title={resolveMessage(t.sortHint)}
										onclick={(e) => sortBy(key, e.shiftKey)}
									>
										<span class="hc"
											>{#if header}{@render header({ cell: c.b, index: c.index })}{:else}{c.caption}{/if}</span
										>
										<GridIcon
											name={s < 0 ? 'sortable' : sorts[s].dir === 'asc' ? 'sortUp' : 'sortDown'}
											small
										/>
										{#if s >= 0 && userSorts && userSorts.length > 1}<i class="sn">{s + 1}</i>{/if}
									</button>
								{:else if header}
									{@render header({ cell: c.b, index: c.index })}
								{:else}
									<span class="hc">{c.caption}</span>
								{/if}
							</th>
						{/each}
						{#if hasActions && !actionsFirst}{@render actionsHead()}{/if}
					</tr>
					{#if hasSums}
						<tr class="tot">
							{#if hasActions && actionsFirst}<td></td>{/if}
							{#each columns as c (c.id)}
								<td class:r={c.align === 'right'} class:c={c.align === 'center'}>
									{#if c.sum}{sumOf(c)}{/if}
								</td>
							{/each}
							{#if hasActions && !actionsFirst}<td></td>{/if}
						</tr>
					{/if}
				</thead>
				<tbody onpointerover={(e) => tellWhole(e.target as Element)}>
					{#if m.loading.init}
						{#each Array(skeletonRows) as _, i (i)}
							<tr class="sk">
								{#if hasActions && actionsFirst}<td></td>{/if}
								{#each columns as c, j (c.id)}
									<td class:r={c.align === 'right'}>
										<i style:width="{[62, 78, 46, 70, 54][(i + j) % 5]}%"></i>
									</td>
								{/each}
								{#if hasActions && !actionsFirst}<td></td>{/if}
							</tr>
						{/each}
					{:else}
						{#each rows as row (idOf(row))}
							<tr class="row" style:--ff-level={levelOf(row) || undefined}>
								{#if hasActions && actionsFirst}{@render actionsCell(row)}{/if}
								{#each columns as c, i (c.id)}
									{@const title = c.b.cellTitle?.(row)}
									<td
										class="{c.b.cellClass?.(row) ?? ''} {c.b.class ?? ''}"
										class:lv={!!level && i === 0}
										class:r={c.align === 'right'}
										class:c={c.align === 'center'}
										class:wrap={c.b.wrap}
										class:help={!!title}
										{title}
									>
										{@render cellView(c, row)}
									</td>
								{/each}
								{#if hasActions && !actionsFirst}{@render actionsCell(row)}{/if}
							</tr>
						{:else}
							<tr class="none">
								<td colspan={columns.length + (hasActions ? 1 : 0)}>
									{#if emptySnippet}
										{@render emptySnippet({ message: emptyMessage, clear: emptyClear })}
									{:else}
										{emptyMessage}
										{#if emptyClear}
											<button type="button" class="ff-link" onclick={emptyClear.run}>
												{emptyClear.label}
											</button>
										{/if}
									{/if}
								</td>
							</tr>
						{/each}
					{/if}
				</tbody>
			</table>
		</div>
		<div class="more" class:on={m.loading.more} {@attach watchEnd}></div>
	</section>
</div>

<style>
	/* not `grid`: Tailwind's utility of that name would make it a grid track as wide as the table */
	.gv {
		--ff-grid-head: 38px;
		min-width: 0;
	}
	/* a name on two lines: the band grows, what sticks under it follows */
	.gv.tall {
		--ff-grid-head: 46px;
	}
	.gone {
		display: none;
	}
	.tag {
		margin: 0 0 8px;
		font-weight: 600;
		color: var(--ff-tx-2);
	}
	.panel {
		border-radius: var(--ff-r-lg);
		background: var(--ff-panel);
	}
	.err {
		margin: 0;
		padding: 0 14px 10px;
		color: var(--ff-err);
	}

	/* the table's widths never widen what holds the grid (an auto track, a flex item): else it reads its own width and never narrows back */
	.tw {
		contain: inline-size;
	}
	/* the set widths do not fit: the table scrolls inside the panel, the header stops sticking */
	.tw.narrow {
		overflow-x: auto;
		border-radius: 0 0 var(--ff-r-lg) var(--ff-r-lg);
	}
	/* drawn, not overlaid: macOS hides an idle scrollbar, and columns out of view read as gone */
	.tw.narrow::-webkit-scrollbar {
		height: 10px;
	}
	.tw.narrow::-webkit-scrollbar-track {
		background: var(--ff-band);
	}
	.tw.narrow::-webkit-scrollbar-thumb {
		background: var(--ff-line-2);
	}
	@supports not selector(::-webkit-scrollbar) {
		.tw.narrow {
			scrollbar-width: thin;
			scrollbar-color: var(--ff-line-2) var(--ff-band);
		}
	}
	.narrow th,
	.narrow tr.tot td {
		position: static;
	}

	/* set column widths: the next page never moves a column name, a filter only to make room for a longer value */
	table {
		width: 100%;
		border-collapse: separate;
		border-spacing: 0;
		table-layout: fixed;
	}
	table.busy tbody {
		opacity: 0.55;
	}
	th {
		position: sticky;
		top: var(--ff-grid-top, 0px);
		z-index: 3;
		height: var(--ff-grid-head);
		padding: 0 12px;
		background: var(--ff-band);
		font-size: 0.88em;
		font-weight: 600;
		color: var(--ff-tx-2);
		text-align: left;
		/* never over its neighbour */
		overflow: hidden;
	}
	/* a page that draws its own names lays them out itself: each keeps its line */
	th.own {
		white-space: nowrap;
		text-overflow: ellipsis;
	}
	th.act {
		overflow: visible;
	}
	td {
		height: 54px;
		/* a cell taller than its row (tags on several lines) keeps air above and under */
		padding: 6px 12px;
		border-top: 1px solid var(--ff-line);
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}
	.r {
		text-align: right;
	}
	.c {
		text-align: center;
	}
	td.wrap {
		padding-block: 8px;
		line-height: 1.3;
		overflow-wrap: anywhere;
		white-space: normal;
	}
	/* a list in tree order: its first column steps in by the row's level */
	td.lv {
		padding-left: calc(12px + var(--ff-level, 0) * 14px);
	}
	/* a link is a box of its own: its cell would cut it bare, so it ends in the ellipsis itself. In the components layer: a class given by the page wins */
	@layer components {
		td:not(.wrap) :global(a.ff-link) {
			max-width: 100%;
			overflow: hidden;
			text-overflow: ellipsis;
			vertical-align: bottom;
		}
	}
	.help {
		cursor: help;
	}
	.act {
		padding: 0 10px 0 0;
		overflow: visible;
		text-align: right;
	}
	.act.first {
		padding: 0 0 0 10px;
		text-align: left;
	}
	tr.row:hover td {
		background: var(--ff-panel-2);
	}
	tbody tr:last-child td:first-child {
		border-bottom-left-radius: var(--ff-r-lg);
	}
	tbody tr:last-child td:last-child {
		border-bottom-right-radius: var(--ff-r-lg);
	}

	.hl {
		display: inline-flex;
		align-items: center;
		gap: 5px;
		min-height: 26px;
		margin: 0 -6px;
		padding: 0 6px;
		border: 0;
		border-radius: 5px;
		background: none;
		font-weight: 600;
		max-width: calc(100% + 12px);
	}
	.own .hl {
		height: 26px;
	}
	/* a button centres its lines: the name's two follow its column */
	th:not(.own) .hl {
		text-align: inherit;
	}
	.hc {
		min-width: 0;
		overflow: hidden;
		text-overflow: ellipsis;
	}
	/* a long name takes a second line, and only then ends in an ellipsis */
	th:not(.own) .hc {
		display: -webkit-box;
		-webkit-box-orient: vertical;
		-webkit-line-clamp: 2;
		line-clamp: 2;
		line-height: 1.2;
		overflow-wrap: anywhere;
		text-wrap: balance;
	}
	.hl :global(.ff-ic) {
		flex: none;
	}
	.hl:hover {
		background: var(--ff-panel-2);
		color: var(--ff-tx);
	}
	.hl:focus-visible {
		outline: 2px solid var(--ff-pri-fg);
	}
	.hl :global(.ff-ic) {
		color: var(--ff-tx-3);
		opacity: 0.6;
	}
	th.s {
		color: var(--ff-tx);
	}
	th.s .hl :global(.ff-ic) {
		color: var(--ff-pri-fg);
		opacity: 1;
	}
	.sn {
		font-size: 11px;
		font-style: normal;
		font-weight: 700;
		color: var(--ff-tx-2);
	}

	/* the sums: a slim line glued under the names, it sticks with them */
	tr.tot td {
		position: sticky;
		top: calc(var(--ff-grid-top, 0px) + var(--ff-grid-head));
		z-index: 2;
		height: 26px;
		padding-block: 0 5px;
		border-top: 0;
		overflow: visible;
		background: var(--ff-band);
		box-shadow: 0 1px 0 var(--ff-line-2);
		font-size: 0.86em;
		font-weight: 700;
	}

	/* a row: label and sub-label, the status icon in front */
	.item {
		display: flex;
		align-items: center;
		gap: 10px;
		min-width: 0;
	}
	.c .item {
		justify-content: center;
	}
	.r .item {
		justify-content: flex-end;
	}
	.si {
		display: grid;
		place-items: center;
		flex: none;
		width: 28px;
		height: 28px;
		border-radius: 7px;
		background: color-mix(in srgb, currentColor 13%, transparent);
	}
	.tx {
		display: flex;
		flex-direction: column;
		min-width: 0;
		line-height: 1.3;
	}
	.tx.end {
		align-items: flex-end;
	}
	.tx.mid {
		align-items: center;
	}
	.tx small {
		max-width: 100%;
		overflow: hidden;
		font-size: 0.84em;
		color: var(--ff-tx-3);
		text-overflow: ellipsis;
	}
	.cpv {
		display: flex;
		align-items: center;
		max-width: 100%;
		min-width: 0;
	}
	.cl {
		min-width: 0;
		overflow: hidden;
		text-overflow: ellipsis;
	}
	/* copy: nothing at rest, a glyph when the pointer is on the row */
	.cg {
		display: grid;
		place-items: center;
		flex: none;
		width: 22px;
		height: 22px;
		margin-left: 2px;
		padding: 0;
		border: 0;
		border-radius: 5px;
		background: none;
		color: var(--ff-tx-2);
		cursor: copy;
		/* not `visibility`: a hidden key cannot take the keyboard focus that shows it */
		opacity: 0;
	}
	tr:hover .cg,
	.cg:focus-visible,
	.cg.done {
		opacity: 1;
	}
	/* a finger has no hover */
	@media (hover: none) {
		.cg {
			opacity: 1;
		}
	}
	.cg:hover {
		background: var(--ff-key);
		color: var(--ff-tx);
	}
	.cg.done {
		color: var(--ff-pri-fg);
	}

	/* a menu's trigger brings utilities of its own: unlayered, these rules outrank them, the key keeps the grid's look */
	.rowbtn,
	.rm :global(button) {
		display: inline-grid;
		place-items: center;
		width: 28px;
		height: 28px;
		padding: 0;
		border: 0;
		border-radius: var(--ff-r);
		background: none;
		color: var(--ff-tx-3);
		font-size: inherit;
		vertical-align: middle;
	}
	.rowbtn:hover:not(:disabled),
	.rm :global(button:hover),
	.rm :global(button[data-open]) {
		background: var(--ff-key);
		color: var(--ff-tx);
	}
	.rowbtn:disabled {
		opacity: 0.35;
		cursor: default;
	}
	.rowbtn:focus-visible,
	.rm :global(button:focus-visible) {
		outline: 2px solid var(--ff-pri-fg);
	}
	.rm,
	.rowgap {
		display: inline-grid;
		width: 28px;
		height: 28px;
		vertical-align: middle;
	}
	.cm {
		display: inline-grid;
	}
	/* the `+` that opens a menu: the skin's key over the trigger's utilities */
	.cm :global(.ff-key) {
		gap: 5px;
		padding: 0;
		border-radius: var(--ff-r);
		background: var(--ff-pri);
		font-size: 0.9em;
	}
	.rowbtn.del:hover:not(:disabled) {
		color: var(--ff-err);
	}

	.none td {
		height: 170px;
		color: var(--ff-tx-2);
		text-align: center;
		white-space: normal;
	}
	/* an image the app gives in `empty` */
	.none :global(img) {
		width: 54px;
		height: 54px;
		margin: 0 auto 6px;
		object-fit: contain;
	}
	/* the way to clear, ours or the one the app gives in `empty` */
	.none :global(button.ff-link) {
		margin-left: 6px;
		padding: 0;
		border: 0;
		background: none;
	}
	tr.sk i {
		display: block;
		height: 10px;
		border-radius: 5px;
		background: var(--ff-panel-2);
	}
	tr.sk td.r i {
		margin-left: auto;
	}
	.more {
		height: 3px;
		border-radius: 0 0 var(--ff-r-lg) var(--ff-r-lg);
	}
	.more.on {
		background: linear-gradient(90deg, transparent, var(--ff-pri-fg), transparent);
	}

	/* compact: a grid inside a record, one line per row, nothing sticks */
	.dense th,
	.dense tr.tot td {
		position: static;
	}
	.dense th {
		height: 34px;
	}
	.dense.tall th {
		height: 40px;
	}
	.dense td {
		height: 34px;
		padding-block: 0;
	}
	/* a cell with a second line, of the screen's own or wrapped: it keeps air above and under */
	.dense td:has(:global(small)),
	.dense td.wrap {
		padding-block: 5px;
	}
	.dense .si {
		width: 22px;
		height: 22px;
		border-radius: 5px;
	}
	/* inside a record, nothing yet is one quiet line: no stage for it */
	.dense .none td {
		height: 50px;
	}
	.dense .none :global(img) {
		display: inline-block;
		width: 24px;
		height: 24px;
		margin: 0 6px 0 0;
		vertical-align: middle;
	}
	@media (max-width: 800px) {
		th,
		td {
			padding-inline: 9px;
		}
		td.lv {
			padding-left: calc(9px + var(--ff-level, 0) * 14px);
		}
	}
</style>
