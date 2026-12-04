---
'firstly': minor
---

feat(ff): `ff(E).draft(row?)`, per-field `errors`, `save(write?)` / `run(op)`, and same-row refresh: a save or delete through any handle refreshes the other handles showing that row (`onRowChanged` / `isRowWatched` for views outside `ff`).

BREAKING: writes never throw. `save()` resolves the row or `undefined`, `delete()` / `remove()` resolve `true` / `false`; check the result instead of `try / catch`. `error` no longer carries field messages, read `errors.<field>`. A `one` no longer re-fetches after its own save.
