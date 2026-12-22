---
name: firstly
description: 'firstly - a thin opinionated layer on top of Remult (framework-agnostic, SvelteKit reference). Use when the user mentions firstly, FF_Entity, BaseEnum, the reactive ff layer (ff/FF_Many/FF_One), the cell layer (buildCells/FF_Cell/FF_Grid/GroupFields), firstly modules (mail, cron, changeLog, sqlAdmin), the client stack (stackHttpClient/withShortTermCache/withTabSharing), icons (Icon/LibIcon, replacing @lucide/svelte), or the boutique copy-paste recipes (auth, grid) - or when building with firstly alongside Remult.'
---

# Firstly Patterns

`firstly` is a thin, opinionated layer on top of [remult](https://remult.dev). It ships two kinds of things:

- **📦 Modules** - published inside the `firstly` package (`firstly/mail/server`, `firstly/cron/server`, ...). Import, register, forget.
- **🛍️ Boutique** - recipes under `packages/firstly/src/boutique/*` that you **copy into your own codebase** and own from then on.

> If you'd want to edit it, take the **boutique** version. If you just want it to work and upgrade cleanly, take the **module** version.

For generic Remult rules (repo, permissions, migrations, etc.), see the `remult` skill.

## Use `FF_Entity`, Not `@Entity`

In a firstly project, **always use `FF_Entity`**. It's a drop-in for `@Entity` with the same signature, plus changelog wired in. One more abstraction - just use it.

```ts
import { Fields } from 'remult'
import { FF_Entity } from 'firstly'

@FF_Entity<Task>('tasks', {
	allowApiCrud: true,
	saved: async (entity, event) => {
		if (event.isNew) {
			/* ... */
		}
	},
})
export class Task {
	@Fields.id() id!: string
	@Fields.string() title = ''
}
```

## `BaseEnum` - Richer Enums

Extends the `@ValueListFieldType` pattern with `caption`, `icon`, filter `where`, and a `hide` flag - useful when enums drive UI directly.

```ts
import { getValueList, ValueListFieldType } from 'remult'
import { BaseEnum } from 'firstly'

@ValueListFieldType()
export class TaskStatus extends BaseEnum {
	static Todo = new TaskStatus('todo', { caption: 'To do' })
	static Done = new TaskStatus('done', { caption: 'Done', hide: true })
}

for (const s of getValueList(TaskStatus)) {
	// s.id, s.caption, s.icon, s.hide...
}
```

`BaseEnum`'s constructor takes `(id, options)` - no need to redeclare fields on each subclass.

## `FF_Fields` - money and percent

`@FF_Fields.currency()` (euros) and `@FF_Fields.percent({ locale?, digits? })` (0-100, `locale` may be
a function read at display time) from `'firstly'`: 2-decimal input with `suffixEdit`, locale-aware
`displayValue`, blank when null. Don't repeat `Fields.number({ displayValue, suffixEdit, step })`.

## `persisted` - localStorage state (Svelte 5)

`persisted(key, defaults)` from `'firstly/svelte'`: deep `$state` mirrored to localStorage. Stored
values merge over `defaults` (unknown keys dropped, wrong types reset), SSR gets `defaults`. Call at
module level.

## Installing Firstly

```bash
npm add firstly@latest -D
```

No CLI, no scaffolder. Works in any Remult project.

firstly 0.12+ supports SvelteKit 3 only (Node 22.17+); Kit 2 stays on `0.11.x`. The `firstly()` Vite plugin sets `oxc: { decorator: { legacy: true } }` for remult's decorators. Without the plugin, add it to the Vite config.

Set remult's NULL order app-wide (remult 3.5+), in a module imported by both server and client - the paginator needs both sides to agree, and drift indexes follow it:

```ts
// shared/null-sort.ts
import { NullSort } from 'remult/internals'

NullSort.order = { asc: 'NULLS FIRST', desc: 'NULLS LAST' }
```

## 📦 Modules (import)

Register like any Remult module.

```ts
import { remultApi } from 'remult/remult-sveltekit' // or remult-next, remult-express...
import { cron } from 'firstly/cron/server'
import { mail } from 'firstly/mail/server'

export const api = remultApi({
	modules: [
		mail(),
		cron([{ topic: 'nightly', cronTime: '0 3 * * *', onTick: () => ({ status: 'ok' }) }]),
	],
})
```

Available today: `mail`, `cron`, `changeLog`, `sqlAdmin`. See [firstly.fun](https://firstly.fun) for the full list.

### `cron` - logs & failures

A tick logs one `done in Xms` line only when it took at least `logs.ended` ms (default 100; `true` = always, `false` = never); `starting`/`result` are opt-in, failures and concurrency skips always log. Full run history (results, errors, skips) lives in the `_ff_crons` entity ("FF Crons" in Admin UI, gated by `Roles_Cron.Cron_Admin`). A throwing `onTick` is stored as `failed` and never stops the schedule.

### `sqlAdmin` - drop-in raw SQL page

A backend `BackendMethod` + a `<SqlAdmin />` Svelte component, both shipped from one module. Gated by `Roles_SqlAdmin.SqlAdmin_Admin` (or the global `FF_Role.FF_Role_Admin`).

```ts
// api.ts
import { sqlAdmin } from 'firstly/sqlAdmin/server'

export const api = remultApi({ modules: [sqlAdmin({ path: '/sql/admin' })] })
```

```svelte
<!-- routes/sql/admin/+page.svelte -->
<script>
	import { SqlAdmin } from 'firstly/sqlAdmin'
</script>

<SqlAdmin />
```

The component ships prefilled queries (`Default`, `Tables & Sizes`, `Indexes`, `Database Size`); `queries?: Record<string, string | false>` merges over them by title (same title overrides, new title adds a button after the built-ins, `false` removes one), e.g. `<SqlAdmin queries={{ Default: 'SELECT * FROM "activities" LIMIT 10', Indexes: false }} />`. It logs results as `for AI: <rows>` in the browser console - so chrome-devtools / AI agents can grab them with `list_console_messages`.

`exec(sql, capabilities = ['read'])`: `read` = READ ONLY transaction over the extended protocol (one statement, no `commit; insert` escape), `write` = as is. Opt-in `tokens: { capabilities: ['read'], userFromId? }` adds bearer tokens (`<SqlTokens />`, same `POST /api/ff/sqlAdmin/exec` endpoint, `mintToken(name?, …)` - empty name = `swift-otter-3f9`) so a script or an AI on a dev machine can query prod; the token acts as its minter, answers one path only, needs a live session to mint/revoke, every call logged. Revoke (`update(id, { revokedAt })`) keeps the row and its calls; delete drops both and is refused on a live token, and `purgeTokens()` deletes every dead token at once. `sqlAdmin: false` registers no controller (and throws if `tokens` is set - they share the `exec` endpoint). The pg pool is taken from the data provider, nothing to pass.

Schema drift (FK indexes, PKs, nullability, orphan columns): opt in per check with `sqlAdmin({ drift: { entities: () => collectEntities(modules), relationIndexes: true, primaryKeys: true, nullable: true, orphanColumns: true } })`, then mount `<SqlDrift />` to dry-run / apply - prefer it over hand-written index migrations or `initApi` DDL. For a custom index in code: `sqlCreateIndex(Entity, ['a', 'b'], { ifNotExists: true })` from `firstly/sqlAdmin/server`. Both put `NULLS FIRST` on `allowNull` columns when `NullSort.order.asc` is `'NULLS FIRST'` (else Postgres skips the index on those sorts).

Which indexes to add: every now and then (a slow page, a new list or grid, before a release), capture the real queries with `withSqlCapture` (`firstly/sqlOptimizer/server`) and let the `ff-sql-opt` (optimizer) bin pick them, with EXPLAIN evidence and impact per route. The `sql-optimizer` skill runs that loop.

#### Writing SQL against a remult schema

The caller is a script or an AI that cannot see the database, and nearly every failed query is a misremembered identifier. Before writing SQL:

- **Read the entity files, they are the schema.** Table = the `@Entity`/`@FF_Entity` key, column = the field name. Don't dump `information_schema` to find out; when one specific table is unclear, `select column_name, data_type from information_schema.columns where table_name = 'activities'`.
- **Identifiers are camelCase and must be double-quoted.** `"createdAt"`, not `created_at` - unquoted, Postgres folds to lowercase and `createdat` does not exist. Table names too if they are not all-lowercase. firstly's own tables are `_ff_*`.
- **`@Fields.json` is `json`, not `jsonb`.** `?`, `@>`, `-` don't exist on it: cast first (`raw::jsonb ? 'calories'`).
- **One statement per call.** No `;`-chaining, no `explain analyze` on a write, no temp tables - a read token runs inside `BEGIN READ ONLY` over the extended protocol.
- **Read the error, it names the fix.** Failures come back as `column a.analysisversion does not exist · Did you mean "activities"."analysisVersion"? · [42703 at 8]` - Postgres' own `HINT` when there is one, else the closest catalog names.

From a terminal, use the `ff-sql` bin (`FF_SQL_TOKEN`, `--origin=`/`FF_SQL_ORIGIN`, `--api-path=`, `--json`, stdin) rather than hand-rolling curl - the mint screen copies the full line, nothing to configure. Prefer a heredoc over nested shell quotes:

```bash
FF_SQL_TOKEN=ffsql_… npx ff-sql --origin=https://my.app << 'SQL'
  select handle from "users" where "createdAt" > now() - interval '7 days'
SQL
```

## `FF_Allow` / `FF_Filter` - row-level helpers

Tiny helpers for the common "owner-only" / "admin or owner" patterns. `FF_Allow` is for `allowApi*` (per-row predicates), `FF_Filter` is for `apiPrefilter` / `backendPrefilter` (where-clauses). Both default the column name to `'userId'`.

**Pass the entity as a generic** (`FF_Allow.owner<Task>(...)`) for autocomplete and type-safety on the column name.

```ts
import { Fields } from 'remult'
import { FF_Allow, FF_Entity, FF_Filter } from 'firstly'

import { Roles } from '#lib/roles.js'

@FF_Entity<Task>('tasks', {
	// Owner-only writes:
	allowApiUpdate: FF_Allow.owner<Task>('userId'),
	allowApiDelete: FF_Allow.owner<Task>(), // defaults to 'userId'

	// Admin OR owner on writes:
	// allowApiUpdate: FF_Allow.ownerOr<Task>({ roles: [Roles.Admin] }),

	// Admin sees all, anyone else only their own:
	apiPrefilter: () => FF_Filter.ownerOr<Task>({ roles: [Roles.Admin] }),
})
export class Task {
	@Fields.id() id!: string
	@Fields.string() userId = ''
}
```

API:

- `FF_Allow.owner<T>(col?)` / `FF_Filter.owner<T>(col?)` - owner-only.
- `FF_Allow.ownerOr<T>({ col?, roles })` / `FF_Filter.ownerOr<T>({ col?, roles })` - admin (or any of `roles`) OR owner.

## Client stack - fetch & SSE middlewares

From root `'firstly'` (pure TS, framework-agnostic). Compose remult's `apiClient` clients from middlewares - typically once in the root layout:

```ts
import {
	stackHttpClient,
	stackSubscriptionClient,
	withHeader,
	withShortTermCache,
	withTabSharing,
} from 'firstly'

remult.apiClient.httpClient = stackHttpClient(
	withHeader('X-Correlation-Id', getCorrelationId),
	withShortTermCache({ ttlMs: 2000 }),
)
remult.apiClient.subscriptionClient = stackSubscriptionClient(withTabSharing())
```

- **`stackHttpClient(...mw)`** - compose `fetch` middlewares (outermost-first) over the base `fetch`. `withHeader(name, getValue)` sets a header when `getValue()` returns a value.
- **`withShortTermCache({ ttlMs?, shouldCache? })`** - tiny client-side cache: dedupes identical read requests (GET + remult's read-only `__action=get|groupBy` POSTs, keyed by URL+body) within the TTL (default 2000ms). Two components mounting the same query = one network call; failures evicted so the next call retries.
- **`stackSubscriptionClient(...mw)`** - compose a `SubscriptionClient`, bottoming out at `directSseSubscriptionClient()` (a public mirror of remult's internal SSE client).
- **`withTabSharing()`** - ONE real SSE connection shared across all same-origin tabs (leader via `navigator.locks`, fanout via `BroadcastChannel`). Why: the browser's ~6-connections-per-domain HTTP/1.1 limit. liveQuery-safe: leader handoff and reconnects fire `onReconnect` in every tab (queries resync); channel interest is refcounted per tab. No-ops in SSR.

(`withShortTermCache` + the subscription stack landed in firstly 0.8 - older versions lack them.)

## `ff` - reactive layer (Svelte 5)

`ff` (from `firstly/svelte`) exposes a Remult entity as Svelte runes. **Two shapes**, both take a
**reactive options getter**; read reactive state (`items`/`draft`/`loading`/`error`/...) in markup.
Imperative work stays on remult's `repo(E)`. Full chapter:
[firstly.fun /docs/svelte/ff](https://firstly.fun/docs/svelte/ff).

```svelte
<script lang="ts">
	import { ff } from 'firstly/svelte'

	// many = a list + an editing draft + writes. strategy: 'listen' | 'load' | 'paginate'
	const tasks = ff(Task).many(() => ({ where: { done: false } }), 'listen')
	// one = a single bound record in `item`
	const editor = ff(Task).one(() => ({ where: { id }, enabled: !!id }))
</script>

{#each tasks.items as t (t.id)}{t.title}{/each}
```

Key rules:

- **Two shapes only.** `ff(E).many(getter, strategy?)` owns the list (`items`) **and** the editing
  `draft` plus the writes. `ff(E).one(getter)` is a single record bound to `item`. The fetch
  `strategy` is `'paginate'` (default: page + `$count` + `more()`), `'listen'` (liveQuery,
  auto-updates), or `'load'` (a static one-shot).
- **The getter is reactive** - change `where`/`orderBy`/`enabled`/`pageSize` and it re-fetches (stale
  responses dropped). `orderBy` defaults to the entity's `defaultOrderBy`. Read SvelteKit `load` data
  through a `$derived`, never raw in the getter. `enabled: false` skips the query until it flips true.
- **Editing (`many`)**: `edit(row)` loads a row into `draft` (**pass the row, not its id** - so it
  works with any PK incl. composite `id: ['a','b']`); `create(...)` starts a blank draft; argless
  `save()` / `remove()` act on the `draft`; `save(row)` / `remove(row)` target any row; `cancel()`
  drops the draft (and clears `error`). The list reconciles **automatically** (`load` = sorted upsert,
  `paginate` = refresh, `listen` = liveQuery).
- **Writes never throw** (all shapes): `save()` resolves the row or `undefined`, `delete()` /
  `remove()` resolve `true` / `false`. Per-field messages land in `errors.<field>`, the rest in
  `error`. Write `if (await r.save()) close()`, not `try / catch`.
- **`edit` has two modes (why):** default `edit(row)` edits an isolated **clone** - instant (no fetch,
  no flicker), saving updates (the clone keeps remult's existing-row state), and `cancel()` leaves the
  list untouched. That's the "edit the row in front of me" case, so it's the default. `edit(row, {
  refetch: true })` re-reads fresh first (async, `draft` briefly `undefined` → guard `{#if draft}`) for
  when the list may be stale and you want the latest server values before editing.
- **Action+confirm orchestration (`many`)** - the confirm/show/cancel dance, on the handle:
  `confirmRemove(row, { message?, danger?, toast?, ... })` (confirm → `remove(row)` → auto
  `toast.fromError` on failure; resolves `{ ok }`, **never re-throws** - safe for
  `onclick={() => list.confirmRemove(row)}`), and `editInDialog(row, body, { refetch? })` /
  `createInDialog(body, { defaults? })` (seed `draft` → `dialog.show(body)` → always `cancel()` on
  close). The `body` snippet binds `draft` and calls `save()` itself (so a failed/validation save
  keeps the dialog open via `errors` / `error`); these just own the seed + cleanup.
- **Single record (`one`)**: bind a form to `item`; argless `save()` / `delete()` act on it;
  `create(...)` seeds a draft; `refresh()` re-fetches. It keeps the row it saved (no re-fetch unless a
  toOne key changed). `save(write)` routes through a BackendMethod with the same busy / `errors`;
  `run(op)` for any other write on the row.
- **`ff(E).draft(row?)`** = `one` without a query (no `$effect`: fine in a click handler). A held row
  is edited as a copy; plain values / nothing = a new row.
- **Same-row refresh is built in**: a save / delete through any handle refreshes the other handles
  showing that row (entity + id, composite too), so an `ff` write needs no reload. A
  handle with unsaved edits keeps them; a disabled one does nothing. Views outside `ff`:
  `onRowChanged(meta, row, fn)` / `isRowWatched(meta, row)`.
- **`onFirst((latest) => ...)`** (on **both** `many`
  and `one`) seeds editable `$state` once and never re-fires - why: a live source would otherwise
  re-run a `$derived`/`$effect` on every tick and clobber an in-progress edit. Read-only display →
  `$derived(handle.items[0])`; `onFirst` only when the seed must become editable.
- **Loading**: `loading` = `{ init, fetching, more, saving, deleting }`; `isBusy` / `isWriting` are
  derived rollups. Paginate-only: `hasNextPage`, `more()`, `aggregates.$count` (free, same request).
- **No `.repo` on the handle** - imperative reads/writes go through remult directly:
  `repo(E).insert/update/save/delete/deleteMany/findFirst/findId/count/...`. `.meta` **is** kept on
  every handle (labels/permissions): `r.meta.fields.<f>.caption`, `r.meta.apiInsertAllowed()` /
  `apiUpdateAllowed(item)` / `apiDeleteAllowed(item)` / `apiReadAllowed`. No `can*` helpers.
- **Reactive vs imperative**: `many`/`one` build an `$effect`, so create them at component init. For a
  click handler / async fn (no runes context) use remult's `repo(E)` (plain values, returns a Promise).
- **Make `items[0]` reliable**: "latest" follows your `orderBy` and the real SQL column type. Keep a
  datetime as `timestamptz` (a `@Fields.date()` stored as SQL `date` ties same-day rows and makes
  `date desc` non-deterministic; Remult won't ALTER an existing column, so verify at the DB).

Types: `FF_Many<T, Strategy>`, `FF_One<T>`, `FF_Draft<T>`, `FF_Errors<T>`, `FF_Builder<T>`,
`FF_RepoOptions`, `ManyStrategy`.

## `repoFetch` / `loadRepo` - reading in loads with API rules

`ff` is component-level (browser-only). In a SvelteKit **`load`**, a bare `repo()` reads the DB
privileged on SSR (API rules skipped - leaks) and calls the API on CSR: same line, different data,
plus a second query on hydration. Fix: bind a repo to `event.fetch`.

```ts
// +page.ts - API rules on SSR and CSR, ONE query (hydration replays the SSR response)
// or the primitive
import { loadRepo, repoFetch } from 'firstly/svelte'

export const load = loadRepo(async (repoClient, { params }) => ({
	task: await repoClient(Task).findFirst({ id: params.id }),
}))

export const load = async (event) => {
	const repoClient = repoFetch(event.fetch)
	return { tasks: await repoClient(Task).find() }
}
```

- Nothing global is mutated: parallel `+layout.ts` / `+page.ts` each get their own bound repo, and
  `invalidate('/api/...')` reruns the right load. The ambient remult (user, context) stays in charge.
- Name the bound repo `repoClient` - a bare `repo()` in the same file still reads the DB on SSR.
- `loadRepo` works for universal AND server loads (`satisfies PageLoad` or `PageServerLoad`); the
  event defaults to `LoadEvent | ServerLoadEvent`, so `{ params }`/`url` just work - annotate the
  event (`event: ServerLoadEvent`) for `cookies`/`locals`. In a server load, use it only when the
  load should see exactly what the API exposes (server fetch runs in-process, cookies forwarded);
  otherwise keep the privileged DB (gate rows with `backendPrefilter`). A bare `repo()` stays
  privileged either way; BackendMethods keep their own `allowed` gate.
- `repoFetch(fetch, { url })` overrides the API root per call; otherwise `remult.apiClient` config applies.
- TODO(remult): candidates to graduate into remult itself (only the `LoadEvent` default is kit-specific).
- Removed: `remultApiUniversalLoad` (its CSR path mutated the global `httpClient` - leaked between
  parallel loads), `remultApiServerLoad` and `withRemultFetch`. `firstly/svelte/server` now only
  exports `handleCaching`.

## Cell layer - metadata-driven grids & forms (Svelte 5)

Grids and forms are built from **field metadata** declared once on the entity and rendered anywhere -
published `<FF_Grid>` (needs `firstly/svelte/skin.css`) / `buildCells` / `<GroupFields>` plus the
copy-own `grid` boutique (`App_Group`). When building a grid, form, or any `FF_Cell` / `FF_CellValue` /
`hub` / `ui`-driven UI, read [`cell.md`](cell.md) for the full layer.

## `dialog` - headless dialogs (Svelte 5)

`dialog` (from `firstly/svelte`) is an async dialog layer. **Every `dialog.*` call resolves the same
`DialogResult` (`{ ok: true, data } | { ok: false }`) - ALWAYS read `.ok` (or destructure `{ ok }`);
never use the result as a boolean, the object is always truthy so `if (await dialog.confirm(...))`
silently always passes.** `dialog.show(body, opts)` (`body` = snippet receiving `close(result?)`) and
`dialog.open(component, { props })` resolve `{ ok, data }`; `dialog.confirm(message, { title?,
danger?, confirmLabel?, cancelLabel? })` resolves `{ ok }` (no `data`); `dialog.prompt({...})`
resolves `{ ok, data: string }`. `dialog.confirmDelete(topic?)` = destructive confirm, labels from
`<FF_Config messages={{ delete: { title, confirm, message: (topic) => ... } }}>`.
Titled dialog: `show`/`open` take `title` (label, message fn, or `{ caption, icon, href }`), `class`
(body wrapper) and `remove` (delete key on the title line, `true` once gone closes it, skips
`allowClose`); a body adds title-line keys with `dialogTitleActions(snippet)` during init.
`<FF_DialogActions oncancel saving? disabled? />` = cancel + submit footer inside the body's `<form>`,
labels `messages.cancel`/`messages.save`, skin `<FF_Config dialog={{ actions }}>`.
Mount `<FF_DialogManager />` once at the app root: it's **headless** (owns esc / scroll-lock /
stacking) and renders built-in **default** shell + confirm styled in semantic Tailwind tokens
(`bg-card`, `border-border`, `bg-primary`, `bg-destructive`, ...) so they inherit the app theme with
zero config. Pass `shell` / `confirm` snippets to fully restyle. Confirm labels are `LocalizedMessage`.
Confirm cancels with a ✕ top-right (`aria-label={cancelLabel}`), first in the DOM so it takes the
initial focus; a custom `confirm` snippet keeps that shape.

## `toast` - notifications (Svelte 5)

`toast` (from `firstly/svelte`) is a thin wrapper over [svelte-sonner](https://svelte-sonner.vercel.app)
(a direct firstly dependency - consumers install nothing). Mount `<FF_ToastManager />` once (it renders
sonner's `<Toaster>`; sonner props via `<FF_Config toast={{ position, richColors, ... }}>`).

**The first arg is the `description`** (the body) and **may contain HTML**. A bold **title** sits above
it; it **defaults per kind** (`error` → "Error", …) and is overridable via `opts.title`:

```ts
toast.error('Could not save the quote') // title "Error" + body
toast.success('Saved <b>3</b> rows', { title: '🎉 Done' })
toast.fromError(err) // error toast from any thrown value
```

`toast.success / error / info / warning (description, { title?, duration?, action? })`,
`toast.show(description, { kind? })`, `toast.fromError(err)`, `toast.dismiss(id?)`. Labels are
`LocalizedMessage` (string or message fn), resolved at call time. **Per-kind default titles are
localizable** via `<FF_Config messages={{ toast: { error, success, info, warning } }}>` (pass message
functions for i18n). `many.confirmRemove` uses `toast.fromError` on a failed delete.

**Security:** the description renders as **HTML** - pass only trusted/sanitized content, never raw
user or network/error text (XSS). `toast.fromError` HTML-escapes its extracted message, so error text
is always safe to show; titles are always plain text.

## `Icon` - one icon component (Svelte 5)

`<Icon data>` from `firstly/svelte` takes a Lucide node (`import { Skull } from 'lucide'`, the vanilla
package, stroke-drawn, `strokeWidth` tunable), mdi-style `d` path(s) (fill, e.g. DB-stored picker
icons), or an `<svg>` string. It replaces `@lucide/svelte`: `<Skull class="size-4" />` becomes
`<Icon data={Skull} size="1rem" />`. firstly's own `LibIcon_*` are Lucide nodes.

Server rendering defaults to `'sprite'`: each distinct icon once as a `<symbol>` + a `<use>` per
occurrence (icons visible before hydration, ~40 B more per icon than the box), no setup needed.
Override per app with `<FF_Config icon={{ ssr, strokeWidth }}>`: `false` sends an
empty sized box, drawn in the browser; `true` inlines everything (heaviest). The browser always draws
inline after hydration.

## Skin - the default look as CSS (Svelte)

`@import 'firstly/svelte/skin.css';` after Tailwind (plain CSS, works alone). Variables are `--ff-*`
(`--ff-panel`, `--ff-pri`, `--ff-tx`...), classes are `ff-*` (`ff-key`, `ff-ctl`, `ff-chk`, `ff-pop`,
`ff-tag`, `ff-panel`...); `FF_Select` and `FF_DateInput` wear it once imported. An app brands it by
overriding `--ff-*` after the import. The full list lives in the docs page `/docs/svelte/skin`.

## `stackHandleClientError` - stack `hooks.client.js` error handlers

`stackHandleClientError` (from `firstly/svelte`) composes `handleError` middlewares, mirroring
`stackHttpClient`. Middlewares run outermost-first; each either short-circuits (return without
calling `next`) or calls `next(input)`. The base masks only `kind: 'unknown'` errors as
`{ message: 'Something went wrong' }`; `error()` and framework errors keep their status and message
(Kit merges the hook's return over the caught error).

Kit reloads a failed navigation on its own when `updated.check()` sees a new version.
`withStaleDeployReload()` catches the rest: a CDN-cached `version.json` hiding the deploy, or a chunk
404 the browser cached. On a chunk-load error it refetches the failed chunks with `cache: 'reload'` (a
plain reload reuses the HTTP cache), then hard-reloads once (time-boxed one-shot guard, no reload
loop), passing every other error to `next`.

```js
// src/hooks.client.js
import { stackHandleClientError, withStaleDeployReload } from 'firstly/svelte'

export const handleError = stackHandleClientError(withStaleDeployReload(), (next) => (input) => {
	report(input.error) // your logging
	return next(input) // or return { message: 'Oops' } to stop here
})
```

Only chunk-load errors reload (a blind 404 reload would break client-side not-found routes).

`reloadOnStaleChunk()` covers what Kit leaves out: a lazy `import()` inside a component failing after
a deploy. It reloads only when `updated.check()` confirms a new version. Call it at the top of
`hooks.client.js`, in every app.

## `handleCaching` - deploy-safe `Cache-Control` headers

`handleCaching` (from `firstly/svelte/server`) is a `hooks.server.js` handle: HTML, API and **every
non-200** → `no-cache, no-store, must-revalidate`, so a CDN never serves a page pointing at a previous
deploy's chunks. It never sees `/_app/*`: adapters (adapter-node included) serve those files
statically, and Kit answers a missing one with a `max-age=0` 404 before hooks run.

CDN: respect origin headers, no "Browser Cache TTL" override. It turns those `max-age=0` 404s into
hours of cached 404s that a reload does not clear.

```js
// src/hooks.server.js
import { sequence } from '@sveltejs/kit/hooks'

import { handleCaching } from 'firstly/svelte/server'

export const handle = sequence(handleCaching /* , ...rest */)
```

## Prod server (adapter-node) - compression without breaking SSE

adapter-node ships **no compression** - a data-heavy page can send 100KB+ of uncompressed HTML.
Wrap the built handler with `@polka/compression` (streaming-safe; gzip by default, `brotli: true`
to enable), and **bypass remult's SSE endpoint** (`<apiPrefix>/stream`, default `/api/stream`) - a
compressed/buffered event stream stalls liveQuery, so `'listen'` never updates.

```js
// scripts/prod-server.js - `node scripts/prod-server.js` (also the Docker CMD)
import compression from '@polka/compression'
import polka from 'polka'

import { handler } from '../build/handler.js'

const compress = compression({ threshold: 1024 })

polka()
	.use((req, res, next) => {
		if (req.url.startsWith('/api/stream')) return next() // SSE: never compress
		compress(req, res, next)
	})
	.use(handler)
	.listen(Number(process.env.PORT ?? 3000))
```

`polka` + `@polka/compression` are runtime deps (not devDeps) - the script imports them in the
production image.

## i18n - `LocalizedMessage`

firstly's localizable-string convention (from `createValidators`, reused by `dialog.confirm`):

```ts
type LocalizedMessage = string | (() => string)
```

A literal for single-locale apps, or a **function** resolved at render / validation time - typically a
paraglide / i18next / lingui message function, so it tracks the current locale. firstly resolves it
with `resolveMessage(m)` (`typeof m === 'function' ? m() : m`). Pass the message _function_ (not a
pre-resolved string) so locale switches stay reactive:

```ts
import * as m from '#lib/paraglide/messages.js'

dialog.confirm(m.delete_confirm, { confirmLabel: m.delete, danger: true })
```

## 🛍️ Boutique (copy-paste)

Grab a boutique recipe with [`degit`](https://github.com/Rich-Harris/degit):

```bash
npx degit jycouet/firstly/packages/firstly/src/boutique/auth src/lib/modules/auth
```

Once copied, **it's your code**. Rewire imports (use your framework's env convention, e.g. `$app/env/private` in SvelteKit), adjust UI, plug in providers. Register its module the same way as an imported one:

```ts
import { auth } from '#lib/modules/auth/server/index.js'

export const api = remultApi({ modules: [auth({ ROLES_SUPER_ADMIN_EMAILS })] })
```

Full instructions live in each boutique's README.

## Roles Convention

Each module exposes a `Roles_<ModuleName>` object and users merge them into one app-wide `Roles`.

```ts
// Roles.ts
import { Roles_Cron } from 'firstly/cron'
import { Roles_Mail } from 'firstly/mail'
import { Roles_SqlAdmin } from 'firstly/sqlAdmin'

import { Roles_Auth } from '#lib/modules/auth/Roles_Auth.js'

export const Roles = {
	SuperAdmin: 'super-admin',
	...Roles_Auth, // Auth.Admin
	...Roles_Mail, // Mail.Admin
	...Roles_Cron, // Cron.Admin
	...Roles_SqlAdmin, // SqlAdmin.Admin
} as const
```

Use `Roles.*` in `allowApi*` decorators and assign them to users via the auth boutique: `permissions` on the user, or every role for the emails in `ROLES_SUPER_ADMIN_EMAILS`.

## Naming - `FF_` (firstly's) vs `App_` (yours)

The prefix tells you who owns the code:

- **`FF_` = firstly publishes it** - imported from the package, upgrades with it. Used for exports
  that could collide with user code: `FF_Entity`, `FF_Role`, `FF_Allow`, `FF_Filter`, `FF_Icon`,
  `FF_LogToConsole`, `FF_Many` / `FF_One` (reactive handle types), `FF_Grid` / `FF_CellValue`. If you
  see it in an import path, it's firstly's. Factory functions stay camelCase (e.g. `ff`).
- **`App_` = your app's** - the copy-own **boutique** version you degit into your codebase and own from
  then on (e.g. `App_Group`, copied from `GroupFields`). Often a boutique recipe is the same code as
  its `FF_` counterpart, just yours to restyle.
