import { describe, expect, it } from 'vitest'

import { shareColumns } from './columnShare.js'

const unknown = (low: number) => ({ low, ask: Infinity })

describe('shareColumns', () => {
	it('should share equally while no value is known', () => {
		expect(shareColumns([unknown(96), unknown(96), unknown(96)], 600)).toEqual([200, 200, 200])
	})

	it('should keep a floor wider than the equal share, the others share the rest', () => {
		expect(shareColumns([unknown(96), unknown(250), unknown(96)], 600)).toEqual([175, 250, 175])
	})

	it('should show the short values whole and cut the long one', () => {
		const cols = [
			{ low: 96, ask: 60 },
			{ low: 96, ask: 150 },
			{ low: 96, ask: 500 },
		]
		expect(shareColumns(cols, 500)).toEqual([96, 150, 254])
	})

	it('should cut the longest first, down to one level', () => {
		const cols = [
			{ low: 96, ask: 120 },
			{ low: 96, ask: 400 },
			{ low: 96, ask: 300 },
		]
		expect(shareColumns(cols, 520)).toEqual([120, 200, 200])
	})

	it('should spread what is left over once every value fits', () => {
		const cols = [
			{ low: 96, ask: 100 },
			{ low: 96, ask: 150 },
		]
		expect(shareColumns(cols, 450)).toEqual([200, 250])
	})

	it('should hold the floors when they take more than the room', () => {
		const cols = [
			{ low: 200, ask: 300 },
			{ low: 200, ask: 300 },
		]
		expect(shareColumns(cols, 300)).toEqual([200, 200])
	})

	it('should give an unknown column what the known ones leave', () => {
		expect(shareColumns([{ low: 96, ask: 140 }, unknown(96)], 500)).toEqual([140, 360])
	})

	it('should serve a value up to `first` whole before the long ones', () => {
		const cols = [
			{ low: 130, ask: 196 },
			{ low: 130, ask: 213 },
			{ low: 130, ask: 313 },
			{ low: 130, ask: 401 },
		]
		expect(shareColumns(cols, 768)).toEqual([192, 192, 192, 192])
		expect(shareColumns(cols, 768, 220)).toEqual([196, 213, 179, 179])
	})

	it('should serve the shortest first when not every such value fits', () => {
		const cols = [
			{ low: 96, ask: 200 },
			{ low: 96, ask: 150 },
			{ low: 96, ask: 600 },
		]
		expect(shareColumns(cols, 400, 220)).toEqual([125, 150, 125])
	})

	it('should give a column that grows as many shares as it says', () => {
		expect(
			shareColumns(
				[
					{ ...unknown(96), grow: 2 },
					{ low: 96, ask: 400 },
				],
				600,
			),
		).toEqual([400, 200])
	})

	it('should stop a column that grows at what it asks for', () => {
		const cols = [
			{ low: 96, ask: 250, grow: 2 },
			{ low: 96, ask: 400 },
		]
		expect(shareColumns(cols, 600)).toEqual([250, 350])
	})

	it('should take no column at all', () => {
		expect(shareColumns([], 500)).toEqual([])
	})
})
