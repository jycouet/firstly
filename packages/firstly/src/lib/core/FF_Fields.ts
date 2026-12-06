import { Fields, ValueConverters, type FieldOptions, type ValueConverter } from 'remult'

import { displayCurrency, displayPercent } from '../formats/numbers.js'

type Locale = Intl.LocalesArgument | (() => Intl.LocalesArgument)

const twoDecimals = (vc?: Partial<ValueConverter<number>>): ValueConverter<number> => ({
	...ValueConverters.Number,
	// Truncates, so the input never shows more than the step allows.
	toInput: (val) => {
		if (val == null) return ''
		const [left, right] = String(val).split('.')
		return right === undefined ? left : `${left}.${right.slice(0, 2)}`
	},
	...vc,
})

export class FF_Fields {
	/** Euros, 2 decimals. */
	static currency<entityType = unknown>(o?: FieldOptions<entityType, number>) {
		return Fields.number<entityType>({
			step: '0.01',
			suffix: undefined,
			suffixEdit: '€',
			displayValue: (row, v) => (v == null ? '' : displayCurrency(row, v)),
			...o,
			valueConverter: twoDecimals(o?.valueConverter),
		})
	}

	/**
	 * Percent already in 0-100 (`12.5` = 12.5 %), 2 decimals. `locale` (default `'fr'`) may be a
	 * function, read at display time for per-request locales.
	 */
	static percent<entityType = unknown>(
		o?: FieldOptions<entityType, number> & { locale?: Locale; digits?: number },
	) {
		const { locale, digits, ...rest } = o ?? {}
		return Fields.number<entityType>({
			step: '0.01',
			suffixEdit: '%',
			displayValue: (_, v) =>
				v == null
					? ''
					: displayPercent(v, {
							locale: typeof locale === 'function' ? locale() : locale,
							digits,
						}),
			...rest,
			valueConverter: twoDecimals(rest.valueConverter),
		})
	}
}
