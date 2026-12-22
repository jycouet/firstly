# firstly

## 0.23.2

### Patch Changes

- [#527](https://github.com/jycouet/firstly/pull/527) [`0ce909b`](https://github.com/jycouet/firstly/commit/0ce909b5a655456d6f3f2d85eff8665e6361ecbf) Thanks [@jycouet](https://github.com/jycouet)! - security(feedback): `FeedbackController` only reads and acts on issues of the configured repo and feedback milestones. `close`, `reOpen` and `addCommentOnIssue` re-read the issue server-side and ignore the caller's labels, number and title.

- [#528](https://github.com/jycouet/firstly/pull/528) [`ff3aecd`](https://github.com/jycouet/firstly/commit/ff3aecdad7d58073d6d01ec97ff8d7533edf13c3) Thanks [@jycouet](https://github.com/jycouet)! - fix(mail): the `_ff_mails` log keeps `sections` (and their links) only with `saveHtml`, like the html, and `mail({ saveHtml: true })` is no longer ignored

- [#524](https://github.com/jycouet/firstly/pull/524) [`c373403`](https://github.com/jycouet/firstly/commit/c37340314565d685fe010db474784f86f28f32f5) Thanks [@renovate](https://github.com/apps/renovate)! - fix(skin): `skin.css` declares the layer order, so Tailwind utilities win whichever stylesheet loads first

## 0.23.1

### Patch Changes

- [#517](https://github.com/jycouet/firstly/pull/517) [`f59f2f4`](https://github.com/jycouet/firstly/commit/f59f2f432a506a02f9445d78073a5dd2512f115c) Thanks [@jycouet](https://github.com/jycouet)! - `FF_Grid` fits its box more often, loading included: a snippet column is sized by what it prints, names fold on two lines before the table scrolls sideways, names are measured with the skin's case and letter spacing, no 96px floor per column. The sideways scrollbar is drawn on macOS. `skeletonRows` defaults to 25

- [#512](https://github.com/jycouet/firstly/pull/512) [`5b62a00`](https://github.com/jycouet/firstly/commit/5b62a00adae865eb16e9bef9424cb07a1d711d67) Thanks [@jycouet](https://github.com/jycouet)! - bump `vite-plugin-kit-routes` to `^1.2.0` (path params are now encoded: pass raw values to `route()`) and `@ui-sdk/*` to `0.1.0-beta.25`

- [#522](https://github.com/jycouet/firstly/pull/522) [`c50ebee`](https://github.com/jycouet/firstly/commit/c50ebeeceae1ef35941f24a96695560de6dbe2c7) Thanks [@jycouet](https://github.com/jycouet)! - `FF_Grid` relation filter lists its values in the relation's order (`findOptions.orderBy`, else the target's `defaultOrderBy`, else its caption field), 10 at a time with `Show more` and `10 / 57` under the list. `relationOptions` uses the same order

## 0.23.0

### Minor Changes

- [#508](https://github.com/jycouet/firstly/pull/508) [`b99e5f2`](https://github.com/jycouet/firstly/commit/b99e5f28eb7c4e7db78050a5dc72fb112db2d7e2) Thanks [@jycouet](https://github.com/jycouet)! - `FF_Grid` with search, filters, views, sort and sums, and the `FF_Config.grid.openForm` seam for your own form
  
  Its labels are English: translate them through `FF_Config.messages.grid`.
  
  Named filters: an entity declares `filters` with no field behind them, a grid shows one as a slot or a 3-state key (`{ filter: 'mine', key: true }`), and `FF_Filter.named(Entity, 'mine', true)` gives its `where`. Needs `@FF_Entity`.
  
  `writeParams` writes the grid's view, search and filters back to the link (`paramKeys` renames `view` and `search`, `paramOf` gives one filter as a link says it).
  
  `level` indents a tree, `rowMenu` gives each row its own menu, `createMenu` turns the `+` into a menu (shown whatever the insert rights: each item says itself whether it is disabled).
  
  A menu too wide for the screen stays inside it: a long `hint` goes under its caption.
  
  A paginated `ff().many()` keeps the pages it has loaded after a write.
  
  `ffConfig`, `setFFConfig` and the config types are typed again in the published package.
  
  Breaking:
  
  - the `data-ff-grid*` hooks and the bundled grid skin are gone: import `firstly/svelte/skin.css`
  - the "More" button is replaced by loading on scroll
  - the boutique `App_Grid` is removed: use `FF_Grid`

- [#508](https://github.com/jycouet/firstly/pull/508) [`b99e5f2`](https://github.com/jycouet/firstly/commit/b99e5f28eb7c4e7db78050a5dc72fb112db2d7e2) Thanks [@jycouet](https://github.com/jycouet)! - `firstly/svelte/skin.css`: the default skin as `--ff-*` variables and `ff-*` classes, with the look of `FF_Select` and `FF_DateInput`

## 0.22.0

### Minor Changes

- [#503](https://github.com/jycouet/firstly/pull/503) [`cf396fb`](https://github.com/jycouet/firstly/commit/cf396fb358a30704c04813b286ee8d53305b8771) Thanks [@jycouet](https://github.com/jycouet)! - `FF_Select` multiple: no more chips, the selection reads as one line, as many captions as fit then `+N`; the list's checks toggle.

## 0.21.0

### Minor Changes

- [#501](https://github.com/jycouet/firstly/pull/501) [`3db0dcc`](https://github.com/jycouet/firstly/commit/3db0dcc37068333f7c834a348264a00fe0edf66a) Thanks [@jycouet](https://github.com/jycouet)! - `FF_MenuItem.hint`: muted text on the right of an item, e.g. why it is disabled.

## 0.20.3

### Patch Changes

- [#499](https://github.com/jycouet/firstly/pull/499) [`9197385`](https://github.com/jycouet/firstly/commit/91973856b7d26517cfaba1a9d87cfc89edab82c3) Thanks [@jycouet](https://github.com/jycouet)! - fix(FF_DateInput): a click selects the part under it, digits replace it then move on to the next part (`4` as a day is `04`), left and right arrows move from part to part. Shift or PageUp/PageDown step a week on the day.

## 0.20.2

### Patch Changes

- [#498](https://github.com/jycouet/firstly/pull/498) [`6121d1e`](https://github.com/jycouet/firstly/commit/6121d1e7c8164e146b9b2107ccc385871d506b67) Thanks [@jycouet](https://github.com/jycouet)! - fix(FF_DateInput): editing one part of a written day no longer shifts digits into the next part (`07/12/2026`, two backspaces gave `12/20/26`; a digit typed after the `7` saved year 1220). Typing in a full part starts it over, Backspace/Delete step over a separator. New `editDayField` in `firstly/formats`.

- [#496](https://github.com/jycouet/firstly/pull/496) [`f25a416`](https://github.com/jycouet/firstly/commit/f25a416320aea3ff2601e58d6c749207dd95ccde) Thanks [@jycouet](https://github.com/jycouet)! - fix(docs): date page builds again (`<->` in the helpers table broke MDX)

## 0.20.1

### Patch Changes

- [#494](https://github.com/jycouet/firstly/pull/494) [`bead59d`](https://github.com/jycouet/firstly/commit/bead59d8e2e3af0b0a6420c016a1956f9d457d8d) Thanks [@jycouet](https://github.com/jycouet)! - fix(cell): sibling cells stay top-aligned (`Middle*` content align no longer centres cells of uneven height)

## 0.20.0

### Minor Changes

- [#489](https://github.com/jycouet/firstly/pull/489) [`5de5fbb`](https://github.com/jycouet/firstly/commit/5de5fbb647e505568201cc7860250e5a7d73e02e) Thanks [@jycouet](https://github.com/jycouet)! - feat(cell): `visible: (row) => boolean` on a cell hides it in `GroupFields` live on the draft, `--ff-spacing-y` sets the cell's vertical padding apart from `--ff-spacing`, and label + error align on their text baseline.

- [#490](https://github.com/jycouet/firstly/pull/490) [`8fbd1b8`](https://github.com/jycouet/firstly/commit/8fbd1b893450a679450be9e44e49fb3ab3198146) Thanks [@jycouet](https://github.com/jycouet)! - feat(dialog): titled dialog. `show`/`open` take `title`, `class` and `remove` (a delete key on the title line); a body adds title-line keys with `dialogTitleActions(snippet)`. New `<FF_DialogActions>` cancel / save footer, skinnable via `<FF_Config dialog={{ actions }}>`, labels from `messages.cancel` / `messages.save`.

### Patch Changes

- [#492](https://github.com/jycouet/firstly/pull/492) [`ff839e6`](https://github.com/jycouet/firstly/commit/ff839e6093789781b447cc6b5460460e0f2baae8) Thanks [@jycouet](https://github.com/jycouet)! - fix: `<FF_Config>` forwards `date` (the `FF_DateInput` default locale)

## 0.19.0

### Minor Changes

- [#487](https://github.com/jycouet/firstly/pull/487) [`21f1642`](https://github.com/jycouet/firstly/commit/21f1642345f869e1083e26f41b45ec3cb5a3efc7) Thanks [@jycouet](https://github.com/jycouet)! - feat: the default confirm cancels with a ✕ top-right instead of a cancel button. The ✕ takes the initial focus, so Enter no longer confirms on open.

- [#485](https://github.com/jycouet/firstly/pull/485) [`aef27cd`](https://github.com/jycouet/firstly/commit/aef27cda9c6e0bb2977362ebe03ded133ef18f51) Thanks [@jycouet](https://github.com/jycouet)! - - `FF_DateInput` (`firstly/svelte`): a day typed in the locale's order, taken as soon as it is complete; arrow keys step the part under the caret and announce on blur. Default cell input for `Fields.dateOnly`.
  - `firstly/formats`: day and time field helpers (`formatDayField`, `parseDayField`, `maskDayField`, `parseTimeField`, ...) and locale/zone helpers (`resolveDateLocale`, `todayIn`, `instantFromWallClock`, ...).

- [#486](https://github.com/jycouet/firstly/pull/486) [`05a856a`](https://github.com/jycouet/firstly/commit/05a856a311996ae71db7eb8ec530ffa8637c5702) Thanks [@jycouet](https://github.com/jycouet)! - feat(mail): refreshed default mail template. Renders in Outlook desktop, Gmail, Apple Mail and on mobile, supports dark mode, adds a preheader from the first section, and picks readable text on light brand colors. Same `toHtml` inputs.

## 0.18.0

### Minor Changes

- [#483](https://github.com/jycouet/firstly/pull/483) [`673ffb1`](https://github.com/jycouet/firstly/commit/673ffb1fe46d40efa1dd6ed62a4c3c15c9379c45) Thanks [@jycouet](https://github.com/jycouet)! - feat: `FF_Fields.currency` / `FF_Fields.percent`, `persisted(key, defaults)`, `dialog.confirmDelete(topic?)` (labels in `<FF_Config messages.delete>`, also used by `confirmRemove`), dark toast tones.
  
  `displayPercent(value, { locale?, digits? })` is locale-aware (`fr` stays the default) and dashes `null`. `FieldOptions` gains `suffix`, `suffixWithS`, `suffixEdit`, `suffixEditWithS` and `step`.

## 0.17.0

### Minor Changes

- [#479](https://github.com/jycouet/firstly/pull/479) [`5fa220e`](https://github.com/jycouet/firstly/commit/5fa220e346883c8e21a02300a38cb87d13aea278) Thanks [@jycouet](https://github.com/jycouet)! - feat(ff): `ff(E).draft(row?)`, per-field `errors`, `save(write?)` / `run(op)`, and same-row refresh: a save or delete through any handle refreshes the other handles showing that row (`onRowChanged` / `isRowWatched` for views outside `ff`).
  
  BREAKING: writes never throw. `save()` resolves the row or `undefined`, `delete()` / `remove()` resolve `true` / `false`; check the result instead of `try / catch`. `error` no longer carries field messages, read `errors.<field>`. A `one` no longer re-fetches after its own save.

## 0.16.2

### Patch Changes

- [#477](https://github.com/jycouet/firstly/pull/477) [`bcb2ebf`](https://github.com/jycouet/firstly/commit/bcb2ebf946a0fd09e14d6a51e8334494db0f3cbc) Thanks [@jycouet](https://github.com/jycouet)! - fix(grid): toOne relations are editable cells, not computed ones. `buildCells` default cells show a toOne in place of its key, `GroupFields` shows computed cells as values in edit mode, and `isComputedField` is exported.

## 0.16.1

### Patch Changes

- [#473](https://github.com/jycouet/firstly/pull/473) [`b99330b`](https://github.com/jycouet/firstly/commit/b99330b096da01658d34eb9e9ea97e180ee2b454) Thanks [@jycouet](https://github.com/jycouet)! - `FF_Select`: a preset value with `loadOptions` shows its caption once loaded

## 0.16.0

### Minor Changes

- [#432](https://github.com/jycouet/firstly/pull/432) [`b730821`](https://github.com/jycouet/firstly/commit/b730821b3b57d354a30570fcf7d143c8ab4ec02d) Thanks [@jycouet](https://github.com/jycouet)! - BREAKING: `dialog` and `toast` render on ui-sdk (svelte-sonner dropped). Focus returns to each layer's opener, confirm is a real `alertdialog`. Custom skins use the re-exported `FF_Dialog*` / `FF_AlertDialog*` parts, `ffAutofocus` / `ffTrapFocus` are removed, `<FF_Config toast>` takes ui-sdk region options.

- [#432](https://github.com/jycouet/firstly/pull/432) [`b730821`](https://github.com/jycouet/firstly/commit/b730821b3b57d354a30570fcf7d143c8ab4ec02d) Thanks [@jycouet](https://github.com/jycouet)! - feat: `FF_Select` (single, multiple with chips, server search, create) and `FF_Menu`, plus `firstly/svelte/layer.css` to import first in the app stylesheet

### Patch Changes

- [#460](https://github.com/jycouet/firstly/pull/460) [`2da2f88`](https://github.com/jycouet/firstly/commit/2da2f88ced960f78447e808edd8771d52fa8affc) Thanks [@jycouet](https://github.com/jycouet)! - feat(feedback): attach pictures and videos - `FeedbackController.uploadAttachment`, `attachments` arg on `createIssue` / `addCommentOnIssue`, helpers in `firstly/feedback`, `uploadGithubAttachment` in `firstly/feedback/server`, `FeedbackAttachmentPicker` in `firstly/feedback/svelte`

- [#465](https://github.com/jycouet/firstly/pull/465) [`b28e32c`](https://github.com/jycouet/firstly/commit/b28e32ccd8e23641a49f0f4bcb4c5a6082208cfb) Thanks [@jycouet](https://github.com/jycouet)! - - `stackHandleClientError`: the base masks only `unknown` errors, `error()` and framework errors keep their message
  - `withStaleDeployReload`: refetch failed chunks with `cache: 'reload'` before reloading, so a cached chunk 404 doesn't survive the reload
  - `handleCaching`: docs say what it actually sees (not `/_app/*`), plus a CDN note

- [#463](https://github.com/jycouet/firstly/pull/463) [`b532e07`](https://github.com/jycouet/firstly/commit/b532e0738c333f05dfa777073d91bd3f30d978d8) Thanks [@jycouet](https://github.com/jycouet)! - fix: `@layerstack/utils` is no longer a dependency (only the demo used it)

- [#464](https://github.com/jycouet/firstly/pull/464) [`e012b07`](https://github.com/jycouet/firstly/commit/e012b07b488d6c3a47497e35d1b4a26a4f4a0aa9) Thanks [@jycouet](https://github.com/jycouet)! - `<SqlTokens />`: after mint, copy a message without the token (agent asks for it through a secret prompt) plus the token alone, or one message with the token

## 0.15.0

### Minor Changes

- [#435](https://github.com/jycouet/firstly/pull/435) [`cee0dd2`](https://github.com/jycouet/firstly/commit/cee0dd29f261742fa254cf375a8bae52eb5e0984) Thanks [@jycouet](https://github.com/jycouet)! - `ff-sql-opt` CLI: picks Postgres indexes from captured queries with EXPLAIN evidence, ranked by real impact (calls x ms saved, per route and page). Capture with `withSqlCapture` from `firstly/sqlOptimizer/server`.

### Patch Changes

- [#448](https://github.com/jycouet/firstly/pull/448) [`e873330`](https://github.com/jycouet/firstly/commit/e873330cefc87a6ee99d62085c0d8aa951bf2518) Thanks [@jycouet](https://github.com/jycouet)! - fix(feedback): a failed metadata comment no longer fails `createIssue` / `addCommentOnIssue`, GitHub errors without `data` throw a clear error

- [#446](https://github.com/jycouet/firstly/pull/446) [`aa3dd22`](https://github.com/jycouet/firstly/commit/aa3dd229b4097ee2da44e764ce38273b3a199544) Thanks [@jycouet](https://github.com/jycouet)! - Bump `@kitql/helpers` to ^0.9.0, `vite-plugin-kit-routes` to ^1.1.3 and `vite-plugin-stripper` to ^0.11.0

- [#445](https://github.com/jycouet/firstly/pull/445) [`4d67d08`](https://github.com/jycouet/firstly/commit/4d67d08988c2784fa45b7aa8a385dfd4edcc17bb) Thanks [@jycouet](https://github.com/jycouet)! - fix(FF_Filter): `owner` / `ownerOr` match nothing when anonymous, no longer rows with a null owner

## 0.14.0

### Minor Changes

- [#433](https://github.com/jycouet/firstly/pull/433) [`e955c89`](https://github.com/jycouet/firstly/commit/e955c89630440451d19d2ac3f7ed6d9b0ff65c0c) Thanks [@jycouet](https://github.com/jycouet)! - feat(grid): ship the default skin in `@layer firstly` so consumer utilities win. With Tailwind v4, declare `@layer theme, base, firstly, components, utilities;` before `@import 'tailwindcss'`.

- [#418](https://github.com/jycouet/firstly/pull/418) [`87284a5`](https://github.com/jycouet/firstly/commit/87284a5b460c8011ca998b6dd03682a8877af5e8) Thanks [@jycouet](https://github.com/jycouet)! - Requires remult >= 3.5. sqlAdmin drift: index builders and relation index coverage follow remult `NullSort.order`, with `NULLS FIRST` on `allowNull` columns when `asc` is `NULLS FIRST`, and drop the other `X` / `X_NF` variant so the index swaps. `nullSort` overrides.

## 0.13.0

### Minor Changes

- [#428](https://github.com/jycouet/firstly/pull/428) [`6733f6c`](https://github.com/jycouet/firstly/commit/6733f6caebf91f04f5f7554c4ca487950e19bd16) Thanks [@jycouet](https://github.com/jycouet)! - `<Icon>` (Svelte 5) also draws Lucide icon nodes (`data={Skull}` from `lucide`, stroke-drawn, `strokeWidth`), so it can replace `@lucide/svelte`. Server rendering defaults to `'sprite'`: each distinct icon once as a `<symbol>` + a `<use>` per occurrence. App defaults go in `<FF_Config icon={{ ssr, strokeWidth }}>` (`ssr: false` for the old empty box).
  
  BREAKING: `LibIcon_*` are redrawn in Lucide style and are now `IconNode`s instead of path strings (except `LibIcon_Man`, `LibIcon_Woman`, `LibIcon_Empty`). `@mdi/js` is no longer a dependency. An `<Icon>` without `caption` is `aria-hidden`. Server-rendered icons are drawn (sprite) instead of an empty box.

## 0.12.1

### Patch Changes

- [#426](https://github.com/jycouet/firstly/pull/426) [`db738bc`](https://github.com/jycouet/firstly/commit/db738bc528347794a9d0b516b6c892cc0a850970) Thanks [@jycouet](https://github.com/jycouet)! - `firstly({ kitRoutes })` options now win over firstly's defaults: `format_page_route_id: false` keeps route keys without their groups.

## 0.12.0

### Minor Changes

- [#419](https://github.com/jycouet/firstly/pull/419) [`16cfc80`](https://github.com/jycouet/firstly/commit/16cfc808e55e7cdb275020052c6207a16b12ab66) Thanks [@jycouet](https://github.com/jycouet)! - `FF_Grid`: first sort click is `desc` for Date/Number columns (`asc` otherwise), override per cell with `firstSort`. On landing, the header arrow also reflects the entity `defaultOrderBy`.

- [#405](https://github.com/jycouet/firstly/pull/405) [`5324a64`](https://github.com/jycouet/firstly/commit/5324a6471fb20fdca6a6fb16970d2235192e0431) Thanks [@jycouet](https://github.com/jycouet)! - Add experimental `queryRepo` (`firstly/svelte/query`): `$derived(await queryRepo(E).find())` with API rules on SSR, no query on hydration, and plain `repo(E)` writes refreshing it.

- [#406](https://github.com/jycouet/firstly/pull/406) [`b2f1664`](https://github.com/jycouet/firstly/commit/b2f1664429490ebb989e4dbd8c0002b0cf6e2b37) Thanks [@jycouet](https://github.com/jycouet)! - New `reloadOnStaleChunk()` for `hooks.client`: a failed lazy import in a component reloads when a new version is deployed.

- [#406](https://github.com/jycouet/firstly/pull/406) [`dac5a18`](https://github.com/jycouet/firstly/commit/dac5a18c2164bb5bedd7bd729ba74cabee57fa26) Thanks [@jycouet](https://github.com/jycouet)! - SvelteKit 3 only (Node 22.17+), stay on `0.11.x` for Kit 2. `SP` navigates with `replace: true, reset: false`: `keepFocus` and `noScroll` in `gotoOpts` now throw, use `reset`. `firstly()` sets legacy decorators and nullifies `$app/env/private` on the client. `withStaleDeployReload` reads Kit 3's `handleError` input and skips preloads.

### Patch Changes

- [#425](https://github.com/jycouet/firstly/pull/425) [`59d01d6`](https://github.com/jycouet/firstly/commit/59d01d6f6e862b24b50853820bdac782b2dad64d) Thanks [@jycouet](https://github.com/jycouet)! - `SP.computing` stays `true` until the navigation lands, not just until `goto` is called.

## 0.11.0

### Minor Changes

- [#402](https://github.com/jycouet/firstly/pull/402) [`c19f427`](https://github.com/jycouet/firstly/commit/c19f427e24e5b9618bc1e8943ee0bc3f6b20aae1) Thanks [@jycouet](https://github.com/jycouet)! - sqlAdmin: `<SqlAdmin queries={{ ... }} />` merges app preset queries over the built-ins by title: same title overrides, new title adds a button, `false` removes one.

## 0.10.8

### Patch Changes

- [#393](https://github.com/jycouet/firstly/pull/393) [`37feeb8`](https://github.com/jycouet/firstly/commit/37feeb820a2a7867a449d14181e3be9f72df3ec5) Thanks [@jycouet](https://github.com/jycouet)! - Dependencies are `^` ranges instead of exact pins, so apps share one copy of each with their own deps. `tailwindcss` is no longer a dependency (firstly never imports it). `vite-plugin-kit-routes` 1.1.1 and `vite-plugin-stripper` 0.10.6 publish ranges too, so `@kitql/*` and `esrap` dedupe as well.

## 0.10.7

### Patch Changes

- [#388](https://github.com/jycouet/firstly/pull/388) [`7eca18a`](https://github.com/jycouet/firstly/commit/7eca18af4a55e2481dc81d38ba9e4f7f0d0f01a0) Thanks [@jycouet](https://github.com/jycouet)! - sqlAdmin: reads now run as a read-only Postgres role upserted at boot (`readPool`, default `'auto'`, `false` to opt out, or your own pool); `tokens.pool` is removed. SQL and results now travel encoded (`ffsql1:`) from `<SqlAdmin />` and `ff-sql`, so WAF rules stop blocking them; plain SQL still works.

## 0.10.6

### Patch Changes

- [#383](https://github.com/jycouet/firstly/pull/383) [`3d0353b`](https://github.com/jycouet/firstly/commit/3d0353b176afd765883c50f6bc10c352b752df28) Thanks [@jycouet](https://github.com/jycouet)! - sqlAdmin drift: entities in a non-`public` schema (e.g. `ff_auth.ba-accounts`) are checked in their own schema, a table not created yet is reported as `missing` instead of failing the whole apply, and errors show the real message and failing statement (no more `[object Object]`).

## 0.10.5

### Patch Changes

- [#380](https://github.com/jycouet/firstly/pull/380) [`84d2acf`](https://github.com/jycouet/firstly/commit/84d2acfb2898a83e9334442b72e7ff130b2f3991) Thanks [@renovate](https://github.com/apps/renovate)! - mail: nodemailer 10 (requires Node 20+; remote content fetched over HTTPS now validates TLS certificates).

- [#377](https://github.com/jycouet/firstly/pull/377) [`d200b62`](https://github.com/jycouet/firstly/commit/d200b62a027eda358ea4ead9be73bce5974b0e8d) Thanks [@jycouet](https://github.com/jycouet)! - sqlAdmin: server-only code is wrapped in `if (import.meta.env.SSR) { ... }`, so Vite 7 (Rollup) client builds no longer fail on `node:crypto` and the server helpers stay out of the client bundle.

- [#378](https://github.com/jycouet/firstly/pull/378) [`525ce42`](https://github.com/jycouet/firstly/commit/525ce424ba0affaec73e08e0c8cb906d20d21859) Thanks [@jycouet](https://github.com/jycouet)! - feedback & carbone: BackendMethod bodies are wrapped in `if (import.meta.env.SSR) { ... }`, so their server code (GitHub GraphQL queries, Carbone calls) no longer ships in the client bundle.

## 0.10.4

### Patch Changes

- [#375](https://github.com/jycouet/firstly/pull/375) [`b0aea3e`](https://github.com/jycouet/firstly/commit/b0aea3eef9d31339a7446e855f0dbc0c8690177f) Thanks [@jycouet](https://github.com/jycouet)! - sqlAdmin drift: `relationIndexes` skips relations keyed on a computed field (`sqlExpression` / `serverExpression`), which have no column to index and produced invalid SQL.

## 0.10.3

### Patch Changes

- [#372](https://github.com/jycouet/firstly/pull/372) [`09cf999`](https://github.com/jycouet/firstly/commit/09cf999c92fde427c013e4bfc24136f512abd3f3) Thanks [@jycouet](https://github.com/jycouet)! - sqlAdmin: opt-in schema drift checks (`drift: { relationIndexes, primaryKeys, nullable, orphanColumns }`) with a `<SqlDrift />` UI to dry-run and apply, plus `sqlCreateIndex` / `collectEntities` helpers.

## 0.10.2

### Patch Changes

- [#366](https://github.com/jycouet/firstly/pull/366) [`2c661f6`](https://github.com/jycouet/firstly/commit/2c661f6474b8614733e5494e7deda3cd069aed9c) Thanks [@jycouet](https://github.com/jycouet)! - `ff` handles: read failed writes through `errorMessage()`. Remult rejects with a plain object, not
  an `Error`, so `handle.error` used to end up as the string `[object Object]` on a 403.

## 0.10.1

### Patch Changes

- [#365](https://github.com/jycouet/firstly/pull/365) [`cf68997`](https://github.com/jycouet/firstly/commit/cf68997ca89672c2026ea502d197a670b942f4c0) Thanks [@jycouet](https://github.com/jycouet)! - Expose `firstly/cron` (`Roles_Cron`, `Cron`) so client code can import them, like `firstly/changeLog` already does.

- [#364](https://github.com/jycouet/firstly/pull/364) [`fcd660e`](https://github.com/jycouet/firstly/commit/fcd660ef5a8677f2dad6d4c8bc1017ae2fe46574) Thanks [@jycouet](https://github.com/jycouet)! - Accept SvelteKit 3 as a peer, prereleases included (`3.0.0-next.x`).

- [#362](https://github.com/jycouet/firstly/pull/362) [`993486d`](https://github.com/jycouet/firstly/commit/993486dd25b5c06def4874a3b3f95440bc79a845) Thanks [@jycouet](https://github.com/jycouet)! - sqlAdmin: failed queries now carry Postgres' HINT (or the closest catalog names) and the SQLSTATE, so `column a.analysisversion does not exist` comes back with `Did you mean "activities"."analysisVersion"?`. New `ff-sql` bin to run token SQL from a terminal (`--origin=`, `--api-path=`, `--json`, stdin, `FF_SQL_TOKEN`/`FF_SQL_ORIGIN`); the mint screen now copies the full command, so there is nothing to set up. Tokens can be named automatically (`swift-otter-3f9`); a dead token can be deleted - one by one, or every one of them via `purgeTokens()` - which takes its call log with it, while a revoke keeps it.

## 0.10.0

### Minor Changes

- [#358](https://github.com/jycouet/firstly/pull/358) [`f34be07`](https://github.com/jycouet/firstly/commit/f34be07119855025e9384ddff92f7a40dd46d8bb) Thanks [@jycouet](https://github.com/jycouet)! - sqlAdmin: `exec(sql, capabilities = ['read'])` replaces the `notReadOnly` flag - reads run in a READ ONLY transaction over the extended protocol (one statement). Opt-in `tokens` (bearer tokens to run SQL from a script or an AI through the same `exec` endpoint; acts as the minter, logged) + `<SqlTokens />`; `sqlAdmin: false` registers no controller (throws when combined with `tokens`).

## 0.9.4

### Patch Changes

- [#352](https://github.com/jycouet/firstly/pull/352) [`53ec5e1`](https://github.com/jycouet/firstly/commit/53ec5e12f744ed207b9fce6fa80f3bc9b4918a92) Thanks [@jycouet](https://github.com/jycouet)! - feedback: `getIssues` returned nothing when `milestones.labels_filters` was unset (GitHub treats `labels: []` as "match nothing"); the filter is now omitted in that case.

## 0.9.3

### Patch Changes

- [#349](https://github.com/jycouet/firstly/pull/349) [`b285731`](https://github.com/jycouet/firstly/commit/b285731fe8e6cd41e5a257a044524486319e5544) Thanks [@jycouet](https://github.com/jycouet)! - feedback: `getIssues` now returns `labels` (names), `createdAt` and `updatedAt` per issue; `createIssue` accepts an optional `labels: string[]` applied on top of `create_label`.

- [#351](https://github.com/jycouet/firstly/pull/351) [`9701c40`](https://github.com/jycouet/firstly/commit/9701c404c7c2e6e2f94a7e3eab536b6a55d0c9c2) Thanks [@jycouet](https://github.com/jycouet)! - `withShortTermCache`: mutations (POST writes, PUT, PATCH, DELETE) now clear the cache once they settle, so a follow-up refresh no longer serves the pre-mutation read.

## 0.9.2

### Patch Changes

- [#347](https://github.com/jycouet/firstly/pull/347) [`2a6576c`](https://github.com/jycouet/firstly/commit/2a6576ce7955ad73b38b3c07a3daf7c0fde78525) Thanks [@jycouet](https://github.com/jycouet)! - fix(sqlAdmin): read-only queries no longer fail with "nested transactions not allowed" on Postgres

## 0.9.1

### Patch Changes

- [#344](https://github.com/jycouet/firstly/pull/344) [`857d7b3`](https://github.com/jycouet/firstly/commit/857d7b3b272ae6bc6b0ca7ccff7d838c4f463bc6) Thanks [@jycouet](https://github.com/jycouet)! - - BackendMethods of `mail`, `sqlAdmin`, `feedback` and `carbone` now carry an `apiPrefix` (`/api/ff/mail/sendTest`, `/api/ff/sqlAdmin/exec`, ...) so a host app method with the same name (e.g. its own `sendTest`) can no longer shadow them.
  - `WriteMail` / `LastMails` read the semantic theme tokens (`bg-card`, `border-border`, `text-primary`, ...) like `SqlAdmin` instead of a hardcoded slate palette.
  - `SqlAdmin`: the write toggle is a static "Allow writes" checkbox; the label no longer flips with the state.

## 0.9.0

### Minor Changes

- [#341](https://github.com/jycouet/firstly/pull/341) [`ea9b4b6`](https://github.com/jycouet/firstly/commit/ea9b4b67544dc755374b3178c22082dac986472e) Thanks [@jycouet](https://github.com/jycouet)! - svelte: added `repoFetch(fetch)` and `loadRepo(loadFn)` - bind a repo to a load's `event.fetch` so API rules apply on SSR, hydration reuses the SSR response (one query), and parallel `+layout.ts`/`+page.ts` loads can't leak into each other. Removed `remultApiUniversalLoad`, `remultApiServerLoad`, `withRemultFetch`; migrate to `loadRepo` (works for universal AND server loads) or the `repoFetch(event.fetch)` primitive.

## 0.8.1

### Patch Changes

- [#335](https://github.com/jycouet/firstly/pull/335) [`c551a73`](https://github.com/jycouet/firstly/commit/c551a730969252e89b0a1d1a59a54580a380237b) Thanks [@jycouet](https://github.com/jycouet)! - Add `handleCaching` (`firstly/svelte/server`): a `hooks.server.js` handle setting deploy-safe `Cache-Control` headers - immutable for `/_app/immutable/*` 200s, no-store for HTML/API and all non-200s (a cached 404 chunk would brick the client until "disable cache").

## 0.8.0

### Minor Changes

- [#318](https://github.com/jycouet/firstly/pull/318) [`89cb7ee`](https://github.com/jycouet/firstly/commit/89cb7ee93ee783283156c0adeda8b642233f6876) Thanks [@jycouet](https://github.com/jycouet)! - feat: `withShortTermCache` http middleware (dedupes identical read requests within a TTL) and `stackSubscriptionClient` + `withTabSharing` (one shared SSE connection across tabs via `navigator.locks`, with liveQuery resync on leader handoff and reconnect)

- [#322](https://github.com/jycouet/firstly/pull/322) [`fdcc2b7`](https://github.com/jycouet/firstly/commit/fdcc2b7249d737b9bdb08de6feeddc37ca86a952) Thanks [@jycouet](https://github.com/jycouet)! - svelte: add `stackHandleClientError(...middlewares)` and a `withStaleDeployReload()` middleware for `hooks.client.js`, mirroring `stackHttpClient`. Stack your own error handlers alongside stale-deploy recovery: `withStaleDeployReload` hard-reloads once on a chunk-load failure (time-boxed guard, no reload loop), trusting the failure signal instead of `updated.check()` (which lies behind a CDN caching `version.json`).

### Patch Changes

- [#321](https://github.com/jycouet/firstly/pull/321) [`27579a1`](https://github.com/jycouet/firstly/commit/27579a135f970e92b4f491c9c735b8200a49a73e) Thanks [@jycouet](https://github.com/jycouet)! - svelte: re-export `ffTrapFocus` from `firstly/svelte` so custom dialog shells can trap Tab focus without copying the implementation.

- [#325](https://github.com/jycouet/firstly/pull/325) [`0ae3295`](https://github.com/jycouet/firstly/commit/0ae32956dbe3e601e9e194a1275128b7d07612a3) Thanks [@jycouet](https://github.com/jycouet)! - sqlAdmin: run queries read-only by default (Postgres `READ ONLY` transaction, opt out via a UI checkbox), fix the missing row count, add a "copy as markdown" button, and restyle against the semantic theme tokens so it inherits the host app's theme.

## 0.7.3

### Patch Changes

- [#315](https://github.com/jycouet/firstly/pull/315) [`3403d6c`](https://github.com/jycouet/firstly/commit/3403d6cffa657ad04acdac26024bdf6e989df7b4) Thanks [@jycouet](https://github.com/jycouet)! - cron: quieter logs by default - a tick only logs `done in Xms` when it took at least `logs.ended` ms (default 100; `true` = always, `false` = never). `starting` and `result` lines are opt-in, `logs.setup` can silence the registration line. If `onTick` throws, the run is now stored as `failed` (error in `result`), always logged, and no longer leaks the concurrency slot.

## 0.7.2

### Patch Changes

- [#313](https://github.com/jycouet/firstly/pull/313) [`501d922`](https://github.com/jycouet/firstly/commit/501d92220ec32a19622eed403c85f445c3ccc68e) Thanks [@jycouet](https://github.com/jycouet)! - `remultApiServerLoad` reads through `event.fetch` instead of `TestApiDataProvider`: concurrency-safe on released remult (no process-global static swap), and the API side runs the app's real auth/hooks.

## 0.7.1

### Patch Changes

- [#309](https://github.com/jycouet/firstly/pull/309) [`a47b6a7`](https://github.com/jycouet/firstly/commit/a47b6a75285a0643342b35107963c3f56dbd71ca) Thanks [@jycouet](https://github.com/jycouet)! - Add `remultApiUniversalLoad` (`firstly/svelte`) and `remultApiServerLoad` (`firstly/svelte/server`): wrap a SvelteKit load so plain `repo()` reads apply the entity's API rules (`allowApiRead` / `apiPrefilter`) as the current user. The universal one binds to `event.fetch` (SSR + CSR); the server one dispatches in-process via `TestApiDataProvider`.

## 0.7.0

### Minor Changes

- [#293](https://github.com/jycouet/firstly/pull/293) [`b70928c`](https://github.com/jycouet/firstly/commit/b70928c23ef5e6392abfdd9c57df03e009855abe) Thanks [@jycouet](https://github.com/jycouet)! - Add the cell layer: metadata-driven grids/forms over remult.
  - **Published** (`firstly/svelte`): `buildCells` / `displayCell` / `<FF_Cell>` / `<FF_CellValue>` / `<GroupFields>` + the `FF_Config.cell` registry, with `%` widths, configurable per-column `sortable` (`defaultSortable`), and a `component`/`props` escape (lazy `CellComponent` thunks). Config is the SSoT on the entity via a new `hub` option on `EntityOptions`. **Plus `<FF_Grid>`** - a batteries-included demo grid (default skin + input, zero setup).
  - **Boutique** (`src/boutique/grid`, copy-own): `App_Grid` / `App_Group` shells you degit to own the look.
  - `DemoGrid` / `DemoForm` removed.

## 0.6.3

### Patch Changes

- [#298](https://github.com/jycouet/firstly/pull/298) [`626db86`](https://github.com/jycouet/firstly/commit/626db8664ddcd480bc941ba38c51aaee742188c3) Thanks [@jycouet](https://github.com/jycouet)! - fix(deps): declare `@kitql/helpers` as a runtime dependency

  `esm/index.js` does `import * as h from '@kitql/helpers'` (and re-exports it /
  builds `ff_Log` from it), but the package only listed it under
  `devDependencies`. Consumers that didn't happen to hoist it got
  `Cannot find module '@kitql/helpers'` at runtime. Moved it into `dependencies`.

## 0.6.2

### Patch Changes

- [#296](https://github.com/jycouet/firstly/pull/296) [`ae7d8ec`](https://github.com/jycouet/firstly/commit/ae7d8ec532e677d42e1e5730c1ef58a29bb32062) Thanks [@jycouet](https://github.com/jycouet)! - fix(svelte): portal `FF_DialogManager` panels to `<body>`

  Dialog/confirm/prompt panels rendered wherever `<FF_DialogManager>` sat in the
  layout - inside the app root that the manager marks `inert` to trap focus. When
  the `inert` effect won the race against the panel's autofocus, the whole panel
  stopped receiving pointer events (real clicks died; `elementFromPoint` returned
  `<body>`; AT saw it as "ignored"), while synthetic `.click()` still worked - so
  it looked fine in tests but was dead under a real mouse.

  Panels are now portaled to `<body>` (true siblings of the app root, matching the
  existing design comment), so inerting the root never touches them. The
  now-obsolete `root.contains(activeElement)` race-guard is dropped, so the
  background is reliably inerted again.

## 0.6.1

### Patch Changes

- [#294](https://github.com/jycouet/firstly/pull/294) [`7e8c2af`](https://github.com/jycouet/firstly/commit/7e8c2afa7806cf3383d64b048e8f3b9b5b19d237) Thanks [@jycouet](https://github.com/jycouet)! - ff: add `onNew` and `onIssue` lifecycle hooks to the reactive handle (and make `onFirst` chainable)
  - **`onItem(record => …)`** (`one` mode) / **`onItems(items => …)`** (list modes) - run after each fetch with the loaded data, mirroring the handle's `.item` / `.items` (replaces the old `storeList`/`storeItem` `onNewData`). `onItem` fires only when a row is found - a not-found goes to `onIssue`. `onFirst` stays the once-only seed.
  - **`onIssue(issue => …)`** - runs when a read doesn't yield the expected data. `issue` is `{ kind: 'notFound' | 'forbidden' | 'error', status?, message? }`; switch on `kind` to react (e.g. redirect). A `one` query that resolves with no row reports `{ kind: 'notFound', status: 404 }`; a rejected read reports `forbidden` (403) or `error`.
  - All three hooks are now chainable: `ff(E).one(getter).onIssue(…).onNew(…).onFirst(…)`.
  - **`ff(E).one()` accepts `{ id }` or `{ where }`** (mutually exclusive - a type error if both). `{ id }` loads by primary key via `findId` (no `_sort`/`_limit` on a unique lookup, and dedups with other findId callers); `{ where }` loads via `findFirst` (with optional `orderBy`). `{ id }` re-runs reactively when the id changes.

## 0.6.0

### Minor Changes

- [#286](https://github.com/jycouet/firstly/pull/286) [`0de3038`](https://github.com/jycouet/firstly/commit/0de3038769bd30f7449f3185d9556bb5966eea6f) Thanks [@jycouet](https://github.com/jycouet)! - Add `<FF_Config>` (`firstly/svelte`): an SSR-safe, context-scoped provider for app-wide UI config, read by firstly components during init. First consumer is the dialog: set default `confirm` / `cancel` / `ok` labels once and your `shell` / `confirm` / `prompt` snippets in one place, instead of passing them on every `dialog.confirm(...)` / `<FF_DialogManager>`.

  Precedence is explicit prop > `<FF_Config>` > built-in. Pass message **functions** (paraglide / i18next) for labels and they re-resolve on every render, so locale changes are picked up for free. `dialog.confirm` / `dialog.prompt` no longer bake `'Confirm'` / `'Cancel'` / `'OK'` at call time - omitted labels resolve at render via the nearest `<FF_Config>` (then the built-in). Also exports `ffConfig()` (read) and `setFFConfig()` (advanced).

- [#286](https://github.com/jycouet/firstly/pull/286) [`d364fe2`](https://github.com/jycouet/firstly/commit/d364fe22211a2d7a7acbb58afc367bae1a7e911d) Thanks [@jycouet](https://github.com/jycouet)! - Add a headless async `dialog` layer (`firstly/svelte`): `dialog.show(body)`, `dialog.confirm(message)`, `dialog.prompt(opts)`, rendered through a single `<FF_DialogManager>` you mount once. Built-in defaults are theme-adaptive via semantic Tailwind tokens; pass `shell` / `confirm` / `prompt` snippets to fully restyle. Ships `ffAutofocus`, Escape/scroll-lock/stacking, and a `LocalizedMessage` (string or fn) for labels. `dialog.open(Component, { props })` opens a dialog from a component + props, inferring the result type from the component's `close: DialogClose<T>` prop (no call-site generic).

  One result contract for all three: they resolve a `DialogResult` (`{ ok: true, data } | { ok: false }`). `confirm` carries no `data` (read `.ok`); `prompt`'s `data` is the trimmed string (so cancel vs empty-string is unambiguous - `{ ok: false }` vs `{ ok: true, data: '' }`); `show<T>` carries `T`. See `/docs/svelte/dialog`.

- [#286](https://github.com/jycouet/firstly/pull/286) [`fcafe26`](https://github.com/jycouet/firstly/commit/fcafe26833a018aea9e5fe2313120173a112eb80) Thanks [@jycouet](https://github.com/jycouet)! - Replace `ffRepo` with a cleaner `ff` surface: `ff(E).many(getter, strategy?)` (a list + editing draft + writes) and `ff(E).one(getter)` (a single bound record). `load`/`listen`/`paginate` are now the `strategy`, not separate verbs. Imperative work moves to remult's `repo(E)` (no `.repo` on the handle); `.meta` stays. Adds an exported `DemoForm` alongside `DemoGrid`.

### Patch Changes

- [#288](https://github.com/jycouet/firstly/pull/288) [`7133d3c`](https://github.com/jycouet/firstly/commit/7133d3c31c276f2932a8c7efeaca3cd5e05a51b5) Thanks [@jycouet](https://github.com/jycouet)! - Add `many` action+confirm orchestration and a `toast` (`firstly/svelte`):
  - `ff(E).many().confirmRemove(row, opts?)` (confirm → remove → auto error-toast, never re-throws), `editInDialog(row, body, opts?)` and `createInDialog(body, opts?)` (seed draft → `dialog.show` → cancel on close).
  - `toast` + `<FF_ToastManager>` - a `LocalizedMessage`-aware wrapper over svelte-sonner (a new direct dependency). First arg is the **description** (HTML allowed); the bold **title** moves to `opts.title` and defaults per kind, localizable via `<FF_Config messages.toast>`. See `/docs/svelte/toast`.

## 0.5.1

### Patch Changes

- [#282](https://github.com/jycouet/firstly/pull/282) [`a93d4c8`](https://github.com/jycouet/firstly/commit/a93d4c8815da30f2c4d701ddd7e3d8cdf39fd8f5) Thanks [@jycouet](https://github.com/jycouet)! - ffRepo (svelte): leaner surface. Rename `firstOnce` → `onFirst`; remove `draft`, `first`, `insert`, `update`, `deleteMany`. List handles (`load`/`listen`/`paginate`) are now read-only - write via `.repo` (+ `addItem`/`updateItem`/`removeItem` to reconcile). Editing lives on `one`/`create()` with argless `save()`/`delete()`.

  New `DemoGrid` (from `firstly/svelte`): a generic inline-CRUD table over any entity - props `entity` + `fields`, headers/placeholders from each field's `caption`.

## 0.5.0

### Minor Changes

- [#274](https://github.com/jycouet/firstly/pull/274) [`6114148`](https://github.com/jycouet/firstly/commit/61141482a06f0a006ae148f0645146c073a2fb3c) Thanks [@jycouet](https://github.com/jycouet)! - **BREAKING (svelte): `FF_Repo` class -> `ffRepo()` factory.** The reactive repo wrapper now takes a reactive options getter and a mode (`load` / `listen` / `paginate` / `one`), with built-in mutations (no-arg `save()`/`delete()` target the loaded `item`), client-side list reconcilers (`addItem`/`updateItem`/`removeItem`, with `addItem` positioning), `firstOnce`/`draft`, and permissions via `r.meta`. The old `new FF_Repo(E, { findOptions })` class is removed.

  One rule: anything not under `.repo` is reactive; every imperative read/write lives on `.repo` (the plain remult repo). The builder no longer hoists `findFirst`/`findId`/`insert`/... - use `ffRepo(E).repo.*`.

  Also new: `infiniteScroll` (svelte attachment, pairs with `paginate`), `stackHttpClient`/`withHeader` (core), `FF_Filter.containsWords` (multi-field search filter), `splitTrim` (formats), and exported types including the umbrella `FF_Repo` handle plus `FF_RepoBuilder`/`FF_RepoLoad`/`FF_RepoLive`/`FF_RepoPaginate`/`FF_RepoOne`/`QueryOptionsHelper`/`AggregateOptions`.

  Migration (see `/docs/svelte/ff-repo`):
  - `new FF_Repo(E, { findOptions: { where } })` -> `ffRepo(E).load(() => ({ where }))`
  - `new FF_Repo(E, { queryOptions })` + `.query()/.queryMore()/.queryRefresh()` -> `ffRepo(E).paginate(() => ({ ... }))` + `.more()/.refresh()`
  - `r.globalError` -> `r.error`
  - `r.fields` -> `r.meta.fields`; `r.metadata.apiInsertAllowed()` -> `r.meta.apiInsertAllowed()`
  - `repo(r.ent).update(...)` / `.insert(...)` -> `r.update(...)` / `r.insert(...)`
  - `r.aggregates.$count` unchanged; `skipAutoFetch` -> `enabled: false`

## 0.4.5

### Patch Changes

- [#270](https://github.com/jycouet/firstly/pull/270) [`ba5eec6`](https://github.com/jycouet/firstly/commit/ba5eec6b0099127c9b5424dd3fb44184b4c70b28) Thanks [@jycouet](https://github.com/jycouet)! - fix(core): add explicit return type to `FF_Entity` so its `.d.ts` is emitted.

  The inferred return type referenced a non-portable remult internal, so svelte-package silently skipped generating `FF_Entity.d.ts`. Consumers using the published package got `FF_Entity` typed as `any`, which made every entity option callback (`saving`, `displayValue`, ...) implicitly `any`.

## 0.4.4

### Patch Changes

- [#268](https://github.com/jycouet/firstly/pull/268) [`deb2aa3`](https://github.com/jycouet/firstly/commit/deb2aa3b2ad48e346e902812a4b22cba2e0c74ce) Thanks [@jycouet](https://github.com/jycouet)! - fix(carbone): export `Roles_Carbon` under its real name (was wrongly aliased to `Roles_Mail`, colliding with `firstly/mail`).

  Also expose `CarboneController` and the carbone entity classes from `firstly/carbone`, and `changeLogEntities` from `firstly/changeLog`, so consumers no longer need deep file imports.

## 0.4.3

### Patch Changes

- [#265](https://github.com/jycouet/firstly/pull/265) [`9105a8b`](https://github.com/jycouet/firstly/commit/9105a8b4ee47121fdfd8c33419c43bfa75f75c5c) Thanks [@jycouet](https://github.com/jycouet)! - mail: store `attachments` count in `Mail.metadata` so the admin UI can show how many files were sent.

## 0.4.2

### Patch Changes

- [#258](https://github.com/jycouet/firstly/pull/258) [`43f3f77`](https://github.com/jycouet/firstly/commit/43f3f77aa34f064720c90cdd240ac050a360ecf6) Thanks [@jycouet](https://github.com/jycouet)! - `firstly/changeLog`: export the `ChangeLog` entity class so apps can declare `@Relations` to it (e.g. linking changelog rows back to a `User`).

- [#253](https://github.com/jycouet/firstly/pull/253) [`6e203da`](https://github.com/jycouet/firstly/commit/6e203dab7bcbfe043c087703e8c199d42916015f) Thanks [@jycouet](https://github.com/jycouet)! - `firstly/mail`: export `MailSection`, persist nodemailer response into `Mail.metadata.transport` (so provider IDs like Resend's `re_...` are recoverable from the DB), ship drop-in `<WriteMail />` + `<LastMails />` admin components and an opt-in `MailController.sendTest` BackendMethod (`mail({ enableTest: true })`), plus a Resend docs section. Root: new `errorMessage(err)` helper that handles native `Error`, remult `ErrorInfo` rejections, and falls back to JSON instead of `[object Object]`.

- [#252](https://github.com/jycouet/firstly/pull/252) [`a4ee628`](https://github.com/jycouet/firstly/commit/a4ee628262ac290901039eba77cdf508dde48a2e) Thanks [@jycouet](https://github.com/jycouet)! - `firstly/sqlAdmin`: drop daisyUI dep, style with raw Tailwind, and add docs page.

## 0.4.1

### Patch Changes

- [#250](https://github.com/jycouet/firstly/pull/250) [`53916ad`](https://github.com/jycouet/firstly/commit/53916ad519835a47e3598afb68ce6d84356af944) Thanks [@jycouet](https://github.com/jycouet)! - Add `firstly/sqlAdmin` module: a drop-in `<SqlAdmin />` Svelte component plus a `BackendMethod` controller gated by `Roles_SqlAdmin.SqlAdmin_Admin` (or `FF_Role.FF_Role_Admin`). The component ships with prefilled queries (DB size, table sizes, indexes) and logs results as `for AI: <rows>` to the browser console for chrome-devtools / AI-agent inspection. `sqlAdmin({ path })` logs an AI hint on server start pointing to the page (default `/sql/admin`).

  Add `FF_Allow` and `FF_Filter` helpers (exported from `firstly`) for owner-only / admin-or-owner row checks and prefilters - usable in `allowApi*` and `apiPrefilter`. Both accept an entity generic (`FF_Allow.owner<Task>('userId')`) for type-safe column names; `col` defaults to `'userId'` if omitted. The `ownerOr<T>({ col?, roles })` variants are shortcuts for the "admin (or any role) OR owner" pattern.

## 0.4.0

### Minor Changes

- [#239](https://github.com/jycouet/firstly/pull/239) [`b70967d`](https://github.com/jycouet/firstly/commit/b70967d0536298ec6659653da45eaa9e8b8e7fb0) Thanks [@jycouet](https://github.com/jycouet)! - BREAKING: Remove unused legacy components from `firstly/svelte`: `FF_Cell` (+ `FF_Cell_Caption/Display/Edit/Error/Hint`), `FF_Form`, `FF_Grid`, `FF_Layout`, `FF_Config` (+ `ff_Config.svelte.ts` with `daisyTheme`, `defaultTheme`, `emptyTheme`, `getTheme`, `setTheme`, `getDynamicCustomField`, `setDynamicCustomField`, `getClasses`, `FF_Theme`). Also removed `customField.ts` (`DynamicCustomField`, `CellMetadata`, `FieldGroup`, `getLayout`, and the related `FieldOptions.ui` / `EntityOptions.ui.getLayout` Remult module augmentations). Drops the `FF_Repo.getLayout()` instance method and the `internals/select/Select2.svelte` internal.

  Also deletes the duplicate dead `svelte/dialog/` tree (the canonical `dialog()` API is exported from `firstly/internals` and backed by `ui/dialog/`).

  Internal: removes the `task` demo module and its demo routes (`demo/FF_Cell`, `demo/FF_Form_Grid`, `demo/FF_Layout`, `demo/FF_Simple`).

- [#239](https://github.com/jycouet/firstly/pull/239) [`6589feb`](https://github.com/jycouet/firstly/commit/6589feba930250ffd842891f169faabfa498312b) Thanks [@jycouet](https://github.com/jycouet)! - Move `BaseEnum`, `FF_Entity`, `common` (`FF_Role`) source files from `lib/internals/` to `lib/core/`. The public export path is still `firstly/core`, which now also exports `FF_Role` (previously only available via `firstly/internals`) alongside the existing `BaseEnum`, `BaseEnumOptions`, `FF_Entity`, `isError`, `BaseItem`, `BaseItemLight`, `FF_Icon`. Consumers should migrate remaining `FF_Role` imports from `firstly/internals` to `firstly/core`.

- [#239](https://github.com/jycouet/firstly/pull/239) [`c4d2ee4`](https://github.com/jycouet/firstly/commit/c4d2ee4a4b7a1441c985c62b55f9fbacbfe02b9b) Thanks [@jycouet](https://github.com/jycouet)! - BREAKING: Fold `firstly/core` into the root `firstly` export.

  `lib/utils/` (types + `tw`) moves into `lib/core/`. The `lib/core/index.ts` barrel is now empty — all core, frontend-safe primitives (`BaseEnum`, `BaseEnumOptions`, `BaseItem`, `BaseItemLight`, `FF_Icon`, `FF_Entity`, `FF_Role`, `isError`, `tryCatch`, `tryCatchSync`, `ResolvedType`, `UnArray`, `RecursivePartial`, `tw`) are re-exported from `lib/index.ts`, so consumers should import them from `'firstly'` directly.

  The `./core` subpath is removed from `package.json` exports. Migrate `from 'firstly/core'` -> `from 'firstly'`.

  Also moves the `RemultContext.feedbackOptions` module augmentation from `FeedbackController.ts` into `feedback/index.ts`, because some bundlers mangle `declare module 'remult'` inside a file that also has `@BackendMethod` decorators.

- [#239](https://github.com/jycouet/firstly/pull/239) [`b382619`](https://github.com/jycouet/firstly/commit/b3826192a26e529c45f78dffa59f9955e92f3257) Thanks [@jycouet](https://github.com/jycouet)! - BREAKING: Remove the `firstly` CLI.

  The `bin` entry, the `./bin` export path, and `src/lib/bin/cmd.ts` are gone. Drops the `@clack/prompts` and `@kitql/internals` deps that only the CLI used.

- [#239](https://github.com/jycouet/firstly/pull/239) [`64c4644`](https://github.com/jycouet/firstly/commit/64c4644d8c75d7b757a2d4a4128cd0b4f5799c50) Thanks [@jycouet](https://github.com/jycouet)! - BREAKING: Remove the `firstly({ ... })` server wrapper and the `./server`, let's now just use remult Modules

- [#239](https://github.com/jycouet/firstly/pull/239) [`a784113`](https://github.com/jycouet/firstly/commit/a784113217ba477fc36de3fee7ba6e82c8248cf5) Thanks [@jycouet](https://github.com/jycouet)! - BREAKING: Remove `ModuleFF` and the `modulesFF` option.

  Use `Module` from `remult/server` directly (it has all the same features: `key`, `priority`, `entities`, `controllers`, `initApi`, `initRequest`, nested `modules`). Remult also ships its own `modulesFlatAndOrdered`, so firstly's version is gone too. The `firstly({ ... })` wrapper now only accepts remult's native `modules` option.

  Migration:

  ```ts
  // before
  import { ModuleFF } from 'firstly/server'
  new ModuleFF({ name: 'foo', modulesFF: [...] })

  // after
  import { Module } from 'remult/server'
  new Module({ key: 'foo', modules: [...] })
  ```

  If you used `m.log`, create your own: `const log = new Log(key)` at module scope and reference it from `initApi` / `initRequest`.

- [#239](https://github.com/jycouet/firstly/pull/239) [`7e49152`](https://github.com/jycouet/firstly/commit/7e49152d3af4f2ca40635ec0e1112a7ffa0de786) Thanks [@jycouet](https://github.com/jycouet)! - BREAKING: Remove the deprecated internal `sveltekit` module and the `RemultContext.setHeaders` / `setCookie` / `deleteCookie` augmentation it set up.

  Nothing consumed those context methods. The module itself was marked `@deprecated` and was only auto-wired through `firstly({ ... })`. `remult.context.request` (the `RequestEvent`) is still augmented, so headers and cookies can be set via `remult.context.request.setHeaders(...)` / `remult.context.request.cookies.set(...)` directly.

### Patch Changes

- [#239](https://github.com/jycouet/firstly/pull/239) [`b70967d`](https://github.com/jycouet/firstly/commit/b70967d0536298ec6659653da45eaa9e8b8e7fb0) Thanks [@jycouet](https://github.com/jycouet)! - Bump deps: `nodemailer` 7 → 8 (+ `@types/nodemailer`), `tailwindcss` + `@tailwindcss/vite` 4.1.14 → 4.2.2, `vite-plugin-watch-and-run` 1.7.5 → 1.8.0, `@playwright/test` 1.58.2 → 1.59.1.

## 0.3.0

### Minor Changes

- [#232](https://github.com/jycouet/firstly/pull/232) [`fec8bc0`](https://github.com/jycouet/firstly/commit/fec8bc088733d63ce6752b0a764b786f80b736cb) Thanks [@jycouet](https://github.com/jycouet)! - BREAKING: Remove deprecated lucia-style auth module (`firstly/auth`, `firstly/auth/server`).

  Migrate to `better-auth` (see remult docs). Removed deps: `@oslojs/*`, `arctic`, `bcryptjs`.
  Also removed `packages/ui` (was only used for the auth UI).

### Patch Changes

- [#221](https://github.com/jycouet/firstly/pull/221) [`0b08040`](https://github.com/jycouet/firstly/commit/0b0804001c9a5bdff560fbcbb8b511c626d260f8) Thanks [@jycouet](https://github.com/jycouet)! - bump deps

## 0.2.1

### Patch Changes

- [#198](https://github.com/jycouet/firstly/pull/198) [`fa88af1`](https://github.com/jycouet/firstly/commit/fa88af1b1f405801dca642b243d4afdc9494de68) Thanks [@jycouet](https://github.com/jycouet)! - [BREAKING] - `FF_Fields.dateOnly` and `FF_Fields.string` are removed, use `Fields.dateOnly` and `Fields.string` instead. _(allowNull & required are now fully independent! Like in remult)_

- [#185](https://github.com/jycouet/firstly/pull/185) [`9689241`](https://github.com/jycouet/firstly/commit/9689241824fb7066e019e64d6a8afdb439fc6838) Thanks [@jycouet](https://github.com/jycouet)! - sendMail() return data & error now

- [`a4e3c6e`](https://github.com/jycouet/firstly/commit/a4e3c6ecf52dd48c10115214109426a0e35e5e8b) Thanks [@jycouet](https://github.com/jycouet)! - fix auth ui (with new remult 3.1)

## 0.2.0

### Minor Changes

- [#176](https://github.com/jycouet/firstly/pull/176)
  [`1859bba`](https://github.com/jycouet/firstly/commit/1859bbaff86d3592900c7a18de1491203f8ebe8d)
  Thanks [@jycouet](https://github.com/jycouet)! - align with remult 3.1 (cuid to id)

### Patch Changes

- [#172](https://github.com/jycouet/firstly/pull/172)
  [`ab633f5`](https://github.com/jycouet/firstly/commit/ab633f59964f437c636f84c06e0ba82d11954c0a)
  Thanks [@jycouet](https://github.com/jycouet)! - new module https://carbone.io/ 🎉

## 0.1.3

### Patch Changes

- [`2348b71`](https://github.com/jycouet/firstly/commit/2348b7172d67b2357daf6cc57fbbd69d13345505)
  Thanks [@jycouet](https://github.com/jycouet)! - export `withChangeLog` to chain options for
  `@Entity`

- [`51cbd73`](https://github.com/jycouet/firstly/commit/51cbd7318797bf740627ae4cac8cc5074f7dab5e)
  Thanks [@jycouet](https://github.com/jycouet)! - export @kitql/helper as `h`

## 0.1.2

### Patch Changes

- [`e4d8b67`](https://github.com/jycouet/firstly/commit/e4d8b673787beee6d28e36aac1a404f49d690fb8)
  Thanks [@jycouet](https://github.com/jycouet)! - export interface for `changeLog` Module

## 0.1.1

### Patch Changes

- [`847af7a`](https://github.com/jycouet/firstly/commit/847af7a6d33224884032c80f63cb489106e6d40a)
  Thanks [@jycouet](https://github.com/jycouet)! - export mail & cron roles from client bundle

## 0.1.0

### Minor Changes

- [#140](https://github.com/jycouet/firstly/pull/140)
  [`94b2188`](https://github.com/jycouet/firstly/commit/94b2188c78772f94e7835ab933fcebbe2a37703c)
  Thanks [@jycouet](https://github.com/jycouet)! - [BREAKING] - deprecate firstly module in favor of
  remult module

  ```diff
  remultApi({
  --	modules: [],   // firstly modules
  ++	modulesFF: [], // firstly modules (deprecated)
  ++  modules: [],   // remult modules
  })

  Then, you can use `modules` level of `remult`

  ```

- [#153](https://github.com/jycouet/firstly/pull/153)
  [`f8ca698`](https://github.com/jycouet/firstly/commit/f8ca698aa2b4ec7cfe77f6e63486c0bf9a124946)
  Thanks [@jycouet](https://github.com/jycouet)! - all root import ... from `firstly` moved to
  `firstly/internals` (we will gradually add them back when needed

### Patch Changes

- [#117](https://github.com/jycouet/firstly/pull/117)
  [`407ed4d`](https://github.com/jycouet/firstly/commit/407ed4db8f4b99f234932965b870d51f6a9c07ca)
  Thanks [@jycouet](https://github.com/jycouet)! - need to pass `redirect` to handleAuth manually

- [#102](https://github.com/jycouet/firstly/pull/102)
  [`f0effb9`](https://github.com/jycouet/firstly/commit/f0effb9e2dfa3f1c3070bc27c498d7f1e1ed877d)
  Thanks [@jycouet](https://github.com/jycouet)! - Prepare JYC 016

- [`c4606c5`](https://github.com/jycouet/firstly/commit/c4606c5ad5c0c9d90c830d99d1d2a919dc3750ec)
  Thanks [@jycouet](https://github.com/jycouet)! - role to roles

- [#108](https://github.com/jycouet/firstly/pull/108)
  [`cf100f4`](https://github.com/jycouet/firstly/commit/cf100f40a8462eca51acff3ac5d8779da78816ec)
  Thanks [@jycouet](https://github.com/jycouet)! - fix import paths

- [#117](https://github.com/jycouet/firstly/pull/117)
  [`f30c737`](https://github.com/jycouet/firstly/commit/f30c73781d8f50da08fcdc25f1f7611133ea8b0c)
  Thanks [@jycouet](https://github.com/jycouet)! - switch mail engine to sailkit

- [#117](https://github.com/jycouet/firstly/pull/117)
  [`5e1d67e`](https://github.com/jycouet/firstly/commit/5e1d67eb8f75127c3d729945e20b22c40184ee20)
  Thanks [@jycouet](https://github.com/jycouet)! - [BREAKING] - Auth Identifier got removed in favor
  of name in User table.

- [#110](https://github.com/jycouet/firstly/pull/110)
  [`0c66f11`](https://github.com/jycouet/firstly/commit/0c66f114dd95f65c0407abddbd647a66769142eb)
  Thanks [@jycouet](https://github.com/jycouet)! - add github in default ui (if configured)

## 0.1.0-next.5

### Patch Changes

- [`c4606c5`](https://github.com/jycouet/firstly/commit/c4606c5ad5c0c9d90c830d99d1d2a919dc3750ec)
  Thanks [@jycouet](https://github.com/jycouet)! - role to roles

## 0.1.0-next.4

### Minor Changes

- [#153](https://github.com/jycouet/firstly/pull/153)
  [`f8ca698`](https://github.com/jycouet/firstly/commit/f8ca698aa2b4ec7cfe77f6e63486c0bf9a124946)
  Thanks [@jycouet](https://github.com/jycouet)! - all root import ... from `firstly` moved to
  `firstly/internals` (we will gradually add them back when needed

## 0.1.0-next.3

### Minor Changes

- [#140](https://github.com/jycouet/firstly/pull/140)
  [`94b2188`](https://github.com/jycouet/firstly/commit/94b2188c78772f94e7835ab933fcebbe2a37703c)
  Thanks [@jycouet](https://github.com/jycouet)! - [BREAKING] - deprecate firstly module in favor of
  remult module

  ```diff
  remultApi({
  --	modules: [],   // firstly modules
  ++	modulesFF: [], // firstly modules
  })

  Then, you can use `modules` level of `remult`
  ```

### Patch Changes

- [#117](https://github.com/jycouet/firstly/pull/117)
  [`407ed4d`](https://github.com/jycouet/firstly/commit/407ed4db8f4b99f234932965b870d51f6a9c07ca)
  Thanks [@jycouet](https://github.com/jycouet)! - need to pass `redirect` to handleAuth manually

- [#117](https://github.com/jycouet/firstly/pull/117)
  [`f30c737`](https://github.com/jycouet/firstly/commit/f30c73781d8f50da08fcdc25f1f7611133ea8b0c)
  Thanks [@jycouet](https://github.com/jycouet)! - switch mail engine to sailkit

- [#117](https://github.com/jycouet/firstly/pull/117)
  [`5e1d67e`](https://github.com/jycouet/firstly/commit/5e1d67eb8f75127c3d729945e20b22c40184ee20)
  Thanks [@jycouet](https://github.com/jycouet)! - [BREAKING] - Auth Identifier got removed in favor
  of name in User table.

## 0.0.16-next.2

### Patch Changes

- [#110](https://github.com/jycouet/firstly/pull/110)
  [`0c66f11`](https://github.com/jycouet/firstly/commit/0c66f114dd95f65c0407abddbd647a66769142eb)
  Thanks [@jycouet](https://github.com/jycouet)! - add github in default ui (if configured)

## 0.0.16-next.1

### Patch Changes

- [#108](https://github.com/jycouet/firstly/pull/108)
  [`cf100f4`](https://github.com/jycouet/firstly/commit/cf100f40a8462eca51acff3ac5d8779da78816ec)
  Thanks [@jycouet](https://github.com/jycouet)! - fix import paths

## 0.0.16-next.0

### Patch Changes

- [#102](https://github.com/jycouet/firstly/pull/102)
  [`f0effb9`](https://github.com/jycouet/firstly/commit/f0effb9e2dfa3f1c3070bc27c498d7f1e1ed877d)
  Thanks [@jycouet](https://github.com/jycouet)! - Prepare JYC 016

## 0.0.15

### Patch Changes

- [#98](https://github.com/jycouet/firstly/pull/98)
  [`0d708f6`](https://github.com/jycouet/firstly/commit/0d708f605dc9d2943730f68ebf99c1d2f8a49926)
  Thanks [@jycouet](https://github.com/jycouet)! - prepare JYC 0.0.15

## 0.0.14

### Patch Changes

- [#85](https://github.com/jycouet/firstly/pull/85)
  [`993f733`](https://github.com/jycouet/firstly/commit/993f73374591f134d76e30f8b5e4402b4d3112d0)
  Thanks [@jycouet](https://github.com/jycouet)! - prepare JYC 014

## 0.0.13

### Patch Changes

- [#66](https://github.com/jycouet/firstly/pull/66)
  [`7d8b323`](https://github.com/jycouet/firstly/commit/7d8b323b49d7d76b6d59ec887ed2e37a2238f201)
  Thanks [@jycouet](https://github.com/jycouet)! - prepare JYC 013

## 0.0.12

### Patch Changes

- [#64](https://github.com/jycouet/firstly/pull/64)
  [`782ef9c`](https://github.com/jycouet/firstly/commit/782ef9c8a1d967950e4c17de59b3225bc28df5c2)
  Thanks [@jycouet](https://github.com/jycouet)! - prepare JYC 012

## 0.0.11

### Patch Changes

- [#56](https://github.com/jycouet/firstly/pull/56)
  [`a1e8de0`](https://github.com/jycouet/firstly/commit/a1e8de0a8871b8f1aa6cd81ee20d24f6a3da4c3f)
  Thanks [@jycouet](https://github.com/jycouet)! - export changeLog module and not changeLogs

## 0.0.10

### Patch Changes

- [#51](https://github.com/jycouet/firstly/pull/51)
  [`803023a`](https://github.com/jycouet/firstly/commit/803023a6257c0bfb9396bc0a7bd454bd1281e26c)
  Thanks [@jycouet](https://github.com/jycouet)! - prepare 0.0.10

## 0.0.9

### Patch Changes

- [#43](https://github.com/jycouet/firstly/pull/43)
  [`46cfc39`](https://github.com/jycouet/firstly/commit/46cfc39090fc448a22c5ca95e45507a31ab8e2e0)
  Thanks [@jycouet](https://github.com/jycouet)! - better enum filter, grid action left/right, bump
  deps, opti session check, action after createOptionWhenNoResult

## 0.0.8

### Patch Changes

- [#27](https://github.com/jycouet/firstly/pull/27)
  [`66711b2`](https://github.com/jycouet/firstly/commit/66711b2373c69006d7ae5f06d8f4a6cb0e43670b)
  Thanks [@jycouet](https://github.com/jycouet)! - fix the session creation on signIn! (+default
  expiration is 30 days)

- [#27](https://github.com/jycouet/firstly/pull/27)
  [`0657c5c`](https://github.com/jycouet/firstly/commit/0657c5ca8b81673b493a6815a196a8c5351ecdf0)
  Thanks [@jycouet](https://github.com/jycouet)! - add uiStaticPath option in auth module to
  overwrite where are the static files for the module (dev option)

## 0.0.7

### Patch Changes

- [#25](https://github.com/jycouet/firstly/pull/25)
  [`54f2f6a`](https://github.com/jycouet/firstly/commit/54f2f6a833c1977c3163e91ce3172fa8edc9da47)
  Thanks [@jycouet](https://github.com/jycouet)! - adding e2e tests for accounts

- [#25](https://github.com/jycouet/firstly/pull/25)
  [`943e9d0`](https://github.com/jycouet/firstly/commit/943e9d0b6d5d6a631dc78661d188a76f254d4632)
  Thanks [@jycouet](https://github.com/jycouet)! - rename name to identifier in db

## 0.0.6

### Patch Changes

- [#23](https://github.com/jycouet/firstly/pull/23)
  [`c188eb3`](https://github.com/jycouet/firstly/commit/c188eb3d81a9e75b246387512621b5213bbe8dbd)
  Thanks [@jycouet](https://github.com/jycouet)! - fix auth & mail (logs & co)

## 0.0.5

### Patch Changes

- [#20](https://github.com/jycouet/firstly/pull/20)
  [`5b365a4`](https://github.com/jycouet/firstly/commit/5b365a474619f611b0eb0bfe38bbbb262acb3a7e)
  Thanks [@jycouet](https://github.com/jycouet)! - [BREAKING] Renaming almost all exports! (Some
  `FF_` and `ff_` only when direct collision with other packages)

- [#20](https://github.com/jycouet/firstly/pull/20)
  [`b1ea110`](https://github.com/jycouet/firstly/commit/b1ea1101c45c137e477a937a8c6d130b346b2bb9)
  Thanks [@jycouet](https://github.com/jycouet)! - tweak cli, update github auth

## 0.0.4

### Patch Changes

- [#16](https://github.com/jycouet/firstly/pull/16)
  [`ac00e70`](https://github.com/jycouet/firstly/commit/ac00e703af515009bbe7e078998f77ef3a9e9ce5)
  Thanks [@jycouet](https://github.com/jycouet)! - WIP next version / split client & server imports.

## 0.0.3

### Patch Changes

- [`aab33e7`](https://github.com/jycouet/firstly/commit/aab33e7681b06c8336c263471a87b97cc6186c6e)
  Thanks [@jycouet](https://github.com/jycouet)! - deploy ui in package (test!)

## 0.0.2

### Patch Changes

- [`f127fc7`](https://github.com/jycouet/firstly/commit/f127fc78e00f6464d8fbbebc10f3ffb43402fcc3)
  Thanks [@jycouet](https://github.com/jycouet)! - publish firstly for the first time ;)
