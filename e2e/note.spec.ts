// A note on the day: written on Today, still there after a reload.
import { expect, test } from '@playwright/test'

test('write a note about the day', async ({ page }) => {
  const r = await page.request.post('/api/v1/auth/register', { data: { email: `note-${Date.now()}@example.test`, password: 'correct horse battery staple', displayName: 'Note' } })
  expect(r.status()).toBe(201)
  await page.request.patch('/api/v1/me', { data: { settings: { onboarded: true } } })
  await page.goto('/')
  await page.getByRole('button', { name: /Add a note/ }).click()
  await page.getByRole('dialog').getByRole('textbox', { name: 'Note' }).fill('Dinner out with the team')
  await page.getByRole('dialog').getByRole('button', { name: 'Save' }).click()
  await expect(page.getByRole('button', { name: /Dinner out with the team/ })).toBeVisible()
  await page.reload()
  await expect(page.getByRole('button', { name: /Dinner out with the team/ })).toBeVisible()
})
