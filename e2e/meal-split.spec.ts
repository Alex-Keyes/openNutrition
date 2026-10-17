// Meal split: lunch shows its share of the day.
import { expect, test } from '@playwright/test'

test('split the day by meal', async ({ page }) => {
  const r = await page.request.post('/api/v1/auth/register', { data: { email: `split-${Date.now()}@example.test`, password: 'correct horse battery staple', displayName: 'Split' } })
  expect(r.status()).toBe(201)
  await page.request.patch('/api/v1/me', { data: { settings: { onboarded: true } } })
  const d = new Date()
  const today = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
  await page.request.put('/api/v1/me/targets', { data: { effectiveFrom: today, targets: { energy: 2000, protein: 120 } } })
  await page.goto('/settings/targets')
  await page.getByRole('switch', { name: 'Split the day by meal' }).click()
  await expect(page.getByText('Adds up to 100 %.')).toBeVisible()
  await page.request.post('/api/v1/diary/entries', { data: { date: today, mealSlot: 'lunch', custom: { name: 'Wrap', nutrients: { energy: 520 } }, amount: 1, unit: 'serving', sourceKind: 'custom' } })
  await page.goto('/')
  await expect(page.locator('section[aria-label="Lunch"]')).toContainText('520 of 700 kcal')
  await expect(page.locator('section[aria-label="Dinner"]')).toContainText('600 kcal to spend')
})
