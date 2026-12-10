import { describe, expect, it } from 'vitest'

import { namesOnTwoLines, twoLineWidth } from './headName.js'

// one px per letter: the widths read as lengths
const letters = (text: string) => text.length

describe('twoLineWidth', () => {
	it('should need the wider half, at the break that keeps the halves closest', () => {
		// "Date of end" (11) over "of session" (10)
		expect(twoLineWidth('Date of end of session', letters)).toBe(11)
	})

	it('should never go under the longest word', () => {
		expect(twoLineWidth('Annotations important', letters)).toBe(11)
		expect(twoLineWidth('N° of my reference', letters)).toBe(9)
	})

	it('should need a single word whole', () => {
		expect(twoLineWidth('Site', letters)).toBe(4)
		expect(twoLineWidth('', letters)).toBe(0)
	})

	it('should not count the spaces around the break', () => {
		expect(twoLineWidth('  Type   of  session ', letters)).toBe(7)
	})
})

describe('namesOnTwoLines', () => {
	it('should keep the names on their line when every name and value shows whole anyway', () => {
		expect(namesOnTwoLines(1200, 900, 600)).toBe(false)
		expect(namesOnTwoLines(1200, 1200, 600)).toBe(false)
	})

	it('should fold the names when a column lacks room in a grid that holds its columns', () => {
		expect(namesOnTwoLines(1200, 1900, 1100)).toBe(true)
		expect(namesOnTwoLines(1200, 1900, 1200)).toBe(true)
	})

	it('should keep the names on their line when the table scrolls sideways', () => {
		expect(namesOnTwoLines(1200, 1900, 1300)).toBe(false)
	})

	it('should wait for the grid to know its width', () => {
		expect(namesOnTwoLines(0, 1900, 1100)).toBe(false)
	})
})
