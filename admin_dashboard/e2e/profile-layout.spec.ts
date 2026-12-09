import { expect, test } from '@playwright/test'

// My profile on a phone, with every /api/v1 call answered here (no real API): the window is one
// screen (only the page scrolls), so the bottom bar stays at the bottom. The hidden file inputs of
// the photo and the signature once made the window 933px taller (owner, 9 Dec 2026).
const me = {
  id: 5,
  name_en: 'Sok Dara',
  name_kh: 'សុខ ដារា',
  staff_id: 'NBC-0042',
  email: 'sok.dara@nbc.gov.kh',
  roles: [{ code: 'STAFF', name_en: 'Staff', name_kh: 'Staff' }],
  must_change_password: false,
  avatar_url: null,
  signature_url: null,
  updated_at: '2026-10-01T00:00:00Z',
}

test.use({ viewport: { width: 390, height: 700 }, hasTouch: true, isMobile: true })

test('on a phone My profile is one screen, and the bottom bar stays at the bottom', async ({ page }) => {
  await page.addInitScript(() => sessionStorage.setItem('nbc.admin.refresh', 'R0'))
  await page.route('**/api/v1/**', (route) => {
    const url = new URL(route.request().url())
    if (url.pathname === '/api/v1/auth/refresh') return route.fulfill({ json: { access_token: 'A1', refresh_token: 'R1', token_type: 'bearer' } })
    if (url.pathname === '/api/v1/me') return route.fulfill({ json: me })
    return route.fulfill({ json: { items: [], page: 1, size: 100, total: 0 } })
  })
  await page.goto('/profile')
  await expect(page.locator('.bottom-bar')).toBeVisible()
  await expect(page.locator('input[type="file"]').first()).toBeAttached()
  const taller = await page.evaluate(() => document.documentElement.scrollHeight - innerHeight)
  expect(taller).toBeLessThanOrEqual(0)
  const bar = (await page.locator('.bottom-bar').boundingBox())!
  expect(bar.y + bar.height).toBeGreaterThanOrEqual(699)
})
