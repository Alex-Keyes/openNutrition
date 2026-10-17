// Planning ahead: tomorrow is reachable on Today, marked as planned, and feeds the shopping list.
import { expect, test } from '@playwright/test'

const iso = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`

test('plan tomorrow and see the shopping list', async ({ page }) => {
  const r = await page.request.post('/api/v1/auth/register', { data: { email: `plan-${Date.now()}@example.test`, password: 'correct horse battery staple', displayName: 'Planner' } })
  expect(r.status()).toBe(201)
  await page.request.patch('/api/v1/me', { data: { settings: { onboarded: true } } })
  const tomorrow = iso(new Date(Date.now() + 86400_000))
  const oats = (await (await page.request.get('/api/v1/foods?q=oats%20rolled')).json()).items[0]
  await page.request.post('/api/v1/diary/entries', { data: { date: tomorrow, mealSlot: 'breakfast', foodId: oats.id, amount: 90, unit: 'g' } })
  await page.goto(`/?date=${tomorrow}`)
  await expect(page.getByRole('heading', { name: 'Tomorrow' })).toBeVisible()
  await expect(page.getByText('Planned', { exact: true })).toBeVisible()
  // meal prep: the same breakfast on the next two days
  await page.locator('section[aria-label="Breakfast"]').getByRole('button', { name: 'More' }).click()
  const sheet = page.getByRole('dialog')
  const chips = sheet.locator('.chips .chip')
  await chips.nth(0).click()
  await chips.nth(1).click()
  await sheet.getByRole('button', { name: 'Copy to 2 days' }).click()
  await expect(page.getByRole('status').filter({ hasText: 'Copied to 2 days' })).toBeVisible()
  await page.getByRole('link', { name: 'Shopping list' }).click()
  await expect(page.locator('button.lrow', { hasText: 'Oats' })).toContainText('270 g')
})
