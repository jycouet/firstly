import { getValueList, repo } from 'remult'
import type { ClassType, EntityFilter, FieldMetadata, Repository } from 'remult'
import { getRelationFieldInfo } from 'remult/internals'

import { BaseEnum } from '../../core/BaseEnum.js'
import type { FF_Icon } from '../../core/BaseEnum.js'
import { FF_Filter } from '../../core/FF_Filter.js'
import { resolveMessage } from '../../core/FF_Validators.js'
import {
	namedFilterMember,
	type NamedFilter,
	type NamedFilterValue,
} from '../../core/namedFilter.js'
import { entityItem } from './entityItem.js'
import { BUILTIN_GRID_MESSAGES, type GridMessages } from './gridMessages.js'
import { getFieldMetaType } from './metaKind.js'
import { relationOptions, relationOrder, relationTotal } from './relationOptions.js'

const REGEX_DIACRITICS = /\p{Diacritic}/gu
const REGEX_ISO_DAY = /^\d{4}-\d{2}-\d{2}$/

export type FilterKind = 'enum' | 'relation' | 'boolean' | 'number' | 'date' | 'text'
export type Id = string | number | null
export type Picked = { id: Id; caption: string; icon?: FF_Icon }
export type FilterOption = Picked & { count?: number }

export type FilterValue = {
	/** Enum, relation (`null` id = nobody) and boolean (`'true'` / `'false'`). */
	set?: Picked[]
	min?: number
	max?: number
	/** ISO days. */
	from?: string
	to?: string
	preset?: string
	text?: string
}
export type FilterValues = Record<string, FilterValue | undefined>

type Field = FieldMetadata<unknown, any>
export type FilterField = {
	key: string
	label: string
	kind: FilterKind
	/** None for a filter the entity declares in `filters`. */
	field?: Field
	/** The entity's own declaration, for a filter with no field behind it. */
	named?: NamedFilter
	/** A yes / no filter shown as a 3-state key, not as a slot. */
	asKey?: boolean
	/** On screen until the user decides otherwise. */
	pinnedByDefault: boolean
	/** An enum list per row: it filters through the entity's `<key>Filter(ids)` only. */
	multi?: boolean
}
/** A filter as a grid declares it: a field, or the name of a filter the entity declares. */
export type DeclaredFilter = {
	field?: Field
	filter?: string
	header?: string
	pinned?: boolean
	key?: boolean
}

/** A named set of filters: declared by the screen, or saved by a user. */
export type GridView<E = unknown> = {
	id: string
	name: string
	/** The filters it sets, by field key. */
	values?: FilterValues
	search?: string
	/** A filter of its own, on top: what no field can say. Declared views only. */
	where?: EntityFilter<E>
}
/** Ids by field key, or by the name of a filter the entity declares. */
export type ListViewFilters<E> = Partial<Record<keyof E & string, Id[]>> &
	Record<string, Id[] | undefined>
/** A view as a list declares it: the values by field key and id, their captions and icons are the field's. */
export type ListView<E = unknown> = Omit<GridView<E>, 'values'> & {
	filters?: ListViewFilters<E>
}
export const viewOf = <E>({ filters, ...view }: ListView<E>): GridView<E> => ({
	...view,
	values: Object.fromEntries(
		Object.entries(filters ?? {}).map(([key, ids]) => [
			key,
			{ set: (ids as Id[]).map((id) => ({ id, caption: String(id ?? '') })) },
		]),
	),
})
/** What a user keeps for one grid. */
export type GridPrefs = { pinned: string[]; views: GridView[] }

const isId = (id: unknown): id is Id =>
	id === null || typeof id === 'string' || typeof id === 'number'
const isDay = (day: unknown): day is string => typeof day === 'string' && REGEX_ISO_DAY.test(day)
/** A value as a store hands it back: what does not parse is dropped, the grid never throws on it. */
const sound = (v: FilterValue): FilterValue => {
	const seen = new Set<Id>()
	const set = (Array.isArray(v.set) ? v.set : []).filter((p) => {
		if (!p || typeof p !== 'object' || !isId(p.id) || seen.has(p.id)) return false
		seen.add(p.id)
		return true
	})
	return {
		...(set.length
			? { set: set.map((p) => ({ ...p, caption: typeof p.caption === 'string' ? p.caption : '' })) }
			: {}),
		...(Number.isFinite(v.min) ? { min: v.min } : {}),
		...(Number.isFinite(v.max) ? { max: v.max } : {}),
		...(isDay(v.from) ? { from: v.from } : {}),
		...(isDay(v.to) ? { to: v.to } : {}),
		...(typeof v.preset === 'string' ? { preset: v.preset } : {}),
		...(typeof v.text === 'string' && v.text ? { text: v.text } : {}),
	}
}
/** A store can hold anything (an older shape, another app's key): only what has the shape stays, and a kept view never carries a `where`. */
export const soundPrefs = (found: unknown): Partial<GridPrefs> => {
	const { pinned, views } = (found && typeof found === 'object' ? found : {}) as Record<
		string,
		unknown
	>
	return {
		...(Array.isArray(pinned) ? { pinned: pinned.filter((k) => typeof k === 'string') } : {}),
		...(Array.isArray(views)
			? {
					views: views
						.filter((v) => v && typeof v.id === 'string' && typeof v.name === 'string')
						.map((v) => ({
							id: v.id,
							name: v.name,
							...(v.values && typeof v.values === 'object' ? { values: v.values } : {}),
							...(typeof v.search === 'string' && v.search ? { search: v.search } : {}),
						})),
				}
			: {}),
	}
}

const NOBODY = '\u0000nobody'
/** A relation list shows this many rows per page. */
const RELATION_SHOWN = 10
/** The API caps a read without a limit at one page: a count needs every group. */
const GROUPS_LIMIT = 5000

const kindWord = (kind: FilterKind, t: GridMessages) =>
	resolveMessage(
		{
			enum: t.kindList,
			relation: t.kindList,
			boolean: t.kindYesNo,
			number: t.kindValue,
			date: t.kindDate,
			text: t.kindText,
		}[kind],
	)

const fold = (s: string) => s.normalize('NFD').replace(REGEX_DIACRITICS, '').toLowerCase()
export const matches = (caption: string, search: string) =>
	!search || fold(caption).includes(fold(search))

/** Px. A slot is as wide as what its field can hold, never as what it holds now: nothing moves. */
export const slotNeed = (kind: FilterKind, label: string, captions: unknown[] = []) => {
	// a value without a caption shows its id, a number sometimes
	const longest = Math.max(...captions.map((c) => String(c ?? '').length), 0)
	const own =
		kind === 'boolean'
			? 116
			: kind === 'number' || kind === 'text'
				? 150
				: kind === 'enum'
					? Math.min(212, Math.max(128, longest * 7 + 58))
					: 172
	// never narrower than its name
	return Math.max(own, label.length * 7 + 40)
}

const kindOf = (field: Field): FilterKind | undefined => {
	const meta = getFieldMetaType(field, true)
	if (meta.kind === 'relation') return meta.subKind === 'toMany' ? undefined : 'relation'
	if (meta.kind === 'enum') return meta.subKind === 'single' ? 'enum' : undefined
	if (meta.kind !== 'primitive') return undefined
	if (field.valueType === Boolean || field.inputType === 'checkbox') return 'boolean'
	if (field.valueType === Number || field.inputType === 'number') return 'number'
	if (field.valueType === Date) return 'date'
	return 'text'
}

/** What a grid can filter on: the list's filters, its columns, then every field declared `filterable`. */
export const filterFieldsOf = <E>(
	repoCurrent: Repository<E>,
	declared: DeclaredFilter[],
	columns: (Field | undefined)[],
	t: GridMessages = BUILTIN_GRID_MESSAGES,
): FilterField[] => {
	const out = new Map<string, FilterField>()
	const entity = repoCurrent.metadata.entityType as ClassType<unknown>
	const entityKey = repoCurrent.metadata.key
	const own = (repoCurrent.metadata.options.filters ?? {}) as Record<string, NamedFilter>
	// one key space: a field under the name of a named filter the grid shows is not offered
	const namedKeys = new Set(declared.flatMap((d) => (d.filter ? [d.filter] : [])))
	const label = (name: string, kind: FilterKind) =>
		[...out.values()].some((f) => f.label === name) ? `${name} (${kindWord(kind, t)})` : name
	const addNamed = (d: DeclaredFilter & { filter: string }) => {
		if (out.has(d.filter)) return
		const named = own[d.filter]
		if (!named) throw new Error(`FF_Grid: no filter named "${d.filter}" on ${entityKey}`)
		// declared on a plain `@Entity`, nothing resolves it: every row would match
		if (!namedOf(entity, d.filter))
			throw new Error(`FF_Grid: filter "${d.filter}" on ${entityKey} needs @FF_Entity`)
		const kind: FilterKind = named.values ? 'enum' : 'boolean'
		out.set(d.filter, {
			key: d.filter,
			label: label(d.header ?? resolveMessage(named.caption), kind),
			kind,
			named,
			pinnedByDefault: d.pinned !== false,
			...(named.values ? { multi: true } : {}),
			...(d.key && kind === 'boolean' ? { asKey: true } : {}),
		})
	}
	const add = (
		field: Field | undefined,
		header: string | undefined,
		pinned: boolean,
		asked: boolean,
		asKey = false,
	) => {
		if (!field || out.has(field.key) || namedKeys.has(field.key)) return
		if (field.options.filterable === false) return
		if (!askable(entity, field)) return
		// a value computed on the server has no column to filter on: a relation has its key, an enum may say how
		if (field.isServerExpression && !getRelationFieldInfo(field) && !saysHow(entity, field)) return
		const meta = getFieldMetaType(field, true)
		// no column to compare an enum list with: the entity says how to filter it, or it is no filter
		const list = !!listValues(field) || (meta.kind === 'enum' && meta.subKind === 'multi')
		const multi = list && !!customOf(entity, field.key)
		const kind = multi ? 'enum' : list ? undefined : kindOf(field)
		// a text or a relation column is what the search box is for, unless the field asks
		if (!kind || (!asked && (kind === 'text' || kind === 'relation'))) return
		out.set(field.key, {
			key: field.key,
			// two fields under one name (a level and its amount): the second says what it is
			label: label(header ?? field.caption ?? field.key, kind),
			kind,
			field,
			pinnedByDefault: pinned,
			...(multi ? { multi } : {}),
			...(asKey && kind === 'boolean' ? { asKey } : {}),
		})
	}
	for (const d of declared)
		if (d.filter) addNamed({ ...d, filter: d.filter })
		else add(d.field, d.header, d.pinned !== false, true, d.key)
	for (const f of columns) add(f, undefined, false, false)
	for (const f of repoCurrent.fields.toArray() as Field[])
		if (f.options.filterable === true) add(f, undefined, false, true)
	return [...out.values()]
}

export const isOn = (v: FilterValue | undefined) =>
	!!v &&
	(!!v.set?.length || v.min !== undefined || v.max !== undefined || !!v.from || !!v.to || !!v.text)

export type KeyState = 'all' | 'true' | 'false'
/** A yes / no filter: one side picked, or everything (none or both). */
export const keyStateOf = (v: FilterValue | undefined): KeyState => {
	const ids = new Set(v?.set?.map((p) => p.id))
	const yes = ids.has('true')
	return yes === ids.has('false') ? 'all' : yes ? 'true' : 'false'
}
const sideOf = (id: 'true' | 'false', t: GridMessages): Picked => ({
	id,
	caption: resolveMessage(id === 'true' ? t.yes : t.no),
})
/** A key's next press: everything, then yes, then no, then everything. */
export const nextKeyValue = (
	v: FilterValue | undefined,
	t: GridMessages = BUILTIN_GRID_MESSAGES,
): FilterValue | undefined => {
	const state = keyStateOf(v)
	if (state === 'false') return undefined
	return { set: [sideOf(state === 'all' ? 'true' : 'false', t)] }
}

/** A list of enum values, by the field's own `valueTypeArray`: the values of that class. */
const listValues = (field: Field) => {
	const type = (field.options as { valueTypeArray?: ClassType<unknown> }).valueTypeArray
	return type ? (getValueList(type) as BaseEnum[]) : undefined
}

/** A filter offers every value, hidden ones included. */
export const enumValuesOf = (field: Field): BaseEnum[] => {
	const o = field.options as {
		enumValues?: () => BaseEnum[]
		valueConverter?: { values?: BaseEnum[] }
	}
	const meta = getFieldMetaType(field, true)
	return (
		o.enumValues?.() ??
		listValues(field) ??
		(o.valueConverter ?? (field.valueConverter as { values?: BaseEnum[] }))?.values ??
		(meta.kind === 'enum' ? meta.values : [])
	)
}

/** The values a list filter offers: the entity's declaration, else the field's enum. */
export const optionValuesOf = (f: FilterField): NamedFilterValue[] =>
	f.named?.values?.() ?? (f.field ? enumValuesOf(f.field) : [])

const staticOf = (entity: ClassType<unknown>, member: string) =>
	(entity as unknown as Record<string, ((v: unknown) => EntityFilter<unknown>) | undefined>)[member]
/** A field's own filter. A named filter is never one: it takes a side or ids, not what a field sends. */
const customOf = (entity: ClassType<unknown>, key: string) => staticOf(entity, `${key}Filter`)
const namedOf = (entity: ClassType<unknown>, name: string) =>
	staticOf(entity, namedFilterMember(name))
/** The filter the entity resolves itself: never "no clause" when it is missing, that would match every row. */
const mustCustom = (entity: ClassType<unknown>, f: FilterField) => {
	const custom = f.named ? namedOf(entity, f.key) : customOf(entity, f.key)
	if (!custom) throw new Error(`no filter on the entity for "${f.key}"`)
	return custom
}

/** The server drops a clause on a field the caller cannot read, and an `$or` left with a hole matches every row. */
export const askable = (entity: ClassType<unknown>, field: Field) =>
	field.includedInApi() || !!customOf(entity, field.key)

/** A value computed on the server that still filters: the entity's `<key>Filter`, or a `where` on each enum value. */
const saysHow = (entity: ClassType<unknown>, field: Field) => {
	const meta = getFieldMetaType(field, true)
	if (kindOf(field) === 'boolean') return !!customOf(entity, field.key)
	if (meta.kind !== 'enum') return false
	const values = enumValuesOf(field)
	return !!customOf(entity, field.key) || (values.length > 0 && values.every((v) => !!v.where))
}
/** A yes / no filter the entity resolves itself: a named one, or a field with its own `<key>Filter`. */
const byCustom = (entity: ClassType<unknown>, f: FilterField) =>
	!!f.named || (!!f.field?.isServerExpression && !!customOf(entity, f.key))

const fkOf = (field: Field) => getRelationFieldInfo(field)?.options.field as string | undefined
/** An id read from a caption item is a string: back to the key's own type. */
const castId = (field: Field | undefined) => (id: Id) =>
	id !== null && field?.valueType === Number ? Number(id) : id

const isDateOnly = (field: Field) => field.valueConverter.fieldTypeInDb === 'date'
/** The start of a day as the field stores it: a date with a time starts at local midnight. */
const dayStart = (field: Field, iso: string, plusDays = 0) => {
	if (isDateOnly(field))
		return (field.valueConverter.fromInput?.(iso, 'date') as Date | undefined) ?? new Date(iso)
	const [y, m, d] = iso.split('-').map(Number)
	return new Date(y, m - 1, d + plusDays)
}

/** Every word in a field, or the entity's `static <key>Filter(search)` when it has one. */
export const searchClause = <E>(
	entity: ClassType<E>,
	fields: FieldMetadata[],
	search: string,
): EntityFilter<E> =>
	({
		$or: fields.map((f) => {
			const custom = customOf(entity as ClassType<unknown>, f.key)
			if (custom) return custom(search)
			// a word sent as a number reads as "no value" and would match every row without one
			if (f.inputType === 'number')
				return { [f.key]: search.trim() && Number.isFinite(Number(search)) ? search : [] }
			return FF_Filter.containsWords([f as FieldMetadata<unknown, E>], search)
		}),
	}) as EntityFilter<E>

const anyOf = (clauses: EntityFilter<unknown>[]) =>
	clauses.length === 0 ? undefined : clauses.length === 1 ? clauses[0] : { $or: clauses }

/** One filter as a `where`, by the rules of today's list: the entity's `<key>Filter`, an enum value's own `where`. */
export const clauseOf = <E>(
	entity: ClassType<E>,
	f: FilterField,
	v: FilterValue | undefined,
): EntityFilter<E> | undefined => {
	if (!v || !isOn(v)) return undefined
	const key = f.key
	const set = v.set ?? []
	const e = entity as ClassType<unknown>
	const field = f.field as Field
	let clause: EntityFilter<unknown> | undefined
	if (f.named && f.kind === 'enum') {
		clause = set.length ? mustCustom(e, f)(set.map((p) => p.id)) : undefined
	} else if (f.kind === 'enum' && f.multi) {
		const custom = customOf(e, key)
		clause = set.length && custom ? custom(set.map((p) => p.id)) : undefined
	} else if (f.kind === 'enum') {
		const custom = customOf(e, key)
		const values = enumValuesOf(field)
		clause = anyOf(
			set.map((p) => {
				if (custom) return custom(p.id)
				const picked = values.find((e) => e.id === p.id)
				return (picked?.where ?? {
					[key]: picked ?? new BaseEnum(p.id as string),
				}) as EntityFilter<unknown>
			}),
		)
	} else if (f.kind === 'relation') {
		const fk = fkOf(field)
		const ids = set.filter((p) => p.id !== null).map((p) => p.id)
		const clauses: EntityFilter<unknown>[] = []
		if (ids.length) clauses.push(fk ? { [fk]: ids } : { [key]: { $id: ids } })
		if (ids.length < set.length) clauses.push({ [fk ?? key]: null })
		clause = anyOf(clauses)
	} else if (f.kind === 'boolean') {
		// both ticked is everything
		const state = keyStateOf(v)
		clause =
			state === 'all'
				? undefined
				: byCustom(e, f)
					? mustCustom(e, f)(state === 'true')
					: { [key]: state === 'true' }
	} else if (f.kind === 'number') {
		clause = {
			[key]: {
				...(v.min !== undefined ? { $gte: v.min } : {}),
				...(v.max !== undefined ? { $lte: v.max } : {}),
			},
		}
	} else if (f.kind === 'date') {
		clause = {
			[key]: {
				...(v.from ? { $gte: dayStart(field, v.from) } : {}),
				// a date with a time: the whole last day is in
				...(!v.to
					? {}
					: isDateOnly(field)
						? { $lte: dayStart(field, v.to) }
						: { $lt: dayStart(field, v.to, 1) }),
			},
		}
	} else {
		clause = { [key]: { $contains: v.text } }
	}
	return clause as EntityFilter<E> | undefined
}

const isoDay = (d: Date) =>
	`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
const shortDay = (iso: string, locale: string) => {
	const [y, m, d] = iso.split('-').map(Number)
	return new Intl.DateTimeFormat(locale, {
		day: '2-digit',
		month: '2-digit',
		year: '2-digit',
	}).format(new Date(y, m - 1, d))
}
const shift = (days: number, months = 0) => {
	const d = new Date()
	d.setHours(0, 0, 0, 0)
	const day = d.getDate()
	// the 31st plus a month is the last day of that month, not the 1st of the next
	d.setDate(1)
	d.setMonth(d.getMonth() + months)
	d.setDate(Math.min(day, new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate()) + days)
	return isoDay(d)
}

export const datePresets = (
	t: GridMessages = BUILTIN_GRID_MESSAGES,
): {
	id: string
	label: string
	range: () => { from?: string; to?: string }
}[] => [
	{ id: 'past', label: resolveMessage(t.presetPast), range: () => ({ to: shift(-1) }) },
	{
		id: 'd30',
		label: resolveMessage(t.presetNext30Days),
		range: () => ({ from: shift(0), to: shift(30) }),
	},
	{
		id: 'm3',
		label: resolveMessage(t.presetNext3Months),
		range: () => ({ from: shift(0), to: shift(0, 3) }),
	},
	{
		id: 'year',
		label: resolveMessage(t.presetThisYear),
		range: () => {
			const y = new Date().getFullYear()
			return { from: `${y}-01-01`, to: `${y}-12-31` }
		},
	},
]

/** What a slot shows for its value: a few words, and how many more are picked. */
export const summaryOf = (
	f: FilterField,
	v: FilterValue | undefined,
	t: GridMessages = BUILTIN_GRID_MESSAGES,
	locale: string = 'en-US',
): { text: string; more: number; icon?: FF_Icon } | undefined => {
	if (!v || !isOn(v)) return undefined
	if (v.set?.length) return { text: v.set[0].caption, more: v.set.length - 1, icon: v.set[0].icon }
	if (f.kind === 'number') {
		const fmt = new Intl.NumberFormat(locale)
		const text =
			v.min !== undefined && v.max !== undefined
				? `${fmt.format(v.min)} - ${fmt.format(v.max)}`
				: v.min !== undefined
					? `≥ ${fmt.format(v.min)}`
					: `≤ ${fmt.format(v.max!)}`
		return { text, more: 0 }
	}
	if (f.kind === 'date') {
		const preset = datePresets(t).find((p) => p.id === v.preset)
		const text =
			preset?.label ??
			(v.from && v.to
				? `${shortDay(v.from, locale)} - ${shortDay(v.to, locale)}`
				: v.from
					? t.dayFrom(shortDay(v.from, locale))
					: t.dayUntil(shortDay(v.to!, locale)))
		return { text, more: 0 }
	}
	return { text: v.text ?? '', more: 0 }
}

const pickedOf = (v: NamedFilterValue): Picked => ({
	id: v.id,
	caption: v.caption ?? v.id,
	icon: v.icon,
})

/** An enum filter from ids, e.g. to open a list already filtered. */
export const enumFilter = <E>(entity: ClassType<E>, key: keyof E & string, ids: string[]) => {
	const values = enumValuesOf(repo(entity).fields.find(key) as Field)
	return { set: values.filter((v) => ids.includes(v.id)).map(pickedOf) } satisfies FilterValue
}

/** A relation value known by its id alone, until its caption is read. */
const UNNAMED = '…'
/** A pick known by its id alone: from a link, or bound by a screen that gave no caption. */
const unnamed = (p: Picked) => p.id !== null && (!p.caption || p.caption === UNNAMED)

/** Read only: a page hands its query string as it is, one that cannot be written. */
export type LinkParams = Pick<URLSearchParams, 'get'>

/** What a link asks for, by field key: `?status=A,B&owner=12&active=true` (`null` = nobody, `status=` = none). */
export const valuesFromParams = (
	fields: FilterField[],
	params: LinkParams,
	t: GridMessages = BUILTIN_GRID_MESSAGES,
): FilterValues => {
	const out: FilterValues = {}
	for (const f of fields) {
		const raw = params.get(f.key)
		// held as off: laid over a view, it clears what the view sets
		if (raw === '') {
			out[f.key] = undefined
			continue
		}
		// an id written twice is one pick
		const ids = [...new Set((raw ?? '').split(',').filter(Boolean))]
		let set: Picked[] = []
		if (f.kind === 'enum') {
			// an id that is gone filters nothing, as the API reads it
			set = optionValuesOf(f)
				.filter((v) => ids.includes(v.id))
				.map(pickedOf)
		} else if (f.kind === 'boolean') {
			set = ids.filter((id) => id === 'true' || id === 'false').map((id) => sideOf(id, t))
		} else if (f.kind === 'relation' && f.field) {
			const meta = getFieldMetaType(f.field)
			const cast = castId(
				meta.kind === 'relation' ? (meta.repoTarget.metadata.idMetadata.field as Field) : undefined,
			)
			const nobody =
				(f.field.options as { filterNobodyLabel?: string }).filterNobodyLabel ??
				resolveMessage(t.nobody)
			set = ids.map((id) =>
				id === 'null' ? { id: null, caption: nobody } : { id: cast(id), caption: UNNAMED },
			)
		}
		if (set.length) out[f.key] = { set }
	}
	return out
}

/** One filter as a link says it, the way `valuesFromParams` reads it. `undefined`: a link cannot say it (a range, a text). */
export const paramOf = (f: FilterField, v: FilterValue | undefined): string | undefined => {
	if (f.kind !== 'enum' && f.kind !== 'boolean' && f.kind !== 'relation') return undefined
	const ids = (v?.set ?? []).map((p) => (p.id === null ? 'null' : String(p.id)))
	if (f.kind === 'boolean') return ['true', 'false'].filter((id) => ids.includes(id)).join(',')
	return ids.join(',')
}

/** The captions a link could not carry: the relation values that came as ids alone. */
export const namePicked = async (
	fields: FilterField[],
	values: FilterValues,
): Promise<FilterValues> => {
	const out: FilterValues = {}
	for (const f of fields) {
		const set = values[f.key]?.set
		if (!f.field) continue
		const meta = getFieldMetaType(f.field)
		if (meta.kind !== 'relation' || !set?.some(unnamed)) continue
		const target = meta.repoTarget
		const ids = set.filter((p) => p.id !== null).map((p) => p.id)
		const rows = await target.find({
			where: target.metadata.idMetadata.getIdFilter(...(ids as never[])),
		})
		const names = new Map(
			rows.map((row) => {
				const item = entityItem(target, row)
				return [String(item.id), item.caption ?? '']
			}),
		)
		out[f.key] = {
			set: set.map((p) =>
				unnamed(p) ? { ...p, caption: names.get(String(p.id)) ?? String(p.id) } : p,
			),
		}
	}
	return out
}

/** The names read for a link, laid on what is on screen now: a pick removed meanwhile stays gone. */
export const withNames = (values: FilterValues, named: FilterValues): FilterValues => {
	const out = { ...values }
	for (const [key, v] of Object.entries(named)) {
		const set = values[key]?.set
		if (!set?.some(unnamed)) continue
		const names = new Map(v?.set?.map((p) => [p.id, p.caption]))
		out[key] = {
			...values[key],
			set: set.map((p) => (unnamed(p) ? { ...p, caption: names.get(p.id) ?? String(p.id) } : p)),
		}
	}
	return out
}

/** A view's filters as the grid takes them: a copy it can change, with today's days and captions. */
export const valuesOf = (
	fields: FilterField[],
	values: FilterValues | undefined,
	t: GridMessages = BUILTIN_GRID_MESSAGES,
): FilterValues => {
	const out: FilterValues = {}
	for (const f of fields) {
		const raw = values?.[f.key]
		const v = raw && typeof raw === 'object' ? sound(raw) : undefined
		const preset = datePresets().find((p) => p.id === v?.preset)
		if (!v || (!preset && !isOn(v))) continue
		const known = f.kind === 'enum' ? optionValuesOf(f) : []
		out[f.key] = {
			...v,
			...preset?.range(),
			...(v.set
				? {
						set: v.set.flatMap((p) => {
							// a view declared by ids says `true`, the screen says the word
							if (f.kind === 'boolean' && (p.id === 'true' || p.id === 'false')) return sideOf(p.id, t)
							const e = known.find((k) => k.id === p.id)
							// a named filter refuses an id it no longer offers: a view kept from before drops it
							return e ? pickedOf(e) : f.named ? [] : { ...p }
						}),
					}
				: {}),
		}
		if (!preset && !isOn(out[f.key])) delete out[f.key]
	}
	return out
}

// a preset is the same filter tomorrow, its days are not
const mark = (v: FilterValue | undefined) =>
	v && isOn(v)
		? JSON.stringify([
				v.set?.map((p) => String(p.id)).sort(),
				v.min,
				v.max,
				v.preset ?? [v.from, v.to],
				v.text,
			])
		: ''
/** The fields whose filter is not the one of `base`. */
export const changedKeys = (values: FilterValues, base: FilterValues) =>
	[...new Set([...Object.keys(values), ...Object.keys(base)])].filter(
		(key) => mark(values[key]) !== mark(base[key]),
	)

const idKey = (v: unknown) =>
	v === null || v === undefined
		? NOBODY
		: String(typeof v === 'object' ? (v as { id: unknown }).id : v)

/** Rows per value of one key, inside `where`. Empty when the key cannot be grouped. */
const countsBy = async (entity: ClassType<unknown>, key: string, where: EntityFilter<unknown>) => {
	try {
		const rows = (await repo(entity).groupBy({
			group: [key],
			where,
			limit: GROUPS_LIMIT,
		} as never)) as unknown as Record<string, unknown>[]
		return new Map(rows.map((r) => [idKey(r[key]), r.$count as number]))
	} catch {
		return undefined
	}
}

/** `scope` is every other filter of the grid: a count says what picking the value would show. */
export const loadOptions = async <E>(
	entity: ClassType<E>,
	f: FilterField,
	scope: EntityFilter<E>,
	search: string,
	t: GridMessages = BUILTIN_GRID_MESSAGES,
	/** A relation shows this many pages of values. */
	pages = 1,
): Promise<{ options: FilterOption[]; total?: number; more?: boolean }> => {
	const e = entity as ClassType<unknown>
	const where = scope as EntityFilter<unknown>
	const countWith = (clause: EntityFilter<unknown>) =>
		repo(e)
			.count({ $and: [where, clause] } as EntityFilter<unknown>)
			.catch(() => undefined)
	if (f.kind === 'boolean') {
		const sides = (['true', 'false'] as const).map((id) => sideOf(id, t))
		// no column to group by: each side is counted through the entity's filter
		if (byCustom(e, f)) {
			const custom = mustCustom(e, f)
			return {
				options: await Promise.all(
					sides.map(async (s) => ({ ...s, count: await countWith(custom(s.id === 'true')) })),
				),
			}
		}
		const counts = await countsBy(e, f.key, where)
		return {
			options: sides.map((s) => ({
				...s,
				count: counts?.get(String(s.id)) ?? (counts ? 0 : undefined),
			})),
		}
	}
	if (f.kind === 'enum') {
		const custom = f.named ? mustCustom(e, f) : customOf(e, f.key)
		// with its own filter, every value is counted through it; computed on the server, there is no column to group
		const counts =
			custom || !f.field || f.field.isServerExpression ? undefined : await countsBy(e, f.key, where)
		const options = await Promise.all(
			optionValuesOf(f)
				.filter((v) => matches(v.caption ?? v.id, search))
				.map(async (v) => {
					const own = (v as BaseEnum).where
					return {
						id: v.id,
						caption: v.caption ?? v.id,
						icon: v.icon,
						// a value with its own filter is not a stored value: count what it would show
						count:
							own || custom
								? await countWith(custom ? custom(f.multi ? [v.id] : v.id) : (own as EntityFilter<unknown>))
								: (counts?.get(v.id) ?? (counts ? 0 : undefined)),
					}
				}),
		)
		return { options }
	}
	if (f.kind !== 'relation' || !f.field) return { options: [] }

	const meta = getFieldMetaType(f.field)
	if (meta.kind !== 'relation') return { options: [] }
	const target = meta.repoTarget
	const fk = fkOf(f.field)
	const counts = fk ? await countsBy(e, fk, where) : undefined
	let rows: unknown[]
	let more = false
	if (search || !counts?.size) {
		rows = (await relationOptions(f.field, {}, search, null)).rows
	} else {
		// nothing typed: the values found here, in the relation's own order, a page at a time
		const idField = target.metadata.idMetadata.field as Field
		const ids = [...counts.keys()].filter((id) => id !== NOBODY).map(castId(idField))
		rows = ids.length
			? await target.find({
					where: target.metadata.idMetadata.getIdFilter(...(ids as never[])),
					orderBy: relationOrder(f.field),
					limit: RELATION_SHOWN * Math.max(1, pages),
				})
			: []
		more = rows.length < ids.length
	}
	const cast = castId(fk ? (repo(e).fields.find(fk) as Field) : undefined)
	const items: FilterOption[] = rows.map((row) => {
		const item = entityItem(target, row)
		return {
			id: cast(item.id),
			caption: item.caption ?? '',
			count: counts ? (counts.get(String(item.id)) ?? 0) : undefined,
		}
	})
	const nobody = (f.field.options as { filterNobodyLabel?: string }).filterNobodyLabel
	if (nobody && !search)
		items.unshift({
			id: null,
			caption: nobody,
			count: counts?.get(NOBODY) ?? (counts ? 0 : undefined),
		})
	return {
		options: items,
		more,
		// nothing to group by: the relation's own count, asked with the first list only
		total: counts
			? counts.size - (counts.has(NOBODY) ? 1 : 0)
			: search
				? undefined
				: await totalOf(f.field),
	}
}

// a relation's whole count is the same at every opening: asked once per field, again only after a failure
const totals = new WeakMap<object, Promise<number | undefined>>()
const totalOf = (field: Field) => {
	let total = totals.get(field)
	if (!total) {
		total = relationTotal(field).catch(() => {
			totals.delete(field)
			return undefined
		})
		totals.set(field, total)
	}
	return total
}
