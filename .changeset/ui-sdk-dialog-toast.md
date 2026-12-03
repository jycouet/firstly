---
'firstly': minor
---

BREAKING: `dialog` and `toast` render on ui-sdk (svelte-sonner dropped). Focus returns to each layer's opener, confirm is a real `alertdialog`. Custom skins use the re-exported `FF_Dialog*` / `FF_AlertDialog*` parts, `ffAutofocus` / `ffTrapFocus` are removed, `<FF_Config toast>` takes ui-sdk region options.
