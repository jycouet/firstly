import { Entity, Fields } from 'remult'

import { apiReadersOnly } from '../core/apiReadersOnly'
import { Roles_Cron } from './Roles_Cron'

const statuses = ['starting', 'ended', 'skipped', 'failed'] as const
type StatusType = (typeof statuses)[number]

@Entity<Cron>(
	'_ff_crons',
	apiReadersOnly({
		caption: 'FF Crons',
		allowApiCrud: Roles_Cron.Cron_Admin,
		defaultOrderBy: { startingAt: 'desc' },
	}),
)
export class Cron {
	@Fields.id()
	id?: string

	@Fields.string({ required: true })
	topic!: string

	@Fields.date()
	startingAt = new Date()

	@Fields.date({ allowNull: true })
	endedAt: Date | null = null

	@Fields.json()
	result: Record<string, any> = {}

	@Fields.literal(() => statuses)
	status: StatusType = 'starting'
}
