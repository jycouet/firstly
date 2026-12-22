# auth (boutique recipe) - better-auth

Copy-own [better-auth](https://better-auth.com) + [remult](https://remult.dev) wiring: entities, roles, SvelteKit handle, remult module and an `App_Auth` form. Nothing is published in `firstly`: once it lives in your repo, it's **yours to own**.

| File                      | Purpose                                                       |
| ------------------------- | ------------------------------------------------------------- |
| `entities.ts`             | `User`, `Session`, `Account`, `Verification`                  |
| `Roles_Auth.ts`           | `Roles_Auth`, the roles of this module                        |
| `roles.ts`                | App-wide `Roles` (merges `Roles_Auth`)                        |
| `server/auth.ts`          | `betterAuth` instance wired to `remultAdapter`                |
| `server/handle.ts`        | SvelteKit `handleAuth` (forwards refreshed session cookies)   |
| `server/module.ts`        | `auth()` remult Module (entities + `initApi` + `initRequest`) |
| `server/authHelpers.ts`   | `addRolesToUser(emails, roles)`                               |
| `server/sessionCookie.ts` | `getSessionAndSlideCookie` + `forwardAuthSetCookies`          |
| `server/auth.spec.ts`     | What a client must not reach: roles, secrets, html in mails   |
| `App_Auth.svelte`         | Sign up / Sign in / Reset password / Sign out UI              |
| `Tile.svelte`             | The titled panel around it                                    |

## Install

### 1. Pull the folder into your project

```bash
npx degit jycouet/firstly/packages/firstly/src/boutique/auth src/lib/modules/auth
npm add better-auth @nerdfolio/remult-better-auth
```

### 2. Register the remult module

```ts
// src/env.ts
import { defineEnvVars } from '@sveltejs/kit/env'

export const variables = defineEnvVars({
	SUPER_ADMIN_EMAILS: { schema: (v) => v ?? '' },
})
```

```ts
// src/server/api.ts
import { remultApi } from 'remult/remult-sveltekit'
import { mail } from 'firstly/mail/server'

import { SUPER_ADMIN_EMAILS } from '$app/env/private'

import { auth } from '#lib/modules/auth/server/module.js'

export const api = remultApi({
	modules: [auth({ SUPER_ADMIN_EMAILS }), mail()],
})
```

`SUPER_ADMIN_EMAILS` is a comma-separated list. Matching users with a verified email (see [verification emails](#verification-emails)) get every role from `Roles` on boot.

`mail()` sends the reset password email: see the [mail module](https://firstly.fun/docs/modules/mail).

Set `BETTER_AUTH_SECRET` (`openssl rand -base64 32`) in the environment of the process: without it, better-auth refuses to run in production, `vite build` included.

### 3. Plug the SvelteKit handle

```ts
// src/hooks.server.ts
import { sequence } from '@sveltejs/kit/hooks'

import { handleAuth } from '#lib/modules/auth/server/handle.js'

import { api as handleRemult } from './server/api.js'

export const handle = sequence(handleAuth, handleRemult)
```

### 4. Drop the component

In `src/routes/auth/+page.svelte` (the reset link comes back to `/auth`):

```svelte
<script lang="ts">
	import 'firstly/svelte/skin.css'

	import App_Auth from '#lib/modules/auth/App_Auth.svelte'
</script>

<App_Auth />
```

`skin.css` goes after Tailwind when you use it.

## Roles

```ts
import { Roles } from '#lib/modules/auth/roles.js'

// Roles.Admin          -> "admin"
// Roles.Auth_Admin     -> "Auth.Admin"  (full CRUD on auth entities)
```

Use them in your entity decorators:

```ts
@FF_Entity('posts', { allowApiCrud: Roles.Admin })
```

Merge the roles of the other modules you use (`Roles_Mail`, `Roles_Cron`, ...) in `roles.ts`: super admins get them too.

## Verification emails

`server/auth.ts` is yours: wire it to whatever better-auth features you need. Example, verification emails through firstly's [mail module](https://firstly.fun/docs/modules/mail):

```ts
// server/auth.ts
export const auth = betterAuth({
	database: remultAdapter({ authEntities, usePlural: true }),

	emailAndPassword: {
		enabled: true,
		requireEmailVerification: true,
	},

	emailVerification: {
		autoSignInAfterVerification: true,
		async sendVerificationEmail({ user, url }) {
			remult.context.sendMail?.('sendVerificationEmail', {
				to: user.email,
				subject: 'Welcome to our app!',
				sections: [{ html: 'Verify your email', cta: { html: 'Verify', link: url } }],
			})
		},
	},
})
```

## Session cookie sliding

better-auth only re-issues the session cookie (sliding `Max-Age`) inside its own endpoints. A server-side `auth.api.getSession()` (like the module's `initRequest`) extends the session in DB but discards the refreshed `Set-Cookie`: the browser cookie keeps its sign-in expiry and users get logged out after `expiresIn` (7 days by default), even mid-session.

`server/sessionCookie.ts` fixes that, already wired:

- `getSessionAndSlideCookie(auth)` calls `getSession` with `returnHeaders: true` and stashes any `Set-Cookie` in `event.locals`. Used by `server/module.ts`.
- `forwardAuthSetCookies(event, response)` appends those cookies onto the response. Used by `server/handle.ts`.

## better-auth 1.7 and the remult adapter

`withConsumeOne` in `server/auth.ts` keeps password reset working with `@nerdfolio/remult-better-auth` 0.4.3. It does not cover `incrementOne`: plugins that count in the database (two-factor, organization) and database rate limiting need the same treatment first.

## Regenerating better-auth entities

If you add better-auth plugins that bring new tables, temporarily switch `server/auth.ts` to `authEntities: {}`, run better-auth's `generate` CLI, diff the output, then restore. See [remult-better-auth](https://github.com/nerdfolio/remult-better-auth).
