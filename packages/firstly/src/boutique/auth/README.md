# auth (boutique recipe) - better-auth

Copy-own [better-auth](https://better-auth.com) + [remult](https://remult.dev) wiring: entities, roles, SvelteKit handle, remult module and an `App_Auth` form. Nothing is published in `firstly`: once it lives in your repo, it's **yours to own**.

Same names and rules as the auth of `npm init remult@latest`, plus password reset and a session cookie that keeps sliding.

| File                      | Purpose                                                       |
| ------------------------- | ------------------------------------------------------------- |
| `authEntities.ts`         | `User`, `Session`, `Account`, `Verification`                  |
| `Roles_Auth.ts`           | `Roles_Auth`, the roles of this module                        |
| `Roles.ts`                | App-wide `Roles` (merges `Roles_Auth`)                        |
| `server/auth.ts`          | `betterAuth` instance wired to remult's adapter               |
| `server/handle.ts`        | SvelteKit `handleAuth` (forwards refreshed session cookies)   |
| `server/index.ts`         | `auth()` remult Module (entities + `remult.user` per request) |
| `server/sessionCookie.ts` | `getSessionAndSlideCookie` + `forwardAuthSetCookies`          |
| `server/auth.spec.ts`     | Who gets which roles, and what a client must not reach        |
| `App_Auth.svelte`         | Sign up / Sign in / Reset password / Sign out UI              |
| `Tile.svelte`             | The titled panel around it                                    |

## Install

### 1. Pull the folder into your project

```bash
npx degit jycouet/firstly/packages/firstly/src/boutique/auth src/lib/modules/auth
npm add better-auth
```

The adapter ships in `remult` (3.5+).

### 2. Declare the env variables

```ts
// src/env.ts
import { defineEnvVars } from '@sveltejs/kit/env'

export const variables = defineEnvVars({
	BETTER_AUTH_SECRET: {},
	ORIGIN: {},
	ROLES_SUPER_ADMIN_EMAILS: { schema: (v) => v ?? '' },
})
```

- `BETTER_AUTH_SECRET`: `openssl rand -base64 32`. Needed by `vite build` too.
- `ORIGIN`: the url of your app, like `https://my.app`.
- `ROLES_SUPER_ADMIN_EMAILS`: comma-separated, see [Roles](#roles).

### 3. Register the remult module

```ts
// src/server/api.ts
import { remultApi } from 'remult/remult-sveltekit'
import { mail } from 'firstly/mail/server'

import { ROLES_SUPER_ADMIN_EMAILS } from '$app/env/private'

import { auth } from '#lib/modules/auth/server/index.js'

export const api = remultApi({
	modules: [auth({ ROLES_SUPER_ADMIN_EMAILS }), mail()],
})
```

`mail()` sends the reset password email: see the [mail module](https://firstly.fun/docs/modules/mail).

### 4. Plug the SvelteKit handle

```ts
// src/hooks.server.ts
import { sequence } from '@sveltejs/kit/hooks'

import { handleAuth } from '#lib/modules/auth/server/handle.js'

import { api as handleRemult } from './server/api.js'

export const handle = sequence(handleRemult, handleAuth)
```

### 5. Drop the component

In `src/routes/auth/+page.svelte` (the reset link comes back to `/auth`):

```svelte
<script lang="ts">
	import 'firstly/svelte/skin.css'

	import { App_Auth } from '#lib/modules/auth/index.js'
</script>

<App_Auth />
```

`skin.css` goes after Tailwind when you use it.

## Roles

```ts
import { Roles } from '#lib/modules/auth/Roles.js'

// Roles.SuperAdmin     -> "super-admin"
// Roles.Auth_Admin     -> "Auth.Admin"  (full CRUD on auth entities)
// Roles.Editor         -> "editor"      (an example: rename it, add yours)

@FF_Entity('posts', { allowApiCrud: Roles.Editor })
```

Merge the roles of the other modules you use (`Roles_Mail`, `Roles_Cron`, ...) in `Roles.ts`.

They are computed on each request, never stored as is:

- an email in `ROLES_SUPER_ADMIN_EMAILS` gets every role, for as long as it is in the list
- anyone else gets the `permissions` of their user, set by an `Auth.Admin`; a value that is not in `Roles` is ignored
- a user with `isDisabled` loses all sessions and is not signed in

## Verified emails

Emails are not verified by default. So whoever signs up **first** with an email of `ROLES_SUPER_ADMIN_EMAILS` gets every role: sign up with those emails before you open the app, or turn verification on.

To turn it on, send the email in `server/auth.ts` (here through the [mail module](https://firstly.fun/docs/modules/mail)), and remove `/send-verification-email` and `/verify-email` from `disabledPaths`:

```ts
// server/auth.ts
export const auth = betterAuth({
	// ...
	emailAndPassword: {
		// ...
		requireEmailVerification: true,
	},

	emailVerification: {
		sendOnSignUp: true,
		autoSignInAfterVerification: true,
		async sendVerificationEmail({ user, url }) {
			await withRemult(async () => {
				await sendMail('auth-verify-email', {
					to: user.email,
					subject: 'Welcome to our app!',
					sections: [{ html: 'Verify your email', cta: { html: 'Verify', link: url } }],
				})
			})
		},
	},
})
```

Then ask for it in `server/index.ts`:

```ts
const roles = superAdmins.has(s.user.email) && s.user.emailVerified ? allRoles : // ...
```

## Closed doors

Users are managed through remult, so `disabledPaths` in `server/auth.ts` lists every better-auth endpoint: a commented line is an open door. Comment the ones you need (social sign-in, change password, ...).

## Session cookie sliding

better-auth only re-issues the session cookie (sliding `Max-Age`) inside its own endpoints. A server-side `auth.api.getSession()` (like the module's `initRequest`) extends the session in DB but discards the refreshed `Set-Cookie`: the browser cookie keeps its sign-in expiry and users get logged out after `expiresIn` (7 days by default), even mid-session.

`server/sessionCookie.ts` fixes that, already wired:

- `getSessionAndSlideCookie(auth)` calls `getSession` with `returnHeaders: true` and stashes any `Set-Cookie` in `event.locals`. Used by `server/index.ts`.
- `forwardAuthSetCookies(event, response)` appends those cookies onto the response. Used by `server/handle.ts`.

## Regenerating better-auth entities

If you add better-auth plugins that bring new tables, run better-auth's `generate` CLI on `server/auth.ts` with `authEntities.ts` as output, and check the diff.
