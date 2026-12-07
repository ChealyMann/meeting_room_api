import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createMemoryHistory, createRouter } from 'vue-router'

import { REVIEW_SUMMARY_EVENT } from '../../composables/useWaitingCounts'
import { useSessionStore } from '../../stores/session'
import { listItem } from '../../test-utils/bookings'
import MyTasksView from '../MyTasksView.vue'

enableAutoUnmount(afterEach)

// Now: Thu 5 Nov 2026, 06:00 in Phnom Penh. I am IT Staff 32.
const ME = { id: 32, name_en: 'Sok Pisey', name_kh: 'x', is_active: true }
const ticket = (id: number, setup_date: string) => ({
  id,
  status: 'ASSIGNED',
  items: [{ id: 1, name: 'Projector setup' }],
  special_requirements: null,
  technician_notes: 'Bring the long HDMI cable',
  staff: [ME],
  setup_date,
  setup_time: '07:30',
  forwarded_at: '2026-11-04T02:00:00Z',
  assigned_at: '2026-11-04T03:00:00Z',
  ready_at: null as string | null,
  missed: false,
  review_notes: [],
  booking: listItem(100 + id, {
    meeting_title: `Training ${id}`,
    status: 'SETUP_IN_PROGRESS',
    display_status: 'SETUP_IN_PROGRESS',
    first_session: { id: 1, date: setup_date, start_time: '08:00', end_time: '11:00' },
    has_it: true,
  }),
})
let items: ReturnType<typeof ticket>[]
// My setups made ready (by me, and one by a teammate) or missed.
let done: Array<ReturnType<typeof ticket> & Record<string, unknown>>
const calls: string[] = []
const reported: unknown[] = []
const onReport = (e: Event) => reported.push((e as CustomEvent).detail)

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } })
}

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(new Date('2026-11-04T23:00:00Z'))
  setActivePinia(createPinia())
  useSessionStore().accessToken = 'A1'
  useSessionStore().user = { id: 32, roles: [{ code: 'IT_STAFF' }] } as never
  calls.length = 0
  reported.length = 0
  items = [ticket(7, '2026-11-05'), ticket(8, '2026-11-07')]
  done = [
    { ...ticket(3, '2026-11-04'), status: 'READY', ready_at: '2026-11-04T08:21:00Z', ready_by: { id: 32, name_en: 'Sok Pisey' } },
    { ...ticket(4, '2026-11-04'), status: 'READY', ready_at: '2026-11-04T02:00:00Z', ready_by: { id: 31, name_en: 'Chan Bopha' } },
  ]
  window.addEventListener(REVIEW_SUMMARY_EVENT, onReport)
  vi.stubGlobal(
    'fetch',
    vi.fn<typeof fetch>(async (input, init) => {
      const url = new URL(String(input))
      calls.push(`${init?.method ?? 'GET'} ${url.pathname}${url.search}`)
      if (url.pathname === '/api/v1/it/tickets') {
        if (url.searchParams.get('state') === 'done') return json({ items: done, page: 1, size: 20, total: done.length })
        return json({ items, page: 1, size: 100, total: items.length })
      }
      const ready = /^\/api\/v1\/it\/tickets\/(\d+)\/ready$/.exec(url.pathname)
      if (ready && init?.method === 'POST') {
        const id = Number(ready[1])
        const done = items.find((t) => t.id === id)!
        items = items.filter((t) => t.id !== id) // My tasks lists setups not ready yet
        return json({ ...done, status: 'READY', ready_at: '2026-11-04T23:00:00Z', ready_by: { id: ME.id, name_en: ME.name_en } })
      }
      if (/^\/api\/v1\/bookings\/\d+$/.test(url.pathname)) return json({ error: { code: 'NOT_FOUND', message: 'Not found.', fields: {} } }, 404)
      return json({ items: [], page: 1, size: 100, total: 0 })
    }),
  )
})
afterEach(() => {
  window.removeEventListener(REVIEW_SUMMARY_EVENT, onReport)
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

async function mountAt(path = '/my-tasks') {
  const router = createRouter({ history: createMemoryHistory(), routes: [{ path: '/my-tasks', name: 'my-tasks', component: MyTasksView }] })
  await router.push(path)
  const wrapper = mount(MyTasksView, { global: { plugins: [router] }, attachTo: document.body })
  await flushPromises()
  return { wrapper, router }
}
const panel = () => document.body.querySelector('.it-panel')?.closest('[role="dialog"]') as HTMLElement | null

describe('My tasks', () => {
  it('does not ask for the IT Staff list: IT Staff never assign', async () => {
    await mountAt()
    expect(calls.some((c) => c.startsWith('GET /api/v1/it/staff'))).toBe(false)
  })

  it('asks for my setups not ready yet, on one page', async () => {
    await mountAt()
    expect(calls).toContain('GET /api/v1/it/tickets?state=in_progress&mine=true&page=1&size=100')
  })

  it('says how many and what is next, and groups by setup day', async () => {
    const { wrapper } = await mountAt()
    expect(wrapper.get('h1').text()).toBe('My tasks')
    expect(wrapper.get('.sub').text()).toBe('2 setups to do · next: today 08:00, Mekong Room')
    expect(wrapper.findAll('.group-head h2').map((h) => h.text())).toEqual(['Today', 'This week'])
    const tabs = wrapper.findAll('[role="tab"]')
    expect(tabs.map((t) => t.text())).toEqual(['To do2', 'Done'])
    expect(tabs[0]!.attributes('aria-selected')).toBe('true')
    expect(wrapper.find('.today-ring').exists()).toBe(false) // no empty circle by the title
  })

  // Done (owner, 3 Dec 2026): my setups made ready or missed, so I can look back.
  it('lists my done setups on Done, newest first, 20 a page, with who made them ready', async () => {
    const { wrapper, router } = await mountAt('/my-tasks?tab=done')
    expect(calls).toContain('GET /api/v1/it/tickets?state=done&mine=true&page=1&size=20')
    expect(wrapper.text()).toContain('Setups you made ready, and missed ones, newest first.')
    expect(wrapper.get('[data-ticket="3"] .state-word').text()).toBe('Ready · 15:21 · by you')
    expect(wrapper.get('[data-ticket="4"] .state-word').text()).toBe('Ready · 09:00 · by Chan Bopha')
    expect(wrapper.get('[data-ticket="3"]').findAll('button').map((b) => b.text())).not.toContain('Mark ready')

    await wrapper.findAll('[role="tab"]').find((t) => t.text().startsWith('To do'))!.trigger('click')
    await flushPromises()
    expect(router.currentRoute.value.query.tab).toBeUndefined()
  })

  it('says when nothing is done yet', async () => {
    done = []
    const { wrapper } = await mountAt('/my-tasks?tab=done')
    expect(wrapper.text()).toContain('Nothing done yet')
    expect(wrapper.text()).toContain('Setups you made ready, and missed ones, show here.')
  })

  // IT Staff press Ready themselves (owner, 3 Dec 2026); assigning stays with the IT Lead.
  it('has Mark ready on the rows and in the panel, and no Assign or Change', async () => {
    const { wrapper } = await mountAt()
    const rowButtons = wrapper.get('[data-ticket="7"]').findAll('button').map((b) => b.text())
    expect(rowButtons).toContain('Mark ready')
    expect(rowButtons).not.toContain('Change')
    expect(rowButtons).not.toContain('Assign staff')
    await wrapper.get('[data-ticket="7"]').trigger('click')
    await flushPromises()
    expect(panel()?.textContent).toContain('Bring the long HDMI cable')
    const foot = [...(panel()?.querySelectorAll('.panel-foot button') ?? [])].map((b) => b.textContent?.trim())
    expect(foot).toEqual(['Close', 'Mark ready'])
  })

  it('marks a setup ready after the confirm, and it leaves My tasks', async () => {
    const { wrapper } = await mountAt()
    await wrapper.get('[data-ticket="7"]').findAll('button').find((b) => b.text() === 'Mark ready')!.trigger('click')
    await flushPromises()
    const dialog = document.body.querySelector('.action-dialog') as HTMLElement
    expect(dialog.textContent).toContain('Mark this setup ready?')
    dialog.querySelector<HTMLElement>('button.confirm')!.click()
    await flushPromises()
    expect(calls).toContain('POST /api/v1/it/tickets/7/ready')
    expect(wrapper.find('[data-ticket="7"]').exists()).toBe(false)
    expect(wrapper.find('[data-ticket="8"]').exists()).toBe(true)
  })

  it('says when there is nothing to set up', async () => {
    items = []
    const { wrapper } = await mountAt()
    expect(wrapper.text()).toContain('Nothing to set up')
    expect(wrapper.text()).toContain('Setups assigned to you show here.')
  })

  it('still asks for mine only when I am also the IT Lead', async () => {
    useSessionStore().user = { id: 32, roles: [{ code: 'IT_LEAD' }, { code: 'IT_STAFF' }] } as never
    await mountAt()
    expect(calls.filter((c) => c.startsWith('GET /api/v1/it/tickets'))).toEqual(['GET /api/v1/it/tickets?state=in_progress&mine=true&page=1&size=100'])
  })

  it('tells the menu how many tasks there are', async () => {
    await mountAt()
    expect(reported).toContainEqual({ route: 'my-tasks', waiting: 2 })
  })
})

describe('My tasks on a phone', () => {
  it('says You for me among the staff, with Mark ready on the row', async () => {
    vi.stubGlobal('matchMedia', (query: string) => ({ matches: query === '(max-width: 760px)', addEventListener() {}, removeEventListener() {} }))
    const { wrapper } = await mountAt()
    const r = wrapper.get('[data-ticket="7"]')
    expect(r.classes()).toContain('it-line')
    expect(r.get('.crew-names').text()).toBe('You')
    expect(r.findAll('button').map((b) => b.text())).toEqual(['Mark ready'])
  })

  it('says Ready and who pressed it in the footer, not in the middle of the card', async () => {
    vi.stubGlobal('matchMedia', (query: string) => ({ matches: query === '(max-width: 760px)', addEventListener() {}, removeEventListener() {} }))
    const { wrapper } = await mountAt('/my-tasks?tab=done')
    const r = wrapper.get('[data-ticket="3"]')
    expect(r.get('.foot .result-main').text()).toBe('Ready 15:21')
    expect(r.get('.foot .result-under').text()).toBe('by you')
    expect(r.find('.state-word').exists()).toBe(false)
    expect(r.find('.when-day').exists()).toBe(false) // the day head says the day
    expect(wrapper.get('[data-ticket="4"] .result-under').text()).toBe('by Chan Bopha')
  })
})
