<script lang="ts">
	// One square key for the views, to save width: the screen's, then the user's favourites.
	import { Popover, PopoverContent, PopoverTrigger } from '@ui-sdk/svelte/popover'

	import { resolveMessage } from '../../core/FF_Validators.js'
	import { ffConfig } from '../FF_Config.svelte.js'
	import GridIcon from './GridIcon.svelte'
	import type { GridUse } from './gridUsage.js'
	import type { GridViews } from './gridViews.svelte.js'

	let { vw, onuse }: { vw: GridViews; onuse?: (use: GridUse) => void } = $props()

	const cfg = ffConfig()
	const t = $derived(cfg.messages.grid)

	let open = $state(false)
	let naming = $state(false)
	let name = $state('')

	const curMine = $derived(vw.isMine(vw.current) ? vw.current : undefined)
	const label = $derived(vw.current ? t.viewNamed(vw.current.name) : resolveMessage(t.views))

	// the menu always opens on its actions, never on a name left half typed
	const setOpen = (next: boolean) => {
		open = next
		if (!next) naming = false
	}
	const startNaming = () => {
		// a favourite opens on its name: Enter saves what changed, another name makes a new one
		name = curMine?.name ?? ''
		naming = true
	}
	const save = (e: SubmitEvent) => {
		e.preventDefault()
		if (!name.trim()) return
		vw.save(name.trim())
		setOpen(false)
	}
	const focus = (node: HTMLInputElement) => node.focus()
</script>

<span class="vk">
	<Popover bind:open={() => open, setOpen}>
		<PopoverTrigger class="ff-key sq vkey {vw.current ? 'in' : ''}" title={label} aria-label={label}>
			<GridIcon name="star" />
		</PopoverTrigger>
		<PopoverContent class="ff-pop vpop" side="bottom" align="end" sideOffset={9}>
			<div class="vlist" role="group" aria-label={resolveMessage(t.viewList)}>
				{#each vw.all as v (v.id)}
					{@const cur = v.id === vw.current?.id}
					<button
						type="button"
						class="ff-opt-main vr"
						class:cur
						aria-pressed={cur}
						onclick={() => {
							vw.pick(v.id)
							// a favourite's id and name are its owner's
							onuse?.({ by: 'view', view: vw.isMine(v) ? 'mine' : v.id })
							setOpen(false)
						}}
					>
						<span class="vchk"><GridIcon name="check" small /></span>
						<span class="vn">{v.name}</span>
						<!-- whose view it is: the screen's cannot be renamed or removed, the user's can -->
						{#if vw.isMine(v)}
							<span class="vmark" title={resolveMessage(t.myView)}><GridIcon name="star" small /></span>
						{:else}
							<span class="vmark" title={resolveMessage(t.sharedView)}
								><GridIcon name="lock" small /></span
							>
						{/if}
					</button>
				{:else}
					<p class="note">{resolveMessage(t.noView)}</p>
				{/each}
			</div>

			{#if vw.canSave || curMine}
				<div class="vfoot">
					{#if naming}
						<form class="sr" onsubmit={save}>
							<label class="ff-ctl">
								<input
									bind:value={name}
									placeholder={resolveMessage(t.viewName)}
									aria-label={resolveMessage(t.viewName)}
									autocomplete="off"
									maxlength="40"
									{@attach focus}
								/>
							</label>
							<button
								type="submit"
								class="ff-key pri sm sq"
								title={resolveMessage(t.saveView)}
								aria-label={resolveMessage(t.saveView)}
								disabled={!name.trim()}
							>
								<GridIcon name="check" />
							</button>
						</form>
					{:else}
						{#if vw.canSave}
							<button type="button" class="act" onclick={startNaming}>
								<GridIcon name="star" small />
								{resolveMessage(t.saveAsView)}
							</button>
						{/if}
						{#if curMine}
							<button
								type="button"
								class="act rm"
								onclick={() => {
									vw.remove(curMine.id)
									setOpen(false)
								}}
							>
								<GridIcon name="trash" small />
								{t.removeView(curMine.name)}
							</button>
						{/if}
					{/if}
				</div>
			{/if}
		</PopoverContent>
	</Popover>
</span>

<style>
	/* no box of its own: the key sits among the filter keys */
	.vk {
		display: contents;
	}
	/* in a view: its own tone, never the green of a filter */
	.vk :global(.vkey.in) {
		border-color: color-mix(in srgb, var(--ff-link) 60%, var(--ff-key-edge));
		background: color-mix(in srgb, var(--ff-link) 17%, var(--ff-key));
		color: var(--ff-link);
	}
	.vk :global(.vkey.in .ff-ic) {
		fill: currentColor;
	}
	.vk :global(.vkey[data-open]) {
		border-color: var(--ff-link);
		color: var(--ff-link);
	}
	.vk :global(.vpop) {
		width: 276px;
	}

	.vlist {
		max-height: 340px;
		/* room for the focus ring, which a scrolling box would cut */
		margin: -4px;
		padding: 4px;
		overflow-y: auto;
	}
	.vr:focus-visible {
		outline-offset: -2px;
	}
	.vr {
		display: flex;
		align-items: center;
		gap: 8px;
		width: 100%;
		min-height: 34px;
		padding: 0 8px 0 6px;
		border: 1px solid transparent;
		border-radius: 6px;
		background: none;
		text-align: left;
	}
	.vr:hover {
		background: var(--ff-key);
	}
	.vr.cur {
		border-color: color-mix(in srgb, var(--ff-link) 45%, transparent);
		background: color-mix(in srgb, var(--ff-link) 13%, transparent);
	}
	.vchk {
		display: grid;
		place-items: center;
		flex: none;
		width: 16px;
		color: var(--ff-link);
		visibility: hidden;
	}
	.cur .vchk {
		visibility: visible;
	}
	.vn {
		flex: 1;
		min-width: 0;
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}
	.cur .vn {
		font-weight: 600;
	}
	.vmark {
		display: grid;
		flex: none;
		color: var(--ff-tx-3);
	}
	.note {
		margin: 0;
		padding: 8px;
		font-size: 0.9em;
		color: var(--ff-tx-2);
	}

	.vfoot {
		display: grid;
		gap: 2px;
		margin-top: 6px;
		padding-top: 6px;
		border-top: 1px solid var(--ff-line-2);
	}
	.act {
		display: flex;
		align-items: center;
		gap: 8px;
		min-height: 34px;
		padding: 0 8px 0 6px;
		border: 0;
		border-radius: 6px;
		background: none;
		color: var(--ff-link);
		text-align: left;
	}
	.act:hover {
		background: var(--ff-key);
	}
	.act:focus-visible {
		outline: 2px solid var(--ff-pri-fg);
	}
	.act.rm {
		color: var(--ff-tx-2);
	}
	.act.rm:hover {
		color: var(--ff-err);
	}
	.sr {
		display: grid;
		grid-template-columns: minmax(0, 1fr) auto;
		align-items: center;
		gap: 6px;
	}
	.sr .ff-ctl {
		height: 34px;
		padding: 0 10px;
	}
</style>
