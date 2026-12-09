import type { LocalizedMessage } from '../../core/FF_Validators.js'

/** Every label the grid prints. Message functions re-resolve on each render, so a locale change is picked up. */
export type GridMessages = {
	/** The word that tells two filters of one name apart: `Size (value)`. */
	kindList: LocalizedMessage
	kindYesNo: LocalizedMessage
	kindValue: LocalizedMessage
	kindDate: LocalizedMessage
	kindText: LocalizedMessage
	yes: LocalizedMessage
	no: LocalizedMessage
	/** A relation filter's "no value" pick, when its field names none. */
	nobody: LocalizedMessage
	presetPast: LocalizedMessage
	presetNext30Days: LocalizedMessage
	presetNext3Months: LocalizedMessage
	presetThisYear: LocalizedMessage
	/** An open-ended range of days; `day` is already formatted. */
	dayFrom: (day: string) => string
	dayUntil: (day: string) => string
	clearAll: LocalizedMessage
	/** The way back to a view as it is saved. */
	backToView: (name: string) => string
}

export const BUILTIN_GRID_MESSAGES: GridMessages = {
	kindList: 'list',
	kindYesNo: 'yes / no',
	kindValue: 'value',
	kindDate: 'date',
	kindText: 'text',
	yes: 'Yes',
	no: 'No',
	nobody: '-',
	presetPast: 'Past',
	presetNext30Days: 'Next 30 days',
	presetNext3Months: 'Next 3 months',
	presetThisYear: 'This year',
	dayFrom: (day) => `from ${day}`,
	dayUntil: (day) => `until ${day}`,
	clearAll: 'Clear all',
	backToView: (name) => `Back to "${name}"`,
}
