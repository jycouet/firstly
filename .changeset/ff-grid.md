---
'firstly': minor
---

`FF_Grid` with search, filters, views, sort and sums, and the `FF_Config.grid.openForm` seam for your own form

A paginated `ff().many()` keeps the pages it has loaded after a write.

`ffConfig`, `setFFConfig` and the config types are typed again in the published package.

Breaking:

- the `data-ff-grid*` hooks and the bundled grid skin are gone: import `firstly/svelte/skin.css`
- the "More" button is replaced by loading on scroll
- the boutique `App_Grid` is removed: use `FF_Grid`
