<script lang="ts">
	import {
		dialog,
		FF_Menu,
		FF_Select,
		LibIcon_Delete,
		LibIcon_Edit,
		toast,
		type FF_MenuItem,
	} from 'firstly/svelte'

	const fruits = [
		{ id: 'apple', caption: 'Apple' },
		{ id: 'banana', caption: 'Banana' },
		{ id: 'cherry', caption: 'Cherry' },
		{ id: 'kiwi', caption: 'Kiwi' },
		{ id: 'mango', caption: 'Mango' },
	]

	let one = $state<string | number | null | undefined>('banana')
	let many = $state<(string | number | null)[]>(['apple', 'mango'])
	let remote = $state<string | number | null | undefined>()
	let created = $state<(string | number | null)[]>([])

	const loadOptions = async (query: string) => {
		await new Promise((r) => setTimeout(r, 300))
		return fruits.filter((f) => f.caption.toLowerCase().includes(query.toLowerCase()))
	}

	const menu: FF_MenuItem[] = [
		{ caption: 'Edit', icon: { data: LibIcon_Edit }, onSelect: () => toast.info('Edit') },
		{ caption: 'Docs', href: 'https://firstly.fun' },
		{ caption: 'Archive', disabled: true, hint: 'Admins only' },
		'separator',
		{
			caption: 'Delete',
			icon: { data: LibIcon_Delete },
			danger: true,
			onSelect: () => dialog.confirm('Delete it?', { danger: true }),
		},
	]
</script>

<div class="mx-auto flex max-w-xl flex-col gap-6 p-8 text-sm">
	<h1 class="text-xl font-semibold">Select &amp; Menu</h1>

	<div class="flex flex-col gap-1">
		<label for="single">Single</label>
		<FF_Select id="single" items={fruits} bind:value={one} clearable placeholder="Pick a fruit" />
		<code class="text-xs text-muted-foreground">{JSON.stringify(one)}</code>
	</div>

	<div class="flex flex-col gap-1">
		<label for="multiple">Multiple</label>
		<FF_Select id="multiple" items={fruits} multiple bind:value={many} placeholder="Add fruits" />
		<code class="text-xs text-muted-foreground">{JSON.stringify(many)}</code>
	</div>

	<div class="flex flex-col gap-1">
		<label for="remote">Server search</label>
		<FF_Select id="remote" {loadOptions} bind:value={remote} placeholder="Type to search" />
		<code class="text-xs text-muted-foreground">{JSON.stringify(remote)}</code>
	</div>

	<div class="flex flex-col gap-1">
		<label for="created">Multiple + create</label>
		<FF_Select
			id="created"
			items={fruits}
			multiple
			bind:value={created}
			onCreate={(q: string) => ({ id: q.toLowerCase(), caption: q })}
			placeholder="Type a new fruit"
		/>
		<code class="text-xs text-muted-foreground">{JSON.stringify(created)}</code>
	</div>

	<div class="flex items-center gap-2">
		Menu <FF_Menu items={menu} aria-label="Actions">⋯</FF_Menu>
	</div>
</div>
