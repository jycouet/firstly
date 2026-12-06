<script lang="ts">
	import { getCellElementConfig, getStyle } from './cellConfig.js'
	import type { CellElementProps } from './cellTypes.js'

	interface Props {
		id: string
		elementProps?: CellElementProps
	}
	let { id, elementProps }: Props = $props()
	const base = getCellElementConfig('label')
	const config = $derived({ ...base, ...elementProps?.config })
</script>

{#if elementProps}
	<label
		id={id + '-label'}
		data-ff-cell-label
		for={id}
		class={config.class}
		style={getStyle(config)}
	>
		<!-- one flex item, so a wrapping caption keeps its trailing marker (e.g. required *) inline -->
		<!-- eslint-disable-next-line svelte/no-at-html-tags -- trusted, app-authored caption -->
		<span>{@html elementProps?.html}</span>
	</label>
{/if}

<style>
	@layer firstly {
		[data-ff-cell-label] {
			display: block;
			max-width: 100%;
			min-width: 0;
			overflow-wrap: anywhere;
		}
	}
</style>
