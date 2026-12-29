<script lang="ts" generics="V extends string | number">
	// A few values with always one picked, in the box of a slot: all of them in sight, one click.
	import type { FF_Icon } from '../../core/BaseEnum.js'
	import Icon from '../ui/Icon.svelte'

	type Props = {
		label: string
		items: { id: V; caption?: string; icon?: FF_Icon }[]
		value: V | undefined
		onpick: (id: V) => void
		id?: string
	}
	let { label, items, value, onpick, id }: Props = $props()
</script>

<div {id} class="choice" role="group" aria-label={label}>
	<span class="sl">{label}</span>
	<span class="ch">
		{#each items as item (item.id)}
			<button
				type="button"
				aria-pressed={String(value) === String(item.id)}
				onclick={() => onpick(item.id)}
			>
				{#if item.icon?.data}<Icon
						data={item.icon.data}
						class={item.icon.class}
						style={item.icon.style}
						size={15}
					/>{/if}
				{item.caption ?? item.id}
			</button>
		{/each}
	</span>
</div>

<style>
	.choice {
		display: grid;
		grid-template-rows: 15px auto;
		align-content: center;
		flex: none;
		/* its own layer, so a target that reaches under the label stays under the values of the row above */
		isolation: isolate;
		max-width: 100%;
		/* as high as a slot on one line, under either box-sizing */
		min-height: 36px;
		padding: 3px 9px;
		border: 1px solid transparent;
		border-radius: var(--ff-r);
		background: var(--ff-well);
		box-shadow: var(--ff-sunk);
	}
	.sl {
		overflow: hidden;
		font-size: 12px;
		line-height: 15px;
		font-weight: 500;
		color: var(--ff-tx-2);
		text-overflow: ellipsis;
		white-space: nowrap;
		pointer-events: none;
	}
	/* the picked value is a small tinted tile: tone plus shape */
	.ch {
		display: flex;
		flex-wrap: wrap;
		gap: 2px;
		margin: 0 -6px;
	}
	button {
		position: relative;
		display: inline-flex;
		align-items: center;
		gap: 4px;
		height: 19px;
		padding: 0 6px;
		border: 0;
		border-radius: 4px;
		background: none;
		font-size: 13px;
		line-height: 19px;
		color: var(--ff-tx-3);
		white-space: nowrap;
	}
	/* the whole height of the box is the target, not the word alone */
	button::before {
		content: '';
		position: absolute;
		z-index: -1;
		inset: -19px 0 -6px;
	}
	button:hover {
		color: var(--ff-tx);
	}
	button:focus-visible {
		outline: 2px solid var(--ff-pri-fg);
	}
	button[aria-pressed='true'] {
		background: color-mix(in srgb, var(--ff-pri-fg) 18%, transparent);
		box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--ff-pri-fg) 55%, transparent);
		color: var(--ff-tx);
	}
</style>
