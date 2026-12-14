import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import {
	Entity,
	Field,
	Fields,
	Filter,
	InMemoryDataProvider,
	Relations,
	Remult,
	ValueListFieldType,
	remult,
	repo,
	type EntityFilter,
} from 'remult'

import { BaseEnum } from '../../core/BaseEnum.js'
import type { BaseEnumOptions } from '../../core/BaseEnum.js'
import { FF_Entity } from '../../core/FF_Entity.js'
import { FF_Filter } from '../../core/FF_Filter.js'
import {
	changedKeys,
	clauseOf,
	datePresets,
	enumFilter,
	enumValuesOf,
	filterFieldsOf,
	isOn,
	keyStateOf,
	loadOptions,
	nextKeyValue,
	paramOf,
	searchClause,
	slotNeed,
	soundPrefs,
	summaryOf,
	valuesFromParams,
	valuesOf,
	viewOf,
	withNames,
} from './filterModel.js'
import type { FilterField, FilterValue } from './filterModel.js'
import { BUILTIN_GRID_MESSAGES } from './gridMessages.js'

@ValueListFieldType()
class TicketStatus extends BaseEnum<TestTicket> {
	static OPEN = new TicketStatus('OPEN', { caption: 'Open' })
	static DONE = new TicketStatus('DONE', { caption: 'Done' })
	static LATE = new TicketStatus('LATE', {
		caption: 'Late',
		where: { qty: { $gt: 100 } },
	})

	constructor(id: string, o?: BaseEnumOptions<TestTicket>) {
		super(id, o)
	}
}

@Entity<TestSite>('filter_model_test_sites', { allowApiCrud: true })
class TestSite {
	@Fields.integer()
	id = 0

	@Fields.string()
	name = ''
}

@Entity<TestTicket>('filter_model_test_tickets', { allowApiCrud: true })
class TestTicket {
	@Fields.id()
	id = ''

	@Field(() => TicketStatus)
	status = TicketStatus.OPEN

	@Fields.string()
	label = ''

	@Fields.integer()
	siteId = 0

	@Relations.toOne<TestTicket, TestSite>(() => TestSite, { field: 'siteId' })
	site?: TestSite

	@Fields.boolean()
	active = false

	@Fields.integer()
	qty = 0

	@Fields.date()
	due = new Date(0)

	@Fields.dateOnly()
	endOn = new Date(0)
}

@Entity<TestPair>('filter_model_test_pairs', { allowApiCrud: true })
class TestPair {
	@Fields.id()
	id = ''

	@Fields.integer({ caption: 'Size' })
	small = 0

	@Fields.integer({ caption: 'Size' })
	large = 0
}

@Entity<TestNote>('filter_model_test_notes', { allowApiCrud: true })
class TestNote {
	@Fields.id()
	id = ''

	@Fields.string()
	title = ''

	@Fields.integer()
	rank = 0

	@Fields.integer({ allowNull: true })
	weight: number | null = null

	@Fields.string({ includeInApi: false })
	secret = ''

	@Fields.string({ includeInApi: false })
	code = ''

	@Fields.json<TestNote, string[]>({
		inputType: 'selectArrayEnum',
		valueConverter: { values: [TicketStatus.OPEN, TicketStatus.DONE] } as never,
	})
	tags: string[] = []

	@Fields.json<TestNote, TicketStatus[]>({ valueTypeArray: TicketStatus as never })
	states: TicketStatus[] = []

	@Fields.json<TestNote, TicketStatus[]>({ valueTypeArray: TicketStatus as never })
	marks: TicketStatus[] = []

	static statesFilter = (ids: string[]) => ({ title: { $in: ids } })
	static titleFilter = (search: string) => ({ title: { $contains: `^${search}` } })
	static codeFilter = (search: string) => ({ title: { $contains: search } })
	static tagsFilter = (ids: string[]) => ({ title: { $in: ids } })
}

const ME = 'me'

@FF_Entity<TestChore>('filter_model_test_chores', {
	allowApiCrud: true,
	filters: {
		// nobody's chores are on the "no" side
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
			where: (ids: string[]) =>
				({ $or: ids.map((id) => ({ [`${id}Id`]: ME })) }) as EntityFilter<TestChore>,
		},
		done: { caption: 'Finished', where: (on) => ({ done: on }) },
	},
})
class TestChore {
	@Fields.id() id = ''
	@Fields.string({ allowNull: true }) ownerId: string | null = null
	@Fields.string({ allowNull: true }) reviewerId: string | null = null
	@Fields.boolean() done = false
	@Fields.boolean() urgent = false

	// the older way: a computed boolean with its own filter
	@Fields.boolean<TestChore>({ serverExpression: (c) => c.ownerId === ME })
	isMine = false
	static isMineFilter = Filter.createCustom<TestChore, boolean>(async (on) =>
		on ? { ownerId: ME } : { $or: [{ ownerId: { $ne: ME } }, { ownerId: null }] },
	)
}

const fields = filterFieldsOf(
	repo(TestTicket),
	['status', 'site', 'active', 'qty', 'due', 'label'].map((key) => ({
		field: repo(TestTicket).fields.find(key),
	})),
	[],
)
const by = (key: string) => fields.find((f) => f.key === key) as FilterField
const where = (key: string, v: FilterValue | undefined) => clauseOf(TestTicket, by(key), v)
const pick = (...ids: (string | number | null)[]) => ({
	set: ids.map((id) => ({ id, caption: String(id) })),
})
const params = (q: string) => new URLSearchParams(q)

describe('filterFieldsOf', () => {
	it('should map each declared field to its kind', () => {
		expect(fields.map((f) => [f.key, f.kind])).toEqual([
			['status', 'enum'],
			['site', 'relation'],
			['active', 'boolean'],
			['qty', 'number'],
			['due', 'date'],
			['label', 'text'],
		])
	})

	it('should skip text and relation columns unless declared, since search covers them', () => {
		const f = filterFieldsOf(
			repo(TestTicket),
			[],
			[
				repo(TestTicket).fields.find('label'),
				repo(TestTicket).fields.find('site'),
				repo(TestTicket).fields.find('qty'),
			],
		)
		expect(f.map((x) => x.key)).toEqual(['qty'])
	})

	it('should offer no filter on a field the caller cannot read, unless the entity says how', () => {
		const f = repo(TestNote).fields
		const offered = filterFieldsOf(repo(TestNote), [{ field: f.secret }, { field: f.code }], [])
		expect(offered.map((x) => x.key)).toEqual(['code'])
	})

	it('should take a list of enum values as one filter that gets every picked id', () => {
		const [tags] = filterFieldsOf(repo(TestNote), [{ field: repo(TestNote).fields.tags }], [])
		expect([tags.kind, tags.multi]).toEqual(['enum', true])
		expect(clauseOf(TestNote, tags, pick('OPEN', 'DONE'))).toEqual(
			TestNote.tagsFilter(['OPEN', 'DONE']),
		)
	})

	it('should read the values of a list from valueTypeArray, and offer it once the entity says how', () => {
		const f = repo(TestNote).fields
		const offered = filterFieldsOf(repo(TestNote), [{ field: f.states }, { field: f.marks }], [])
		expect(offered.map((x) => [x.key, x.kind, x.multi])).toEqual([['states', 'enum', true]])
		expect(enumValuesOf(f.states).map((v) => v.id)).toEqual(['OPEN', 'DONE', 'LATE'])
		expect(valuesFromParams(offered, params('states=DONE,NOPE')).states?.set).toEqual([
			{ id: 'DONE', caption: 'Done' },
		])
		expect(clauseOf(TestNote, offered[0], pick('OPEN', 'DONE'))).toEqual(
			TestNote.statesFilter(['OPEN', 'DONE']),
		)
	})

	it('filterFieldsOf labels a duplicate name with the English kind word', () => {
		const f = filterFieldsOf(
			repo(TestPair),
			[{ field: repo(TestPair).fields.find('small') }, { field: repo(TestPair).fields.find('large') }],
			[],
		)
		expect(f.map((x) => x.label)).toEqual(['Size', 'Size (value)'])
	})

	it('should say the kind word through the messages it is given', () => {
		const f = filterFieldsOf(
			repo(TestPair),
			[{ field: repo(TestPair).fields.find('small') }, { field: repo(TestPair).fields.find('large') }],
			[],
			{ ...BUILTIN_GRID_MESSAGES, kindValue: 'amount' },
		)
		expect(f.map((x) => x.label)).toEqual(['Size', 'Size (amount)'])
	})
})

describe('valuesFromParams', () => {
	it('should read one or several enum ids and ignore unknown ones', () => {
		const v = valuesFromParams(fields, params('status=OPEN,NOPE,DONE'))
		expect(v.status?.set?.map((p) => [p.id, p.caption])).toEqual([
			['OPEN', 'Open'],
			['DONE', 'Done'],
		])
	})

	it('should leave a filter off when no enum id is known', () => {
		expect(valuesFromParams(fields, params('status=NOPE'))).toEqual({})
	})

	it('should read a relation id as a number with a placeholder caption, and null as nobody', () => {
		const v = valuesFromParams(fields, params('site=12,null'))
		expect(v.site?.set).toEqual([
			{ id: 12, caption: '…' },
			{ id: null, caption: '-' },
		])
	})

	it('should read an id written twice as one pick', () => {
		expect(valuesFromParams(fields, params('site=12,12')).site?.set).toEqual([
			{ id: 12, caption: '…' },
		])
	})

	it('should keep only true / false for a boolean and ignore params matching no field', () => {
		const v = valuesFromParams(fields, params('active=true,maybe&other=1'))
		expect(v).toEqual({ active: { set: [{ id: 'true', caption: 'Yes' }] } })
	})

	it('should hold an empty value as an explicit none, and leave an absent key out', () => {
		const v = valuesFromParams(fields, params('status=&site=&active=&qty='))
		expect(v).toStrictEqual({ status: undefined, site: undefined, active: undefined, qty: undefined })
	})
})

describe('paramOf', () => {
	it('should say enum, relation and boolean picks as a link reads them', () => {
		expect(paramOf(by('status'), pick('OPEN', 'DONE'))).toBe('OPEN,DONE')
		expect(paramOf(by('site'), pick(12, null))).toBe('12,null')
		expect(paramOf(by('active'), pick('true'))).toBe('true')
		expect(paramOf(by('active'), pick('false', 'true'))).toBe('true,false')
	})

	it('should say nothing for a range or a text', () => {
		expect(paramOf(by('qty'), { min: 1, max: 3 })).toBeUndefined()
		expect(paramOf(by('due'), { from: '2026-01-01' })).toBeUndefined()
		expect(paramOf(by('label'), { text: 'x' })).toBeUndefined()
	})

	it('should be read back by valuesFromParams as the same picks', () => {
		const values = {
			status: pick('OPEN', 'DONE'),
			site: pick(12, null),
			active: pick('false'),
		}
		const q = new URLSearchParams()
		for (const [key, v] of Object.entries(values)) q.set(key, paramOf(by(key), v)!)
		const back = valuesFromParams(fields, q)
		expect(changedKeys(back, values)).toEqual([])
	})
})

describe('clauseOf', () => {
	it('should filter an enum by its value, or by its own where', () => {
		expect(where('status', pick('OPEN'))).toEqual({ status: TicketStatus.OPEN })
		expect(where('status', pick('LATE'))).toEqual({ qty: { $gt: 100 } })
	})

	it('should or several enum picks together', () => {
		expect(where('status', pick('OPEN', 'DONE'))).toEqual({
			$or: [{ status: TicketStatus.OPEN }, { status: TicketStatus.DONE }],
		})
	})

	it('should filter a relation on its foreign key, with nobody as null', () => {
		expect(where('site', pick(1, 2))).toEqual({ siteId: [1, 2] })
		expect(where('site', pick(1, null))).toEqual({ $or: [{ siteId: [1] }, { siteId: null }] })
		expect(where('site', pick(null))).toEqual({ siteId: null })
	})

	it('should filter a boolean, and nothing when both are ticked', () => {
		expect(where('active', pick('false'))).toEqual({ active: false })
		expect(where('active', pick('true', 'false'))).toBeUndefined()
	})

	it('should build a number range with open ends', () => {
		expect(where('qty', { min: 0, max: 5 })).toEqual({ qty: { $gte: 0, $lte: 5 } })
		expect(where('qty', { max: 5 })).toEqual({ qty: { $lte: 5 } })
	})

	it('should build a text contains', () => {
		expect(where('label', { text: 'abc' })).toEqual({ label: { $contains: 'abc' } })
	})

	it('should build no clause for an empty value', () => {
		expect(where('status', { set: [] })).toBeUndefined()
		expect(where('label', { text: '' })).toBeUndefined()
		expect(where('qty', undefined)).toBeUndefined()
	})

	it('should keep the whole last day of a range on a date with a time', () => {
		expect(where('due', { from: '2026-03-01', to: '2026-03-31' })).toEqual({
			due: { $gte: new Date(2026, 2, 1), $lt: new Date(2026, 3, 1) },
		})
	})

	it('should include the last day itself on a date without time', () => {
		const [endOn] = filterFieldsOf(
			repo(TestTicket),
			[{ field: repo(TestTicket).fields.find('endOn') }],
			[],
		)
		const clause = clauseOf(TestTicket, endOn, { from: '2026-03-01', to: '2026-03-31' }) as {
			endOn: { $gte: Date; $lte: Date }
		}
		expect(Object.keys(clause.endOn)).toEqual(['$gte', '$lte'])
		expect(repo(TestTicket).fields.endOn.valueConverter.toJson(clause.endOn.$lte)).toBe('2026-03-31')
	})
})

describe('searchClause', () => {
	it('searchClause uses the entity static <key>Filter when there is one', () => {
		const f = repo(TestNote).fields
		const clause = searchClause(TestNote, [f.title, f.rank], 'ab') as { $or: unknown[] }
		expect(clause.$or).toEqual([TestNote.titleFilter('ab'), { rank: [] }])
	})

	it('should look for a number only when a number is typed', async () => {
		const notes = new Remult(new InMemoryDataProvider()).repo(TestNote)
		await notes.insert([
			{ title: 'a', weight: null },
			{ title: 'b', weight: 3 },
		])
		const found = async (search: string) => {
			const where = searchClause(TestNote, [notes.fields.weight], search)
			// through json too, as the API reads it
			const sent = Filter.entityFilterFromJson(
				notes.metadata,
				JSON.parse(JSON.stringify(Filter.entityFilterToJson(notes.metadata, where))),
			)
			return [await notes.count(where), await notes.count(sent)]
		}
		expect(await found('3')).toEqual([1, 1])
		expect(await found('ab')).toEqual([0, 0])
	})

	it('should look for every word in a field that has no filter of its own', () => {
		const label = repo(TestTicket).fields.label
		const clause = searchClause(TestTicket, [label], 'a b') as { $or: unknown[] }
		expect(clause.$or).toEqual([FF_Filter.containsWords([label], 'a b')])
	})
})

describe('withNames', () => {
	const asked = valuesFromParams(fields, params('site=12,13'))
	const named = { site: pick(12, 13) }

	it('should give a link pick its name once read', () => {
		expect(withNames(asked, named).site?.set?.map((p) => p.caption)).toEqual(['12', '13'])
	})

	it('should not bring back a pick the user removed meanwhile', () => {
		expect(withNames({}, named)).toEqual({})
		const one = { site: { set: asked.site?.set?.slice(0, 1) } }
		expect(withNames(one, named).site?.set?.map((p) => p.id)).toEqual([12])
	})
})

describe('isOn', () => {
	it('should count empty values as off, and a zero bound as on', () => {
		expect(isOn(undefined)).toBe(false)
		expect(isOn({})).toBe(false)
		expect(isOn({ set: [], text: '', from: '' })).toBe(false)
		expect(isOn({ min: 0 })).toBe(true)
		expect(isOn(pick('OPEN'))).toBe(true)
	})
})

describe('date presets', () => {
	beforeEach(() => {
		vi.useFakeTimers()
		vi.setSystemTime(new Date('2026-03-31T10:00:00Z'))
	})
	afterEach(() => vi.useRealTimers())

	const range = (id: string) =>
		datePresets()
			.find((p) => p.id === id)!
			.range()

	it('should resolve each preset against today', () => {
		expect(range('past')).toEqual({ to: '2026-03-30' })
		expect(range('d30')).toEqual({ from: '2026-03-31', to: '2026-04-30' })
		expect(range('year')).toEqual({ from: '2026-01-01', to: '2026-12-31' })
	})

	it('should end a month shift on the last day of a shorter month', () => {
		// June has 30 days: the 31st plus 3 months must not roll over to July
		expect(range('m3')).toEqual({ from: '2026-03-31', to: '2026-06-30' })
	})

	it('should give a view preset today days in valuesOf', () => {
		const v = valuesOf(fields, { due: { preset: 'past' } })
		expect(v.due).toEqual({ preset: 'past', to: '2026-03-30' })
	})

	it('should name each preset in English by default', () => {
		expect(datePresets().map((p) => p.label)).toEqual([
			'Past',
			'Next 30 days',
			'Next 3 months',
			'This year',
		])
	})
})

describe('summaryOf', () => {
	const due = () => by('due')
	const qty = () => by('qty')

	it('should write a range of days in the locale it is given', () => {
		const v = { from: '2026-03-01', to: '2026-03-31' }
		expect(summaryOf(due(), v)?.text).toBe('03/01/26 - 03/31/26')
		expect(summaryOf(due(), v, BUILTIN_GRID_MESSAGES, 'fr')?.text).toBe('01/03/26 - 31/03/26')
	})

	it('should say an open end of a range in English by default', () => {
		expect(summaryOf(due(), { from: '2026-03-01' })?.text).toBe('from 03/01/26')
		expect(summaryOf(due(), { to: '2026-03-31' })?.text).toBe('until 03/31/26')
	})

	it('should name a preset', () => {
		const year = { preset: 'year', from: '2026-01-01', to: '2026-12-31' }
		expect(summaryOf(due(), year)?.text).toBe('This year')
	})

	it('should write a number in the locale it is given', () => {
		expect(summaryOf(qty(), { min: 1500 })?.text).toBe('≥ 1,500')
		expect(summaryOf(qty(), { min: 1500, max: 2500 }, BUILTIN_GRID_MESSAGES, 'de')?.text).toBe(
			'1.500 - 2.500',
		)
	})
})

describe('valuesOf', () => {
	it('should resolve declared enum ids to the same shape the UI produces', () => {
		const fromView = valuesOf(fields, { status: { set: [{ id: 'DONE', caption: '' }] } })
		expect(fromView.status).toEqual(enumFilter(TestTicket, 'status', ['DONE']))
	})

	it('should drop off values and copy the others', () => {
		const set = [{ id: 1, caption: 'Site A' }]
		const out = valuesOf(fields, { site: { set }, qty: {}, label: { text: '' } })
		expect(Object.keys(out)).toEqual(['site'])
		expect(out.site?.set).toEqual(set)
		expect(out.site?.set).not.toBe(set)
	})

	it('should drop what does not parse in a stored value, and a pick written twice', () => {
		const a = { id: 1, caption: 'A' }
		const out = valuesOf(fields, {
			due: { from: 'garbage', to: '2026-01-31' },
			qty: { min: 'x' as never, max: 5 },
			site: { set: [a, a, 'junk' as never] },
			label: 3 as never,
			active: { set: 'junk' as never },
		})
		expect(out).toEqual({ due: { to: '2026-01-31' }, qty: { max: 5 }, site: { set: [a] } })
	})
})

describe('soundPrefs', () => {
	it('should keep only what has the shape of pins and views', () => {
		expect(soundPrefs('x')).toEqual({})
		expect(soundPrefs({ pinned: 3, views: {} })).toEqual({})
		const mine = { id: 'u1', name: 'Mine', values: { qty: { max: 5 } } }
		expect(
			soundPrefs({
				pinned: ['qty', 1],
				views: [{ ...mine, search: 3, where: { qty: 1 } }, { id: 1, name: 'No id' }, null],
			}),
		).toEqual({ pinned: ['qty'], views: [mine] })
	})
})

describe('enumFilter', () => {
	it('should pick the values by id, in declaration order, ignoring unknown ids', () => {
		expect(enumFilter(TestTicket, 'status', ['DONE', 'NOPE', 'OPEN']).set.map((p) => p.id)).toEqual([
			'OPEN',
			'DONE',
		])
	})
})

describe('changedKeys', () => {
	it('should report nothing for equal values, whatever the order of picked ids', () => {
		expect(changedKeys({ site: pick(1, 2) }, { site: pick(2, 1) })).toEqual([])
	})

	it('should treat off values as absent', () => {
		expect(changedKeys({ label: { text: '' }, qty: undefined }, {})).toEqual([])
	})

	it('should report the keys that differ, added or removed', () => {
		expect(
			changedKeys(
				{ qty: { min: 1 }, label: { text: 'a' } },
				{ qty: { min: 2 }, active: pick('true') },
			),
		).toEqual(['qty', 'label', 'active'])
	})

	it('should compare a preset by name, not by its days', () => {
		expect(
			changedKeys(
				{ due: { preset: 'past', to: '2026-03-30' } },
				{ due: { preset: 'past', to: '2026-03-01' } },
			),
		).toEqual([])
	})
})

describe('viewOf', () => {
	it('should turn the ids a list declares into filter values', () => {
		const view = viewOf<TestTicket>({
			id: 'open',
			name: 'Opened',
			filters: { status: ['OPEN', 'LATE'] },
		})
		expect(view).toEqual({
			id: 'open',
			name: 'Opened',
			values: {
				status: {
					set: [
						{ id: 'OPEN', caption: 'OPEN' },
						{ id: 'LATE', caption: 'LATE' },
					],
				},
			},
		})
		// the same ids picked by hand are the same view
		expect(
			changedKeys(view.values!, {
				status: {
					set: [
						{ id: 'OPEN', caption: 'Open' },
						{ id: 'LATE', caption: 'Late' },
					],
				},
			}),
		).toEqual([])
	})

	it('should keep a view without a filter as it is', () => {
		expect(viewOf({ id: 'all', name: 'All', search: 'abc' })).toEqual({
			id: 'all',
			name: 'All',
			search: 'abc',
			values: {},
		})
	})
})

describe('slotNeed', () => {
	it('should size an enum slot on its longest caption, within bounds', () => {
		expect(slotNeed('enum', 'Status', ['Open', 'Done'])).toBe(128)
		expect(slotNeed('enum', 'Status', ['In the middle of something'])).toBe(212)
	})

	it('should never be narrower than its label', () => {
		expect(slotNeed('relation', 'Team of great things')).toBe(180)
		expect(slotNeed('boolean', 'Active')).toBe(116)
		expect(slotNeed('boolean', 'Precisely the unselected')).toBe(208)
		expect(slotNeed('enum', 'A filter name that is too long', ['Yes'])).toBe(250)
	})

	it('should take a value named by a number or by nothing', () => {
		expect(slotNeed('enum', 'An', [2026, undefined, null])).toBe(128)
	})
})

describe('named filters', () => {
	const chores = () => repo(TestChore).fields
	const named = filterFieldsOf(
		repo(TestChore),
		[{ filter: 'mine', key: true }, { filter: 'role' }, { field: chores().urgent, key: true }],
		[],
	)
	const chore = (key: string) => named.find((f) => f.key === key) as FilterField

	it('should offer a named filter without values as a yes / no, and one with values as a list', () => {
		expect(named.map((f) => [f.key, f.label, f.kind, !!f.field, !!f.multi])).toEqual([
			['mine', 'Mine', 'boolean', false, false],
			['role', 'My role', 'enum', false, true],
			['urgent', 'Urgent', 'boolean', true, false],
		])
	})

	it('should show a yes / no filter or a boolean field as a key when asked', () => {
		expect(named.filter((f) => f.asKey).map((f) => f.key)).toEqual(['mine', 'urgent'])
	})

	it('should throw for a name the entity does not declare', () => {
		expect(() => filterFieldsOf(repo(TestChore), [{ filter: 'nope' }], [])).toThrow(
			'FF_Grid: no filter named "nope" on filter_model_test_chores',
		)
	})

	it('should not offer a field under the name of a named filter the grid shows', () => {
		const done = chores().done
		const both = filterFieldsOf(repo(TestChore), [{ field: done }, { filter: 'done' }], [])
		expect(both.map((f) => [f.key, f.label, !!f.named])).toEqual([['done', 'Finished', true]])
		// not shown by the grid: the field is a field again
		const field = filterFieldsOf(repo(TestChore), [{ field: done }], [])
		expect(field.map((f) => [f.key, !!f.field])).toEqual([['done', true]])
	})

	it('should never be added by the columns alone', () => {
		expect(filterFieldsOf(repo(TestChore), [], [chores().done]).map((f) => f.key)).toEqual(['done'])
		expect(filterFieldsOf(repo(TestChore), [], [chores().done])[0].named).toBeUndefined()
	})

	it('should filter through the named filter, a side or every picked id', () => {
		const mine = (v: FilterValue) => clauseOf(TestChore, chore('mine'), v)
		expect(mine(pick('true'))).toEqual({ '$custom$filters.mine': true })
		expect(mine(pick('false'))).toEqual({ '$custom$filters.mine': false })
		expect(mine(pick('true', 'false'))).toBeUndefined()
		expect(clauseOf(TestChore, chore('role'), pick('owner', 'reviewer'))).toEqual({
			'$custom$filters.role': ['owner', 'reviewer'],
		})
	})

	it('should never filter a field through the named filter of the same name', () => {
		const done = chores().done
		expect(searchClause(TestChore, [done], 'ab')).toEqual({
			$or: [FF_Filter.containsWords([done], 'ab')],
		})
		const [field] = filterFieldsOf(repo(TestChore), [{ field: done }], [])
		expect(clauseOf(TestChore, field, pick('true'))).toEqual({ done: true })
	})

	it('should drop from a kept view the ids a named filter no longer offers', () => {
		expect(valuesOf(named, { role: pick('owner', 'gone'), mine: pick('maybe') })).toEqual({
			role: { set: [{ id: 'owner', caption: 'Owner', icon: undefined }] },
		})
	})

	it('should read a link: a side, or the ids it knows', () => {
		expect(valuesFromParams(named, params('mine=false&role=owner,nope'))).toEqual({
			mine: { set: [{ id: 'false', caption: 'No' }] },
			role: { set: [{ id: 'owner', caption: 'Owner', icon: undefined }] },
		})
	})

	it('should say a link back the way it is read', () => {
		expect(paramOf(chore('mine'), pick('true'))).toBe('true')
		expect(paramOf(chore('role'), pick('owner', 'reviewer'))).toBe('owner,reviewer')
		expect(valuesFromParams(named, params('mine='))).toStrictEqual({ mine: undefined })
	})

	it('should say Yes and No for a view declared by ids, a field or a named filter', () => {
		const view = viewOf<TestChore>({
			id: 'mine',
			name: 'Mine',
			filters: { mine: ['true'], urgent: ['false'] },
		})
		const v = valuesOf(named, view.values)
		expect([v.mine?.set, v.urgent?.set]).toEqual([
			[{ id: 'true', caption: 'Yes' }],
			[{ id: 'false', caption: 'No' }],
		])
		expect(summaryOf(chore('mine'), v.mine)?.text).toBe('Yes')
	})

	it('should cycle a key: everything, yes, no, everything', () => {
		const steps: string[] = []
		let v: FilterValue | undefined
		for (let i = 0; i < 4; i++) {
			steps.push(keyStateOf(v))
			v = nextKeyValue(v)
		}
		expect(steps).toEqual(['all', 'true', 'false', 'all'])
		expect(nextKeyValue(undefined)?.set).toEqual([{ id: 'true', caption: 'Yes' }])
		expect(keyStateOf(pick('true', 'false'))).toBe('all')
	})

	describe('counts', () => {
		beforeEach(async () => {
			remult.dataProvider = new InMemoryDataProvider()
			await repo(TestChore).insert([
				{ ownerId: ME, reviewerId: null },
				{ ownerId: 'other', reviewerId: ME },
				{ ownerId: null, reviewerId: null },
			])
		})
		const counts = async (f: FilterField) =>
			(await loadOptions(TestChore, f, {}, '')).options.map((o) => [o.id, o.count])

		it('should count each side through the filter, nobody included: yes + no is everything', async () => {
			expect(await counts(chore('mine'))).toEqual([
				['true', 1],
				['false', 2],
			])
		})

		it('should count each value of a list through the filter', async () => {
			expect(await counts(chore('role'))).toEqual([
				['owner', 1],
				['reviewer', 1],
			])
		})

		it('should filter and count a computed boolean through its static <key>Filter', async () => {
			const [isMine] = filterFieldsOf(repo(TestChore), [{ field: chores().isMine }], [])
			expect(isMine.kind).toBe('boolean')
			expect(clauseOf(TestChore, isMine, pick('false'))).toEqual(TestChore.isMineFilter(false))
			expect(await counts(isMine)).toEqual([
				['true', 1],
				['false', 2],
			])
		})
	})
})

describe('loadOptions on a relation', () => {
	// 12 sites named backwards, the first one with the most tickets
	const names = 'lkjihgfedcba'.split('')
	beforeEach(async () => {
		remult.dataProvider = new InMemoryDataProvider()
		await repo(TestSite).insert(names.map((name, i) => ({ id: i + 1, name })))
		await repo(TestTicket).insert(
			names.flatMap((_, i) =>
				Array.from({ length: i === 0 ? 3 : 1 }, (_, n) => ({ id: `${i}-${n}`, siteId: i + 1 })),
			),
		)
	})

	it('should list the values in their own order, a page at a time, with the whole count', async () => {
		// read after the provider is set: a relation's target repo is bound when its field is read
		const [site] = filterFieldsOf(repo(TestTicket), [{ field: repo(TestTicket).fields.site }], [])
		const first = await loadOptions(TestTicket, site, {}, '')
		expect(first.options.map((o) => o.caption)).toEqual('abcdefghij'.split(''))
		expect(first.options.find((o) => o.caption === 'l')).toBeUndefined()
		expect(first).toMatchObject({ total: 12, more: true })

		const both = await loadOptions(TestTicket, site, {}, '', BUILTIN_GRID_MESSAGES, 2)
		expect(both.options.map((o) => o.caption)).toEqual(names.toReversed())
		expect(both.options.at(-1)).toMatchObject({ caption: 'l', count: 3 })
		expect(both.more).toBe(false)
	})
})
