# grid (boutique recipe) - App_Group

Copy-own `App_Group` (bound-record form) for firstly's cell layer, plus a token-only default `Input`.
They compose firstly's published primitives (`buildCells`, `<FF_Cell>`, `<FF_CellValue>`,
`<GroupFields>`, the `FF_Config.cell` registry), and they're **yours to own**.

> Just want a grid? Import the published `<FF_Grid>` from `firstly/svelte` (it needs
> `firstly/svelte/skin.css`). Copy this boutique when you want to own the markup + look of a record
> form.

## Use

```bash
npx degit jycouet/firstly/packages/firstly/src/boutique/grid src/lib/app-group
```

Register the input registry + dialog manager once at your app root:

```svelte
<script lang="ts">
	import { FF_Config, FF_DialogManager } from 'firstly/svelte'

	import Input from '#lib/app-group/Input.svelte'
</script>

<FF_Config cell={{ inputs: { text: Input, number: Input, checkbox: Input } }}>
	<FF_DialogManager />
	{@render children()}
</FF_Config>
```

## `App_Group`

A single bound record (`ff(E).one`) - a form when `mode="edit"`, values when `mode="readonly"`. Both
modes share the same height, so toggling doesn't shift the page. `disableDelete` shows Delete but
disabled. Config is the SSoT on the entity (`hub`); every prop overrides it.

```svelte
<App_Group entity={Task} cells={['title', 'priority']} mode="edit" />
```

```ts
@FF_Entity<Task>('tasks', {
	hub: {
		cells: ['title', 'priority', { col: 'done', sortable: false }],
		insert: { cells: ['title', 'priority'] }, // `done` not settable on create
	},
})
```

Pair `insert.cells` with server enforcement on the field itself:

```ts
// settable on edit, never on insert (the API enforces it)
@Fields.boolean({ allowApiUpdate: (t) => !getEntityRef(t).isNew() }) done = false
```

`FF_Grid`'s default dialog and `App_Group` both render the published `GroupFields`, so a field looks
identical inline or in a dialog.

## Make it yours

Restyle `Input.svelte` (or add `select` / `date` / `multiSelect` variants), reskin the `data-ff-*`
hooks the shell emits, and bend `App_Group` to your app. Once copied, **it's your code**.
