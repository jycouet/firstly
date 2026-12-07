import { describe, expect, it } from 'vitest'

import {
	caretAfterDigits,
	dateLocaleOptions,
	dayFieldPattern,
	dayPartAt,
	dayPartRange,
	digitsBefore,
	editDayField,
	stepDay,
	stepTime,
	formatDayField,
	formatTimeField,
	maskDayField,
	maskTimeField,
	parseDayField,
	parseTimeField,
	dateTag,
	instantFromWallClock,
	offsetMinAt,
	resolveDateLocale,
	SAMPLE_DATE,
	todayIn,
	wallClockIn,
	weekStartForRegion,
	WRITTEN_PARTS,
} from './dateLocale.js'

const REGEX_FIELD_MARKS = /[|[\]]/g

// CLDR patterns shift between ICU versions, so nothing here pins a spelled-out
// month. Only the ISO shape - which is ISO precisely because it cannot drift - and
// the ORDER of the numeric fields are asserted.
const numeric = (tag: string) =>
	new Intl.DateTimeFormat(tag, { dateStyle: 'short', timeZone: 'UTC' }).format(SAMPLE_DATE)
const partOrder = (tag: string) =>
	new Intl.DateTimeFormat(tag, { dateStyle: 'short', timeZone: 'UTC' })
		.formatToParts(SAMPLE_DATE)
		.filter((p) => p.type !== 'literal')
		.map((p) => p.type)

describe('dateLocaleOptions', () => {
	it('offers one entry per distinct numeric shape', () => {
		for (const lang of ['en', 'fr']) {
			const labels = dateLocaleOptions(lang, 'h23').map((o) => o.label)
			expect(new Set(labels).size).toBe(labels.length)
			expect(labels.length).toBeGreaterThan(2)
		}
	})

	it('covers every reading order inside one interface language', () => {
		const orders = dateLocaleOptions('en', 'h23').map((o) => partOrder(dateTag(o.id, 'h23'))[0])
		expect(new Set(orders)).toEqual(new Set(['month', 'day', 'year']))
	})

	it('keeps month names in the interface language, whatever the shape', () => {
		// The whole point of staying inside the language family: a year-first reader
		// still gets `Jul`, never `7月` or `Juli`.
		for (const o of dateLocaleOptions('en', 'h23')) expect(o.written).toMatch(/[A-Za-z]{3}/)
		for (const o of dateLocaleOptions('fr', 'h23')) expect(o.written).toMatch(/juil/)
	})

	it('reaches ISO in both languages', () => {
		for (const lang of ['en', 'fr']) {
			expect(dateLocaleOptions(lang, 'h23').map((o) => o.label)).toContain('2026-07-27')
		}
	})
})

describe('resolveDateLocale', () => {
	it('keeps a locale that is offered as-is', () => {
		expect(resolveDateLocale('en-GB', 'en', 'h23')).toBe('en-GB')
	})

	it('folds an unoffered browser locale onto the same numeric shape', () => {
		// A Japanese browser writes `2026/07/27`; so does `en-ZA`, with English months.
		expect(numeric(dateTag(resolveDateLocale('ja-JP', 'en', 'h23'), 'h23'))).toBe(numeric('ja-JP'))
	})

	it('carries the shape across a language switch instead of resetting it', () => {
		const iso = resolveDateLocale('en-CA', 'fr', 'h23')
		expect(numeric(dateTag(iso, 'h23'))).toBe('2026-07-27')
		expect(resolveDateLocale('en-GB', 'fr', 'h23')).toBe('fr-FR')
	})

	it('falls back to the language default when nothing matches', () => {
		expect(resolveDateLocale(null, 'fr', 'h23')).toBe('fr-FR')
		expect(resolveDateLocale('xx-YY', 'en', 'h23')).toBe('en-US')
	})
})

describe('dateTag', () => {
	it('pins the hour cycle without touching the date', () => {
		const time = (hc: 'h12' | 'h23') =>
			new Intl.DateTimeFormat(dateTag('en-GB', hc), {
				timeStyle: 'short',
				timeZone: 'UTC',
			}).format(SAMPLE_DATE)
		expect(time('h23')).toContain('14')
		expect(time('h12')).toContain('2')
		expect(partOrder(dateTag('en-GB', 'h12'))).toEqual(['day', 'month', 'year'])
	})

	it('keeps the two-digit day of the written form', () => {
		const written = (tag: string) =>
			new Intl.DateTimeFormat(tag, { ...WRITTEN_PARTS, timeZone: 'UTC' }).format(
				new Date(Date.UTC(2026, 6, 6)),
			)
		expect(written(dateTag('en-US', 'h23'))).toContain('06')
		expect(written(dateTag('fr-FR', 'h23'))).toContain('06')
	})
})

describe('todayIn', () => {
	// The reported bug: Saturday 16:30 UTC is already Sunday in Manila.
	const instant = new Date('2026-05-09T16:30:00Z')

	it('reads the day on the viewer clock, not the servers', () => {
		expect(todayIn('Asia/Manila', instant)).toBe('2026-05-10')
		expect(todayIn('Europe/Paris', instant)).toBe('2026-05-09')
		expect(todayIn('UTC', instant)).toBe('2026-05-09')
	})

	it('goes backwards west of Greenwich too', () => {
		expect(todayIn('America/Los_Angeles', new Date('2026-05-10T04:00:00Z'))).toBe('2026-05-09')
	})
})

describe('offsetMinAt', () => {
	it('follows DST rather than freezing one offset', () => {
		expect(offsetMinAt('Europe/Paris', new Date('2026-07-01T12:00:00Z'))).toBe(120)
		expect(offsetMinAt('Europe/Paris', new Date('2026-01-01T12:00:00Z'))).toBe(60)
	})

	it('handles UTC, half-hour zones and negative offsets', () => {
		const at = new Date('2026-05-06T12:00:00Z')
		expect(offsetMinAt('UTC', at)).toBe(0)
		expect(offsetMinAt('Asia/Manila', at)).toBe(480)
		expect(offsetMinAt('Asia/Kolkata', at)).toBe(330)
		expect(offsetMinAt('America/New_York', at)).toBe(-240)
	})
})

describe('instantFromWallClock', () => {
	it('reads the typed clock in the given zone, not the machines', () => {
		const { startedAt, utcOffsetMin } = instantFromWallClock('2026-05-10T06:00', 'Asia/Manila')
		expect(utcOffsetMin).toBe(480)
		expect(startedAt.toISOString()).toBe('2026-05-09T22:00:00.000Z')
	})

	it('picks the offset in force on that date, not today', () => {
		expect(instantFromWallClock('2026-01-15T09:00', 'Europe/Paris').utcOffsetMin).toBe(60)
		expect(instantFromWallClock('2026-07-15T09:00', 'Europe/Paris').utcOffsetMin).toBe(120)
	})

	it('round-trips through wallClockIn', () => {
		const wall = '2026-07-15T09:30'
		const { startedAt } = instantFromWallClock(wall, 'Asia/Manila')
		expect(wallClockIn('Asia/Manila', startedAt)).toBe(wall)
	})
})

describe('week start detection', () => {
	it('opens the week where the region does', () => {
		expect(weekStartForRegion('PH')).toBe('sun')
		expect(weekStartForRegion('US')).toBe('sun')
		expect(weekStartForRegion('FR')).toBe('mon')
		expect(weekStartForRegion('GB')).toBe('mon')
		expect(weekStartForRegion(undefined)).toBe('mon')
	})
})

describe('day field', () => {
	it('writes and reads a day in the reader order', () => {
		expect(formatDayField('2026-07-27', 'en-US')).toBe('07/27/2026')
		expect(formatDayField('2026-07-27', 'en-GB')).toBe('27/07/2026')
		expect(formatDayField('', 'en-GB')).toBe('')
		expect(parseDayField('07/27/2026', 'en-US')).toBe('2026-07-27')
		expect(parseDayField('27/07/2026', 'en-GB')).toBe('2026-07-27')
		expect(parseDayField('27.7.26', 'fr-CH')).toBe('2026-07-27')
		expect(parseDayField('3 7 2026', 'fr-FR')).toBe('2026-07-03')
	})

	it('takes an ISO day whatever the order', () => {
		expect(parseDayField('2026-07-27', 'en-US')).toBe('2026-07-27')
	})

	it('refuses what is not a day', () => {
		expect(parseDayField('31/02/2026', 'en-GB')).toBeNull()
		expect(parseDayField('27/07', 'en-GB')).toBeNull()
		expect(parseDayField('27/07/202', 'en-GB')).toBeNull()
		expect(parseDayField('', 'en-GB')).toBe('')
	})

	it('names the empty field in the reader order', () => {
		expect(dayFieldPattern('en-US', { day: 'dd', month: 'mm', year: 'yyyy' })).toBe('mm/dd/yyyy')
		expect(dayFieldPattern('fr-FR', { day: 'jj', month: 'mm', year: 'aaaa' })).toBe('jj/mm/aaaa')
	})
})

describe('time field', () => {
	it('writes the reader hour cycle', () => {
		expect(formatTimeField('14:05', 'h23')).toBe('14:05')
		expect(formatTimeField('14:05', 'h12')).toBe('2:05 PM')
		expect(formatTimeField('00:30', 'h12')).toBe('12:30 AM')
		expect(formatTimeField('', 'h12')).toBe('')
	})

	it('reads both cycles back to HH:mm', () => {
		expect(parseTimeField('14:05')).toBe('14:05')
		expect(parseTimeField('9h30')).toBe('09:30')
		expect(parseTimeField('930')).toBe('09:30')
		expect(parseTimeField('2:05 pm')).toBe('14:05')
		expect(parseTimeField('12:30 AM')).toBe('00:30')
		expect(parseTimeField('12 pm')).toBe('12:00')
		expect(parseTimeField('7')).toBe('07:00')
		expect(parseTimeField('7:5')).toBe('07:05')
		expect(parseTimeField('19:')).toBe('19:00')
		expect(parseTimeField('')).toBe('')
	})

	it('refuses what is not a time', () => {
		expect(parseTimeField('25:00')).toBeNull()
		expect(parseTimeField('13 pm')).toBeNull()
		expect(parseTimeField('abc')).toBeNull()
	})
})

describe('stepping with the arrows', () => {
	it('finds the part under the caret, in the reader order', () => {
		expect(dayPartAt('27/07/2026', 'en-GB', 0)).toBe('day')
		expect(dayPartAt('27/07/2026', 'en-GB', 2)).toBe('day')
		expect(dayPartAt('27/07/2026', 'en-GB', 4)).toBe('month')
		expect(dayPartAt('07/27/2026', 'en-US', 4)).toBe('day')
		expect(dayPartAt('07/27/2026', 'en-US', 10)).toBe('year')
	})

	it('steps a day across month ends, a month keeping a real day', () => {
		expect(stepDay('2026-07-31', 'day', 1)).toBe('2026-08-01')
		expect(stepDay('2026-03-01', 'day', -1)).toBe('2026-02-28')
		expect(stepDay('2026-01-31', 'month', 1)).toBe('2026-02-28')
		expect(stepDay('2026-12-15', 'month', 1)).toBe('2027-01-15')
		expect(stepDay('2028-02-29', 'year', 1)).toBe('2029-02-28')
	})

	it('says where a part sits, to keep it selected', () => {
		expect(dayPartRange('27/07/2026', 'fr-FR', 'month')).toEqual([3, 5])
		expect(dayPartRange('27/07/2026', 'fr-FR', 'year')).toEqual([6, 10])
		expect(dayPartRange('27/', 'fr-FR', 'year')).toBeUndefined()
	})

	it('steps hours and minutes round the clock', () => {
		expect(stepTime('23:30', 'hour', 1)).toBe('00:30')
		expect(stepTime('00:00', 'minute', -1)).toBe('23:59')
		expect(stepTime('09:59', 'minute', 1)).toBe('10:00')
	})
})

describe('typing a day', () => {
	it('puts the separators in as the digits come', () => {
		expect(maskDayField('01', 'en-GB', false)).toBe('01/')
		expect(maskDayField('010', 'en-GB', false)).toBe('01/0')
		expect(maskDayField('01012026', 'en-GB', false)).toBe('01/01/2026')
		expect(maskDayField('20260730', 'en-CA', false)).toBe('2026-07-30')
		expect(maskDayField('27072026', 'fr-CH', false)).toBe('27.07.2026')
	})

	it('keeps the caret after the same digits once the mask rewrote the text', () => {
		expect(digitsBefore('01/0', 4)).toBe(3)
		expect(caretAfterDigits('01/01/2026', 3)).toBe(4)
		expect(caretAfterDigits('01/01/2026', 0)).toBe(0)
		expect(caretAfterDigits('01/', 9)).toBe(3)
	})

	it('lets a backspace take the separator away', () => {
		expect(maskDayField('01', 'en-GB', true)).toBe('01')
	})

	it('keeps a short part closed by the reader', () => {
		expect(maskDayField('1/', 'en-GB', false)).toBe('1/')
		expect(maskDayField('1.1.26', 'en-GB', false)).toBe('1/1/26')
	})

	it('drops letters and digits past the year', () => {
		expect(maskDayField('0a1b', 'en-GB', false)).toBe('01/')
		expect(maskDayField('01/01/20261', 'en-GB', false)).toBe('01/01/2026')
	})

	it('does not take a second separator typed after the one put in', () => {
		expect(maskDayField('07//', 'fr-FR', false)).toBe('07/')
		expect(maskDayField('/', 'fr-FR', true)).toBe('')
	})

	it('reads compact digits, and a missing year as this one', () => {
		expect(parseDayField('010126', 'en-GB')).toBe('2026-01-01')
		expect(parseDayField('01012026', 'en-GB')).toBe('2026-01-01')
		expect(parseDayField('0107', 'en-GB', 2027)).toBe('2027-07-01')
		expect(parseDayField('1/7', 'en-GB', 2027)).toBe('2027-07-01')
		expect(parseDayField('0107', 'en-GB')).toBeNull()
	})
})

// `|` is the caret, `[..]` a selection: the key acts on the field as the browser does, then the
// field rewrites itself
const press = (field: string, key: string, tag = 'fr-FR') => {
	const previous = field.replace(REGEX_FIELD_MARKS, '')
	let start = field.indexOf('[')
	let end = start === -1 ? (start = field.indexOf('|')) : field.indexOf(']') - 1
	const deleting = key === 'Backspace' || key === 'Delete'
	if (deleting && start === end) {
		if (key === 'Backspace') start = Math.max(0, start - 1)
		else end = Math.min(previous.length, end + 1)
	}
	const typed = deleting ? '' : key
	const r = editDayField(previous.slice(0, start) + typed + previous.slice(end), tag, {
		caret: start + typed.length,
		inputType: deleting
			? key === 'Backspace'
				? 'deleteContentBackward'
				: 'deleteContentForward'
			: 'insertText',
		data: deleting ? null : key,
		previous,
	})
	return `${r.text.slice(0, r.caret)}|${r.text.slice(r.caret)}`
}

describe('editing a written day', () => {
	it('keeps an emptied part in its place', () => {
		expect(press('0|/12/2026', 'Backspace')).toBe('|/12/2026')
		expect(press('07/1|/2026', 'Backspace')).toBe('07/|/2026')
		expect(press('07/12/2|', 'Backspace')).toBe('07/12/|')
		expect(press('07/[12]/2026', 'Delete')).toBe('07/|/2026')
		expect(parseDayField('/12/2026', 'fr-FR')).toBeNull()
		expect(parseDayField('07//2026', 'fr-FR')).toBeNull()
	})

	it('fills the emptied part again', () => {
		expect(press('|/12/2026', '8')).toBe('8|/12/2026')
		expect(press('0|/12/2026', '8')).toBe('08|/12/2026')
		expect(press('07/|/2026', '1')).toBe('07/1|/2026')
		expect(parseDayField('8/12/2026', 'fr-FR')).toBe('2026-12-08')
	})

	it('starts a full part over with what is typed in it, never spilling into the next', () => {
		expect(press('07|/12/2026', '8')).toBe('8|/12/2026')
		expect(press('0|7/12/2026', '8')).toBe('8|/12/2026')
		expect(press('|07/12/2026', '0')).toBe('0|/12/2026')
		expect(press('07/12|/2026', '2')).toBe('07/2|/2026')
		expect(press('07/12/|2026', '2')).toBe('07/12/2|')
		expect(press('12/07/2026|', '2', 'en-US')).toBe('12/07/2|')
		expect(press('[07]/12/2026', '8')).toBe('8|/12/2026')
	})

	it('steps over a separator instead of deleting it', () => {
		expect(press('07/|12/2026', 'Backspace')).toBe('07|/12/2026')
		expect(press('07|/12/2026', 'Delete')).toBe('07/|12/2026')
		expect(press('0|/12/2026', 'Delete')).toBe('0/|12/2026')
		expect(press('2026. 07|. 27', 'Delete', 'hu-HU')).toBe('2026. 07. |27')
	})

	it('still lets a backspace take the last separator', () => {
		expect(press('07/|', 'Backspace')).toBe('07|')
	})

	it('keeps the parts a selection did not cover', () => {
		expect(press('0[7/1]2/2026', 'Backspace')).toBe('0|/2/2026')
		expect(press('0[7/1]2/2026', '8')).toBe('08|/2/2026')
		expect(press('07/[12/]2026', 'Delete')).toBe('07/|/2026')
	})

	it('keeps the parts where they are when it cannot tell what was typed', () => {
		expect(maskDayField('078/12/2026', 'fr-FR', false)).toBe('07/12/2026')
		expect(parseDayField('078/12/2026', 'fr-FR')).toBe('2026-12-07')
		expect(maskDayField('07/122/2026', 'fr-FR', false)).toBe('07/12/2026')
	})

	it('lets an ISO-ordered day be typed digit by digit', () => {
		expect(maskDayField('2026-07-2', 'en-CA', false)).toBe('2026-07-2')
		expect(maskDayField('2026-07-27', 'en-CA', false)).toBe('2026-07-27')
		expect(maskDayField('2026-07-27', 'fr-FR', false)).toBe('27/07/2026')
		expect(press('2026-0|7-27', '8', 'en-CA')).toBe('2026-8|-27')
		expect(press('2026-[07]-27', '0', 'en-CA')).toBe('2026-0|-27')
		expect(press('2026-0|-27', '8', 'en-CA')).toBe('2026-08|-27')
	})

	it('reads a separator of several characters as one', () => {
		expect(maskDayField('20260727', 'hu-HU', false)).toBe('2026. 07. 27')
		expect(press('2026. 0|. 27', 'Backspace', 'hu-HU')).toBe('2026. |. 27')
		expect(parseDayField('01 / 01 / 2026', 'fr-FR')).toBe('2026-01-01')
		expect(parseDayField(' 01/01/2026', 'fr-FR')).toBe('2026-01-01')
	})

	it('never changes a part one or two keys did not touch', () => {
		const keys = ['Backspace', 'Delete', ...'0123456789']
		const order = ['year', 'month', 'day'] as const
		// the part a key lands in: the character a backspace takes, or the one at the caret
		const partOf = (field: string, key: string, tag: string) => {
			const c = field.indexOf('|')
			return dayPartAt(field.replace('|', ''), tag, key === 'Backspace' ? Math.max(0, c - 1) : c)
		}
		for (const tag of ['fr-FR', 'en-US', 'en-CA', 'hu-HU']) {
			for (const iso of ['2026-12-07', '2024-02-29']) {
				const start = formatDayField(iso, tag)
				for (let c = 0; c <= start.length; c++) {
					for (const k1 of keys) {
						for (const k2 of ['', ...keys]) {
							let field = `${start.slice(0, c)}|${start.slice(c)}`
							const touched = new Set([partOf(field, k1, tag)])
							field = press(field, k1, tag)
							if (k2) {
								touched.add(partOf(field, k2, tag))
								field = press(field, k2, tag)
							}
							const got = parseDayField(field.replace('|', ''), tag, 2026)
							if (!got) continue
							for (const [i, p] of order.entries()) {
								if (touched.has(p)) continue
								expect(got.split('-')[i], `${tag} ${start} @${c} ${k1} ${k2} -> ${field}`).toBe(
									iso.split('-')[i],
								)
							}
						}
					}
				}
			}
		}
	}, 20_000)
})

describe('typing a time', () => {
	it('puts the colon in as the digits come', () => {
		expect(maskTimeField('19', 'h23', false)).toBe('19:')
		expect(maskTimeField('1905', 'h23', false)).toBe('19:05')
		expect(maskTimeField('9', 'h23', false)).toBe('9:')
		expect(maskTimeField('930', 'h23', false)).toBe('9:30')
		expect(maskTimeField('19', 'h23', true)).toBe('19')
		expect(maskTimeField('19h05x', 'h23', false)).toBe('19:05')
	})

	it('takes AM/PM from one letter on a 12-hour clock', () => {
		expect(maskTimeField('705p', 'h12', false)).toBe('7:05 PM')
		expect(maskTimeField('1130a', 'h12', false)).toBe('11:30 AM')
		expect(maskTimeField('1130a', 'h23', false)).toBe('11:30')
	})
})
