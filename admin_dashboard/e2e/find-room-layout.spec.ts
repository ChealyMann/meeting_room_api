import { expect, test } from '@playwright/test'

// Find a room on a phone, with every /api/v1 call answered here (no real API).
const PP = { code: 'PP', name_en: 'Phnom Penh', name_kh: 'ភ្នំពេញ' }
const me = {
  id: 41,
  name_en: 'Sok Dara',
  email: 'sok.dara@nbc.gov.kh',
  roles: [{ code: 'STAFF', name_en: 'Staff', name_kh: 'Staff' }],
  province: PP,
  must_change_password: false,
  avatar_url: null,
  updated_at: '2026-10-01T00:00:00Z',
}
const room = (id: number) => ({
  id,
  name_en: `Room ${id}`,
  name_kh: 'បន្ទប់',
  short_desc: null,
  capacity: 17,
  size_sqm: 60,
  start_time: '07:00',
  end_time: '22:00',
  category: { id: 1, name_en: 'Meeting room', name_kh: 'x' },
  floor: { id, floor_label: '1st Floor' },
  building: { id: 2, name_en: 'Building A', name_kh: 'x' },
  location: { id: 3, name_en: 'Head Office', name_kh: 'x' },
  province: PP,
  owner: null,
  cover_photo: null,
  photo_count: 0,
  is_active: true,
  is_bookable: true,
  is_private: false,
})
const ROOMS = Array.from({ length: 12 }, (_, i) => room(i + 1))

test.use({ viewport: { width: 390, height: 664 }, hasTouch: true, isMobile: true })

test('on a phone only the room list scrolls: the page itself is one screen, so the top bar stays and no space follows the last room', async ({
  page,
}) => {
  await page.addInitScript(() => sessionStorage.setItem('nbc.admin.refresh', 'R0'))
  await page.route('**/api/v1/**', (route) => {
    const path = new URL(route.request().url()).pathname
    if (path === '/api/v1/auth/refresh') return route.fulfill({ json: { access_token: 'A1', refresh_token: 'R1', token_type: 'bearer' } })
    if (path === '/api/v1/me') return route.fulfill({ json: me })
    if (path === '/api/v1/rooms') return route.fulfill({ json: { items: ROOMS, page: 1, size: 24, total: ROOMS.length } })
    if (path === '/api/v1/room-schedule') return route.fulfill({ json: { items: ROOMS.map((r) => ({ room_id: r.id, items: [] })), total: ROOMS.length } })
    return route.fulfill({ json: { items: [], page: 1, size: 100, total: 0 } })
  })
  await page.goto('/find-room')
  await expect(page.locator('.room-card')).toHaveCount(12)

  // Nothing may stick out of the list (owner's phone, 8 Dec 2026: the hidden Details buttons did,
  // so the page scrolled past the list, the top bar went, and empty space followed the last room).
  const tall = await page.evaluate(() => document.documentElement.scrollHeight - innerHeight)
  expect(tall).toBeLessThanOrEqual(0)

  // At the end of the list, the last room sits just above the page's bottom padding.
  const list = page.locator('.find-room')
  await list.evaluate((el) => el.scrollTo(0, el.scrollHeight))
  const gap = await page.evaluate(() => {
    const cards = document.querySelectorAll('.room-card')
    const last = cards[cards.length - 1]!.getBoundingClientRect().bottom
    return document.querySelector('.find-room')!.getBoundingClientRect().bottom - last
  })
  expect(gap).toBeLessThanOrEqual(48)
})
