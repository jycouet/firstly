import { afterEach, beforeEach, describe, expect, it } from 'vitest'

import { Entity, Fields, InMemoryDataProvider, remult, repo } from 'remult'

import { FF_Allow } from './FF_Allow'

@Entity<Doc>('ff_allow_docs', { allowApiCrud: true })
class Doc {
	@Fields.id() id = ''
	@Fields.string() userId = ''
}

const owner = FF_Allow.owner<Doc>()
const ownerOr = FF_Allow.ownerOr<Doc>({ roles: ['admin'] })

describe('FF_Allow', () => {
	beforeEach(() => {
		remult.dataProvider = new InMemoryDataProvider()
	})
	afterEach(() => {
		remult.user = undefined
	})

	it('requires the stored owner of an existing row', async () => {
		const row = await repo(Doc).insert({ userId: 'bob' })
		remult.user = { id: 'alice' } as typeof remult.user
		row.userId = 'alice'
		expect(owner(row)).toBe(false)
		expect(ownerOr(row)).toBe(false)
	})

	it('allows the stored owner, a new row of mine, and the roles', async () => {
		const row = await repo(Doc).insert({ userId: 'alice' })
		remult.user = { id: 'alice' } as typeof remult.user
		expect(owner(row)).toBe(true)
		expect(owner(repo(Doc).create({ userId: 'alice' }))).toBe(true)

		row.userId = 'bob'
		remult.user = { id: 'carol', roles: ['admin'] } as typeof remult.user
		expect(ownerOr(row)).toBe(true)
	})
})
