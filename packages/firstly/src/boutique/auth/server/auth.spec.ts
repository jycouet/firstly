import { beforeEach, describe, expect, it, vi } from 'vitest'

import { InMemoryDataProvider, remult, Remult, repo } from 'remult'
import { TestApiDataProvider } from 'remult/server'

import { auth as authModule } from '.'
import { Account, Session, User, Verification } from '../authEntities'
import { Roles } from '../Roles'
import { Roles_Auth } from '../Roles_Auth'
import { auth } from './auth'

const { db, mails } = vi.hoisted(() => ({
	db: { current: undefined as unknown },
	mails: [] as { sections: { html: string }[] }[],
}))
vi.mock('remult/module/better-auth', async (original) => {
	const { remultAdapter } = await original<typeof import('remult/module/better-auth')>()
	return {
		remultAdapter: (cfg: Parameters<typeof remultAdapter>[0]) =>
			remultAdapter({ ...cfg, dataProvider: async () => db.current as never }),
	}
})
vi.mock('firstly/mail/server', () => ({
	sendMail: async (_topic: string, options: { sections: { html: string }[] }) => {
		mails.push(options)
		return {}
	},
}))

const signUp = (email: string, body: Record<string, unknown> = {}) =>
	auth.api.signUpEmail({ body: { email, password: 'password-123', name: 'Eve', ...body } as never })

/** The `remult.user` a request of this signed-up user gets. */
const userOf = async (email: string, options?: Parameters<typeof authModule>[0]) => {
	const { headers } = await auth.api.signInEmail({
		body: { email, password: 'password-123' },
		returnHeaders: true,
	})
	const cookie = headers.getSetCookie().map((c) => c.split(';')[0])
	remult.user = undefined
	remult.context.headers = { getAll: () => ({ cookie: cookie.join('; ') }) } as never
	await authModule(options).initRequest!(undefined, undefined as never)
	return remult.user as { roles?: string[] } | undefined
}

// better-auth keeps the repos of its first call: one database for the file, emptied before each test.
db.current = new InMemoryDataProvider()

describe('auth recipe', () => {
	beforeEach(async () => {
		remult.dataProvider = db.current as InMemoryDataProvider
		remult.user = undefined
		mails.length = 0
		for (const entity of [Account, Session, User, Verification]) {
			await repo<{ id: string }>(entity).deleteMany({ where: 'all' })
		}
	})

	it('a sign-up does not pick its own permissions', async () => {
		await signUp('eve@x.dev', { permissions: [Roles_Auth.Auth_Admin] }).catch(() => {})
		const eve = await repo(User).findFirst({ email: 'eve@x.dev' })
		expect(eve?.permissions ?? []).toEqual([])
	})

	it('super admins get every role while their email is in the env', async () => {
		await signUp('boss@x.dev')
		const inEnv = await userOf('boss@x.dev', { ROLES_SUPER_ADMIN_EMAILS: 'a@x.dev, boss@x.dev' })
		expect(inEnv?.roles).toEqual(Object.values(Roles))
		expect((await userOf('boss@x.dev'))?.roles).toEqual([])
	})

	it('permissions become roles, unknown ones are left out', async () => {
		await signUp('eve@x.dev')
		const eve = await repo(User).findFirst({ email: 'eve@x.dev' })
		await repo(User).update(eve!.id, { permissions: [Roles.Editor, 'old-role'] })
		expect((await userOf('eve@x.dev'))?.roles).toEqual([Roles.Editor])
	})

	it('a disabled user is signed out everywhere', async () => {
		await signUp('eve@x.dev')
		const eve = await repo(User).findFirst({ email: 'eve@x.dev' })
		await repo(User).update(eve!.id, { isDisabled: true })
		expect(await userOf('eve@x.dev')).toBeUndefined()
		expect(await repo(Session).count()).toBe(0)
	})

	it('the reset mail does not render the name as html', async () => {
		await signUp('eve@x.dev', { name: '<a href="https://evil.dev">click</a>' })
		await auth.api.requestPasswordReset({ body: { email: 'eve@x.dev', redirectTo: '/' } })
		await vi.waitFor(() => expect(mails).toHaveLength(1))
		expect(mails[0]!.sections[0]!.html).not.toContain('<a href')
	})

	it('a reset link sets the new password, once', async () => {
		await signUp('eve@x.dev')
		await auth.api.requestPasswordReset({ body: { email: 'eve@x.dev', redirectTo: '/' } })
		const token = (await repo(Verification).findFirst())!.identifier.replace('reset-password:', '')
		const reset = (newPassword: string) => auth.api.resetPassword({ body: { newPassword, token } })

		await reset('password-456')
		await expect(reset('password-789')).rejects.toThrow('Invalid token')
		const signIn = await auth.api.signInEmail({
			body: { email: 'eve@x.dev', password: 'password-456' },
		})
		expect(signIn.user.email).toBe('eve@x.dev')
	})

	it('a signed-in user does not read the permissions of others', async () => {
		await signUp('eve@x.dev')
		await signUp('boss@x.dev', { name: 'Boss' })
		const boss = await repo(User).findFirst({ email: 'boss@x.dev' })
		await repo(User).update(boss!.id, { permissions: [Roles_Auth.Auth_Admin] })
		remult.user = { id: 'eve' }
		const api = new Remult(TestApiDataProvider({ dataProvider: remult.dataProvider }))
		expect(JSON.stringify(await api.repo(User).find())).not.toContain(Roles_Auth.Auth_Admin)
	})

	it('an admin reads no password hash or provider token', async () => {
		await signUp('eve@x.dev')
		const { password } = (await repo(Account).findFirst())!
		remult.user = { id: 'admin', roles: [Roles_Auth.Auth_Admin] }
		const api = new Remult(TestApiDataProvider({ dataProvider: remult.dataProvider }))
		expect(JSON.stringify(await api.repo(Account).find())).not.toContain(password)
	})
})
