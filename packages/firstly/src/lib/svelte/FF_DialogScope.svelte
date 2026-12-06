<script lang="ts">
	import type { Snippet } from 'svelte'

	import { provideDialogTitleActions } from './dialog.svelte.js'

	// A component, not a block: context can only be set during a component's init.
	let { setActions, children }: { setActions: (actions: Snippet) => void; children: Snippet } =
		$props()

	provideDialogTitleActions((actions) => setActions(actions))
</script>

{@render children()}
