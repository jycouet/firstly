import { randomUUID } from 'node:crypto'
import pg from 'pg'
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest'

import {
	Entity,
	Fields,
	InMemoryDataProvider,
	Relations,
	remult,
	Remult,
	repo,
	SqlDatabase,
	type DataProvider,
} from 'remult'
import { PostgresDataProvider, type PostgresPool } from 'remult/postgres'
import { TestApiDataProvider } from 'remult/server'
import { startTestServer, type TestServer } from '@kitql/postgres/test'

import { answerEntity } from './entityQuery'

@Entity('aqInvites', {
	id: 'id',
	allowApiRead: true,
	apiRequireId: true,
	ai: { defaultFields: ['id', 'email'] },
} as never)
class Invite {
	@Fields.string() id = ''
	@Fields.string() email = ''
	@Fields.string() orgId = ''
}

@Entity('aqOrgs', { id: 'id', allowApiRead: true, ai: { defaultFields: ['id'] } } as never)
class Org {
	@Fields.string() id = ''
	@Relations.toMany(() => Invite, 'orgId') invites?: Invite[]
}

@Entity('aqPays', { id: 'id', allowApiRead: true, ai: { defaultFields: ['id'] } } as never)
class Pay {
	@Fields.string() id = ''
	@Fields.string() userId = ''
	@Fields.number<Pay>({ includeInApi: (row) => !row || row.userId === remult.user?.id })
	salary = 0
}

@Entity('aqMembers', { id: 'id', allowApiRead: true, ai: { defaultFields: ['id'] } } as never)
class Member {
	@Fields.string() id = ''
	@Fields.string() teamId = ''
	@Fields.string() region = ''
	@Fields.boolean() active = true
}

@Entity('aqTeams', { id: 'id', allowApiRead: true, ai: { defaultFields: ['id'] } } as never)
class Team {
	@Fields.string() id = ''
	@Fields.string() region = ''
	@Fields.string() leadId = ''
	@Relations.toMany<Team, Member>(() => Member, {
		field: 'teamId',
		findOptions: { where: { active: true } },
	})
	actives?: Member[]
	@Relations.toMany<Team, Member>(() => Member, {
		field: 'teamId',
		findOptions: (t) => ({ where: { region: t.region } }),
	})
	locals?: Member[]
	@Relations.toOne<Team, Member>(() => Member, {
		findOptions: (t) => ({ where: { id: t.leadId } }),
	})
	lead?: Member
}

const entities: (new () => { id: string })[] = [Invite, Org, Pay, Member, Team]

let pgServer: Promise<TestServer> | undefined
const pools: pg.Pool[] = []
afterAll(async () => {
	await Promise.all(pools.map((p) => p.end()))
	await (await pgServer)?.stop()
})

// A fresh database of the throwaway server, its tables created for these entities.
async function postgres(): Promise<DataProvider> {
	pgServer ??= startTestServer()
	const server = (await pgServer).url()
	const admin = new pg.Client(server)
	await admin.connect()
	const name = `aq_${randomUUID().replaceAll('-', '')}`
	await admin.query(`CREATE DATABASE ${name}`)
	await admin.end()
	const url = new URL(server)
	url.pathname = `/${name}`
	const pool = new pg.Pool({ connectionString: url.toString(), max: 2 })
	pools.push(pool)
	const db = new SqlDatabase(new PostgresDataProvider(pool as unknown as PostgresPool))
	await db.ensureSchema(entities.map((e) => repo(e, db).metadata))
	return db
}

const providers: [string, () => Promise<DataProvider>][] = [
	['in-memory', async () => new InMemoryDataProvider()],
	['postgres', postgres],
]

describe.each(providers)('mcp attack (%s)', (_name, make) => {
	let dataProvider: DataProvider
	beforeAll(async () => {
		dataProvider = await make()
	}, 120_000)

	beforeEach(async () => {
		remult.dataProvider = dataProvider
		remult.user = { id: 'u1' } as typeof remult.user
		for (const e of entities) await repo(e).deleteMany({ where: { id: { $ne: '' } } })
		await repo(Org).insert({ id: 'o1' })
		await repo(Invite).insert([
			{ id: 'i1', email: 'a@x.dev', orgId: 'o1' },
			{ id: 'i2', email: 'b@x.dev', orgId: 'o1' },
		])
		await repo(Pay).insert([
			{ id: 'p1', userId: 'u1', salary: 50 },
			{ id: 'p2', userId: 'u2', salary: 900 },
		])
		await repo(Member).insert([
			{ id: 'm0', teamId: 'other', region: 'eu' },
			{ id: 'm1', teamId: 't1', region: 'eu' },
			{ id: 'm2', teamId: 't1', region: 'us' },
			{ id: 'm3', teamId: 't1', region: 'eu', active: false },
		])
		await repo(Team).insert({ id: 't1', region: 'eu', leadId: 'm2' })
	})

	describe("a relation's findOptions", () => {
		const ids = (answer: unknown, key: string) =>
			(answer as { rows: Record<string, { id: string }[]>[] }).rows[0]![key]!.map((m) => m.id)

		it('holds against a where that contradicts it', async () => {
			const answer = await answerEntity(Team, { include: { actives: { where: { active: false } } } })
			expect(JSON.stringify(answer)).not.toContain('m3')
		})

		it('holds against an $or around it', async () => {
			const answer = await answerEntity(Team, {
				include: { actives: { where: { $or: [{ active: false }, { active: true }] } } },
			})
			expect(ids(answer, 'actives').sort()).toEqual(['m1', 'm2'])
		})

		it('reads the parent columns it filters on', async () => {
			const answer = await answerEntity(Team, { include: { locals: true } })
			expect(ids(answer, 'locals').sort()).toEqual(['m1', 'm3'])
		})

		it('finds the toOne it points at, not the first row', async () => {
			const answer = await answerEntity(Team, { include: { lead: true } })
			expect(answer).toMatchObject({ rows: [{ lead: { id: 'm2' } }] })
		})
	})

	describe('apiRequireId', () => {
		it('the REST api refuses a list without an id', async () => {
			const api = new Remult(TestApiDataProvider({ dataProvider }))
			await expect(api.repo(Invite).find()).rejects.toThrow()
		})

		it('query_data refuses it too', async () => {
			const answer = await answerEntity(Invite, {})
			expect(JSON.stringify(answer)).not.toContain('b@x.dev')
			expect(answer).toHaveProperty('error')
		})

		it('nor lists them through a toMany include', async () => {
			const answer = await answerEntity(Org, { include: { invites: true } })
			expect(JSON.stringify(answer)).not.toContain('b@x.dev')
		})

		it('query_data still answers a lookup by id', async () => {
			const answer = await answerEntity(Invite, { where: { id: 'i2' } })
			expect(JSON.stringify(answer)).toContain('b@x.dev')
		})
	})

	describe('a field hidden per row', () => {
		it('is no oracle in a where', async () => {
			const answer = await answerEntity(Pay, { where: { salary: { $gt: 100 } } })
			expect(JSON.stringify(answer)).not.toContain('p2')
		})

		it('is not aggregated across rows', async () => {
			const answer = await answerEntity(Pay, { max: ['salary'] })
			expect(JSON.stringify(answer)).not.toContain('900')
		})

		it('stays selectable, masked on the rows of others', async () => {
			// The rule reads userId: unloaded, the row's own salary would hide too (fails closed).
			const answer = JSON.stringify(await answerEntity(Pay, { select: ['userId', 'salary'] }))
			expect(answer).toContain('50')
			expect(answer).not.toContain('900')
		})
	})
})
