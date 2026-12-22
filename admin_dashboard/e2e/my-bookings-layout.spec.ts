import { expect, test, type Page } from '@playwright/test'

// My bookings on a phone (owner picks, 21 Dec 2026), with every /api/v1 call answered here (no
// real API) and long worst-case text: nothing goes sideways, the page itself is one screen (only
// the list scrolls) and long text is cut on the card. The first booking is the Next meeting card.
const me = {
  id: 5,
  name_en: 'Sok Dara',
  email: 'sok.dara@nbc.gov.kh',
  roles: [{ code: 'STAFF', name_en: 'Staff', name_kh: 'Staff' }],
  must_change_password: false,
  avatar_url: null,
  updated_at: '2026-10-01T00:00:00Z',
}
const day = (offset: number) => {
  const d = new Date(Date.now() + 7 * 3600_000)
  d.setUTCDate(d.getUTCDate() + offset)
  return d.toISOString().slice(0, 10)
}
const LONG = 'Quarterly planning workshop for the payment systems department with all branch heads and guests'
const booking = (id: number, offset: number, status: string, long = false) => {
  const s = { id: id * 10, date: day(offset), start_time: '14:00', end_time: '15:30' }
  return {
    id,
    reference_code: `NBC-26-00${id}`,
    room: {
      id: 12,
      name_en: long ? 'Tonle Sap Board Room with a very long English name' : 'Mekong Room',
      name_kh: 'បន្ទប់',
      is_private: long,
      location: { id: 1, name_en: 'NBC', name_kh: 'x' },
      province: { code: 'PP', name_en: 'Phnom Penh', name_kh: 'x' },
      building: { id: 2, name_en: 'Building A', name_kh: 'x', short_name: 'A' },
      floor: { id: 4, floor_label: 'Floor 2' },
      capacity: 20,
      category: { id: 1, name_en: 'Meeting Room', name_kh: 'x' },
      owner: null,
      map_query: null,
    },
    meeting_title: long ? LONG : `Meeting ${id}`,
    meeting_type: 'INTERNAL',
    route: 'R1',
    status,
    display_status: status,
    requester: { id: 5, name_en: 'Sok Dara', name_kh: 'x' },
    first_session: s,
    next_session: s,
    session_count: long ? 20 : 1,
    attendees: 8,
    has_catering: long,
    has_it: long,
    created_at: new Date(Date.now() - 86400_000).toISOString(),
    version: 1,
  }
}
const MINE = Array.from({ length: 10 }, (_, i) => booking(i + 1, i + 1, i % 2 ? 'PENDING_OWNER' : 'CONFIRMED', i % 3 === 0))

async function open(page: Page) {
  await page.addInitScript(() => sessionStorage.setItem('nbc.admin.refresh', 'R0'))
  await page.route('**/api/v1/**', (route) => {
    const url = new URL(route.request().url())
    if (url.pathname === '/api/v1/auth/refresh') return route.fulfill({ json: { access_token: 'A1', refresh_token: 'R1', token_type: 'bearer' } })
    if (url.pathname === '/api/v1/me') return route.fulfill({ json: me })
    if (url.pathname === '/api/v1/bookings/mine') return route.fulfill({ json: { items: MINE, page: 1, size: 100, total: MINE.length } })
    return route.fulfill({ json: { items: [], page: 1, size: 100, total: 0 } })
  })
  await page.goto('/my-bookings')
  await expect(page.locator('.next-card')).toHaveCount(1)
  await expect(page.locator('.mb-line')).toHaveCount(9)
}

test.use({ hasTouch: true, isMobile: true })

for (const width of [390, 320]) {
  test(`at ${width}px the page is one screen, nothing goes sideways, and long text stays inside its card`, async ({ page }) => {
    await page.setViewportSize({ width, height: 700 })
    await open(page)
    const sizes = await page.evaluate(() => ({
      sideways: document.documentElement.scrollWidth - innerWidth,
      taller: document.documentElement.scrollHeight - innerHeight,
    }))
    expect(sizes.sideways).toBeLessThanOrEqual(0)
    expect(sizes.taller).toBeLessThanOrEqual(0)

    // The long title is cut at two lines, and every line of a card stays inside the card.
    const card = page.locator('.mb-line .card', { hasText: 'Quarterly planning' }).first()
    const box = (await card.boundingBox())!
    const title = (await card.locator('.title').boundingBox())!
    expect(title.height).toBeLessThanOrEqual(16 * 1.35 * 2 + 2)
    for (const part of ['.state', '.title', '.room']) {
      const b = (await card.locator(part).boundingBox())!
      expect(b.x + b.width, part).toBeLessThanOrEqual(box.x + box.width)
    }
    // The time column has one width, so the thin line sits in the same place on every card.
    const lines = await page.locator('.mb-line .line').evaluateAll((els) => els.map((e) => Math.round(e.getBoundingClientRect().left)))
    expect(new Set(lines).size).toBe(1)
    // The next meeting card: its title, facts and buttons stay inside it too.
    const next = (await page.locator('.next-card').boundingBox())!
    for (const part of ['.next-title', '.next-facts', '.next-actions']) {
      const b = (await page.locator(`.next-card ${part}`).boundingBox())!
      expect(b.x + b.width, part).toBeLessThanOrEqual(next.x + next.width)
    }
  })
}
