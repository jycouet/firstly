<script lang="ts">
	import FF_Config from '../../FF_Config.svelte'
	import FF_DateInput from '../FF_DateInput.svelte'

	let { locale, value }: { locale: string; value: string } = $props()
</script>

<FF_Config date={{ locale }}>
	<FF_DateInput {value} />
</FF_Config>
