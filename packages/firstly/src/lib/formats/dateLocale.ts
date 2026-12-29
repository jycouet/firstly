// How a reader writes a day and a time, and which clock decides what day it is.
// Pure: the locale, hour cycle and zone are always passed in, the app decides where they come from.

export type HourCycleKey = 'h12' | 'h23'
export type DayPart = 'day' | 'month' | 'year'
export type WeekStart = 'mon' | 'sun'

const REGEX_GMT_OFFSET = /^GMT(?:([+-])(\d{1,2})(?::(\d{2}))?)?$/
const REGEX_DIGITS = /\d+/g
const REGEX_ISO_DAY = /^\s*(\d{4})\D(\d{1,2})\D(\d{1,2})\s*$/
const REGEX_ISO_DAY_FULL = /^\s*(\d{4})\D(\d{2})\D(\d{2})\s*$/
const REGEX_TIME = /^\s*(\d{1,2})(?:[^\dapm]+(\d{1,2}))?\s*(am|pm|a|p)?\.?m?\.?\s*$/i
const REGEX_TIME_COMPACT = /^\s*(\d{1,2})(\d{2})\s*(am|pm|a|p)?\.?m?\.?\s*$/i
const REGEX_DIGIT = /\d/
const REGEX_NON_DIGITS = /\D/g
const REGEX_LETTER = /\p{L}/u
const REGEX_HALF = /[ap]\.?\s*m/i
const REGEX_TRAILING_SEP = /[^\da-z]+$/i

/**
 * Real locales, never a tag composed by hand: a region subtag only carries data where CLDR has
 * that language-region pair, so `en-FR` silently renders American. The English family alone
 * covers every numeric shape in use: `7/6/26`, `06/07/2026`, `2026-07-06`, `2026/07/06`, `06.07.2026`.
 */
export const DATE_LOCALES: Record<string, string[]> = {
	en: ['en-US', 'en-GB', 'en-CA', 'en-ZA', 'en-CH'],
	fr: ['fr-FR', 'fr-CA', 'fr-CH'],
}

const DAY_PARTS = { year: 'numeric', month: '2-digit', day: '2-digit' } as const
const DAY_LEN: Record<DayPart, number> = { day: 2, month: 2, year: 4 }

/** The 27th: a day past the 12th cannot be mistaken for a month in a sample. */
export const SAMPLE_DATE = new Date(Date.UTC(2026, 6, 27, 14, 23))

/** A written date: day, short month, year - ordered by the locale. */
export const WRITTEN_PARTS = { day: '2-digit', month: 'short', year: 'numeric' } as const

/** Regions whose civil week opens on Sunday; everything else opens on Monday. */
const SUNDAY_REGIONS = new Set(
	'AG AS BD BR BS BT BW BZ CA CN CO DM DO ET GT GU HK HN ID IL IN JM JP KE KH KR LA MH MM MO MT MX MZ NI NP PA PE PH PK PR PY SA SG SV TH TT TW UM US VE VI WS YE ZA ZW'.split(
		' ',
	),
)

export function weekStartForRegion(region: string | undefined): WeekStart {
	return region && SUNDAY_REGIONS.has(region) ? 'sun' : 'mon'
}

/** Locale + the reader's hour cycle, the one thing they set apart from it. */
export function dateTag(locale: string, hourCycle: HourCycleKey): string {
	return `${locale}-u-hc-${hourCycle}`
}

/** The calendar day at `timeZone`, never the server's. */
export function todayIn(timeZone: string, at: Date = new Date()): string {
	const parts = new Intl.DateTimeFormat('en-US', { timeZone, ...DAY_PARTS }).formatToParts(at)
	const p = Object.fromEntries(parts.map((x) => [x.type, x.value]))
	return `${p.year}-${p.month}-${p.day}`
}

/** Minutes east of UTC at `timeZone` on that instant, so DST lands on the right side. */
export function offsetMinAt(timeZone: string, at: Date = new Date()): number {
	const name = new Intl.DateTimeFormat('en-US', { timeZone, timeZoneName: 'longOffset' })
		.formatToParts(at)
		.find((p) => p.type === 'timeZoneName')?.value
	const m = name ? REGEX_GMT_OFFSET.exec(name) : null
	if (!m || !m[1]) return 0
	const minutes = Number(m[2]) * 60 + Number(m[3] ?? 0)
	return m[1] === '-' ? -minutes : minutes
}

/**
 * A typed wall clock (`2026-05-06T10:23`) -> the instant it names in `timeZone`, plus its offset.
 * Resolved twice: the first offset is read at the wrong instant when the clock sits across a DST change.
 */
export function instantFromWallClock(
	wallClock: string,
	timeZone: string,
): { startedAt: Date; utcOffsetMin: number } {
	// `datetime-local` omits the seconds; reading it as UTC is what makes it naive.
	const naive = Date.parse(wallClock.length === 16 ? `${wallClock}:00Z` : `${wallClock}Z`)
	if (Number.isNaN(naive)) return { startedAt: new Date(NaN), utcOffsetMin: 0 }
	const first = offsetMinAt(timeZone, new Date(naive))
	const utcOffsetMin = offsetMinAt(timeZone, new Date(naive - first * 60_000))
	return { startedAt: new Date(naive - utcOffsetMin * 60_000), utcOffsetMin }
}

/** The wall clock an instant shows in `timeZone`, for a `datetime-local` input. */
export function wallClockIn(timeZone: string, at: Date = new Date()): string {
	const p = Object.fromEntries(
		new Intl.DateTimeFormat('en-US', {
			timeZone,
			...DAY_PARTS,
			hour: '2-digit',
			minute: '2-digit',
			hourCycle: 'h23',
		})
			.formatToParts(at)
			.map((x) => [x.type, x.value]),
	)
	return `${p.year}-${p.month}-${p.day}T${p.hour}:${p.minute}`
}

// ---- typed fields: a native date/time input writes in the BROWSER's order and hour cycle, and
// no attribute moves it, so the fields are plain text read back in the reader's own order.

// a formatter costs far more than a format, and the field reads one on every keystroke
const dayFormats = new Map<string, Intl.DateTimeFormat>()

function dayParts(tag: string, at: Date = SAMPLE_DATE): Intl.DateTimeFormatPart[] {
	let f = dayFormats.get(tag)
	if (!f) dayFormats.set(tag, (f = new Intl.DateTimeFormat(tag, { ...DAY_PARTS, timeZone: 'UTC' })))
	return f.formatToParts(at)
}

function dayOrder(tag: string): DayPart[] {
	return dayParts(tag)
		.map((p) => p.type)
		.filter((t): t is DayPart => t === 'day' || t === 'month' || t === 'year')
}

function isoDay(y: number, mo: number, d: number): string | null {
	const dt = new Date(Date.UTC(y, mo - 1, d))
	if (dt.getUTCFullYear() !== y || dt.getUTCMonth() !== mo - 1 || dt.getUTCDate() !== d) return null
	return `${y}-${String(mo).padStart(2, '0')}-${String(d).padStart(2, '0')}`
}

/** `2026-07-27` -> `27/07/2026` (or the reader's order); empty stays empty. */
export function formatDayField(iso: string, tag: string): string {
	if (!iso) return ''
	const [y, mo, d] = iso.split('-').map(Number)
	return dayParts(tag, new Date(Date.UTC(y, mo - 1, d)))
		.map((p) => p.value)
		.join('')
}

function daySep(tag: string): string {
	return dayParts(tag).find((p) => p.type === 'literal')?.value ?? '/'
}

/** A digit, or (`end`) where a part ends; `at` is its index in the text. */
type DayToken = { ch: string; at: number; end?: boolean }

// Separator runs -> part ends: once per locale separator in the run (`//` is an emptied part,
// `. ` is one), a stray one counts once; with no digit after it, at most once. Letters are dropped.
function dayTokens(text: string, sep: string): DayToken[] {
	const runs: { digits: boolean; chars: DayToken[] }[] = []
	let at = 0
	for (const ch of text) {
		const c = { ch, at }
		at += ch.length
		if (REGEX_LETTER.test(ch)) continue
		const digits = REGEX_DIGIT.test(ch)
		const last = runs.at(-1)
		if (last?.digits === digits) last.chars.push(c)
		else runs.push({ digits, chars: [c] })
	}
	const core = sep.trim() || sep
	return runs.flatMap((run, r) => {
		if (run.digits) return run.chars
		const s = run.chars.map((c) => c.ch).join('')
		const marks: number[] = []
		if (core.trim()) {
			for (let i = s.indexOf(core); i !== -1; i = s.indexOf(core, i + core.length)) marks.push(i)
		}
		if (!marks.length && (r > 0 || s.trim())) marks.push(0)
		const kept = r < runs.length - 1 ? marks : marks.slice(0, r > 0 ? 1 : 0)
		return kept.map((k) => ({ ch: '', at: run.chars[k].at, end: true }))
	})
}

const countEnds = (text: string, sep: string) => dayTokens(text, sep).filter((t) => t.end).length

/**
 * The keystroke behind an edit, from its `InputEvent`: where the caret landed, `inputType`,
 * `data`, and the field's text `previous` to it.
 */
export type DayEdit = {
	caret?: number
	inputType?: string
	data?: string | null
	previous?: string
}

// Digits poured into the parts in order. A part end always holds, even around an emptied part, so
// an edit never shifts digits into the next part. A full part spills over only while ends are
// missing (`01012026`); otherwise typing in it starts it over with the digits just typed.
function dayGroups(
	text: string,
	order: DayPart[],
	sep: string,
	edit: DayEdit = {},
): { groups: string[]; caretAt?: [part: number, digits: number] } {
	const { caret, inputType, previous } = edit
	const tokens = dayTokens(text, sep)
	// ends the keystroke took (a separator deleted, or typed over) go back at the caret
	if (caret !== undefined && previous !== undefined && REGEX_DIGIT.test(text.slice(caret))) {
		const lost = countEnds(previous, sep) - tokens.filter((t) => t.end).length
		const i = tokens.findIndex((t) => t.at >= caret)
		if (lost > 0 && i !== -1) {
			tokens.splice(i, 0, ...Array.from({ length: lost }, () => ({ ch: '', at: caret, end: true })))
		}
	}
	const caretTok = caret === undefined ? -1 : tokens.findIndex((t) => t.at >= caret)
	const endsAfter = tokens.map((_, i) => tokens.slice(i + 1).filter((t) => t.end).length)

	const parts: DayToken[][] = [[]]
	let caretIn = caret === undefined ? undefined : -1
	for (const [i, t] of tokens.entries()) {
		if (i === caretTok) caretIn = parts.length - 1
		const g = parts.length - 1
		if (t.end) {
			if (g < 2) parts.push([])
		} else if (parts[g].length >= DAY_LEN[order[g]] && g < 2 && endsAfter[i] < 2 - g) {
			parts.push([t])
		} else parts[g].push(t)
	}
	if (caretIn === -1) caretIn = parts.length - 1

	const typed = inputType?.startsWith('delete') ? 0 : (edit.data?.length ?? 0)
	const kept = parts.map((part, g) => {
		const len = DAY_LEN[order[g]]
		if (part.length <= len) return part
		const fresh = caret === undefined ? [] : part.filter((c) => c.at < caret && c.at >= caret - typed)
		return (fresh.length ? fresh : part).slice(0, len)
	})
	return {
		groups: kept.map((part) => part.map((c) => c.ch).join('')),
		caretAt:
			caret === undefined || caretIn === undefined
				? undefined
				: [caretIn, kept[caretIn].filter((c) => c.at < caret).length],
	}
}

/** The field's text and caret after a keystroke: separators in as the digits come, never on a backspace. */
export function editDayField(
	text: string,
	tag: string,
	edit: DayEdit = {},
): { text: string; caret: number } {
	// a pasted ISO day; in an ISO-ordered locale it is the field's own text, edited as usual
	const iso = REGEX_ISO_DAY_FULL.exec(text)
	if (iso) {
		const day = isoDay(Number(iso[1]), Number(iso[2]), Number(iso[3]))
		if (day && formatDayField(day, tag) !== text) {
			const out = formatDayField(day, tag)
			return { text: out, caret: out.length }
		}
	}
	const order = dayOrder(tag)
	const sep = daySep(tag)
	const { previous, inputType, data } = edit
	const deleting = inputType?.startsWith('delete') ?? false
	if (previous !== undefined && edit.caret !== undefined) {
		const at = edit.caret
		// a key that only took a separator, digits still after it: the caret steps over it instead
		if (
			deleting &&
			text.length < previous.length &&
			text.replace(REGEX_NON_DIGITS, '') === previous.replace(REGEX_NON_DIGITS, '') &&
			REGEX_DIGIT.test(text.slice(at))
		) {
			if (inputType === 'deleteContentForward') {
				const next = previous.slice(at).search(REGEX_DIGIT)
				return { text: previous, caret: next === -1 ? previous.length : at + next }
			}
			let back = at
			while (back > 0 && !REGEX_DIGIT.test(previous[back - 1])) back--
			return { text: previous, caret: back }
		}
		// a digit typed inside a separator of several characters (`. `) goes to the part after it
		if (data && !deleting && sep.length > 1) {
			const from = at - data.length
			for (let i = previous.indexOf(sep); i !== -1; i = previous.indexOf(sep, i + sep.length)) {
				const rest = i + sep.length - from
				if (from > i && rest > 0 && text.slice(i, from) + text.slice(at, at + rest) === sep) {
					text = text.slice(0, i) + sep + data + text.slice(at + rest)
					edit = { ...edit, caret: i + sep.length + data.length }
					break
				}
			}
		}
	}
	const { groups, caretAt } = dayGroups(text, order, sep, edit)
	const g = groups.length - 1
	const full = !deleting && g < 2 && groups[g].length === DAY_LEN[order[g]]
	const out = groups.join(sep) + (full ? sep : '')
	if (!caretAt || (edit.caret ?? text.length) >= text.length) return { text: out, caret: out.length }
	const [part, digits] = caretAt
	const before = groups.slice(0, part).reduce((n, p) => n + p.length + sep.length, 0)
	return { text: out, caret: before + digits }
}

/** The field's text after a keystroke: separators in as the digits come, never on a backspace. */
export function maskDayField(text: string, tag: string, deleting: boolean): string {
	return editDayField(text, tag, { inputType: deleting ? 'deleteContentBackward' : undefined }).text
}

/**
 * What was typed -> `YYYY-MM-DD`, `''` when cleared, null when it is not a day. Compact digits
 * read as the parts they fill (`010126`); with `thisYear`, a day and month alone land in it.
 */
export function parseDayField(text: string, tag: string, thisYear?: number): string | null {
	if (!text.trim()) return ''
	const iso = REGEX_ISO_DAY.exec(text)
	if (iso) return isoDay(Number(iso[1]), Number(iso[2]), Number(iso[3]))
	const order = dayOrder(tag)
	const { groups } = dayGroups(text, order, daySep(tag))
	const at = Object.fromEntries(order.map((t, i) => [t, groups[i] ?? ''])) as Record<DayPart, string>
	if (!at.day || !at.month) return null
	const year = at.year || (thisYear ? String(thisYear) : '')
	if (year.length !== 2 && year.length !== 4) return null
	return isoDay(
		year.length === 2 ? 2000 + Number(year) : Number(year),
		Number(at.month),
		Number(at.day),
	)
}

/** The empty field's hint, in the reader's order: `jj/mm/aaaa`, `mm/dd/yyyy`. */
export function dayFieldPattern(tag: string, names: Record<DayPart, string>): string {
	return dayParts(tag)
		.map((p) => (p.type in names ? names[p.type as DayPart] : p.value))
		.join('')
}

/** Which part the caret sits in, an emptied one too: counted by the separators before it. */
export function dayPartAt(text: string, tag: string, caret: number): DayPart {
	const ends = dayTokens(text, daySep(tag)).filter((t) => t.end && t.at < caret).length
	return dayOrder(tag)[Math.min(ends, 2)]
}

/** Where a part's digits sit in the text, to select them. */
export function dayPartRange(
	text: string,
	tag: string,
	part: DayPart,
): readonly [number, number] | undefined {
	const g = [...text.matchAll(REGEX_DIGITS)].find((x) => dayPartAt(text, tag, x.index) === part)
	return g ? ([g.index, g.index + g[0].length] as const) : undefined
}

/**
 * A digit just typed at `caret` finished its part (full, or a first digit no second can follow:
 * a day from 4, a month from 2): that part padded, and the range of the next part to select.
 * Only while the next part holds digits, so a day typed from scratch flows as before.
 */
export function finishDayPart(
	text: string,
	tag: string,
	caret: number,
): { text: string; select: readonly [number, number] } | undefined {
	if (REGEX_DIGIT.test(text.charAt(caret))) return
	const order = dayOrder(tag)
	const part = dayPartAt(text, tag, caret)
	const range = dayPartRange(text, tag, part)
	const next = order[order.indexOf(part) + 1]
	if (!range || range[1] !== caret || !next || !dayPartRange(text, tag, next)) return
	const digits = text.slice(range[0], range[1])
	const lone =
		digits.length === 1 && Number(digits) > (part === 'day' ? 3 : part === 'month' ? 1 : 9)
	if (digits.length < DAY_LEN[part] && !lone) return
	const out = lone ? `${text.slice(0, range[0])}0${text.slice(range[0])}` : text
	return { text: out, select: dayPartRange(out, tag, next)! }
}

/** One arrow press, the way the native field does it; a month step keeps a real day (31 Jan -> 28 Feb). */
export function stepDay(iso: string, part: DayPart, delta: number): string {
	const [y, mo, d] = iso.split('-').map(Number)
	if (part === 'day') return new Date(Date.UTC(y, mo - 1, d + delta)).toISOString().slice(0, 10)
	const first = new Date(
		Date.UTC(part === 'year' ? y + delta : y, mo - 1 + (part === 'month' ? delta : 0), 1),
	)
	const last = new Date(Date.UTC(first.getUTCFullYear(), first.getUTCMonth() + 1, 0)).getUTCDate()
	first.setUTCDate(Math.min(d, last))
	return first.toISOString().slice(0, 10)
}

/** The field's text after a keystroke: `1905` -> `19:05`, `705p` -> `7:05 PM` on a 12-hour clock. */
export function maskTimeField(text: string, hourCycle: HourCycleKey, deleting: boolean): string {
	const maxHour = hourCycle === 'h23' ? 23 : 12
	let h = ''
	let min = ''
	let half = ''
	let inMinutes = false
	for (const ch of text) {
		if (REGEX_DIGIT.test(ch)) {
			if (inMinutes) {
				if (min.length < 2) min += ch
			} else if (!h) {
				h = ch
				// No hour starts with this digit and takes a second one: 9 is 9 o'clock.
				inMinutes = Number(ch) > Math.floor(maxHour / 10)
			} else if (Number(h + ch) > maxHour) {
				inMinutes = true
				min = ch
			} else {
				h += ch
				inMinutes = true
			}
		} else if (hourCycle === 'h12' && (ch === 'a' || ch === 'A' || ch === 'p' || ch === 'P')) {
			if (h) half = ch.toLowerCase() === 'a' ? 'AM' : 'PM'
		} else if (!REGEX_LETTER.test(ch) && h) inMinutes = true
	}
	// A backspace into "PM" leaves a lone "P": the reader is taking it away, not choosing it.
	if (deleting && !REGEX_HALF.test(text)) half = ''
	if (!h) return ''
	if (!inMinutes || (deleting && !min && !half)) return h
	return `${h}:${min}${half ? ` ${half}` : ''}`
}

/** `HH:mm` one hour or one minute on, round the clock. */
export function stepTime(hhmm: string, part: 'hour' | 'minute', delta: number): string {
	const [h, min] = hhmm.split(':').map(Number)
	const t = (((h * 60 + min + delta * (part === 'hour' ? 60 : 1)) % 1440) + 1440) % 1440
	return `${String(Math.floor(t / 60)).padStart(2, '0')}:${String(t % 60).padStart(2, '0')}`
}

/** `14:05` -> `14:05` or `2:05 PM`; AM/PM is the one spelling English and French both read. */
export function formatTimeField(hhmm: string, hourCycle: HourCycleKey): string {
	if (!hhmm) return ''
	const [h, min] = hhmm.split(':').map(Number)
	const mm = String(min).padStart(2, '0')
	if (hourCycle === 'h23') return `${String(h).padStart(2, '0')}:${mm}`
	return `${h % 12 || 12}:${mm} ${h < 12 ? 'AM' : 'PM'}`
}

/** Either cycle, any separator (`9h30`, `930`, `2:05 pm`) -> `HH:mm`; null when not a time. */
export function parseTimeField(text: string): string | null {
	const t = text.replace(REGEX_TRAILING_SEP, '')
	if (!t.trim()) return ''
	const m = REGEX_TIME_COMPACT.exec(t) ?? REGEX_TIME.exec(t)
	if (!m) return null
	let h = Number(m[1])
	const min = Number(m[2] ?? 0)
	const half = m[3]?.[0].toLowerCase()
	if (half) {
		if (h < 1 || h > 12) return null
		h = (h % 12) + (half === 'p' ? 12 : 0)
	}
	if (h > 23 || min > 59) return null
	return `${String(h).padStart(2, '0')}:${String(min).padStart(2, '0')}`
}

/** Where the caret goes once a mask rewrote the text: after the same count of digits. */
export function caretAfterDigits(text: string, digits: number): number {
	if (digits <= 0) return 0
	let seen = 0
	for (let i = 0; i < text.length; i++) {
		if (REGEX_DIGIT.test(text[i]) && ++seen === digits) return i + 1
	}
	return text.length
}

/** Digits before `caret`, the anchor `caretAfterDigits` restores. */
export function digitsBefore(text: string, caret: number): number {
	return text.slice(0, caret).replace(REGEX_NON_DIGITS, '').length
}

/** Browser-only: what this device says, to store once as the reader's defaults. */
export function detectDateLocale(): {
	dateLocale: string
	hourCycle: HourCycleKey
	timeZone: string
	weekStartsOn: WeekStart
} {
	const locale = navigator.language || 'en'
	const resolved = new Intl.DateTimeFormat(locale, { hour: 'numeric' }).resolvedOptions()
	let region: string | undefined
	try {
		region = new Intl.Locale(locale).maximize().region
	} catch {
		region = undefined
	}
	return {
		// Stored raw: `resolveDateLocale` folds an unoffered locale onto one that writes the same way.
		dateLocale: locale,
		hourCycle: resolved.hourCycle === 'h11' || resolved.hourCycle === 'h12' ? 'h12' : 'h23',
		timeZone: resolved.timeZone,
		weekStartsOn: weekStartForRegion(region),
	}
}

function numericSample(locale: string, hourCycle: HourCycleKey): string {
	try {
		return new Intl.DateTimeFormat(dateTag(locale, hourCycle), {
			dateStyle: 'short',
			timeZone: 'UTC',
		}).format(SAMPLE_DATE)
	} catch {
		return ''
	}
}

/** One entry per distinct numeric shape, each showing both forms it decides. */
export function dateLocaleOptions(
	lang: string,
	hourCycle: HourCycleKey,
	locales: Record<string, string[]> = DATE_LOCALES,
): { id: string; label: string; written: string }[] {
	const out: { id: string; label: string; written: string }[] = []
	for (const id of locales[lang] ?? locales.en ?? []) {
		const label = numericSample(id, hourCycle)
		if (!label || out.some((o) => o.label === label)) continue
		out.push({
			id,
			label,
			written: new Intl.DateTimeFormat(dateTag(id, hourCycle), {
				...WRITTEN_PARTS,
				timeZone: 'UTC',
			}).format(SAMPLE_DATE),
		})
	}
	return out
}

/**
 * The offered locale a stored one stands for. A browser locale never offered (`ja-JP`) and one
 * from the other interface language (`en-GB` once the reader switches to French) both fold onto
 * the entry that writes numbers the same way, so a language switch keeps the shape.
 */
export function resolveDateLocale(
	stored: string | null | undefined,
	lang: string,
	hourCycle: HourCycleKey,
	locales: Record<string, string[]> = DATE_LOCALES,
): string {
	const options = locales[lang] ?? locales.en ?? []
	if (stored && options.includes(stored)) return stored
	// An unknown locale formats as the runtime's default: its twin would depend on the machine.
	if (stored && Intl.DateTimeFormat.supportedLocalesOf(stored).length) {
		const shape = numericSample(stored, hourCycle)
		const twin = options.find((o) => numericSample(o, hourCycle) === shape)
		if (twin) return twin
	}
	return options[0]
}
