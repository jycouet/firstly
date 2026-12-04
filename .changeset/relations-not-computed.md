---
'firstly': patch
---

fix(grid): toOne relations are editable cells, not computed ones. `buildCells` default cells show a toOne in place of its key, `GroupFields` shows computed cells as values in edit mode, and `isComputedField` is exported.
