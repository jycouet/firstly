import { describe, expect, it } from 'vitest'

import { toHtml, type MailStyle } from './formatMailHelper'

const REGEX_FLEX_GRID = /display\s*:\s*(inline-)?(flex|grid)/i
const REGEX_CSS_VAR = /var\(--|--[a-z][\w-]*\s*:/i
const REGEX_RULE = /border-top:1px solid/g
const REGEX_PREHEADER = /<div style="display:none;[^"]*">([^<&]*)/

const base: MailStyle = {
	service: 'Cool App',
	primaryColor: '#0d0f70',
	secondaryColor: '#653eae',
	subject: 'Your <b>invoice</b> & receipt',
	title: 'Your invoice is ready',
	sections: [
		{
			html: '<p>Hi Alex, your invoice is available.</p>',
			cta: { html: 'View invoice', link: 'https://example.com/invoice' },
		},
		{ html: '<p>Questions? Just reply.</p>' },
	],
	footer: 'The team wishes you a great day',
}

describe('toHtml', () => {
	const html = toHtml(base)

	it('renders every input', () => {
		expect(html).toContain('Cool App')
		expect(html).toContain('>Your invoice is ready</h1>')
		expect(html).toContain('<p>Hi Alex, your invoice is available.</p>')
		expect(html).toContain('<p>Questions? Just reply.</p>')
		expect(html).toContain('The team wishes you a great day')
		expect(html).toContain('href="https://example.com/invoice" target="_blank"')
		expect(html).toContain('>View invoice</a>')
		expect(html).toContain('bgcolor="#0d0f70"')
		expect(html).toContain('bgcolor="#653eae"')
	})

	it('uses the subject as an escaped document title', () => {
		expect(html).toContain('<title>Your invoice &amp; receipt</title>')
	})

	it('adds a preheader from the first section', () => {
		expect(REGEX_PREHEADER.exec(html)?.[1]).toBe('Hi Alex, your invoice is available.')
	})

	it('separates sections with a rule after the first', () => {
		expect(html.match(REGEX_RULE)).toHaveLength(1)
	})

	it('only adds a button when a section has a cta', () => {
		const noCta = toHtml({ ...base, sections: [{ html: '<p>Plain</p>' }] })
		expect(noCta).not.toContain('<a href=')
		expect(noCta).not.toContain('bgcolor="#653eae"')
	})

	it('is Outlook-safe: tables, ghost table, mso font, no flex/grid/css vars', () => {
		expect(html.startsWith('<!DOCTYPE html>')).toBe(true)
		expect(html).toContain('<!--[if mso]><table role="presentation" width="600"')
		expect(html).toContain('<!--[if mso]><style>body,table,td')
		expect(html).toContain('max-width:600px')
		expect(html).not.toMatch(REGEX_FLEX_GRID)
		expect(html).not.toMatch(REGEX_CSS_VAR)
	})

	it('supports dark mode', () => {
		expect(html).toContain('<meta name="color-scheme" content="light dark">')
		expect(html).toContain('@media (prefers-color-scheme:dark)')
	})

	it('picks readable text on light brand colors', () => {
		const light = toHtml({ ...base, primaryColor: '#ffd54f', secondaryColor: '#a5f3fc' })
		expect(light).toContain('font-weight:700;color:#111318;">Your invoice is ready</h1>')
		expect(light).toContain('color:#111318;text-decoration:none;')
		expect(html).toContain('color:#ffffff;">Your invoice is ready</h1>')
	})
})
