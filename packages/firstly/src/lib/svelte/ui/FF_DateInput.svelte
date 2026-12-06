<script lang="ts" module>
	import { MediaQuery } from 'svelte/reactivity'

	// one listener for every field that hands a tap to the OS picker
	const coarsePointer = new MediaQuery('pointer: coarse', false)
</script>

<script lang="ts">
	// A day typed as plain text in the reader's order: a native date field writes it in the
	// BROWSER's order and no attribute moves it. The native field is kept for its calendar alone.
	import type { ClassValue, HTMLInputAttributes } from 'svelte/elements'

	import {
		caretAfterDigits,
		dayFieldPattern,
		dayPartAt,
		dayPartRange,
		digitsBefore,
		formatDayField,
		maskDayField,
		parseDayField,
		stepDay,
	} from '../../formats/dateLocale.js'
	import { resolveMessage } from '../dialog.svelte.js'
	import { ffConfig } from '../FF_Config.svelte.js'
	import Icon from './Icon.svelte'
	import { LibIcon_Calendar } from './LibIcon.js'

	type Props = Omit<
		HTMLInputAttributes,
		'type' | 'value' | 'min' | 'max' | 'class' | 'onchange' | 'children'
	> & {
		/** `YYYY-MM-DD`, `''` when empty. */
		value?: string
		/** Orders the day (`fr-FR` -> `27/07/2026`). Default: `<FF_Config date.locale>`, else `en-US`. */
		locale?: string
		/** `YYYY-MM-DD` */
		min?: string
		/** `YYYY-MM-DD` */
		max?: string
		/** The box around the field. */
		class?: ClassValue
		/** A whole day typed, a pick in the calendar, the field emptied, or arrow steps on leaving. */
		onchange?: (value: string) => void
	}
	let {
		value = $bindable(''),
		locale,
		id,
		name,
		min,
		max,
		required = false,
		disabled = false,
		placeholder,
		class: cls,
		onchange,
		onblur,
		...rest
	}: Props = $props()

	const cfg = ffConfig()
	const m = $derived(cfg.messages.date)
	const tag = $derived(locale ?? cfg.date.locale ?? 'en-US')
	const pattern = $derived(
		placeholder ??
			dayFieldPattern(tag, {
				day: resolveMessage(m.day),
				month: resolveMessage(m.month),
				year: resolveMessage(m.year),
			}),
	)

	let native = $state<HTMLInputElement>()
	// follows `value`, and holds what is being typed in between
	let text = $derived(formatDayField(value ?? '', tag))
	// the day before arrow steps no one heard of yet: holding a key must not fire a save per day
	let stepFrom: string | undefined

	const pad = (n: number) => String(n).padStart(2, '0')
	const today = () => {
		const d = new Date()
		return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
	}
	const clamp = (iso: string) => (min && iso < min ? min : max && iso > max ? max : iso)
	const allowed = (iso: string) => (iso ? clamp(iso) === iso : !required)

	const announce = () => {
		if (stepFrom === undefined) return
		const from = stepFrom
		stepFrom = undefined
		if (value !== from) onchange?.(value ?? '')
	}

	// typed, picked or cleared: heard at once
	const set = (iso: string) => {
		if (iso === value) return announce()
		value = iso
		stepFrom = undefined
		onchange?.(iso)
	}

	// leaving the field: a short year or a day and month alone are read too, anything else goes back
	const commit = () => {
		const iso = parseDayField(text, tag, new Date().getFullYear())
		if (iso !== null && allowed(iso)) set(iso)
		text = formatDayField(value ?? '', tag)
	}

	const oninput = (e: Event & { currentTarget: HTMLInputElement }) => {
		const input = e.currentTarget
		const deleting = (e as unknown as InputEvent).inputType?.startsWith('delete') ?? false
		const caret = input.selectionStart ?? input.value.length
		const atEnd = caret >= input.value.length
		const digits = digitsBefore(input.value, caret)
		text = maskDayField(input.value, tag, deleting)
		input.value = text
		const at = atEnd ? text.length : caretAfterDigits(text, digits)
		input.setSelectionRange(at, at)
		// a whole day is taken at once, as the native field does
		const iso = parseDayField(text, tag)
		if (iso && allowed(iso) && formatDayField(iso, tag) === text) set(iso)
	}

	const onkeydown = (e: KeyboardEvent & { currentTarget: HTMLInputElement }) => {
		if (e.key === 'Enter') return commit()
		if (e.key !== 'ArrowUp' && e.key !== 'ArrowDown') return
		e.preventDefault()
		const input = e.currentTarget
		const part = dayPartAt(text, tag, input.selectionStart ?? 0)
		const from = parseDayField(text, tag, new Date().getFullYear()) || value
		stepFrom ??= value ?? ''
		// an empty field starts on today, the next press steps from it
		value = clamp(from ? stepDay(from, part, e.key === 'ArrowUp' ? 1 : -1) : today())
		text = formatDayField(value, tag)
		// the same part stays selected, now and not after a tick: a held key repeats faster
		input.value = text
		const range = dayPartRange(text, tag, part)
		if (range) input.setSelectionRange(range[0], range[1])
	}

	const openPicker = () => {
		try {
			native?.showPicker()
		} catch {
			native?.focus()
		}
	}
</script>

<span class={['ff-date', cls]} data-ff-date>
	<input
		{id}
		{required}
		{disabled}
		value={text}
		{oninput}
		onchange={commit}
		onblur={(e) => {
			announce()
			onblur?.(e)
		}}
		{onkeydown}
		placeholder={pattern}
		inputmode="numeric"
		autocomplete="off"
		{...rest}
	/>
	<!-- out of the Tab order on purpose: at the keyboard a day is typed or stepped with the arrows -->
	<button
		type="button"
		class="ff-date-cal"
		{disabled}
		tabindex="-1"
		aria-label={resolveMessage(m.openCalendar)}
		title={resolveMessage(m.openCalendar)}
		onclick={openPicker}
	>
		<Icon data={LibIcon_Calendar} size="1em" />
	</button>
	<!-- on a touch screen it lies over the whole field: a tap is a tap on the OS picker -->
	<input
		bind:this={native}
		class="ff-date-native"
		class:touch={coarsePointer.current}
		type="date"
		{name}
		{value}
		{min}
		{max}
		{disabled}
		tabindex="-1"
		aria-hidden="true"
		onchange={(e) => {
			// not bound: the picker's "clear" would empty a required field
			const picked = e.currentTarget.value
			if (!allowed(picked)) e.currentTarget.value = value ?? ''
			else set(picked)
		}}
	/>
</span>

<style>
	@layer firstly {
		.ff-date {
			position: relative;
			display: flex;
			align-items: center;
			gap: 6px;
			box-sizing: border-box;
			width: 100%;
			min-width: 0;
			padding: 5px 7px;
			border: 1px solid color-mix(in srgb, currentColor 30%, transparent);
			border-radius: 6px;
		}
		.ff-date > input:not(.ff-date-native) {
			flex: 1;
			width: 100%;
			min-width: 0;
			padding: 0;
			border: 0;
			outline: 0;
			background: none;
			box-shadow: none;
			font: inherit;
			font-variant-numeric: tabular-nums;
			color: inherit;
		}
		.ff-date:focus-within {
			outline: 2px solid color-mix(in srgb, currentColor 40%, transparent);
			outline-offset: 1px;
		}
		.ff-date-cal {
			display: grid;
			place-items: center;
			flex: none;
			width: 1.5em;
			height: 1.5em;
			margin-right: -4px;
			padding: 0;
			border: 0;
			border-radius: 5px;
			background: none;
			color: color-mix(in srgb, currentColor 60%, transparent);
			cursor: pointer;
		}
		.ff-date-cal:hover:not(:disabled) {
			background: color-mix(in srgb, currentColor 10%, transparent);
			color: inherit;
		}
		.ff-date > .ff-date-native {
			position: absolute;
			inset: 0;
			z-index: -1;
			width: 100%;
			height: 100%;
			margin: 0;
			opacity: 0;
			pointer-events: none;
		}
		.ff-date > .ff-date-native.touch {
			z-index: 1;
			pointer-events: auto;
		}
	}
</style>
