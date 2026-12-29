<script lang="ts" module>
	// stroke glyphs, 24 grid: the keys carry no text, so their drawing has to be ours and consistent
	const PATHS = {
		search: 'M18 11a7 7 0 1 1-14 0 7 7 0 0 1 14 0zM20 20l-3.6-3.6',
		plus: 'M12 5v14M5 12h14',
		pencil: 'M4 20l1-4L16.5 4.5a2.1 2.1 0 0 1 3 3L8 19zM14.5 6.5l3 3',
		trash: 'M4 7h16M9 7V4h6v3M6.5 7l1 13h9l1-13M10 11v5M14 11v5',
		down: 'M6 9l6 6 6-6',
		sortUp: 'M12 19V5M6 11l6-6 6 6',
		sortDown: 'M12 5v14M6 13l6 6 6-6',
		sortable: 'M8 9l4-4 4 4M8 15l4 4 4-4',
		copy:
			'M11 9h7a2 2 0 0 1 2 2v7a2 2 0 0 1-2 2h-7a2 2 0 0 1-2-2v-7a2 2 0 0 1 2-2zM5 15V6a2 2 0 0 1 2-2h9',
		x: 'M7 7l10 10M17 7L7 17',
		check: 'M5 12.5l4.5 4.5L19 7.5',
		me: 'M15.5 8a3.5 3.5 0 1 1-7 0 3.5 3.5 0 0 1 7 0zM5 20a7 7 0 0 1 14 0',
		everyone:
			'M12.5 8a3.5 3.5 0 1 1-7 0 3.5 3.5 0 0 1 7 0zM2.5 20a6.5 6.5 0 0 1 13 0M15 4.7a3.5 3.5 0 0 1 0 6.6M18 14.3a6.5 6.5 0 0 1 3.5 5.7',
		nobody:
			'M13.5 8a3.5 3.5 0 1 1-7 0 3.5 3.5 0 0 1 7 0zM3.5 20a6.5 6.5 0 0 1 11-4.7M16.5 15.5l5 5M21.5 15.5l-5 5',
		filters: 'M3 5h13l-5 6.5V18l-3-1.5v-5zM18.5 13v6M15.5 16h6',
		clear: 'M3 5h13l-5 6.5V18l-3-1.5v-5zM16.3 13.8l4.4 4.4M20.7 13.8l-4.4 4.4',
		pin: 'M9 4h6l-1 6 3 3v1.5H7V13l3-3zM12 14.5V20',
		star: 'M12 3.6l2.6 5.3 5.8.8-4.2 4.1 1 5.8-5.2-2.7-5.2 2.7 1-5.8-4.2-4.1 5.8-.8z',
		reset: 'M4 9h10a5 5 0 0 1 0 10H8M4 9l4-4M4 9l4 4',
		refresh: 'M20 12a8 8 0 1 1-2.4-5.7M20 4v5h-5',
		lock: 'M6.5 11h11v9h-11zM8.5 11V8a3.5 3.5 0 0 1 7 0v3',
		more:
			'M13 5a1 1 0 1 1-2 0 1 1 0 0 1 2 0zM13 12a1 1 0 1 1-2 0 1 1 0 0 1 2 0zM13 19a1 1 0 1 1-2 0 1 1 0 0 1 2 0z',
	}
	export type GridIconName = keyof typeof PATHS
</script>

<script lang="ts">
	let { name, small = false }: { name: GridIconName; small?: boolean } = $props()
</script>

<svg class="ff-ic" class:sm={small} viewBox="0 0 24 24" aria-hidden="true"
	><path d={PATHS[name]} /></svg
>
