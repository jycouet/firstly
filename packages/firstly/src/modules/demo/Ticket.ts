import { Entity, Field, Fields, Relations, ValueListFieldType } from 'remult'

import { BaseEnum } from 'firstly'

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

@Entity<Ticket>('demo_tickets', {
	allowApiCrud: true,
	defaultOrderBy: { due: 'asc' },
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
