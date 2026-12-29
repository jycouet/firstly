import { describe, expect, it } from 'vitest'

import { Entity, Fields, repo } from 'remult'

import { FF_Fields } from './FF_Fields.js'

// fr locale: narrow no-break space for thousands, no-break space before the unit
const FR_SPACES = new RegExp('[\\u202f\\u00a0]', 'g')
const s = (str: string) => str.replace(FR_SPACES, ' ')

let locale = 'en'

@Entity('ff_fields_item')
class Item {
	@Fields.id() id = ''
	@FF_Fields.currency({ allowNull: true }) price: number | null = null
	@FF_Fields.percent({ allowNull: true }) rate: number | null = null
	@FF_Fields.percent({ locale: () => locale, digits: 1 }) share = 0
	@FF_Fields.currency({ caption: 'Total', step: '1' }) total = 0
}

describe('FF_Fields.currency', () => {
	it('displays euros, blank when null', () => {
		expect(s(repo(Item).fields.price.displayValue({ price: 1234.5 } as Item))).toBe('1 234,50 €')
		expect(repo(Item).fields.price.displayValue({ price: null } as Item)).toBe('')
	})
	it('edits with a € suffix and 2 decimals', () => {
		const f = repo(Item).fields.price
		expect(f.options.suffixEdit).toBe('€')
		expect(f.options.step).toBe('0.01')
		expect(f.valueConverter.toInput!(12.3456, 'number')).toBe('12.34')
		expect(f.valueConverter.toInput!(12, 'number')).toBe('12')
		expect(f.valueConverter.toInput!(null as never, 'number')).toBe('')
	})
	it('reads a Postgres numeric string as a number', () => {
		const vc = repo(Item).fields.price.valueConverter
		expect(vc.fromDb!('12.50')).toBe(12.5)
		expect(vc.fromDb!(null)).toBe(null)
		expect(vc.toJson!(3)).toBe(3)
	})
	it('lets the caller override defaults', () => {
		expect(repo(Item).fields.total.options.step).toBe('1')
		expect(repo(Item).metadata.fields.total.caption).toBe('Total')
	})
})

describe('FF_Fields.percent', () => {
	it('displays in fr by default, blank when null', () => {
		expect(s(repo(Item).fields.rate.displayValue({ rate: 12.345 } as Item))).toBe('12,35 %')
		expect(repo(Item).fields.rate.displayValue({ rate: null } as Item)).toBe('')
	})
	it('reads the locale at display time', () => {
		locale = 'en'
		expect(repo(Item).fields.share.displayValue({ share: 12.34 } as Item)).toBe('12.3%')
		locale = 'de'
		expect(s(repo(Item).fields.share.displayValue({ share: 12.34 } as Item))).toBe('12,3 %')
	})
	it('edits with a % suffix and 2 decimals', () => {
		const f = repo(Item).fields.rate
		expect(f.options.suffixEdit).toBe('%')
		expect(f.options.step).toBe('0.01')
		expect(f.valueConverter.toInput!(33.3333, 'number')).toBe('33.33')
		expect(f.valueConverter.fromDb!('33.33')).toBe(33.33)
	})
	it('keeps locale and digits out of the field options', () => {
		expect('locale' in repo(Item).fields.share.options).toBe(false)
		expect('digits' in repo(Item).fields.share.options).toBe(false)
	})
})
