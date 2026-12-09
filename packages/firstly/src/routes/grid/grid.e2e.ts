import { expect, test } from '@playwright/test'

const REGEX_DONE = /^Add Done/
const REGEX_DOING = /^Add Doing/

// A cold vite dev server transforms every module on the first load
test.beforeAll(async ({ browser, baseURL }) => {
	test.setTimeout(120_000)
	const page = await browser.newPage({ baseURL })
	await page.goto('/grid')
	await page.close()
})

test('grid: search, filter and sort narrow and order the rows', async ({ page }) => {
	await page.goto('/grid')
	const grid = page.locator('[data-demo="full"]')
	const rows = grid.locator('tbody tr.row')
	const count = grid.locator('b.count')
	await expect(rows.first()).toBeVisible()
	await expect(count).toHaveText('60')

	const search = grid.locator('input[type="search"]')
	await search.fill('digest')
	await expect(count).toHaveText('15')
	await search.fill('')
	await expect(count).toHaveText('60')

	await grid.locator('.sl', { hasText: 'Status' }).click()
	await page.getByRole('checkbox', { name: REGEX_DONE }).click()
	await expect(count).toHaveText('20')
	for (const text of await rows.allTextContents()) expect(text).toContain('Done')
	await page.keyboard.press('Escape')

	const first = await rows.first().textContent()
	await grid.locator('thead th', { hasText: 'Title' }).getByRole('button').click()
	await expect(grid.locator('thead th[aria-sort="ascending"]')).toHaveText('Title')
	await expect.poll(() => rows.first().textContent()).not.toBe(first)
})

test('grid: a view saved by the user comes back after a reload', async ({ page }) => {
	await page.goto('/grid')
	const grid = page.locator('[data-demo="full"]')
	const count = grid.locator('b.count')
	await expect(count).toHaveText('60')

	await grid.locator('.sl', { hasText: 'Status' }).click()
	await page.getByRole('checkbox', { name: REGEX_DOING }).click()
	await expect(count).toHaveText('20')
	await page.keyboard.press('Escape')

	await grid.getByRole('button', { name: 'Views and favourites' }).click()
	await page.getByRole('button', { name: 'Save as favourite' }).click()
	await page.getByRole('textbox', { name: 'Favourite name' }).fill('Mine')
	await page.keyboard.press('Enter')

	await page.reload()
	await expect(count).toHaveText('60')
	await grid.getByRole('button', { name: 'Views and favourites' }).click()
	await page.getByRole('button', { name: 'Mine' }).click()
	await expect(count).toHaveText('20')
})
