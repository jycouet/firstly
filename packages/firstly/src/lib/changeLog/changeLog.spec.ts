import { beforeEach, describe, expect, it } from 'vitest'

import { Entity, Fields, InMemoryDataProvider, remult, Remult, repo } from 'remult'
import { TestApiDataProvider } from 'remult/server'

import { ChangeLog, Roles_ChangeLog, withChangeLog } from './index'

@Entity<Account>('cl_accounts', withChangeLog({ allowApiCrud: true }))
class Account {
	@Fields.integer() id = 0
	@Fields.string() email = ''
	@Fields.string({ includeInApi: false }) passwordHash = ''
	@Fields.string({ includeInApi: 'admin' }) note = ''
}

let dataProvider: InMemoryDataProvider
beforeEach(() => {
	dataProvider = new InMemoryDataProvider()
	remult.dataProvider = dataProvider
})

describe('change log values', () => {
	it('masks what the api hides', async () => {
		await repo(Account).insert({ id: 1, email: 'a@x.dev', passwordHash: 'hash-1', note: 'vip' })
		await repo(Account).update(1, { passwordHash: 'hash-2' })
		const logged = JSON.stringify(await repo(ChangeLog).find())
		expect(logged).toContain('a@x.dev')
		expect(logged).not.toMatch(/hash-1|hash-2|vip/)
		expect(logged).toContain('"key":"passwordHash"')
	})
})

describe('change log api', () => {
	it('is read-only, even for ChangeLog.Admin', async () => {
		await repo(Account).insert({ id: 1, email: 'a@x.dev' })
		const api = new Remult(TestApiDataProvider({ dataProvider }))
		remult.user = { id: 'admin', roles: [Roles_ChangeLog.ChangeLog_Admin] } as typeof remult.user
		try {
			const [row] = await api.repo(ChangeLog).find()
			expect(row!.entity).toBe('cl_accounts')
			await expect(api.repo(ChangeLog).update(row!.id, { userId: 'someone' })).rejects.toThrow()
			await expect(api.repo(ChangeLog).delete(row!.id)).rejects.toThrow()
			await expect(
				api.repo(ChangeLog).insert({ entity: 'cl_accounts', entityId: '9' }),
			).rejects.toThrow()
		} finally {
			remult.user = undefined
		}
		expect(await repo(ChangeLog).count()).toBe(1)
	})
})
