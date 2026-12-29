import { mount, unmount } from 'svelte'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { userEvent } from 'vitest/browser'

import { ValueConverters } from 'remult'

import DefaultInput from '../grid/DefaultInput.svelte'
import DateInConfig from './_test/DateInConfig.svelte'
import FF_DateInput from './FF_DateInput.svelte'

let cleanup: (() => void) | undefined
afterEach(() => {
	cleanup?.()
	cleanup = undefined
})

const render = (props: Record<string, unknown>) => {
	const target = document.createElement('div')
	document.body.appendChild(target)
	const app = mount(FF_DateInput, { target, props })
	cleanup = () => {
		unmount(app)
		target.remove()
	}
	return target.querySelector<HTMLInputElement>('input:not([type="date"])')!
}

describe('FF_DateInput', () => {
	it('writes the day in the given locale order', () => {
		expect(render({ value: '2026-07-27', locale: 'fr-FR' }).value).toBe('27/07/2026')
		cleanup?.()
		const us = render({ value: '2026-07-27', locale: 'en-US' })
		expect(us.value).toBe('07/27/2026')
		expect(us.placeholder).toBe('mm/dd/yyyy')
	})

	it('takes its locale from <FF_Config date>', () => {
		const target = document.createElement('div')
		document.body.appendChild(target)
		const app = mount(DateInConfig, { target, props: { locale: 'fr-FR', value: '2026-07-27' } })
		cleanup = () => {
			unmount(app)
			target.remove()
		}
		expect(target.querySelector<HTMLInputElement>('input:not([type="date"])')!.value).toBe(
			'27/07/2026',
		)
	})

	it('takes the day as soon as it is complete', async () => {
		const onchange = vi.fn()
		const input = render({ locale: 'fr-FR', onchange })
		await userEvent.click(input)
		await userEvent.keyboard('0107202')
		expect(onchange).not.toHaveBeenCalled()
		await userEvent.keyboard('6')
		expect(input.value).toBe('01/07/2026')
		expect(onchange).toHaveBeenCalledExactlyOnceWith('2026-07-01')
	})

	it('steps with the arrows, and announces once on leaving', async () => {
		const onchange = vi.fn()
		const input = render({ value: '2026-07-27', locale: 'fr-FR', onchange })
		await userEvent.click(input)
		input.setSelectionRange(0, 0)
		await userEvent.keyboard('{ArrowUp}{ArrowUp}{ArrowUp}')
		await vi.waitFor(() => expect(input.value).toBe('30/07/2026'))
		expect(onchange).not.toHaveBeenCalled()
		input.blur()
		expect(onchange).toHaveBeenCalledExactlyOnceWith('2026-07-30')
	})

	it('says nothing when the arrows land back where they started', async () => {
		const onchange = vi.fn()
		const input = render({ value: '2026-07-27', locale: 'fr-FR', onchange })
		await userEvent.click(input)
		input.setSelectionRange(0, 0)
		await userEvent.keyboard('{ArrowUp}{ArrowDown}')
		input.blur()
		expect(onchange).not.toHaveBeenCalled()
	})

	it('is the default cell input of a dateOnly field', async () => {
		const target = document.createElement('div')
		document.body.appendChild(target)
		const props = $state({
			type: 'date',
			value: new Date(2026, 6, 27) as unknown,
			valueConverter: ValueConverters.DateOnly,
		})
		const app = mount(DefaultInput, { target, props })
		cleanup = () => {
			unmount(app)
			target.remove()
		}
		const input = target.querySelector<HTMLInputElement>('input:not([type="date"])')!
		expect(input.value).toBe('07/27/2026')
		await userEvent.clear(input)
		await userEvent.type(input, '12252026')
		expect(props.value).toEqual(new Date(2026, 11, 25))
	})

	it('edits one part in place, the others stay where they are', async () => {
		const onchange = vi.fn()
		const input = render({ value: '2026-12-07', locale: 'fr-FR', onchange })
		await userEvent.click(input)
		input.setSelectionRange(2, 2)
		await userEvent.keyboard('{Backspace}{Backspace}')
		expect(input.value).toBe('/12/2026')
		expect(input.selectionStart).toBe(0)
		await userEvent.keyboard('08')
		expect(input.value).toBe('08/12/2026')
		expect(onchange).toHaveBeenCalledExactlyOnceWith('2026-12-08')
	})

	it('starts a full part over with the digit typed in it', async () => {
		const onchange = vi.fn()
		const input = render({ value: '2026-12-07', locale: 'fr-FR', onchange })
		await userEvent.click(input)
		input.setSelectionRange(2, 2)
		await userEvent.keyboard('2')
		expect(input.value).toBe('2/12/2026')
		expect(input.selectionStart).toBe(1)
		input.blur()
		await vi.waitFor(() => expect(input.value).toBe('02/12/2026'))
		expect(onchange).toHaveBeenCalledExactlyOnceWith('2026-12-02')
	})

	it('never pushes a digit typed in a part into the next one', async () => {
		const onchange = vi.fn()
		const input = render({ value: '2026-12-07', locale: 'fr-FR', onchange })
		await userEvent.click(input)
		input.setSelectionRange(3, 3)
		await userEvent.keyboard('1')
		expect(input.value).toBe('07/1/2026')
		input.setSelectionRange(5, 5)
		await userEvent.keyboard('2')
		expect(input.value).toBe('07/1/2')
		input.blur()
		await vi.waitFor(() => expect(input.value).toBe('07/12/2026'))
		expect(onchange).not.toHaveBeenCalled()
	})

	it('steps over a separator instead of deleting it', async () => {
		const input = render({ value: '2026-12-07', locale: 'fr-FR' })
		await userEvent.click(input)
		input.setSelectionRange(3, 3)
		await userEvent.keyboard('{Backspace}')
		expect(input.value).toBe('07/12/2026')
		expect(input.selectionStart).toBe(2)
		await userEvent.keyboard('{Delete}')
		expect(input.value).toBe('07/12/2026')
		expect(input.selectionStart).toBe(3)
		await userEvent.keyboard('{Backspace}{Backspace}')
		expect(input.value).toBe('0/12/2026')
	})

	it('selects the part clicked, wherever in it', async () => {
		const input = render({ value: '2026-12-07', locale: 'fr-FR' })
		await userEvent.click(input, { position: { x: 1, y: 5 } })
		expect([input.selectionStart, input.selectionEnd]).toEqual([0, 2])
		input.setSelectionRange(4, 4)
		input.dispatchEvent(new MouseEvent('click', { bubbles: true }))
		expect([input.selectionStart, input.selectionEnd]).toEqual([3, 5])
	})

	it('types over a selected part, then moves on to the next one', async () => {
		const onchange = vi.fn()
		const input = render({ value: '2026-12-07', locale: 'fr-FR', onchange })
		await userEvent.click(input, { position: { x: 1, y: 5 } })
		await userEvent.keyboard('15')
		expect(input.value).toBe('15/12/2026')
		expect([input.selectionStart, input.selectionEnd]).toEqual([3, 5])
		expect(onchange).toHaveBeenCalledExactlyOnceWith('2026-12-15')
		await userEvent.keyboard('03')
		expect(input.value).toBe('15/03/2026')
		expect([input.selectionStart, input.selectionEnd]).toEqual([6, 10])
		await userEvent.keyboard('2027')
		expect(input.value).toBe('15/03/2027')
		expect(onchange).toHaveBeenLastCalledWith('2027-03-15')
	})

	it('pads a digit no other can follow, and moves on', async () => {
		const input = render({ value: '2026-12-07', locale: 'fr-FR' })
		await userEvent.click(input, { position: { x: 1, y: 5 } })
		await userEvent.keyboard('4')
		expect(input.value).toBe('04/12/2026')
		expect([input.selectionStart, input.selectionEnd]).toEqual([3, 5])
		await userEvent.keyboard('2')
		expect(input.value).toBe('04/02/2026')
		expect([input.selectionStart, input.selectionEnd]).toEqual([6, 10])
	})

	it('moves between parts with the left and right arrows', async () => {
		const input = render({ value: '2026-12-07', locale: 'fr-FR' })
		await userEvent.click(input, { position: { x: 1, y: 5 } })
		const sel = () => [input.selectionStart, input.selectionEnd]
		await userEvent.keyboard('{ArrowRight}')
		expect(sel()).toEqual([3, 5])
		await userEvent.keyboard('{ArrowRight}{ArrowRight}')
		expect(sel()).toEqual([6, 10])
		await userEvent.keyboard('{ArrowLeft}')
		expect(sel()).toEqual([3, 5])
		input.setSelectionRange(1, 1)
		await userEvent.keyboard('{ArrowRight}')
		expect(sel()).toEqual([3, 5])
		input.setSelectionRange(0, 10)
		await userEvent.keyboard('{ArrowLeft}')
		expect(sel()).toEqual([0, 2])
	})

	it('steps a week on the day with Shift or Page keys', async () => {
		const input = render({ value: '2026-12-07', locale: 'fr-FR' })
		await userEvent.click(input)
		input.setSelectionRange(0, 0)
		await userEvent.keyboard('{Shift>}{ArrowUp}{/Shift}')
		expect(input.value).toBe('14/12/2026')
		await userEvent.keyboard('{PageDown}{PageDown}')
		expect(input.value).toBe('30/11/2026')
		input.setSelectionRange(3, 3)
		await userEvent.keyboard('{Shift>}{ArrowUp}{/Shift}')
		expect(input.value).toBe('30/12/2026')
	})

	it('puts back what is not a day', async () => {
		const onchange = vi.fn()
		const input = render({ value: '2026-07-27', locale: 'fr-FR', onchange })
		await userEvent.clear(input)
		await userEvent.type(input, '31/02/2026')
		input.blur()
		await vi.waitFor(() => expect(input.value).toBe('27/07/2026'))
		expect(onchange).not.toHaveBeenCalled()
	})
})
