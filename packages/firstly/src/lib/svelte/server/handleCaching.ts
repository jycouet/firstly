import type { Handle } from '@sveltejs/kit/hooks'

// Cacheable static assets by extension (used to skip the no-cache header).
const STATIC_ASSET_RE = /\.(js|css|ico|png|jpg|jpeg|gif|svg|webp|avif|woff2?|ttf|eot)$/

/**
 * `hooks.server.js` handle that sets `Cache-Control` on responses that go through hooks:
 * HTML, API and every non-200 → `no-cache, no-store, must-revalidate`, so a CDN never
 * serves a stale page that points at chunks of a previous deploy.
 *
 * It does not see `/_app/*` files: adapters (adapter-node included) serve them statically
 * (`immutable/*` for a year, `version.json` revalidated), and Kit answers a missing one with
 * a `404` + `public, max-age=0, must-revalidate` before hooks run. The `/_app/immutable/*`
 * rule below only applies to an adapter that routes assets through the server.
 * Other static assets (200, by extension) are left untouched for you to tune.
 *
 * CDN: respect origin headers. A "Browser Cache TTL" override turns those `max-age=0`
 * 404s into hours of cached 404s that a reload does not clear.
 *
 * ```js
 * // src/hooks.server.js
 * import { sequence } from '@sveltejs/kit/hooks'
 * import { handleCaching } from 'firstly/svelte/server'
 *
 * export const handle = sequence(handleCaching, ...rest)
 * ```
 */
export const handleCaching: Handle = async ({ event, resolve }) => {
	const response = await resolve(event)
	const { pathname } = event.url

	if (pathname.startsWith('/_app/immutable/') && response.status === 200) {
		response.headers.set('Cache-Control', 'public, max-age=31536000, immutable')
	} else if (response.status !== 200 || !STATIC_ASSET_RE.test(pathname)) {
		response.headers.set('Cache-Control', 'no-cache, no-store, must-revalidate')
	}

	return response
}
