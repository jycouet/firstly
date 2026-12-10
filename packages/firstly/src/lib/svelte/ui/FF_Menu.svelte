<script lang="ts" module>
	import type { FF_Icon } from '../../core/BaseEnum.js'
	import type { LocalizedMessage } from '../../core/FF_Validators.js'

	export type FF_MenuItem =
		| {
				caption: LocalizedMessage
				icon?: FF_Icon
				/** A returned promise keeps the item pending and the menu open until it settles. */
				onSelect?: () => unknown
				href?: string
				danger?: boolean
				disabled?: boolean
				/** Muted, on the right, or under the caption when too long: why it is disabled, a shortcut... */
				hint?: LocalizedMessage
		  }
		| 'separator'
</script>

<script lang="ts">
	import {
		Menu,
		MenuContent,
		MenuItem,
		MenuItemIcon,
		MenuSeparator,
		MenuTrigger,
	} from '@ui-sdk/svelte/menu'
	import type { Snippet } from 'svelte'

	import { resolveMessage } from '../dialog.svelte.js'
	import Icon from './Icon.svelte'

	type Props = {
		items: FF_MenuItem[]
		/** Trigger content (an icon, a label...). */
		children: Snippet
		'aria-label'?: string
		side?: 'top' | 'bottom' | 'left' | 'right'
		align?: 'start' | 'center' | 'end'
		disabled?: boolean
		/** Trigger button classes. */
		class?: string
	}

	let {
		items,
		children,
		'aria-label': ariaLabel,
		side = 'bottom',
		align = 'end',
		disabled = false,
		class: className = '',
	}: Props = $props()

	// wraps: a hint too long for the line goes under the caption
	const itemClass = (danger?: boolean) =>
		`flex cursor-pointer flex-wrap items-center justify-between gap-x-4 gap-y-0.5 rounded px-2 py-1.5 text-sm outline-none data-disabled:opacity-50 data-pending:opacity-50 ${
			danger
				? 'text-destructive data-highlighted:bg-destructive data-highlighted:text-destructive-foreground'
				: 'data-highlighted:bg-muted'
		}`
</script>

{#snippet line(item: Exclude<FF_MenuItem, 'separator'>)}
	<span class="flex items-center gap-2">
		{#if item.icon?.data}
			<MenuItemIcon>
				<Icon
					data={item.icon.data}
					class={item.icon.class}
					style={item.icon.style}
					size={item.icon.size ?? '1rem'}
				/>
			</MenuItemIcon>
		{/if}
		{resolveMessage(item.caption)}
	</span>
	{#if item.hint}
		<span class="text-xs text-muted-foreground">{resolveMessage(item.hint)}</span>
	{/if}
{/snippet}

<Menu>
	<MenuTrigger
		aria-label={ariaLabel}
		{disabled}
		class="inline-flex items-center gap-1 rounded-md px-2 py-1 text-sm hover:bg-muted disabled:opacity-50 data-open:bg-muted {className}"
	>
		{@render children()}
	</MenuTrigger>
	<!-- rendered in place: it would take the weight, wrap and align of the cell around its trigger -->
	<MenuContent
		{side}
		{align}
		sideOffset={4}
		collisionPadding={8}
		class="z-50 max-w-[min(24rem,calc(100vw-1rem))] min-w-40 rounded-md border border-border bg-background p-1 text-left font-normal whitespace-normal text-foreground shadow-lg transition-opacity duration-120 data-ending-style:opacity-0 data-starting-style:opacity-0"
	>
		{#each items as item, i (i)}
			{#if item === 'separator'}
				<MenuSeparator class="my-1 h-px bg-border" />
			{:else if item.href}
				<MenuItem disabled={item.disabled} class={itemClass(item.danger)}>
					{#snippet render({ props })}
						<a {...props} href={item.href}>{@render line(item)}</a>
					{/snippet}
				</MenuItem>
			{:else}
				<MenuItem disabled={item.disabled} onSelect={item.onSelect} class={itemClass(item.danger)}>
					{@render line(item)}
				</MenuItem>
			{/if}
		{/each}
	</MenuContent>
</Menu>
