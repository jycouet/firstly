import { remult } from 'remult'
import { Module } from 'remult/server'

import { authEntities } from '../authEntities'
import { Roles } from '../Roles'
import { auth as authConfig } from './auth'
import { getSessionAndSlideCookie } from './sessionCookie'

export const auth = (o?: { ROLES_SUPER_ADMIN_EMAILS?: string }) => {
	const superAdmins = new Set(
		(o?.ROLES_SUPER_ADMIN_EMAILS ?? '')
			.split(',')
			.map((email) => email.trim())
			.filter(Boolean),
	)
	const allRoles: string[] = Object.values(Roles)

	return new Module({
		key: 'auth',

		entities: Object.values(authEntities),

		initRequest: async () => {
			const s = await getSessionAndSlideCookie(authConfig)
			if (!s) return

			// A disabled user loses all sessions and gets no remult.user.
			if (s.user.isDisabled) {
				await authConfig.api.revokeSessions({
					headers: new Headers(remult.context.headers?.getAll()),
				})
				return
			}

			// Computed on each request, never stored as is: all of them for the emails of the env, else the known `permissions`.
			// The email is not verified here: add `&& s.user.emailVerified` once you send verification emails (see README).
			const roles = superAdmins.has(s.user.email)
				? allRoles
				: (s.user.permissions ?? []).filter((p) => allRoles.includes(p))

			// Tweak the remult.user object.
			remult.user = {
				id: s.user.id,
				name: s.user.name,
				roles,
			}
		},
	})
}
