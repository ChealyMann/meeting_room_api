import { expect, test, type Page } from '@playwright/test'

// The booking panels on a phone (look A "Ticket", 21 Dec 2026): at 390 and 320px everything stays on
// the screen, the foot's buttons (⋯ too) fit one row, a step's name never breaks inside a word, and
// the order slip's stub is one row each. Runs without the real API.
const ROOM = {
  id: 12, name_en: 'Mekong Room with a fairly long English name', name_kh: 'បន្ទប់មេគង្គដែលមានឈ្មោះវែង', is_private: true,
  location: { id: 3, name_en: 'Head Office', name_kh: 'x' }, province: { code: 'PP', name_en: 'Phnom Penh', name_kh: 'x' },
  building: { id: 2, name_en: 'Techo Building', name_kh: 'x', short_name: null }, floor: { id: 5, floor_label: '3rd floor' },
  capacity: 20, category: { id: 1, name_en: 'Meeting Room', name_kh: 'x' }, owner: { id: 7, name_en: 'Keo Vanna', name_kh: 'កែវ វណ្ណា' }, map_query: 'NBC Head Office',
}
const sessions = [
  { id: 1, date: '2026-12-24', start_time: '09:00', end_time: '10:30' },
  { id: 2, date: '2026-12-25', start_time: '09:00', end_time: '10:30' },
]
const DETAIL = {
  id: 100, reference_code: 'NBC-26-10000', room: ROOM, meeting_title: 'Quarterly budget and planning review with the Governor',
  meeting_type: 'EXTERNAL_WITH_GOVERNOR', route: 'R2', status: 'CONFIRMED', display_status: 'CONFIRMED',
  requester: { id: 4, name_en: 'Sokunthea Chanthavong', name_kh: 'សុគន្ធា', email: 'sokunthea.chanthavong@nbc.gov.kh', phone: '012 345 678' },
  first_session: sessions[0], session_count: 2, attendees: 18, has_catering: true, has_it: true, created_at: '2026-12-18T02:00:00Z', version: 1,
  requester_info: { name_en: 'Sokunthea Chanthavong', name_kh: 'សុគន្ធា', staff_id: 'NBC0042', position: 'Deputy Director', department: 'Payment Systems', division: 'Payments' },
  meeting_purpose: 'Plan the 2027 budget with the regional offices', private_justification: 'Board members attend', participant_emails: ['a@nbc.gov.kh', 'b@nbc.gov.kh'],
  sessions, last_end: { date: '2026-12-25', time: '10:30' },
  catering: { packages: [{ id: 1, name: 'Coffee break' }, { id: 2, name: 'Lunch box' }], remarks: 'Less sugar, please.', delivery_date: '2026-12-24', delivery_time: '09:00', approver_notes: 'Fine for the Governor visit.', decided_by: { id: 9, name_en: 'Chan Sophea' }, decided_at: '2026-12-19T02:00:00Z' },
  it: { items: [{ id: 3, name: 'Projector setup' }, { id: 4, name: 'Wireless microphones' }], special_requirements: 'Two microphones and a video call with Siem Reap.', status: 'ASSIGNED', technician_notes: null, staff: [{ id: 21, name_en: 'Chan Bopha', name_kh: 'x' }, { id: 22, name_en: 'Sok Pisey', name_kh: 'x' }], forwarded_at: '2026-12-19T02:00:00Z', assigned_at: '2026-12-19T03:00:00Z', ready_at: null, ready_by: null },
  reviews: [
    { stage: 'PROTOCOL', decision: 'APPROVED', reviewer: { id: 9, name_en: 'Chan Sophea' }, notes: 'Fine', reviewed_at: '2026-12-19T02:00:00Z' },
    { stage: 'OWNER', decision: 'APPROVED', reviewer: { id: 7, name_en: 'Keo Vanna' }, notes: null, reviewed_at: '2026-12-19T02:30:00Z' },
  ],
  rejection: null, cancelled_at: null, cancel_reason: null, updated_at: '2026-12-19T02:00:00Z', attachments: [], attachments_open: false,
}
const role = (code: string) => ({ id: code === 'STAFF' ? 4 : 1, name_en: 'Sok Dara', email: 'dara@nbc.gov.kh', roles: [{ code, name_en: code, name_kh: code }], province: ROOM.province, must_change_password: false, avatar_url: null, updated_at: '2026-10-01T00:00:00Z' })

async function signedIn(page: Page, code: string, path: string) {
  await page.addInitScript(() => sessionStorage.setItem('nbc.admin.refresh', 'R0'))
  await page.route('**/api/v1/**', (route) => {
    const p = new URL(route.request().url()).pathname
    if (p === '/api/v1/auth/refresh') return route.fulfill({ json: { access_token: 'A1', refresh_token: 'R1', token_type: 'bearer' } })
    if (p === '/api/v1/me') return route.fulfill({ json: role(code) })
    if (p === '/api/v1/admin/bookings/100/actions') return route.fulfill({ json: { cancel: true, approve: false, reject: false, stage: null } })
    if (p === '/api/v1/bookings/100') return route.fulfill({ json: DETAIL })
    if (p === '/api/v1/bookings' || p === '/api/v1/bookings/mine') return route.fulfill({ json: { items: [DETAIL], page: 1, size: 20, total: 1 } })
    return route.fulfill({ json: { items: [], page: 1, size: 20, total: 0 } })
  })
  await page.goto(path)
}

async function check(page: Page, width: number) {
  const panel = page.getByRole('dialog')
  await expect(panel.locator('.ticket')).toBeVisible()
  await panel.evaluate((el) => Promise.all(el.getAnimations().map((a) => a.finished)))
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0)
  expect(await panel.evaluate((el) => el.scrollWidth - el.clientWidth)).toBe(0)

  // The ticket's line ("Thursday · 1 h 30 min · in 3 days · +1 more day") wraps inside the ticket.
  const ticket = (await panel.locator('.ticket').boundingBox())!
  const rel = (await panel.locator('.ticket .rel').evaluate((el) => {
    const r = document.createRange()
    r.selectNodeContents(el)
    return Math.max(...[...r.getClientRects()].map((x) => x.right))
  }))
  expect(rel).toBeLessThanOrEqual(ticket.x + ticket.width)

  // The status at the top of the ticket is one line, inside the ticket (owner, 21 Dec 2026).
  const stat = (await panel.locator('.ticket > .stat').boundingBox())!
  expect(stat.height).toBeLessThanOrEqual(46)
  expect(stat.x + stat.width).toBeLessThanOrEqual(ticket.x + ticket.width)

  // One row of buttons, every one inside the screen, each 44px high for a finger.
  const foot = await panel.locator('.panel-foot button').evaluateAll((all) =>
    all.map((b) => { const r = b.getBoundingClientRect(); return { left: r.left, right: r.right, top: Math.round(r.top), height: r.height } }),
  )
  expect(new Set(foot.map((b) => b.top)).size).toBe(1)
  for (const b of foot) {
    expect(b.left).toBeGreaterThanOrEqual(0)
    expect(b.right).toBeLessThanOrEqual(width)
    expect(b.height).toBeGreaterThanOrEqual(44)
  }
  await expect(panel.getByRole('button', { name: 'More actions' })).toBeInViewport()

  // "Confirmed" stays one word: no name is taller than its words' lines (one per word at most).
  const names = await panel.locator('.step-progress .name').evaluateAll((all) =>
    all.map((n) => ({ words: n.textContent!.trim().split(/\s+/).length, lines: Math.round(n.getBoundingClientRect().height / parseFloat(getComputedStyle(n).lineHeight)) })),
  )
  for (const n of names) expect(n.lines).toBeLessThanOrEqual(n.words)

  // The slip's stub: one row each, the label and the value on one line.
  await panel.getByRole('tab', { name: /Food/ }).click()
  const rows = await panel.locator('.slip[data-kind="food"] .stub > div').evaluateAll((all) =>
    all.map((d) => [d.querySelector('dt')!.getBoundingClientRect().top, d.querySelector('dd')!.getBoundingClientRect().top]),
  )
  expect(rows).toHaveLength(2)
  for (const [dt, dd] of rows) expect(Math.abs(dt! - dd!)).toBeLessThanOrEqual(4)
}

test.use({ hasTouch: true, isMobile: true })
for (const width of [390, 320]) {
  test(`the Admin's booking panel fits a ${width}px phone`, async ({ page }) => {
    await page.setViewportSize({ width, height: 760 })
    await signedIn(page, 'ADMIN', '/bookings?id=100')
    await expect(page.getByRole('dialog')).toBeVisible()
    await check(page, width)
  })

  test(`the booker's booking panel fits a ${width}px phone`, async ({ page }) => {
    await page.setViewportSize({ width, height: 760 })
    await signedIn(page, 'STAFF', '/my-bookings?booking=100')
    await expect(page.getByRole('dialog')).toBeVisible()
    await check(page, width)
  })
}
