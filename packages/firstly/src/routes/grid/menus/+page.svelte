<script lang="ts">
	import '#lib/svelte/skin.css'
	import { FF_Grid } from 'firstly/svelte'
	import type { FF_MenuItem } from 'firstly/svelte'

	import { Ticket, TicketStatus } from '#modules/demo/Ticket.js'

	let picked = $state('')
	const rowMenu = (t: Ticket): FF_MenuItem[] => [
		{ caption: 'Duplicate', onSelect: () => (picked = `Duplicate ${t.title}`) },
		t.status === TicketStatus.DONE
			? { caption: 'Reopen', onSelect: () => (picked = `Reopen ${t.title}`) }
			: {
					caption: 'Reopen',
					disabled: true,
					hint: 'Only a done ticket can be opened again, this one is still in progress',
				},
	]
	const createMenu: FF_MenuItem[] = [
		{ caption: 'Ticket', onSelect: () => (picked = 'New ticket') },
		{ caption: 'From a template', onSelect: () => (picked = 'New from a template') },
	]
</script>

<div
	class="flex min-h-screen flex-col gap-3 p-8 text-sm"
	style="background: var(--ff-bg); color: var(--ff-tx)"
>
	<h1 class="text-xl font-semibold">Grid menus</h1>
	<p style="color: var(--ff-tx-2)">
		A menu per row and a menu on the <code>+</code>, for the actions of the screen itself.
		<span data-picked>{picked ? `Picked: ${picked}.` : 'Nothing picked yet.'}</span>
	</p>
	<FF_Grid entity={Ticket} cells={['title', 'status']} mode="readonly" {rowMenu} {createMenu} />
</div>
