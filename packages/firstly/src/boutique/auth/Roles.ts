import { Roles_Auth } from './Roles_Auth'

/** ALL ROLES of your application. [Learn more](https://remult.dev/docs/modules#roles) */
export const Roles = {
	SuperAdmin: 'super-admin',
	// An example: rename it, add yours.
	Editor: 'editor',
	...Roles_Auth,
} as const
