import * as v from 'valibot'
import { describe, expect, it } from 'vitest'

import { withCompactIssues } from './compactIssues'

const schema = v.strictObject({
	askedAbout: v.array(v.pipe(v.string(), v.maxLength(200))),
	freeform: v.optional(v.pipe(v.string(), v.maxLength(1000))),
})

const validate = (value: unknown) => withCompactIssues(schema)['~standard'].validate(value) as any

describe('withCompactIssues', () => {
	it('passes valid input through', () => {
		const r = validate({ askedAbout: ['zones'], freeform: 'ok' })
		expect(r.issues).toBeUndefined()
		expect(r.value).toEqual({ askedAbout: ['zones'], freeform: 'ok' })
	})

	it('names the field and the two numbers, without re-emitting the payload', () => {
		const r = validate({ askedAbout: ['x'.repeat(300)], freeform: 'y'.repeat(1001) })
		expect(r.issues).toHaveLength(2)
		expect(r.issues[0]).toEqual({
			message: 'Invalid length: Expected <=200 but received 300',
			path: ['askedAbout', 0],
		})
		expect(r.issues[1].path).toEqual(['freeform'])
		const serialized = JSON.stringify(r.issues)
		expect(serialized).not.toContain('xxx')
		expect(serialized.length).toBeLessThan(300)
	})

	it('keeps the json schema intact, limits included', async () => {
		const { ValibotJsonSchemaAdapter } = await import('@tmcp/adapter-valibot')
		const json: any = await new ValibotJsonSchemaAdapter().toJsonSchema(withCompactIssues(schema))
		expect(json.properties.askedAbout.items.maxLength).toBe(200)
		expect(json.properties.freeform.maxLength).toBe(1000)
	})
})
