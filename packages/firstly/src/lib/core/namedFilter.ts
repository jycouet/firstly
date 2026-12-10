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

/** The static member Remult looks up on the server, the name of the legacy `static <name>Filter` too. */
export const namedFilterMember = (name: string) => `${name}Filter`

/** Remult finds a custom filter by a static member whose name is its key: it has to be on the class before any use. */
export const registerNamedFilters = <E>(
	entityKey: string,
	target: object,
	filters: Record<string, NamedFilter<E>> | undefined,
) => {
	for (const [name, def] of Object.entries(filters ?? {})) {
		const member = namedFilterMember(name)
		if (Object.hasOwn(target, member))
			throw new Error(`${entityKey}: "${name}" is declared twice, in filters and as static ${member}`)
		;(target as Record<string, unknown>)[member] = Filter.createCustom<E, boolean | string[]>(
			async (arg) => def.where(arg as never),
			member,
		)
	}
}
