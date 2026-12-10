import { remult, repo } from 'remult'
import type { ClassType, EntityFilter } from 'remult'

import { containsWords } from './containsWords.js'
import { namedFilterMember } from './namedFilter.js'

// Never `[undefined]`: a null in `$in` matches `is null`, exposing ownerless rows to anonymous users.
const ownerFilter = (col: string) => ({ [col]: remult.user?.id ? [remult.user.id] : [] }) as any

/**
 * Filter helpers that build a remult `EntityFilter`.
 *
 * `owner` / `ownerOr` are prefilters (for `apiPrefilter`, `backendPrefilter`) -
 * pair with `FF_Allow` (the equivalent for `allowApi*` row checks). `containsWords`
 * is a search-box helper (pairs with `ff(...).many`).
 *
 * Pass the entity type as a generic (`FF_Filter.owner<Task>('userId')`) to get
 * autocompletion and type-safety on the column name. Without a generic the
 * column is just a `string`.
 */
export const FF_Filter = {
	/**
	 * Prefilter rows where `col` equals the current user id.
	 *
	 * `col` defaults to `'userId'` if omitted. When anonymous, matches nothing
	 * (not even rows with a null owner).
	 *
	 * @example
	 * Owner-only prefilter (typed):
	 * ```ts
	 * import { FF_Entity, FF_Filter } from 'firstly'
	 *
	 * \@FF_Entity<Task>('tasks', {
	 *   apiPrefilter: () => FF_Filter.owner<Task>('userId'),
	 * })
	 * export class Task { ... }
	 * ```
	 *
	 * For "admin sees all, others see only their own", prefer
	 * `FF_Filter.ownerOr` instead of inlining the combination yourself.
	 */
	owner: <T>(col: keyof T & string = 'userId' as keyof T & string) => ownerFilter(col),

	/**
	 * Prefilter that returns `{}` (no filter) when the current user has any of
	 * the given `roles`, otherwise restricts to rows where `col` equals the
	 * current user id.
	 *
	 * `col` defaults to `'userId'` if omitted.
	 *
	 * @example
	 * Admin sees all, others only their own (typed):
	 * ```ts
	 * import { FF_Entity, FF_Filter } from 'firstly'
	 * import { Roles } from '#lib/roles.js'
	 *
	 * \@FF_Entity<Task>('tasks', {
	 *   apiPrefilter: () => FF_Filter.ownerOr<Task>({ roles: [Roles.Admin] }),
	 * })
	 * export class Task { ... }
	 * ```
	 */
	ownerOr: <T>({
		col = 'userId' as keyof T & string,
		roles,
	}: {
		col?: keyof T & string
		roles: string[]
	}) => {
		if (roles.some((r) => remult.isAllowed(r))) return {} as any
		return ownerFilter(col)
	},

	/**
	 * Build a search filter where every word must match (AND) and each word may
	 * match any of the given fields (OR), case-insensitive `$contains`. Word order
	 * and which field holds which word don't matter - handy for "NOM Prénom" search.
	 *
	 * @example
	 * ```ts
	 * const r = ff(User).many(() => ({
	 *   where: FF_Filter.containsWords([repo(User).fields.name, repo(User).fields.sesa], q),
	 * }))
	 * ```
	 */
	containsWords,

	/** The `where` of a named filter of the entity: `FF_Filter.named(Ticket, 'mine', true)`. */
	named: <E>(entity: ClassType<E>, name: string, arg: boolean | string[]): EntityFilter<E> => {
		const custom = (entity as unknown as Record<string, unknown>)[namedFilterMember(name)]
		// never "no filter": a filter that matches every row is worse than an error
		if (typeof custom !== 'function')
			throw new Error(
				`${repo(entity).metadata.key}: no filter named "${name}". Named filters need @FF_Entity.`,
			)
		return (custom as (arg: boolean | string[]) => EntityFilter<E>)(arg)
	},
}
