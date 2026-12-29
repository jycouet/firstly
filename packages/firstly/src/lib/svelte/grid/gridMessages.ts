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
	// the grid
	add: LocalizedMessage
	/** The pencil's tooltip when the `update` action gives no `label`. */
	edit: LocalizedMessage
	delete: LocalizedMessage
	/** The key of a row's own menu (`rowMenu`). */
	more: LocalizedMessage
	/** The default form's save key on a new row. */
	create: LocalizedMessage
	copy: LocalizedMessage
	copyValue: (text: string) => string
	copyFailed: LocalizedMessage
	sortHint: LocalizedMessage
	emptyFiltered: LocalizedMessage
	emptyView: LocalizedMessage
	emptyNone: LocalizedMessage
	// the bar
	filters: LocalizedMessage
	search: LocalizedMessage
	allFilters: LocalizedMessage
	onScreen: LocalizedMessage
	otherFields: LocalizedMessage
	pin: LocalizedMessage
	unpin: LocalizedMessage
	defaultLayout: LocalizedMessage
	rowCount: (count: number) => string
	// a filter
	/** A slot with nothing picked. */
	all: LocalizedMessage
	clearFilter: (label: string) => string
	atLeast: (label: string) => string
	atMost: (label: string) => string
	/** The short words before the two days of a range. */
	rangeFrom: LocalizedMessage
	rangeTo: LocalizedMessage
	dateFrom: (label: string) => string
	dateTo: (label: string) => string
	contains: LocalizedMessage
	containsLabel: (label: string) => string
	tick: (caption: string) => string
	untick: (caption: string) => string
	searchIn: (label: string) => string
	noMatch: LocalizedMessage
	total: (count: number) => string
	showMore: LocalizedMessage
	// the views
	views: LocalizedMessage
	viewNamed: (name: string) => string
	viewList: LocalizedMessage
	myView: LocalizedMessage
	sharedView: LocalizedMessage
	noView: LocalizedMessage
	viewName: LocalizedMessage
	saveView: LocalizedMessage
	saveAsView: LocalizedMessage
	removeView: (name: string) => string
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
	add: 'Add',
	edit: 'Edit',
	delete: 'Delete',
	more: 'More',
	create: 'Create',
	copy: 'Copy',
	copyValue: (text) => `Copy ${text}`,
	copyFailed: 'Could not copy',
	sortHint: 'Sort (shift + click: second sort)',
	emptyFiltered: 'Nothing with these filters.',
	emptyView: 'Nothing in this view.',
	emptyNone: 'Nothing yet.',
	filters: 'Filters',
	search: 'Search',
	allFilters: 'All filters',
	onScreen: 'On screen',
	otherFields: 'Other fields',
	pin: 'Keep on screen',
	unpin: 'Remove from screen',
	defaultLayout: 'Default layout',
	rowCount: (count) => `${count} rows`,
	all: 'All',
	clearFilter: (label) => `Clear ${label}`,
	atLeast: (label) => `${label} at least`,
	atMost: (label) => `${label} at most`,
	rangeFrom: 'from',
	rangeTo: 'to',
	dateFrom: (label) => `${label} from`,
	dateTo: (label) => `${label} until`,
	contains: 'Contains',
	containsLabel: (label) => `${label} contains`,
	tick: (caption) => `Add ${caption}`,
	untick: (caption) => `Remove ${caption}`,
	searchIn: (label) => `Search in ${label}`,
	noMatch: 'Nothing by that name.',
	total: (count) => `${count} in all`,
	showMore: 'Show more',
	views: 'Views and favourites',
	viewNamed: (name) => `View: ${name}`,
	viewList: 'Views',
	myView: 'My favourite',
	sharedView: 'Suggested view',
	noView: 'No view yet.',
	viewName: 'Favourite name',
	saveView: 'Save',
	saveAsView: 'Save as favourite',
	removeView: (name) => `Remove "${name}" from favourites`,
}
