import type { AiEntityOptions } from './types'

export type { AiEntityOptions, AiSection } from './types'

/** A few words beside the name in query_data's index: the only prose an agent reads about it. */
export type AiHint = { hint?: string }

declare module 'remult' {
	// eslint-disable-next-line @typescript-eslint/no-unused-vars
	export interface FieldOptions<entityType, valueType> {
		ai?: AiHint
	}
	export interface EntityOptions<entityType = unknown> {
		/** Expose this entity (read-only, default-deny) to query_data; `description` is its index line. */
		ai?: AiEntityOptions<entityType> & { description?: string }
	}
	// eslint-disable-next-line @typescript-eslint/no-unused-vars
	export interface RelationOptions<fromEntity, toEntity, matchIdEntity, optionsType> {
		ai?: AiHint
	}
	export interface RemultContext {
		/** The args of the read in progress, as the entity's `ai.args` parsed them. */
		queryArgs?: unknown
	}
}
