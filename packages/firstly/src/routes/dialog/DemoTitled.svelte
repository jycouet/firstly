<script lang="ts">
	import { untrack } from 'svelte'

	import { dialogTitleActions, FF_DialogActions, type DialogClose } from 'firstly/svelte'

	let { name, close }: { name: string; close: DialogClose<{ name: string; pinned: boolean }> } =
		$props()
	let value = $state(untrack(() => name))
	let pinned = $state(false)

	dialogTitleActions(pin)
</script>

{#snippet pin()}
	<button
		type="button"
		aria-pressed={pinned}
		class="rounded-md border border-border px-2 py-0.5 text-xs hover:bg-muted"
		onclick={() => (pinned = !pinned)}
	>
		{pinned ? 'Pinned' : 'Pin'}
	</button>
{/snippet}

<form
	onsubmit={(e) => {
		e.preventDefault()
		close({ ok: true, data: { name: value, pinned } })
	}}
>
	<input
		bind:value
		placeholder="Type a name"
		class="w-full rounded-md border border-border bg-card px-3 py-2 text-sm"
	/>
	<FF_DialogActions oncancel={() => close()} disabled={!value.trim()} />
</form>
