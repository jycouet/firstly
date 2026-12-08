---
'firstly': patch
---

security(changeLog): values of fields with a restricted `includeInApi` (`false`, a role, a function) are logged as `***`. `_ff_change_logs` is read-only over the API (`allowApiRead: ChangeLog.Admin`), rows are written server-side only.
