import { repo } from 'remult'

import { User } from '../entities'

export const addRolesToUser = async (emails: string[], roles: string[]) => {
	const users = await repo(User).find({
		// Verified only: anyone can sign up with an email first, and would get its roles on the next boot.
		where: {
			email: emails,
			emailVerified: true,
		},
	})

	const userNotFounds = emails.filter((e) => !users.some((u) => u.email === e))
	for (const nf of userNotFounds) {
		console.info(`addRolesToUser: User`, nf, 'not found or email not verified, roles', roles)
	}

	const usersAlreadyHaveRoles = []
	for (const user of users) {
		const rolesToAdd = roles.filter((r) => !user.roles.includes(r))
		if (rolesToAdd.length > 0) {
			await repo(User).update(user.id, {
				roles: [...new Set([...user.roles, ...rolesToAdd])],
			})
			console.info(`addRolesToUser: User`, user.email, 'roles added', rolesToAdd)
		} else {
			usersAlreadyHaveRoles.push(user.email)
		}
	}

	if (usersAlreadyHaveRoles.length > 0) {
		console.info(`addRolesToUser: Users`, usersAlreadyHaveRoles, 'already have roles', roles)
	}
}
