# firstly

A thin opinionated layer on top of [Remult](https://remult.dev), published to npm as `firstly`. Public repo: name only public projects, and word a security fix as the rule it enforces.

## Where things live

- `packages/firstly/src/lib` is the npm package. A new entry point also needs its `exports` in `packages/firstly/package.json`.
- `packages/firstly/src/boutique` holds recipes apps copy as is: import from `firstly/...`, the way an app would.
- `packages/firstly/src/routes` and `src/modules` are the demo app, which the e2e tests drive.
- `docs` is [firstly.fun](https://firstly.fun). Some files there are generated on build: edit `.claude/skills/*` (served to apps as installable skills) and the boutique READMEs instead.

A change to the public API updates its docs page and `.claude/skills/firstly` in the same PR.

## Conventions

- Server-only code goes inside `if (import.meta.env.SSR) { ... }`. The negated early return leaves it in the client bundle.
- Component styles go in a cascade layer (`firstly`, or `components` for the grid and the skin), so an app's utilities win.
- Dependency versions live in the catalogs of `pnpm-workspace.yaml`. `lib-dep-publish` holds ranges, published as is.
- Tests that need runes (`$state`, `$effect`) are named `*.svelte.spec.ts`: they run in a real browser.
- A change in `src/lib` that apps can notice carries a changeset, written by hand in `.changeset/<slug>.md`: one line, `minor` for a feature, `patch` for a fix.

## Checks

CI runs these, all from the root, with any `BETTER_AUTH_SECRET` set (the demo loads the auth recipe):

```bash
pnpm -r lint # changed files only; `pnpm -r format` fixes
pnpm -F firstly compile
pnpm -r check
pnpm -r test:unit:ci
pnpm -r test:e2e # run it alone: 10s timeouts flake on a busy machine
```

Docs changes: `pnpm -F docs build`, which CI skips.
