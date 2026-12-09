import { expect, test } from '@playwright/test'

test('skin: a key and a field wear the default values', async ({ page }) => {
	await page.goto('/skin')
	const key = page.locator('.ff-key').first()
	await expect(key).toHaveCSS('border-radius', '7px')
	await expect(key).toHaveCSS('background-color', 'rgb(50, 60, 65)')
	await expect(page.locator('.ff-ctl').first()).toHaveCSS('background-color', 'rgb(24, 29, 32)')
})
