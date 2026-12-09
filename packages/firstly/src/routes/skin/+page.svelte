<script lang="ts">
	import '#lib/svelte/skin.css'
	import { FF_DateInput, FF_Select, Icon, LibIcon_Edit, LibIcon_Save } from 'firstly/svelte'

	const fruits = [
		{ id: 'apple', caption: 'Apple' },
		{ id: 'banana', caption: 'Banana' },
		{ id: 'cherry', caption: 'Cherry' },
		{ id: 'kiwi', caption: 'Kiwi' },
		{ id: 'mango', caption: 'Mango' },
	]
	const colours = [
		{ id: 'red', caption: 'Red' },
		{ id: 'green', caption: 'Green' },
		{ id: 'blue', caption: 'Blue' },
		{ id: 'amber', caption: 'Amber' },
	]

	let one = $state<string | number | null | undefined>('banana')
	let many = $state<(string | number | null)[]>(['red', 'blue'])
	let day = $state('2026-07-27')
	let wrapped = $state('2026-07-27')
</script>

<div
	class="flex min-h-screen flex-col gap-8 p-8 text-sm"
	style="background: var(--ff-bg); color: var(--ff-tx)"
>
	<h1 class="text-xl font-semibold">Skin</h1>

	<section class="flex flex-col gap-3">
		<h2 class="font-semibold">ff-key</h2>
		<div class="flex flex-wrap items-center gap-3">
			<button class="ff-key">Plain</button>
			<button class="ff-key pri">Primary</button>
			<button class="ff-key sm">Small</button>
			<button class="ff-key sq" aria-label="Edit"><Icon data={LibIcon_Edit} /></button>
			<button class="ff-key sm sq" aria-label="Edit"><Icon data={LibIcon_Edit} /></button>
			<button class="ff-key flat">Flat</button>
			<button class="ff-key err">Error</button>
			<button class="ff-key warn">Warn</button>
			<button class="ff-key ok">Ok</button>
			<button class="ff-key info">Info</button>
			<button class="ff-key busy">Busy<span class="ff-spin"></span></button>
			<button class="ff-key pri busy">Busy<span class="ff-spin"></span></button>
			<button class="ff-key on">On</button>
			<button class="ff-key" aria-pressed="true">Pressed</button>
			<button class="ff-key" disabled>Disabled</button>
			<button class="ff-key flat" disabled>Flat disabled</button>
			<button class="ff-key pri"><Icon data={LibIcon_Save} /> With icon</button>
		</div>
	</section>

	<section class="flex flex-col gap-3">
		<h2 class="font-semibold">ff-ctl</h2>
		<div class="grid max-w-2xl gap-3">
			<label class="ff-ctl"><input placeholder="In a wrapper" /><span class="suf">kg</span></label>
			<label class="ff-ctl">
				<svg class="ff-ic" viewBox="0 0 24 24" aria-hidden="true"
					><path d="M18 11a7 7 0 1 1-14 0 7 7 0 0 1 14 0zM20 20l-3.6-3.6" /></svg
				>
				<input placeholder="With an ff-ic glyph" />
			</label>
			<label class="ff-ctl sm"><input placeholder="Small" /></label>
			<label class="ff-ctl num"><input value="1 234,50" /></label>
			<label class="ff-ctl bad"><input value="Bad value" /></label>
			<label class="ff-ctl ro"><input value="Read only" readonly /></label>
			<label class="ff-ctl">
				<select>
					<option>EUR</option>
					<option>USD</option>
				</select>
				<input placeholder="A select beside an input" />
			</label>
			<input class="ff-ctl" placeholder="On an input" />
			<input class="ff-ctl" value="Disabled input" disabled />
			<select class="ff-ctl">
				<option>On a select</option>
				<option>Another</option>
			</select>
			<textarea class="ff-ctl" placeholder="On a textarea"></textarea>
			<div class="ff-ctl"><FF_DateInput bind:value={wrapped} /></div>
		</div>
	</section>

	<section class="flex flex-col gap-3">
		<h2 class="font-semibold">ff-chk</h2>
		<div class="flex flex-wrap items-center gap-4">
			<input type="checkbox" class="ff-chk" aria-label="Unchecked" />
			<input type="checkbox" class="ff-chk" aria-label="Checked" checked />
			<input type="checkbox" class="ff-chk" aria-label="Disabled" disabled />
			<input type="checkbox" class="ff-chk" aria-label="Disabled checked" disabled checked />
			<input type="radio" name="skin-radio" class="ff-chk" aria-label="Radio" />
			<input type="radio" name="skin-radio" class="ff-chk" aria-label="Radio checked" checked />
			{#each ['false', 'true'] as checked (checked)}
				<span class="ff-chk" role="checkbox" aria-checked={checked === 'true'} tabindex="0">
					<svg class="ff-ic" viewBox="0 0 24 24" aria-hidden="true"
						><path d="M5 12.5l4.5 4.5L19 7.5" /></svg
					>
				</span>
			{/each}
		</div>
	</section>

	<section class="flex flex-col gap-3">
		<h2 class="font-semibold">ff-tag</h2>
		<div class="flex flex-wrap items-center gap-3">
			<span class="ff-tag">Neutral</span>
			<span class="ff-tag ok">Ok</span>
			<span class="ff-tag warn">Warn</span>
			<span class="ff-tag err">Error</span>
			<span class="ff-tag info">Info</span>
		</div>
	</section>

	<section class="flex flex-col gap-3">
		<h2 class="font-semibold">ff-st</h2>
		<div class="ff-ctl relative max-w-xs">
			<button class="ff-st">
				<span style="color: var(--ff-tx-3)">Name</span>
				<span>Value</span>
			</button>
		</div>
	</section>

	<section class="flex flex-col gap-3">
		<h2 class="font-semibold">ff-tile</h2>
		<div class="flex items-center gap-3">
			<span class="ff-tile" style="color: var(--ff-pri-fg)"><Icon data={LibIcon_Edit} /></span>
			<span class="ff-tile lg" style="color: var(--ff-link)"><Icon data={LibIcon_Edit} /></span>
		</div>
	</section>

	<section class="flex flex-col gap-3">
		<h2 class="font-semibold">ff-link, ff-opt-main</h2>
		<div class="flex items-center gap-6">
			<a class="ff-link" href="/skin">A link</a>
			<button class="ff-opt-main">An option (focus me)</button>
		</div>
	</section>

	<section class="flex flex-col gap-3">
		<h2 class="font-semibold">ff-panel, ff-div</h2>
		<div class="ff-panel pad max-w-sm">
			A panel
			<hr class="ff-div" />
			Under a divider
		</div>
	</section>

	<section class="flex flex-col gap-3">
		<h2 class="font-semibold">ff-pop, ff-pop-one</h2>
		<div class="flex flex-wrap items-start gap-4">
			<div class="ff-pop">
				<a class="ff-link" href="/skin">Inside a popover</a>
				<hr class="ff-div" />
				<span style="color: var(--ff-tx-2)">Opened in place</span>
			</div>
			<div class="ff-pop ff-pop-one" style="--anchor-width: 200px">Wide: 320px at least</div>
		</div>
	</section>

	<section class="flex max-w-xl flex-col gap-3">
		<h2 class="font-semibold">FF_Select, FF_DateInput</h2>
		<FF_Select items={fruits} bind:value={one} clearable placeholder="Pick a fruit" />
		<FF_Select items={colours} multiple bind:value={many} placeholder="Add colours" />
		<div class="ff-ctl"><FF_DateInput bind:value={day} /></div>
	</section>
</div>
