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
				/** Muted, on the right: why it is disabled, a shortcut... */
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

	const itemClass = (danger?: boolean) =>
		`flex cursor-pointer items-center gap-2 rounded px-2 py-1.5 text-sm outline-none data-disabled:opacity-50 data-pending:opacity-50 ${
			danger
				? 'text-destructive data-highlighted:bg-destructive data-highlighted:text-destructive-foreground'
				: 'data-highlighted:bg-muted'
		}`
</script>

{#snippet icon(data: FF_Icon | undefined)}
	{#if data?.data}
		<MenuItemIcon>
			<Icon data={data.data} class={data.class} style={data.style} size={data.size ?? '1rem'} />
		</MenuItemIcon>
	{/if}
{/snippet}

{#snippet hint(text: LocalizedMessage | undefined)}
	{#if text}
		<span class="ml-auto pl-4 text-xs text-muted-foreground">{resolveMessage(text)}</span>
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
	<MenuContent
		{side}
		{align}
		sideOffset={4}
		class="z-50 min-w-40 rounded-md border border-border bg-background p-1 text-foreground shadow-lg transition-opacity duration-120 data-ending-style:opacity-0 data-starting-style:opacity-0"
	>
		{#each items as item, i (i)}
			{#if item === 'separator'}
				<MenuSeparator class="my-1 h-px bg-border" />
			{:else if item.href}
				<MenuItem disabled={item.disabled} class={itemClass(item.danger)}>
					{#snippet render({ props })}
						<a {...props} href={item.href}>
							{@render icon(item.icon)}
							{resolveMessage(item.caption)}
							{@render hint(item.hint)}
						</a>
					{/snippet}
				</MenuItem>
			{:else}
				<MenuItem disabled={item.disabled} onSelect={item.onSelect} class={itemClass(item.danger)}>
					{@render icon(item.icon)}
					{resolveMessage(item.caption)}
					{@render hint(item.hint)}
				</MenuItem>
			{/if}
		{/each}
	</MenuContent>
</Menu>
