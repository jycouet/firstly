import { suffixWithS } from '../../formats/strings.js'

type SuffixOptions = {
	suffix?: string
	suffixWithS?: boolean
}

/** The unit after a value, plural when the field asks for it. */
export const suffixOf = (options: unknown, value: unknown) => {
	const o = options as SuffixOptions
	return o.suffix && o.suffixWithS ? suffixWithS(value as number, o.suffix) : o.suffix
}
