export { errorMessage, isError } from '../core/helper.js'
export { ff, onRowChanged, isRowWatched } from './ff.svelte.js'
export type {
	FF_Many,
	FF_One,
	FF_Draft,
	FF_Errors,
	FF_Write,
	FF_Builder,
	FF_RepoOptions,
	FF_OneOptions,
	FF_RepoLoading,
	FF_Issue,
	ManyStrategy,
	AggregateOptions,
	QueryOptionsHelper,
} from './ff.svelte.js'
export { infiniteScroll } from './infiniteScroll.js'
export { persisted } from './persisted.svelte.js'
export type { InfiniteScrollOptions } from './infiniteScroll.js'
export { reloadOnStaleChunk, stackHandleClientError, withStaleDeployReload } from './handleError.js'
export type { HandleClientErrorMiddleware } from './handleError.js'
export { dialog, dialogTitleActions, resolveMessage } from './dialog.svelte.js'
// A custom shell/confirm/prompt renders inside the manager's ui-sdk root, so it needs these parts.
export {
	DialogBackdrop as FF_DialogBackdrop,
	DialogClose as FF_DialogClose,
	DialogContent as FF_DialogContent,
	DialogDescription as FF_DialogDescription,
	DialogTitle as FF_DialogTitle,
} from '@ui-sdk/svelte/dialog'
export {
	AlertDialogBackdrop as FF_AlertDialogBackdrop,
	AlertDialogClose as FF_AlertDialogClose,
	AlertDialogContent as FF_AlertDialogContent,
	AlertDialogDescription as FF_AlertDialogDescription,
	AlertDialogTitle as FF_AlertDialogTitle,
} from '@ui-sdk/svelte/alert-dialog'
export type {
	DialogResult,
	DialogClose,
	DialogOptions,
	DialogItem,
	DialogRender,
	ConfirmItem,
	PromptItem,
	DialogShellArgs,
	DialogConfirmArgs,
	DialogPromptArgs,
	DialogActionsArgs,
} from './dialog.svelte.js'
export type { LocalizedMessage } from '../core/FF_Validators.js'
export { default as FF_DialogManager } from './FF_DialogManager.svelte'
export { default as FF_DialogActions } from './FF_DialogActions.svelte'
export { default as FF_Config } from './FF_Config.svelte'
export { ffConfig, setFFConfig } from './ffConfig.svelte.js'
export type { FF_ConfigValue } from './ffConfig.svelte.js'
export { toast } from './toast.js'
export type { ToastKind, ToastOptions } from './toast.js'
export { default as FF_ToastManager } from './FF_ToastManager.svelte'
export { SP } from './class/SP.svelte'
export type { ParamDefinition } from './class/SP.svelte'
export { initRemultSvelteReactivity } from './initRemultSvelteReactivity'
export { loadRepo, repoFetch, type Repo } from './remultApiLoad.js'

export {
	FF_Cell,
	FF_CellValue,
	FF_Grid,
	FF_FilterSlot,
	FF_OptionList,
	FF_FilterChoice,
	enumFilter,
	matches,
	slotNeed,
	filterFieldsOf,
	valuesFromParams,
	paramOf,
	enumValuesOf,
	onceEach,
	entityItem,
	relationOptions,
	relationTotal,
	GroupFields,
	DefaultInput,
	buildCells,
	displayCell,
	resolveCellComponent,
	getFieldMetaType,
	isComputedField,
	getInputType,
	getStyle,
	getCellElementConfig,
	defaultConfig,
} from './grid/index.js'
export type {
	Cell,
	CellInput,
	CellComponent,
	CellUI,
	MetaKind,
	CellConfig,
	CellElementConfig,
	CellProps,
	CellContentProps,
	CellElementProps,
	CellMode,
	HubConfig,
	ActionConfig,
	GridOpenForm,
	GridMessages,
	FF_GridProps,
	FilterInput,
	GridViewInput,
	DeclaredFilter,
	FilterValue,
	FilterValues,
	FilterField,
	FilterKind,
	GridView,
	GridPrefs,
	LinkParams,
	Picked,
	FilterOption,
	GridUse,
	GridPrefsStore,
} from './grid/index.js'
export { default as Icon } from './ui/Icon.svelte'
export type { IconData, IconNode, IconOptions, IconSsr } from './ui/icon.js'
export { default as FF_Select } from './ui/FF_Select.svelte'
export { default as FF_DateInput } from './ui/FF_DateInput.svelte'
export { default as FF_Menu, type FF_MenuItem } from './ui/FF_Menu.svelte'
export {
	LibIcon_Empty,
	LibIcon_Forbidden,
	LibIcon_ChevronDown,
	LibIcon_ChevronUp,
	LibIcon_ChevronLeft,
	LibIcon_ChevronRight,
	LibIcon_Search,
	LibIcon_Check,
	LibIcon_MultiCheck,
	LibIcon_Add,
	LibIcon_MultiAdd,
	LibIcon_Edit,
	LibIcon_Eye,
	LibIcon_EyeOff,
	LibIcon_Delete,
	LibIcon_Cross,
	LibIcon_Save,
	LibIcon_Man,
	LibIcon_Woman,
	LibIcon_Send,
	LibIcon_Load,
	LibIcon_Settings,
	LibIcon_Calendar,
	LibIcon_Sort,
	LibIcon_SortAsc,
	LibIcon_SortDesc,
} from './ui/LibIcon.js'
