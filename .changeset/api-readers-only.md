---
'firstly': patch
---

security: module entities (`_ff_change_logs`, `_ff_mails`, `_ff_crons`, `_ff_sql_tokens`, `_ff_sql_token_calls`, `carboneTemplates`, `carboneLogs`) expose no row to API callers without read access, on every API action.
