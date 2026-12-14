import { expect, test, type Page } from '@playwright/test'

// Book a room on a phone (owner pick B, 9 Dec 2026), every /api/v1 call answered here (no real
// API): on every step the page is one screen and the bar with Next is on it, and the time picked
// in step 1 is still there after the other steps (it was lost once).
const PP = { code: 'PP', name_en: 'Phnom Penh', name_kh: 'ភ្នំពេញ' }
const me = { id: 41, name_en: 'Sok Dara', email: 'sok.dara@nbc.gov.kh', roles: [{ code: 'STAFF', name_en: 'Staff', name_kh: 'Staff' }], province: PP, must_change_password: false, avatar_url: null, updated_at: '2026-10-01T00:00:00Z' }
const ROOM = {
  id: 1, name_en: 'Mekong Room', name_kh: 'បន្ទប់មេគង្គ', short_desc: null, description: 'Bright room.', capacity: 40, size_sqm: 60, start_time: '07:00', end_time: '18:00',
  category: { id: 1, name_en: 'Meeting room', name_kh: 'x' }, floor: { id: 1, floor_label: 'Floor 2' }, building: { id: 2, name_en: 'Building A', name_kh: 'x' },
  location: { id: 3, name_en: 'Head Office', name_kh: 'x' }, province: PP, owner: null, cover_photo: null, photo_count: 0, is_active: true, is_bookable: true, is_private: false,
  photos: [], equipment: [], created_at: '', updated_at: '',
}
const svc = (id: number, name: string, extra: Record<string, unknown> = {}) => ({ id, name, name_en: name, name_kh: name, description: null, is_active: true, icon: null, sort_order: id, created_at: '', updated_at: '', ...extra })
const FOODS = [svc(1, 'Coffee break', { meal_time: 'BREAK' }), svc(2, 'Lunch box', { meal_time: 'LUNCH' }), svc(3, 'Breakfast set', { meal_time: 'BREAKFAST' })]
const ITS = [svc(11, 'Projector setup'), svc(12, 'Video call'), svc(13, 'Wireless microphones')]
const day = (offset: number) => {
  const d = new Date(Date.now() + 7 * 3600_000)
  d.setUTCDate(d.getUTCDate() + offset)
  return d.toISOString().slice(0, 10)
}

async function open(page: Page, path: string) {
  await page.addInitScript(() => sessionStorage.setItem('nbc.admin.refresh', 'R0'))
  await page.route('**/api/v1/**', (route) => {
    const p = new URL(route.request().url()).pathname
    if (p === '/api/v1/auth/refresh') return route.fulfill({ json: { access_token: 'A1', refresh_token: 'R1', token_type: 'bearer' } })
    if (p === '/api/v1/me') return route.fulfill({ json: me })
    if (p === '/api/v1/rooms/1') return route.fulfill({ json: ROOM })
    if (p === '/api/v1/rooms/1/schedule') return route.fulfill({ json: { items: [], total: 0 } })
    if (p === '/api/v1/catering-packages') return route.fulfill({ json: { items: FOODS, page: 1, size: 100, total: 3 } })
    if (p === '/api/v1/it-services') return route.fulfill({ json: { items: ITS, page: 1, size: 100, total: 3 } })
    if (p.includes('check')) return route.fulfill({ json: { problem: null, steps: [] } })
    return route.fulfill({ json: { items: [], page: 1, size: 100, total: 0 } })
  })
  await page.goto(path)
  await expect(page.locator('.ph-bar')).toBeVisible()
}

test.use({ viewport: { width: 390, height: 700 }, hasTouch: true, isMobile: true })

const barOnScreen = async (page: Page) => {
  const bar = (await page.locator('.ph-bar').boundingBox())!
  expect(bar.y + bar.height).toBeCloseTo(700, 0)
  expect(await page.evaluate(() => document.documentElement.scrollHeight - innerHeight)).toBeLessThanOrEqual(0)
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0)
  await expect(page.locator('.ph-next')).toBeVisible()
}

test('on a phone every step keeps Next on screen, and the picked time stays', async ({ page }) => {
  await open(page, `/book/1?date=${day(1)}&start=09:00&end=10:30`)
  await expect(page.locator('.tp-times button[aria-checked="true"]')).toHaveText('09:00')
  await expect(page.locator('.ph-sum b')).toHaveText('09:00–10:30 · 1 h 30')
  await barOnScreen(page)
  await page.locator('.ph-next').click()
  await expect(page.locator('.ph-step-line b')).toHaveText('Meeting details')
  await barOnScreen(page)
  await page.locator('input').first().fill('Budget review')
  await page.locator('.ph-next').click()
  await expect(page.locator('.ph-step-line b')).toHaveText('Food & IT')
  await expect(page.locator('.ph-sum span')).toContainText('09:00–10:30')
  await barOnScreen(page)
  await page.locator('.ph-next').click()
  await expect(page.locator('.ph-step-line b')).toHaveText('Review')
  await expect(page.locator('.ph-next')).toHaveText('Send request')
  await barOnScreen(page)
})

test('the One day / Several days switch opens the week table and comes back', async ({ page }) => {
  await open(page, `/book/1?date=${day(1)}&start=09:00&end=10:30`)
  await page.getByRole('radio', { name: 'Several days' }).click()
  await expect(page.locator('.week-nav')).toBeVisible()
  await page.getByRole('radio', { name: 'One day' }).click()
  await expect(page.locator('.tp-times')).toBeVisible()
  await barOnScreen(page)
})
