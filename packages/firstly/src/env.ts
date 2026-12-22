import { defineEnvVars } from '@sveltejs/kit/env'

const optional = (v: string | undefined) => v

export const variables = defineEnvVars({
	BETTER_AUTH_SECRET: { schema: optional },
	ORIGIN: { schema: optional },
	ROLES_SUPER_ADMIN_EMAILS: { schema: optional },
})
