# Cell layer - metadata-driven grids & forms (Svelte 5)

Grids and forms are built from **field metadata** declared once on the entity and rendered anywhere
(see [firstly.fun /docs/svelte/cell](https://firstly.fun/docs/svelte/cell)). Two halves:

- **📦 Published** (`firstly/svelte`): `buildCells(meta, cells?)`, `displayCell`, `<FF_Cell>`,
  `<FF_CellValue>` (renders a cell's value incl. the component escape), `<GroupFields>` (shared form
  body), `DefaultInput`, the `FF_Config.cell` registry, the `hub` entity config + types. **Plus
  `<FF_Grid>`**: search, filters, views, sort and sums, in `firstly/svelte`. It needs
  `firstly/svelte/skin.css` (`--ff-*` variables, `ff-*` classes); mount `<FF_DialogManager>` once.
- **🛍️ Boutique** (`src/boutique/grid`, copy-own - degit when you want to own the look): `App_Group`
  (bound record), `Input`. (`FF_` = firstly's, `App_` = yours - full rule in the SKILL.md Naming
  section.)

Key rules:

- **Metadata is SSoT.** Per-field UI hints live on the field via `ui` (a firstly augmentation of
  remult `FieldOptions`): `width`/`marginLeft`/`marginRight` are **% of the row**, plus `align`,
  `inputType` (override the editor), `order`, and `mobile: {…}` (screens `<= 40rem`). Also
  `placeholder` and `href: (row)=>string` (renders a `field_link`). Escape hatches on a `CellInput`
  config: `cellSnippet`, `component` (a lazy `() => Comp` / `() => import('./x.svelte')` thunk) +
  `props` + `rowToProps`, `sortable` (columns sort by default; per-cell wins), `class`, `visible:
  (row) => boolean` (form only, hides the cell live on the draft). Without an entity, `<FF_Cell ui>`
  takes the same `ui` as a plain prop. Padding: `--ff-spacing`, `--ff-spacing-y` for the vertical one.
- **Sortable default** is `true`; flip it with `defaultSortable: false` on the `hub` (per-entity) or
  `FF_Config.cell` (app-wide). Per-cell `sortable` always wins.
- **Entity hub = SSoT config.** Declare the grid/form config on the entity via the `hub` option
  (`@FF_Entity<E>('x', { hub: { cells, defaultSortable?, where, orderBy, strategy, pageSize, insert, update, delete } })`).
  `FF_Grid` reads it as defaults, every prop overrides; `include`, `aggregate`, `filters`,
  `searchFields` and `views` are hub keys too. A `hub` whose `cells` reference field
  keys NEEDS the explicit generic (`@FF_Entity<E>`), else `@Entity` type inference breaks. Keep `hub` a
  plain object (server-safe) - `component`s must be lazy thunks. `insert`/`update`/`delete` are
  per-action `ActionConfig` (`{}` on, `false` off); an action's `cells` omitted = inherit the list cells.
- **Input registry.** Register which component renders each `inputType` once at app root:
  `<FF_Config cell={{ inputs: { text: Input, number: Input, checkbox: Input } }}>`. firstly ships
  **no** styled input - the `grid` boutique gives a token-only `Input` to copy.
- **Read config at init.** Components call `ffConfig()` / `getCellElementConfig()` **at component
  init only** (Svelte 5 context) - never in a `$derived` or markup. The dialog is portaled to the app
  root (outside the page `<FF_Config>`), so `FF_Grid` captures `const cfg = ffConfig()` and
  re-provides `<FF_Config cell={cfg.cell}>` inside the dialog.
- **The grid** (`FF_Grid`) sits on `ff(E).many` (all three strategies). `cells` = columns (default
  `hub.cells`); the create/edit forms use `insert.cells`/`update.cells` (default: inherit `cells`).
  `+` / pencil disable from `meta.apiInsertAllowed()` / `apiUpdateAllowed(row)`. Cell values render
  via `FF_CellValue`. Grid-only cell keys: `width`, `min`, `grow`, `wrap`, `hideBelow` (px), `sub`,
  `copy`, `cellClass`, `cellTitle`, and kinds `entity_link`, `baseItem`.
  `level(row)` indents the first column (tree order, off while sorted); `rowMenu(row)` / `createMenu`
  (`FF_MenuItem[]`) are the screen's own menus on a row and on the `+`, shown even when readonly.
- **Bar.** Shown only when it has `filters` (`true`: what columns can filter; a list: pinned first),
  `searchFields`, `views` or a `toolbar`; else hidden and the grid is `compact`. `bar` decides
  instead: `true` always (the count at least), `false` never. A field the caller cannot read (`includeInApi`) is no search field and no filter.
  A relation bound by id alone (`{ set: [{ id }] }`) gets its name from the grid. Link keys: `view`
  (`?view=<id>`), `search`, one per enum / boolean / relation filter. `params` is read once. `paramKeys: { view?, search? }`
  renames the first two (read and write). `writeParams` (`true`, or `(params: URLSearchParams) => void` to write it yourself)
  writes each change back, replaced, never pushed, other params kept, nothing at open: said against the view asked for
  (menu, `view`, link; filters that only land on a view are written as filters),
  `key=` / `view=` is an explicit "none"; ranges and text are not in links. One writing grid per page: its keys are not prefixed.
  `paramOf(field, value)` = one filter as a link says it. Users keep pins and views in
  `ff.grid:<userId>:<gridKey>` (`prefs` swaps it).
- **Named filters.** Entity option `filters: { mine: { caption, where: (on) => ... } }` (yes / no, the
  entity writes both sides) or `{ caption, values: () => [{ id, caption? }], where: (ids: string[]) => ... }` (`ids` not inferred).
  Needs `@FF_Entity` (resolved on the server, which refuses anything but `true` / `false` or ids `values()` offers). Grid:
  `{ filter: 'mine', key?: true }` (`key`: a 3-state key with people icons, everyone / me / not me,
  for a "mine" kind of filter; also on a boolean `{ col }`); listed only, never by `filters: true`; an unknown name throws; shown, it takes the
  place of a same-named field in the bar. Views `filters: { mine: ['true'] }`, links `?mine=false`, any `where`:
  `FF_Filter.named(E, 'mine', true)`. Older form kept: a computed boolean field + `static <key>Filter(on)`.
- **Form seam.** `onCreate` / `onEdit`, then the action's `component`, then
  `FF_Config.grid.openForm`, then the default `GroupFields` dialog (inputs: text, number, day,
  boolean). Labels: `FF_Config.messages.grid` over English defaults; the bar's locale: `FF_Config.date.locale`.
- **Remult options** firstly declares: field `suffix`, `suffixWithS`, `filterable`, `sortable`,
  `enumValues`, `filterNobodyLabel`, `skipForDefaultField`, `findOptionsForEdit`, `findOptionsLimit`;
  entity `displayValue`, `searchableFind`; a `static <key>Filter(value)` replaces a field's clause for
  the search (typed text) and for an enum filter (picked id). A list of enum values
  (`valueTypeArray: MyEnum`, or `inputType: 'selectArrayEnum'` + `valueConverter.values`) filters
  through `static <key>Filter(ids)`.
  The delete confirm names the row with `delete.title(row)`, else the entity's `displayValue`.
- **UI naming ≠ security.** Dropping a field from `insert.cells` is UX only. Enforce on the field:
  `@Fields.boolean({ allowApiUpdate: (t) => !getEntityRef(t).isNew() })` makes it settable on edit but
  not insert (the API rejects it). The two are complementary - lock on the field, mirror in the UI.
- **`App_Group`** (boutique) is one bound record (`ff(E).one`): a form when `mode="edit"`, values when
  `mode="readonly"`; both modes share a height so toggling doesn't shift the page. The grid's default
  dialog and `App_Group` both render the published `GroupFields`, so a field looks identical inline or in a dialog.
