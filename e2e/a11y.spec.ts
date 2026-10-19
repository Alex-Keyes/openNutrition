// Basics a screen reader relies on: a title per screen, one heading, landmarks, also on the 404.
import { expect, test } from '@playwright/test'

test('every screen has its own title, and the 404 has a heading and a main landmark', async ({ page }) => {
  const r = await page.request.post('/api/v1/auth/register', { data: { email: `a11y-${Date.now()}@example.test`, password: 'correct horse battery staple', displayName: 'Ally' } })
  expect(r.status()).toBe(201)
  await page.request.patch('/api/v1/me', { data: { settings: { onboarded: true } } })
  for (const [path, title] of [['/stats', 'Stats'], ['/supplements', 'Supplements'], ['/settings', 'Settings'], ['/about', 'About openNutrition']]) {
    await page.goto(path)
    await expect(page).toHaveTitle(`${title} · openNutrition`)
    await expect(page.locator('h1')).toHaveCount(1)
  }
  // client-side navigation updates it too
  await page.goto('/stats')
  await page.getByRole('navigation').getByRole('link', { name: 'Foods' }).click()
  await expect(page).toHaveTitle('Foods · openNutrition')

  await page.goto('/no-such-screen')
  await expect(page.getByRole('main')).toBeVisible()
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
})
