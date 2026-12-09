<script lang="ts">
	// A filter's place: its name on top, its value under it, one glyph at the end. Same box empty or set, its editor in a popover.
	import { Popover, PopoverContent, PopoverTrigger } from '@ui-sdk/svelte/popover'
	import type { Snippet } from 'svelte'

	import type { FF_Icon } from '../../core/BaseEnum.js'
	import { resolveMessage } from '../../core/FF_Validators.js'
	import { ffConfig } from '../FF_Config.svelte.js'
	import Icon from '../ui/Icon.svelte'
	import GridIcon from './GridIcon.svelte'

	type Props = {
		label: string
		/** What is picked, in a few words. */
		text?: string
		/** How many more are picked. */
		more?: number
		icon?: FF_Icon
		/** Shown when nothing is picked. */
		rest?: string
		/** A filter that narrows: tint, edge and the cross. A choice that always has a value is never "on". */
		on?: boolean
		open?: boolean
		/** Px: as wide as what the field can hold, never as what it holds now. */
		need: number
		/** Not kept on screen: here only while it is on. */
		extra?: boolean
		onclear?: () => void
		children: Snippet
	}
	let {
		label,
		text,
		more = 0,
		icon,
		rest,
		on = false,
		open = $bindable(false),
		need,
		extra = false,
		onclear,
		children,
	}: Props = $props()

	const cfg = ffConfig()
	const t = $derived(cfg.messages.grid)
</script>

<div
	class="slot"
	class:on
	class:has={text !== undefined}
	class:open
	class:extra
	style:--ff-slot-need={need}
>
	<Popover bind:open>
		<PopoverTrigger class="ff-st">
			<span class="sl">{label}</span>
			<span class="sv">
				{#if text !== undefined}
					{#if icon?.data && !more}<Icon
							data={icon.data}
							class={icon.class}
							style={icon.style}
							size={15}
						/>{/if}
					<!-- the slot keeps its width: a value longer than it is said whole by its title -->
					<span class="vt" title={text}>{text}</span>
					{#if more}<b class="vn">+{more}</b>{/if}
				{:else}
					<span class="vt">{rest ?? resolveMessage(t.all)}</span>
				{/if}
			</span>
		</PopoverTrigger>
		<PopoverContent
			class="ff-pop ff-pop-one"
			side="bottom"
			align="start"
			sideOffset={9}
			alignOffset={-10}
		>
			{@render children()}
		</PopoverContent>
	</Popover>
	{#if on && onclear}
		<button
			type="button"
			class="sx"
			title={t.clearFilter(label)}
			aria-label={t.clearFilter(label)}
			onclick={onclear}
		>
			<GridIcon name="x" small />
		</button>
	{:else}
		<span class="sx"><GridIcon name="down" small /></span>
	{/if}
</div>

<style>
	.slot {
		position: relative;
		display: grid;
		grid-template-columns: minmax(0, 1fr) 20px;
		align-items: center;
		flex: none;
		width: calc(var(--ff-slot-need) * 1px);
		max-width: 100%;
		height: 42px;
		padding: 0 4px 0 9px;
		border-radius: var(--ff-r);
		border: 1px solid transparent;
		background: var(--ff-well);
		box-shadow: var(--ff-sunk);
	}
	.sl {
		display: block;
		overflow: hidden;
		font-size: 12px;
		line-height: 15px;
		font-weight: 500;
		color: var(--ff-tx-2);
		text-overflow: ellipsis;
		white-space: nowrap;
	}
	.sv {
		display: flex;
		align-items: center;
		gap: 5px;
		min-width: 0;
		font-size: 13px;
		line-height: 19px;
		color: var(--ff-tx-3);
		white-space: nowrap;
	}
	.vt {
		min-width: 0;
		overflow: hidden;
		text-overflow: ellipsis;
	}
	.vn {
		flex: none;
		font-weight: 700;
		color: var(--ff-pri-fg);
	}
	.sx {
		position: relative;
		z-index: 1;
		display: grid;
		place-items: center;
		width: 20px;
		height: 24px;
		padding: 0;
		border: 0;
		border-radius: 5px;
		background: none;
		color: var(--ff-tx-3);
	}
	span.sx {
		pointer-events: none;
	}
	button.sx:hover {
		background: var(--ff-panel-2);
		color: var(--ff-tx);
	}
	button.sx:focus-visible {
		outline: 2px solid var(--ff-pri-fg);
	}
	.slot.has .sv {
		color: var(--ff-tx);
	}
	/* set: tint, edge, bright value and the cross. Tone plus shape, not tone alone */
	.slot.on {
		border-color: color-mix(in srgb, var(--ff-pri-fg) 55%, transparent);
		background: color-mix(in srgb, var(--ff-pri-fg) 13%, var(--ff-well));
	}
	.slot.on .sl {
		color: var(--ff-pri-fg);
	}
	.slot.on .sv {
		font-weight: 600;
	}
	.slot.open,
	.slot:focus-within {
		border-color: var(--ff-pri-fg);
	}
	.slot.extra {
		border-style: dashed;
	}
</style>
