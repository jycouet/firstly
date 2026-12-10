<script lang="ts">
	import '#lib/svelte/skin.css'
	import { FF_Grid } from 'firstly/svelte'
	import type { GridViewInput } from 'firstly/svelte'

	import { page } from '$app/state'

	import { Ticket } from '#modules/demo/Ticket.js'

	const views: GridViewInput<Ticket>[] = [
		{ id: 'open', name: 'Open', filters: { status: ['OPEN', 'DOING'] } },
		{ id: 'urgent', name: 'Urgent', filters: { urgent: ['true'] } },
	]
</script>

<div
	class="flex min-h-screen flex-col gap-10 p-8 text-sm"
	style="background: var(--ff-bg); color: var(--ff-tx)"
>
	<section class="flex flex-col gap-3" data-demo="full">
		<h1 class="text-xl font-semibold">Grid</h1>
		<p style="color: var(--ff-tx-2)">
			Search, filters, views, sort and sums on one entity. The columns come from the entity
			<code>hub</code>, the rest from props. The first key is a filter the entity declares, with no
			field behind it: with no sign-in here, "Mine" is the tickets of Ada.
		</p>
		<FF_Grid
			entity={Ticket}
			filters={[{ filter: 'mine', key: true }, 'status', 'assignee', 'due', 'urgent']}
			searchFields={['title']}
			{views}
			aggregate={{ sum: ['effort'] }}
			gridKey="demo-tickets"
			params={page.url.searchParams}
			writeParams
		/>
	</section>

	<section class="flex flex-col gap-3" data-demo="compact">
		<h2 class="font-semibold">Compact</h2>
		<p style="color: var(--ff-tx-2)">
			No filter, no search: one line per row, and only the count once there is more than a page.
		</p>
		<FF_Grid entity={Ticket} cells={['title', 'status', 'due']} pageSize={5} />
	</section>
</div>
