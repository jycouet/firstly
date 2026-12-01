import type { HandleClientError } from '@sveltejs/kit/hooks'

import { navigating, updated } from '$app/state'

type HandleClientErrorInput = Parameters<HandleClientError>[0]

export type HandleClientErrorMiddleware = (next: HandleClientError) => HandleClientError

/**
 * Compose `handleError` middlewares into a single `hooks.client.js` handler.
 * Middlewares run outermost-first (the first argument wraps the rest). A middleware
 * either short-circuits (return without calling `next` - e.g. a hard reload) or calls
 * `next(input)`. The base masks only `kind: 'unknown'` errors as `{ message: 'Something went wrong' }`
 * and returns nothing for `error()` and framework errors, so Kit keeps their status and message.
 *
 * ```js
 * // src/hooks.client.js
 * import { stackHandleClientError, withStaleDeployReload } from 'firstly/svelte'
 *
 * export const handleError = stackHandleClientError(
 *   withStaleDeployReload(),
 *   (next) => (input) => {
 *     report(input.error) // your logging
 *     return next(input) // or return { message: 'Oops' } to stop here
 *   },
 * )
 * ```
 */
export function stackHandleClientError(
	...middlewares: HandleClientErrorMiddleware[]
): HandleClientError {
	return middlewares.reduceRight<HandleClientError>(
		(next, mw) => mw(next),
		// Kit merges the returned object over the caught error, so returning a message for
		// every kind would replace `error(404, '...')` and "Not Found" too.
		(input) => (input.kind === 'unknown' ? { message: 'Something went wrong' } : undefined),
	)
}

// Errors SvelteKit/Vite throw when a lazy chunk 404s after a deploy.
const CHUNK_LOAD_RE =
	/Failed to fetch dynamically imported module|error loading dynamically imported module|Importing a module script failed/

// Kit recovers route chunks itself, and one failing on hover must not reload the page.
const ROUTE_CHUNK_RE = /\/immutable\/nodes\//
const IMMUTABLE_RE = /\/immutable\//
// Chrome and Firefox name the failed module in the message; Safari doesn't.
const MESSAGE_URL_RE = /https?:\/\/[^\s'"]+/

const REFRESH_TIMEOUT_MS = 3_000

const STORAGE_KEY = 'ff-reload'
// A URL that failed again within this window is a genuine break, not a stale deploy.
const RETRY_WINDOW_MS = 10_000

/**
 * Middleware that recovers chunk-load failures Kit leaves to `handleError`. Kit already
 * reloads a failed navigation when `updated.check()` sees a new version; this catches the
 * rest: a CDN-cached `version.json` hiding the deploy, or a chunk 404 the browser cached
 * (no new version to detect). It refetches the failed chunks with `cache: 'reload'` (a
 * plain reload reuses the HTTP cache), then hard-reloads once - a time-boxed one-shot
 * guard prevents reload loops. Only chunk-load errors reload (a blind 404 reload would
 * break client-side not-found routes); anything else falls through to `next`.
 */
export function withStaleDeployReload(): HandleClientErrorMiddleware {
	return (next) => (input: HandleClientErrorInput) => {
		const message = String(input.error)
		if (
			input.kind === 'unknown' &&
			CHUNK_LOAD_RE.test(message) &&
			isVisited(input.event.url) &&
			claimReload(input.event.url.href)
		) {
			return reloadFresh(input.event.url.href, message) // page unloads; no error surfaces
		}
		return next(input)
	}
}

// A hovered link preloads through handleError too, and must not navigate on its own.
function isVisited(url: URL): boolean {
	return url.href === location.href || url.href === navigating.to?.url.href
}

/** False if `href` already failed within the guard window. */
function claimReload(href: string): boolean {
	try {
		const prev = sessionStorage.getItem(STORAGE_KEY)
		if (prev) {
			const [prevHref, prevAt] = prev.split('\n')
			if (prevHref === href && Date.now() - Number(prevAt) < RETRY_WINDOW_MS) {
				sessionStorage.removeItem(STORAGE_KEY) // genuine break -> stop retrying
				return false
			}
		}
		sessionStorage.setItem(STORAGE_KEY, `${href}\n${Date.now()}`)
		return true
	} catch {
		return false // no sessionStorage (private mode) -> don't risk a loop
	}
}

async function reloadFresh(href: string, message: string): Promise<void> {
	try {
		await Promise.allSettled(
			Array.from(new Set(failedChunkUrls(message)), (url) =>
				fetch(url, { cache: 'reload', signal: AbortSignal.timeout(REFRESH_TIMEOUT_MS) }),
			),
		)
	} catch {
		// best effort: reload anyway
	}
	location.assign(href) // bypasses SvelteKit's stale version check
}

// Resource timing also catches a failed dependency of the named module, and Safari's failures.
function failedChunkUrls(message: string): string[] {
	const failed = performance
		.getEntriesByType('resource')
		.filter(
			(e) => (e as PerformanceResourceTiming).responseStatus >= 400 && IMMUTABLE_RE.test(e.name),
		)
		.map((e) => e.name)
	const named = message.match(MESSAGE_URL_RE)?.[0]
	return named ? [named, ...failed] : failed
}

/**
 * Recovers what Kit leaves out after a deploy: a lazy `import()` inside a component. Reloads
 * only when `updated.check()` confirms a new version, so a flaky network can't loop. Call it
 * at the top of `hooks.client.js`.
 */
export function reloadOnStaleChunk(): void {
	addEventListener('vite:preloadError', (event) => {
		if (ROUTE_CHUNK_RE.test(String((event as Event & { payload?: unknown }).payload))) return
		void updated.check().then((stale) => stale && location.reload())
	})
}
