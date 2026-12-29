import type { EntityMetadata, FieldMetadata } from 'remult'

import { getInputType } from './cellConfig.js'
import type { Cell, CellInput, CellUI, MetaKind } from './cellTypes.js'
import { getFieldMetaType, isComputedField, relationKeysOf } from './metaKind.js'

const HIDE_BY_DEFAULT = new Set(['id', 'createdAt', 'updatedAt', 'deletedAt'])

/** Default column set when `cells` is omitted: editable fields minus id/timestamps, a toOne in place of its key. */
function defaultCells<E>(meta: EntityMetadata<E>): (keyof E & string)[] {
	const fields = meta.fields.toArray()
	const keys = new Set(fields.flatMap(relationKeysOf))
	return fields
		.filter((f) => !HIDE_BY_DEFAULT.has(f.key) && !keys.has(f.key) && !isComputedField(f))
		.map((f) => f.key as keyof E & string)
}

function alignFor(
	field: FieldMetadata | undefined,
	ui: CellUI,
	own?: 'left' | 'center' | 'right',
): 'left' | 'center' | 'right' {
	if (own) return own
	if (ui.align) return ui.align
	if (field?.inputType === 'number' || field?.valueType === Number) return 'right'
	// a day lines up with the one above it
	if (field?.valueType === Date) return 'right'
	return 'left'
}

// newest / biggest first is the useful first view for dates + numbers
function firstSortFor(field: FieldMetadata | undefined): 'asc' | 'desc' {
	const t = field?.valueType
	return t === Date || t === Number ? 'desc' : 'asc'
}

/** Resolve the render kind: explicit > href(field_link) > metaKind(relation/enum) > field. */
function resolveKind(field: FieldMetadata | undefined, explicit?: MetaKind): MetaKind {
	if (explicit) return explicit
	if (!field) return 'spacer'
	if (field.options.href) return 'field_link'
	const mk = getFieldMetaType(field)
	if (mk.kind === 'relation') return 'relation'
	if (mk.kind === 'enum') return mk.subKind === 'multi' ? 'enum_multi' : 'enum'
	return 'field'
}

/**
 * Build headless cell descriptors from entity metadata.
 * `cells` is a terse list of field keys and/or config objects; omit it to auto-build
 * from visible fields. Per-cell config overrides the field's `ui` option (escape the SSoT).
 */
export function buildCells<E>(
	meta: EntityMetadata<E>,
	cells?: CellInput<E>[],
	opts?: { defaultSortable?: boolean },
): Cell<E>[] {
	const input: CellInput<E>[] = cells ?? defaultCells(meta)
	return input.map((item) => {
		const isObj = typeof item === 'object'
		const colRaw = isObj ? item.col : item
		const spacer = colRaw === '_spacer'
		const field = !spacer
			? (meta.fields.find(colRaw as string) as FieldMetadata<unknown, E>)
			: undefined
		const fieldUI = field?.options.ui ?? {}
		const ui: CellUI = { ...fieldUI, ...(isObj ? item.ui : undefined) }
		const kind = spacer ? 'spacer' : resolveKind(field, isObj ? item.kind : undefined)
		// per-cell `sortable` wins; then the field's; else the configured default (FF_Config / hub via opts), else on.
		const sortable =
			isObj && item.sortable !== undefined
				? item.sortable
				: (field?.options.sortable ?? opts?.defaultSortable ?? true)
		return {
			col: spacer ? undefined : (colRaw as keyof E & string),
			field,
			kind,
			// an empty caption is a choice: the column has no name
			caption: (isObj ? item.caption : undefined) ?? field?.caption ?? '',
			ui,
			inputType: field ? getInputType(field, ui) : 'text',
			computed: field ? isComputedField(field) : false,
			align: alignFor(field, ui, isObj ? item.align : undefined),
			sortable,
			firstSort: (isObj && item.firstSort) || firstSortFor(field),
			class: isObj ? item.class : undefined,
			cellSnippet: isObj ? item.cellSnippet : undefined,
			component: isObj ? item.component : undefined,
			props: isObj ? item.props : undefined,
			rowToProps: isObj ? item.rowToProps : undefined,
			visible: isObj ? item.visible : undefined,
			width: isObj ? item.width : undefined,
			min: isObj ? item.min : undefined,
			grow: isObj ? item.grow : undefined,
			wrap: isObj ? item.wrap : undefined,
			hideBelow: isObj ? item.hideBelow : undefined,
			sub: isObj ? item.sub : undefined,
			copy: isObj ? item.copy : undefined,
			cellClass: isObj ? item.cellClass : undefined,
			cellTitle: isObj ? item.cellTitle : undefined,
		}
	})
}

/**
 * Formatted display string for a cell + row. Uses remult `field.displayValue` (which already
 * formats enums/dates/value-lists). Relations/multi-enum that need richer rendering should use
 * a `cellSnippet` escape hatch (Stage 0 does not auto-resolve the related row's caption).
 */
export function displayCell<E>(cell: Cell<E>, row: E): string {
	if (!cell.field) return ''
	const v = cell.field.displayValue(row as Partial<E>)
	return v ?? ''
}
