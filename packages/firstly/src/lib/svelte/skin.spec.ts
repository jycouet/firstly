import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'

const TOKENS = [
	'bg',
	'panel',
	'panel-2',
	'well',
	'band',
	'line',
	'line-2',
	'tx',
	'tx-2',
	'tx-3',
	'ph',
	'pri',
	'pri-edge',
	'pri-lip',
	'pri-fg',
	'pri-tx',
	'key',
	'key-edge',
	'key-lip',
	'link',
	'warn',
	'err',
	'r',
	'r-lg',
	'sunk',
	'float',
	'ease',
]
const CLASSES = [
	'ic',
	'spin',
	'key',
	'ctl',
	'chk',
	'pop',
	'pop-one',
	'opt-main',
	'link',
	'tile',
	'tag',
	'st',
	'panel',
	'div',
]
// Read, never declared: the popover library sets them on its own elements.
const EXTERNAL = ['--transform-origin', '--anchor-width']

const REGEX_DECLARED = /(--[a-z][a-z0-9-]*)\s*:/g
const REGEX_READ = /var\((--[a-z][a-z0-9-]*)/g
// Built from pieces so this file does not carry the names it guards against.
const REGEX_STYLE_NAME = new RegExp(`${'re'}lief|\\b${'r'}l-`, 'i')

const css = readFileSync(new URL('./skin.css', import.meta.url), 'utf8')
const declared = new Set(Array.from(css.matchAll(REGEX_DECLARED), (m) => m[1]))
const read = new Set(Array.from(css.matchAll(REGEX_READ), (m) => m[1]))

describe('skin.css', () => {
	it('declares every token on :root with the default value', () => {
		for (const t of TOKENS) expect(declared.has(`--ff-${t}`), `--ff-${t}`).toBe(true)
		expect(css).toContain('--ff-panel: #252c30')
		expect(css).toContain('--ff-well: #181d20')
		expect(css).toContain('--ff-key: #323c41')
		expect(css).toContain('--ff-r: 7px')
	})

	it('has every class', () => {
		for (const c of CLASSES) {
			expect(new RegExp(`\\.ff-${c}(?![a-z0-9-])`).test(css), `.ff-${c}`).toBe(true)
		}
	})

	it('names every declared custom property --ff-*', () => {
		for (const d of declared) expect(d.startsWith('--ff-'), d).toBe(true)
	})

	it('reads no variable it does not declare', () => {
		for (const r of read) {
			if (EXTERNAL.includes(r)) continue
			expect(declared.has(r), r).toBe(true)
		}
	})

	it('carries no style name', () => {
		expect(css).not.toMatch(REGEX_STYLE_NAME)
	})
})
