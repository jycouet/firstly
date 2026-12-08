import { remult, type EntityFilter, type EntityOptions } from 'remult'

// The prefilter runs on every API action: non-readers match no row, whatever the action. TODO: move to remult
export function apiReadersOnly<T>(options: EntityOptions<T>): EntityOptions<T> {
	const readers = options.allowApiRead ?? options.allowApiCrud ?? true
	return {
		...options,
		apiPrefilter: () => (remult.isAllowed(readers) ? {} : ({ id: [] } as EntityFilter<T>)),
	}
}
