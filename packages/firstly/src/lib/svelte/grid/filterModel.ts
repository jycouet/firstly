import { getValueList, repo } from 'remult'
import type { ClassType, EntityFilter, FieldMetadata, Repository } from 'remult'
import { getRelationFieldInfo } from 'remult/internals'

import { BaseEnum } from '../../core/BaseEnum.js'
import type { FF_Icon } from '../../core/BaseEnum.js'
import { FF_Filter } from '../../core/FF_Filter.js'
import { resolveMessage } from '../../core/FF_Validators.js'
import { entityItem } from './entityItem.js'
import { BUILTIN_GRID_MESSAGES, type GridMessages } from './gridMessages.js'
import { getFieldMetaType } from './metaKind.js'
import { relationOptions, relationTotal } from './relationOptions.js'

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
	field: Field
	/** On screen until the user decides otherwise. */
	pinnedByDefault: boolean
	/** An enum list per row: it filters through the entity's `<key>Filter(ids)` only. */
	multi?: boolean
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
/** A view as a list declares it: the values by field key and id, their captions and icons are the field's. */
export type ListView<E = unknown> = Omit<GridView<E>, 'values'> & {
	filters?: Partial<Record<keyof E & string, Id[]>>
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
/** A relation list shows this many rows, the search does the rest. */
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
	declared: { field: Field; header?: string; pinned?: boolean }[],
	columns: (Field | undefined)[],
	t: GridMessages = BUILTIN_GRID_MESSAGES,
): FilterField[] => {
	const out = new Map<string, FilterField>()
	const add = (
		field: Field | undefined,
		label: string | undefined,
		pinned: boolean,
		asked: boolean,
	) => {
		if (!field || out.has(field.key) || field.options.filterable === false) return
		const entity = repoCurrent.metadata.entityType as ClassType<unknown>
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
		const name = label ?? field.caption ?? field.key
		// two fields under one name (a level and its amount): the second says what it is
		const taken = [...out.values()].some((f) => f.label === name)
		out.set(field.key, {
			key: field.key,
			label: taken ? `${name} (${kindWord(kind, t)})` : name,
			kind,
			field,
			pinnedByDefault: pinned,
			...(multi ? { multi } : {}),
		})
	}
	for (const d of declared) add(d.field, d.header, d.pinned !== false, true)
	for (const f of columns) add(f, undefined, false, false)
	for (const f of repoCurrent.fields.toArray() as Field[])
		if (f.options.filterable === true) add(f, undefined, false, true)
	return [...out.values()]
}

export const isOn = (v: FilterValue | undefined) =>
	!!v &&
	(!!v.set?.length || v.min !== undefined || v.max !== undefined || !!v.from || !!v.to || !!v.text)

/** A filter offers every value, hidden ones included. */
/** A list of enum values, by the field's own `valueTypeArray`: the values of that class. */
const listValues = (field: Field) => {
	const type = (field.options as { valueTypeArray?: ClassType<unknown> }).valueTypeArray
	return type ? (getValueList(type) as BaseEnum[]) : undefined
}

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

const customOf = (entity: ClassType<unknown>, key: string) =>
	(entity as unknown as Record<string, ((v: unknown) => EntityFilter<unknown>) | undefined>)[
		`${key}Filter`
	]

/** The server drops a clause on a field the caller cannot read, and an `$or` left with a hole matches every row. */
export const askable = (entity: ClassType<unknown>, field: Field) =>
	field.includedInApi() || !!customOf(entity, field.key)

/** An enum that filters without a column: the entity's `<key>Filter`, or a `where` on each value. */
const saysHow = (entity: ClassType<unknown>, field: Field) => {
	if (getFieldMetaType(field, true).kind !== 'enum') return false
	const values = enumValuesOf(field)
	return !!customOf(entity, field.key) || (values.length > 0 && values.every((v) => !!v.where))
}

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
	let clause: EntityFilter<unknown> | undefined
	if (f.kind === 'enum' && f.multi) {
		const custom = customOf(entity as ClassType<unknown>, key)
		clause = set.length && custom ? custom(set.map((p) => p.id)) : undefined
	} else if (f.kind === 'enum') {
		const custom = customOf(entity as ClassType<unknown>, key)
		const values = enumValuesOf(f.field)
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
		const fk = fkOf(f.field)
		const ids = set.filter((p) => p.id !== null).map((p) => p.id)
		const clauses: EntityFilter<unknown>[] = []
		if (ids.length) clauses.push(fk ? { [fk]: ids } : { [key]: { $id: ids } })
		if (ids.length < set.length) clauses.push({ [fk ?? key]: null })
		clause = anyOf(clauses)
	} else if (f.kind === 'boolean') {
		const ids = new Set(set.map((p) => p.id))
		// both ticked is everything
		clause = ids.size === 1 ? { [key]: ids.has('true') } : undefined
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
				...(v.from ? { $gte: dayStart(f.field, v.from) } : {}),
				// a date with a time: the whole last day is in
				...(!v.to
					? {}
					: isDateOnly(f.field)
						? { $lte: dayStart(f.field, v.to) }
						: { $lt: dayStart(f.field, v.to, 1) }),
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

const pickedOf = (v: BaseEnum): Picked => ({ id: v.id, caption: v.caption ?? v.id, icon: v.icon })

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

/** What a link asks for, by field key: `?status=A,B&owner=12&active=true` (`null` = nobody). */
export const valuesFromParams = (
	fields: FilterField[],
	params: LinkParams,
	t: GridMessages = BUILTIN_GRID_MESSAGES,
): FilterValues => {
	const out: FilterValues = {}
	for (const f of fields) {
		// an id written twice is one pick
		const ids = [...new Set((params.get(f.key) ?? '').split(',').filter(Boolean))]
		let set: Picked[] = []
		if (f.kind === 'enum') {
			// an id that is gone filters nothing, as the API reads it
			set = enumValuesOf(f.field)
				.filter((v) => ids.includes(v.id))
				.map(pickedOf)
		} else if (f.kind === 'boolean') {
			set = ids
				.filter((id) => id === 'true' || id === 'false')
				.map((id) => ({ id, caption: resolveMessage(id === 'true' ? t.yes : t.no) }))
		} else if (f.kind === 'relation') {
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

/** The captions a link could not carry: the relation values that came as ids alone. */
export const namePicked = async (
	fields: FilterField[],
	values: FilterValues,
): Promise<FilterValues> => {
	const out: FilterValues = {}
	for (const f of fields) {
		const set = values[f.key]?.set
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
export const valuesOf = (fields: FilterField[], values: FilterValues | undefined): FilterValues => {
	const out: FilterValues = {}
	for (const f of fields) {
		const raw = values?.[f.key]
		const v = raw && typeof raw === 'object' ? sound(raw) : undefined
		const preset = datePresets().find((p) => p.id === v?.preset)
		if (!v || (!preset && !isOn(v))) continue
		const known = f.kind === 'enum' ? enumValuesOf(f.field) : []
		out[f.key] = {
			...v,
			...preset?.range(),
			...(v.set
				? {
						set: v.set.map((p) => {
							const e = known.find((k) => k.id === p.id)
							return e ? pickedOf(e) : { ...p }
						}),
					}
				: {}),
		}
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
): Promise<{ options: FilterOption[]; total?: number }> => {
	const e = entity as ClassType<unknown>
	const where = scope as EntityFilter<unknown>
	if (f.kind === 'boolean') {
		const counts = await countsBy(e, f.key, where)
		return {
			options: [
				{
					id: 'true',
					caption: resolveMessage(t.yes),
					count: counts?.get('true') ?? (counts ? 0 : undefined),
				},
				{
					id: 'false',
					caption: resolveMessage(t.no),
					count: counts?.get('false') ?? (counts ? 0 : undefined),
				},
			],
		}
	}
	if (f.kind === 'enum') {
		const custom = customOf(e, f.key)
		// with its own filter, every value is counted through it; computed on the server, there is no column to group
		const counts = custom || f.field.isServerExpression ? undefined : await countsBy(e, f.key, where)
		const options = await Promise.all(
			enumValuesOf(f.field)
				.filter((v) => matches(v.caption ?? v.id, search))
				.map(async (v) => ({
					id: v.id,
					caption: v.caption ?? v.id,
					icon: v.icon,
					// a value with its own filter is not a stored value: count what it would show
					count:
						v.where || custom
							? await repo(e)
									.count({
										$and: [where, custom ? custom(f.multi ? [v.id] : v.id) : v.where],
									} as EntityFilter<unknown>)
									.catch(() => undefined)
							: (counts?.get(v.id) ?? (counts ? 0 : undefined)),
				})),
		)
		return { options }
	}
	if (f.kind !== 'relation') return { options: [] }

	const meta = getFieldMetaType(f.field)
	if (meta.kind !== 'relation') return { options: [] }
	const target = meta.repoTarget
	const fk = fkOf(f.field)
	const counts = fk ? await countsBy(e, fk, where) : undefined
	let rows: unknown[]
	if (search || !counts?.size) {
		rows = (await relationOptions(f.field, {}, search, null)).rows
	} else {
		// nothing typed: who has the most rows here
		const idField = target.metadata.idMetadata.field as Field
		const top = [...counts.entries()]
			.filter(([id]) => id !== NOBODY)
			.sort((a, b) => b[1] - a[1])
			.slice(0, RELATION_SHOWN)
			.map(([id]) => castId(idField)(id))
		rows = top.length
			? await target.find({ where: target.metadata.idMetadata.getIdFilter(...(top as never[])) })
			: []
	}
	const cast = castId(fk ? (repo(e).fields.find(fk) as Field) : undefined)
	const items: FilterOption[] = rows
		.map((row) => {
			const item = entityItem(target, row)
			return {
				id: cast(item.id),
				caption: item.caption ?? '',
				count: counts ? (counts.get(String(item.id)) ?? 0) : undefined,
			}
		})
		.sort((a, b) => (b.count ?? 0) - (a.count ?? 0) || a.caption.localeCompare(b.caption))
	const nobody = (f.field.options as { filterNobodyLabel?: string }).filterNobodyLabel
	if (nobody && !search)
		items.unshift({
			id: null,
			caption: nobody,
			count: counts?.get(NOBODY) ?? (counts ? 0 : undefined),
		})
	return {
		options: items,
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
