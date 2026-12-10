import type { Repository } from 'remult'

import type { BaseItem } from '../../core/BaseEnum.js'

/** The field naming a row that has no `displayValue`. */
export const firstInterestingField = <E>(repo: Repository<E>) => {
	const fields = repo.metadata.fields.toArray()
	return (
		fields.find(
			(f) => f.key !== 'id' && f.key !== 'createdAt' && f.options.skipForDefaultField !== true,
		) ?? fields[0]
	)
}

/** A row as a link item: its entity `displayValue`, else its first interesting field. */
export const entityItem = <E>(repo: Repository<E>, row: E): BaseItem => {
	const displayValue = repo.metadata.options.displayValue
	if (displayValue) return displayValue(row)
	return {
		id: (row as { id?: string } | undefined)?.id ?? '',
		caption: row ? firstInterestingField(repo).displayValue(row) : '-',
	}
}
