import { beforeEach, describe, expect, it, vi } from 'vitest'

import { InMemoryDataProvider, remult, Remult, repo } from 'remult'
import { TestApiDataProvider } from 'remult/server'

import { Account, User, Verification } from '../entities'
import { Roles_Auth } from '../Roles_Auth'
import { auth } from './auth'
import { addRolesToUser } from './authHelpers'

const { db, mails } = vi.hoisted(() => ({
	db: { current: undefined as unknown },
	mails: [] as { sections: { html: string }[] }[],
}))
vi.mock('@nerdfolio/remult-better-auth', async (original) => {
	const { remultAdapter } = await original<typeof import('@nerdfolio/remult-better-auth')>()
	return {
		remultAdapter: (cfg: Parameters<typeof remultAdapter>[0]) =>
			remultAdapter({
				...cfg,
				get dataProvider() {
					return db.current as never
				},
			}),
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

// better-auth keeps the repos of its first call: one database for the file, emptied before each test.
db.current = new InMemoryDataProvider()

describe('auth recipe', () => {
	beforeEach(async () => {
		remult.dataProvider = db.current as InMemoryDataProvider
		remult.user = undefined
		mails.length = 0
		await repo(Account).deleteMany({ where: { id: { $ne: '' } } })
		await repo(User).deleteMany({ where: { id: { $ne: '' } } })
		await repo(Verification).deleteMany({ where: { id: { $ne: '' } } })
	})

	it('a sign-up does not pick its own roles', async () => {
		await signUp('eve@x.dev', { roles: [Roles_Auth.Auth_Admin] }).catch(() => {})
		const eve = await repo(User).findFirst({ email: 'eve@x.dev' })
		expect(eve?.roles ?? []).toEqual([])
	})

	it('super admin roles need a verified email', async () => {
		await signUp('boss@x.dev')
		await addRolesToUser(['boss@x.dev'], [Roles_Auth.Auth_Admin])
		const squatter = await repo(User).findFirst({ email: 'boss@x.dev' })
		expect(squatter!.roles).toEqual([])

		await repo(User).update(squatter!.id, { emailVerified: true })
		await addRolesToUser(['boss@x.dev'], [Roles_Auth.Auth_Admin])
		expect((await repo(User).findId(squatter!.id))!.roles).toEqual([Roles_Auth.Auth_Admin])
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

	it('a signed-in user does not read the roles of others', async () => {
		await signUp('eve@x.dev')
		await signUp('boss@x.dev', { name: 'Boss' })
		const boss = await repo(User).findFirst({ email: 'boss@x.dev' })
		await repo(User).update(boss!.id, { roles: [Roles_Auth.Auth_Admin] })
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
