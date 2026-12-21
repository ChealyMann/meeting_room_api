import { expect, test, type Page } from '@playwright/test'

// Runs without the real API: every /api/v1 call gets a fake answer.
const ME = {
  id: 1,
  name_en: 'Sok Dara',
  email: 'dara@company.com',
  roles: [{ code: 'ADMIN', name_en: 'Admin', name_kh: 'អ្នកគ្រប់គ្រង' }],
  must_change_password: false,
  avatar_url: null,
  updated_at: '2026-10-01T00:00:00Z',
}
const stamps = { created_at: '2026-10-01T00:00:00Z', updated_at: '2026-10-01T00:00:00Z' }
const ROOM = {
  id: 12,
  name_en: 'Mekong Room with a fairly long English name',
  name_kh: 'បន្ទប់មេគង្គដែលមានឈ្មោះវែង',
  is_private: false,
  location: { id: 3, name_en: 'Head Office', name_kh: 'ការិយាល័យកណ្តាល' },
  province: { code: 'PP', name_en: 'Phnom Penh', name_kh: 'ភ្នំពេញ' },
  building: { id: 2, name_en: 'Techo Building', name_kh: 'អគារតេជោ', short_name: null },
  floor: { id: 5, floor_label: '3rd floor' },
  capacity: 20,
  category: { id: 1, name_en: 'Meeting Room', name_kh: 'បន្ទប់ប្រជុំ' },
  owner: null,
  map_query: null,
}
const PACKAGES = Array.from({ length: 20 }, (_, i) => ({
  id: 3 + i,
  name: `Catering package with a long name number ${i + 1}`,
  description: 'Coffee, tea, water and a small cake for every person in the meeting room',
  sort_order: i,
  is_active: i % 4 !== 0,
  version: 1,
  ...stamps,
}))
const BOOKINGS = Array.from({ length: 20 }, (_, i) => ({
  id: 100 + i,
  reference_code: `NBC-26-${String(10000 + i)}`,
  room: ROOM,
  meeting_title: `Quarterly budget and planning review number ${i + 1}`,
  meeting_type: 'EXTERNAL_WITH_GOVERNOR',
  route: 'R1',
  status: 'PENDING_PROTOCOL',
  display_status: 'PENDING_PROTOCOL',
  requester: { id: 4, name_en: 'Sokunthea Chanthavong', name_kh: 'សុគន្ធា' },
  first_session: { id: 1, date: '2026-11-10', start_time: '09:00', end_time: '10:30' },
  session_count: 3,
  attendees: 10,
  has_catering: true,
  has_it: true,
  created_at: '2026-11-03T02:00:00Z',
  version: 1,
}))
const DETAIL = {
  ...BOOKINGS[0],
  status: 'CONFIRMED',
  display_status: 'CONFIRMED',
  requester_info: { name_en: 'Sokunthea Chanthavong', staff_id: 'NBC0042', email: 'sokunthea.chanthavong@nbc.gov.kh' },
  meeting_purpose: 'A long purpose that explains the meeting in more than one line of text for the panel',
  private_justification: null,
  participant_emails: ['a.very.long.email.address.for.a.participant@nbc.gov.kh'],
  sessions: [{ id: 1, date: '2026-11-10', start_time: '09:00', end_time: '10:30' }],
  last_end: { date: '2026-11-10', time: '10:30' },
  catering: null,
  it: null,
  reviews: [],
  rejection: null,
  cancelled_at: null,
  cancel_reason: null,
  updated_at: '2026-11-03T02:00:00Z',
}
const ORDERS = Array.from({ length: 12 }, (_, i) => ({
  booking_id: 100 + i,
  reference_code: `NBC-26-${String(10000 + i)}`,
  booking_status: 'CONFIRMED',
  room: ROOM,
  meeting_title: `Quarterly budget and planning review number ${i + 1}`,
  delivery_date: '2026-11-04',
  delivery_time: '12:00',
  packages: [
    { id: 1, name: 'Coffee break' },
    { id: 2, name: 'Lunch box with a long name' },
  ],
  remarks: 'No pork, two vegetarian meals, and please bring extra water bottles',
  approver_notes: 'Approved for the governor visit',
}))

async function signedIn(page: Page, path: string) {
  await page.addInitScript(() => sessionStorage.setItem('nbc.admin.refresh', 'R0'))
  await page.route('**/api/v1/**', (route) => {
    const url = new URL(route.request().url())
    if (url.pathname === '/api/v1/auth/refresh') {
      return route.fulfill({ json: { access_token: 'A1', refresh_token: 'R1', token_type: 'bearer' } })
    }
    if (url.pathname === '/api/v1/me') return route.fulfill({ json: ME })
    if (url.pathname === '/api/v1/catering-packages') return route.fulfill({ json: { items: PACKAGES, page: 1, size: 20, total: 57 } })
    if (url.pathname === '/api/v1/bookings') return route.fulfill({ json: { items: BOOKINGS, page: 1, size: 20, total: 57 } })
    if (url.pathname === '/api/v1/admin/bookings/100/actions') {
      return route.fulfill({ json: { cancel: true, approve: true, reject: true, stage: 'OWNER' } })
    }
    if (url.pathname === '/api/v1/bookings/100/door-pass') {
      return route.fulfill({ json: { passcode: 'NBC-54248', expires_at: '2026-11-02T04:00:00Z', expired: true } })
    }
    if (url.pathname === '/api/v1/bookings/100') return route.fulfill({ json: DETAIL })
    if (url.pathname === '/api/v1/protocol/catering') return route.fulfill({ json: { items: ORDERS, total: ORDERS.length } })
    if (url.pathname === '/api/v1/provinces') return route.fulfill({ json: { items: [ROOM.province], total: 1 } })
    return route.fulfill({ json: { items: [], page: 1, size: 20, total: 0 } })
  })
  await page.goto(path)
}

const sideways = (page: Page) => page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)

for (const [path, rows] of [
  ['/catering-packages', 20],
  ['/bookings', 20],
  ['/food-list?date=2026-11-04', 12],
] as const) {
  for (const width of [1366, 900, 390]) {
    test(`${path} at ${width}px: no sideways page scroll`, async ({ page }) => {
      await page.setViewportSize({ width, height: 800 })
      await signedIn(page, path)

      await expect(page.locator('tbody tr')).toHaveCount(rows)
      expect(await sideways(page)).toBe(0)
    })
  }
}

test('the booking panel fits a phone without sideways scroll', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 800 })
  await signedIn(page, '/bookings?id=100')

  const panel = page.getByRole('dialog')
  await expect(panel).toContainText('NBC0042')
  expect(await panel.evaluate((el) => el.scrollWidth - el.clientWidth)).toBe(0)
  expect(await sideways(page)).toBe(0)
})

for (const width of [1366, 390]) {
  test(`the door pass shows in full on one row at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 800 })
    await signedIn(page, '/bookings?id=100')
    const panel = page.getByRole('dialog')

    await panel.getByRole('button', { name: 'More actions' }).click()
    await panel.getByRole('menuitem', { name: 'Show door pass' }).click()
    const row = panel.locator('.pass')
    await expect(row.locator('.pass-code')).toHaveText('NBC-54248')
    await expect(row).toContainText('Expired')

    expect(await row.evaluate((el) => el.scrollWidth - el.clientWidth)).toBe(0)
    const tops = await row.locator(':scope > *').evaluateAll((all) => all.map((el) => Math.round(el.getBoundingClientRect().top + el.getBoundingClientRect().height / 2)))
    expect(Math.max(...tops) - Math.min(...tops)).toBeLessThanOrEqual(2)
  })
}

for (const width of [1366, 900]) {
  test(`the panel foot is one row: Reject, Approve and the ⋯ menu, at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 800 })
    await signedIn(page, '/bookings?id=100')
    const panel = page.getByRole('dialog')
    await expect(panel).toContainText('NBC0042')
    await panel.evaluate((el) => Promise.all(el.getAnimations().map((a) => a.finished)))

    const tops = await panel.locator('.panel-foot-row button').evaluateAll((all) => all.map((b) => Math.round(b.getBoundingClientRect().top)))
    expect(tops).toHaveLength(3)
    expect(new Set(tops).size).toBe(1)
    await page.screenshot({ path: `test-results/booking-panel-${width}.png` })
  })
}

for (const width of [1366, 900, 390]) {
  test(`the Admin action buttons stay inside the panel and the confirm pops up at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 800 })
    await signedIn(page, '/bookings?id=100')
    const panel = page.getByRole('dialog')
    await expect(panel).toContainText('NBC0042')
    // Measure after the panel has slid in.
    await panel.evaluate((el) => Promise.all(el.getAnimations().map((a) => a.finished)))
    const box = (await panel.boundingBox())!
    // Buttons pushed out to the left add no page scroll, so check each one against the panel.
    for (const name of ['Reject', 'Approve', 'More actions']) {
      const button = panel.locator('.panel-foot').getByRole('button', { name, exact: true })
      await expect(button).toBeVisible()
      const b = (await button.boundingBox())!
      expect(b.x).toBeGreaterThanOrEqual(box.x)
      expect(b.x + b.width).toBeLessThanOrEqual(box.x + box.width)
    }

    await panel.getByRole('button', { name: 'More actions' }).click()
    const menu = panel.getByRole('menu')
    await expect(menu).toHaveCSS('opacity', '1')
    const m = (await menu.boundingBox())!
    expect(m.x).toBeGreaterThanOrEqual(box.x)
    expect(m.y).toBeGreaterThanOrEqual(0)
    await page.screenshot({ path: `test-results/booking-panel-menu-${width}.png` })
    await panel.getByRole('menuitem', { name: 'Cancel booking' }).click()
    const dialog = page.getByRole('alertdialog')
    await expect(dialog).toContainText('Cancel this booking?')
    await expect(dialog).toContainText('NBC-26-10000')
    await expect(dialog.locator('textarea')).toBeFocused()
    const d = (await dialog.boundingBox())!
    expect(d.x).toBeGreaterThanOrEqual(0)
    expect(d.x + d.width).toBeLessThanOrEqual(width)
    expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBe(0)

    await page.keyboard.press('Escape')
    await expect(dialog).toHaveCount(0)
    await expect(panel).toBeVisible()

    await panel.locator('.panel-foot').getByRole('button', { name: 'Approve' }).click()
    await expect(page.getByRole('alertdialog')).toContainText('You act for the room owner.')
  })
}

for (const width of [1366, 390]) {
  test(`the History tab fits at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 })
    // A private room the Admin approved for the owner, then cancelled.
    const detail = {
      ...DETAIL,
      route: 'R2',
      has_it: false,
      status: 'CANCELLED',
      display_status: 'CANCELLED',
      reviews: [
        { stage: 'PROTOCOL', decision: 'APPROVED', reviewer: { id: 9, name_en: 'Chan Sophea' }, notes: 'Looks fine.', reviewed_at: '2026-11-04T01:36:00Z', by_admin: false },
        { stage: 'OWNER', decision: 'APPROVED', reviewer: { id: 3, name_en: 'Mann Chealy' }, notes: null, reviewed_at: '2026-11-05T00:49:00Z', by_admin: true },
      ],
      cancelled_at: '2026-11-05T00:49:00Z',
      cancel_reason: null,
      cancelled_by: { id: 3, name_en: 'Mann Chealy' },
    }
    await signedIn(page, '/bookings?id=100')
    // Added after signedIn's catch-all, so this answer wins; reload to use it.
    await page.route('**/api/v1/bookings/100', (route) => route.fulfill({ json: detail }))
    await page.reload()
    const panel = page.getByRole('dialog')
    await panel.getByRole('tab', { name: 'History' }).click()

    await expect(panel.locator('.step-progress li')).toHaveCount(5)
    await expect(panel.locator('.timeline li')).toHaveCount(5)
    expect(await panel.evaluate((el) => el.scrollWidth - el.clientWidth)).toBe(0)
    expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBe(0)
    await panel.evaluate((el) => Promise.all(el.getAnimations().map((a) => a.finished)))
  })
}

for (const width of [1366, 390]) {
  test(`the date picker is a 7-day grid that fits at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 800 })
    await signedIn(page, '/bookings')
    await page.locator('#filter-from').click()
    const pop = page.locator('.date-picker .pop')
    await expect(pop).toBeVisible()
    await pop.evaluate((el) => Promise.all(el.getAnimations().map((a) => a.finished)))

    // Seven equal columns: every day cell as wide as the first, spread over the pop-up.
    const cells = await pop.locator('.day').evaluateAll((els) => els.map((el) => el.getBoundingClientRect().width))
    expect(cells).toHaveLength(42)
    expect(Math.max(...cells) - Math.min(...cells)).toBeLessThan(1)
    const box = (await pop.boundingBox())!
    expect(cells[0]! * 7).toBeGreaterThan(box.width * 0.8)
    const heads = await pop.locator('th').evaluateAll((els) => els.map((el) => el.getBoundingClientRect().width))
    expect(Math.min(...heads)).toBeGreaterThan(24)
    expect(box.x).toBeGreaterThanOrEqual(0)
    expect(box.x + box.width).toBeLessThanOrEqual(width)
    expect(box.y + box.height).toBeLessThanOrEqual(800)
  })
}
