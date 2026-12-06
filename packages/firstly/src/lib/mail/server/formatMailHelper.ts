import type { MailSection } from '../types'

export type MailStyle = {
	service: string
	primaryColor: string
	secondaryColor: string

	subject: string
	title: string
	sections: MailSection[]
	footer: string
}

const REGEX_HEX = /^#?([0-9a-f]{3}|[0-9a-f]{6})$/i
const REGEX_TAGS = /<[^>]*>/g
const REGEX_WS = /\s+/g
const REGEX_AMP = /&(?![a-z]+;|#\d+;)/gi
const REGEX_LT = /</g
const REGEX_GT = />/g

const FONT = `-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif`

const C = {
	canvas: '#f3f4f6',
	card: '#ffffff',
	text: '#1f2329',
	muted: '#5b6270',
	rule: '#e5e7eb',
	dCanvas: '#111317',
	dCard: '#1b1e24',
	dText: '#e7e9ec',
	dMuted: '#a8aeb8',
	dRule: '#2d323b',
	dLink: '#8ab4ff',
}

const luminance = (color: string) => {
	const m = REGEX_HEX.exec(color.trim())
	if (!m) return undefined
	let h = m[1]
	if (h.length === 3) h = Array.from(h, (c) => c + c).join('')
	const [r, g, b] = [0, 2, 4].map((i) => {
		const c = parseInt(h.slice(i, i + 2), 16) / 255
		return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4
	})
	return 0.2126 * r + 0.7152 * g + 0.0722 * b
}

/** White or near-black, whichever contrasts more with `bg`. Non-hex colors keep white. */
const inkOn = (bg: string) => {
	const l = luminance(bg)
	if (l === undefined) return '#ffffff'
	return 1.05 / (l + 0.05) >= (l + 0.05) / 0.05 ? '#ffffff' : '#111318'
}

const plain = (html: string) =>
	html
		.replace(REGEX_TAGS, ' ')
		.replace(REGEX_WS, ' ')
		.trim()
		.replace(REGEX_AMP, '&amp;')
		.replace(REGEX_LT, '&lt;')
		.replace(REGEX_GT, '&gt;')

const head = (subject: string, ctaInk: string) => `<!DOCTYPE html>
<html lang="en" xmlns="http://www.w3.org/1999/xhtml" xmlns:v="urn:schemas-microsoft-com:vml" xmlns:o="urn:schemas-microsoft-com:office:office">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta http-equiv="X-UA-Compatible" content="IE=edge">
<meta name="x-apple-disable-message-reformatting">
<meta name="format-detection" content="telephone=no,address=no,email=no,date=no,url=no">
<meta name="color-scheme" content="light dark">
<meta name="supported-color-schemes" content="light dark">
<title>${plain(subject)}</title>
<!--[if mso]><noscript><xml><o:OfficeDocumentSettings><o:PixelsPerInch>96</o:PixelsPerInch></o:OfficeDocumentSettings></xml></noscript><![endif]-->
<!--[if mso]><style>body,table,td,th,p,a,h1,h2,h3,span,div,li{font-family:Helvetica,Arial,sans-serif !important;}</style><![endif]-->
<style>
:root{color-scheme:light dark;supported-color-schemes:light dark;}
body{margin:0;padding:0;width:100%;-webkit-text-size-adjust:100%;-ms-text-size-adjust:100%;}
table{border-collapse:collapse;mso-table-lspace:0pt;mso-table-rspace:0pt;}
img{border:0;line-height:100%;outline:none;text-decoration:none;-ms-interpolation-mode:bicubic;}
@media (max-width:620px){
  .ff-outer{padding:12px 8px !important;}
  .ff-px{padding-left:22px !important;padding-right:22px !important;}
  .ff-h1{font-size:24px !important;line-height:30px !important;}
}
@media (prefers-color-scheme:dark){
  .ff-canvas{background-color:${C.dCanvas} !important;}
  .ff-card{background-color:${C.dCard} !important;}
  .ff-text{color:${C.dText} !important;}
  .ff-text a{color:${C.dLink} !important;}
  .ff-text .ff-cta{color:${ctaInk} !important;}
  .ff-muted{color:${C.dMuted} !important;}
  .ff-rule{border-color:${C.dRule} !important;}
}
[data-ogsb] .ff-canvas{background-color:${C.dCanvas} !important;}
[data-ogsb] .ff-card{background-color:${C.dCard} !important;}
[data-ogsc] .ff-text{color:${C.dText} !important;}
[data-ogsc] .ff-muted{color:${C.dMuted} !important;}
</style>
</head>`

// Inbox preview text, padded so clients don't append the rest of the body
const preheader = (sections: MailSection[]) => {
	const txt = plain(sections[0]?.html ?? '').slice(0, 140)
	if (!txt) return ''
	return `<div style="display:none;font-size:1px;line-height:1px;max-height:0;max-width:0;opacity:0;overflow:hidden;mso-hide:all;">${txt}${'&#8199;&#847; '.repeat(40)}</div>`
}

// Padded-cell button: the td carries the color so Outlook paints it, the link fills it elsewhere
const ctaToHtml = (
	bg: string,
	html: string,
	href: string,
) => `<table role="presentation" border="0" cellpadding="0" cellspacing="0" style="margin:24px 0 0 0;">
<tr><td align="center" bgcolor="${bg}" style="background-color:${bg};border-radius:6px;mso-padding-alt:12px 26px;">
<a href="${href}" target="_blank" class="ff-cta" style="display:inline-block;padding:12px 26px;font-family:${FONT};font-size:16px;line-height:20px;font-weight:600;color:${inkOn(bg)};text-decoration:none;border-radius:6px;mso-padding-alt:0;">${html}</a>
</td></tr></table>`

const sectionToHtml = (i: number, last: boolean, secondaryColor: string, section: MailSection) =>
	`<tr><td bgcolor="${C.card}" class="ff-card ff-px" style="background-color:${C.card};padding:0 40px;">
<table role="presentation" width="100%" border="0" cellpadding="0" cellspacing="0"><tr>
<td class="ff-text ff-rule" style="padding:${i === 0 ? '0' : '24px'} 0 ${last ? '8px' : '24px'} 0;${i > 0 ? `border-top:1px solid ${C.rule};` : ''}font-family:${FONT};font-size:16px;line-height:24px;color:${C.text};">
${section.html}
${section.cta ? ctaToHtml(secondaryColor, section.cta.html, section.cta.link) : ''}
</td></tr></table>
</td></tr>`

const spacer = (h: number, bg: string, extra = '') =>
	`<tr><td bgcolor="${bg}" class="ff-card" style="background-color:${bg};height:${h}px;line-height:${h}px;font-size:${h}px;mso-line-height-rule:exactly;${extra}">&nbsp;</td></tr>`

// Tables + inline styles + bgcolor for Outlook desktop (Word engine); the ghost table pins it to 600px there
export const toHtml = (args: MailStyle) => {
	const { service, primaryColor, secondaryColor, subject, title, footer, sections } = args
	const ink = inkOn(primaryColor)

	return `${head(subject, inkOn(secondaryColor))}
<body class="ff-canvas" style="margin:0;padding:0;background-color:${C.canvas};">
${preheader(sections)}
<table role="presentation" width="100%" border="0" cellpadding="0" cellspacing="0" bgcolor="${C.canvas}" class="ff-canvas" style="background-color:${C.canvas};">
<tr><td align="center" class="ff-outer" style="padding:32px 12px;">
<!--[if mso]><table role="presentation" width="600" align="center" border="0" cellpadding="0" cellspacing="0"><tr><td><![endif]-->
<table role="presentation" width="100%" align="center" border="0" cellpadding="0" cellspacing="0" style="max-width:600px;">
<tr><td bgcolor="${primaryColor}" class="ff-px" style="background-color:${primaryColor};padding:28px 40px 0 40px;border-radius:12px 12px 0 0;font-family:${FONT};font-size:15px;line-height:20px;font-weight:700;color:${ink};">
${service}
</td></tr>
<tr><td bgcolor="${primaryColor}" class="ff-px" style="background-color:${primaryColor};padding:28px 40px 32px 40px;">
<h1 class="ff-h1" style="margin:0;font-family:${FONT};font-size:30px;line-height:36px;font-weight:700;color:${ink};">${title}</h1>
</td></tr>
${spacer(32, C.card)}
${sections.map((s, i) => sectionToHtml(i, i === sections.length - 1, secondaryColor, s)).join('\n')}
${spacer(28, C.card, 'border-radius:0 0 12px 12px;')}
<tr><td align="center" class="ff-muted" style="padding:24px 24px 8px 24px;font-family:${FONT};font-size:13px;line-height:20px;color:${C.muted};">
${footer}
</td></tr>
</table>
<!--[if mso]></td></tr></table><![endif]-->
</td></tr></table>
</body>
</html>
`
}
