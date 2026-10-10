// The critical user flows, end to end, against a production build with mock providers:
// register/sign in, targets, search+log, barcode scan+log, meal photo+confirm, supplement,
// totals and charts. No paid keys and no external AI service are needed.
import { expect, test, type Page } from '@playwright/test'
import sharp from 'sharp'

test.describe.configure({ mode: 'serial' })

const email = `e2e-${Date.now()}@example.test`
const password = 'correct horse battery staple'
let page: Page

test.beforeAll(async ({ browser }) => {
  page = await browser.newPage()
})
test.afterAll(async () => page.close())

async function todayEnergy(): Promise<string> {
  await page.goto('/')
  const eaten = page.getByText('eaten', { exact: true }).locator('xpath=following-sibling::dd[1]')
  await expect(eaten).toBeVisible()
  return (await eaten.textContent()) ?? ''
}

test('1. register, sign out and sign in', async () => {
  await page.goto('/')
  await expect(page).toHaveURL(/\/login/)
  await page.getByRole('link', { name: 'Create account' }).click()
  await page.getByLabel('Your name').fill('E2E Tester')
  await page.getByLabel('Email').fill(email)
  await page.getByLabel('Password').fill(password)
  await page.getByRole('button', { name: 'Create account' }).click()
  await expect(page).toHaveURL(/\/settings/)
  await page.getByRole('button', { name: 'Sign out', exact: true }).click()
  await expect(page).toHaveURL(/\/login/)
  await page.getByLabel('Email').fill(email)
  await page.getByLabel('Password').fill(password)
  await page.getByRole('button', { name: 'Sign in' }).click()
  await expect(page.getByRole('heading', { name: 'Today' })).toBeVisible()
})

test('2. set nutrition targets', async () => {
  await page.goto('/settings')
  await page.getByLabel('Energy (kcal)').fill('2500')
  await page.getByLabel('Protein (g)').fill('160')
  await page.locator('#targets').getByRole('button', { name: 'Save' }).click()
  await expect(page.getByRole('status').filter({ hasText: 'Saved' })).toBeVisible()
  await page.goto('/')
  await expect(page.getByText('2,500 kcal')).toBeVisible()
  await expect(page.getByText('/ 160 g')).toBeVisible()
})

test('3. search for a food and log a serving', async () => {
  await page.goto('/add?meal=breakfast')
  await page.getByPlaceholder('Search foods and brands').fill('oats rolled')
  await page.locator('button.lrow', { hasText: 'Oats' }).first().click()
  const dialog = page.getByRole('dialog')
  await expect(dialog.getByText('Nutrition · for this amount')).toBeVisible()
  await dialog.getByLabel('Amount', { exact: true }).fill('80')
  await dialog.getByLabel('Unit', { exact: true }).selectOption('g')
  await expect(dialog.getByText('303 kcal').first()).toBeVisible() // 379 kcal/100 g
  await dialog.getByRole('button', { name: 'Add to diary' }).click()
  await page.goto('/')
  await expect(page.locator('section[aria-label="Breakfast"]').getByText('Oats', { exact: false })).toBeVisible()
  expect(await todayEnergy()).toContain('303')
})

test('4. scan a barcode with the camera and log the product', async () => {
  await page.goto('/scan?meal=snacks')
  // the fake camera shows EAN-13 3017620422003; the mock Open Food Facts server knows it
  const dialog = page.getByRole('dialog')
  await expect(dialog.getByRole('heading', { name: 'Nutella' })).toBeVisible({ timeout: 30_000 })
  await expect(dialog.getByText('Open Food Facts', { exact: false }).first()).toBeVisible()
  await expect(dialog.getByText('ODbL-1.0', { exact: false })).toBeVisible()
  await dialog.getByLabel('Amount', { exact: true }).fill('15')
  await dialog.getByLabel('Unit', { exact: true }).selectOption('g')
  await dialog.getByRole('button', { name: 'Add to diary' }).click()
  await page.goto('/')
  await expect(page.locator('section[aria-label="Snacks"]').getByText('Nutella').first()).toBeVisible()
})

test('4b. an unknown barcode offers manual entry and contribution', async () => {
  await page.goto('/scan')
  // the fake camera finds Nutella first; close that and type a code instead
  await expect(page.getByRole('dialog')).toBeVisible({ timeout: 30_000 })
  await page.keyboard.press('Escape')
  await expect(page.getByRole('dialog')).toBeHidden()
  await page.getByLabel('Type the barcode').fill('4006381333931')
  await page.getByRole('button', { name: 'Look up' }).click()
  await expect(page.getByText('No product found for 4006381333931.')).toBeVisible()
  await expect(page.getByRole('link', { name: 'Add a missing product' })).toBeVisible()
})

test('5. photograph a meal and confirm the AI estimate', async () => {
  await page.goto('/photo?meal=lunch')
  // any real photo will do: the mock provider returns a fixed answer
  const jpeg = await sharp({ create: { width: 640, height: 480, channels: 3, background: '#c8a060' } }).jpeg().toBuffer()
  await page.getByTestId('photo-input').setInputFiles({ name: 'meal.jpg', mimeType: 'image/jpeg', buffer: jpeg })
  await expect(page.getByText('These are estimates.', { exact: false })).toBeVisible()
  await expect(page.getByRole('region', { name: 'rolled oats' })).toBeVisible()
  // nothing is saved before confirming
  await page.goto('/')
  await expect(page.locator('section[aria-label="Lunch"]').getByText('Empty')).toBeVisible()
  await page.goBack()
  await page.getByTestId('photo-input').setInputFiles({ name: 'meal.jpg', mimeType: 'image/jpeg', buffer: jpeg })
  const banana = page.getByRole('region', { name: 'banana' })
  await banana.getByLabel('grams (estimate)').fill('130')
  await page.getByRole('button', { name: /Save 2 items/ }).click()
  await expect(page.getByRole('heading', { name: 'Today' })).toBeVisible()
  const lunch = page.locator('section[aria-label="Lunch"]')
  await expect(lunch.getByText('estimated').first()).toBeVisible()
  await expect(lunch.locator('button.lrow')).toHaveCount(2)
})

test('6. log a supplement', async () => {
  await page.goto('/supplements')
  await page.getByRole('button', { name: 'Find a product' }).first().click()
  await page.getByPlaceholder('Search supplements').fill('creatine')
  await page.getByRole('dialog').locator('button.lrow', { hasText: 'Creatine' }).first().click()
  const sheet = page.getByRole('dialog')
  await expect(sheet.getByText('Per serving', { exact: false })).toBeVisible()
  await sheet.getByRole('button', { name: 'Log intake' }).click()
  await expect(page.getByRole('status').filter({ hasText: 'Taken' })).toBeVisible()
  await expect(page.getByText(/Creatine/).first()).toBeVisible()
})

test('7. daily totals and historical charts', async () => {
  const energy = await todayEnergy()
  expect(Number(energy.replace(/[^\d]/g, ''))).toBeGreaterThan(303)
  await page.goto('/insights')
  await page.getByRole('radio', { name: '7 days' }).click()
  await expect(page.getByRole('img', { name: 'Calories' })).toBeVisible()
  await expect(page.getByRole('img', { name: 'Macros' })).toBeVisible()
  await page.getByText('Show as table').first().click()
  await expect(page.getByRole('table').first()).toContainText('kcal')
})
