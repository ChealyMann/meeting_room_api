import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createMemoryHistory, createRouter, type Router } from 'vue-router'

import { NAV_GROUPS } from '../../layouts/nav'
import { useSessionStore } from '../../stores/session'
import { choosePicker, pickerOptions } from '../../test-utils/picker'
import { bookingDetail, bookingItem, building, roomItem } from '../../test-utils/staff'
import { useToast } from '../../composables/useToast'
import RoomAvailabilityView from '../RoomAvailabilityView.vue'

enableAutoUnmount(afterEach)

// Now: Wed 4 Nov 2026, 10:20 in Phnom Penh. Two Phnom Penh rooms and one in Siem Reap.
const ROOMS = [
  roomItem(12, 'Mekong Room', { start_time: '07:30', end_time: '18:00', building: building(1, 'Head office') }),
  roomItem(13, 'Board Room', { start_time: '08:00', end_time: '17:00', is_private: true, building: building(2, 'Annex') }),
  roomItem(99, 'Siem Reap Room', { province: { code: 'SIEM_REAP', name_en: 'Siem Reap', name_kh: 'x' } }),
]
const item = (booking: number, start: string, end: string, title: string, status: string, extra: Record<string, unknown> = {}) => ({
  date: '2026-11-04',
  start_time: start,
  end_time: end,
  booking_id: booking,
  reference_code: `NBC-26-${booking}`,
  title,
  requester_name: 'Sok Dara',
  status,
  is_masked: false,
  can_open: true,
  is_mine: false,
  ...extra,
})
let day: Record<number, unknown[]>
const calls: string[] = []
const bodies: string[] = []
const DETAILS: Record<number, unknown> = {
  70: bookingDetail(bookingItem(70, 'Budget review', 'CONFIRMED', '2026-11-04', { room: { ...bookingItem(70, 'x', 'CONFIRMED', '2026-11-04').room, id: 12 } })),
  71: bookingDetail(bookingItem(71, 'Risk review', 'PENDING_PROTOCOL', '2026-11-04', { room: { ...bookingItem(71, 'x', 'PENDING_PROTOCOL', '2026-11-04').room, id: 13 } })),
}

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } })
}

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(new Date('2026-11-04T03:20:00Z'))
  setActivePinia(createPinia())
  const session = useSessionStore()
  session.accessToken = 'A1'
  session.user = { id: 5, name_en: 'Chan Sophea', roles: [{ code: 'PROTOCOL' }], province: { code: 'PHNOM_PENH', name_en: 'Phnom Penh', name_kh: 'x' } } as never
  calls.length = 0
  bodies.length = 0
  localStorage.clear()
  day = {
    12: [item(70, '11:00', '12:30', 'Budget review', 'CONFIRMED')],
    13: [item(71, '14:00', '16:00', 'Risk review', 'PENDING_PROTOCOL')],
  }
  vi.stubGlobal(
    'fetch',
    vi.fn<typeof fetch>(async (input, init) => {
      const url = new URL(String(input))
      calls.push(`${init?.method && init.method !== 'GET' ? `${init.method} ` : ''}${url.pathname}${url.search}`)
      if (init?.body) bodies.push(String(init.body))
      const one = /^\/api\/v1\/bookings\/(\d+)$/.exec(url.pathname)
      if (one && DETAILS[Number(one[1])]) return json(DETAILS[Number(one[1])])
      if (one) return json({ error: { code: 'NOT_FOUND', message: 'Booking not found.', fields: {} } }, 404)
      if (/^\/api\/v1\/protocol\/bookings\/71\/(approve|reject)$/.test(url.pathname)) return json({ ...(DETAILS[71] as object), status: 'CONFIRMED' })
      if (url.pathname === '/api/v1/rooms') {
        // As the API does: the Admin gets every room, anyone else the rooms of their province.
        const me = useSessionStore()
        const mine = me.isAdmin ? ROOMS : ROOMS.filter((r) => r.province.code === me.user?.province?.code)
        return json({ items: mine, page: 1, size: 100, total: mine.length })
      }
      if (url.pathname === '/api/v1/room-schedule') {
        const ids = (url.searchParams.get('room_ids') ?? '').split(',').map(Number)
        const items = ids.map((id) => ({ room_id: id, items: day[id] ?? [] }))
        return json({ items, total: items.length })
      }
      return json({ items: [], page: 1, size: 20, total: 0 })
    }),
  )
})
afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
  document.body.innerHTML = ''
})

async function mountAt(path: string) {
  const router: Router = createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: '/room-availability', name: 'room-availability', component: RoomAvailabilityView },
      { path: '/bookings', name: 'bookings', component: { template: '<div />' } },
      { path: '/', name: 'home', component: { template: '<div />' } },
    ],
  })
  await router.push(path)
  const wrapper = mount(RoomAvailabilityView, { global: { plugins: [router] }, attachTo: document.body })
  await flushPromises()
  return { wrapper, router }
}
/** The text on a picker's button (our dropdown, SearchPicker). */
const pickerText = (id: string) => document.getElementById(id)?.textContent?.trim() ?? ''
/** Types in the list search (it waits 300ms after the last key). */
async function search(w: Awaited<ReturnType<typeof mountAt>>['wrapper'], text: string) {
  await w.get('.search input').setValue(text)
  await new Promise((done) => setTimeout(done, 350))
  await flushPromises()
}
const rowIds = (w: Awaited<ReturnType<typeof mountAt>>['wrapper']) => w.findAll('[data-room]').map((r) => Number(r.attributes('data-room')))
const status = (w: Awaited<ReturnType<typeof mountAt>>['wrapper'], id: number) => w.get(`[data-room="${id}"] .status`).text()
const statusHead = (w: Awaited<ReturnType<typeof mountAt>>['wrapper']) => w.findAll('.trow.head [role="columnheader"]')[1]!.text()
/** Shows the rooms Free at hides (the line under the table, or the empty state's button). */
async function showAll(w: Awaited<ReturnType<typeof mountAt>>['wrapper']) {
  await w.get('button.show-all').trigger('click')
  await flushPromises()
}

describe('RoomAvailabilityView', () => {
  it('shows only rooms of my province, and asks for their day in one call', async () => {
    const { wrapper } = await mountAt('/room-availability?date=2026-11-04')

    expect(wrapper.get('h1').text()).toBe('Room availability')
    expect(rowIds(wrapper).sort()).toEqual([12, 13])
    expect(calls).toContain('/api/v1/room-schedule?date=2026-11-04&room_ids=12%2C13')
  })

  it('draws each booking on the lane: booked or waiting', async () => {
    const { wrapper } = await mountAt('/room-availability')

    const budget = wrapper.get('[data-room="12"] .block')
    expect(budget.text()).toContain('Budget review')
    expect(budget.text()).toContain('11:00–12:30')
    expect(budget.classes()).toContain('booked')
    expect(wrapper.get('[data-room="13"] .block').classes()).toContain('waiting')
  })

  it('Free at Now shows only the rooms free now; one line under the table shows the rest', async () => {
    day[12] = [item(70, '09:00', '10:30', 'Budget review', 'CONFIRMED')] // in use at 10:20
    const { wrapper } = await mountAt('/room-availability')

    expect(pickerText('free-at')).toBe('Now')
    expect(statusHead(wrapper)).toBe('Now')
    expect(rowIds(wrapper)).toEqual([13])
    expect(status(wrapper, 13)).toBe('Free until 14:00')
    expect(wrapper.get('.more span').text()).toBe('1 room is not free now')
    expect(wrapper.get('.more button').text()).toBe('Show them')
    expect(wrapper.findAll('.timeline .now-line')).toHaveLength(1)

    await showAll(wrapper)
    expect(rowIds(wrapper)).toEqual([13, 12]) // at the bottom, with why
    expect(status(wrapper, 12)).toBe('Booked until 10:30')
    expect(wrapper.get('.more button').text()).toBe('Hide them')
    await showAll(wrapper)
    expect(rowIds(wrapper)).toEqual([13])
  })

  it('Free at 14:00 shows the rooms free at 14:00; another time hides the rest again', async () => {
    const { wrapper } = await mountAt('/room-availability')

    await choosePicker('free-at', '14:00')
    expect(statusHead(wrapper)).toBe('At 14:00')
    expect(rowIds(wrapper)).toEqual([12]) // Board Room waits for approval 14:00–16:00
    // Never "the rest of the day": the room's own closing time (owner, 17 Nov 2026).
    expect(status(wrapper, 12)).toBe('Free until 18:00')
    expect(wrapper.get('.more').text()).toContain('1 room is not free at 14:00')
    await showAll(wrapper)
    expect(status(wrapper, 13)).toBe('Waiting approval until 16:00')

    await choosePicker('free-at', '15:00')
    expect(rowIds(wrapper)).toEqual([12])
  })

  it('when no room is free then, says so and offers every room', async () => {
    vi.setSystemTime(new Date('2026-11-04T11:30:00Z')) // 18:30: both rooms closed
    const { wrapper } = await mountAt('/room-availability')

    expect(rowIds(wrapper)).toEqual([])
    expect(wrapper.text()).toContain('No room is free now.')
    await showAll(wrapper)
    expect(rowIds(wrapper).sort()).toEqual([12, 13])
  })

  it('filters by search; Clear filters resets the search and Free at, and keeps the building', async () => {
    const { wrapper } = await mountAt('/room-availability')

    expect(document.getElementById('room-kind')).toBeNull() // calmer: no kind filter or column
    await search(wrapper, 'board')
    expect(rowIds(wrapper)).toEqual([13])
    await choosePicker('room-building', 'Annex')
    await choosePicker('free-at', '14:00')

    await wrapper.get('button.clear-filters').trigger('click')
    await flushPromises()
    expect(wrapper.get<HTMLInputElement>('.search input').element.value).toBe('')
    expect(pickerText('free-at')).toBe('Now')
    expect(pickerText('room-building')).toBe('Annex') // the building is where you work, not a filter
    expect(wrapper.find('button.clear-filters').exists()).toBe(false)
  })

  it('remembers the building picked, and asks only for its rooms (option A, owner 17 Nov 2026)', async () => {
    const first = await mountAt('/room-availability')
    await choosePicker('room-building', 'Annex')
    expect(rowIds(first.wrapper)).toEqual([13])
    expect(calls.at(-1)).toBe('/api/v1/room-schedule?date=2026-11-04&room_ids=13')
    expect(first.wrapper.get('[data-room="13"] .sub').text()).not.toContain('Annex') // said once, in the picker
    first.wrapper.unmount()

    calls.length = 0
    const again = await mountAt('/room-availability')
    expect(pickerText('room-building')).toBe('Annex')
    expect(rowIds(again.wrapper)).toEqual([13])
    expect(calls.filter((c) => c.startsWith('/api/v1/room-schedule'))).toEqual(['/api/v1/room-schedule?date=2026-11-04&room_ids=13'])
  })

  it('a remembered building that is gone falls back to All buildings', async () => {
    localStorage.setItem('nbc.admin.roomBuilding', 'Old annex')
    const { wrapper } = await mountAt('/room-availability')
    expect(pickerText('room-building')).toBe('All buildings')
    expect(rowIds(wrapper).sort()).toEqual([12, 13])
  })

  it('All buildings: a heading per building says how many rooms are free in it', async () => {
    day[12] = [item(70, '09:00', '10:30', 'Budget review', 'CONFIRMED')] // Head office: in use at 10:20
    const { wrapper } = await mountAt('/room-availability')

    const heads = () => wrapper.findAll('.group').map((g) => g.text())
    expect(heads()).toEqual(['Annex1 free now', 'Head officenone free now'])
    expect(wrapper.get('.group b').text()).toBe('Annex')
    expect(wrapper.get('[data-room="13"] .sub').text()).not.toContain('Annex')
    await showAll(wrapper)
    expect(rowIds(wrapper)).toEqual([13, 12]) // each room under its building's heading
    await choosePicker('free-at', 'Any time')
    expect(heads()).toEqual(['Annex1 room', 'Head office1 room'])
  })

  it('asks for the day of at most 200 rooms per call', async () => {
    const many = Array.from({ length: 250 }, (_, i) => roomItem(1000 + i, `Room ${i}`))
    ROOMS.push(...many)
    try {
      await mountAt('/room-availability')
      const asked = calls.filter((c) => c.startsWith('/api/v1/room-schedule')).map((c) => new URL(`http://x${c}`).searchParams.get('room_ids')!.split(',').length)
      expect(asked).toEqual([200, 52])
    } finally {
      ROOMS.splice(3)
    }
  })

  it('another day has no Now line, and Free at starts at Any time', async () => {
    const { wrapper } = await mountAt('/room-availability?date=2026-11-05')

    expect(wrapper.find('.timeline .now-line').exists()).toBe(false)
    expect(pickerText('free-at')).toBe('Any time')
    expect(statusHead(wrapper)).toBe('Day')
    expect(status(wrapper, 12)).toBe('1 booking')
  })

  it('hover shows the title, times, booker and who it waits for', async () => {
    const { wrapper } = await mountAt('/room-availability')
    const block = wrapper.get('[data-booking="71"]')

    await block.trigger('mouseenter')
    const tip = () => document.body.querySelector('[role="tooltip"]')
    expect(tip()?.textContent).toContain('Risk review')
    expect(tip()?.textContent).toContain('14:00–16:00')
    expect(tip()?.textContent).toContain('Sok Dara')
    expect(tip()?.textContent).toContain('Waiting for Protocol')
    await block.trigger('mouseleave')
    expect(tip()).toBeNull()
    await block.trigger('focus')
    expect(tip()?.textContent).toContain('Risk review')
  })

  it('a waiting booking opens the To review panel and can be approved', async () => {
    const { wrapper, router } = await mountAt('/room-availability')
    await wrapper.get('[data-booking="71"]').trigger('click')
    await flushPromises()

    expect(router.currentRoute.value.query.booking).toBe('71')
    const panel = document.body.querySelector('.review-panel')?.closest('[role="dialog"]') as HTMLElement
    expect(panel.querySelector('h2')?.textContent).toBe('Risk review')
    ;[...panel.querySelectorAll('button')].find((b) => b.textContent?.trim() === 'Approve')!.click()
    await flushPromises()
    const dialog = document.body.querySelector('.action-dialog') as HTMLElement
    expect(dialog.textContent).toContain('Approve this booking?')
    ;(dialog.querySelector('button.confirm') as HTMLButtonElement).click()
    await flushPromises()

    expect(calls).toContain('POST /api/v1/protocol/bookings/71/approve')
    expect(bodies.at(-1)).toBe(JSON.stringify({ notes: null, version: 3 }))
    expect(useToast().toasts.value.map((t) => t.title)).toContain('NBC-26-71 approved')
    expect(document.body.querySelector('.action-dialog')).toBeNull()
    expect(router.currentRoute.value.query.booking).toBeUndefined()
    expect(calls.filter((c) => c.startsWith('/api/v1/room-schedule')).length).toBeGreaterThan(1)
  })

  it('reject needs a reason of at least 5 characters', async () => {
    const { wrapper } = await mountAt('/room-availability?booking=71')
    await flushPromises()
    const panel = document.body.querySelector('.review-panel')?.closest('[role="dialog"]') as HTMLElement
    ;[...panel.querySelectorAll('button')].find((b) => b.textContent?.trim() === 'Reject')!.click()
    await flushPromises()
    const dialog = () => document.body.querySelector('.action-dialog') as HTMLElement
    const confirm = () => dialog().querySelector('button.confirm') as HTMLButtonElement
    const box = dialog().querySelector('textarea')!
    box.value = 'Room'
    box.dispatchEvent(new Event('input'))
    await flushPromises()
    expect(confirm().disabled).toBe(true)
    box.value = 'Room closed'
    box.dispatchEvent(new Event('input'))
    await flushPromises()
    confirm().click()
    await flushPromises()

    expect(calls).toContain('POST /api/v1/protocol/bookings/71/reject')
    expect(bodies.at(-1)).toBe(JSON.stringify({ reason: 'Room closed', version: 3 }))
    expect(wrapper.exists()).toBe(true)
  })

  it('a booked booking opens the Bookings drawer, with no Approve', async () => {
    const { wrapper } = await mountAt('/room-availability')
    await wrapper.get('[data-booking="70"]').trigger('click')
    await flushPromises()

    const drawer = document.body.querySelector('[role="dialog"]') as HTMLElement
    expect(drawer.querySelector('h2')?.textContent).toBe('Budget review')
    expect(document.body.querySelector('.review-panel')).toBeNull()
    expect([...drawer.querySelectorAll('button')].some((b) => b.textContent?.trim() === 'Approve')).toBe(false)
  })

  it('a masked booking shows Private booking and does not open', async () => {
    day[13] = [item(0, '14:00', '16:00', 'Private booking', 'CONFIRMED', { booking_id: null, reference_code: null, requester_name: null, is_masked: true, can_open: false })]
    const { wrapper, router } = await mountAt('/room-availability')
    const block = wrapper.get('[data-room="13"] .block')

    expect(block.text()).toContain('Private booking')
    expect(block.classes()).toContain('masked')
    expect(block.attributes('aria-disabled')).toBe('true')
    await block.trigger('mouseenter')
    expect(document.body.querySelector('[role="tooltip"]')?.textContent).not.toContain('Sok Dara')
    await block.trigger('click')
    expect(router.currentRoute.value.query.booking).toBeUndefined()
  })

  it("greys out each room's own closed hours, with round ends (the old colors, owner 17 Nov 2026)", async () => {
    const { wrapper } = await mountAt('/room-availability')

    // Board Room opens 08:00–17:00: closed 07:00–08:00 and 17:00–18:00. Mekong Room 07:30–18:00.
    const closed = (id: number) => wrapper.findAll(`[data-room="${id}"] .closed`).map((c) => c.attributes('style'))
    expect(closed(13)).toEqual([
      'left: 0%; width: 9.090909090909092%; border-radius: 8px 0 0 8px;',
      'left: 90.9090909090909%; width: 9.090909090909093%; border-radius: 0 8px 8px 0;',
    ])
    expect(closed(12)).toHaveLength(1)
    expect(wrapper.get('[data-room="13"] .lane').attributes('title')).toBe('Open 08:00–17:00')
    expect(wrapper.find('.track').exists()).toBe(false)
  })

  it('hatches the past today, and fades bookings that have ended', async () => {
    day[12] = [item(70, '09:00', '10:00', 'Budget review', 'CONFIRMED')]
    const { wrapper } = await mountAt('/room-availability') // 10:20
    expect(wrapper.get('[data-room="13"] .past').attributes('style')).toBe(`width: ${(200 / 660) * 100}%;`)
    expect(wrapper.get('[data-booking="70"]').classes()).toContain('done')
    expect(wrapper.get('[data-booking="71"]').classes()).not.toContain('done')
  })

  it('the legend says what each color means; Past only today', async () => {
    const today = await mountAt('/room-availability')
    expect(today.wrapper.findAll('.legend > span').map((l) => l.text())).toEqual(['Free', 'Booked', 'Waiting for approval', 'Closed', 'Past'])
    today.wrapper.unmount()
    const other = await mountAt('/room-availability?date=2026-11-05')
    expect(other.wrapper.findAll('.legend > span').map((l) => l.text())).toEqual(['Free', 'Booked', 'Waiting for approval', 'Closed'])
    expect(other.wrapper.find('.past').exists()).toBe(false)
  })

  it('hides the hour labels the Now tag would cover', async () => {
    const { wrapper } = await mountAt('/room-availability') // 10:20
    const hours = wrapper.findAll('.hours > .hour').map((h) => h.text())
    expect(hours).not.toContain('10:00') // the tag sits on 10:20
    expect(hours).toContain('11:00')
    expect(hours).toContain('09:00')
  })

  it('at 16:23 the Now tag would touch 17:00, so 17:00 hides too', async () => {
    vi.setSystemTime(new Date('2026-11-04T09:23:00Z')) // 16:23
    const { wrapper } = await mountAt('/room-availability')
    const hours = wrapper.findAll('.hours > .hour').map((h) => h.text())
    expect(hours).not.toContain('17:00')
    expect(hours).toContain('15:00')
  })

  it('a free room says Free until its closing time today, and Free all day on another day', async () => {
    day[13] = []
    const today = await mountAt('/room-availability')
    expect(status(today.wrapper, 13)).toBe('Free until 17:00')
    today.wrapper.unmount()
    const other = await mountAt('/room-availability?date=2026-11-05')
    expect(status(other.wrapper, 13)).toBe('Free all day')
  })

  it('after closing time each room says so', async () => {
    vi.setSystemTime(new Date('2026-11-04T11:30:00Z')) // 18:30 in Phnom Penh
    day[12] = []
    day[13] = []
    const { wrapper } = await mountAt('/room-availability')
    await showAll(wrapper)
    expect([status(wrapper, 12), status(wrapper, 13)]).toEqual(['Closed after 18:00', 'Closed after 17:00'])
  })

  it('has no note or guide on top: just the day and the rooms (owner, 17 Nov 2026)', async () => {
    const { wrapper } = await mountAt('/room-availability')
    expect(wrapper.find('.page-note').exists()).toBe(false)
    expect(wrapper.find('.guide').exists()).toBe(false)
    expect(wrapper.find('.show-guide').exists()).toBe(false)
  })

  it("a closed room's status is words, never a grey closed block (owner bug, 17 Nov 2026)", async () => {
    vi.setSystemTime(new Date('2026-11-04T11:30:00Z')) // 18:30: both rooms closed
    const { wrapper } = await mountAt('/room-availability')
    await showAll(wrapper)

    const statuses = wrapper.findAll('.status')
    expect(statuses.map((s) => s.classes())).toEqual([
      ['status', 's-closed'],
      ['status', 's-closed'],
    ])
    // Every grey closed block sits on a day bar.
    expect(wrapper.findAll('.closed').every((c) => c.element.parentElement?.classList.contains('lane'))).toBe(true)
  })

  it('names each room in Khmer only; search still finds the English name', async () => {
    const { wrapper } = await mountAt('/room-availability')

    expect(wrapper.get('[data-room="13"] .names strong').text()).toBe('បន្ទប់') // the test rooms' Khmer name
    expect(wrapper.get('[data-room="13"] .names').text()).not.toContain('Board Room')
    await search(wrapper, 'board')
    expect(rowIds(wrapper)).toEqual([13])
  })

  it('moves between days with one small group in the filter row: arrows, the date, and Today on other days', async () => {
    const { wrapper, router } = await mountAt('/room-availability')

    expect(wrapper.find('.filters.days').exists()).toBe(false) // no row of day buttons (owner, 17 Nov 2026)
    const nav = wrapper.get('.row-filters .day-nav')
    expect(nav.find('#rooms-day').exists()).toBe(true)
    expect(nav.find('button.today').exists()).toBe(false)

    await nav.get('button[aria-label="Next day"]').trigger('click')
    await flushPromises()
    expect(router.currentRoute.value.query.date).toBe('2026-11-05')
    await wrapper.get('.day-nav button[aria-label="Previous day"]').trigger('click')
    await flushPromises()
    expect(router.currentRoute.value.query.date).toBeUndefined()

    await router.push('/room-availability?date=2026-11-06')
    await flushPromises()
    await wrapper.get('.day-nav button.today').trigger('click')
    await flushPromises()
    expect(router.currentRoute.value.query.date).toBeUndefined()
  })

  it('today, Free at offers only Now and the times still to come', async () => {
    await mountAt('/room-availability')
    const options = await pickerOptions('free-at')
    expect(options.slice(0, 3)).toEqual(['Any time', 'Now', '10:30'])
    expect(options).not.toContain('10:00')
  })

  it('keeps a picked Free at time after the clock passes it', async () => {
    vi.useFakeTimers({ toFake: ['Date', 'setInterval', 'clearInterval'] })
    vi.setSystemTime(new Date('2026-11-04T03:20:00Z')) // 10:20
    await mountAt('/room-availability')
    await choosePicker('free-at', '10:30')

    vi.setSystemTime(new Date('2026-11-04T03:40:00Z')) // 10:40
    vi.advanceTimersByTime(20_000)
    await flushPromises()
    expect(pickerText('free-at')).toBe('10:30')
  })

  it('is in the Daily group of the sidebar after Food list, for Admin, Protocol and Staff', () => {
    const daily = NAV_GROUPS.find((g) => g.title === 'Daily')!
    const routes = daily.items.map((i) => i.route)
    expect(routes.indexOf('room-availability')).toBe(routes.indexOf('food-list') + 1)
    const entry = daily.items.find((i) => i.route === 'room-availability')!
    expect([entry.label, entry.roles]).toEqual(['Room availability', ['ADMIN', 'PROTOCOL', 'STAFF']])
  })
})

// Staff see the page too (owner, 21 Dec 2026), to find a room free now or later.
describe('RoomAvailabilityView for Staff', () => {
  function asStaff(roles = ['STAFF']) {
    useSessionStore().user = { id: 8, name_en: 'Keo Dara', roles: roles.map((code) => ({ code })), province: { code: 'PHNOM_PENH', name_en: 'Phnom Penh', name_kh: 'x' } } as never
  }
  async function mountStaffAt(path: string) {
    const router: Router = createRouter({
      history: createMemoryHistory(),
      routes: [
        { path: '/room-availability', name: 'room-availability', component: RoomAvailabilityView },
        { path: '/my-bookings', name: 'my-bookings', component: { template: '<div />' } },
        { path: '/', name: 'home', component: { template: '<div />' } },
      ],
    })
    await router.push(path)
    const wrapper = mount(RoomAvailabilityView, { global: { plugins: [router] }, attachTo: document.body })
    await flushPromises()
    return { wrapper, router }
  }
  const bookingReads = () => calls.filter((c) => /^\/api\/v1\/bookings\/\d+$/.test(c))

  it('shows Staff only the rooms they can book; the Protocol still sees every active room', async () => {
    ROOMS[1] = { ...ROOMS[1]!, is_bookable: false } // its building is closed
    try {
      asStaff()
      const staff = await mountStaffAt('/room-availability?date=2026-11-04')
      expect(rowIds(staff.wrapper)).toEqual([12])
      staff.wrapper.unmount()

      asStaff(['PROTOCOL', 'STAFF'])
      const protocol = await mountStaffAt('/room-availability?date=2026-11-04')
      expect(rowIds(protocol.wrapper).sort()).toEqual([12, 13])
    } finally {
      ROOMS[1] = { ...ROOMS[1]!, is_bookable: true }
    }
  })

  it("a tap on someone else's booking shows its card and opens nothing", async () => {
    asStaff()
    day[12] = [item(70, '11:00', '12:30', 'Budget review', 'CONFIRMED', { can_open: false })]
    const { wrapper, router } = await mountStaffAt('/room-availability?date=2026-11-04')

    const block = wrapper.get('[data-room="12"] .block')
    expect(block.attributes('aria-disabled')).toBe('true')
    await block.trigger('click')
    await flushPromises()
    expect(document.getElementById('room-tip')?.textContent).toContain('Budget review')
    expect(document.getElementById('room-tip')?.textContent).toContain('Sok Dara')
    expect(router.currentRoute.value.query.booking).toBeUndefined()
    expect(bookingReads()).toEqual([])
    expect(document.querySelector('[role="dialog"]')).toBeNull()
  })

  it('a tap on my own booking opens it in My bookings', async () => {
    asStaff()
    day[12] = [item(70, '11:00', '12:30', 'Budget review', 'CONFIRMED', { is_mine: true })]
    const { wrapper, router } = await mountStaffAt('/room-availability?date=2026-11-04')

    await wrapper.get('[data-room="12"] .block').trigger('click')
    await flushPromises()
    expect(router.currentRoute.value.name).toBe('my-bookings')
    expect(router.currentRoute.value.query.booking).toBe('70')
  })

  it('a room owner who is also Staff opens a booking of their room here, read only', async () => {
    asStaff(['ROOM_OWNER', 'STAFF'])
    const { wrapper } = await mountStaffAt('/room-availability?date=2026-11-04')

    await wrapper.get('[data-room="12"] .block').trigger('click')
    await flushPromises()
    expect(bookingReads()).toEqual(['/api/v1/bookings/70'])
    expect(document.querySelector('[role="dialog"]')?.textContent).toContain('Budget review')
    expect([...document.querySelectorAll('[role="dialog"] button')].map((b) => b.textContent?.trim())).not.toContain('Approve')
  })

  it("a link to a booking I may not open says so, and closes", async () => {
    asStaff()
    const { router } = await mountStaffAt('/room-availability?date=2026-11-04&booking=555')

    expect(useToast().toasts.value.map((t) => t.title)).toContain("You can't open this booking")
    expect(router.currentRoute.value.query.booking).toBeUndefined()
    expect(document.querySelector('[role="dialog"]')).toBeNull()
  })
})

describe('RoomAvailabilityView on a phone (DESIGN.md "Phone")', () => {
  beforeEach(() => {
    vi.stubGlobal('matchMedia', (query: string) => ({ matches: query === '(max-width: 760px)', addEventListener() {}, removeEventListener() {} }))
  })
  const tabWords = (w: Awaited<ReturnType<typeof mountAt>>['wrapper']) => w.findAll('[role="tab"]').map((t) => t.text().trim())
  const radio = (name: string) => [...document.querySelectorAll<HTMLButtonElement>('.bottom-sheet [role="radio"]')].find((b) => b.textContent?.trim() === name)!

  it('has one row of round controls, the day row and the tabs, like Find a room', async () => {
    const { wrapper } = await mountAt('/room-availability?date=2026-11-05')

    expect(wrapper.find('.row-filters').exists()).toBe(false)
    expect(wrapper.find('.phone-bar [aria-label="Filters"]').exists()).toBe(true)
    expect(wrapper.find('.phone-bar .refresh').exists()).toBe(true)
    expect(wrapper.find('.page-head .refresh').exists()).toBe(false)
    // Another day, Any time: Free (all day), Booked, and All is open.
    expect(tabWords(wrapper)).toEqual([expect.stringMatching(/^Free\d$/), expect.stringMatching(/^Booked\d$/), 'All2'])
    expect(wrapper.get('[role="tab"][aria-selected="true"]').text()).toBe('All2')

    await wrapper.get('.back-today').trigger('click')
    await flushPromises()
    // Today: Free now is open, and only the rooms free now show.
    expect(tabWords(wrapper)[0]).toMatch(/^Free now\d$/)
    expect(wrapper.get('[role="tab"][aria-selected="true"]').attributes('data-tab')).toBe('free')
    expect(wrapper.find('.back-today').exists()).toBe(false)
    expect(wrapper.find('.more').exists()).toBe(false)
  })

  it('the tabs show the free rooms, the busy ones, or all; an empty tab says so', async () => {
    const { wrapper } = await mountAt('/room-availability')

    await wrapper.get('.phone-bar [aria-label="Filters"]').trigger('click')
    await flushPromises()
    radio('14:00').click()
    await flushPromises()
    expect(tabWords(wrapper)).toEqual(['Free at 14:001', 'Busy1', 'All2'])
    expect(rowIds(wrapper)).toEqual([12]) // Board Room waits for approval 14:00–16:00

    await wrapper.get('[data-tab="busy"]').trigger('click')
    expect(rowIds(wrapper)).toEqual([13])
    await wrapper.get('[data-tab="all"]').trigger('click')
    expect(rowIds(wrapper)).toEqual([12, 13])
    expect(wrapper.find('.tab-empty').exists()).toBe(false)
  })

  it('the colour key is behind an i button, not at the end of the page', async () => {
    const { wrapper } = await mountAt('/room-availability')

    expect(wrapper.find('.legend').exists()).toBe(false)
    await wrapper.get('.tab-row [aria-label="What the colours mean"]').trigger('click')
    await flushPromises()
    const words = [...document.querySelectorAll('.bottom-sheet .key-list b')].map((b) => b.textContent)
    expect(words).toEqual(['Free', 'Booked', 'Waiting for approval', 'Closed', 'Past', 'Now'])
  })

  it('each room card has its own hours, and its status an icon, never a dot', async () => {
    const { wrapper } = await mountAt('/room-availability?date=2026-11-05')

    expect(wrapper.findAll('[data-room] .row-hours')).toHaveLength(2)
    expect(wrapper.find('[data-room] .status svg').exists()).toBe(true)
    expect(wrapper.find('[data-room] .status i').exists()).toBe(false)
  })

  it('Free at is in the Filters sheet; the button counts it, and Clear sets it back', async () => {
    const { wrapper } = await mountAt('/room-availability')

    await wrapper.get('.phone-bar [aria-label="Filters"]').trigger('click')
    await flushPromises()
    expect(radio('Now').getAttribute('aria-checked')).toBe('true')
    radio('14:00').click()
    await flushPromises()
    expect(rowIds(wrapper)).toEqual([12]) // Board Room waits for approval 14:00–16:00
    expect(wrapper.find('.phone-bar [aria-label="Filters, 1 set"]').exists()).toBe(true)
    expect(document.querySelector('.sheet-show')?.textContent).toBe('Show 2 rooms')

    ;(document.querySelector('.sheet-clear') as HTMLButtonElement).click()
    await flushPromises()
    expect(radio('Now').getAttribute('aria-checked')).toBe('true')
    expect(wrapper.find('.phone-bar [aria-label="Filters"]').exists()).toBe(true)
  })
})
