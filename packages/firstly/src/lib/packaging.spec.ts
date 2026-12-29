import { readdirSync } from 'node:fs'
import { describe, expect, it } from 'vitest'

describe('packaging', () => {
	it('gives no module the name of a component: the two would publish one d.ts', () => {
		const files = readdirSync(new URL('.', import.meta.url), { recursive: true }) as string[]
		const components = new Set(files.filter((f) => f.endsWith('.svelte')))
		const clash = files.filter((f) => f.endsWith('.svelte.ts') && components.has(f.slice(0, -3)))
		expect(clash).toEqual([])
	})
})
