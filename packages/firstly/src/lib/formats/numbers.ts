export function displayCurrencyWOSuffix(_entity: any, value: number | undefined): string {
	if (value === undefined) return '-'
	return new Intl.NumberFormat('fr', { currency: 'EUR', style: 'currency' })
		.format(value ?? 0)
		.replace('€', '')
		.trim()
}

export function displayCurrency(_entity: any, value: number | undefined): string {
	if (value === undefined) return '- €'
	return new Intl.NumberFormat('fr', { currency: 'EUR', style: 'currency' }).format(value ?? 0)
}

export function displayCurrencyK(_entity: any, value: number | undefined): string {
	if (value === undefined) return '- €'

	if (Math.abs(value) < 1000) {
		return displayCurrency(_entity, value)
	}
	return new Intl.NumberFormat('fr', {
		currency: 'EUR',
		style: 'currency',
		maximumFractionDigits: 0,
	})
		.format(value / 1000)
		.replace('€', 'k€')
}

export type PercentOptions = {
	/** Default `'fr'`. */
	locale?: Intl.LocalesArgument
	/** Fraction digits, default 2. */
	digits?: number
}

/** `12.5` reads `12,50 %` in `fr`, `12.50%` in `en`: the value is already in percent (0-100). */
export function displayPercent(
	value: number | null | undefined,
	{ locale = 'fr', digits = 2 }: PercentOptions = {},
): string {
	if (value == null) return '- %'
	// `unit: 'percent'` takes 12.5 as is: `style: 'percent'` would need 12.5 / 100 and its float drift.
	return new Intl.NumberFormat(locale, {
		style: 'unit',
		unit: 'percent',
		minimumFractionDigits: digits,
		maximumFractionDigits: digits,
	}).format(value)
}
