---
'firstly': minor
---

feat(dialog): titled dialog. `show`/`open` take `title`, `class` and `remove` (a delete key on the title line); a body adds title-line keys with `dialogTitleActions(snippet)`. New `<FF_DialogActions>` cancel / save footer, skinnable via `<FF_Config dialog={{ actions }}>`, labels from `messages.cancel` / `messages.save`.
