import { BROWSER } from 'esm-env'

const isPlainObject = (v: unknown): v is Record<string, unknown> =>
	typeof v === 'object' && v !== null && !Array.isArray(v)

// Keeps the stored value only where its shape matches the default, so a renamed or retyped
// key falls back to its default instead of breaking the app. A `null` default accepts anything.
const merge = <T>(defaults: T, stored: unknown): T => {
	if (defaults === null || defaults === undefined) return (stored ?? defaults) as T
	if (isPlainObject(defaults)) {
		if (!isPlainObject(stored)) return structuredClone(defaults)
		const out: Record<string, unknown> = {}
		for (const k of Object.keys(defaults)) out[k] = merge(defaults[k], stored[k])
		return out as T
	}
	if (Array.isArray(defaults))
		return (Array.isArray(stored) ? stored : structuredClone(defaults)) as T
	return (typeof stored === typeof defaults ? stored : defaults) as T
}

const read = (key: string): unknown => {
	try {
		return JSON.parse(localStorage.getItem(key) ?? 'null')
	} catch {
		return null
	}
}

/**
 * Deep `$state` mirrored to localStorage under `key`: `prefs.theme = 'dark'` reads, writes and
 * persists. Stored values are merged over `defaults` key by key (unknown keys dropped, wrong types
 * reset). The server always gets `defaults`. Call it at module level: the write effect lives as
 * long as the page.
 */
export const persisted = <T extends object>(key: string, defaults: T): T => {
	const value = $state<T>(merge(defaults, BROWSER ? read(key) : null))
	if (BROWSER) {
		$effect.root(() => {
			$effect(() => {
				const json = JSON.stringify(value)
				try {
					localStorage.setItem(key, json)
				} catch {
					// quota or disabled storage: the state keeps working, it just isn't remembered
				}
			})
		})
	}
	return value
}
