import * as v from 'valibot'

import {
	Filter,
	getValueList,
	remult,
	repo,
	type ClassType,
	type EntityFilter,
	type EntityMetadata,
	type FieldMetadata,
	type FieldsMetadata,
} from 'remult'
import { getRelationFieldInfo } from 'remult/internals'

import type { AiEntityOptions } from '../types'

type Direction = 'asc' | 'desc'
type Aggregation = 'sum' | 'avg' | 'min' | 'max'

const SPACING = /[\s_-]/g
const BARE_DAY = /^\d{4}-\d{2}-\d{2}$/
// Stands for the caller's user id in a where: the model never knows it.
const ME = '$me'
// Their operand is text to match, never a value the field converts or a value-list id.
const TEXT_OPERATORS = new Set(['$contains', '$notContains', '$startsWith', '$endsWith'])

// The query language of query_data: a remult filter, a selection, an optional groupBy with aggregates, a row cap.
export interface EntityQuery {
	where?: Record<string, unknown>
	select?: string[]
	groupBy?: string[]
	sum?: string[]
	avg?: string[]
	min?: string[]
	max?: string[]
	orderBy?: Record<string, Direction | Partial<Record<Aggregation, Direction>>>
	limit?: number
	include?: Record<string, true | RelatedQuery>
	args?: Record<string, unknown>
}

// Related rows, one level: toOne or toMany, each with its own select and where; orderBy and limit sort and cap a toMany's rows, per parent row.
interface RelatedQuery {
	select?: string[]
	where?: Record<string, unknown>
	orderBy?: Record<string, Direction>
	limit?: number
}

// The subset of JSON Schema the query schema needs; structurally a JSONSchema7, without the types package.
interface JsonSchema {
	type?: 'object' | 'array' | 'string' | 'integer' | 'number' | 'boolean' | 'null'
	description?: string
	enum?: (string | number | null)[]
	items?: JsonSchema
	properties?: Record<string, JsonSchema>
	propertyNames?: JsonSchema
	additionalProperties?: boolean | JsonSchema
	anyOf?: JsonSchema[]
	minimum?: number
	maximum?: number
	default?: number
	const?: boolean
	required?: string[]
	$ref?: string
	$defs?: Record<string, JsonSchema>
}

const maxLimit = 200
const defaultLimit = 50
const fieldNames: JsonSchema = { type: 'array', items: { type: 'string' } }
const direction: JsonSchema = { enum: ['asc', 'desc'] }
const selectSyntax =
	'Fields to return; without select a row carries its key fields and the fields used in where. A section name returns its fields and related rows.'
const includeSyntax =
	'Related rows, one level: { relation: true } for their fields, or { select, where, orderBy, limit }; orderBy and limit sort and cap a toMany relation within each row. A related row brings its own toOne rows with it.'
const rowCap: JsonSchema = { type: 'integer', minimum: 1, maximum: maxLimit }
const relatedKeys = ['select', 'where', 'orderBy', 'limit']
// What remult's filter takes, and $eq, which a model writes from other query languages and remult does not know.
const operators = [
	'$eq',
	'$ne',
	'$gt',
	'$gte',
	'$lt',
	'$lte',
	'$in',
	'$nin',
	'$contains',
	'$notContains',
	'$startsWith',
	'$endsWith',
]

// One schema serves every entity, so field names stay free; the operators need not: a model that
// writes { gte } from other query languages meets the schema, not a refusal and a second step.
const operatorValue: JsonSchema = {
	type: 'object',
	properties: Object.fromEntries(operators.map((op) => [op, {}])),
	additionalProperties: false,
}
const anyWhere: JsonSchema = {
	type: 'object',
	properties: {
		$or: { type: 'array', items: { type: 'object' } },
		$and: { type: 'array', items: { type: 'object' } },
	},
	additionalProperties: {
		anyOf: [
			{ type: 'string' },
			{ type: 'number' },
			{ type: 'boolean' },
			{ type: 'null' },
			operatorValue,
		],
	},
}

// EntityQuery as a JSON Schema, for the tool's inputSchema: shapes only, querySyntax in the description says what they mean.
const queryJsonSchema: JsonSchema & {
	properties: Record<keyof EntityQuery, JsonSchema>
} = {
	type: 'object',
	properties: {
		where: anyWhere,
		select: fieldNames,
		groupBy: fieldNames,
		sum: fieldNames,
		avg: fieldNames,
		min: fieldNames,
		max: fieldNames,
		orderBy: {
			type: 'object',
			additionalProperties: {
				anyOf: [
					direction,
					{
						type: 'object',
						properties: {
							sum: direction,
							avg: direction,
							min: direction,
							max: direction,
						},
						additionalProperties: false,
					},
				],
			},
		},
		limit: rowCap,
		include: {
			type: 'object',
			additionalProperties: {
				anyOf: [
					{ const: true },
					{
						type: 'object',
						properties: {
							select: fieldNames,
							where: anyWhere,
							orderBy: { type: 'object', additionalProperties: direction },
							limit: rowCap,
						},
						additionalProperties: false,
					},
				],
			},
		},
		// Each entity declares its own, so one schema can only say an object: runQuery checks the rest.
		args: { type: 'object' },
	},
	additionalProperties: false,
}
const queryKeys = new Set(Object.keys(queryJsonSchema.properties))

function isDirection(value: unknown) {
	return value === 'asc' || value === 'desc'
}

export function isPlainObject(value: unknown): value is Record<string, unknown> {
	return Boolean(value) && typeof value === 'object' && !Array.isArray(value)
}

// The call arrives as the model wrote it, so the shape the schema describes is checked here before the query reads it.
function shapeError(query: EntityQuery): string | undefined {
	// tools/call lets any object through: a key no read obeys answered as if obeyed (count: true read as a total, offset as page 2).
	const unread = Object.keys(query).find((k) => !queryKeys.has(k))
	if (unread === 'count')
		return 'count is not an argument: groupBy, or sum/avg/min/max without it, returns $count; a truncated row answer carries total.'
	if (unread)
		return `${withNearest(unread, queryKeys)} is not an argument; use ${[...queryKeys].join(', ')}.`
	const lists = ['select', 'groupBy', 'sum', 'avg', 'min', 'max'] as const
	for (const name of lists) {
		const value = query[name]
		if (value !== undefined && !(Array.isArray(value) && value.every((v) => typeof v === 'string')))
			return `${name} must be an array of field names.`
	}
	if (query.where !== undefined && !isPlainObject(query.where)) return 'where must be an object.'
	if (query.orderBy !== undefined) {
		if (!isPlainObject(query.orderBy)) return 'orderBy must be an object.'
		for (const [key, value] of Object.entries(query.orderBy))
			if (!isDirection(value) && !(isPlainObject(value) && Object.values(value).every(isDirection)))
				return `orderBy ${key}: "asc", "desc", or { sum | avg | min | max: "asc" | "desc" }.`
	}
	if (
		query.limit !== undefined &&
		!(Number.isInteger(query.limit) && query.limit >= 1 && query.limit <= maxLimit)
	)
		return `limit must be a whole number from 1 to ${maxLimit}.`
	if (query.include !== undefined && !isPlainObject(query.include))
		return 'include must be an object.'
	if (query.args !== undefined && !isPlainObject(query.args)) return 'args must be an object.'
	for (const [name, value] of Object.entries(query.include ?? {})) {
		if (value === true) continue
		const invalid =
			isPlainObject(value) && 'include' in value
				? 'its own toOne rows come with it: no include inside an include.'
				: !isPlainObject(value) || Object.keys(value).some((k) => !relatedKeys.includes(k))
					? `true, or { ${relatedKeys.join(', ')} }.`
					: shapeError(value)
		if (invalid) return `include ${name}: ${invalid}`
	}
	return undefined
}

const whereSyntax = `where is a remult filter: { field: value } (or { $eq: value }) for equality, { field: { $ne | $gt | $gte | $lt | $lte: value } }, { field: { $in | $nin: [..] } }, { field: { $contains | $notContains | $startsWith | $endsWith: "text" } }, and { $or: [..] } / { $and: [..] }. "${ME}" is the caller's user id.`

export const querySyntax = `${whereSyntax}
select: ${selectSyntax}
include: ${includeSyntax}
args: only what an entity's line names; never with groupBy.
groupBy returns one row per distinct combination with its $count (named apart from any field called count); sum and avg name numeric fields to total per group (or over all matching rows, without groupBy), min and max numeric, date or text fields, returned as { field: { sum, avg, min, max } }.
orderBy sorts rows by a field, or groups by a group field, $count or an aggregate ({ totalHours: { sum: "desc" } }); limit caps rows and groups alike, so sort before you cap.
An answer is { count, truncated, legend, rows } or { count, truncated, legend, groups }: count is what came back, truncated that the limit was reached, legend the captions of the value-list ids returned; rows add total (every match) when truncated and countInScope (the rows in scope without the rest of the where) when the where hid some; a selected field missing from a row is null or empty there.`

function dataFields(entity: ClassType<unknown>) {
	return repo(entity)
		.metadata.fields.toArray()
		.filter((f) => !getRelationFieldInfo(f))
}

// What the engine reads off an entity and its fields. Until remult ships such an option, its name and shape are the host app's.
export interface EntityQueryHooks {
	optionsOf: (entity: EntityMetadata) => AiEntityOptions<Record<string, unknown>> | undefined
	describe: (meta: EntityMetadata | FieldMetadata) => {
		description?: string
		// A few words the index carries beside the name, for a name that does not say what it holds.
		hint?: string
	}
	// Who the caller may read: ANDed with the where and the apiPrefilter before the read, on the root and on every related entity.
	scope: (entity: EntityMetadata, query: ScopeQuery) => ScopeFilter | Promise<ScopeFilter>
	// A value-list item's caption in an answer's legend, in the caller's language; the catalog, shared by every caller, keeps remult's caption.
	caption: (item: ValueListItem) => string | undefined
	// Runs one displayValue in the caller's terms: a formatter reading an ambient language reads theirs.
	written: <T>(write: () => T) => T
	// Whether a group's aggregate reads through its field's displayValue, on a row of the group's
	// fields and the values the where pins: a total of speeds is no speed, an average of mixed sports no pace.
	writesAggregate: (field: FieldMetadata, op: Aggregation, row: Record<string, unknown>) => boolean
	// What "$me" in a where stands for; undefined or null refuses the where, never drops the condition.
	me: () => unknown
}

export type ValueListItem = { id: unknown; caption?: string }

export interface ScopeQuery {
	where?: Record<string, unknown>
}

type ScopeFilter = EntityFilter<any> | undefined

// The `ai` entity option and the `description` option, which the app declares on remult's options.
// metadata hands the options back untyped; the names were checked against the class where they were declared.
const defaultHooks: EntityQueryHooks = {
	optionsOf: (entity) => (entity.options as { ai?: AiEntityOptions<Record<string, unknown>> }).ai,
	describe: (meta) => meta.options as { description?: string },
	scope: () => undefined,
	caption: (item) => item.caption,
	written: (write) => write(),
	writesAggregate: () => true,
	me: () => remult.user?.id,
}
let hooks = defaultHooks

// Set once at startup; a hook left out keeps its default.
export function configureEntityQuery(overrides: Partial<EntityQueryHooks> = {}) {
	hooks = { ...defaultHooks, ...overrides }
}

// What the entity declares for the model.
export function aiOptions(entity: ClassType<unknown>) {
	const ai = hooks.optionsOf(repo(entity).metadata)
	if (!ai) throw new Error(`${repo(entity).metadata.key} has no ai entity option`)
	return ai
}

// A database-generated id is not something the model reads or filters by, unless the entity names it: then it is the key rows join and link on.
function generated(entity: ClassType<unknown>, f: FieldMetadata) {
	const { fields = [], defaultFields } = aiOptions(entity)
	return (
		f.valueConverter.fieldTypeInDb === 'autoincrement' &&
		![...fields, ...defaultFields].includes(f.key)
	)
}

// Without what the entity's fields are allowed by, only its default (key) fields are readable.
function keyFieldsOnly(entity: ClassType<unknown>) {
	const { fieldsAllowed } = aiOptions(entity)
	return fieldsAllowed !== undefined && !remult.isAllowed(fieldsAllowed)
}

// includedInApi evaluates the field's includeInApi rule for the user the chat runs for; a per-row rule is re-checked on each row.
function readableFields(entity: ClassType<unknown>) {
	const { fields, sections, defaultFields } = aiOptions(entity)
	const allowed = keyFieldsOnly(entity)
		? defaultFields
		: sections
			? [
					...selection(
						entity,
						Object.values(sections).flatMap((section) => section.fields),
					).fields,
				]
			: fields
	return dataFields(entity).filter(
		(f) => !generated(entity, f) && f.includedInApi() && (!allowed || allowed.includes(f.key)),
	)
}

// repo() on the server skips the REST gates: an entity the api would not read is not read here either.
function queryable(entity: ClassType<unknown>) {
	const { metadata } = repo(entity)
	return metadata.apiReadAllowed && hooks.optionsOf(metadata) !== undefined
}

// A relation the entity leaves out, the api hides, or whose rows its entity's own gate refuses, is not offered at all.
function relationFields(entity: ClassType<unknown>) {
	const { relations } = aiOptions(entity)
	return repo(entity)
		.metadata.fields.toArray()
		.filter((f) => {
			const info = getRelationFieldInfo(f)
			return (
				info &&
				['toOne', 'toMany'].includes(info.type) &&
				(!relations || relations.includes(f.key)) &&
				f.includedInApi() &&
				queryable(info.toEntity)
			)
		})
}

// The ids a value-list field takes, in where and in the schema; undefined for any other field.
function valueIds(f: FieldMetadata) {
	const values = getValueList(f) as { id: string | number }[] | undefined
	return values?.length ? values.map((v) => v.id) : undefined
}

// A caption that only restates its key or id ("regHours (Reg Hours)", "run = Run") is noise.
function restates(caption: string, key: unknown) {
	const bare = (text: string) => text.replace(SPACING, '').toLowerCase()
	return bare(caption) === bare(String(key))
}

const isJson = (f: FieldMetadata) =>
	['json', 'jsonb'].includes(f.valueConverter.fieldTypeInDb ?? '')

// Text has a first and a last too: an ISO time kept as text (startedAtLocal) sorts in its own wall-clock order.
const isOrdered = (f: FieldMetadata) => [Number, Date, String].includes(f.valueType)

// A section's list, or a select, names fields, relations (all their fields) and relation.field paths.
function selection(entity: ClassType<unknown>, names: string[]) {
	const relations = new Set(relationFields(entity).map((f) => f.key))
	const fields = new Set<string>()
	const related = new Map<string, true | string[]>()
	for (const name of names) {
		const [relation, field] = name.split('.')
		if (!relations.has(relation)) fields.add(name)
		else if (!field) related.set(relation, true)
		else {
			const current = related.get(relation)
			if (current !== true) related.set(relation, [...(current ?? []), field])
		}
	}
	return { fields, related }
}

// where and groupBy stop at the entity's own columns, so a question about a related row's field is a query on that entity, joined back by the relation's keys.
// Said once, in the error that needs it: in the catalog it repeated on every relation of every entity.
function queryRelatedHint(field: FieldMetadata) {
	const info = getRelationFieldInfo(field)!
	const keys = Object.entries(info.getFields().fields).map(([theirs, ours]) =>
		theirs === ours ? ours : `${theirs} = ${ours}`,
	)
	return `include: { ${field.key}: { where } } filters its rows; to filter or group by its fields, query the ${info.toRepo.metadata.key} entity, joined on ${keys.join(', ')}`
}

// Each value list once, under the first field that names it: a later field of that name and list reads it from there.
function sharedValues(entities: ClassType<unknown>[]) {
	const shared = new Map<string, string>()
	const add = (fields: FieldMetadata[]) => {
		for (const f of fields) {
			const ids = valueIds(f)?.join('|')
			if (ids && !shared.has(f.key)) shared.set(f.key, ids)
		}
	}
	for (const entity of entities) {
		add(readableFields(entity))
		for (const r of relationFields(entity)) add(readableFields(getRelationFieldInfo(r)!.toEntity))
	}
	return shared
}

const sharedValuesLine = (shared: Map<string, string>) =>
	`Values, for every field so named: ${Array.from(shared, ([key, ids]) => `${key}(${ids})`).join(' ')}`

// Names only, on one line: the fields with their value ids, then each relation with its rows' fields unless
// `listed` names its entity. What a select, a where or a groupBy can name, with no catalog read first.
function fieldIndex(
	entity: ClassType<unknown>,
	listed: string[] = [],
	shared?: Map<string, string>,
) {
	const names = (fields: FieldMetadata[]) =>
		fields
			.map((f) => {
				const ids = valueIds(f)?.join('|')
				return ids && shared?.get(f.key) !== ids ? `${f.key}(${ids})` : f.key
			})
			.join(' ')
	const hinted = [...readableFields(entity), ...relationFields(entity)].flatMap((f) => {
		const { hint } = hooks.describe(f)
		return hint ? [`${f.key} = ${hint}`] : []
	})
	// A related row's join fields are its parent's: naming them again says nothing.
	const relations = relationFields(entity).map((r) => {
		const info = getRelationFieldInfo(r)!
		const key = `${r.key}${info.type === 'toMany' ? '[]' : ''}`
		if (listed.includes(info.toRepo.metadata.key)) return key
		const joins = joinColumns(r).related
		return `${key}(${names(readableFields(info.toEntity).filter((f) => !joins.includes(f.key)))})`
	})
	const readable = new Set(readableFields(entity).map((f) => f.key))
	const bare = (aiOptions(entity).bareFields ?? []).filter((k) => readable.has(k))
	return [
		names(readableFields(entity)),
		bare.length && `without select: ${bare.join(' ')}`,
		relations.length && `relations: ${relations.join(' ')}`,
		hinted.length && `about: ${hinted.join('; ')}`,
	]
		.filter(Boolean)
		.join(' | ')
}

// The entity's own order may be asked for by name, its field read or not: the rows come that way
// unasked, so sorting by it says nothing new, and a model reaches for it ("newest first").
function defaultOrderKeys(entity: ClassType<unknown>) {
	const order = repo(entity).metadata.options.defaultOrderBy
	return order && typeof order === 'object' ? Object.keys(order) : []
}
// What an answer carries besides its rows: the captions of the value-list ids it returned.
interface Rendered {
	legend: Record<string, Record<string, string>>
}

// A row the field never filled says nothing: an absent key reads the same and costs nothing, querySyntax says so once. 0 and false stay, they are values.
function isBlank(value: unknown) {
	return (
		value === null ||
		value === undefined ||
		value === '' ||
		(isPlainObject(value) && Object.keys(value).length === 0)
	)
}

// A field that declares its displayValue answers as the app writes it ("5:42/km", "16.00 km"), in the
// caller's units and language; one it writes blank keeps its value. A where, an orderBy or a sum
// still takes the stored unit, and querySyntax says so.
function writtenOr(field: FieldMetadata, value: unknown, row: object) {
	// A value list writes its caption: a where takes its id, the legend says the rest.
	if (!field.options.displayValue || getValueList(field)) return value
	return hooks.written(() => field.displayValue(row)) || value
}

// Raw JSON, as an api caller reads it - a number stays a number, a value list is its id, a date ISO - so a value the model reads back is one it can filter by;
// a unit field written, as `writtenOr` says.
function jsonRow(
	json: Record<string, unknown>,
	fields: FieldMetadata[],
	row: object,
	out: Rendered,
	path: string,
) {
	const result: Record<string, unknown> = {}
	for (const f of fields) {
		if (!f.includedInApi(row)) continue
		const value = json[f.key]
		if (isBlank(value)) continue
		result[f.key] = writtenOr(f, value, row)
		const item = (getValueList(f) as ValueListItem[] | undefined)?.find((v) => v.id === value)
		const caption = item && hooks.caption(item)
		if (item && caption && !restates(caption, item.id))
			(out.legend[`${path}${f.key}`] ??= {})[String(item.id)] = caption
	}
	return result
}

function collectKeys(where: unknown, into: Set<string>) {
	if (Array.isArray(where)) return where.forEach((w) => collectKeys(w, into))
	if (!where || typeof where !== 'object') return
	for (const [key, value] of Object.entries(where)) {
		if (key === '$or' || key === '$and') collectKeys(value, into)
		else into.add(key)
	}
}

// remult reads an object holding no operator it knows as a value to equal, and skips an unknown one beside a known one: either way not the rows asked for.
function operatorError(where: unknown): string | undefined {
	if (Array.isArray(where)) return where.map(operatorError).find(Boolean)
	if (!isPlainObject(where)) return undefined
	for (const [key, value] of Object.entries(where)) {
		if (key === '$or' || key === '$and') {
			const nested = Array.isArray(value) ? operatorError(value) : `${key} takes a list of wheres.`
			if (nested) return nested
			continue
		}
		if (!isPlainObject(value)) continue
		const ops = Object.keys(value)
		const unknown = ops.filter((op) => !operators.includes(op))
		if (unknown.length || !ops.length)
			return `${key}: ${unknown.join(', ') || '{}'} is not an operator; use ${operators.join(' | ')}.`
		if ('$eq' in value && ops.length > 1) return `${key}: $eq stands alone, beside no other operator.`
		// Unwrapped, an object reached remult as operators never checked, a list as its $in.
		if ('$eq' in value && typeof value.$eq === 'object' && value.$eq !== null)
			return `${key}: $eq takes a value, never an object or a list (any of a list is $in).`
	}
	return undefined
}

// A value-list field takes one of its ids: remult reads any other value, and null, as no filter at all, so every row would match.
// A value its field cannot read is refused by name: unchecked, "ten" became NaN and matched every
// row, a bad date or a scalar $in threw from deep inside the filter.
function unreadable(field: FieldMetadata, value: unknown): string | undefined {
	if (field.valueType === Number && typeof value !== 'number' && Number.isNaN(Number(value)))
		return 'a number'
	if (field.valueType === Date && Number.isNaN(Date.parse(String(value))))
		return 'a date (YYYY-MM-DD or ISO)'
	return undefined
}

// A json column has no order and compares as text if at all: a where may ask only whether it is there.
function askedPresence(value: unknown) {
	const v = isPlainObject(value) && '$eq' in value ? value.$eq : value
	return v === null || (isPlainObject(v) && Object.keys(v).length === 1 && v.$ne === null)
}

function jsonOrderError(fields: FieldsMetadata<unknown>, orderBy: Record<string, unknown> = {}) {
	const key = Object.keys(orderBy).find(
		(k) => k !== '$count' && typeof orderBy[k] === 'string' && isJson(fields.find(k)),
	)
	return key && `orderBy ${key}: a json field has no order; sort by another field.`
}

// remult computes a serverExpression after the read: SQL has no column for a where, a sort or a group to reach.
function computedError(fields: FieldsMetadata<unknown>, names: Iterable<string>) {
	const key = [...names].find((k) =>
		fields.toArray().some((f) => f.key === k && f.isServerExpression),
	)
	return (
		key &&
		`${key}: computed after the read, so no where, orderBy, groupBy or aggregate reaches it; select it to read it.`
	)
}

// A field the api shows on some rows only: a where, sort, group or aggregate over every row would read the hidden ones.
function rowHiddenError(fields: FieldsMetadata<unknown>, names: Iterable<string>) {
	const key = [...names].find((k) => {
		const inApi = fields.toArray().find((f) => f.key === k)?.options.includeInApi
		return typeof inApi === 'function' && inApi.length > 0
	})
	return (
		key && `${key}: shown on some rows only, so no where, orderBy, groupBy or aggregate reaches it.`
	)
}

// The api lists such an entity only by id: anything else enumerates rows it keeps unlisted.
function requireIdError(entity: ClassType<unknown>, where: unknown) {
	const { metadata } = repo(entity)
	if (!metadata.options.apiRequireId) return undefined
	const pinned = isPlainObject(where) && metadata.idMetadata.fields.every((f) => f.key in where)
	return pinned ? undefined : `${metadata.key} is read by id only: put its id in the where.`
}

function namesMe(where: unknown): boolean {
	if (where === ME) return true
	if (Array.isArray(where)) return where.some(namesMe)
	return isPlainObject(where) && Object.values(where).some(namesMe)
}

// remult drops a condition on undefined: "$me" with no caller would widen the read instead of narrowing it.
function meError(where: unknown): string | undefined {
	if (!namesMe(where) || (hooks.me() ?? undefined) !== undefined) return undefined
	return `"${ME}" needs a signed-in caller.`
}

function valueError(fields: FieldsMetadata<unknown>, where: unknown): string | undefined {
	if (Array.isArray(where)) return where.map((w) => valueError(fields, w)).find(Boolean)
	if (!isPlainObject(where)) return undefined
	for (const [key, value] of Object.entries(where)) {
		if ((key === '$or' || key === '$and') && !(Array.isArray(value) && value.every(isPlainObject)))
			return `${key} takes a list of wheres: [{ .. }, { .. }].`
		const nested = key === '$or' || key === '$and' ? valueError(fields, value) : undefined
		if (nested) return nested
		if (key.startsWith('$')) continue
		const field = fields.find(key)
		if (isJson(field) && !askedPresence(value))
			return `${key}: a json field filters only by null or { $ne: null }; select it to read it.`
		const bare = Array.isArray(value) ? '$in' : '$eq'
		const ops = isPlainObject(value) ? Object.entries(value) : [[bare, value] as const]
		for (const [op, v] of ops) {
			if ((op === '$in' || op === '$nin') && !Array.isArray(v)) return `${key}: ${op} takes a list.`
			if (TEXT_OPERATORS.has(op)) continue
			const bad = [v].flat().filter((x) => x !== null && unreadable(field, x))
			if (bad.length) return `${key}: ${JSON.stringify(bad[0])} is not ${unreadable(field, bad[0])}.`
		}
		const ids = valueIds(field)
		if (!ids) continue
		const given = isPlainObject(value)
			? Object.entries(value).flatMap(([op, v]) => (TEXT_OPERATORS.has(op) ? [] : [v].flat()))
			: [value].flat()
		const known = new Set(ids.map(String))
		const bad = given.filter((v) => v !== null && !known.has(String(v)))
		if (bad.length)
			return `${key}: ${bad.map((v) => JSON.stringify(v)).join(', ')} is not one of ${ids.join(', ')}.`
	}
	return undefined
}

const DAY_MS = 86_400_000
const nextDay = (day: string) =>
	new Date(Date.parse(`${day}T00:00:00Z`) + DAY_MS).toISOString().slice(0, 10)
const earlier = (a: unknown, b: string) => (typeof a === 'string' && a < b ? a : b)
const later = (a: unknown, b: string) => (typeof a === 'string' && a > b ? a : b)

// A bare day is the whole day, as a person means it: { $lte: '2026-09-30' } keeps that evening's
// run, { $gt: '2026-09-30' } skips it. Compared as given, a datetime stops at that day's midnight.
function wholeDays(ops: Record<string, unknown>) {
	const { $lte, $gt, ...out } = ops
	if (typeof $lte === 'string' && BARE_DAY.test($lte)) out.$lt = earlier(out.$lt, nextDay($lte))
	else if ($lte !== undefined) out.$lte = $lte
	if (typeof $gt === 'string' && BARE_DAY.test($gt)) out.$gte = later(out.$gte, nextDay($gt))
	else if ($gt !== undefined) out.$gt = $gt
	return out
}

// The model writes values as JSON, like an api caller; each field's converter turns them into what the filter compares (a date string into a Date).
function fromJsonValues(fields: FieldsMetadata<unknown>, where: unknown): unknown {
	if (Array.isArray(where)) return where.map((w) => fromJsonValues(fields, w))
	if (!where || typeof where !== 'object') return where
	return Object.fromEntries(
		Object.entries(where).map(([key, value]) => {
			if (key === '$or' || key === '$and') return [key, fromJsonValues(fields, value)]
			const field = fields.find(key)
			const ids = valueIds(field)
			// "7" names the id 7: a converter matching ids strictly read it as null, and matched the unrated rows.
			const id = (v: unknown) => ids?.find((i) => String(i) === String(v)) ?? v
			const one = (v: unknown) =>
				v === null ? null : v === ME ? hooks.me() : field.valueConverter.fromJson(id(v))
			const typed = (v: unknown) => (Array.isArray(v) ? v.map(one) : one(v))
			if (isPlainObject(value) && '$eq' in value) return [key, typed(value.$eq)]
			if (isPlainObject(value))
				return [
					key,
					Object.fromEntries(
						Object.entries(wholeDays(value)).map(([op, v]) => [
							op,
							TEXT_OPERATORS.has(op) ? v : typed(v),
						]),
					),
				]
			return [key, typed(value)]
		}),
	)
}

// The chat queries on the server, where remult applies no apiPrefilter; the model sees what an api caller would.
async function apiPrefilterOf(entity: ClassType<unknown>) {
	const { apiPrefilter } = repo(entity).metadata.options
	return apiPrefilter ? await Filter.resolve(apiPrefilter) : undefined
}

// What the caller may read of an entity: its apiPrefilter and the app's scope, both or either.
async function readFilter(entity: ClassType<unknown>, query: ScopeQuery) {
	const apiPrefilter = await apiPrefilterOf(entity)
	const scope = await hooks.scope(repo(entity).metadata, query)
	const filters = [apiPrefilter, scope].filter((f) => f !== undefined)
	return { prefilter: filters.length ? { $and: filters } : undefined, scope }
}

interface RelatedPlan {
	relation: FieldMetadata
	fields: FieldMetadata[]
	refs: RelatedPlan[]
	load: Record<string, unknown>
}

// What a related row carries: its key fields, as every row does, then what its query names, or every field but the select-only ones.
// Its join fields stay: the parent's side of the join is not always on the parent row.
function relatedFields(target: ClassType<unknown>, select?: string[]) {
	const { defaultFields, selectOnly = [] } = aiOptions(target)
	return readableFields(target).filter(
		(f) =>
			defaultFields.includes(f.key) ||
			(select?.length ? select.includes(f.key) : !selectOnly.includes(f.key)),
	)
}

// The columns a relation joins on, the parent's and the related row's, both always loaded: a toOne writes the related row's back onto
// the parent (left unloaded, they blank its keys), a batched toMany matches its rows on them. A compound key kept in one field sits on
// the side that points: the parent for a toOne, the related rows for a toMany.
function joinColumns(relation: FieldMetadata) {
	const info = getRelationFieldInfo(relation)!
	const { fields = {}, compoundIdField } = info.getFields()
	const parent = Object.values(fields)
	const related = Object.keys(fields)
	if (compoundIdField) (info.type === 'toMany' ? related : parent).push(compoundIdField)
	return { parent, related }
}

// A related row carries its own toOne rows, one hop (a line item its product), never the way back to the parent.
function carriedRelations(target: ClassType<unknown>, parent: ClassType<unknown>) {
	return relationFields(target).filter((f) => {
		const hop = getRelationFieldInfo(f)!
		return hop.type === 'toOne' && hop.toEntity !== parent
	})
}

// One relation's rows as the query asks for them, checked against the related entity like a query of its own and read through the same gates.
async function planRelated(
	parent: ClassType<unknown>,
	relation: FieldMetadata,
	asked: true | RelatedQuery,
	carried = false,
): Promise<RelatedPlan | string> {
	const info = getRelationFieldInfo(relation)!
	const target = info.toEntity as ClassType<unknown>
	const { select, where, orderBy, limit } = asked === true ? {} : asked
	const fields = repo(target).metadata.fields
	const readable = readableFields(target)
	const valid = new Set(readable.map((f) => f.key))
	const used = new Set(select)
	collectKeys(where, used)
	Object.keys(orderBy ?? {}).forEach((k) => used.add(k))
	const unknown = [...used].filter((k) => !valid.has(k))
	if (unknown.length)
		return `include ${relation.key}: unknown ${repo(target).metadata.key} field(s): ${unknown.join(', ')}. Valid fields: ${[...valid].join(', ')}`
	const unsorted = Object.entries(orderBy ?? {}).find(([, d]) => !isDirection(d))
	if (unsorted) return `include ${relation.key}: orderBy ${unsorted[0]} is "asc" or "desc".`
	if ((orderBy || limit) && info.type !== 'toMany')
		return `include ${relation.key}: one row, so no orderBy or limit.`
	const filtered = new Set(Object.keys(orderBy ?? {}))
	collectKeys(where, filtered)
	const badValue =
		computedError(fields, filtered) ??
		rowHiddenError(fields, filtered) ??
		(info.type === 'toMany' ? requireIdError(target, where) : undefined) ??
		jsonOrderError(fields, orderBy) ??
		operatorError(where) ??
		valueError(fields, where) ??
		meError(where)
	if (badValue) return `include ${relation.key}: ${badValue}`
	// The scope too: an entity the app scopes must not leak through a relation pointing at it.
	const { prefilter } = await readFilter(target, { where })
	const typedWhere = fromJsonValues(fields, where)
	const refs: RelatedPlan[] = []
	for (const ref of carried ? [] : carriedRelations(target, parent))
		refs.push((await planRelated(target, ref, true, true)) as RelatedPlan)
	const shown = relatedFields(target, select)
	return {
		relation,
		fields: shown,
		refs,
		load: {
			select: dbSelect(
				target,
				[...shown.map((f) => f.key), ...joinColumns(relation).related],
				refs.map((r) => r.relation),
				orderBy,
			),
			where: prefilter ? { $and: [typedWhere ?? {}, prefilter] } : typedWhere,
			...(orderBy && { orderBy }),
			...(limit && { limit }),
			...(refs.length > 0 && {
				include: Object.fromEntries(refs.map((r) => [r.relation.key, r.load])),
			}),
		},
	}
}

// The columns a read loads: what goes on the wire, the keys, the columns each relation joins
// through, what it orders by, since Postgres orders a SQL field by its select alias, and what a displayValue reads.
// Without it remult loads every column and computes every sqlExpression of the entity.
function dbSelect(
	entity: ClassType<unknown>,
	shown: string[],
	joins: FieldMetadata[],
	orderBy: object = {},
) {
	// A findOptions function reads any column of the row: one left unloaded drops its filter, a toOne then lands on the first row.
	if (joins.some((r) => typeof getRelationFieldInfo(r)!.options.findOptions === 'function'))
		return undefined
	const ids = repo(entity).metadata.idMetadata.fields.map((f) => f.key)
	const through = joins.flatMap((r) => joinColumns(r).parent)
	// No orderBy asked = remult sorts by defaultOrderBy, a sqlExpression there needs its alias too.
	const ordered = Object.keys(orderBy).length ? Object.keys(orderBy) : defaultOrderKeys(entity)
	const { loads = [] } = aiOptions(entity)
	return Object.fromEntries(
		[...ids, ...shown, ...through, ...ordered, ...loads].map((k) => [k, true]),
	)
}

// A related row, as its plan reads it; a toOne the where or the gates left out is a blank.
function jsonRelated(plan: RelatedPlan, value: unknown, out: Rendered, path: string): unknown {
	const target = getRelationFieldInfo(plan.relation)!.toEntity as ClassType<unknown>
	const one = (row: object) =>
		withRelated(
			jsonRow(repo(target).toJson(row), plan.fields, row, out, path),
			row,
			plan.refs,
			out,
			path,
		)
	if (Array.isArray(value)) return value.map(one)
	return value ? one(value) : null
}

// Each planned relation's rows under its key; one that came back blank leaves the row like any blank value.
function withRelated(
	result: Record<string, unknown>,
	row: object,
	plans: RelatedPlan[],
	out: Rendered,
	path: string,
) {
	for (const plan of plans) {
		const key = plan.relation.key
		const related = jsonRelated(plan, (row as Record<string, unknown>)[key], out, `${path}${key}.`)
		if (!isBlank(related)) result[key] = related
	}
	return result
}

export interface EntityRows {
	count: number
	truncated: boolean
	total?: number
	countInScope?: number
	legend?: Rendered['legend']
	rows?: Record<string, unknown>[]
	groups?: Record<string, unknown>[]
}

export type EntityAnswer = EntityRows | { error: string }

// A date's first and last read like the field itself: a value the model can filter by.
function extremesJson(field: FieldMetadata, value: Record<string, unknown>) {
	if (field.valueType !== Date) return value
	return Object.fromEntries(
		Object.entries(value).map(([op, v]) => [
			op,
			v instanceof Date ? field.valueConverter.toJson(v) : v,
		]),
	)
}

// Data only, every call: a rule repeated on each answer is paid on each answer, so querySyntax says how to read one.
function envelope(
	out: Rendered,
	rows: Record<string, unknown>[],
	limit: number,
	name: 'rows' | 'groups',
	matched?: { total: number; inScope: number },
): EntityRows {
	const truncated = matched ? matched.total > rows.length : rows.length === limit
	return {
		count: rows.length,
		truncated,
		...(matched && truncated && { total: matched.total }),
		...(matched && matched.inScope > matched.total && { countInScope: matched.inScope }),
		...(Object.keys(out.legend).length > 0 && { legend: out.legend }),
		[name]: rows,
	}
}

// A near miss (startedAt for startedAtLocal) is named beside the refusal: the fix, not only the list.
function withNearest(key: string, valid: Set<string>) {
	const lower = key.toLowerCase()
	const near = [...valid].find((v) => {
		const l = v.toLowerCase()
		return l.startsWith(lower) || lower.startsWith(l)
	})
	return near ? `${key} (did you mean ${near}?)` : key
}

// Past a dozen values a list is a selection (rkeys), not a few values a group's rows read alike by.
const FEW_PINS = 12
// A value, a bare list, { $eq } or { $in }: what a where holds a field to; a range holds it to none.
function pinnedValues(value: unknown): unknown[] | undefined {
	if (!isPlainObject(value)) return [value].flat()
	const [op, ...more] = Object.keys(value)
	if (more.length) return undefined
	return op === '$eq' ? [value.$eq] : op === '$in' ? [value.$in].flat() : undefined
}

// What the where holds to one value ({ sport: "run" }) or a few ({ sport: { $in: ["run", "ride"] } }): a
// group's rows each hold one of them, so a row per combination says every way its aggregates could read.
function pinnedRows(fields: FieldsMetadata<unknown>, where: Record<string, unknown> = {}) {
	let rows: Record<string, unknown>[] = [{}]
	for (const [key, value] of Object.entries(where)) {
		const values = key.startsWith('$') ? undefined : pinnedValues(value)
		if (!values?.length || values.length > FEW_PINS) continue
		const typed = values.map(
			(v) => (fromJsonValues(fields, { [key]: v }) as Record<string, unknown>)[key],
		)
		rows = rows.flatMap((row) => typed.map((v) => ({ ...row, [key]: v })))
	}
	return rows
}

// A group's { sum, avg, min, max } of one field, each written like a row's value when writesAggregate says it
// reads so on every row the pins allow, and they all write it alike: run and hike write one pace, run and ride two.
function aggregatesJson(
	field: FieldMetadata,
	values: Record<string, unknown>,
	rows: Record<string, unknown>[],
) {
	const written = (op: string, v: unknown) => {
		if (isBlank(v)) return v
		const ways = new Set(
			rows.map((row) =>
				hooks.writesAggregate(field, op as Aggregation, row)
					? writtenOr(field, v, { ...row, [field.key]: v })
					: v,
			),
		)
		return ways.size === 1 ? [...ways][0] : v
	}
	return Object.fromEntries(Object.entries(values).map(([op, v]) => [op, written(op, v)]))
}

// The same answer as data, for a host that wraps or logs it: the error apart, no JSON text to parse back.
export async function answerEntity(
	entityClass: ClassType<object>,
	query: EntityQuery,
): Promise<EntityAnswer> {
	const answer = await runQuery(entityClass, query)
	return typeof answer === 'string' ? { error: answer } : answer
}

// What the entity declares it takes, checked: one that declares none refuses them, or they would read as obeyed.
function readArgs(entity: ClassType<object>, args: EntityQuery['args']) {
	if (args === undefined) return { value: undefined }
	const schema = aiOptions(entity).args
	if (!schema) return `${repo(entity).metadata.key} takes no args.`
	const parsed = v.safeParse(schema, args)
	if (parsed.success) return { value: parsed.output as unknown }
	const [issue] = parsed.issues
	return `args ${issue.path?.map((p) => p.key).join('.') ?? ''}: ${issue.message}`
}

async function runQuery(entityClass: ClassType<object>, query: EntityQuery) {
	if (!repo(entityClass).metadata.apiReadAllowed)
		return `${repo(entityClass).metadata.key} is not readable.`
	const invalid = shapeError(query)
	if (invalid) return invalid
	const args = readArgs(entityClass, query.args)
	if (typeof args === 'string') return args
	const { where, select, groupBy, sum, avg, min, max, orderBy } = query
	const entity = repo(entityClass).metadata.key
	const fields = repo(entityClass).metadata.fields
	const { defaultFields, bareFields = [], sections = {} } = aiOptions(entityClass)
	const valid = new Set(readableFields(entityClass).map((f) => f.key))
	const relations = new Map(relationFields(entityClass).map((f) => [f.key, f]))

	const { fields: selectedFields, related: selectedRelations } = selection(
		entityClass,
		(select ?? []).flatMap((item) => sections[item]?.fields ?? [item]),
	)
	const used = new Set<string>(selectedFields)
	collectKeys(where, used)
	groupBy?.forEach((k) => used.add(k))
	const aggregates = { sum, avg, min, max }
	const aggregated = Object.values(aggregates).flatMap((names) => names ?? [])
	aggregated.forEach((k) => used.add(k))
	const grouping = Boolean(groupBy?.length || aggregated.length)
	// A year of weeks is 53 groups: a row-sized default would cut the newest, the groups sorting ascending.
	const limit = query.limit ?? (grouping ? maxLimit : defaultLimit)
	const defaultOrder = defaultOrderKeys(entityClass)
	for (const [key, direction] of Object.entries(orderBy ?? {})) {
		if (key === '$count' && grouping) continue
		if (typeof direction === 'string') {
			if (grouping && !groupBy?.includes(key))
				return `orderBy ${key}: with groupBy, sort by a group field, $count, or an aggregate as { ${key}: { sum: "desc" } }.`
			if (!defaultOrder.includes(key)) used.add(key)
			continue
		}
		const missing = Object.keys(direction).filter(
			(op) => !aggregates[op as keyof typeof aggregates]?.includes(key),
		)
		if (!grouping || missing.length)
			return `orderBy ${key}: ask for the aggregate first (${missing.map((op) => `${op}: ["${key}"]`).join(', ') || 'with groupBy'}).`
	}
	const unknown = [...used].filter((k) => !valid.has(k))
	const throughRelation = unknown.filter((k) => relations.has(k.split('.')[0]!))
	if (throughRelation.length)
		return `${throughRelation.join(', ')}: where and groupBy don't reach a related row's fields; ${queryRelatedHint(relations.get(throughRelation[0]!.split('.')[0]!)!)}.`
	if (unknown.length)
		return `Unknown ${entity} field(s): ${unknown.map((k) => withNearest(k, valid)).join(', ')}. Valid fields: ${[...valid].join(', ')}${
			Object.keys(sections).length ? `; sections: ${Object.keys(sections).join(', ')}` : ''
		}${relations.size ? `; relations: ${[...relations.keys()].join(', ')}` : ''}`

	const filtered = new Set([...(groupBy ?? []), ...aggregated, ...Object.keys(orderBy ?? {})])
	collectKeys(where, filtered)
	const computed =
		computedError(fields, filtered) ??
		rowHiddenError(fields, filtered) ??
		requireIdError(entityClass, where)
	if (computed) return computed

	const jsonGroups = (groupBy ?? []).filter((k) => isJson(fields.find(k)))
	if (jsonGroups.length)
		return `groupBy ${jsonGroups.join(', ')}: a json field has no groups; group by another field.`

	const badValue =
		jsonOrderError(fields, orderBy) ??
		operatorError(where) ??
		valueError(fields, where) ??
		meError(where)
	if (badValue) return badValue

	// select still names relations and relation.field paths, which is how a section brings its related rows; include says it per relation, and wins.
	const asked = new Map<string, true | RelatedQuery>(
		Array.from(selectedRelations, ([r, keys]) => [r, keys === true ? true : { select: keys }]),
	)
	for (const [name, value] of Object.entries(query.include ?? {})) asked.set(name, value)
	const notRelations = [...asked.keys()].filter((r) => !relations.has(r))
	if (notRelations.length)
		return `include ${notRelations.join(', ')}: not a relation of ${entity}${relations.size ? `; relations: ${[...relations.keys()].join(', ')}` : ''}.`
	if (grouping && asked.size)
		return 'include returns related rows and groupBy returns groups: ask for one of them.'
	if (grouping && query.args)
		return 'args reach the rows a read computes, never its groups: ask for one of them.'
	const plans: RelatedPlan[] = []
	// A date or a text has a first and a last, never a total.
	const unaggregated = Object.entries(aggregates).flatMap(([op, names = []]) =>
		names.filter((k) =>
			op === 'min' || op === 'max' ? !isOrdered(fields.find(k)) : fields.find(k).valueType !== Number,
		),
	)
	if (unaggregated.length)
		return `sum and avg take numeric fields, min and max numeric, date or text fields; not ${unaggregated.join(', ')}.`
	for (const [name, value] of asked) {
		const plan = await planRelated(entityClass, relations.get(name)!, value)
		if (typeof plan === 'string') return plan
		plans.push(plan)
	}

	const rows = repo(entityClass)
	const { prefilter, scope } = await readFilter(entityClass, { where })
	const within = (asked: unknown) => {
		const typed = fromJsonValues(fields, asked)
		return (prefilter ? { $and: [typed ?? {}, prefilter] } : typed) as EntityFilter<any> | undefined
	}
	const filter = within(where)
	if (grouping) {
		const groups = await rows.groupBy({
			group: groupBy as any,
			...(aggregates as any),
			where: filter,
			orderBy: orderBy as any,
			limit,
		})
		const out: Rendered = { legend: {} }
		const groupFields = (groupBy ?? []).map((k) => fields.find(k))
		const pins = pinnedRows(fields, where)
		return envelope(
			out,
			groups.map((g: any) => {
				// A group key the where also pins is the group's own value.
				const rows = pins.map((pin) => ({ ...pin, ...g }))
				// toJson of a group, a plain object, rewrites its aggregates: only the group keys go through their converters.
				const result = jsonRow(
					Object.fromEntries(groupFields.map((f) => [f.key, f.valueConverter.toJson(g[f.key])])),
					groupFields,
					rows[0]!,
					out,
					'',
				)
				result.$count = g.$count
				for (const k of new Set(aggregated))
					result[k] = aggregatesJson(fields.find(k), extremesJson(fields.find(k), g[k]), rows)
				return result
			}),
			limit,
			'groups',
		)
	}
	const whereKeys = new Set<string>()
	collectKeys(where, whereKeys)
	const keys = select?.length
		? [...new Set([...defaultFields, ...selectedFields])]
		: [...new Set([...defaultFields, ...bareFields.filter((k) => valid.has(k)), ...whereKeys])]
	// remult hands find({ args }) to a sqlExpression alone: the context is what reaches a serverExpression and
	// a relation's findOptions. Each tools/call has its own context, and one read at a time holds it.
	remult.context.queryArgs = args.value
	const found = await rows
		.find({
			select: dbSelect(
				entityClass,
				keys,
				plans.map((p) => p.relation),
				orderBy,
			) as any,
			where: filter,
			orderBy: orderBy as any,
			limit,
			include: Object.fromEntries(plans.map((p) => [p.relation.key, p.load])) as any,
		})
		.finally(() => {
			remult.context.queryArgs = undefined
		})
	const out: Rendered = { legend: {} }
	const keyFields = keys.map((k) => fields.find(k))
	const result = found.map((row) =>
		withRelated(jsonRow(rows.toJson(row), keyFields, row, out, ''), row, plans, out, ''),
	)
	// A count of the rows returned reads as the whole story: a month's window hid four years. So a capped
	// answer says how many matched, and a narrowing where how many rows its subject holds without it.
	const total = found.length < limit ? found.length : await rows.count(filter)
	const subject = narrowedSubject(entityClass, where, scope)
	const inScope = subject ? await rows.count(within(subject)) : total
	return envelope(out, result, limit, 'rows', { total, inScope })
}

// What a where names of the scope's keys (whose rows they are), when the rest of it narrows them; none for a
// where that names the row's key: a lookup hides nothing.
function narrowedSubject(
	entity: ClassType<unknown>,
	where: Record<string, unknown> = {},
	scope: unknown,
) {
	const scoped = new Set<string>()
	collectKeys(scope, scoped)
	const subject = Object.fromEntries(Object.entries(where).filter(([k]) => scoped.has(k)))
	const lookup = repo(entity).metadata.idMetadata.fields.every(
		(f) => scoped.has(f.key) || f.key in where,
	)
	return !lookup && Object.keys(where).length > Object.keys(subject).length ? subject : undefined
}

// A tool as an MCP server lists and calls it; answer returns the rows, or the error it names, as data.
export interface EntityQueryTool {
	name: string
	description: string
	inputSchema: JsonSchema
	answer: (args: unknown) => Promise<EntityAnswer>
}

function titled(entity: ClassType<unknown>) {
	const { metadata } = repo(entity)
	const { description } = hooks.describe(metadata)
	return description ? `${metadata.key}: ${description}` : metadata.key
}

// One tool over the entities the caller may query (apiReadAllowed is the caller's, so build it per
// caller): the entity named in the call; each value list once, then each entity's index, in its description.
export function queryDataTool(entities: ClassType<object>[]): EntityQueryTool {
	const queried = entities.filter(queryable).map((e) => [e, repo(e).metadata.key] as const)
	const keys = queried.map(([, key]) => key)
	const shared = sharedValues(queried.map(([entity]) => entity))
	return {
		name: 'query_data',
		description: [
			sharedValuesLine(shared),
			...queried.map(([entity]) => `${titled(entity)}\n  ${fieldIndex(entity, keys, shared)}`),
		].join('\n'),
		inputSchema: {
			type: 'object',
			properties: { entity: { enum: keys }, ...queryJsonSchema.properties },
			required: ['entity'],
			additionalProperties: false,
		},
		answer: async (args) => {
			const { entity, ...query } = isPlainObject(args) ? args : {}
			const found = queried.find(([, key]) => key === entity)
			return found
				? answerEntity(found[0], query)
				: { error: `entity must be one of ${keys.join(', ')}.` }
		},
	}
}
