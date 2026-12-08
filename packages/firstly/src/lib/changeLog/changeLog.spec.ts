import { beforeEach, describe, expect, it } from 'vitest'

import { Fields, InMemoryDataProvider, remult, repo } from 'remult'

import { FF_Entity } from '../core/FF_Entity'
import { ChangeLog, Roles_ChangeLog } from './index'

@FF_Entity('cl_users', { allowApiCrud: true })
class ClUser {
	@Fields.id()
	id = ''

	@Fields.string()
	name = ''

	@Fields.string({ includeInApi: false })
	passwordHash = ''

	@Fields.string({ includeInApi: 'admin' })
	adminNote = ''
}

describe('changeLog', () => {
	beforeEach(() => {
		remult.dataProvider = new InMemoryDataProvider()
		remult.user = { id: 'u1', roles: [Roles_ChangeLog.ChangeLog_Admin] } as typeof remult.user
	})

	it('masks the values the API hides', async () => {
		const u = await repo(ClUser).insert({ name: 'a', passwordHash: 'H1', adminNote: 'N1' })
		await repo(ClUser).update(u.id, { name: 'b', passwordHash: 'H2', adminNote: 'N2' })
		await repo(ClUser).delete(u.id)

		const values = (await repo(ChangeLog).find())
			.flatMap((c) => c.changes)
			.filter((c) => c.key !== 'name' && c.key !== 'id')
			.flatMap((c) => [c.newValue, c.oldValue])
		expect(values.length).toBeGreaterThan(0)
		expect(values.filter((v) => v !== '***' && v !== '---')).toEqual([])
	})

	it('is read-only over the API', () => {
		const meta = repo(ChangeLog).metadata
		expect(meta.apiReadAllowed).toBe(true)
		expect(meta.apiInsertAllowed()).toBe(false)
		expect(meta.apiUpdateAllowed()).toBe(false)
		expect(meta.apiDeleteAllowed()).toBe(false)
	})
})
