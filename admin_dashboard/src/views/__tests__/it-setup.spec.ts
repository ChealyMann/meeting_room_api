import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createMemoryHistory, createRouter } from 'vue-router'

import { useToast } from '../../composables/useToast'
import { useSessionStore } from '../../stores/session'
import { listItem } from '../../test-utils/bookings'
import ITSetupView from '../ITSetupView.vue'

enableAutoUnmount(afterEach)

// Now: Thu 5 Nov 2026, 06:00 in Phnom Penh.
const PP = { code: 'PHNOM_PENH', name_en: 'Phnom Penh', name_kh: 'ភ្នំពេញ' }
const ROOMS = [
  {
    ...listItem(1).room,
    id: 12,
    capacity: 40,
    location: { id: 3, name_en: 'Head Office', name_kh: 'x' },
    building: { id: 2, name_en: 'Building A', name_kh: 'x' },
    floor: { id: 4, floor_label: 'Floor 2' },
    cover_photo: null,
    province: PP,
  },
]
const STAFF = [
  { id: 31, name_en: 'Chan Bopha', name_kh: 'x', is_active: true, avatar_url: null },
  { id: 32, name_en: 'Sok Pisey', name_kh: 'x', is_active: true, avatar_url: null },
]
// The picker's answer: how many setups each one already has on the asked day.
const LOAD = [0, 2]
const ticket = (id: number, setup_date: string, changes: Record<string, unknown> = {}) => ({
  id,
  status: 'RECEIVED',
  items: [
    { id: 1, name: 'Projector setup' },
    { id: 2, name: 'Microphones' },
  ],
  special_requirements: 'Two wireless microphones',
  technician_notes: null,
  staff: [],
  setup_date,
  setup_time: '07:30',
  forwarded_at: '2026-11-04T02:00:00Z',
  assigned_at: null,
  ready_at: null,
  missed: false,
  review_notes: [],
  setups: [{ session_number: 1, date: setup_date, setup_time: '07:30', start_time: '08:00', end_time: '11:00' }],
  booking: listItem(100 + id, {
    reference_code: `NBC-26-1000${id}`,
    meeting_title: `Training ${id}`,
    status: 'SETUP_IN_PROGRESS',
    display_status: 'SETUP_IN_PROGRESS',
    first_session: { id: 1, date: setup_date, start_time: '08:00', end_time: '11:00' },
    has_it: true,
  }),
  ...changes,
})
let TO_ASSIGN = [ticket(5, '2026-11-05'), ticket(6, '2026-11-06')]
let IN_PROGRESS = [ticket(7, '2026-11-06', { status: 'ASSIGNED', staff: [STAFF[1]] })]
// IT sets up before every session (owner decision, 6 Nov 2026): a 3-day training.
const setupOn = (n: number, date: string) => ({ session_number: n, date, setup_time: '07:30', start_time: '08:00', end_time: '11:00' })
const THREE = [setupOn(1, '2026-11-05'), setupOn(2, '2026-11-06'), setupOn(3, '2026-11-09')]
const DONE = [
  ticket(8, '2026-11-05', { status: 'READY', staff: [STAFF[0]], ready_at: '2026-11-05T01:00:00Z', ready_by: { id: 31, name_en: 'Chan Bopha' } }),
  ticket(9, '2026-11-04', { missed: true, status: 'ASSIGNED', staff: [STAFF[0]] }),
]
const SUMMARY = { to_assign: 2, in_progress: 1, ready_today: 1, due_today: 6, due_today_ready: 4, repeat_today: 0 }

const calls: string[] = []
const bodies: string[] = []
let summary: Record<string, number>
let files: unknown[] = []
let action: () => Response

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } })
}

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(new Date('2026-11-04T23:00:00Z'))
  setActivePinia(createPinia())
  useSessionStore().accessToken = 'A1'
  useSessionStore().user = { id: 40, roles: [{ code: 'IT_LEAD' }], province: PP } as never
  localStorage.clear()
  calls.length = 0
  bodies.length = 0
  summary = SUMMARY
  files = []
  TO_ASSIGN = [ticket(5, '2026-11-05'), ticket(6, '2026-11-06')]
  IN_PROGRESS = [ticket(7, '2026-11-06', { status: 'ASSIGNED', staff: [STAFF[1]] })]
  action = () => json(TO_ASSIGN[0])
  vi.stubGlobal(
    'fetch',
    vi.fn<typeof fetch>(async (input, init) => {
      const url = new URL(String(input))
      calls.push(`${init?.method ?? 'GET'} ${url.pathname}${url.search}`)
      if (/^\/api\/v1\/it\/tickets\/\d+\/(staff|ready)$/.test(url.pathname)) {
        bodies.push(String(init?.body))
        return action()
      }
      if (url.pathname === '/api/v1/it/tickets') {
        const state = url.searchParams.get('state')
        const items = state === 'in_progress' ? IN_PROGRESS : state === 'done' ? DONE : TO_ASSIGN
        return json({ items, page: 1, size: Number(url.searchParams.get('size')), total: items.length })
      }
      if (url.pathname === '/api/v1/it/tickets/summary') return json(summary)
      if (url.pathname === '/api/v1/it/staff') {
        const asked = url.searchParams.get('ticket_id')
        const busy = [[], [{ ticket_id: 99, room_name_en: 'Board Room', date: '2026-11-06', setup_time: '07:30', meeting_start: '08:00' }]]
        return json({
          items: STAFF.map((x, i) => ({ ...x, setups_that_day: asked ? LOAD[i] : null, busy: asked ? busy[i] : null })),
          total: STAFF.length,
        })
      }
      if (url.pathname === '/api/v1/rooms') return json({ items: ROOMS, page: 1, size: 100, total: 1 })
      const one = /^\/api\/v1\/bookings\/(\d+)$/.exec(url.pathname)
      if (one) {
        const t = [...TO_ASSIGN, ...IN_PROGRESS, ...DONE].find((x) => x.booking.id === Number(one[1]))!
        return json({
          ...t.booking,
          requester_info: { name_en: 'Sok Dara', division: 'Payments' },
          meeting_purpose: null,
          private_justification: null,
          participant_emails: [],
          sessions: (t.setups ?? []).map((s, i) => ({ id: i + 1, date: s.date, start_time: s.start_time, end_time: s.end_time })),
          last_end: { date: t.booking.first_session.date, time: '11:00' },
          catering: null,
          it: { items: t.items, special_requirements: t.special_requirements, status: t.status, staff: t.staff, forwarded_at: t.forwarded_at, assigned_at: null, ready_at: null },
          reviews: [],
          rejection: null,
          cancelled_at: null,
          cancel_reason: null,
          cancelled_by: null,
          attachments: files,
          attachments_open: true,
        })
      }
      return json({ items: [], page: 1, size: 100, total: 0 })
    }),
  )
})
afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

async function mountAt(path = '/it-setup') {
  const router = createRouter({ history: createMemoryHistory(), routes: [{ path: '/it-setup', name: 'it-setup', component: ITSetupView }] })
  await router.push(path)
  const wrapper = mount(ITSetupView, { global: { plugins: [router] }, attachTo: document.body })
  await flushPromises()
  return { wrapper, router }
}
const row = (wrapper: Awaited<ReturnType<typeof mountAt>>['wrapper'], id: number) => wrapper.get(`[data-ticket="${id}"]`)
// The row's action buttons; the booker's phone (a click copies it) is not one of them.
const buttons = (root: { findAll: (s: string) => Array<{ text: () => string }> }) => root.findAll('button:not(.copy-value)').map((b) => b.text())
const dialog = () => document.body.querySelector('.action-dialog') as HTMLElement | null
/** The Assign IT Staff pop-up (owner pick V1, 7 Dec 2026). */
const assign = () => document.body.querySelector('.assign-dialog') as HTMLElement | null
const panel = () => document.body.querySelector('.it-panel')?.closest('[role="dialog"]') as HTMLElement | null

describe('IT setup', () => {
  it('shows the day in the head: ring, line and the three tabs', async () => {
    const { wrapper } = await mountAt()
    expect(wrapper.get('h1').text()).toBe('IT setup')
    expect(wrapper.get('.today-ring').text()).toBe('4/6')
    expect(wrapper.get('.sub').text()).toBe('Today 4 of 6 setups ready · 2 to assign')
    expect(wrapper.findAll('[role="tab"]').map((t) => t.text())).toEqual(['To assign2', 'In progress1', 'Ready1'])
  })

  it('shows 0/0 light when nothing is due today', async () => {
    summary = { to_assign: 2, in_progress: 0, ready_today: 0, due_today: 0, due_today_ready: 0, repeat_today: 0 }
    const { wrapper } = await mountAt()
    expect(wrapper.get('.today-ring').classes()).toContain('empty')
    expect(wrapper.get('.sub').text()).toBe('No setups today · 2 to assign')
  })

  it('lists To assign on one page, grouped by setup day', async () => {
    const { wrapper } = await mountAt()
    expect(calls).toContain('GET /api/v1/it/tickets?state=to_assign&page=1&size=100')
    expect(wrapper.findAll('.group-head h2').map((h) => h.text())).toEqual(['Today', 'Tomorrow'])
  })

  it('shows what to set up, where and when, and Assign staff', async () => {
    const { wrapper } = await mountAt()
    const r = row(wrapper, 5)
    expect(r.text()).toContain('Training 5')
    // The meeting time leads the row; the set-up time stays in the panel.
    expect([r.get('.start').text(), r.get('.end').text(), r.get('.day').text()]).toEqual(['08:00', '11:00', 'Today'])
    expect(r.get('.ref').text()).toBe('NBC-26-10005')
    expect(r.findAll('.chk').map((c) => c.text())).toEqual(['Projector setup', 'Microphones'])
    expect(r.get('.note').attributes('title')).toBe('Two wireless microphones')
    expect(r.get('.staff').text()).toBe('No staff yet')
    expect(r.get('.state-word').text()).toContain('Starts in')
    expect(buttons(r)).toEqual(['Assign staff'])
    expect(row(wrapper, 6).get('.state-word').text()).toBe('Next: Assign staff')
    expect(row(wrapper, 6).get('.day').text()).toBe('Fri 6 Nov')
  })

  it('shows Change staff and Mark ready In progress', async () => {
    const { wrapper } = await mountAt('/it-setup?tab=in_progress')
    expect(calls).toContain('GET /api/v1/it/tickets?state=in_progress&page=1&size=100')
    expect(row(wrapper, 7).get('.staff').text()).toBe('Sok Pisey')
    expect(row(wrapper, 7).get('.state-word').text()).toBe('Next: Mark ready')
    expect(buttons(row(wrapper, 7))).toEqual(['Change', 'Mark ready'])
  })

  it('shows Ready 20 a page, newest first, with missed ones and no buttons', async () => {
    const { wrapper } = await mountAt('/it-setup?tab=ready')
    expect(calls).toContain('GET /api/v1/it/tickets?state=done&page=1&size=20')
    expect(wrapper.findAll('.group-head h2').map((h) => h.text())).toEqual(['Today · Thu 5 Nov', 'Yesterday · Wed 4 Nov'])
    expect(row(wrapper, 9).get('.state-word').text()).toBe('Missed · not marked ready')
    expect(row(wrapper, 8).get('.state-word').text()).toBe('Ready · 08:00 · by Chan Bopha') // who pressed it (owner, 3 Dec 2026)
    expect(buttons(row(wrapper, 8))).toEqual([])
    expect(buttons(row(wrapper, 9))).toEqual([])
  })

  it('assigns staff in the pop-up, with the current staff checked', async () => {
    const { wrapper } = await mountAt('/it-setup?tab=in_progress')
    await row(wrapper, 7).findAll('button').find((b) => b.text() === 'Change')!.trigger('click')
    await flushPromises()

    expect(assign()?.textContent).toContain('Assign IT Staff')
    const boxes = [...assign()!.querySelectorAll<HTMLInputElement>('input[type="checkbox"]')]
    expect(boxes.map((b) => b.checked)).toEqual([false, true])
    boxes[0]!.click()
    await flushPromises()
    assign()!.querySelector<HTMLElement>('button.confirm')!.click()
    await flushPromises()

    expect(calls).toContain('PUT /api/v1/it/tickets/7/staff')
    expect(bodies).toEqual([JSON.stringify({ user_ids: [31, 32], technician_notes: null, version: 1 })])
    expect(useToast().toasts.value.map((t) => t.title)).toContain('NBC-26-10007 staff assigned')
  })

  it('keeps Save off until someone is checked', async () => {
    const { wrapper } = await mountAt()
    await row(wrapper, 5).findAll('button').find((b) => b.text() === 'Assign staff')!.trigger('click')
    await flushPromises()
    expect(assign()!.querySelector<HTMLButtonElement>('button.confirm')!.disabled).toBe(true)
  })

  it('shows a refusal in the pop-up and reloads', async () => {
    action = () => json({ error: { code: 'INACTIVE_REFERENCE', message: 'This user is not active IT Staff.', fields: {} } }, 409)
    const { wrapper } = await mountAt()
    const before = calls.filter((c) => c.startsWith('GET /api/v1/it/tickets?')).length
    await row(wrapper, 5).findAll('button').find((b) => b.text() === 'Assign staff')!.trigger('click')
    await flushPromises()
    assign()!.querySelector<HTMLInputElement>('input[type="checkbox"]')!.click()
    await flushPromises()
    assign()!.querySelector<HTMLElement>('button.confirm')!.click()
    await flushPromises()

    expect(assign()?.textContent).toContain('This user is not active IT Staff.')
    expect(calls.filter((c) => c.startsWith('GET /api/v1/it/tickets?')).length).toBe(before + 1)
  })

  it('marks ready after a confirm with no text box', async () => {
    const { wrapper } = await mountAt('/it-setup?tab=in_progress')
    await row(wrapper, 7).findAll('button').find((b) => b.text() === 'Mark ready')!.trigger('click')
    await flushPromises()

    expect(dialog()?.textContent).toContain('Mark this setup ready?')
    expect(dialog()?.textContent).toContain('The room is ready for the meeting. The booking is already confirmed.')
    expect(dialog()!.querySelector('textarea')).toBeNull()
    dialog()!.querySelector<HTMLElement>('button.confirm')!.click()
    await flushPromises()

    expect(calls).toContain('POST /api/v1/it/tickets/7/ready')
    expect(bodies).toEqual([JSON.stringify({ version: 1 })])
  })

  it('opens a setup in the panel with IT help and Meeting, and the row buttons', async () => {
    const { wrapper } = await mountAt('/it-setup?tab=in_progress')
    await row(wrapper, 7).trigger('click')
    await flushPromises()

    expect(calls).toContain('GET /api/v1/bookings/107')
    expect(panel()?.textContent).toContain('IT help')
    expect(panel()?.textContent).toContain('Two wireless microphones')
    expect(panel()?.textContent).toContain('Meeting')
    const foot = [...(panel()?.querySelectorAll('.panel-foot button') ?? [])].map((b) => b.textContent?.trim())
    // No Close (look A, 21 Dec 2026): the X in the head closes it.
    expect(foot).toEqual(['Change staff', 'Mark ready'])
  })

  it('uses the same tabs and Food & IT card as the other pop-ups, opening on Food & IT', async () => {
    IN_PROGRESS = [ticket(7, '2026-11-06', { status: 'ASSIGNED', staff: [STAFF[1]], technician_notes: 'Bring the long cable.' })]
    const { wrapper } = await mountAt('/it-setup?tab=in_progress')
    await row(wrapper, 7).trigger('click')
    await flushPromises()

    const tabs = [...panel()!.querySelectorAll('[role="tab"]')].map((t) => t.textContent?.trim())
    expect(tabs).toEqual(['Details', 'Food & IT 2', 'History'])
    expect(panel()!.querySelector('[role="tab"][aria-selected="true"]')?.textContent?.trim()).toBe('Food & IT 2')
    // IT's slip first and lit; no food here, so the food line is a quiet one.
    const it = panel()!.querySelector('#tabpanel-services .slip[data-kind="it"]')!
    expect(it.classList).toContain('lead')
    expect(it.querySelector('h3')?.textContent).toBe('IT help')
    expect([...it.querySelectorAll('.items li')].map((li) => li.textContent?.trim())).toEqual(['Projector setup', 'Microphones'])
    expect(it.querySelector('.pill')?.textContent?.trim()).toBe('Setting up')
    expect(it.querySelector('.stub')?.textContent).toContain('Sok Pisey')
    expect([...it.querySelectorAll('.notes p')].map((p) => p.textContent)).toEqual(['Booker: Two wireless microphones', 'Sok Pisey: Bring the long cable.'])
    expect(panel()!.querySelector('#tabpanel-services')!.textContent).toContain('No food ordered.')
    expect(panel()!.querySelector('#tabpanel-history')!.textContent).toContain('Waiting for IT to be ready')
  })

  it('lists the booking files read only in the panel, and downloads one', async () => {
    files = [{ id: 5, file_name: 'room-plan.pdf', content_type: 'application/pdf', size_bytes: 9000, created_at: '2026-11-04T02:00:00Z', url: '/api/v1/bookings/107/attachments/5' }]
    URL.createObjectURL = vi.fn<typeof URL.createObjectURL>(() => 'blob:1')
    URL.revokeObjectURL = vi.fn<typeof URL.revokeObjectURL>()
    const clickSpy = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => undefined)
    const { wrapper } = await mountAt('/it-setup?tab=in_progress')
    await row(wrapper, 7).trigger('click')
    await flushPromises()

    const name = panel()!.querySelector<HTMLButtonElement>('.att-name')!
    expect(name.textContent).toBe('room-plan.pdf')
    expect(panel()!.textContent).not.toContain('Add file')
    name.click()
    await flushPromises()
    expect(calls).toContain('GET /api/v1/bookings/107/attachments/5')
    await new Promise((done) => setTimeout(done, 0)) // the download frees its URL on a timer
    clickSpy.mockRestore()
  })

  it('marks each row with its state: needs staff, staff set, ready, missed', async () => {
    const { wrapper } = await mountAt()
    expect(row(wrapper, 5).classes()).toContain('state-waiting')
    const progress = await mountAt('/it-setup?tab=in_progress')
    expect(row(progress.wrapper, 7).classes()).toContain('state-staffed')
    const done = await mountAt('/it-setup?tab=ready')
    expect(row(done.wrapper, 8).classes()).toContain('state-ready')
    expect(row(done.wrapper, 9).classes()).toContain('state-missed')
  })

  it("asks for the staff with the setup day and shows each one's other setups that day", async () => {
    const { wrapper } = await mountAt('/it-setup?tab=in_progress')
    await row(wrapper, 7).findAll('button').find((b) => b.text() === 'Change')!.trigger('click')
    await flushPromises()

    expect(calls).toContain('GET /api/v1/it/staff?ticket_id=7')
    // The staff are also asked once when the page opens, so the pop-up shows them at once and
    // keeps its height while it asks how busy they are (owner's video, 7 Dec 2026).
    expect(calls).toContain('GET /api/v1/it/staff')
    // One small pill each: free that day, or busy at the same time (before how many others).
    const cards = [...assign()!.querySelectorAll('.card')]
    expect(cards.map((c) => c.querySelector('.pill > span[aria-hidden]')?.textContent)).toEqual(['Free', 'Busy 08:00'])
    // The whole sentence for screen readers and on hover.
    expect(cards.map((c) => c.querySelector('.pill')!.getAttribute('title'))).toEqual(['Free that day', 'Busy at 08:00 · Board Room'])
    // A clash is a warning only: the person can still be picked.
    expect(cards[1]!.querySelector<HTMLInputElement>('input')!.disabled).toBe(false)
    // One line: when in crimson, then the meeting. Only the meeting time: no set-up time
    // anywhere on the IT pages (owner decision, 6 Nov 2026).
    expect(assign()!.querySelector('.when')?.textContent).toMatch(/ 08:00$/)
    expect(assign()!.querySelector('.when-line')?.textContent).toContain('Training 7')
    expect(assign()!.textContent).not.toMatch(/set up by/i)
    // The faces of the people picked, then Assign with the count.
    expect(assign()!.querySelector('.faces-label')?.textContent).toBe('Sok Pisey')
    expect(assign()!.querySelector('button.confirm')?.getAttribute('aria-label')).toBe('Assign 1 staff')
    expect(assign()!.querySelector('button.confirm .count')?.textContent).toBe('1')
  })

  it('shows the note box at once, and no search for five people or fewer', async () => {
    const { wrapper } = await mountAt()
    await row(wrapper, 5).findAll('button').find((b) => b.text() === 'Assign staff')!.trigger('click')
    await flushPromises()
    // The note box is always open (owner, 7 Dec 2026: no click to open it).
    expect(assign()!.querySelector('textarea')).not.toBeNull()
    expect(assign()!.querySelector('button.add-note')).toBeNull()
    expect(assign()!.querySelector('button.confirm')?.getAttribute('aria-label')).toBe('Assign staff')
    expect(assign()!.querySelector<HTMLButtonElement>('button.confirm')!.disabled).toBe(true)
    // No search box for five people or fewer.
    expect(assign()!.querySelector('input[type="search"]')).toBeNull()
  })

  it('shows a setup before every session: one row per session still to come', async () => {
    TO_ASSIGN = [ticket(10, '2026-11-05', { setups: THREE, booking: { ...ticket(10, '2026-11-05').booking, session_count: 3 } })]
    const { wrapper } = await mountAt()

    const rows = wrapper.findAll('[data-ticket="10"]')
    expect(rows.map((r) => r.get('.more').text())).toEqual(['Session 1 of 3', 'Session 2 of 3', 'Session 3 of 3'])
    expect(rows.map((r) => r.get('.day').text())).toEqual(['Today', 'Fri 6 Nov', 'Mon 9 Nov'])
    expect(wrapper.findAll('.group-head h2').map((h) => h.text())).toEqual(['Today', 'Tomorrow', 'Later'])
    // One booking, one decision: every row assigns the same staff.
    expect(rows.map((r) => buttons(r))).toEqual([['Assign staff'], ['Assign staff'], ['Assign staff']])
  })

  it('offers Mark ready only on the first session: ready once, for the whole booking', async () => {
    IN_PROGRESS = [
      ticket(12, '2026-11-06', {
        status: 'ASSIGNED',
        staff: [STAFF[1]],
        setups: [setupOn(1, '2026-11-06'), setupOn(2, '2026-11-09'), setupOn(3, '2026-11-10')],
        booking: { ...ticket(12, '2026-11-06').booking, session_count: 3 },
      }),
    ]
    const { wrapper } = await mountAt('/it-setup?tab=in_progress')

    const rows = wrapper.findAll('[data-ticket="12"]')
    expect(rows.map((r) => buttons(r))).toEqual([['Change', 'Mark ready'], ['Change'], ['Change']])
    expect(rows.map((r) => r.get('.state-word').text())).toEqual(['Next: Mark ready', 'Set up again for this session', 'Set up again for this session'])
  })

  it('keeps the later sessions of a setup made ready: staff set up again, and can be changed', async () => {
    const started = { ...setupOn(1, '2026-11-04'), start_time: '05:00', end_time: '06:00' }
    IN_PROGRESS = [
      ticket(11, '2026-11-04', {
        status: 'READY',
        staff: [STAFF[1]],
        ready_at: '2026-11-03T23:00:00Z',
        setups: [started, setupOn(2, '2026-11-06')],
        booking: { ...ticket(11, '2026-11-04').booking, session_count: 2 },
      }),
    ]
    const { wrapper } = await mountAt('/it-setup?tab=in_progress')

    const rows = wrapper.findAll('[data-ticket="11"]')
    expect(rows.map((r) => r.get('.more').text())).toEqual(['Session 2 of 2'])
    expect(rows[0]!.get('.state-word').text()).toBe('Set up again for this session')
    expect(buttons(rows[0]!)).toEqual(['Change'])

    await rows[0]!.trigger('click')
    await flushPromises()
    const foot = [...(panel()?.querySelectorAll('.panel-foot button') ?? [])].map((b) => b.textContent?.trim())
    expect(foot).toEqual(['Change staff'])
  })

  it('offers Assign staff for the later sessions when nobody was assigned in time', async () => {
    const started = { ...setupOn(1, '2026-11-04'), start_time: '05:00', end_time: '06:00' }
    TO_ASSIGN = [
      ticket(13, '2026-11-04', {
        missed: true,
        setups: [started, setupOn(2, '2026-11-06'), setupOn(3, '2026-11-09')],
        booking: { ...ticket(13, '2026-11-04').booking, session_count: 3 },
      }),
    ]
    const { wrapper } = await mountAt()

    const rows = wrapper.findAll('[data-ticket="13"]')
    expect(rows.map((r) => r.get('.more').text())).toEqual(['Session 2 of 3', 'Session 3 of 3'])
    expect(rows.map((r) => r.get('.state-word').text())).toEqual(['Next: Assign staff', 'Next: Assign staff'])
    expect(rows.map((r) => buttons(r))).toEqual([['Assign staff'], ['Assign staff']])
  })

  it('lists every session in the panel, with only the meeting times', async () => {
    TO_ASSIGN = [ticket(10, '2026-11-05', { setups: THREE, booking: { ...ticket(10, '2026-11-05').booking, session_count: 3 } })]
    const { wrapper } = await mountAt()
    await wrapper.get('[data-ticket="10"]').trigger('click')
    await flushPromises()

    const items = [...panel()!.querySelectorAll('#tabpanel-details .sessions li')].map((li) => [...li.children].map((c) => c.textContent?.trim()).join(' '))
    expect(items).toEqual([
      'Thu 5 Nov 2026 08:00–11:00',
      'Fri 6 Nov 2026 08:00–11:00',
      'Mon 9 Nov 2026 08:00–11:00',
    ])
    // No IT setup times in Details, only the meeting times.
    expect(panel()!.querySelector('#tabpanel-details')!.textContent).not.toMatch(/set up/i)
    expect(panel()!.textContent).not.toContain('07:30')
    const facts = [...panel()!.querySelectorAll('#tabpanel-details .details dt')].map((d) => d.textContent?.trim())
    expect(facts).toEqual(['Meeting type', 'Attendees', 'Route', 'Sent', 'Site', 'Seats', 'Staff ID', 'Name', 'Position', 'Department', 'Phone', 'Email'])
  })
})

// A phone (owner pick, 7 Dec 2026): look B's timeline cards and day head, with one filter row.
const onAPhone = () =>
  vi.stubGlobal('matchMedia', (query: string) => ({ matches: query === '(max-width: 760px)', addEventListener() {}, removeEventListener() {} }))

describe('IT setup on a phone', () => {
  it('shows a card per setup: time, title, room, what to set up, staff and the button; no photo', async () => {
    onAPhone()
    const { wrapper } = await mountAt()
    expect(wrapper.findAll('.group-head h2').map((h) => h.text())).toEqual(['Today', 'Tomorrow'])
    const r = row(wrapper, 5)
    expect(r.classes()).toContain('it-line')
    expect(r.find('.ref').exists()).toBe(false)
    expect(r.find('.photo').exists()).toBe(false)
    expect([r.get('.start').text(), r.get('.end').text()]).toEqual(['08:00', '11:00'])
    expect(r.get('.title').text()).toBe('Training 5')
    expect(r.get('.where').text()).toContain(' · Building A, Floor 2')
    // A thin line between the time and the words, like My bookings (owner, 21 Dec 2026).
    expect(r.find('.line').exists()).toBe(true)
    // What to set up is one quiet line; the booker's name under it (owner, 21 Dec 2026).
    expect(r.get('.needs').text()).toBe('To set up: Projector setup · Microphones · Note')
    expect(r.get('.booker').text()).toBe('Booked by Sok Dara')
    expect(r.get('.nobody').text()).toBe('No staff yet')
    expect(r.find('.nobody svg').exists()).toBe(true)
    // How soon it starts is not on the phone card for now (owner, 7 Dec 2026).
    expect(r.text()).not.toContain('Starts in')
    expect(r.find('.state-word').exists()).toBe(false)
    // A filled "Assign" on the phone's card; screen readers hear "Assign staff" (owner, 7 Dec 2026).
    expect(buttons(r)).toEqual(['Assign'])
    expect(r.get('button.fill').attributes('aria-label')).toBe('Assign staff')
    // "Next: Assign staff" says no more than the button: left out.
    expect(row(wrapper, 6).find('.state-word').exists()).toBe(false)
  })

  it("says on the right of Today's head how soon the next setup today starts", async () => {
    onAPhone()
    const { wrapper } = await mountAt()
    const heads = wrapper.findAll('.group-head')
    expect(heads[0]!.get('.next-up').text()).toBe('Next setup starts In 2 h')
    expect(heads[1]!.find('.next-up').exists()).toBe(false)
  })

  it('has no next-setup time in the head on a computer', async () => {
    const { wrapper } = await mountAt()
    expect(wrapper.find('.next-up').exists()).toBe(false)
  })

  it('has Change and Mark ready In progress, and the button opens the pop-up, not the panel', async () => {
    onAPhone()
    const { wrapper, router } = await mountAt('/it-setup?tab=in_progress')
    const r = row(wrapper, 7)
    expect(r.get('.crew-names').text()).toBe('Sok Pisey')
    expect(buttons(r)).toEqual(['Change', 'Mark ready'])
    await r.findAll('button').find((b) => b.text() === 'Mark ready')!.trigger('click')
    await flushPromises()
    expect(dialog()).not.toBeNull()
    expect(router.currentRoute.value.query.id).toBeUndefined()
  })

  it('names every need in the one line, the note last', async () => {
    onAPhone()
    TO_ASSIGN = [ticket(5, '2026-11-05', { items: [{ id: 1, name: 'Projector setup' }, { id: 2, name: 'Microphones' }, { id: 3, name: 'Video call' }] })]
    const { wrapper } = await mountAt()
    expect(row(wrapper, 5).get('.needs .cut').text()).toBe('To set up: Projector setup · Microphones · Video call · Note')
  })

  it('shows the date in a column on the left, today in a circle', async () => {
    onAPhone()
    TO_ASSIGN = [ticket(5, '2026-11-05'), ticket(6, '2026-11-07')]
    const { wrapper } = await mountAt()
    const dates = wrapper.findAll('.ph-date')
    expect(dates.map((d) => d.get('small').text() + d.get('b').text())).toEqual(['THU5', 'SAT7'])
    expect(dates[1]!.get('.sr-only').text()).toBe('Sat 7 Nov')
    expect(dates[0]!.classes()).toContain('today')
    expect(dates[1]!.classes()).not.toContain('today')
  })

  it('names the staff in words, no faces', async () => {
    onAPhone()
    const { wrapper } = await mountAt('/it-setup?tab=in_progress')
    expect(row(wrapper, 7).find('.staff-avatar').exists()).toBe(false)
    expect(row(wrapper, 7).get('.crew-names').text()).toBe('Sok Pisey')
  })

  it('puts one round Filter button at the right of the tabs, in the same row (owner pick A, 21 Dec 2026)', async () => {
    onAPhone()
    const { wrapper } = await mountAt()
    const head = wrapper.get('.review-head')
    expect(head.find('.tab-switch').exists()).toBe(true)
    const btn = head.get('.filters-btn')
    expect(btn.attributes('aria-label')).toBe('Filters')
    expect(btn.attributes('aria-haspopup')).toBe('dialog')
    expect(btn.find('.badge').exists()).toBe(false)
    // No search box, days or refresh on the page itself: they are in the sheet.
    expect(wrapper.find('input[type="search"]').exists()).toBe(false)
    expect(wrapper.find('#filter-from').exists()).toBe(false)
    expect(wrapper.find('[aria-label="Refresh"]').exists()).toBe(false)
  })

  it('opens a sheet with the search, the two days, the refresh and "Show 2 setups"', async () => {
    onAPhone()
    const { wrapper } = await mountAt()
    await wrapper.get('.filters-btn').trigger('click')
    await flushPromises()
    const sheet = document.body.querySelector<HTMLElement>('.sheet-layer .bottom-sheet')!
    expect(sheet.querySelector('h2')!.textContent).toBe('Filters')
    expect(sheet.querySelector<HTMLInputElement>('input[type="search"]')!.placeholder).toBe('Title or reference')
    expect(sheet.querySelector('#filter-from')).not.toBeNull()
    expect(sheet.querySelector('#filter-to')).not.toBeNull()
    expect(sheet.querySelector('.sheet-refresh')!.textContent).toContain('The list updates by itself.')
    expect(sheet.querySelector<HTMLButtonElement>('.sheet-clear')!.disabled).toBe(true)
    const show = sheet.querySelector<HTMLButtonElement>('.sheet-show')!
    expect(show.textContent).toBe('Show 2 setups')
    show.click()
    await flushPromises()
    await new Promise((r) => setTimeout(r, 300))
    expect(document.body.querySelector('.sheet-layer .bottom-sheet')).toBeNull()
  })

  it('counts what is set on the Filter button, and Clear empties it', async () => {
    onAPhone()
    const { wrapper, router } = await mountAt('/it-setup?q=train&from=2026-11-05&to=2026-11-09')
    const btn = wrapper.get('.filters-btn')
    expect(btn.classes()).toContain('on')
    expect(btn.get('.badge').text()).toBe('2')
    expect(btn.attributes('aria-label')).toBe('Filters, 2 set')
    await btn.trigger('click')
    await flushPromises()
    document.body.querySelector<HTMLButtonElement>('.sheet-layer .sheet-clear')!.click()
    await flushPromises()
    expect(router.currentRoute.value.query).toEqual({})
  })

  it('says only Today and Yesterday in the Ready heads; the date column says the day', async () => {
    onAPhone()
    const { wrapper } = await mountAt('/it-setup?tab=ready')
    expect(wrapper.findAll('.group-head h2').map((h) => h.text())).toEqual(['Today', 'Yesterday'])
    expect(wrapper.findAll('.ph-date').length).toBe(2)
  })

  it('keeps the computer look off a phone', async () => {
    const { wrapper } = await mountAt()
    expect(wrapper.find('.it-line').exists()).toBe(false)
    expect(wrapper.find('.days-button').exists()).toBe(false)
    expect(wrapper.find('#filter-from').exists()).toBe(true)
  })
})
