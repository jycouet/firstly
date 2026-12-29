<script lang="ts">
	// The values of a list filter: a search of its own, who is picked on top, ticks or one pick.
	import { untrack } from 'svelte'

	import { resolveMessage } from '../../core/FF_Validators.js'
	import { ffConfig } from '../ffConfig.svelte.js'
	import Icon from '../ui/Icon.svelte'
	import type { FilterOption, Picked } from './filterModel.js'
	import GridIcon from './GridIcon.svelte'

	/** From this many values a list is long: it gets a search box, its count, and who is picked comes first. */
	const LONG_FROM = 10
	const TYPING_MS = 300

	type Props = {
		label: string
		/** `more`: further pages wait, asked with a higher `pages`. */
		load: (
			search: string,
			pages: number,
		) => Promise<{ options: FilterOption[]; total?: number; more?: boolean }>
		/** What the rows depend on besides the search: a change reloads. */
		loadKey?: string
		picked: Picked[]
		/** One value at a time: no ticks, a pick closes. */
		single?: boolean
		/** Single: picking the value again empties the filter. */
		clearable?: boolean
		/** The rows come from the server: a search box whatever their number, and a pause before asking. */
		remote?: boolean
		onchange: (picked: Picked[]) => void
		onclose?: () => void
	}
	let {
		label,
		load,
		loadKey = '',
		picked,
		single = false,
		clearable = true,
		remote = false,
		onchange,
		onclose,
	}: Props = $props()

	const cfg = ffConfig()
	const t = $derived(cfg.messages.grid)

	let search = $state('')
	let options = $state<FilterOption[]>([])
	/** How many values there are in all, when the list shows the first ones only. */
	let total = $state<number>()
	/** The values of the whole list, counted before any search. */
	let whole = $state(0)
	let loading = $state(true)
	let pages = $state(1)
	let more = $state(false)
	let run = 0

	$effect(() => {
		void loadKey
		const q = search
		const n = pages
		const mine = ++run
		const ask = untrack(() => load)
		const timer = setTimeout(
			async () => {
				const found = await ask(q, n).catch(() => undefined)
				// a slower answer to an older question
				if (mine !== run) return
				options = found?.options ?? []
				more = !!found?.more
				// a search's answer may not count again: the last known whole stays
				total = found?.total ?? total
				if (!q) whole = options.filter((o) => o.id !== null).length
				loading = false
			},
			remote && q ? TYPING_MS : 0,
		)
		return () => clearTimeout(timer)
	})

	const long = $derived(remote || whole >= LONG_FROM)
	// a server list shows its first values only: its own count is not the whole
	const count = $derived(total ?? (remote ? undefined : whole))
	const shown = $derived(options.filter((o) => o.id !== null).length)

	const isSel = (id: FilterOption['id']) => picked.some((p) => p.id === id)
	// who was picked when the list opened comes first and keeps that place: nothing moves under the pointer
	const first = untrack(() => [...picked])
	const groups = $derived.by(() => {
		// a short list keeps its own order: each value stays where the eye knows it
		if (search || !long) return { top: [] as FilterOption[], rest: options }
		const byId = new Map(options.map((o) => [o.id, o]))
		const atOpen = new Set(first.map((p) => p.id))
		return {
			top: [
				...first.map((p) => byId.get(p.id) ?? p),
				// picked through a search since: still in sight once the search is emptied
				...picked.filter((p) => !atOpen.has(p.id) && !byId.has(p.id)),
			] as FilterOption[],
			rest: options.filter((o) => !atOpen.has(o.id)),
		}
	})
	const withSearch = $derived(long || !!search)

	// the arrows walk the search and the values, as in a native list
	const walk = (e: KeyboardEvent & { currentTarget: HTMLElement }) => {
		if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return
		const stops = [...e.currentTarget.querySelectorAll<HTMLElement>('input, .main')]
		const on = document.activeElement
		const at = stops.findIndex((s) => s === on || s.closest('.opt')?.contains(on))
		const next = stops[at + (e.key === 'ArrowDown' ? 1 : -1)]
		if (!next) return
		e.preventDefault()
		next.focus()
	}

	// a list without a search has nothing that takes the focus: its first value does, so the arrows walk at once
	let root = $state<HTMLElement>()
	let entered = false
	$effect(() => {
		if (loading || entered || !root) return
		entered = true
		if (!root.contains(document.activeElement))
			root.querySelector<HTMLElement>('input[placeholder], .main')?.focus()
	})

	const pick = ({ id, caption, icon }: FilterOption): Picked => ({ id, caption, icon })
	const only = (o: FilterOption) => {
		if (picked.length === 1 && isSel(o.id)) {
			if (clearable) onchange([])
			if (single) onclose?.()
			return
		}
		onchange([pick(o)])
		onclose?.()
	}
	const toggle = (o: FilterOption) =>
		onchange(isSel(o.id) ? picked.filter((p) => p.id !== o.id) : [...picked, pick(o)])
</script>

{#snippet row(o: FilterOption)}
	{@const sel = isSel(o.id)}
	<div class="opt" class:sel class:nb={o.id === null} class:zero={o.count === 0 && !sel}>
		{#if !single}
			<button
				type="button"
				class="ff-chk"
				role="checkbox"
				aria-checked={sel}
				aria-label={sel ? t.untick(o.caption) : t.tick(o.caption)}
				onclick={() => toggle(o)}
			>
				<GridIcon name="check" />
			</button>
		{/if}
		<button
			type="button"
			class="ff-opt-main main"
			aria-pressed={single ? sel : undefined}
			onclick={() => only(o)}
			onkeydown={(e) => {
				// with ticks, the space bar ticks; Enter keeps this value alone, like a click
				if (single || e.key !== ' ') return
				e.preventDefault()
				toggle(o)
			}}
		>
			{#if o.id === null}
				<span class="oi"><GridIcon name="nobody" /></span>
			{:else if o.icon?.data}
				<span class="oi"
					><Icon data={o.icon.data} class={o.icon.class} style={o.icon.style} size={18} /></span
				>
			{/if}
			<span class="ol">{o.caption}</span>
			{#if o.count !== undefined}<span class="oc">{o.count}</span>{/if}
			{#if single && sel}<span class="on"><GridIcon name="check" small /></span>{/if}
		</button>
	</div>
{/snippet}

<!-- svelte-ignore a11y_no_static_element_interactions -->
<div class="ol-root" bind:this={root} onkeydown={walk}>
	{#if withSearch}
		<label class="ff-ctl">
			<GridIcon name="search" small />
			<input
				bind:value={search}
				oninput={() => (pages = 1)}
				placeholder={resolveMessage(t.search)}
				aria-label={t.searchIn(label)}
				autocomplete="off"
			/>
		</label>
	{/if}
	<div class="opts" role="group" aria-label={label}>
		{#if loading}
			{#each [62, 48, 70, 54] as w (w)}
				<div class="sk"><i style:width="{w}%"></i></div>
			{/each}
		{:else}
			{#each groups.top as o (o.id)}{@render row(o)}{/each}
			{#if groups.top.length && groups.rest.length}<hr class="ff-div" />{/if}
			{#each groups.rest as o (o.id)}{@render row(o)}{/each}
			{#if !groups.top.length && !groups.rest.length}
				<p class="note">{resolveMessage(t.noMatch)}</p>
			{/if}
		{/if}
	</div>
	{#if long && count && !loading}
		<div class="tot">
			{#if more && !search}
				<button type="button" class="ff-link" onclick={() => pages++}>
					{resolveMessage(t.showMore)}
				</button>
				<span>{shown} / {count}</span>
			{:else if picked.length}
				<span><b>{picked.length}</b> / {count}</span>
			{:else}
				<span>{t.total(count)}</span>
			{/if}
		</div>
	{/if}
</div>

<style>
	.ol-root {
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
	.oi {
		display: grid;
		place-items: center;
		flex: none;
		width: 20px;
		color: var(--ff-tx-2);
	}
	.ol {
		flex: 1;
		min-width: 0;
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}
	.oc {
		flex: none;
		min-width: 28px;
		font-size: 0.9em;
		color: var(--ff-tx-2);
		text-align: right;
	}
	.on {
		display: grid;
		flex: none;
		color: var(--ff-pri-fg);
	}
	.sel .ol {
		font-weight: 600;
	}
	.nb .ol {
		font-style: italic;
		color: var(--ff-tx-2);
	}
	/* nothing behind this value with the other filters: still there, quieter */
	.zero .ol,
	.zero .oc {
		color: var(--ff-tx-3);
	}
	.note {
		margin: 0;
		padding: 8px;
		font-size: 0.9em;
		color: var(--ff-tx-2);
	}
	/* under the list, out of its scroll: always in sight */
	.tot {
		display: flex;
		align-items: center;
		justify-content: flex-end;
		gap: 8px;
		padding: 6px 8px 0;
		border-top: 1px solid var(--ff-line-2);
		font-size: 0.86em;
		font-variant-numeric: tabular-nums;
		color: var(--ff-tx-2);
	}
	.tot button {
		margin-right: auto;
		padding: 0;
		border: 0;
		background: none;
		font: inherit;
	}
	.tot b {
		color: var(--ff-pri-fg);
	}
	.sk {
		display: flex;
		align-items: center;
		height: 34px;
		padding: 0 8px;
	}
	.sk i {
		display: block;
		height: 10px;
		border-radius: 5px;
		background: var(--ff-key);
	}
</style>
