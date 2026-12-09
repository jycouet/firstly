/** What narrowed a grid: a filter of the grid, one of the screen's own, the search, a view. Never a value. */
export type GridUse = {
	by: 'filter' | 'own' | 'search' | 'view'
	/** The field's key. */
	filter?: string
	kind?: string
	/** A declared view's id; `mine` for a user's own, whose name stays theirs. */
	view?: string
}

/** Each use is told once per grid on screen: the count is of visits that used it, not of clicks. */
export const onceEach = (tell: (use: GridUse) => void) => {
	const told = new Set<string>()
	return (use: GridUse) => {
		const key = `${use.by}:${use.filter ?? use.view ?? ''}`
		if (told.has(key)) return
		told.add(key)
		tell(use)
	}
}
