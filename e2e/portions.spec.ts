// "My scoop is 32 g": save a portion from the food sheet, and it is the unit next time.
import { expect, test } from '@playwright/test'

test('save my own portion and log with it', async ({ page }) => {
  const r = await page.request.post('/api/v1/auth/register', { data: { email: `portion-${Date.now()}@example.test`, password: 'correct horse battery staple', displayName: 'Scoop' } })
  expect(r.status()).toBe(201)
  await page.request.patch('/api/v1/me', { data: { settings: { onboarded: true } } })
  await page.goto('/add?meal=breakfast')
  await page.getByPlaceholder('Search foods and brands').fill('oats rolled')
  await page.locator('button.lrow', { hasText: 'Oats' }).first().click()
  const sheet = page.getByRole('dialog')
  await sheet.getByLabel('Unit', { exact: true }).selectOption('g')
  await sheet.getByLabel('Amount', { exact: true }).fill('45')
  await sheet.getByRole('button', { name: /Save 45 g as my portion/ }).click()
  await sheet.getByLabel('Portion name').fill('my bowl')
  await sheet.getByRole('button', { name: 'Save', exact: true }).click()
  await expect(page.getByRole('status').filter({ hasText: 'Saved "my bowl"' })).toBeVisible()
  await expect(sheet.locator('.pill-select').first()).toContainText('my bowl')
  await expect(sheet.getByLabel('Amount', { exact: true })).toHaveValue('1')
  await sheet.getByRole('button', { name: /^Log/ }).click()
  await page.goto('/')
  await expect(page.locator('section[aria-label="Breakfast"]')).toContainText('my bowl')
})
