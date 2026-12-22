import { repo } from 'remult'
import { remultApi } from 'remult/remult-sveltekit'
import { carbone } from 'firstly/carbone/server'

import { ROLES_SUPER_ADMIN_EMAILS } from '$app/env/private'

import { mail } from '#lib/mail/server/index.js'
import { ApiItem } from '#modules/demo/ApiItem.js'
import { Task } from '#modules/demo/Task.js'
import { Person, Ticket, TicketStatus } from '#modules/demo/Ticket.js'
import { MailController } from '#modules/mail/MailController.js'

import { auth } from '../boutique/auth/server'

const NAMES = ['Ada', 'Brook', 'Cleo', 'Dev', 'Esme', 'Finn']
const VERBS = ['Draft', 'Review', 'Ship', 'Plan', 'Fix', 'Test']
const THINGS = ['the landing page', 'the invoice export', 'the sign-in flow', 'the weekly digest']
const DAY_MS = 86_400_000

const seedTickets = async () => {
	if ((await repo(Ticket).count()) > 0) return
	const people = await repo(Person).insert(NAMES.map((name) => ({ name })))
	const start = Date.UTC(2026, 11, 1)
	const status = [TicketStatus.OPEN, TicketStatus.DOING, TicketStatus.DONE]
	await repo(Ticket).insert(
		Array.from({ length: 60 }, (_, i) => ({
			title: `${VERBS[i % VERBS.length]} ${THINGS[(i * 3) % THINGS.length]} #${i + 1}`,
			status: status[i % 3],
			assigneeId: i % 7 === 6 ? null : people[i % people.length].id,
			due: new Date(start + ((i * 5) % 45) * DAY_MS),
			effort: 1 + ((i * 7) % 9),
			urgent: i % 8 === 0,
		})),
	)
}

export const api = remultApi({
	entities: [Task, ApiItem, Person, Ticket],
	controllers: [MailController],
	initApi: async () => {
		await seedTickets()
		if ((await repo(ApiItem).count()) === 0) {
			await repo(ApiItem).insert([
				{ title: 'public item', pub: true },
				{ title: 'private item', pub: false },
			])
		}
	},
	modules: [
		auth({ ROLES_SUPER_ADMIN_EMAILS }),

		mail({
			from: 'noreply@firstly.fun',
			service: 'Firstly',
		}),

		carbone({
			CARBONE_API_KEY: 'test_1234567890',
		}),
	],
})
