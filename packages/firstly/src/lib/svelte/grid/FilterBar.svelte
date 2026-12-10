<script lang="ts" generics="T extends object">
	// The user's pinned fields keep a slot on screen (by default the ones the grid declares); the keys hold the rest.
	import { Popover, PopoverContent, PopoverTrigger } from '@ui-sdk/svelte/popover'
	import type { Snippet } from 'svelte'

	import type { ClassType, EntityFilter } from 'remult'

	import { resolveMessage } from '../../core/FF_Validators.js'
	import { ffConfig } from '../ffConfig.svelte.js'
	import FF_FilterSlot from './FF_FilterSlot.svelte'
	import FilterEditor from './FilterEditor.svelte'
	import {
		clauseOf,
		isOn,
		keyStateOf,
		nextKeyValue,
		optionValuesOf,
		slotNeed,
		summaryOf,
		type FilterField,
		type FilterValue,
		type FilterValues,
		type GridPrefs,
	} from './filterModel.js'
	import GridIcon from './GridIcon.svelte'
	import type { GridPrefsStore } from './gridPrefs.svelte.js'
	import type { GridUse } from './gridUsage.js'
	import type { GridViews } from './gridViews.svelte.js'
	import ViewKeys from './ViewKeys.svelte'

	type Props = {
		entity: ClassType<T>
		fields: FilterField[]
		values: FilterValues
		search: string
		/** What the search looks into. Empty: no search box. */
		searchPlaceholder?: string
		/** The grid's own filter, the view's and the search: the scope of every count. */
		baseWhere: EntityFilter<T>
		/** This user's favourites. */
		prefs: GridPrefsStore<GridPrefs>
		vw: GridViews
		count: number
		loading?: boolean
		/** The screen's own filters, after the slots. */
		toolbar?: Snippet
		/** Told when a hand narrows the grid: a filter set, a view picked. */
		onuse?: (use: GridUse) => void
	}
	let {
		entity,
		fields,
		values = $bindable(),
		search = $bindable(),
		searchPlaceholder = '',
		baseWhere,
		prefs,
		vw,
		count,
		loading = false,
		toolbar,
		onuse,
	}: Props = $props()

	const cfg = ffConfig()
	const t = $derived(cfg.messages.grid)
	const locale = $derived(cfg.date.locale ?? 'en-US')

	// declared views are picked from the bar even when the grid offers no filter field
	const keyed = $derived(fields.length > 0 || vw.all.some((v) => !vw.isMine(v)))
	const byKey = $derived(new Map(fields.map((f) => [f.key, f])))
	// a key filter has no slot and no row in the panel: pins and the panel know the slotted ones only
	const keyFields = $derived(fields.filter((f) => f.asKey))
	const slotted = $derived(fields.filter((f) => !f.asKey))
	const pinnedKeys = $derived(
		prefs.value.pinned ?? slotted.filter((f) => f.pinnedByDefault).map((f) => f.key),
	)
	// the order the code declares, whatever was pinned first: a field is always found at the same place
	const pinned = $derived(slotted.filter((f) => pinnedKeys.includes(f.key)))
	const others = $derived(slotted.filter((f) => !pinnedKeys.includes(f.key)))
	const KEY_ICONS = { all: 'everyone', true: 'me', false: 'nobody' } as const
	// on but not kept on screen: it shows for as long as it is on
	const extra = $derived(others.filter((f) => isOn(values[f.key])))

	let openKey = $state<string>()
	let panelOpen = $state(false)
	let panelKey = $state<string>()
	const panelField = $derived(byKey.get(panelKey ?? '') ?? others[0] ?? pinned[0])

	const scopeFor = (key: string) =>
		({
			$and: [
				baseWhere,
				...fields.flatMap((f) => (f.key === key ? [] : (clauseOf(entity, f, values[f.key]) ?? []))),
			],
		}) as EntityFilter<T>

	const setValue = (key: string, v: FilterValue | undefined) => {
		vw.hold()
		// a new object: a caller's plain `{}` would not see a change made in place
		values = { ...values, [key]: v }
		if (isOn(v)) onuse?.({ by: 'filter', filter: key, kind: byKey.get(key)?.kind })
	}
	const togglePin = (key: string) => {
		const next = pinnedKeys.includes(key) ? pinnedKeys.filter((k) => k !== key) : [...pinnedKeys, key]
		prefs.set({ pinned: next })
	}
</script>

{#snippet slot(f: FilterField, kept: boolean)}
	{@const s = summaryOf(f, values[f.key], t, locale)}
	<FF_FilterSlot
		label={f.label}
		text={s?.text}
		more={s?.more}
		icon={s?.icon}
		on={!!s}
		need={slotNeed(
			f.kind,
			f.label,
			optionValuesOf(f).map((v) => v.caption ?? v.id),
		)}
		extra={!kept}
		onclear={() => setValue(f.key, undefined)}
		bind:open={
			() => openKey === f.key,
			(open) => (openKey = open ? f.key : openKey === f.key ? undefined : openKey)
		}
	>
		<FilterEditor
			{entity}
			{f}
			value={values[f.key]}
			scope={scopeFor(f.key)}
			onchange={(v) => setValue(f.key, v)}
			onclose={() => (openKey = undefined)}
		/>
	</FF_FilterSlot>
{/snippet}

{#snippet fieldRow(f: FilterField, kept: boolean)}
	{@const s = summaryOf(f, values[f.key], t, locale)}
	{@const pinLabel = resolveMessage(kept ? t.unpin : t.pin)}
	<div class="fr" class:cur={panelField?.key === f.key}>
		<button type="button" class="ff-opt-main fm" onclick={() => (panelKey = f.key)}>
			<span class="fn">{f.label}</span>
			{#if s}<span class="fv">{s.text}{s.more ? ` +${s.more}` : ''}</span>{/if}
		</button>
		<button
			type="button"
			class="fp"
			class:kept
			aria-pressed={kept}
			title={pinLabel}
			aria-label="{pinLabel}: {f.label}"
			onclick={() => togglePin(f.key)}
		>
			<GridIcon name="pin" small />
		</button>
	</div>
{/snippet}

<div class="fbar" role="group" aria-label={resolveMessage(t.filters)}>
	<div class="ctrls">
		{#if searchPlaceholder}
			<label class="ff-ctl srch" class:on={!!search}>
				<GridIcon name="search" small />
				<input
					type="search"
					bind:value={
						() => search,
						(v) => {
							vw.hold()
							search = v
						}
					}
					placeholder={searchPlaceholder}
					aria-label={resolveMessage(t.search)}
					autocomplete="off"
				/>
			</label>
		{/if}
		{#each pinned as f (f.key)}{@render slot(f, true)}{/each}
		{#each extra as f (f.key)}{@render slot(f, false)}{/each}
		{#if toolbar}<div class="tb">{@render toolbar()}</div>{/if}
	</div>

	{#if keyed}
		<div class="keys">
			{#each keyFields as f (f.key)}
				{@const state = keyStateOf(values[f.key])}
				{@const said = `${f.label}: ${resolveMessage(state === 'all' ? t.all : state === 'true' ? t.yes : t.no)}`}
				<button
					type="button"
					class="ff-key sq kf"
					class:set={state !== 'all'}
					title={said}
					aria-label={said}
					onclick={() => setValue(f.key, nextKeyValue(values[f.key], t))}
				>
					<GridIcon name={KEY_ICONS[state]} />
				</button>
			{/each}
			<ViewKeys {vw} {onuse} />
			<!-- one step back at a time: the badge counts the filters that are not the view's, what this key undoes -->
			<button
				type="button"
				class="ff-key sq"
				title={vw.clearLabel}
				aria-label={vw.clearLabel}
				disabled={!vw.canClear}
				onclick={() => vw.clear()}
			>
				<GridIcon name={vw.current && vw.changed ? 'reset' : 'clear'} />
				{#if vw.changed}<b class="bdg">{vw.changed}</b>{/if}
			</button>
			<!-- what the bar is made of comes last -->
			{#if slotted.length}
				<Popover bind:open={panelOpen}>
					<PopoverTrigger
						class="ff-key sq"
						title={resolveMessage(t.allFilters)}
						aria-label={resolveMessage(t.allFilters)}
					>
						<GridIcon name="filters" />
					</PopoverTrigger>
					<PopoverContent class="ff-pop" side="bottom" align="end" sideOffset={9}>
						<div class="panel">
							<div class="pl">
								<p class="ph">{resolveMessage(t.onScreen)}</p>
								{#each pinned as f (f.key)}{@render fieldRow(f, true)}{/each}
								{#if others.length}
									<p class="ph">{resolveMessage(t.otherFields)}</p>
									{#each others as f (f.key)}{@render fieldRow(f, false)}{/each}
								{/if}
								{#if prefs.value.pinned}
									<button type="button" class="rst" onclick={() => prefs.set({ pinned: undefined })}>
										<GridIcon name="reset" small />
										{resolveMessage(t.defaultLayout)}
									</button>
								{/if}
							</div>
							<div class="pr">
								{#if panelField}
									<p class="pt">{panelField.label}</p>
									{#key panelField.key}
										<FilterEditor
											{entity}
											f={panelField}
											value={values[panelField.key]}
											scope={scopeFor(panelField.key)}
											onchange={(v) => setValue(panelField.key, v)}
										/>
									{/key}
								{/if}
							</div>
						</div>
					</PopoverContent>
				</Popover>
			{/if}
		</div>
	{/if}

	<b class="count" title={t.rowCount(count)}>
		{#if loading}<i class="sk"></i>{:else}{count}{/if}
	</b>
</div>

<style>
	/* the slots wrap on as many lines as they need; the keys and the count stay on the first one */
	.fbar {
		display: grid;
		grid-template-columns: minmax(0, 1fr) auto auto;
		align-items: start;
		gap: 6px 10px;
		padding: 12px 14px;
	}
	/* a grid inside a panel (a record's tab): the bar keeps the panel's edges, as the table does */
	:global(.ff-panel) .fbar {
		padding: 0 0 10px;
	}
	.ctrls {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 6px;
		min-width: 0;
	}
	/* the screen's own filters are slots among the slots */
	.tb {
		display: contents;
	}
	.srch {
		flex: 1 1 190px;
		max-width: 230px;
		height: 42px;
		padding: 0 10px;
	}
	.keys {
		display: flex;
		align-items: center;
		gap: 6px;
		height: 42px;
	}
	.count {
		display: grid;
		align-items: center;
		justify-items: end;
		/* room for four digits: a filter that shortens the count moves no slot to another line */
		min-width: 4ch;
		height: 42px;
		font-variant-numeric: tabular-nums;
		font-size: 1.3em;
		font-weight: 700;
		line-height: 1;
		color: var(--ff-pri-fg);
	}
	.count .sk {
		display: block;
		width: 34px;
		height: 12px;
		border-radius: 6px;
		background: var(--ff-panel-2);
	}
	/* a key filter set is tinted in the colour of a filter, raised as any key, since nothing it opened stays open */
	.kf.set {
		border-color: color-mix(in srgb, var(--ff-pri-fg) 60%, var(--ff-key-edge));
		background: color-mix(in srgb, var(--ff-pri-fg) 17%, var(--ff-key));
		color: var(--ff-pri-fg);
	}
	.bdg {
		position: absolute;
		top: -7px;
		right: -7px;
		display: grid;
		place-items: center;
		min-width: 19px;
		height: 19px;
		padding: 0 5px;
		border-radius: 10px;
		background: var(--ff-pri);
		box-shadow: 0 0 0 2px var(--ff-panel);
		color: #fff;
		font-size: 12px;
		font-weight: 700;
		line-height: 1;
	}

	/* a search that is on carries the tint and the edge of a slot that is set */
	.srch.on {
		border-color: color-mix(in srgb, var(--ff-pri-fg) 55%, transparent);
		background: color-mix(in srgb, var(--ff-pri-fg) 13%, var(--ff-well));
	}
	/* the big panel: the fields at the left, the values of one field at the right.
	   Never taller than what is left under the bar: the list of fields scrolls in its column */
	.panel {
		display: grid;
		grid-template-columns: 224px minmax(0, 1fr);
		grid-template-rows: minmax(0, 1fr);
		width: min(640px, calc(100vw - 40px));
		min-height: 300px;
		max-height: max(300px, calc(100dvh - 340px));
	}
	.pl {
		min-height: 0;
		padding: 2px 6px 2px 0;
		border-right: 1px solid var(--ff-line-2);
		overflow-y: auto;
	}
	.pr {
		min-width: 0;
		min-height: 0;
		padding: 2px 0 2px 6px;
		overflow-y: auto;
	}
	.ph,
	.pt {
		margin: 0;
		padding: 8px 8px 4px;
		font-size: 0.8em;
		font-weight: 600;
		color: var(--ff-tx-2);
	}
	.fr {
		display: flex;
		align-items: center;
		gap: 2px;
		height: 32px;
		padding: 0 2px 0 8px;
		border: 1px solid transparent;
		border-radius: 6px;
	}
	.fr:hover {
		background: var(--ff-key);
	}
	.fr.cur {
		border-color: var(--ff-key-edge);
		background: var(--ff-key);
		box-shadow: 0 1.5px 0 var(--ff-key-lip);
	}
	.fm {
		display: flex;
		align-items: center;
		gap: 8px;
		flex: 1;
		min-width: 0;
		height: 100%;
		padding: 0;
		border: 0;
		background: none;
		text-align: left;
	}
	.fn {
		flex: none;
		font-weight: 500;
	}
	.fv {
		flex: 1;
		min-width: 0;
		overflow: hidden;
		font-size: 0.84em;
		font-weight: 600;
		color: var(--ff-pri-fg);
		text-align: right;
		text-overflow: ellipsis;
		white-space: nowrap;
	}
	.fp {
		display: grid;
		place-items: center;
		flex: none;
		width: 26px;
		height: 26px;
		padding: 0;
		border: 0;
		border-radius: 5px;
		background: none;
		color: var(--ff-tx-3);
	}
	.fp:hover {
		background: var(--ff-panel-2);
		color: var(--ff-tx);
	}
	.fp:focus-visible {
		outline: 2px solid var(--ff-pri-fg);
	}
	.fp.kept {
		color: var(--ff-pri-fg);
	}
	.fp.kept :global(.ff-ic) {
		fill: currentColor;
	}
	.rst {
		display: flex;
		align-items: center;
		gap: 6px;
		margin-top: 8px;
		padding: 6px 8px;
		border: 0;
		border-radius: 6px;
		background: none;
		font-size: 0.86em;
		color: var(--ff-link);
	}
	.rst:hover {
		background: var(--ff-key);
	}
	@media (max-width: 560px) {
		/* on a phone the slots take the whole line, so each one says its name whole: the keys and the count go under, right above the table */
		.fbar {
			grid-template-columns: minmax(0, 1fr) auto;
		}
		.ctrls {
			grid-column: 1 / -1;
		}
		.srch {
			max-width: none;
		}
		.count {
			grid-column: 2;
		}
		.panel {
			grid-template-columns: minmax(0, 1fr);
		}
		.pl {
			border-right: 0;
			padding-right: 0;
		}
	}
</style>
