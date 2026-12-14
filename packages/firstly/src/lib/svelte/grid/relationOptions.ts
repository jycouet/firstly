import type { FieldMetadata, FindOptionsBase } from 'remult'

import { entityItem, firstInterestingField } from './entityItem.js'
import { getFieldMetaType } from './metaKind.js'

type Find = FindOptionsBase<unknown>

const whereOf = (fo: ((...a: never[]) => Find) | Find | undefined, ...args: unknown[]) =>
	(typeof fo === 'function' ? (fo as (...a: unknown[]) => Find)(...args) : fo)?.where ?? {}

/** The relation's `findOptions.orderBy`, else the target's `defaultOrderBy`, else its caption field. */
export const relationOrder = (field: FieldMetadata<unknown, any>) => {
	const meta = getFieldMetaType(field)
	if (meta.kind !== 'relation') return undefined
	const repo = meta.repoTarget
	const fo = (field.options as { findOptions?: (() => Find) | Find }).findOptions
	const own = (typeof fo === 'function' ? fo() : fo)?.orderBy
	if (own) return own
	// undefined: remult applies the entity's `defaultOrderBy`
	if (repo.metadata.options.defaultOrderBy) return undefined
	return { [firstInterestingField(repo).key]: 'asc' } as Find['orderBy']
}

/** Options of a toOne select: narrowed by `findOptionsForEdit(row)` + `findOptions`, the current value kept on top. */
export const relationOptions = async (
	field: FieldMetadata<unknown, any>,
	row: unknown,
	search: string,
	currentId: string | null | undefined,
) => {
	const meta = getFieldMetaType(field)
	if (meta.kind !== 'relation') return { items: [], rows: [] }
	const repo = meta.repoTarget
	// `findOptions` is a relation option, not on FieldOptions
	const opts = field.options as typeof field.options & { findOptions?: (() => Find) | Find }

	const searchable = repo.metadata.options.searchableFind
	const find: Find = searchable
		? searchable(search)
		: search
			? { where: { [firstInterestingField(repo).key]: { $contains: search } } }
			: {}
	const where = {
		$and: [find.where ?? {}, whereOf(opts.findOptionsForEdit, row), whereOf(opts.findOptions)],
	}

	// more rows than this: the user searches
	const limit = opts.findOptionsLimit ?? 24
	const rows = await repo.find({
		include: find.include,
		where,
		orderBy: find.orderBy ?? relationOrder(field),
		limit,
	})

	if (
		search === '' &&
		currentId &&
		!rows.some((r) => String((r as { id: unknown }).id) === currentId)
	) {
		const current = await repo.findId(currentId as never)
		if (current) rows.unshift(current)
	}
	return { items: rows.map((row) => entityItem(repo, row)), rows }
}

/** How many values the relation offers in all (same narrowing as `relationOptions`): the list shows the first ones only. */
export const relationTotal = async (field: FieldMetadata<unknown, any>, row: unknown = {}) => {
	const meta = getFieldMetaType(field)
	if (meta.kind !== 'relation') return undefined
	const opts = field.options as typeof field.options & { findOptions?: (() => Find) | Find }
	return meta.repoTarget.count({
		$and: [whereOf(opts.findOptionsForEdit, row), whereOf(opts.findOptions)],
	})
}
