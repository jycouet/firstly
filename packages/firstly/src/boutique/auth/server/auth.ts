import { remultAdapter } from '@nerdfolio/remult-better-auth'
import { betterAuth, type BetterAuthOptions } from 'better-auth'
import type { AdapterFactory } from 'better-auth/adapters'

import { remult, withRemult } from 'remult'
import { sendMail } from 'firstly/mail/server'

import { authEntities } from '../entities'

const REGEX_HTML_CHARS = /[&<>"']/g

const escapeHtml = (s: string) => s.replace(REGEX_HTML_CHARS, (c) => `&#${c.charCodeAt(0)};`)

/** better-auth 1.7 uses up a reset token from plain rows only, the adapter returns entity instances. */
const withConsumeOne =
	(adapter: AdapterFactory<BetterAuthOptions>): typeof adapter =>
	(options) => {
		const db = adapter(options)
		const patched: typeof db = {
			...db,
			async consumeOne<T>({ model, where }: Parameters<typeof db.consumeOne>[0]) {
				const row = await db.findOne<T & { id: string }>({ model, where })
				if (!row) return null
				const deleted = await db.deleteMany({ model, where: [{ field: 'id', value: row.id }] })
				return deleted === 1 ? row : null
			},
			transaction: (run) => run(patched),
		}
		return patched
	}

export const auth = betterAuth({
	// No fallback: unset, better-auth uses its dev default and refuses to run with it in production.
	secret: process.env.BETTER_AUTH_SECRET,
	baseURL: process.env.BETTER_AUTH_URL,
	database: withConsumeOne(
		remultAdapter({
			// To regenerate the entities you need to have `authEntities: {}`
			// It generates all entites needed for better-auth. You might need to check diffs in GIT.
			// Help: https://github.com/nerdfolio/remult-better-auth
			authEntities,
			// authEntities: {},
			usePlural: true,
		}),
	),

	user: {
		additionalFields: {
			// input: false, or sign-up and update-user take roles from the body.
			roles: { type: 'string[]', input: false },
		},
	},

	emailAndPassword: {
		enabled: true,
		sendResetPassword: async ({ user, url }) => {
			// better-auth may run this as a background task, outside remult's request cycle.
			// withRemult establishes a context; we then populate `remult.context.sendMail`
			// the same way the mail module's `initRequest` does, so we can use the firstly idiom.

			// TODO: remove withRemult?
			await withRemult(async () => {
				remult.context.sendMail = sendMail
				await remult.context.sendMail('auth-reset-password', {
					to: user.email,
					subject: 'Reset your password',
					title: 'Reset your password',
					sections: [
						{
							html: `<p>Hi ${escapeHtml(user.name || 'there')},</p>
								<p>We received a request to reset your password. Click the button below to choose a new one.</p>
								<p style="color:#666;font-size:12px">If you didn't request this, you can ignore this email.</p>`,
							cta: { html: 'Reset password', link: url },
						},
					],
				})
			})
		},
	},
})
