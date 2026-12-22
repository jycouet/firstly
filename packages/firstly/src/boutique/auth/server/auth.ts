import { betterAuth } from 'better-auth'

import { remult, withRemult } from 'remult'
import { remultAdapter } from 'remult/module/better-auth'
import { sendMail } from 'firstly/mail/server'

import { BETTER_AUTH_SECRET, ORIGIN } from '$app/env/private'

import { authEntities } from '../authEntities'

const REGEX_HTML_CHARS = /[&<>"']/g

const escapeHtml = (s: string) => s.replace(REGEX_HTML_CHARS, (c) => `&#${c.charCodeAt(0)};`)

export const auth = betterAuth({
	// No fallback: unset, better-auth uses its dev default and refuses to run with it in production.
	secret: BETTER_AUTH_SECRET,
	baseURL: ORIGIN,
	database: remultAdapter({
		// better-auth's `generate` CLI regenerates ../authEntities.ts from this config (check diffs in GIT).
		authEntities,
	}),

	user: {
		additionalFields: {
			// Set by an admin through remult, never from an auth request.
			permissions: { type: 'string[]', input: false },
			isDisabled: { type: 'boolean', defaultValue: false, input: false },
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

	// Doors are closed by default: users are managed through remult.
	// All better-auth endpoints are listed: a commented line is an open door.
	disabledPaths: [
		// needed to sign up, in and out
		// '/sign-up/email',
		// '/sign-in/email',
		// '/sign-out',
		// '/get-session',
		// needed to reset a password
		// '/request-password-reset',
		// '/reset-password',
		// health check & error page
		// '/ok',
		// '/error',

		// user & session writes
		'/update-user',
		'/update-session',
		'/change-email',
		'/delete-user',
		'/delete-user/callback',
		// these return or need session tokens
		'/list-sessions',
		'/revoke-session',
		'/revoke-sessions',
		'/revoke-other-sessions',
		// password flows
		'/change-password',
		'/verify-password',
		// email verification: open both once you send verification emails
		'/send-verification-email',
		'/verify-email',
		// social providers
		'/sign-in/social',
		'/link-social',
		'/unlink-account',
		'/list-accounts',
		'/account-info',
		'/get-access-token',
		'/refresh-token',
		// '/callback/:id' and '/reset-password/:token' can't be listed: only exact paths match.
	],
})
