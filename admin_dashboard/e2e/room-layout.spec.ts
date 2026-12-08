import { expect, test } from '@playwright/test'

// A room on a phone (owner pick A, 8 Dec 2026), every /api/v1 call answered here (no real API).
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
const photo = (id: number) => ({ id, room_id: 1, url: `/media/p${id}.png`, thumbnail_url: `/media/p${id}.png`, sort_order: id, created_at: '', updated_at: '' })
const ROOM = {
  id: 1,
  name_en: 'Mekong Room',
  name_kh: 'បន្ទប់មេគង្គ',
  short_desc: null,
  description: 'Bright room with a long table, a big screen and a view of the river.',
  capacity: 40,
  size_sqm: 60,
  start_time: '07:00',
  end_time: '22:00',
  category: { id: 1, name_en: 'Meeting room', name_kh: 'x' },
  floor: { id: 1, floor_label: 'Floor 2' },
  building: { id: 2, name_en: 'Building A', name_kh: 'x' },
  location: { id: 3, name_en: 'Head Office', name_kh: 'x' },
  province: PP,
  owner: { id: 9, name_en: 'Chan Sophea', name_kh: 'x' },
  cover_photo: null,
  photo_count: 3,
  is_active: true,
  is_bookable: true,
  is_private: false,
  photos: [photo(1), photo(2), photo(3)],
  equipment: ['Projector', 'TV screen', 'Video call', 'Microphones', 'Whiteboard'].map((name, i) => ({ id: i + 1, name, icon: null, sort_order: i, is_active: true, created_at: '', updated_at: '' })),
  created_at: '',
  updated_at: '',
}
// A 1×1 PNG for each photo.
const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mN8/5+hHgAHggJ/PchI7wAAAABJRU5ErkJggg==', 'base64')

test.use({ viewport: { width: 390, height: 664 }, hasTouch: true, isMobile: true })

test('on a phone the page is one screen, the book bar stays at the bottom and nothing ends under it', async ({ page }) => {
  await page.addInitScript(() => sessionStorage.setItem('nbc.admin.refresh', 'R0'))
  await page.route('**/media/**', (r) => r.fulfill({ body: PNG, contentType: 'image/png' }))
  await page.route('**/api/v1/**', (route) => {
    const p = new URL(route.request().url()).pathname
    if (p === '/api/v1/auth/refresh') return route.fulfill({ json: { access_token: 'A1', refresh_token: 'R1', token_type: 'bearer' } })
    if (p === '/api/v1/me') return route.fulfill({ json: me })
    if (p === '/api/v1/rooms/1') return route.fulfill({ json: ROOM })
    return route.fulfill({ json: { items: [], page: 1, size: 100, total: 0 } })
  })
  await page.goto('/find-room/1')
  await expect(page.locator('.bar-book')).toBeVisible()
  await expect(page.getByRole('button', { name: 'Back to Find a room' })).toBeVisible()

  // Only the page's own area scrolls; the document is one screen, so the top bar never leaves.
  expect(await page.evaluate(() => document.documentElement.scrollHeight - window.innerHeight)).toBeLessThanOrEqual(0)

  // At the end, the last line of "Good to know" sits above the bar.
  await page.locator('.st-page').evaluate((el) => el.scrollTo(0, el.scrollHeight))
  const lastRow = await page.locator('.know > div').last().boundingBox()
  const bar = await page.locator('.book-bar').boundingBox()
  expect(lastRow!.y + lastRow!.height).toBeLessThanOrEqual(bar!.y)
  expect(bar!.y + bar!.height).toBeCloseTo(664, 0)

  // Book a time opens the sheet, above the bar.
  await page.locator('.bar-book').click()
  await expect(page.locator('.bottom-sheet')).toBeVisible()
  await expect(page.locator('.bottom-sheet .sheet-go')).toHaveText('Pick a start time')
})
