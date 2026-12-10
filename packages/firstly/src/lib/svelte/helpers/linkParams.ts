/** The page's query with `own` laid over it: `undefined` removes a key, the page's other params stay in place. Client only. */
export const nextParams = (own: Record<string, string | undefined>) => {
	const params = new URLSearchParams(window.location.search)
	for (const [key, value] of Object.entries(own))
		if (value === undefined) params.delete(key)
		else params.set(key, value)
	return params
}

/** Replaces the page's query, never pushes it, and does nothing when it says the same. Client only. */
export const replaceParams = async (params: URLSearchParams) => {
	if (params.toString() === new URLSearchParams(window.location.search).toString()) return
	// a list of ids reads better with its commas as they are
	const query = params.toString().replaceAll('%2C', ',')
	// lazy: only a screen that writes its link needs the router
	const { goto } = await import('$app/navigation')
	const { pathname, hash } = window.location
	await goto(`${pathname}${query ? `?${query}` : ''}${hash}`, { replace: true, reset: false })
}
