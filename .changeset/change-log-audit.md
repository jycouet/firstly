---
'firstly': patch
---

fix(changeLog): `_ff_change_logs` is read-only through the API (`ChangeLog.Admin` reads, nobody writes), and values of fields the API hides (`includeInApi` not `true`) are logged as `***`
