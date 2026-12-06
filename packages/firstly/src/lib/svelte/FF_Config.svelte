<script lang="ts">
	import type { Snippet } from 'svelte'

	import { setFFConfig, type FF_ConfigValue } from './FF_Config.svelte.js'

	let { children, ...config }: { children: Snippet } & FF_ConfigValue = $props()

	// Hand context a getter over our (reactive) props, not a snapshot - so descendants re-read
	// the latest values and locale-aware message functions resolve fresh on each render.
	// Rest props, so a new FF_ConfigValue key reaches context without touching this file.
	setFFConfig(() => config)
</script>

{@render children()}
