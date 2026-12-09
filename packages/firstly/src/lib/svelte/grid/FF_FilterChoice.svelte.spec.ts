import { flushSync, mount, unmount } from 'svelte'
import { describe, expect, it, vi } from 'vitest'

import FF_FilterChoice from './FF_FilterChoice.svelte'

const DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday']
const NARROW_PX = 220

describe('FF_FilterChoice', () => {
	it('wraps its values in a narrow place, and each one is still the one a click picks', () => {
		const onpick = vi.fn()
		const target = document.createElement('div')
		target.style.width = `${NARROW_PX}px`
		document.body.append(target)
		const shown = mount(FF_FilterChoice<string>, {
			target,
			props: { label: 'Day', items: DAYS.map((id) => ({ id })), value: 'Monday', onpick },
		})
		flushSync()

		const choice = target.querySelector<HTMLElement>('.choice')!
		expect(choice.getBoundingClientRect().width).toBeLessThanOrEqual(NARROW_PX)
		expect(choice.scrollWidth).toBeLessThanOrEqual(choice.clientWidth)

		const keys = Array.from(choice.querySelectorAll('button'))
		expect(new Set(keys.map((k) => k.getBoundingClientRect().top)).size).toBeGreaterThan(1)
		for (const key of keys) {
			const box = key.getBoundingClientRect()
			const hit = document.elementFromPoint(box.left + box.width / 2, box.top + box.height / 2)
			expect(hit?.textContent?.trim()).toBe(key.textContent?.trim())
		}

		void unmount(shown)
		target.remove()
	})
})
