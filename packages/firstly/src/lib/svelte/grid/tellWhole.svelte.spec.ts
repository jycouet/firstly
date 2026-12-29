import { afterEach, describe, expect, it } from 'vitest'

import { tellWhole } from './tellWhole.js'

const LONG = 'a value much longer than the column that holds it'

// a real cell: only a laid out box knows what it cuts
const cellOf = (html: string) => {
	const table = document.createElement('table')
	table.style.cssText = 'table-layout: fixed; width: 80px; border-collapse: collapse'
	table.innerHTML = `<tbody><tr><td style="padding: 0; overflow: hidden; white-space: nowrap">${html}</td></tr></tbody>`
	document.body.append(table)
	return table.querySelector('td')!
}

afterEach(() => document.body.replaceChildren())

describe('tellWhole', () => {
	it('should say on the cell a link that fits its own box and that the cell cuts', () => {
		const td = cellOf(`<a href="/" style="display: inline-block">${LONG}</a>`)
		const a = td.querySelector('a')!
		tellWhole(a)
		expect(td.title).toBe(LONG)
		// an empty title on the link would silence the cell's
		expect(a.hasAttribute('title')).toBe(false)
	})

	it('should say it on the box that cuts, the nearest one', () => {
		const td = cellOf(`<span class="cl" style="display: block; overflow: hidden">${LONG}</span>`)
		const cl = td.querySelector<HTMLElement>('.cl')!
		tellWhole(cl)
		expect(cl.title).toBe(LONG)
		expect(td.hasAttribute('title')).toBe(false)
	})

	it('should say nothing of a value that fits', () => {
		const td = cellOf('<a href="/">short</a>')
		tellWhole(td.querySelector('a')!)
		expect(td.hasAttribute('title')).toBe(false)
		expect(td.querySelector('a')!.hasAttribute('title')).toBe(false)
	})

	it('should keep a title of its own', () => {
		const td = cellOf(`<a href="/" title="Open" style="display: inline-block">${LONG}</a>`)
		tellWhole(td.querySelector('a')!)
		expect(td.querySelector('a')!.title).toBe('Open')
		expect(td.hasAttribute('title')).toBe(false)
	})

	it('should follow the value: a title it gave goes once the value fits', () => {
		const td = cellOf(`<a href="/" style="display: inline-block">${LONG}</a>`)
		const a = td.querySelector('a')!
		tellWhole(a)
		a.textContent = 'short'
		tellWhole(a)
		expect(td.hasAttribute('title')).toBe(false)
	})
})
