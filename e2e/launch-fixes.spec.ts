// The fixes from the launch day reports, clicked through in the browser (fix-launch-1205).
import { expect, test, type Page } from '@playwright/test'

async function account(page: Page, tag: string) {
  const r = await page.request.post('/api/v1/auth/register', { data: { email: `${tag}-${Date.now()}@example.test`, password: 'correct horse battery staple', displayName: 'Launch' } })
  expect(r.status()).toBe(201)
  await page.request.patch('/api/v1/me', { data: { settings: { onboarded: true } } })
}

test('#4 an export with day totals does not count the day twice', async ({ page }) => {
  await account(page, 'tot')
  const csv = `Date,Meal,Calories,Fat (g),Carbohydrates (g),Protein (g)
2026-09-01,Breakfast,500,10,60,30
2026-09-01,Snacks,1291,40,150,60
2026-09-01,Total,1791,50,210,90
`
  await page.goto('/settings')
  await page.getByRole('link', { name: /Import from another app/ }).click()
  await page.getByLabel('Choose CSV files').setInputFiles({ name: 'Nutrition-Summary.csv', mimeType: 'text/csv', buffer: Buffer.from(csv) })
  await page.getByRole('button', { name: 'Import 2 rows' }).click()
  await expect(page.getByRole('status').filter({ hasText: 'Imported 2 entries' })).toBeVisible()
  const day = await (await page.request.get('/api/v1/diary/2026-09-01')).json()
  expect(day.totals.food.totals.energy).toBe(1791)
})

test('Add a product: values per serving are saved per 100', async ({ page }) => {
  await account(page, 'srv')
  await page.goto('/contribute?name=Granola')
  await page.getByRole('radio', { name: 'One serving' }).click()
  await page.locator('#c-ss1').fill('30')
  await page.locator('#c-energy').fill('120')
  await page.locator('#c-protein').fill('6')
  const saved = page.waitForResponse((r) => r.url().endsWith('/api/v1/foods') && r.request().method() === 'POST')
  await page.getByRole('button', { name: 'Save product' }).click()
  const food = (await (await saved).json()).food
  expect(Math.round(food.nutrients.energy)).toBe(400)
  expect(Math.round(food.nutrients.protein)).toBe(20)
  expect(food.servings[0].quantity).toBe(30)
})

test('#16 own supplements can be edited and deleted', async ({ page }) => {
  await account(page, 'sup')
  const r = await page.request.post('/api/v1/supplements', {
    data: { brand: 'Acme', name: 'Multi', category: 'multivitamin', form: 'tablet', servingQuantity: 1, servingUnit: 'tablet', ingredients: [{ name: 'Vitamin C', amount: 80, unit: 'mg', amountBasis: 'nutrient', nutrientCode: 'vitamin_c' }] },
  })
  expect(r.status()).toBeLessThan(300)
  const id = (await r.json()).supplement.id
  await page.goto(`/supplements/new?edit=${id}`)
  await expect(page.getByRole('heading', { name: 'Edit supplement' })).toBeVisible()
  await expect(page.locator('#s-name')).toHaveValue('Multi')
  await expect(page.getByLabel('Ingredient', { exact: true }).first()).toHaveValue('Vitamin C')
  await page.locator('#s-name').fill('Multi Plus')
  await page.getByRole('button', { name: 'Save', exact: true }).click()
  await expect(page).toHaveURL(/\/supplements\?product=/)
  expect((await (await page.request.get(`/api/v1/supplements/${id}`)).json()).supplement.name).toBe('Multi Plus')
  await page.goto(`/supplements/new?edit=${id}`)
  await expect(page.locator('#s-name')).toHaveValue('Multi Plus')
  page.once('dialog', (d) => void d.accept())
  await page.locator('button.btn.danger').click()
  await expect(page).toHaveURL(/\/supplements$/)
  expect((await page.request.get(`/api/v1/supplements/${id}`)).status()).toBe(404)
})

test('#15 your own macro split fills the grams', async ({ page }) => {
  await account(page, 'mac')
  await page.goto('/settings/targets')
  await page.locator('#t-energy').fill('2000')
  await page.getByRole('button', { name: 'Your own' }).click()
  await page.getByLabel('Protein %').fill('40')
  await page.getByLabel('Carbs %').fill('30')
  await page.getByLabel('Fat %').fill('30')
  await page.getByRole('button', { name: 'Apply' }).click()
  await expect(page.locator('#t-protein')).toHaveValue('200')
  await expect(page.locator('#t-carbohydrate')).toHaveValue('150')
  await expect(page.locator('#t-fat')).toHaveValue('67')
})

test('#17 text size applies at once', async ({ page }) => {
  await account(page, 'txt')
  await page.goto('/settings/look')
  await page.getByRole('button', { name: /Text size/ }).click()
  await page.getByRole('radio', { name: /^Larger/ }).click()
  await expect.poll(() => page.evaluate(() => document.documentElement.style.fontSize)).toBe('125%')
})

test('#8 a measured resting energy is accepted and explained', async ({ page }) => {
  await account(page, 'ree')
  const r = await page.request.patch('/api/v1/me', { data: { settings: { profile: { goal: 'maintain', sex: 'male', birthYear: 1996, heightCm: 180, everyday: 'mixed', trainingDays: 3, restingKcal: 2000 } } } })
  expect(r.status()).toBe(200)
  await page.request.post('/api/v1/body-weights', { data: { date: new Date().toISOString().slice(0, 10), weightKg: 80 } })
  await page.goto('/how')
  await expect(page.getByText('The resting energy you had measured')).toBeVisible()
})
