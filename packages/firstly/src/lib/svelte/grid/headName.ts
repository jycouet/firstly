const REGEX_SPACES = /\s+/

/**
 * Px a column name needs when it may sit on two lines: its wider half, at the space that keeps the two halves closest.
 * A single word needs itself.
 */
export const twoLineWidth = (name: string, width: (text: string) => number) => {
	const words = name.trim().split(REGEX_SPACES)
	let best = width(words.join(' '))
	for (let i = 1; i < words.length; i++) {
		const wider = Math.max(width(words.slice(0, i).join(' ')), width(words.slice(i).join(' ')))
		if (wider < best) best = wider
	}
	return best
}

/**
 * Whether the long names take a second line: only when that gives room to a column that lacks it.
 * `whole`: px for every name and every value on one line. When the grid holds that, nothing is gained.
 * `floors`: px the columns need at least, their names on two lines. When the grid does not hold even that, the
 * table scrolls sideways anyway: folding names there gains nothing.
 */
export const namesOnTwoLines = (room: number, whole: number, floors: number) =>
	room > 0 && whole > room && floors <= room
