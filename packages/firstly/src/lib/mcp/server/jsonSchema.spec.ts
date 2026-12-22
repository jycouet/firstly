import { ValibotJsonSchemaAdapter } from '@tmcp/adapter-valibot'
import * as v from 'valibot'
import { describe, expect, it } from 'vitest'

import { withCompactIssues } from './compactIssues'
import { compactJsonSchema, ToolJsonSchemaAdapter, writtenJsonSchema } from './jsonSchema'

type Node = Record<string, unknown>
const isNode = (x: unknown): x is Node => x !== null && typeof x === 'object' && !Array.isArray(x)
const DEF = '#/$defs/'
const NUMBERED = /^\d+$/

const raw = (schema: Parameters<ValibotJsonSchemaAdapter['toJsonSchema']>[0]) =>
	new ValibotJsonSchemaAdapter().toJsonSchema(schema) as Promise<Node>

// A recursive `where` branches twice per level ($and, $or): deep enough for both sides, not more.
const EXPAND_DEPTH = 24

/**
 * Every `$ref` inlined, a recursive one unrolled down to the same depth on both sides: the
 * converter inlines a recursive schema once before its def, the compactor goes straight to it.
 */
function expand(node: unknown, root: Node, depth = 0): unknown {
	if (depth > EXPAND_DEPTH) return 'cut'
	if (Array.isArray(node)) return node.map((x) => expand(x, root, depth + 1))
	if (!isNode(node)) return node
	if (typeof node.$ref === 'string')
		return expand((root.$defs as Node)[node.$ref.slice(DEF.length)], root, depth)
	return Object.fromEntries(
		Object.entries(node)
			.filter(([k]) => k !== '$defs' && k !== '$schema')
			.map(([k, x]) => [k, expand(x, root, depth + 1)]),
	)
}

/** The converter's output without the keywords the compactor drops by design. */
function withoutNoise(node: unknown): unknown {
	if (Array.isArray(node)) return node.map(withoutNoise)
	if (!isNode(node)) return node
	return Object.fromEntries(
		Object.entries(node)
			.filter(([k, x]) => !(k === 'required' && Array.isArray(x) && x.length === 0))
			.filter(([k, x]) => !(k === 'propertyNames' && JSON.stringify(x) === '{"type":"string"}'))
			.map(([k, x]) => [k, withoutNoise(x)]),
	)
}

function refsOf(node: unknown, out: string[] = []): string[] {
	if (Array.isArray(node)) node.forEach((x) => refsOf(x, out))
	else if (isNode(node))
		for (const [k, x] of Object.entries(node))
			if (k === '$ref' && typeof x === 'string') out.push(x)
			else refsOf(x, out)
	return out
}

// A workout tree: an interval, or a block that points back to the tree.
type Step = { kind: 'interval'; seconds: number } | { kind: 'block'; repeat: number; items: Step[] }
const step: v.GenericSchema<Step> = v.variant('kind', [
	v.strictObject({ kind: v.literal('interval'), seconds: v.number() }),
	v.strictObject({
		kind: v.literal('block'),
		repeat: v.number(),
		items: v.array(v.lazy(() => step)),
	}),
])
const metric = v.picklist(['distanceM', 'durationS', 'avgHr', 'maxHr', 'avgSpeedMps', 'rpe'])
const planSchema = v.strictObject({
	title: v.string(),
	tags: v.optional(v.record(v.string(), v.string())),
	items: v.array(step),
	select: v.optional(v.array(metric)),
	sum: v.optional(v.array(metric)),
	max: v.optional(v.array(metric)),
})

describe('compactJsonSchema', () => {
	// The converter numbers recursive defs from a process-wide counter: the raw bytes drift.
	it('gives a tool the same bytes on every conversion', async () => {
		const first = await new ToolJsonSchemaAdapter().toJsonSchema(planSchema)
		const again = await new ToolJsonSchemaAdapter().toJsonSchema(planSchema)

		expect(JSON.stringify(again)).toBe(JSON.stringify(first))
		expect(Object.keys((first as Node).$defs as Node)).toContain('items')
		expect(Object.keys((first as Node).$defs as Node).filter((k) => NUMBERED.test(k))).toEqual([])
	})

	it('sends the tree once: an interval or a block that points back to the tree', async () => {
		const text = JSON.stringify(await new ToolJsonSchemaAdapter().toJsonSchema(planSchema))

		expect(text.split('"const":"interval"')).toHaveLength(2)
		expect(text.split('"const":"block"')).toHaveLength(2)
		expect(text).toContain('"items":{"$ref":"#/$defs/items"}')
	})

	it('drops what no reader acts on: $schema, an empty required, string record keys', async () => {
		const text = JSON.stringify(await new ToolJsonSchemaAdapter().toJsonSchema(planSchema))

		expect(text).not.toContain('$schema')
		expect(text).not.toContain('"required":[]')
		expect(text).not.toContain('"propertyNames"')
	})

	it('keeps what the converter said: each ref resolves, each def is used', async () => {
		const before = await raw(planSchema)
		const after = compactJsonSchema(before as never) as Node
		const defs = Object.keys((after.$defs as Node | undefined) ?? {})
		const refs = refsOf(after)

		expect(after.$schema).toBeUndefined()
		for (const r of refs) expect(defs, r).toContain(r.slice(DEF.length))
		for (const d of defs) expect(refs, d).toContain(`${DEF}${d}`)
		const plain = withoutNoise(before) as Node
		expect(expand(after, after)).toEqual(expand(plain, plain))
		expect(JSON.stringify(after).length).toBeLessThan(JSON.stringify(before).length)
	})

	it('converts a schema once per adapter', async () => {
		const adapter = new ToolJsonSchemaAdapter()

		expect(await adapter.toJsonSchema(planSchema)).toBe(await adapter.toJsonSchema(planSchema))
	})
})

describe('writtenJsonSchema', () => {
	const fields = ['distanceM', 'durationS', 'avgHr', 'maxHr', 'avgSpeedMps', 'totalAscentM', 'rpe']
	const repeated = { type: 'array', items: { enum: [...fields, 'feeling', 'workoutType'] } }
	const json = { type: 'object', properties: { select: repeated, groupBy: repeated, sum: repeated } }

	it('serves a written schema compacted, the same bytes on every list', async () => {
		const schema = withCompactIssues(writtenJsonSchema(json))
		const listed = await new ToolJsonSchemaAdapter().toJsonSchema(schema)
		const again = await new ToolJsonSchemaAdapter().toJsonSchema(schema)

		expect(JSON.stringify(again)).toBe(JSON.stringify(listed))
		expect(expand(listed, listed as Node)).toEqual(expand(json, json))
		expect(JSON.stringify(listed).length).toBeLessThan(JSON.stringify(json).length)
	})

	it('lets the arguments through for the tool to check', async () => {
		const schema = withCompactIssues(writtenJsonSchema(json))
		const args = { select: ['nope'], where: { $or: 'not a list' } }

		expect(await schema['~standard'].validate(args)).toEqual({ value: args })
	})
})
