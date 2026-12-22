import { expect, test } from '@playwright/test'

import { openGroup } from './rail'

import { pick } from './picker'

// Needs the API running (run.bat) and an Admin whose password is already changed.
const email = process.env.E2E_ADMIN_EMAIL
const password = process.env.E2E_ADMIN_PASSWORD

// eslint-disable-next-line playwright/no-skipped-test -- skipped on purpose when no account is given
test.skip(!email || !password, 'Set E2E_ADMIN_EMAIL and E2E_ADMIN_PASSWORD to run this test.')

test('add an office, a building and a floor, then make the office inactive and active again', async ({ page }) => {
  const stamp = Date.now()
  const office = `E2E Office ${stamp}`
  const building = `E2E Building ${stamp}`
  const floor = `E2E Floor ${stamp}`
  const panel = page.getByRole('dialog')

  await page.goto('/sign-in')
  await page.getByLabel('Email').fill(email!)
  await page.getByLabel('Password', { exact: true }).fill(password!)
  await page.getByRole('button', { name: 'Sign in' }).click()
  await expect(page.locator('main .count')).toBeVisible()

  await openGroup(page, 'Places')
  await page.getByRole('link', { name: 'Sites', exact: true }).click()
  await page.getByRole('button', { name: 'New site' }).first().click()
  await panel.locator('#name_kh').fill(`ការិយាល័យ ${stamp}`)
  await panel.locator('#name_en').fill(office)
  await pick(page, 'province', { first: true })
  await panel.getByRole('button', { name: 'Create site' }).click()
  await expect(page.getByRole('status')).toContainText(`${office} saved`)
  await page.getByPlaceholder('Search name or address').fill(office)
  await expect(page.locator('tbody tr')).toHaveCount(1)

  await openGroup(page, 'Places')
  await page.getByRole('link', { name: 'Buildings' }).click()
  await page.getByRole('button', { name: 'New building' }).first().click()
  await pick(page, 'location_id', office)
  await panel.locator('#name_kh').fill(`អគារ ${stamp}`)
  await panel.locator('#name_en').fill(building)
  await panel.getByRole('button', { name: 'Create building' }).click()
  await expect(page.getByRole('status')).toContainText(`${building} saved`)

  await openGroup(page, 'Places')
  await page.getByRole('link', { name: 'Floors' }).click()
  await page.getByRole('button', { name: 'New floor' }).first().click()
  await pick(page, 'location_id', office)
  await pick(page, 'building_id', building)
  await panel.locator('#floor_label').fill(floor)
  await panel.getByRole('button', { name: 'Create floor' }).click()
  await expect(page.getByRole('status')).toContainText(`${floor} saved`)

  await openGroup(page, 'Places')
  await page.getByRole('link', { name: 'Sites', exact: true }).click()
  await page.getByRole('group', { name: 'Status' }).getByRole('button', { name: 'All' }).click()
  await page.getByPlaceholder('Search name or address').fill(office)
  await expect(page.locator('tbody tr')).toHaveCount(1)
  await page.locator('tbody tr').first().click()
  await panel.locator('.panel-foot').getByRole('switch', { name: 'Active' }).click()
  await expect(page.getByRole('alertdialog')).toContainText('No rooms are affected.')
  await page.getByRole('alertdialog').getByRole('button', { name: 'Make inactive' }).click()
  await expect(page.locator('tbody tr').first()).toContainText('Inactive')

  await page.locator('tbody tr').first().click()
  await panel.locator('.panel-foot').getByRole('switch', { name: 'Active' }).click()
  await expect(page.locator('tbody tr').first()).toContainText('Active')
})
