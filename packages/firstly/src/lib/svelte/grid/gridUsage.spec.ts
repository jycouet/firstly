import { describe, expect, it } from 'vitest'

import { onceEach, type GridUse } from './gridUsage.js'

const told = () => {
	const uses: GridUse[] = []
	return { uses, use: onceEach((u) => uses.push(u)) }
}

describe('onceEach', () => {
	it('should tell a filter once, however many values are picked', () => {
		const { uses, use } = told()
		use({ by: 'filter', filter: 'status', kind: 'enum' })
		use({ by: 'filter', filter: 'status', kind: 'enum' })
		expect(uses).toEqual([{ by: 'filter', filter: 'status', kind: 'enum' }])
	})

	it('should tell two filters of one grid apart', () => {
		const { uses, use } = told()
		use({ by: 'filter', filter: 'status' })
		use({ by: 'filter', filter: 'region' })
		expect(uses.map((u) => u.filter)).toEqual(['status', 'region'])
	})

	it("should tell a screen's own filter apart from the grid's of the same name", () => {
		const { uses, use } = told()
		use({ by: 'filter', filter: 'region' })
		use({ by: 'own', filter: 'region' })
		expect(uses.map((u) => u.by)).toEqual(['filter', 'own'])
	})

	it('should tell the search once, and each view', () => {
		const { uses, use } = told()
		use({ by: 'search' })
		use({ by: 'search' })
		use({ by: 'view', view: 'recent-draft' })
		use({ by: 'view', view: 'mine' })
		use({ by: 'view', view: 'recent-draft' })
		expect(uses).toEqual([
			{ by: 'search' },
			{ by: 'view', view: 'recent-draft' },
			{ by: 'view', view: 'mine' },
		])
	})
})
