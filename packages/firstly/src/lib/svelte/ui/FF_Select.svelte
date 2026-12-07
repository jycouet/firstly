<script lang="ts" generics="Multiple extends boolean = false">
	import { useAsyncOptions } from '@ui-sdk/svelte/async-options'
	import {
		Combobox,
		ComboboxClear,
		ComboboxContent,
		ComboboxCreate,
		ComboboxEmpty,
		ComboboxInput,
		ComboboxItem,
		ComboboxItemIndicator,
		ComboboxList,
		ComboboxTrigger,
	} from '@ui-sdk/svelte/combobox'
	import { SvelteMap } from 'svelte/reactivity'

	import type { BaseItem } from '../../core/BaseEnum.js'
	import { resolveMessage } from '../dialog.svelte.js'
	import { ffConfig } from '../FF_Config.svelte.js'
	import Icon from './Icon.svelte'
	import { LibIcon_Add, LibIcon_Check, LibIcon_ChevronDown, LibIcon_Cross } from './LibIcon.js'

	type Id = string | number | null
	type Value = Multiple extends true ? Id[] : Id | undefined

	type Props = {
		/** Static options, filtered client side. Ignored when `loadOptions` is set. */
		items?: BaseItem[]
		/** Server search (debounced, stale answers dropped). Called with `''` on each open. */
		loadOptions?: (query: string) => Promise<BaseItem[]>
		multiple?: Multiple
		value?: Value
		onValueChange?: (value: Value) => void
		/** Shown when nothing matches: return the new item to select it. */
		onCreate?: (query: string) => Promise<BaseItem | void> | BaseItem | void
		clearable?: boolean
		disabled?: boolean
		placeholder?: string
		id?: string
		name?: string
		'aria-label'?: string
		class?: string
	}

	let {
		items: itemsProp = [],
		loadOptions,
		multiple,
		value = $bindable(),
		onValueChange,
		onCreate,
		clearable = false,
		disabled = false,
		placeholder,
		id,
		name,
		'aria-label': ariaLabel,
		class: className = '',
	}: Props = $props()

	const config = ffConfig()
	const m = $derived(config.messages.select)

	// ui-sdk values are strings; ids are often numbers in `value` (and a "nobody" item is null).
	const keyOf = (v: Id | undefined) => String(v)

	const remote = useAsyncOptions<BaseItem>(async (query) => (await loadOptions?.(query)) ?? [], {
		debounce: 300,
		immediate: true,
	})

	const items = $derived(loadOptions ? remote.state.items : itemsProp)

	// Labels must outlive a narrowed search, or a selected item would lose its caption.
	const seen = new SvelteMap<string, BaseItem>()
	$effect.pre(() => {
		for (const item of items) seen.set(keyOf(item.id), item)
	})

	const keys = $derived(
		multiple
			? ((value as Id[] | undefined) ?? []).map(keyOf)
			: value === undefined
				? null
				: keyOf(value as Id),
	)

	const single = $derived(multiple ? undefined : seen.get(keys as string))
	const captions = $derived(
		multiple
			? (keys as string[]).map((k) => seen.get(k)?.caption).filter((c): c is string => !!c)
			: [],
	)

	// As many captions as the input fits, the rest as "+N".
	let fit = $state({ width: 0, font: '' })
	let measure: CanvasRenderingContext2D | null | undefined
	const textWidth = (text: string) => {
		measure ??= document.createElement('canvas').getContext('2d')
		if (!measure) return 0
		measure.font = fit.font
		return measure.measureText(text).width
	}
	const summary = $derived.by(() => {
		const shown = (k: number) =>
			captions.slice(0, k).join(', ') + (k < captions.length ? ` +${captions.length - k}` : '')
		if (!fit.width) return shown(captions.length)
		for (let k = captions.length; k > 1; k--) {
			if (textWidth(shown(k)) <= fit.width) return shown(k)
		}
		return shown(1)
	})
	$effect(() => {
		const input = multiple ? anchorEl?.querySelector('input') : undefined
		if (!input) return
		const observer = new ResizeObserver(() => {
			fit = { width: input.clientWidth, font: getComputedStyle(input).font }
		})
		observer.observe(input)
		return () => observer.disconnect()
	})
	// ui-sdk reads the input text once: remount when a loaded caption arrives after the value
	const captionKnown = $derived(multiple || keys === null || single !== undefined)

	const setValue = (next: Value) => {
		value = next
		onValueChange?.(next)
	}

	const fromKeys = (next: string | string[] | null) => {
		if (Array.isArray(next)) {
			setValue(next.map((k) => seen.get(k)?.id ?? k) as Value)
		} else {
			setValue((next === null ? undefined : (seen.get(next)?.id ?? next)) as Value)
		}
	}

	// ui-sdk types refuse a non-literal `multiple`; one markup serves both modes, so widen here.
	const mode = $derived({ multiple, value: keys, onValueChange: fromKeys }) as unknown as {
		multiple?: false
		value: string | null
		onValueChange: (next: string | null) => void
	}

	const create = async (query: string) => {
		const item = await onCreate?.(query)
		if (item) {
			seen.set(keyOf(item.id), item)
			setValue((multiple ? [...((value as Id[] | undefined) ?? []), item.id] : item.id) as Value)
		}
		if (loadOptions) {
			remote.setQuery('')
			remote.reload()
		}
	}

	let anchorEl: HTMLDivElement | undefined = $state()
</script>

{#snippet itemIcon(item: BaseItem | undefined)}
	{#if item?.icon?.data}
		<Icon
			data={item.icon.data}
			class={['shrink-0', item.icon.class].flat().filter(Boolean).join(' ')}
			style={item.icon.style}
			size={item.icon.size}
		/>
	{/if}
{/snippet}

{#key captionKnown}
	<Combobox
		{...mode}
		{disabled}
		{name}
		filter={loadOptions ? false : 'contains'}
		status={loadOptions ? remote.state.status : undefined}
		autoHighlight
		itemToLabel={(key: string) => seen.get(key)?.caption ?? ''}
		onQueryChange={(query, details) => {
			if (loadOptions && details.reason === 'input-change') remote.setQuery(query)
		}}
		onOpenChange={(open, details) => {
			// Options may depend on other fields, so refetch on each open.
			if (open && loadOptions && details.reason !== 'input-change') {
				remote.setQuery('')
				remote.reload()
			}
		}}
	>
		<div
			bind:this={anchorEl}
			class="flex min-h-9 w-full min-w-0 items-center gap-1 rounded-md border border-input bg-card px-2 py-1 text-sm focus-within:ring-2 focus-within:ring-ring {disabled
				? 'opacity-50'
				: ''} {className}"
		>
			{#if multiple}
				<!-- The selection reads as the placeholder: typing filters, the list's checks toggle. -->
				<ComboboxInput
					{id}
					aria-label={ariaLabel}
					placeholder={summary || placeholder}
					title={captions.join(', ') || undefined}
					class="min-w-0 grow truncate bg-transparent outline-none {summary
						? 'placeholder:text-foreground'
						: ''}"
				/>
			{:else}
				{@render itemIcon(single)}
				<ComboboxInput
					{id}
					aria-label={ariaLabel}
					{placeholder}
					class="min-w-0 grow bg-transparent outline-none"
				/>
			{/if}
			{#if clearable}
				<ComboboxClear
					aria-label={resolveMessage(m.clear)}
					class="inline-flex size-6 items-center justify-center rounded text-muted-foreground hover:text-foreground"
				>
					<Icon data={LibIcon_Cross} size="1rem" />
				</ComboboxClear>
			{/if}
			<ComboboxTrigger
				aria-label={resolveMessage(m.toggle)}
				class="inline-flex size-6 items-center justify-center rounded text-muted-foreground transition-transform hover:text-foreground data-open:rotate-180"
			>
				<Icon data={LibIcon_ChevronDown} size="1rem" />
			</ComboboxTrigger>
		</div>

		<ComboboxContent
			anchor={anchorEl}
			sideOffset={4}
			class="z-50 flex max-h-[min(300px,var(--available-height))] w-(--anchor-width) flex-col overflow-hidden rounded-md border border-border bg-background text-foreground shadow-lg transition-opacity duration-120 data-ending-style:opacity-0 data-starting-style:opacity-0"
		>
			<ComboboxList class="flex flex-col overflow-y-auto p-1">
				{#each items as item (keyOf(item.id))}
					<ComboboxItem
						value={keyOf(item.id)}
						label={item.caption ?? ''}
						class="flex cursor-pointer items-center gap-2 rounded px-2 py-1.5 text-sm data-disabled:opacity-50 data-highlighted:bg-muted"
					>
						<span class="flex w-4 shrink-0 justify-center">
							<ComboboxItemIndicator>
								<Icon data={LibIcon_Check} size="1rem" />
							</ComboboxItemIndicator>
						</span>
						{@render itemIcon(item)}
						<span class="truncate">{item.caption}</span>
					</ComboboxItem>
				{/each}
				{#if onCreate}
					<ComboboxCreate
						onCreate={create}
						class="flex cursor-pointer items-center gap-2 rounded px-2 py-1.5 text-sm data-highlighted:bg-muted data-pending:opacity-50"
					>
						{#snippet children(state)}
							<Icon data={LibIcon_Add} size="1rem" />
							{resolveMessage(m.create)} "{state.query}"
						{/snippet}
					</ComboboxCreate>
				{/if}
			</ComboboxList>
			<ComboboxEmpty class="px-3 py-2 text-sm text-muted-foreground">
				{#snippet children(state)}
					{#if state.loading}
						{resolveMessage(m.loading)}
					{:else if loadOptions && remote.state.status === 'error'}
						{resolveMessage(m.error)}
					{:else if !onCreate}
						{resolveMessage(m.empty)}
					{/if}
				{/snippet}
			</ComboboxEmpty>
		</ComboboxContent>
	</Combobox>
{/key}
