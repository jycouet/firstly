<script lang="ts">
	// Default cell input bundled with the published <FF_Grid> demo (token-only, currentColor based).
	// An app that registers its own inputs via FF_Config.cell.inputs overrides this.
	import type { ValueConverter } from 'remult'

	import FF_DateInput from '../ui/FF_DateInput.svelte'

	let {
		value = $bindable(),
		id,
		type = 'text',
		placeholder,
		valueConverter,
	}: {
		value?: unknown
		id?: string
		type?: string
		placeholder?: string
		valueConverter?: ValueConverter<unknown>
	} = $props()

	let checked = $derived(value as boolean)
	// `Fields.dateOnly` holds a Date, `FF_DateInput` speaks `YYYY-MM-DD`
	const day = $derived(
		type === 'date'
			? String((valueConverter?.toInput ? valueConverter.toInput(value, type) : value) ?? '')
			: '',
	)
	const setDay = (iso: string) => {
		value = valueConverter?.fromInput ? valueConverter.fromInput(iso, type) : iso
	}
</script>

{#if type === 'number'}
	<input {id} {placeholder} type="number" bind:value />
{:else if type === 'checkbox'}
	<input {id} type="checkbox" {checked} onchange={(e) => (value = e.currentTarget.checked)} />
{:else if type === 'date'}
	<FF_DateInput {id} {placeholder} value={day} onchange={setDay} />
{:else}
	<input
		{id}
		{placeholder}
		type="text"
		value={String(value ?? '')}
		oninput={(e) => (value = e.currentTarget.value)}
	/>
{/if}

<style>
	@layer firstly {
		input {
			width: 100%;
			box-sizing: border-box;
			padding: 5px 7px;
			font: inherit;
			color: inherit;
			background: transparent;
			border: 1px solid color-mix(in srgb, currentColor 30%, transparent);
			border-radius: 6px;
		}
		input[type='checkbox'] {
			width: auto;
		}
	}
</style>
