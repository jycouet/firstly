import { Filter, type EntityFilter } from 'remult'

import type { FF_Icon } from './BaseEnum.js'
import type { LocalizedMessage } from './FF_Validators.js'

export type NamedFilterValue = { id: string; caption?: string; icon?: FF_Icon }
export type NamedFilter<E = unknown> =
	| {
			caption: LocalizedMessage
			values?: undefined
			where: (on: boolean) => EntityFilter<E> | Promise<EntityFilter<E>>
	  }
	| {
			caption: LocalizedMessage
			values: () => NamedFilterValue[]
			where: (ids: string[]) => EntityFilter<E> | Promise<EntityFilter<E>>
	  }

declare module 'remult' {
	interface EntityOptions<entityType> {
		/** Filters with no field behind them: a grid, a view, a link or any `where` asks for one by name. */
		filters?: Record<string, NamedFilter<entityType>>
	}
}

/** The static member Remult looks up on the server. No field's own `static <key>Filter` can bear that name. */
export const namedFilterMember = (name: string) => `filters.${name}`

// the caller sends what it wants: a `where` only ever gets a side, or ids its `values` offer
const offered = <E>(entityKey: string, name: string, def: NamedFilter<E>, arg: unknown) => {
	const ok = def.values
		? Array.isArray(arg) && arg.every((id) => def.values().some((v) => v.id === id))
		: typeof arg === 'boolean'
	if (!ok) throw new Error(`${entityKey}: the filter "${name}" got a value it does not offer`)
	return arg as never
}

/** Remult finds a custom filter by a static member whose name is its key: it has to be on the class before any use. */
export const registerNamedFilters = <E>(
	entityKey: string,
	target: object,
	filters: Record<string, NamedFilter<E>> | undefined,
) => {
	for (const [name, def] of Object.entries(filters ?? {})) {
		const member = namedFilterMember(name)
		;(target as Record<string, unknown>)[member] = Filter.createCustom<E, boolean | string[]>(
			async (arg) => def.where(offered(entityKey, name, def, arg)),
			member,
		)
	}
}
