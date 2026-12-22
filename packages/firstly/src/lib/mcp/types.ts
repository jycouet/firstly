import type { GenericSchema } from 'valibot'

import type { Allowed } from 'remult'

// What an entity declares for a model reading it through the entity query engine. The default
// `optionsOf` reads remult's `ai` entity option (typed by `firstly/mcp`); an app can read another one.
export interface AiEntityOptions<entityType = unknown> {
	/** The readable data fields; every one when omitted. */
	fields?: (keyof entityType & string)[]
	/** Returned on every row; all that is readable when `fieldsAllowed` refuses the caller. */
	defaultFields: (keyof entityType & string)[]
	/** Named groups of fields, relations and relation.field paths a select can name at once. */
	sections?: Record<string, AiSection>
	/** Who reads beyond `defaultFields`. */
	fieldsAllowed?: Allowed
	/** Where the entity is documented, for the model to point at. */
	docs?: string
	/** The relations the model may include; every readable one when omitted. */
	relations?: (keyof entityType & string)[]
	/** Heavy fields (blobs, long text) a related row carries only when a select names them. */
	selectOnly?: (keyof entityType & string)[]
	/** Returned beside `defaultFields` when no select names any field. */
	bareFields?: (keyof entityType & string)[]
	/** Loaded on every read though no select names them: what a field's displayValue reads off a row. */
	loads?: (keyof entityType & string)[]
	/** What a read of it takes as `args`, handed over on `remult.context.queryArgs`; none refuses them. */
	args?: GenericSchema
}

export interface AiSection {
	title: string
	docs: string
	fields: string[]
}
