import { randomUUID } from 'node:crypto'
import pg from 'pg'
import * as v from 'valibot'
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest'

import {
	Entity,
	Field,
	Fields,
	getValueList,
	InMemoryDataProvider,
	Relations,
	remult,
	repo,
	SqlDatabase,
	ValueListFieldType,
	type ClassType,
	type UserInfo,
} from 'remult'
import { PostgresDataProvider, type PostgresPool } from 'remult/postgres'
import { startTestServer, type TestServer } from '@kitql/postgres/test'

import {
	answerEntity,
	configureEntityQuery,
	queryDataTool,
	querySyntax,
	type EntityAnswer,
} from './entityQuery'

// Declared the way an app keeping the default accessor declares it (cast: no augmentation here).
@Entity('eqNotes', { id: 'id', ai: { defaultFields: ['id'] }, description: 'A note' } as never)
class Note {
	@Fields.string() id = ''
	@Fields.string({ description: 'what it says' } as never) text = ''
}

@Entity('eqTasks', { id: 'id', exposed: { defaultFields: ['id'] } } as never)
class Task {
	@Fields.string() id = ''
	@Fields.string() title = ''
}

@ValueListFieldType()
class Priority {
	static low = new Priority('low', 'Low')
	static high = new Priority('high', 'Urgent')
	constructor(
		public id: string,
		public caption: string,
	) {}
}

let vaultReads = 0

@Entity('eqVaults', {
	id: 'id',
	allowApiRead: false,
	ai: { defaultFields: ['id'] },
	backendPrefilter: () => {
		vaultReads++
		return {}
	},
} as never)
class Vault {
	@Fields.string() id = ''
	@Fields.string() code = ''
}

@Entity('eqPeople', { id: 'id', ai: { defaultFields: ['id'] } } as never)
class Person {
	@Fields.string() id = ''
	@Fields.string() name = ''
}

@Entity('eqProjects', { id: 'id', ai: { defaultFields: ['id'], relations: ['owner'] } } as never)
class Project {
	@Fields.string() id = ''
	@Fields.string() name = ''
	@Fields.string() ownerId = ''
	@Fields.string() leadId = ''
	@Relations.toOne<Project, Person>(() => Person, 'ownerId') owner?: Person
	@Relations.toOne<Project, Person>(() => Person, 'leadId') lead?: Person
}

@Entity('eqComments', {
	id: 'id',
	ai: { defaultFields: ['id'], selectOnly: ['attachments'] },
	apiPrefilter: () => ({ hidden: false }),
} as never)
class Comment {
	@Fields.string() id = ''
	@Fields.string() ticketId = ''
	@Fields.string() ownerId = ''
	@Fields.string() body = ''
	@Fields.boolean() hidden = false
	@Fields.json() attachments: string[] = []
	@Relations.toOne<Comment, Person>(() => Person, 'ownerId') author?: Person
	@Relations.toOne<Comment, Ticket>(() => Ticket, 'ticketId') ticket?: Ticket
}

// Its order is a field it does not show.
@Entity('eqRuns', {
	id: 'id',
	ai: { defaultFields: ['id'], fields: ['id', 'km'] },
	defaultOrderBy: { at: 'desc' },
} as never)
class Run {
	@Fields.string() id = ''
	@Fields.number() km = 0
	@Fields.integer() at = 0
}

@Entity('eqRides', { id: 'id', ai: { defaultFields: ['id'], fields: ['id', 'at'] } } as never)
class Ride {
	@Fields.string() id = ''
	@Fields.date() at = new Date()
}

// Its ids are numbers, read by a converter that matches them strictly, as a nullable value list's does.
@ValueListFieldType()
class Effort {
	static easy = new Effort(1, 'Easy')
	static hard = new Effort(2, 'Hard')
	constructor(
		public id: number,
		public caption: string,
	) {}
}
const strictEffort = {
	toJson: (e: Effort | null) => e?.id ?? null,
	fromJson: (id: unknown) => getValueList(Effort).find((e) => e.id === id) ?? null,
}

@Entity('eqWorkouts', { id: 'id', ai: { defaultFields: ['id'] } } as never)
class Workout {
	@Fields.string() id = ''
	@Fields.string() sport = ''
	@Fields.number() km = 0
	@Fields.date() at = new Date(0)
	@Field(() => Effort, { allowNull: true, valueConverter: strictEffort as never })
	effort: Effort | null = null
}

// A calendar day and an ISO local start kept as text, the way a plan keeps startsOn and an activity startedAtLocal.
@Entity('eqOutings', { id: 'id', ai: { defaultFields: ['id'] } } as never)
class Outing {
	@Fields.string() id = ''
	@Fields.string() sport = ''
	@Fields.dateOnly() day = new Date(0)
	@Fields.string() startedAtLocal = ''
	@Fields.boolean() indoor = false
}

@Entity('eqTickets', {
	id: 'id',
	ai: { defaultFields: ['id'] },
	apiPrefilter: () => ({ archived: false }),
} as never)
class Ticket {
	@Fields.string() id = ''
	@Fields.string() ownerId = ''
	@Fields.string() title = ''
	@Fields.boolean() archived = false
	@Fields.number() hours = 0
	@Field(() => Priority, { allowNull: true }) priority: Priority | null = Priority.low
	@Fields.string({ includeInApi: false }) secret = ''
	@Fields.string() vaultId = ''
	@Fields.string() projectId = ''
	@Relations.toMany(() => Comment, 'ticketId') comments?: Comment[]
	@Relations.toOne<Ticket, Vault>(() => Vault, 'vaultId') vault?: Vault
	@Relations.toOne<Ticket, Project>(() => Project, 'projectId') project?: Project
}

// An activity's shape: keyed by did + rkey, its plan linked by a field of the plan's, its gear by a key the activity keeps.
@Entity('eqActPlans', { id: ['did', 'rkey'], ai: { defaultFields: ['did', 'rkey'] } } as never)
class ActPlan {
	@Fields.string() did = ''
	@Fields.string() rkey = ''
	@Fields.string() title = ''
	@Fields.string() resultRkey = ''
}

@Entity('eqActGear', { id: ['did', 'rkey'], ai: { defaultFields: ['did', 'rkey'] } } as never)
class ActGear {
	@Fields.string() did = ''
	@Fields.string() rkey = ''
	@Fields.string() model = ''
}

@Entity('eqActRemarks', { id: 'id', ai: { defaultFields: ['id'] } } as never)
class ActRemark {
	@Fields.string() id = ''
	@Fields.string() actRkey = ''
	@Fields.string() text = ''
}

@Entity('eqActs', { id: ['did', 'rkey'], ai: { defaultFields: ['did', 'rkey'] } } as never)
class Act {
	@Fields.string() did = ''
	@Fields.string() rkey = ''
	@Fields.string() name = ''
	@Fields.string() gearRkey = ''
	@Relations.toOne<Act, ActPlan>(() => ActPlan, { fields: { did: 'did', resultRkey: 'rkey' } })
	plan?: ActPlan
	@Relations.toOne<Act, ActGear>(() => ActGear, { fields: { did: 'did', rkey: 'gearRkey' } })
	gear?: ActGear
	@Relations.toMany<Act, ActRemark>(() => ActRemark, { fields: { actRkey: 'rkey' } })
	remarks?: ActRemark[]
}

// A local start and a lap's drift computed in SQL, as an activity's and its laps' are.
@Entity('eqSplits', { id: 'id', ai: { defaultFields: ['id'] } } as never)
class Split {
	@Fields.string() id = ''
	@Fields.string() tripId = ''
	@Fields.number() firstHr = 0
	@Fields.number() lastHr = 0
	@Fields.number({ sqlExpression: () => '"eqSplits"."lastHr" - "eqSplits"."firstHr"' }) hrDrift = 0
}

// A badge's label is computed by remult after the read: no column a where, a sort or a group reaches.
@Entity('eqBadges', { id: 'id', ai: { defaultFields: ['id'] } } as never)
class Badge {
	@Fields.string() id = ''
	@Fields.string() crewId = ''
	@Fields.integer() level = 0
	@Fields.string({ serverExpression: (b: Badge) => `level ${b.level}` }) label = ''
}

@Entity('eqCrews', { id: 'id', ai: { defaultFields: ['id'] } } as never)
class Crew {
	@Fields.string() id = ''
	@Relations.toMany<Crew, Badge>(() => Badge, 'crewId') badges?: Badge[]
}

@Entity('eqTrips', { id: 'id', ai: { defaultFields: ['id'] } } as never)
class Trip {
	@Fields.string() id = ''
	@Fields.string() name = ''
	@Fields.integer() at = 0
	@Fields.integer({ sqlExpression: () => '"eqTrips"."at" + 60' }) atLocal = 0
	@Relations.toMany<Trip, Split>(() => Split, 'tripId') splits?: Split[]
}

// Sorted by a SQL field when the query names no order.
@Entity('eqStages', {
	id: 'id',
	defaultOrderBy: { atLocal: 'asc' },
	ai: { defaultFields: ['id'] },
} as never)
class Stage {
	@Fields.string() id = ''
	@Fields.string() name = ''
	@Fields.integer() at = 0
	@Fields.integer({ sqlExpression: () => '"eqStages"."at" + 60' }) atLocal = 0
}

// The upstream app's shape: fields behind rights, a docs url, a field per role, sections (a screen's tabs).
@Entity('eqManagers', {
	id: 'code',
	ai: { defaultFields: ['code'], fields: ['code', 'name'], fieldsAllowed: ['M:PERSON', 'L:DEPT'] },
} as never)
class Manager {
	@Fields.string() code = ''
	@Fields.string() name = ''
	@Fields.string() phone = ''
}

@Entity('eqStaff', {
	id: 'code',
	ai: {
		defaultFields: ['code'],
		fields: ['code', 'salary'],
		bareFields: ['salary'],
		fieldsAllowed: ['HR'],
	},
} as never)
class Staff {
	@Fields.string() code = ''
	@Fields.integer() salary = 0
}

@Entity('eqTags', {
	id: 'id',
	apiPrefilter: { label: { $ne: 'hidden' } },
	ai: { defaultFields: ['label'], docs: '/docs/tags/' },
	description: 'a label on a site',
} as never)
class Tag {
	@Fields.autoIncrement() id = 0
	@Fields.string() siteCode = ''
	@Fields.string() label = ''
	@Fields.string({ includeInApi: 'admin' }) internalNote = ''
}

// Its generated id is the key rows join on: named, so the model reads it.
@Entity('eqLabels', { id: 'id', ai: { defaultFields: ['id', 'label'] } } as never)
class Label {
	@Fields.autoIncrement() id = 0
	@Fields.string() label = ''
}

@Entity('eqSites', {
	id: 'code',
	defaultOrderBy: { code: 'asc' },
	ai: {
		defaultFields: ['code', 'name'],
		sections: {
			general: {
				title: 'General tab',
				docs: '/docs/sites/#general',
				fields: ['name', 'opened', 'manager.name', 'tags'],
			},
			details: {
				title: 'Details tab',
				docs: '/docs/sites/#details',
				fields: ['code', 'inspected', 'active', 'managerCode'],
			},
		},
	},
} as never)
class Site {
	@Fields.string() code = ''
	@Fields.string({ caption: 'Site Name', description: 'as printed on tickets' } as never) name = ''
	@Fields.string({ format: 'yyyyMMdd' } as never) opened = ''
	@Fields.dateOnly() inspected = new Date(0)
	@Fields.boolean() active = false
	@Fields.string() managerCode = ''
	@Fields.string() secret = ''
	@Relations.toOne<Site, Manager>(() => Manager, 'managerCode') manager?: Manager
	@Relations.toMany<Site, Tag>(() => Tag, { fields: { siteCode: 'code' } }) tags?: Tag[]
}

const asText = (answer: EntityAnswer) => ('error' in answer ? answer.error : JSON.stringify(answer))
const queryEntity = async (entity: ClassType<object>, query: Parameters<typeof answerEntity>[1]) =>
	asText(await answerEntity(entity, query))
// One entity's line of query_data's index: what a select, a where or a groupBy can name.
const index = (entity: ClassType<object>) =>
	queryDataTool([entity]).description.split('\n').at(-1)!.trim()
const parse = (text: string) => JSON.parse(text)
const ids = (text: string) => parse(text).rows.map((r: { id: string }) => r.id)

const loginAs = (id: string, opts: { roles?: string[] } = {}) => {
	// Cast: the demo app's UserInfo carries keys (theme) the engine never reads.
	remult.user = { id, name: id, roles: opts.roles ?? [] } as UserInfo
}

// Before each block's own beforeEach: a Postgres block re-points the provider for its tests only.
beforeEach(() => {
	remult.dataProvider = new InMemoryDataProvider()
	remult.user = undefined
})

// One throwaway Postgres for the file, started by the first block that needs it.
let pgServer: Promise<TestServer> | undefined
afterAll(async () => (await pgServer)?.stop())

// A fresh database of the test server holding these entities' tables, emptied before each test: what only SQL does shows only there.
function onPostgres(entities: ClassType<unknown>[]) {
	let client: pg.Client
	let db: SqlDatabase
	beforeAll(async () => {
		pgServer ??= startTestServer()
		const server = (await pgServer).url()
		const admin = new pg.Client(server)
		await admin.connect()
		const name = `eq_${randomUUID().replaceAll('-', '')}`
		await admin.query(`CREATE DATABASE ${name}`)
		await admin.end()
		const url = new URL(server)
		url.pathname = `/${name}`
		client = new pg.Client(url.toString())
		await client.connect()
		// Without parameters pg sends the simple protocol: several statements allowed, one result each.
		const query = async (text: string, values?: unknown[]) => {
			const r: pg.QueryResult | pg.QueryResult[] = await client.query(
				text,
				values?.length ? values : undefined,
			)
			return Array.isArray(r) ? r.at(-1) : r
		}
		const pool = { query, connect: async () => ({ query, release: () => {} }), end: async () => {} }
		db = new SqlDatabase(new PostgresDataProvider(pool as unknown as PostgresPool))
		await db.ensureSchema(entities.map((e) => repo(e, db).metadata))
	}, 120_000)
	afterAll(() => client.end())
	beforeEach(async () => {
		remult.dataProvider = db
		for (const e of entities) await db.execute(`DELETE FROM "${repo(e, db).metadata.key}"`)
	})
}

describe('entityQuery hooks', () => {
	beforeEach(async () => {
		await repo(Note).insert([{ id: 'n1', text: 'hello' }])
		await repo(Task).insert([{ id: 't1', title: 'ship' }])
	})
	afterEach(() => configureEntityQuery())

	it('reads the ai entity option and the description option by default', async () => {
		expect(queryDataTool([Note]).description).toContain('eqNotes: A note')
		expect(parse(await queryEntity(Note, { select: ['text'] })).rows).toEqual([
			{ id: 'n1', text: 'hello' },
		])
		await expect(queryEntity(Task, {})).rejects.toThrow('eqTasks has no ai entity option')
	})

	it('reads options and docs through the hooks the app sets', async () => {
		configureEntityQuery({
			optionsOf: (entity) => (entity.options as { exposed?: never }).exposed,
			describe: (meta) => ({ hint: meta.key === 'title' ? 'the headline' : undefined }),
		})
		expect(index(Task)).toContain('title = the headline')
		expect(parse(await queryEntity(Task, { select: ['title'] })).rows).toEqual([
			{ id: 't1', title: 'ship' },
		])
		await expect(queryEntity(Note, {})).rejects.toThrow('eqNotes has no ai entity option')
	})
})

describe('entityQuery sections and rights', () => {
	const as = (...roles: string[]) => loginAs('someone', { roles })
	beforeEach(async () => {
		as('M:PERSON')
		await repo(Manager).insert([{ code: 'M1', name: 'Morgan', phone: '555' }])
		await repo(Site).insert([
			{ code: 'ARENA', name: 'The Arena', opened: '20240115', active: true, managerCode: 'M1' },
			{ code: 'ANNEX', name: 'Annex', managerCode: 'M1', secret: 'y' },
		])
		await repo(Tag).insert([
			{ siteCode: 'ARENA', label: 'indoor' },
			{ siteCode: 'ARENA', label: 'large' },
			{ siteCode: 'ARENA', label: 'hidden' },
		])
	})

	it('reads only the key fields without one of the rights the fields are allowed by', async () => {
		as()
		expect(index(Manager)).toBe('code')
		expect(await queryEntity(Manager, { select: ['name'] })).toContain(
			'Unknown eqManagers field(s): name',
		)
		const [arena] = parse(
			await queryEntity(Site, { where: { code: 'ARENA' }, include: { manager: true } }),
		).rows
		expect(arena.manager).toEqual({ code: 'M1' })
		as('L:DEPT')
		expect(index(Manager)).toBe('code name')
	})

	it('returns no bare field the caller may not read', async () => {
		await repo(Staff).insert([{ code: 'ceo', salary: 420000 }])
		as()
		expect(index(Staff)).toBe('code')
		expect(parse(await queryEntity(Staff, {})).rows).toEqual([{ code: 'ceo' }])
		as('HR')
		expect(index(Staff)).toBe('code salary | without select: salary')
		expect(parse(await queryEntity(Staff, {})).rows).toEqual([{ code: 'ceo', salary: 420000 }])
	})

	it('expands a section into its fields, related fields and related rows, through their gates', async () => {
		const answer = parse(await queryEntity(Site, { where: { code: 'ARENA' }, select: ['general'] }))
		expect(answer.rows).toEqual([
			{
				code: 'ARENA',
				name: 'The Arena',
				opened: '20240115',
				manager: { code: 'M1', name: 'Morgan' },
				tags: [
					{ siteCode: 'ARENA', label: 'indoor' },
					{ siteCode: 'ARENA', label: 'large' },
				],
			},
		])
	})

	it('refuses a field no section names, listing the sections beside the fields', async () => {
		expect(await queryEntity(Site, { select: ['secret'] })).toBe(
			'Unknown eqSites field(s): secret. Valid fields: code, name, opened, inspected, active, managerCode; sections: general, details; relations: manager, tags',
		)
	})

	it('keeps a field the api gives one role out of the catalog, the where and the rows of the others', async () => {
		expect(index(Tag)).not.toContain('internalNote')
		expect(await queryEntity(Tag, { where: { internalNote: 'x' } })).toContain(
			'Unknown eqTags field(s): internalNote',
		)
		as('admin')
		expect(index(Tag)).toContain('internalNote')
		expect(parse(await queryEntity(Tag, { select: ['internalNote'] })).count).toBe(2)
	})

	it('hides a generated id, unless the entity names it', async () => {
		expect(index(Tag).split(' ')).not.toContain('id')
		expect(await queryEntity(Tag, { where: { id: 1 } })).toContain('Unknown eqTags field(s): id')
		await repo(Label).insert([{ label: 'a' }, { label: 'b' }])
		expect(index(Label).split(' ')).toContain('id')
		expect(parse(await queryEntity(Label, { where: { label: 'b' } })).rows).toEqual([
			{ id: 2, label: 'b' },
		])
	})
})

describe('entityQuery gates', () => {
	beforeEach(async () => {
		vaultReads = 0
		await repo(Vault).insert([{ id: 'v1', code: '1234' }])
		await repo(Ticket).insert([
			{ id: 't1', ownerId: 'me', title: 'mine', secret: 's1', vaultId: 'v1' },
			{ id: 't2', ownerId: 'me', title: 'old', archived: true },
			{ id: 't3', ownerId: 'other', title: 'theirs' },
		])
		await repo(Comment).insert([
			{ id: 'c1', ticketId: 't1', ownerId: 'me', body: 'shown' },
			{ id: 'c2', ticketId: 't1', ownerId: 'me', body: 'moderated', hidden: true },
			{ id: 'c3', ticketId: 't1', ownerId: 'other', body: 'from a stranger' },
		])
		vaultReads = 0
	})
	afterEach(() => configureEntityQuery())

	it('refuses an entity the api does not read, and reads nothing', async () => {
		expect(await queryEntity(Vault, {})).toBe('eqVaults is not readable.')
		expect(vaultReads).toBe(0)
	})

	it('neither lists nor follows a relation to an unreadable entity', async () => {
		expect(index(Ticket)).not.toContain('vault(')
		expect(await queryEntity(Ticket, { select: ['vault'] })).toContain(
			'Unknown eqTickets field(s): vault',
		)
		expect(vaultReads).toBe(0)
	})

	it('names a near miss beside an unknown field', async () => {
		expect(await queryEntity(Ticket, { select: ['titl'] })).toContain('titl (did you mean title?)')
	})

	it('applies the apiPrefilter to the rows and to their related rows', async () => {
		const text = await queryEntity(Ticket, { select: ['title', 'comments'] })
		expect(ids(text)).toEqual(['t1', 't3'])
		const bodies = parse(text).rows[0].comments.map((c: { body: string }) => c.body)
		expect(bodies).toEqual(['shown', 'from a stranger'])
	})

	it('narrows rows, related rows and groups by the app scope, before the read', async () => {
		const asked: string[] = []
		configureEntityQuery({
			scope: (entity, { where }) => {
				asked.push(`${entity.key}${where ? ' with where' : ''}`)
				return entity.fields.toArray().some((f) => f.key === 'ownerId') ? { ownerId: 'me' } : undefined
			},
		})
		const text = await queryEntity(Ticket, { select: ['comments'] })
		expect(ids(text)).toEqual(['t1'])
		expect(parse(text).rows[0].comments.map((c: { id: string }) => c.id)).toEqual(['c1'])
		const groups = await queryEntity(Ticket, { where: { title: { $ne: '' } }, groupBy: ['ownerId'] })
		expect(parse(groups).groups).toEqual([{ ownerId: 'me', $count: 1 }])
		expect(asked).toContain('eqComments')
		expect(asked).toContain('eqTickets with where')
	})

	it('never shows, returns or filters by a field the api leaves out', async () => {
		expect(index(Ticket)).not.toContain('secret')
		expect(await queryEntity(Ticket, { select: ['secret'] })).toContain(
			'Unknown eqTickets field(s): secret.',
		)
		expect(await queryEntity(Ticket, { where: { secret: 's1' } })).toContain(
			'Unknown eqTickets field(s): secret.',
		)
		expect(await queryEntity(Ticket, { select: ['title'] })).not.toContain('s1')
	})

	it('reads "$me" as the caller, within the apiPrefilter and the scope', async () => {
		loginAs('me')
		expect(ids(await queryEntity(Ticket, { where: { ownerId: '$me' } }))).toEqual(['t1'])
		expect(ids(await queryEntity(Ticket, { where: { ownerId: { $in: ['$me'] } } }))).toEqual(['t1'])
		configureEntityQuery({ me: () => 'other', scope: () => ({ title: { $ne: 'theirs' } }) })
		expect(ids(await queryEntity(Ticket, { where: { ownerId: '$me' } }))).toEqual([])
	})

	it('refuses "$me" with no caller, never dropping the condition', async () => {
		const refused = '"$me" needs a signed-in caller.'
		expect(await queryEntity(Ticket, { where: { ownerId: '$me' } })).toBe(refused)
		expect(await queryEntity(Ticket, { where: { $or: [{ ownerId: { $in: ['$me'] } }] } })).toBe(
			refused,
		)
		expect(await queryEntity(Ticket, { include: { comments: { where: { ownerId: '$me' } } } })).toBe(
			`include comments: ${refused}`,
		)
	})

	it('reads "$me" inside an include where', async () => {
		loginAs('me')
		const text = await queryEntity(Ticket, {
			where: { id: 't1' },
			include: { comments: { where: { ownerId: '$me' } } },
		})
		expect(parse(text).rows[0].comments.map((c: { id: string }) => c.id)).toEqual(['c1'])
	})
})

describe('entityQuery schema', () => {
	afterEach(() => configureEntityQuery())

	// One schema serves every entity: its field names stay free, its operators are named.
	it('types the operators of the generic where, a { gte } meeting the schema', () => {
		const where = queryDataTool([Ticket]).inputSchema.properties!.where!
		const value = where.additionalProperties as {
			anyOf: { properties?: object; additionalProperties?: boolean }[]
		}
		const operators = value.anyOf.find((s) => s.properties)!

		expect(Object.keys(operators.properties!)).toContain('$gte')
		expect(operators.additionalProperties).toBe(false)
	})
})

describe('entityQuery value lists', () => {
	beforeEach(async () => {
		await repo(Ticket).insert([
			{ id: 't1', title: 'a', priority: Priority.low },
			{ id: 't2', title: 'b', priority: Priority.high },
			{ id: 't3', title: 'c', priority: null },
		])
	})

	it('refuses an id the field does not take, instead of matching every row', async () => {
		expect(await queryEntity(Ticket, { where: { priority: 'urgent' } })).toBe(
			'priority: "urgent" is not one of low, high.',
		)
		expect(await queryEntity(Ticket, { where: { priority: { $in: ['high', 'top'] } } })).toBe(
			'priority: "top" is not one of low, high.',
		)
	})

	it('reads null inside a list as the null rows, and counts them as differing', async () => {
		const where = async (priority: unknown) => ids(await queryEntity(Ticket, { where: { priority } }))
		expect(await where({ $in: [null, 'high'] })).toEqual(['t2', 't3'])
		expect(await where([null, 'high'])).toEqual(['t2', 't3'])
		expect(await where({ $nin: [null] })).toEqual(['t1', 't2'])
		expect(await where({ $nin: [null, 'low'] })).toEqual(['t2'])
		expect(await where({ $nin: ['low'] })).toEqual(['t2', 't3'])
		expect(await where({ $ne: 'low' })).toEqual(['t2', 't3'])
	})

	it('matches null as null and ids as their values', async () => {
		expect(ids(await queryEntity(Ticket, { where: { priority: null } }))).toEqual(['t3'])
		expect(ids(await queryEntity(Ticket, { where: { priority: { $in: ['high'] } } }))).toEqual(['t2'])
		expect(
			ids(await queryEntity(Ticket, { where: { $or: [{ priority: 'low' }, { title: 'c' }] } })),
		).toEqual(['t1', 't3'])
	})
})

describe('entityQuery numeric ids', () => {
	beforeEach(async () => {
		await repo(Workout).insert([
			{ id: 'w1', effort: Effort.easy },
			{ id: 'w2', effort: Effort.hard },
			{ id: 'w3', effort: null },
		])
	})

	// Written as text, an id the strict converter read as null matched the unrated rows.
	it('reads an id written as text as the id it names, never as null', async () => {
		expect(ids(await queryEntity(Workout, { where: { effort: '2' } }))).toEqual(['w2'])
		expect(ids(await queryEntity(Workout, { where: { effort: { $gte: '2' } } }))).toEqual(['w2'])
		expect(ids(await queryEntity(Workout, { where: { effort: { $in: ['1', 2] } } }))).toEqual([
			'w1',
			'w2',
		])
		expect(await queryEntity(Workout, { where: { effort: '7' } })).toBe(
			'effort: "7" is not one of 1, 2.',
		)
	})
})

describe('entityQuery relations', () => {
	beforeEach(async () => {
		await repo(Person).insert([
			{ id: 'p1', name: 'Ada' },
			{ id: 'p2', name: 'Linus' },
		])
		await repo(Project).insert([
			{ id: 'pr1', name: 'Apollo', ownerId: 'p1', leadId: 'p2' },
			{ id: 'pr2', name: 'Gemini', ownerId: 'p2' },
		])
		await repo(Ticket).insert([
			{ id: 't1', title: 'first', projectId: 'pr1' },
			{ id: 't2', title: 'second', projectId: 'pr2' },
		])
		await repo(Comment).insert([
			{ id: 'c1', ticketId: 't1', ownerId: 'p1', body: 'a', attachments: ['log.txt'] },
			{ id: 'c2', ticketId: 't1', ownerId: 'p2', body: 'b' },
			{ id: 'c3', ticketId: 't1', ownerId: 'p2', body: 'c' },
			{ id: 'c4', ticketId: 't2', ownerId: 'p1', body: 'd' },
			{ id: 'c5', ticketId: 't2', ownerId: 'p1', body: 'skip' },
		])
	})

	it('includes toMany rows with their own select, where, orderBy and limit, per parent row', async () => {
		const text = await queryEntity(Ticket, {
			include: {
				comments: {
					select: ['body'],
					where: { body: { $ne: 'skip' } },
					orderBy: { body: 'desc' },
					limit: 2,
				},
			},
		})
		const bodies = parse(text).rows.map((r: { comments: { body: string }[] }) =>
			r.comments.map((c) => c.body),
		)
		expect(bodies).toEqual([['c', 'b'], ['d']])
	})

	it('includes a toOne row with its own select and where; one the where leaves out is none', async () => {
		const text = await queryEntity(Ticket, {
			include: { project: { select: ['name'], where: { name: 'Apollo' } } },
		})
		expect(parse(text).rows.map((r: { project: unknown }) => r.project)).toEqual([
			{ id: 'pr1', name: 'Apollo', owner: { id: 'p1', name: 'Ada' } },
			undefined,
		])
	})

	it('carries a related row its own toOne rows, one hop, never the way back', async () => {
		const text = await queryEntity(Ticket, { where: { id: 't2' }, include: { comments: true } })
		expect(parse(text).rows[0].comments[0]).toEqual({
			id: 'c4',
			ticketId: 't2',
			ownerId: 'p1',
			body: 'd',
			hidden: false,
			author: { id: 'p1', name: 'Ada' },
		})
	})

	it('leaves a select-only field for a select to name', async () => {
		const where = { id: 'c1' }
		const named = await queryEntity(Ticket, {
			where: { id: 't1' },
			include: { comments: { select: ['attachments'], where } },
		})
		expect(parse(named).rows[0].comments[0].attachments).toContain('log.txt')
		const unnamed = await queryEntity(Ticket, {
			where: { id: 't1' },
			include: { comments: { where } },
		})
		expect(parse(unnamed).rows[0].comments[0]).not.toHaveProperty('attachments')
	})

	it('checks an include like a query of its own, naming the fix', async () => {
		expect(await queryEntity(Ticket, { include: { nope: true } })).toBe(
			'include nope: not a relation of eqTickets; relations: comments, project.',
		)
		expect(await queryEntity(Ticket, { include: { comments: { select: ['text'] } } })).toBe(
			'include comments: unknown eqComments field(s): text. Valid fields: id, ticketId, ownerId, body, hidden, attachments',
		)
		expect(await queryEntity(Ticket, { include: { project: { limit: 1 } } })).toBe(
			'include project: one row, so no orderBy or limit.',
		)
		expect(await queryEntity(Ticket, { include: { comments: { groupBy: ['id'] } as never } })).toBe(
			'include comments: true, or { select, where, orderBy, limit }.',
		)
		expect(
			await queryEntity(Ticket, { include: { comments: { include: { owner: true } } as never } }),
		).toBe('include comments: its own toOne rows come with it: no include inside an include.')
		expect(await queryEntity(Ticket, { groupBy: ['title'], include: { comments: true } })).toBe(
			'include returns related rows and groupBy returns groups: ask for one of them.',
		)
	})

	it('reads relation and relation.field in select as an include', async () => {
		const text = await queryEntity(Ticket, { where: { id: 't2' }, select: ['comments.body'] })
		expect(parse(text).rows[0].comments[0]).toEqual({
			id: 'c4',
			body: 'd',
			author: { id: 'p1', name: 'Ada' },
		})
	})

	it('offers only the relations an entity names', async () => {
		expect(index(Project)).toContain('relations: owner(')
		expect(index(Project)).not.toContain('lead(')
		expect(await queryEntity(Project, { include: { lead: true } })).toBe(
			'include lead: not a relation of eqProjects; relations: owner.',
		)
	})
})

describe('entityQuery join fields', () => {
	beforeEach(async () => {
		await repo(Act).insert([
			{ did: 'me', rkey: 'a1', name: 'run 1', gearRkey: 'g1' },
			{ did: 'me', rkey: 'a2', name: 'run 2' },
		])
		await repo(ActPlan).insert({ did: 'me', rkey: 'p1', title: 'EF', resultRkey: 'a1' })
		await repo(ActGear).insert({ did: 'me', rkey: 'g1', model: 'Pegasus' })
		await repo(ActRemark).insert([
			{ id: 'r1', actRkey: 'a1', text: 'legs heavy' },
			{ id: 'r2', actRkey: 'a2', text: 'felt easy' },
		])
	})

	it('returns a toOne row asked whole with every field, the one it joins on included', async () => {
		const text = await queryEntity(Act, {
			where: { rkey: 'a1' },
			select: ['rkey', 'name'],
			include: { plan: true },
		})
		expect(parse(text).rows).toEqual([
			{
				did: 'me',
				rkey: 'a1',
				name: 'run 1',
				plan: { did: 'me', rkey: 'p1', title: 'EF', resultRkey: 'a1' },
			},
		])
	})

	// The activity did not select gearRkey, so the gear's own keys were the only ones left to name it.
	it('carries a toOne row its keys, the parent key that points to it unselected', async () => {
		const text = await queryEntity(Act, {
			where: { rkey: 'a1' },
			select: ['name'],
			include: { gear: true },
		})
		expect(parse(text).rows[0].gear).toEqual({ did: 'me', rkey: 'g1', model: 'Pegasus' })
	})

	// Left unloaded, the plan's resultRkey was written back onto the activity as its rkey: blank.
	it('keeps a row its keys beside a toOne joined on a field the select leaves out', async () => {
		const text = await queryEntity(Act, {
			where: { rkey: 'a1' },
			select: ['name'],
			include: { plan: { select: ['title'] } },
		})
		expect(parse(text).rows).toEqual([
			{ did: 'me', rkey: 'a1', name: 'run 1', plan: { did: 'me', rkey: 'p1', title: 'EF' } },
		])
	})

	// Loaded for every parent at once, toMany rows are matched back on their join field.
	it('hands each row its own toMany rows, a select leaving out the join field', async () => {
		const text = await queryEntity(Act, {
			orderBy: { rkey: 'asc' },
			include: { remarks: { select: ['text'] } },
		})
		expect(parse(text).rows.map((r: { remarks: unknown }) => r.remarks)).toEqual([
			[{ id: 'r1', text: 'legs heavy' }],
			[{ id: 'r2', text: 'felt easy' }],
		])
	})
})

describe('entityQuery days', () => {
	it('reads a bare day as the whole day on a datetime', async () => {
		await repo(Ride).insert([
			{ id: 'morning', at: new Date('2026-09-30T06:00:00Z') },
			{ id: 'evening', at: new Date('2026-09-30T18:00:00Z') },
			{ id: 'next', at: new Date('2026-10-01T06:00:00Z') },
		])
		const ids = async (where: Record<string, unknown>) =>
			parse(await queryEntity(Ride, { where, orderBy: { id: 'asc' } })).rows.map(
				(r: { id: string }) => r.id,
			)

		expect(await ids({ at: { $lte: '2026-09-30' } })).toEqual(['evening', 'morning'])
		expect(await ids({ at: { $gt: '2026-09-30' } })).toEqual(['next'])
		expect(await ids({ at: { $gte: '2026-09-30', $lte: '2026-09-30' } })).toEqual([
			'evening',
			'morning',
		])
	})
})

describe('entityQuery dates', () => {
	it('groups the first and last date per group, intact through the group answer', async () => {
		await repo(Workout).insert([
			{ id: 'a', sport: 'run', km: 1, at: new Date('2025-01-01') },
			{ id: 'b', sport: 'run', km: 3, at: new Date('2025-02-01') },
			{ id: 'c', sport: 'ride', km: 10, at: new Date('2025-03-01') },
		])

		const answer = parse(
			await queryEntity(Workout, { groupBy: ['sport'], sum: ['km'], min: ['at'], max: ['at'] }),
		)

		expect(answer.groups.find((g: { sport: string }) => g.sport === 'run')).toEqual({
			sport: 'run',
			$count: 2,
			km: { sum: 4 },
			at: { min: '2025-01-01T00:00:00.000Z', max: '2025-02-01T00:00:00.000Z' },
		})
		expect(await queryEntity(Workout, { sum: ['at'] })).toBe(
			'sum and avg take numeric fields, min and max numeric, date or text fields; not at.',
		)
	})

	// The SQL provider hands a dateOnly back as a Date, which memory never does: only Postgres shows the day kept a day.
	describe('on Postgres', () => {
		onPostgres([Outing])

		it('groups the first and last day and local start per group, a day as a day', async () => {
			await repo(Outing).insert([
				{
					id: 'a',
					sport: 'run',
					day: new Date('2025-01-01'),
					startedAtLocal: '2025-01-01T09:00:00+09:00',
				},
				{
					id: 'b',
					sport: 'run',
					day: new Date('2025-02-01'),
					startedAtLocal: '2025-01-01T08:00:00+01:00',
				},
			])

			const answer = parse(
				await queryEntity(Outing, {
					groupBy: ['sport'],
					min: ['day', 'startedAtLocal'],
					max: ['day', 'startedAtLocal'],
				}),
			)

			expect(answer.groups).toEqual([
				{
					sport: 'run',
					$count: 2,
					day: { min: '2025-01-01', max: '2025-02-01' },
					// Wall-clock order: 08:00 in Paris before 09:00 in Tokyo, though Tokyo's came first in UTC.
					startedAtLocal: { min: '2025-01-01T08:00:00+01:00', max: '2025-01-01T09:00:00+09:00' },
				},
			])
		})
	})

	it('refuses min and max on a field with no order, sum and avg on text', async () => {
		expect(await queryEntity(Outing, { min: ['indoor'] })).toBe(
			'sum and avg take numeric fields, min and max numeric, date or text fields; not indoor.',
		)
		expect(await queryEntity(Outing, { avg: ['startedAtLocal'] })).toBe(
			'sum and avg take numeric fields, min and max numeric, date or text fields; not startedAtLocal.',
		)
	})
})

describe('entityQuery counts', () => {
	beforeEach(async () => {
		configureEntityQuery({
			scope: (entity) => (entity.key === 'eqTickets' ? { ownerId: 'me' } : undefined),
		})
		await repo(Ticket).insert([
			{ id: 't1', ownerId: 'me', title: 'old' },
			{ id: 't2', ownerId: 'me', title: 'old' },
			{ id: 't3', ownerId: 'me', title: 'new' },
			{ id: 't4', ownerId: 'other', title: 'new' },
		])
	})
	afterEach(() => configureEntityQuery())

	// The root failure of a real coaching session: a filtered count read as the whole story, so a month's window hid four years.
	it("says how many rows the caller's own filter hid", async () => {
		const narrowed = parse(await queryEntity(Ticket, { where: { title: 'new' } }))

		expect(narrowed).toMatchObject({ count: 1, countInScope: 3 })
	})

	it('stays quiet when nothing was hidden, or the where names whose rows or which row', async () => {
		for (const where of [undefined, { ownerId: 'me' }, { id: 't1' }])
			expect(parse(await queryEntity(Ticket, { where }))).not.toHaveProperty('countInScope')
	})

	it('counts every match past the limit, and only then', async () => {
		const capped = parse(await queryEntity(Ticket, { limit: 2 }))
		const whole = parse(await queryEntity(Ticket, { limit: 3 }))

		expect(capped).toMatchObject({ count: 2, truncated: true, total: 3 })
		expect(whole).toMatchObject({ count: 3, truncated: false })
		expect(whole).not.toHaveProperty('total')
	})
})

describe('entityQuery values', () => {
	it('refuses by name a value its field cannot read, before any row matches', async () => {
		expect(await queryEntity(Ticket, { where: { hours: { $gte: 'ten' } } })).toBe(
			'hours: "ten" is not a number.',
		)
		expect(await queryEntity(Ride, { where: { at: { $gte: 'last week' } } })).toBe(
			'at: "last week" is not a date (YYYY-MM-DD or ISO).',
		)
		expect(await queryEntity(Ticket, { where: { hours: { $in: 3 } } })).toBe(
			'hours: $in takes a list.',
		)
		expect(await queryEntity(Ticket, { where: { $or: ['x'] } as never })).toBe(
			'$or takes a list of wheres: [{ .. }, { .. }].',
		)
	})
})

describe('entityQuery order', () => {
	it('sorts by the field of the default order, unread, and still refuses any other', async () => {
		await repo(Run).insert([
			{ id: 'r1', km: 5, at: 1 },
			{ id: 'r2', km: 8, at: 2 },
		])

		const answer = parse(await queryEntity(Run, { select: ['km'], orderBy: { at: 'asc' } }))

		expect(answer.rows).toEqual([
			{ id: 'r1', km: 5 },
			{ id: 'r2', km: 8 },
		])
		expect(await queryEntity(Run, { orderBy: { pace: 'asc' } })).toContain(
			'Unknown eqRuns field(s): pace',
		)
	})
})

// Postgres orders a SQL field by its select alias: left out of the select, it named a column the query never produced.
describe('entityQuery order on Postgres', () => {
	onPostgres([Trip, Split, Stage])
	beforeEach(async () => {
		await repo(Stage).insert([
			{ id: 'b', name: 'second', at: 2 },
			{ id: 'a', name: 'first', at: 1 },
		])
		await repo(Trip).insert([
			{ id: 'b', name: 'second', at: 2 },
			{ id: 'a', name: 'first', at: 1 },
		])
		await repo(Split).insert([
			{ id: 's1', tripId: 'a', firstHr: 150, lastHr: 160 },
			{ id: 's2', tripId: 'a', firstHr: 150, lastHr: 180 },
		])
	})

	it('orders by an unselected SQL field, each row keeping what select named', async () => {
		const answer = parse(await queryEntity(Trip, { select: ['name'], orderBy: { atLocal: 'asc' } }))

		expect(answer.rows).toEqual([
			{ id: 'a', name: 'first' },
			{ id: 'b', name: 'second' },
		])
	})

	it('reads an entity whose default order is an unselected SQL field', async () => {
		const answer = parse(await queryEntity(Stage, { select: ['name'] }))

		expect(answer.rows).toEqual([
			{ id: 'a', name: 'first' },
			{ id: 'b', name: 'second' },
		])
	})

	it("orders a toMany's rows by an unselected SQL field", async () => {
		const text = await queryEntity(Trip, {
			where: { id: 'a' },
			select: ['name'],
			include: { splits: { select: ['firstHr'], orderBy: { hrDrift: 'desc' } } },
		})

		expect(parse(text).rows[0].splits).toEqual([
			{ id: 's2', firstHr: 150 },
			{ id: 's1', firstHr: 150 },
		])
	})
})

describe('entityQuery computed fields on Postgres', () => {
	onPostgres([Crew, Badge])
	beforeEach(async () => {
		await repo(Crew).insert([{ id: 'c1' }])
		await repo(Badge).insert([
			{ id: 'b1', crewId: 'c1', level: 1 },
			{ id: 'b2', crewId: 'c1', level: 2 },
		])
	})

	it('reads a field computed after the read', async () => {
		const answer = parse(await queryEntity(Badge, { select: ['label'], orderBy: { level: 'asc' } }))
		expect(answer.rows).toEqual([
			{ id: 'b1', label: 'level 1' },
			{ id: 'b2', label: 'level 2' },
		])
	})

	it('refuses a where, a sort, a group or an aggregate on it, naming the field', async () => {
		const refused =
			'label: computed after the read, so no where, orderBy, groupBy or aggregate reaches it; select it to read it.'
		expect(await queryEntity(Badge, { where: { label: 'level 1' } })).toBe(refused)
		expect(
			await queryEntity(Badge, { where: { $or: [{ level: 1 }, { label: { $ne: null } }] } }),
		).toBe(refused)
		expect(await queryEntity(Badge, { orderBy: { label: 'asc' } })).toBe(refused)
		expect(await queryEntity(Badge, { groupBy: ['label'] })).toBe(refused)
		expect(await queryEntity(Badge, { min: ['label'] })).toBe(refused)
		expect(await queryEntity(Crew, { include: { badges: { where: { label: 'level 2' } } } })).toBe(
			`include badges: ${refused}`,
		)
		expect(await queryEntity(Crew, { include: { badges: { orderBy: { label: 'desc' } } } })).toBe(
			`include badges: ${refused}`,
		)
	})
})

describe('entityQuery tokens', () => {
	beforeEach(async () => {
		await repo(Person).insert([{ id: 'p1', name: 'Ada' }])
		await repo(Ticket).insert([
			{ id: 't1', title: 'first', hours: 1.5, priority: Priority.high, projectId: 'pr1' },
			{ id: 't2', title: '', hours: 0, priority: null },
		])
		await repo(Comment).insert([{ id: 'c1', ticketId: 't1', ownerId: 'p1', body: 'a' }])
	})

	it('answers raw JSON: numbers, value-list ids with a legend for what an id does not say', async () => {
		const answer = parse(
			await queryEntity(Ticket, { select: ['title', 'hours', 'priority', 'archived'] }),
		)
		expect(answer).toEqual({
			count: 2,
			truncated: false,
			legend: { priority: { high: 'Urgent' } },
			rows: [
				{ id: 't1', title: 'first', hours: 1.5, priority: 'high', archived: false },
				{ id: 't2', hours: 0, archived: false },
			],
		})
	})

	it('carries data only: no legend when no caption says more than its id', async () => {
		const answer = parse(await queryEntity(Ticket, { where: { id: 't1' }, select: ['title'] }))
		expect(answer).toEqual({ count: 1, truncated: false, rows: [{ id: 't1', title: 'first' }] })
	})

	it('drops a toOne that is not there like any blank, the rule said once in querySyntax', async () => {
		await repo(Comment).update('c1', { body: 'tagged' })
		const answer = parse(
			await queryEntity(Ticket, { where: { id: 't1' }, include: { comments: true, project: true } }),
		)
		expect(answer.rows[0]).toEqual({
			id: 't1',
			comments: [
				{
					id: 'c1',
					ticketId: 't1',
					ownerId: 'p1',
					body: 'tagged',
					hidden: false,
					author: { id: 'p1', name: 'Ada' },
				},
			],
		})
		expect(Object.keys(answer)).toEqual(['count', 'truncated', 'rows'])
		expect(querySyntax).toContain('a selected field missing from a row is null or empty there')
	})

	it('groups as raw JSON too, capped and said so', async () => {
		const answer = parse(
			await queryEntity(Ticket, {
				groupBy: ['priority'],
				sum: ['hours'],
				limit: 1,
				// The tie breaks on priority: NULL sorts lowest, so last on desc.
				orderBy: { $count: 'desc', priority: 'desc' },
			}),
		)
		expect(answer.truncated).toBe(true)
		expect(answer.groups).toHaveLength(1)
		expect(answer.groups[0]).toEqual({ priority: 'high', $count: 1, hours: { sum: 1.5 } })
	})

	it('returns a year of weeks whole: groups default to the row cap, not the row default', async () => {
		await repo(Run).insert(Array.from({ length: 60 }, (_, i) => ({ id: `w${i}`, km: i, at: i })))
		const answer = parse(await queryEntity(Run, { groupBy: ['id'] }))
		expect(answer.groups.length).toBeGreaterThanOrEqual(60)
		expect(answer.truncated).toBeFalsy()
	})

	it('refuses to group by a json field, naming why', async () => {
		expect(await queryEntity(Comment, { groupBy: ['attachments'] })).toContain(
			'a json field has no groups',
		)
	})

	it('keeps a json field out of where and orderBy, at the root and in an include, its presence aside', async () => {
		const filters =
			'attachments: a json field filters only by null or { $ne: null }; select it to read it.'
		const sorts = 'orderBy attachments: a json field has no order; sort by another field.'
		expect(await queryEntity(Comment, { where: { attachments: { $contains: 'log' } } })).toBe(filters)
		expect(await queryEntity(Comment, { orderBy: { attachments: 'asc' } })).toBe(sorts)
		expect(
			await queryEntity(Ticket, { include: { comments: { where: { attachments: ['x'] } } } }),
		).toBe(`include comments: ${filters}`)
		expect(
			await queryEntity(Ticket, { include: { comments: { orderBy: { attachments: 'desc' } } } }),
		).toBe(`include comments: ${sorts}`)
		expect(ids(await queryEntity(Comment, { where: { attachments: { $ne: null } } }))).toEqual(['c1'])
	})

	it('indexes the names on one line: fields with their value ids, relations with their rows fields', () => {
		expect(index(Ticket)).toBe(
			'id ownerId title archived hours priority vaultId projectId | relations: comments[](id ownerId body hidden attachments) project(name ownerId leadId)',
		)
		expect(queryDataTool([Ticket]).description).toContain('priority(low|high)')
	})

	it('names a relation whose entity the tool lists on its own, without its fields again', () => {
		const { description } = queryDataTool([Ticket, Comment])
		expect(description).toContain('relations: comments[] project(')
	})
})

describe('entityQuery tool', () => {
	const entities = [Ticket, Comment, Vault, Person]
	beforeEach(async () => {
		await repo(Ticket).insert([{ id: 't1', title: 'first' }])
		await repo(Comment).insert([{ id: 'c1', ticketId: 't1', body: 'a' }])
	})

	it('builds one tool: an entity enum, each value list once, an index line per entity', async () => {
		const tool = queryDataTool(entities)
		expect(tool.name).toBe('query_data')
		expect(tool.inputSchema.properties!.entity).toEqual({
			enum: ['eqTickets', 'eqComments', 'eqPeople'],
		})
		expect(tool.inputSchema.required).toEqual(['entity'])
		expect(tool.description.split('\n').filter((line) => !line.startsWith('  '))).toEqual([
			'Values, for every field so named: priority(low|high)',
			'eqTickets',
			'eqComments',
			'eqPeople',
		])
		expect(ids(asText(await tool.answer({ entity: 'eqTickets', select: ['title'] })))).toEqual(['t1'])
	})

	it('answers as data, the error apart, for a host that wraps the answer', async () => {
		expect(await answerEntity(Ticket, { select: ['title'] })).toEqual({
			count: 1,
			truncated: false,
			rows: [{ id: 't1', title: 'first' }],
		})
		expect(await answerEntity(Ticket, { limit: 0 })).toEqual({
			error: 'limit must be a whole number from 1 to 200.',
		})
		const tool = queryDataTool(entities)
		expect(await tool.answer({ entity: 'eqTickets', groupBy: ['title'] })).toMatchObject({
			groups: [{ title: 'first', $count: 1 }],
		})
		expect(await tool.answer('nope')).toEqual({
			error: 'entity must be one of eqTickets, eqComments, eqPeople.',
		})
		expect(await tool.answer({ entity: 'eqVaults' })).toEqual({
			error: 'entity must be one of eqTickets, eqComments, eqPeople.',
		})
	})

	it('keeps its schema to shapes: what they mean is said once, in querySyntax', () => {
		const { inputSchema } = queryDataTool(entities)
		expect(JSON.stringify(inputSchema)).not.toContain('"description":')
		expect(querySyntax).toContain('select: Fields to return; without select a row carries')
		expect(querySyntax).toContain('include: Related rows, one level')
	})

	it('builds the same bytes twice, so a client can cache the list', () => {
		const list = () => JSON.stringify(queryDataTool(entities))
		expect(list()).toBe(list())
	})
})

describe('entityQuery operators', () => {
	beforeEach(async () => {
		await repo(Ticket).insert([
			{ id: 't1', title: 'a', hours: 1, priority: Priority.low },
			{ id: 't2', title: 'b', hours: 2, priority: Priority.high },
			{ id: 't3', title: 'c', hours: 0, priority: null },
		])
		await repo(Comment).insert([{ id: 'c1', ticketId: 't1', body: 'x' }])
	})

	it('reads { $eq: value } as the value, which remult alone would compare to the object', async () => {
		expect(ids(await queryEntity(Ticket, { where: { priority: { $eq: 'high' } } }))).toEqual(['t2'])
		expect(ids(await queryEntity(Ticket, { where: { priority: { $eq: null } } }))).toEqual(['t3'])
		expect(ids(await queryEntity(Ticket, { where: { hours: { $eq: 0 } } }))).toEqual(['t3'])
		expect(
			ids(await queryEntity(Ticket, { where: { $or: [{ title: { $eq: 'a' } }, { hours: 2 }] } })),
		).toEqual(['t1', 't2'])
	})

	it('refuses an operator remult would read as a value or skip, naming those it takes', async () => {
		const known =
			'use $eq | $ne | $gt | $gte | $lt | $lte | $in | $nin | $contains | $notContains | $startsWith | $endsWith.'
		expect(await queryEntity(Ticket, { where: { title: { $regex: 'a' } } })).toBe(
			`title: $regex is not an operator; ${known}`,
		)
		expect(await queryEntity(Ticket, { where: { title: { $eq: 'a', $ne: 'b' } } })).toBe(
			'title: $eq stands alone, beside no other operator.',
		)
		expect(await queryEntity(Ticket, { where: { $or: { title: 'a' } } })).toBe(
			'$or takes a list of wheres.',
		)
		expect(
			await queryEntity(Ticket, { include: { comments: { where: { body: { $like: 'x' } } } } }),
		).toBe(`include comments: body: $like is not an operator; ${known}`)
	})

	// Unwrapped, an object under $eq reached remult as operators never checked, and a list as its $in.
	it('refuses an object or a list under $eq', async () => {
		const refused = 'title: $eq takes a value, never an object or a list (any of a list is $in).'
		expect(await queryEntity(Ticket, { where: { title: { $eq: { $nin: ['x'] } } } })).toBe(refused)
		expect(await queryEntity(Ticket, { where: { title: { $eq: ['a', 'b'] } } })).toBe(refused)
	})

	it('refuses an argument it does not read, naming the near miss', async () => {
		const valid = 'use where, select, groupBy, sum, avg, min, max, orderBy, limit, include, args.'
		expect(await queryEntity(Ticket, { groupby: ['title'] } as never)).toBe(
			`groupby (did you mean groupBy?) is not an argument; ${valid}`,
		)
		expect(await queryEntity(Ticket, { offset: 50 } as never)).toBe(
			`offset is not an argument; ${valid}`,
		)
		expect(await queryEntity(Ticket, { count: true } as never)).toBe(
			'count is not an argument: groupBy, or sum/avg/min/max without it, returns $count; a truncated row answer carries total.',
		)
	})

	it('takes $nin and the text operators remult knows', async () => {
		expect(ids(await queryEntity(Ticket, { where: { hours: { $nin: [2] } } }))).toEqual(['t1', 't3'])
		expect(ids(await queryEntity(Ticket, { where: { title: { $startsWith: 'b' } } }))).toEqual(['t2'])
	})
})

// Declares what a read of it accepts; its computed field reads the values back as remult hands them over.
@Entity('eqDiaries', {
	id: 'id',
	ai: {
		defaultFields: ['id', 'seen'],
		args: v.strictObject({ depth: v.optional(v.pipe(v.number(), v.minValue(0))) }),
	},
} as never)
class Diary {
	@Fields.string() id = ''
	@Fields.string({ serverExpression: () => JSON.stringify(remult.context.queryArgs ?? null) })
	seen = ''
}

describe('args', () => {
	beforeEach(async () => {
		remult.dataProvider = new InMemoryDataProvider()
		remult.context.queryArgs = undefined
		loginAs('d1')
		await repo(Diary).insert({ id: 'a' })
		await repo(Note).insert({ id: 'n' })
	})

	const seen = async (query: Parameters<typeof answerEntity>[1]) =>
		parse(await queryEntity(Diary, query)).rows[0].seen

	it('hands a declared argument to what the read computes', async () => {
		expect(await seen({ args: { depth: 2 } })).toBe('{"depth":2}')
	})

	it('leaves nothing behind for the read after it', async () => {
		await seen({ args: { depth: 2 } })
		expect(await seen({})).toBe('null')
	})

	it('refuses args on an entity that declares none, rather than ignoring them', async () => {
		expect(await queryEntity(Note, { args: { depth: 2 } })).toBe('eqNotes takes no args.')
	})

	it('refuses a value or a key the entity does not take, by name', async () => {
		expect(await queryEntity(Diary, { args: { depth: -1 } })).toMatch(/^args depth: /)
		expect(await queryEntity(Diary, { args: { deep: 1 } })).toMatch(/^args deep: /)
		expect(await queryEntity(Diary, { args: 2 as never })).toBe('args must be an object.')
	})

	// Groups read columns: nothing computed runs, so args would be obeyed by no one.
	it('refuses args beside a groupBy', async () => {
		expect(await queryEntity(Diary, { args: { depth: 2 }, groupBy: ['id'] })).toBe(
			'args reach the rows a read computes, never its groups: ask for one of them.',
		)
	})
})
