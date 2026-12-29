import { remult } from 'remult'

const PREFIX = 'ff.grid'

export type GridPrefsStore<P extends object> = {
	readonly value: Partial<P>
	set(patch: Partial<P>): void
}

/** What a user keeps for one grid. Per user on this browser: preferences have no server store yet. */
export const gridPrefs = <P extends object>(gridKey: string): GridPrefsStore<P> => {
	const storageKey = `${PREFIX}:${remult.user?.id ?? '-'}:${gridKey}`
	const read = (): Partial<P> => {
		// no storage, storage blocked (it throws on access) or something else in there: start empty
		try {
			const found: unknown = JSON.parse(localStorage.getItem(storageKey) ?? '{}')
			return found && typeof found === 'object' && !Array.isArray(found) ? found : {}
		} catch {
			return {}
		}
	}
	let value = $state<Partial<P>>(read())
	return {
		get value() {
			return value
		},
		set(patch: Partial<P>) {
			value = { ...value, ...patch }
			try {
				localStorage.setItem(storageKey, JSON.stringify(value))
			} catch {
				// storage refused (private mode): the choice lasts for this visit
			}
		},
	}
}
