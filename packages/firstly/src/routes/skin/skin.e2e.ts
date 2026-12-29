import { expect, test } from '@playwright/test'

test('skin: a key and a field wear the default values', async ({ page }) => {
	await page.goto('/skin')
	const key = page.locator('.ff-key').first()
	await expect(key).toHaveCSS('border-radius', '7px')
	await expect(key).toHaveCSS('background-color', 'rgb(50, 60, 65)')
	await expect(page.locator('.ff-ctl').first()).toHaveCSS('background-color', 'rgb(24, 29, 32)')
	await expect(key).toHaveCSS('cursor', 'pointer')
})

test('skin: what is written on the primary and a placeholder follow their variables', async ({
	page,
}) => {
	await page.goto('/skin')
	await page.evaluate(() => {
		document.documentElement.style.setProperty('--ff-pri-tx', 'rgb(1, 2, 3)')
		document.documentElement.style.setProperty('--ff-ph', 'rgb(4, 5, 6)')
	})
	await expect(page.locator('.ff-key.pri').first()).toHaveCSS('color', 'rgb(1, 2, 3)')
	const painted = await page.evaluate(() => ({
		check: getComputedStyle(
			document.querySelector('input[type="checkbox"].ff-chk:checked')!,
			'::before',
		).backgroundColor,
		placeholder: getComputedStyle(document.querySelector('.ff-ctl input')!, '::placeholder').color,
	}))
	expect(painted).toEqual({ check: 'rgb(1, 2, 3)', placeholder: 'rgb(4, 5, 6)' })
})
