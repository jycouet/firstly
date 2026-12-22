import { Roles_Auth } from './Roles_Auth'

/** ALL ROLES of your application. [Learn more](https://remult.dev/docs/modules#roles) */
export const Roles = {
	Admin: 'admin',
	...Roles_Auth,
} as const
