import { expect, test } from '@playwright/test'

const REGEX_DONE = /^Add Done/
const REGEX_DOING = /^Add Doing/
const REGEX_EDIT = /^Edit/
const REGEX_MORE = /^More/
const REGEX_REOPEN = /^Reopen/
const ROW = 'Row made by a test'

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

	// the seeded ids are random: only the titles say which row comes first
	const title = grid.locator('thead th', { hasText: 'Title' }).getByRole('button')
	await title.click()
	await expect(grid.locator('thead th[aria-sort="ascending"]')).toHaveText('Title')
	await expect(rows.first()).toContainText('Ship the landing page')
	await title.click()
	await expect(grid.locator('thead th[aria-sort="descending"]')).toHaveText('Title')
	await expect(rows.first()).toContainText('Test the weekly digest')
})

test('grid: a named filter key cycles everything, yes, no, resolved by the server', async ({
	page,
}) => {
	await page.goto('/grid')
	const grid = page.locator('[data-demo="full"]')
	const count = grid.locator('b.count')
	await expect(count).toHaveText('60')

	await grid.getByRole('button', { name: 'Mine: All' }).click()
	await expect(grid.getByRole('button', { name: 'Mine: Yes' })).toBeVisible()
	await expect(count).not.toHaveText('60')
	const yes = Number(await count.textContent())

	await grid.getByRole('button', { name: 'Mine: Yes' }).click()
	await expect(grid.getByRole('button', { name: 'Mine: No' })).toBeVisible()
	await expect(count).toHaveText(String(60 - yes))

	await grid.getByRole('button', { name: 'Mine: No' }).click()
	await expect(grid.getByRole('button', { name: 'Mine: All' })).toBeVisible()
	await expect(count).toHaveText('60')

	await page.goto('/grid?mine=false')
	await expect(grid.getByRole('button', { name: 'Mine: No' })).toBeVisible()
	await expect(count).toHaveText(String(60 - yes))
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

	await page.goto('/grid')
	await expect(count).toHaveText('60')
	await grid.getByRole('button', { name: 'Views and favourites' }).click()
	// the bar's "Mine: All" key says the name too
	await page.getByRole('button', { name: 'Mine', exact: true }).click()
	await expect(count).toHaveText('20')
})

test("grid: the link follows the filters and the search, the page's own params stay", async ({
	page,
	request,
}) => {
	await page.goto('/')
	await page.goto('/grid?keep=1')
	const grid = page.locator('[data-demo="full"]')
	const count = grid.locator('b.count')
	const search = grid.locator('input[type="search"]')
	const query = () => new URL(page.url()).searchParams
	await expect(count).toHaveText('60')

	await grid.getByRole('button', { name: 'Mine: All' }).click()
	await expect(count).toHaveText('8')
	await expect.poll(() => query().get('mine')).toBe('true')
	expect(query().get('keep')).toBe('1')

	await grid.locator('.sl', { hasText: 'Status' }).click()
	await page.getByRole('checkbox', { name: REGEX_DONE }).click()
	await expect.poll(() => query().get('status')).toBe('DONE')
	await page.keyboard.press('Escape')

	await search.fill('digest')
	await expect.poll(() => query().get('search')).toBe('digest')

	const [ada] = (await (await request.get('/api/demo_people?name=Ada')).json()) as { id: string }[]
	const res = await request.get(
		`/api/demo_tickets?status=DONE&assigneeId=${ada.id}&title.contains=digest&__action=count`,
	)
	const expected = String(((await res.json()) as { count: number }).count)
	await expect(count).toHaveText(expected)

	await page.reload()
	await expect(count).toHaveText(expected)
	await expect(grid.getByRole('button', { name: 'Mine: Yes' })).toBeVisible()
	await expect(search).toHaveValue('digest')

	// the bar's own key: a grid with no row shows a second one
	await grid.locator('.ff-key[aria-label="Clear all"]').click()
	await expect(count).toHaveText('60')
	await expect.poll(() => [...query().keys()]).toEqual(['keep'])

	// each change replaced the entry: one step back leaves the grid
	await page.goBack()
	expect(new URL(page.url()).pathname).toBe('/')
})

test('grid: a save keeps the pages already loaded', async ({ page }) => {
	await page.goto('/grid')
	const grid = page.locator('[data-demo="full"]')
	const rows = grid.locator('tbody tr.row')
	const form = page.locator('form[data-ff-form]')
	await expect(rows).toHaveCount(25)
	await rows.last().scrollIntoViewIfNeeded()
	await expect(rows).toHaveCount(50)

	await rows.first().getByRole('button', { name: REGEX_EDIT }).click()
	await form.getByRole('button', { name: 'Save' }).click()
	await expect(form).toHaveCount(0)
	await expect(rows).toHaveCount(50)
})

test('grid: the + and a row open their own menu, inside a phone screen', async ({ page }) => {
	await page.setViewportSize({ width: 390, height: 800 })
	await page.goto('/grid/menus')
	const grid = page.locator('main')
	const picked = page.locator('[data-picked]')
	const menu = page.getByRole('menu')
	await expect(grid.locator('tbody tr.row').first()).toBeVisible()

	await grid.getByRole('button', { name: 'Add', exact: true }).click()
	await page.getByRole('menuitem', { name: 'From a template' }).click()
	await expect(picked).toContainText('New from a template')
	await expect(menu).toHaveCount(0)

	const open = grid.locator('tbody tr.row', { hasNotText: 'Done' }).first()
	await open.getByRole('button', { name: REGEX_MORE }).click()
	await expect(page.getByRole('menuitem', { name: REGEX_REOPEN })).toBeVisible()
	// the hint makes the widest line: it wraps before the menu leaves the screen
	await expect
		.poll(async () => {
			const box = (await menu.boundingBox())!
			return box.x >= 0 && box.x + box.width <= 390
		})
		.toBe(true)
	await page.getByRole('menuitem', { name: 'Duplicate' }).click()
	await expect(picked).toContainText('Duplicate')
})

test('grid: a row is created, edited and deleted through the form', async ({ page, request }) => {
	await page.goto('/grid')
	const grid = page.locator('[data-demo="full"]')
	const rows = grid.locator('tbody tr.row')
	const count = grid.locator('b.count')
	const form = page.locator('form[data-ff-form]')
	// the form leaves before its dialog has faded out, and a dialog still fading shows the next form too
	const dialogs = page.getByRole('dialog')
	await expect(count).toHaveText('60')

	try {
		await grid.getByRole('button', { name: 'Add', exact: true }).click()
		await form.getByLabel('Title').fill(ROW)
		await form.getByRole('button', { name: 'Create' }).click()
		await expect(count).toHaveText('61')
		await expect(dialogs).toHaveCount(0)

		await grid.locator('input[type="search"]').fill(ROW)
		await expect(count).toHaveText('1')
		await rows.first().getByRole('button', { name: REGEX_EDIT }).click()
		await form.getByLabel('Title').fill(`${ROW} twice`)
		await form.getByRole('button', { name: 'Save' }).click()
		await expect(rows.first()).toContainText(`${ROW} twice`)
		await expect(dialogs).toHaveCount(0)

		await rows.first().getByRole('button', { name: REGEX_EDIT }).click()
		await form.getByTitle('Delete').click()
		await page.getByRole('button', { name: 'Delete', exact: true }).last().click()
		await expect(count).toHaveText('0')
	} finally {
		// the demo data is kept between runs: a failed run leaves no row behind
		const left = await request.get(`/api/demo_tickets?title.contains=${encodeURIComponent(ROW)}`)
		for (const t of (await left.json()) as { id: string }[])
			await request.delete(`/api/demo_tickets/${t.id}`)
	}
})
