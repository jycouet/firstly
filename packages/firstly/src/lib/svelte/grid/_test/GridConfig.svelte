<script lang="ts">
	import { setFFConfig, type FF_ConfigValue } from '../../FF_Config.svelte.js'
	import FF_Grid from '../FF_Grid.svelte'
	import type { FF_GridProps } from '../gridConfig.js'

	let { config, grid }: { config: FF_ConfigValue; grid: FF_GridProps<any> } = $props()

	setFFConfig(() => config)
</script>

<FF_Grid {...grid} />
