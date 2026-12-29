import { describe, expect, it } from 'vitest'

import { Entity, Fields, Filter, InMemoryDataProvider, Remult, type EntityFilter } from 'remult'
import { TestApiDataProvider } from 'remult/server'

import { FF_Entity } from './FF_Entity.js'
import { FF_Filter } from './FF_Filter.js'

const ME = 'me'

@FF_Entity<Job>('named_filter_jobs', {
	allowApiCrud: true,
	filters: {
		// a plain negation would leave the jobs of nobody out of both sides
		mine: {
			caption: 'Mine',
			where: (on) => (on ? { ownerId: ME } : { $or: [{ ownerId: { $ne: ME } }, { ownerId: null }] }),
		},
		role: {
			caption: 'My role',
			values: () => [
				{ id: 'owner', caption: 'Owner' },
				{ id: 'reviewer', caption: 'Reviewer' },
			],
			// a function in `values` does not narrow the union: `ids` says its type
			where: (ids: string[]) => ({ $or: ids.map((id) => ({ [`${id}Id`]: ME })) }) as EntityFilter<Job>,
		},
	},
})
class Job {
	@Fields.integer() id = 0
	@Fields.string({ allowNull: true }) ownerId: string | null = null
	@Fields.string({ allowNull: true }) reviewerId: string | null = null
}

@Entity<Plain>('named_filter_plains', {
	allowApiCrud: true,
	filters: { mine: { caption: 'Mine', where: () => ({ id: 1 }) } },
})
class Plain {
	@Fields.integer() id = 0
}

const seed = [
	{ id: 1, ownerId: ME, reviewerId: null },
	{ id: 2, ownerId: 'other', reviewerId: ME },
	{ id: 3, ownerId: null, reviewerId: null },
]

const ids = (rows: Job[]) => rows.map((r) => r.id).sort()

describe('named filters', () => {
	it('should register each one as a static member keyed by its member name', () => {
		const custom = (Job as unknown as Record<string, { rawFilterInfo: { key: string } }>)[
			'filters.mine'
		]
		expect(custom.rawFilterInfo.key).toBe('filters.mine')
		expect(FF_Filter.named(Job, 'mine', true)).toEqual({ '$custom$filters.mine': true })
	})

	it('should throw for a name the entity does not declare', () => {
		expect(() => FF_Filter.named(Job, 'nope', true)).toThrow(
			'named_filter_jobs: no filter named "nope". Named filters need @FF_Entity.',
		)
	})

	it('should throw for an entity declared with plain @Entity, where nothing registered it', () => {
		expect(() => FF_Filter.named(Plain, 'mine', true)).toThrow(
			'named_filter_plains: no filter named "mine". Named filters need @FF_Entity.',
		)
	})

	it("should leave a field's own static <key>Filter of the same name alone", () => {
		@FF_Entity<Both>('named_filter_both', {
			filters: { mine: { caption: 'Mine', where: () => ({ id: 1 }) } },
		})
		class Both {
			@Fields.integer() id = 0
			static mineFilter = Filter.createCustom<Both, string>(() => ({ id: 2 }))
		}
		expect(FF_Filter.named(Both, 'mine', true)).toEqual({ '$custom$filters.mine': true })
		expect(Both.mineFilter('x')).toEqual({ $custom$mineFilter: 'x' })
	})

	const sides = async (remult: Remult) => {
		const jobs = remult.repo(Job)
		return {
			yes: ids(await jobs.find({ where: FF_Filter.named(Job, 'mine', true) })),
			no: ids(await jobs.find({ where: FF_Filter.named(Job, 'mine', false) })),
			roles: ids(await jobs.find({ where: FF_Filter.named(Job, 'role', ['owner', 'reviewer']) })),
			role: ids(await jobs.find({ where: FF_Filter.named(Job, 'role', ['reviewer']) })),
		}
	}
	const expected = { yes: [1], no: [2, 3], roles: [1, 2], role: [2] }

	it('should filter rows locally', async () => {
		const local = new Remult(new InMemoryDataProvider())
		await local.repo(Job).insert(seed)
		expect(await sides(local)).toEqual(expected)
	})

	it('should filter rows through the API, the arg surviving the trip', async () => {
		const dataProvider = new InMemoryDataProvider()
		await new Remult(dataProvider).repo(Job).insert(seed)
		const api = new Remult(TestApiDataProvider({ dataProvider }))
		expect(await sides(api)).toEqual(expected)
	})

	it('should refuse what a filter does not offer: its `where` never sees it', async () => {
		const dataProvider = new InMemoryDataProvider()
		const jobs = new Remult(TestApiDataProvider({ dataProvider })).repo(Job)
		const refused = { message: expect.stringContaining('got a value it does not offer') }
		for (const where of [
			FF_Filter.named(Job, 'role', ['secret']),
			FF_Filter.named(Job, 'role', 'owner' as never),
			FF_Filter.named(Job, 'mine', 'yes' as never),
			FF_Filter.named(Job, 'mine', ['owner']),
		])
			await expect(jobs.find({ where })).rejects.toMatchObject(refused)
	})
})
