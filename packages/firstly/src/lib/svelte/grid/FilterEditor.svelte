<script lang="ts" generics="T extends object">
	// The editor of one filter, by kind. Same component in a slot's popover and in the big panel.
	import { untrack } from 'svelte'

	import type { ClassType, EntityFilter } from 'remult'

	import { resolveMessage } from '../../core/FF_Validators.js'
	import { ffConfig } from '../ffConfig.svelte.js'
	import FF_DateInput from '../ui/FF_DateInput.svelte'
	import FF_OptionList from './FF_OptionList.svelte'
	import { datePresets, loadOptions, type FilterField, type FilterValue } from './filterModel.js'

	const REGEX_SPACES = /\s/g
	const TYPING_MS = 300

	type Props = {
		entity: ClassType<T>
		f: FilterField
		value: FilterValue | undefined
		/** Every other filter of the grid: the counts are what picking a value would show. */
		scope: EntityFilter<T>
		onchange: (value: FilterValue | undefined) => void
		/** A pick that says "only this" is done: the popover can go. */
		onclose?: () => void
	}
	let { entity, f, value, scope, onchange, onclose }: Props = $props()

	const cfg = ffConfig()
	const t = $derived(cfg.messages.grid)
	const presets = $derived(datePresets(t))

	const isList = $derived(f.kind === 'enum' || f.kind === 'relation' || f.kind === 'boolean')

	// same content, same string: picking a value here does not reload its own list
	const scopeKey = $derived(JSON.stringify(scope))

	// typed values: the input keeps what is typed, the filter follows once the typing pauses
	const decimal =
		new Intl.NumberFormat(untrack(() => cfg.date.locale) ?? 'en-US')
			.formatToParts(1.5)
			.find((p) => p.type === 'decimal')?.value ?? '.'
	const show = (n: number | undefined) => (n === undefined ? '' : String(n).replace('.', decimal))
	let minRaw = $state(untrack(() => show(value?.min)))
	let maxRaw = $state(untrack(() => show(value?.max)))
	let textRaw = $state(untrack(() => value?.text ?? ''))
	const parse = (raw: string) => {
		const n = Number(raw.replace(REGEX_SPACES, '').replace(',', '.'))
		return raw.trim() === '' || Number.isNaN(n) ? undefined : n
	}
	const range = () => {
		const min = parse(minRaw)
		const max = parse(maxRaw)
		return min === undefined && max === undefined ? undefined : { min, max }
	}
	const contains = () => (textRaw.trim() ? { text: textRaw.trim() } : undefined)
	$effect(() => {
		// emptied from outside (the cross, "clear everything"); fields that say no value (a lone "-") emptied it themselves and stay
		if (value || !untrack(() => range() ?? contains())) return
		minRaw = ''
		maxRaw = ''
		textRaw = ''
	})
	let typing: ReturnType<typeof setTimeout> | undefined
	const later = (next: () => FilterValue | undefined) => {
		clearTimeout(typing)
		typing = setTimeout(() => onchange(next()), TYPING_MS)
	}
	const days = (patch: { from?: string; to?: string }) => {
		const from = 'from' in patch ? patch.from : value?.from
		const to = 'to' in patch ? patch.to : value?.to
		onchange(from || to ? { from: from || undefined, to: to || undefined } : undefined)
	}
</script>

<div class="ed">
	{#if isList}
		<FF_OptionList
			label={f.label}
			load={(q, pages) => loadOptions(entity, f, scope, q, t, pages)}
			loadKey={scopeKey}
			picked={value?.set ?? []}
			remote={f.kind === 'relation'}
			onchange={(set) => onchange(set.length ? { set } : undefined)}
			{onclose}
		/>
	{:else if f.kind === 'number'}
		<div class="pair">
			<label class="ff-ctl num">
				<span class="suf">≥</span>
				<input
					inputmode="decimal"
					autocomplete="off"
					aria-label={t.atLeast(f.label)}
					bind:value={minRaw}
					oninput={() => later(range)}
				/>
			</label>
			<label class="ff-ctl num">
				<span class="suf">≤</span>
				<input
					inputmode="decimal"
					autocomplete="off"
					aria-label={t.atMost(f.label)}
					bind:value={maxRaw}
					oninput={() => later(range)}
				/>
			</label>
		</div>
	{:else if f.kind === 'date'}
		<div class="opts">
			{#each presets as p (p.id)}
				<div class="opt" class:sel={value?.preset === p.id}>
					<button
						type="button"
						class="ff-opt-main main"
						onclick={() => {
							onchange({ ...p.range(), preset: p.id })
							onclose?.()
						}}
					>
						<span class="ol">{p.label}</span>
					</button>
				</div>
			{/each}
		</div>
		<div class="pair">
			<label class="ff-ctl">
				<span class="suf">{resolveMessage(t.rangeFrom)}</span>
				<FF_DateInput
					aria-label={t.dateFrom(f.label)}
					value={value?.from ?? ''}
					onchange={(from) => days({ from })}
				/>
			</label>
			<label class="ff-ctl">
				<span class="suf">{resolveMessage(t.rangeTo)}</span>
				<FF_DateInput
					aria-label={t.dateTo(f.label)}
					value={value?.to ?? ''}
					onchange={(to) => days({ to })}
				/>
			</label>
		</div>
	{:else}
		<label class="ff-ctl">
			<input
				autocomplete="off"
				placeholder={resolveMessage(t.contains)}
				aria-label={t.containsLabel(f.label)}
				bind:value={textRaw}
				oninput={() => later(contains)}
			/>
		</label>
	{/if}
</div>

<style>
	.ed {
		display: grid;
		gap: 6px;
		min-width: 0;
	}
	/* a long list scrolls in its own box, the page under it stays still. Not `.list`: the old theme owns that name */
	.opts {
		max-height: 348px;
		overflow-y: auto;
	}
	.opt {
		display: flex;
		align-items: center;
		gap: 8px;
		min-height: 34px;
		padding: 0 6px;
		border-radius: 6px;
	}
	.opt:hover {
		background: var(--ff-key);
	}
	.opt.sel {
		background: color-mix(in srgb, var(--ff-pri-fg) 13%, transparent);
	}
	.main {
		display: flex;
		align-items: center;
		gap: 9px;
		flex: 1;
		min-width: 0;
		height: 34px;
		padding: 0;
		border: 0;
		border-radius: 5px;
		background: none;
		text-align: left;
	}
	.ol {
		flex: 1;
		min-width: 0;
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}
	.sel .ol {
		font-weight: 600;
	}
	.pair {
		display: grid;
		grid-template-columns: 1fr 1fr;
		gap: 6px;
	}
	.pair .suf {
		font-size: 0.9em;
	}
</style>
