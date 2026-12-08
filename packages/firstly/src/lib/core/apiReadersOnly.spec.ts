import { afterEach, describe, expect, it } from 'vitest'

import { Filter, InMemoryDataProvider, remult, Remult, type ClassType } from 'remult'

import { CarboneLog, CarboneTemplate } from '../carbone/carboneEntities'
import { Roles_Carbon } from '../carbone/Roles_Carbon'
import { ChangeLog, Roles_ChangeLog } from '../changeLog'
import { Cron } from '../cron/Cron'
import { Roles_Cron } from '../cron/Roles_Cron'
import { Mail } from '../mail/Mail'
import { Roles_Mail } from '../mail/Roles_Mail'
import { Roles_SqlAdmin } from '../sqlAdmin/Roles_SqlAdmin'
import { SqlToken, SqlTokenCall } from '../sqlAdmin/sqlTokenEntities'

const cases: [ClassType<any>, Record<string, unknown>, string][] = [
	[ChangeLog, { entity: 'users' }, Roles_ChangeLog.ChangeLog_Admin],
	[Mail, { topic: 'reset', to: 'a@b.c' }, Roles_Mail.Mail_Admin],
	[Cron, { topic: 'nightly' }, Roles_Cron.Cron_Admin],
	[SqlToken, { name: 'prod' }, Roles_SqlAdmin.SqlAdmin_Admin],
	[SqlTokenCall, { tokenId: 't1' }, Roles_SqlAdmin.SqlAdmin_Admin],
	[
		CarboneTemplate,
		{ id: 'tpl1', name: 'invoice', extension: 'docx' },
		Roles_Carbon.Carbon_ViewTemplate,
	],
	[CarboneLog, { templateId: 'tpl1' }, Roles_Carbon.Carbon_Admin],
]

// Rows an API caller can reach: the entity's apiPrefilter, resolved as that caller.
async function apiRows(entity: ClassType<any>, user: typeof remult.user) {
	const db = new InMemoryDataProvider()
	const backend = new Remult(db)
	await backend.repo(entity).insert(cases.find((c) => c[0] === entity)![1])
	remult.user = user
	const prefilter = backend.repo(entity).metadata.options.apiPrefilter
	const where = prefilter ? await Filter.resolve(prefilter) : {}
	return backend.repo(entity).count(where)
}

describe.each(cases)('%o apiPrefilter', (entity, _seed, reader) => {
	afterEach(() => {
		remult.user = undefined
	})

	it('matches no row for anonymous or a user without the role', async () => {
		expect(await apiRows(entity, undefined)).toBe(0)
		expect(await apiRows(entity, { id: 'u2' } as typeof remult.user)).toBe(0)
	})

	it('matches every row for the reader', async () => {
		expect(await apiRows(entity, { id: 'a', roles: [reader] } as typeof remult.user)).toBe(1)
	})
})
