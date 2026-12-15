import { Allow, Entity, Fields, Relations, Validators } from 'remult'

// Following remult module convention.
export const Roles_Auth = {
	Auth_Admin: 'Auth.Admin',
} as const

@Entity<User>('users', {
	// Admin can do anything
	allowApiCrud: Roles_Auth.Auth_Admin,
	// Any one authenticated can read
	allowApiRead: Allow.authenticated,
})
export class User {
	@Fields.string({
		required: true,
		minLength: 8,
		maxLength: 40,
		validate: Validators.unique(),
		allowApiUpdate: false,
	})
	id!: string

	@Fields.string({ required: true })
	name = ''

	@Fields.string({
		required: true,
		validate: [Validators.unique(), Validators.email()],
		includeInApi: false,
	})
	email = ''

	@Fields.boolean({
		required: true,
		defaultValue: () => false,
		includeInApi: false,
	})
	emailVerified = false

	@Fields.string({ required: false })
	image = ''

	@Fields.createdAt({
		required: true,
		defaultValue: () => new Date(),
		allowApiUpdate: false,
	})
	createdAt!: Date

	@Fields.updatedAt({
		required: true,
		defaultValue: () => new Date(),
		allowApiUpdate: false,
	})
	updatedAt!: Date

	// Who is admin is no business of every signed-in user; their own roles ride on remult.user.
	@Fields.json({ includeInApi: Roles_Auth.Auth_Admin })
	roles: string[] = []
}

@Entity<Session>('sessions', { allowApiCrud: Roles_Auth.Auth_Admin })
export class Session {
	@Fields.string({
		required: true,
		minLength: 8,
		maxLength: 40,
		validate: Validators.unique(),
		allowApiUpdate: false,
	})
	id!: string

	@Fields.date({ required: true })
	expiresAt = new Date()

	// Secrets stay server-side, admins included: a token read or written through the api is someone else's sign-in.
	@Fields.string({ required: true, validate: Validators.unique(), includeInApi: false })
	token = ''

	@Fields.createdAt({ required: true, allowApiUpdate: false })
	createdAt!: Date

	@Fields.updatedAt({ required: true, allowApiUpdate: false })
	updatedAt!: Date

	@Fields.string({ required: false })
	ipAddress = ''

	@Fields.string({ required: false })
	userAgent = ''

	@Fields.string({ required: true })
	userId = ''
	@Relations.toOne<Session, User>(() => User, 'userId')
	user!: User
}

@Entity<Account>('accounts', { allowApiCrud: Roles_Auth.Auth_Admin })
export class Account {
	@Fields.string({
		required: true,
		minLength: 8,
		maxLength: 40,
		validate: Validators.unique(),
		allowApiUpdate: false,
	})
	id!: string

	@Fields.string({ required: true })
	accountId = ''

	@Fields.string({ required: true })
	providerId = ''

	@Fields.string({ required: true })
	userId = ''
	@Relations.toOne<Account, User>(() => User, 'userId')
	user!: User

	@Fields.string({ required: false, includeInApi: false })
	accessToken = ''

	@Fields.string({ required: false, includeInApi: false })
	refreshToken = ''

	@Fields.string({ required: false, includeInApi: false })
	idToken = ''

	@Fields.date({ required: false })
	accessTokenExpiresAt = new Date()

	@Fields.date({ required: false })
	refreshTokenExpiresAt = new Date()

	@Fields.string({ required: false })
	scope = ''

	@Fields.string({ required: false, includeInApi: false })
	password = ''

	@Fields.createdAt({ required: true, allowApiUpdate: false })
	createdAt!: Date

	@Fields.updatedAt({ required: true, allowApiUpdate: false })
	updatedAt!: Date
}

@Entity<Verification>('verifications', { allowApiCrud: Roles_Auth.Auth_Admin })
export class Verification {
	@Fields.string({
		required: true,
		minLength: 8,
		maxLength: 40,
		validate: Validators.unique(),
		allowApiUpdate: false,
	})
	id!: string

	// Holds the reset and verification tokens.
	@Fields.string({ required: true, includeInApi: false })
	identifier = ''

	@Fields.string({ required: true, includeInApi: false })
	value = ''

	@Fields.date({ required: true })
	expiresAt = new Date()

	@Fields.createdAt({
		required: false,
		defaultValue: () => new Date(),
		allowApiUpdate: false,
	})
	createdAt!: Date

	@Fields.updatedAt({
		required: false,
		defaultValue: () => new Date(),
		allowApiUpdate: false,
	})
	updatedAt!: Date
}

// Nice to have and use it directly in the auth.ts file.
export const authEntities = {
	User,
	Session,
	Account,
	Verification,
}
