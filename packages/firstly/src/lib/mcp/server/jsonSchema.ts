import { ValibotJsonSchemaAdapter } from '@tmcp/adapter-valibot'
import * as v from 'valibot'

type ToolJsonSchema = Awaited<ReturnType<ValibotJsonSchemaAdapter['toJsonSchema']>>
type Node = Record<string, unknown>

const NUMBERED_DEF = /^\d+$/
const DEF_PREFIX = '#/$defs/'
// Below this a `$ref` saves too little to be worth the indirection a model has to follow.
const MIN_HOIST_CHARS = 120

// Keywords whose values are subschemas: only these are rewritten, never a property NAME.
const MAP_KEYWORDS = ['properties', 'patternProperties', '$defs', 'definitions', 'dependentSchemas']
const ONE_KEYWORDS = [
	'additionalProperties',
	'items',
	'propertyNames',
	'not',
	'contains',
	'if',
	'then',
	'else',
	'unevaluatedProperties',
	'additionalItems',
]
const LIST_KEYWORDS = ['oneOf', 'anyOf', 'allOf', 'prefixItems']

const isNode = (x: unknown): x is Node => x !== null && typeof x === 'object' && !Array.isArray(x)

/** Visits every subschema, parent first, with its path from the root. */
function eachSchema(node: unknown, path: string[], fn: (n: Node, path: string[]) => void) {
	if (!isNode(node)) return
	fn(node, path)
	for (const k of MAP_KEYWORDS) {
		const map = node[k]
		if (isNode(map))
			for (const [name, sub] of Object.entries(map)) eachSchema(sub, [...path, k, name], fn)
	}
	for (const k of ONE_KEYWORDS) eachSchema(node[k], [...path, k], fn)
	for (const k of LIST_KEYWORDS) {
		const list = node[k]
		if (Array.isArray(list)) list.forEach((sub, i) => eachSchema(sub, [...path, k, String(i)], fn))
	}
}

/** Swaps each direct subschema for what `fn` returns, or keeps it on undefined. */
function mapChildren(node: Node, fn: (child: unknown, keyword: string, name?: string) => unknown) {
	for (const k of MAP_KEYWORDS) {
		const map = node[k]
		if (isNode(map))
			for (const name of Object.keys(map)) map[name] = fn(map[name], k, name) ?? map[name]
	}
	for (const k of ONE_KEYWORDS) if (isNode(node[k])) node[k] = fn(node[k], k) ?? node[k]
	for (const k of LIST_KEYWORDS) {
		const list = node[k]
		if (Array.isArray(list)) node[k] = list.map((sub) => fn(sub, k) ?? sub)
	}
}

const defId = (n: Node) =>
	typeof n.$ref === 'string' && n.$ref.startsWith(DEF_PREFIX)
		? n.$ref.slice(DEF_PREFIX.length)
		: undefined

/** The property a subschema sits under, however deep inside it. */
function propName(path: string[]) {
	// A combinator names no def: a recursive `where` would ship as `$defs/$and`, read as one.
	for (let i = path.length - 1; i > 0; i--)
		if (path[i - 1] === 'properties' && !path[i].startsWith('$')) return path[i]
	return undefined
}

const refTo = (name: string) => ({ $ref: `${DEF_PREFIX}${name}` })

// Keywords that say nothing a reader acts on: an empty `required`, string keys on a record.
function stripNoise(root: Node) {
	delete root.$schema
	eachSchema(root, [], (n) => {
		if (Array.isArray(n.required) && n.required.length === 0) delete n.required
		const keys = n.propertyNames
		if (isNode(keys) && Object.keys(keys).length === 1 && keys.type === 'string')
			delete n.propertyNames
	})
}

function nameNumberedDefs(root: Node) {
	const defs = root.$defs
	if (!isNode(defs)) return
	const taken = new Set(Object.keys(defs).filter((k) => !NUMBERED_DEF.test(k)))
	const rename = new Map<string, string>()
	const visit = (n: Node, path: string[]) => {
		const id = defId(n)
		if (!id || !NUMBERED_DEF.test(id) || rename.has(id)) return
		const base = propName(path) ?? 'def'
		let name = base
		for (let i = 2; taken.has(name); i++) name = `${base}${i}`
		taken.add(name)
		rename.set(id, name)
	}
	// The top-level property using a def names it before any def using another one does.
	eachSchema(root, [], (n, path) => {
		if (path[0] !== '$defs') visit(n, path)
	})
	eachSchema(root, [], (n, path) => {
		if (path[0] === '$defs') visit(n, path)
	})
	if (!rename.size) return
	const rewrite = (n: unknown) => {
		if (!isNode(n)) return
		const id = defId(n)
		if (id && rename.has(id)) n.$ref = `${DEF_PREFIX}${rename.get(id)}`
		mapChildren(n, (c) => void rewrite(c))
	}
	rewrite(root)
	root.$defs = Object.fromEntries(Object.entries(defs).map(([k, d]) => [rename.get(k) ?? k, d]))
}

function hoistRepeats(root: Node) {
	for (;;) {
		const defs = isNode(root.$defs) ? root.$defs : {}
		const defOf = new Map(Object.entries(defs).map(([k, d]) => [JSON.stringify(d), k]))
		const seen = new Map<string, { count: number; name: string; def: boolean }>()
		eachSchema(root, [], (n, path) => {
			if (path.length === 0 || n.$ref) return
			const key = JSON.stringify(n)
			if (key.length < MIN_HOIST_CHARS) return
			const e = seen.get(key)
			if (e) e.count++
			else {
				const def = defOf.get(key)
				const kind = isNode(n.properties) && isNode(n.properties.kind) && n.properties.kind.const
				const name = def ?? (typeof kind === 'string' ? kind : (propName(path) ?? 'def'))
				seen.set(key, { count: 1, name, def: def !== undefined })
			}
		})
		let best: { key: string; name: string; def: boolean; saving: number } | undefined
		for (const [key, e] of seen) {
			if (e.count < 2) continue
			const ref = JSON.stringify(refTo(e.name)).length
			const saving = (e.count - 1) * key.length - e.count * ref - (e.def ? 0 : e.name.length + 4)
			if (saving > 0 && (!best || saving > best.saving)) best = { key, ...e, saving }
		}
		if (!best) return
		const { key } = best
		let name = best.name
		if (!best.def) {
			for (let i = 2; name in defs; i++) name = `${best.name}${i}`
			defs[name] = JSON.parse(key)
		}
		const replace = (n: Node) =>
			mapChildren(n, (c, k, defName) => {
				if (!isNode(c)) return undefined
				if (k === '$defs' && defName === name) return void replace(c)
				if (JSON.stringify(c) === key) return refTo(name)
				replace(c)
				return undefined
			})
		replace(root)
		// `$defs` last, where the converter puts it.
		delete root.$defs
		root.$defs = defs
	}
}

/**
 * A tool's JSON Schema, smaller and the same bytes on every conversion.
 *
 * The converter numbers each recursive def from a counter that lives as long as the process
 * (`$defs/0` on the first conversion, `$defs/7` on the next), so the same tool came out in
 * different bytes from one turn or one `tools/list` to the next, and no provider can cache a
 * prompt whose tools keep changing. Renaming the defs after the property that first uses
 * them makes the output a function of the schema alone. On top of that, an identical
 * subschema repeated across a tool (the field enum of `select`, `min`, `max`...; the
 * interval shape at each level of a workout tree) is sent once in `$defs` and referenced:
 * about half of every tool's bytes, which a model pays on every step of every turn.
 *
 * Only schema positions are rewritten, never a property name, and validation never reads
 * this JSON (valibot does), so nothing the tools accept moves. The same goes for the words: no
 * clock and no caller in a description or a schema, or the cached prefix breaks again.
 */
export function compactJsonSchema(schema: ToolJsonSchema): ToolJsonSchema {
	const root = JSON.parse(JSON.stringify(schema)) as Node
	stripNoise(root)
	nameNumberedDefs(root)
	hoistRepeats(root)
	return root as ToolJsonSchema
}

// A symbol survives the spread withCompactIssues wraps every schema in.
const WRITTEN = Symbol('a JSON Schema written by hand')

/**
 * A tool whose JSON Schema comes written (the entity query engine's): tools/list serves it, compacted
 * like any other, and tools/call lets any object through, since the tool checks its own arguments and
 * names the fix.
 */
export function writtenJsonSchema(json: object): v.GenericSchema {
	return Object.assign(v.looseObject({}), { [WRITTEN]: json })
}

/** The tools' adapter: compacted, and converted once per schema (see compactJsonSchema). */
export class ToolJsonSchemaAdapter extends ValibotJsonSchemaAdapter {
	readonly #converted = new WeakMap<v.GenericSchema, Promise<ToolJsonSchema>>()

	override toJsonSchema(schema: v.GenericSchema): Promise<ToolJsonSchema> {
		let json = this.#converted.get(schema)
		if (!json) {
			const written = (schema as { [WRITTEN]?: ToolJsonSchema })[WRITTEN]
			json = written
				? Promise.resolve(compactJsonSchema(written))
				: super.toJsonSchema(schema).then(compactJsonSchema)
			this.#converted.set(schema, json)
		}
		return json
	}
}
