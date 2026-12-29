<script lang="ts">
	// Boutique titled panel. Copy into your app and restyle. Needs `firstly/svelte/skin.css`.
	interface Props {
		title: string
		subtitle?: string
		status?: string
		className?: string
		/** Columns taken in a 12 columns grid, from 768px up. */
		width?: 'full' | 'half' | 'third'
		children?: import('svelte').Snippet
	}

	let {
		title,
		subtitle = '',
		status = '',
		className = '',
		width = 'full',
		children,
	}: Props = $props()
</script>

<section class={['ff-panel tile', width, className]}>
	<header>
		<div>
			<h2>{title}</h2>
			{#if subtitle}<p>{subtitle}</p>{/if}
		</div>
		{#if status}<span class="ff-tag ok">{status}</span>{/if}
	</header>
	<div class="body">
		{@render children?.()}
	</div>
</section>

<style>
	@layer firstly {
		.tile {
			grid-column: span 12;
			display: flex;
			flex-direction: column;
			gap: 18px;
			padding: 20px;
			color: var(--ff-tx);
			font-size: 14px;
		}
		header {
			display: flex;
			align-items: flex-start;
			justify-content: space-between;
			gap: 8px;
		}
		h2 {
			margin: 0;
			font-size: 16px;
			font-weight: 600;
			line-height: 1.3;
		}
		p {
			margin: 4px 0 0;
			color: var(--ff-tx-2);
		}
		.body {
			display: flex;
			flex-direction: column;
			gap: 12px;
		}
		@media (min-width: 768px) {
			.half {
				grid-column: span 6;
			}
			.third {
				grid-column: span 4;
			}
		}
	}
</style>
