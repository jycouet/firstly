import { Entity, type EntityOptions } from 'remult'

import { withChangeLog } from '../changeLog'
import { registerNamedFilters } from './namedFilter.js'

export function FF_Entity<entityType>(
	key: string,
	options?: EntityOptions<
		entityType extends new (...args: any) => any ? InstanceType<entityType> : entityType
	>,
): ReturnType<typeof Entity<entityType>> {
	const decorate = Entity(key, withChangeLog({ ...options }))
	return (target, info) => {
		// at decoration, on both sides: the server finds a custom filter by the name of a static member
		registerNamedFilters(key, target, options?.filters)
		return decorate(target, info)
	}
}
