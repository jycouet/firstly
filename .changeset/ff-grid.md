---
'firstly': minor
---

`FF_Grid` with search, filters, views, sort and sums, and the `FF_Config.grid.openForm` seam for your own form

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
