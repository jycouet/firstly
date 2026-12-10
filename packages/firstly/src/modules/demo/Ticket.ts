import { Entity, Field, Fields, Relations, repo, ValueListFieldType } from 'remult'
import { BaseEnum, FF_Entity } from 'firstly'

/** The demo has no sign-in: "mine" is the tickets of this seeded person. */
const MINE = 'Ada'

@ValueListFieldType()
export class TicketStatus extends BaseEnum {
	static OPEN = new TicketStatus('OPEN', { caption: 'Open' })
	static DOING = new TicketStatus('DOING', { caption: 'Doing' })
	static DONE = new TicketStatus('DONE', { caption: 'Done' })
}

@Entity<Person>('demo_people', { allowApiCrud: true })
export class Person {
	@Fields.id() id = ''
	@Fields.string({ caption: 'Name' }) name = ''
}

@FF_Entity<Ticket>('demo_tickets', {
	allowApiCrud: true,
	// the demo data stays as seeded: no change log beside it
	changeLog: false,
	defaultOrderBy: { due: 'asc' },
	filters: {
		mine: {
			caption: 'Mine',
			where: async (on) => {
				const id = (await repo(Person).findFirst({ name: MINE }))?.id ?? ''
				// the tickets of nobody are on the "no" side, which a plain `$ne` would drop
				return on ? { assigneeId: id } : { $or: [{ assigneeId: { $ne: id } }, { assigneeId: null }] }
			},
		},
	},
	hub: {
		cells: [
			{ col: 'title', grow: 2, min: 160 },
			'status',
			'assignee',
			'due',
			{ col: 'effort', sub: (t) => (t.urgent ? 'urgent' : undefined) },
			'urgent',
		],
		include: { assignee: true },
		// the bundled form has inputs for text, number, day and boolean only
		insert: { cells: ['title', 'due', 'effort', 'urgent'] },
		update: { cells: ['title', 'due', 'effort', 'urgent'] },
		delete: {},
	},
})
export class Ticket {
	@Fields.id() id = ''
	@Fields.string({ caption: 'Title', required: true }) title = ''
	@Field(() => TicketStatus, { caption: 'Status' }) status = TicketStatus.OPEN
	@Fields.string({ allowNull: true }) assigneeId: string | null = null
	@Relations.toOne<Ticket, Person>(() => Person, { field: 'assigneeId', caption: 'Assignee' })
	assignee?: Person
	@Fields.dateOnly({ caption: 'Due', allowNull: true }) due: Date | null = null
	@Fields.number({ caption: 'Effort', suffix: 'h' }) effort = 0
	@Fields.boolean({ caption: 'Urgent' }) urgent = false
}
