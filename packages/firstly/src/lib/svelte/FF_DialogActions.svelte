<script lang="ts">
	import { resolveMessage, type DialogActionsArgs } from './dialog.svelte.js'
	import { ffConfig } from './FF_Config.svelte.js'
	import type { LocalizedMessage } from '../core/FF_Validators.js'

	// Place it inside the body's <form>: save is a submit button, so the form's onsubmit runs.
	let {
		oncancel,
		saving = false,
		disabled = false,
		cancelLabel,
		saveLabel,
		class: className,
	}: {
		oncancel: () => void
		saving?: boolean
		disabled?: boolean
		cancelLabel?: LocalizedMessage
		saveLabel?: LocalizedMessage
		class?: string
	} = $props()

	const cfg = ffConfig()
</script>

{@render (cfg.dialog.actions ?? defaultActions)({
	cancel: oncancel,
	cancelLabel: resolveMessage(cancelLabel ?? cfg.messages.cancel),
	saveLabel: resolveMessage(saveLabel ?? cfg.messages.save),
	saving,
	disabled,
	class: className,
})}

{#snippet defaultActions(a: DialogActionsArgs)}
	<div class={['mt-5 flex justify-end gap-2', a.class]}>
		<button
			type="button"
			class="rounded-md border border-border px-3 py-1.5 text-sm hover:bg-muted"
			onclick={() => a.cancel()}
		>
			{a.cancelLabel}
		</button>
		<button
			type="submit"
			disabled={a.saving || a.disabled}
			class="rounded-md bg-primary px-3 py-1.5 text-sm font-medium text-primary-foreground hover:bg-primary/90 disabled:cursor-not-allowed disabled:opacity-50"
		>
			{a.saveLabel}
		</button>
	</div>
{/snippet}
