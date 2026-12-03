import { enableAutoUnmount, flushPromises, mount, type VueWrapper } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createMemoryHistory, createRouter } from 'vue-router'

import { useToast } from '../../../composables/useToast'
import { useSessionStore } from '../../../stores/session'
import { bookingStubs, roomDetail, service, type StubAnswers } from '../../../test-utils/staff'
import BookView from '../BookView.vue'

enableAutoUnmount(afterEach)

const FOODS = [
  service(1, 'Coffee and tea', 'BREAKS'),
  service(2, 'Rice soup', 'BREAKFAST', 'Warm and steamed'),
  service(3, 'Lunch box', 'MEALS'),
  service(4, 'Fruit plate', null),
]
const ITS = [service(10, 'Projector', 'SCREENS'), service(11, 'Microphone', 'SOUND')]

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(new Date('2026-11-12T03:00:00Z'))
  setActivePinia(createPinia())
  useSessionStore().accessToken = 'A1'
  vi.stubGlobal('fetch', bookingStubs(roomDetail(12, 'Mekong Room'), { foods: FOODS, its: ITS }).fetch)
})
afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

async function step3(start = '08:00', end = '09:00') {
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: '/book/:roomId', name: 'book', component: BookView },
      { path: '/find-room/:roomId', name: 'staff-room', component: { template: '<div />' } },
    ],
  })
  await router.push(`/book/12?date=2026-11-13&start=${start}&end=${end}`)
  const w = mount(BookView, { global: { plugins: [router] }, attachTo: document.body })
  await flushPromises()
  await w.get('button.next').trigger('click')
  await w.get('input[name="title"]').setValue('Budget review')
  await w.get('button.next').trigger('click')
  await flushPromises()
  return w
}
const food = (w: VueWrapper) => w.get('.svc[data-kind="food"]')
const groups = (w: VueWrapper) => food(w).findAll('.grp-h').map((h) => h.text())
const names = (w: VueWrapper) => food(w).findAll('.row .name').map((n) => n.text())

describe('Booking step 3: food and IT', () => {
  it('puts Breakfast first for an early meeting and no group last as Other', async () => {
    const w = await step3()
    expect(w.get('.bf-steps button.on').text()).toContain('Food & IT')
    expect(groups(w)).toEqual(['Breakfast', 'Meals', 'Breaks & drinks', 'Other'])
  })

  it('puts Breaks & drinks first for an afternoon meeting', async () => {
    const w = await step3('14:00', '15:00')
    expect(groups(w)[0]).toBe('Breaks & drinks')
  })

  it('groups IT help by its own groups', async () => {
    const w = await step3()
    expect(w.get('.svc[data-kind="it"]').findAll('.grp-h').map((h) => h.text())).toEqual(['Screens & video', 'Sound & language'])
  })

  it('searches from the start of words', async () => {
    const w = await step3()
    await food(w).get('input[type="search"]').setValue('tea')
    expect(names(w)).toEqual(['Coffee and tea'])
  })

  it('says when nothing matches and clears the search', async () => {
    const w = await step3()
    await food(w).get('input[type="search"]').setValue('zzz')
    expect(food(w).text()).toContain('No food matches “zzz”.')
    await food(w)
      .findAll('button')
      .find((b) => b.text() === 'Clear search')!
      .trigger('click')
    expect(names(w)).toHaveLength(4)
  })

  it('shows no lone Other heading when nothing has a group yet', async () => {
    vi.stubGlobal(
      'fetch',
      bookingStubs(roomDetail(12, 'Mekong Room'), { foods: [service(1, 'Coffee break', null), service(3, 'Lunch box', null)], its: ITS }).fetch,
    )
    const w = await step3()
    expect(groups(w)).toEqual([])
    expect(names(w)).toEqual(['Coffee break', 'Lunch box'])
  })

  it('guesses an icon from the name when the Admin set none, and uses the one set', async () => {
    vi.stubGlobal(
      'fetch',
      bookingStubs(roomDetail(12, 'Mekong Room'), {
        foods: [service(1, 'Coffee break', null), service(3, 'Lunch box', null), { ...service(4, 'Fruit plate', null), icon: 'wifi' }],
        its: [service(10, 'Projector setup', null), service(11, 'Microphones', null), service(12, 'Something else', null)],
      }).fetch,
    )
    const w = await step3()
    const icons = (kind: string) => w.get(`.svc[data-kind="${kind}"]`).findAll('.ic').map((i) => i.attributes('data-icon'))
    expect(icons('food')).toEqual(['coffee', 'utensils', 'wifi'])
    expect(icons('it')).toEqual(['projector', 'mic', 'headset'])
  })

  it('counts a pick made while searching, with no serving line, and a note field', async () => {
    const w = await step3()
    expect(food(w).get('.svc-h').text()).toContain('None')
    expect(food(w).find('textarea[name="foodNote"]').exists()).toBe(false)
    await food(w).get('input[type="search"]').setValue('coffee')
    await food(w).get('.row').trigger('click')
    expect(food(w).get('.svc-h').text()).toContain('1 picked')
    expect(food(w).text()).not.toContain('served at')
    expect(food(w).get('.row.on').text()).toContain('Coffee and tea')
    expect(food(w).find('textarea[name="foodNote"]').exists()).toBe(true)
  })

  it('gives the kitchen and IT notes room for 3 lines from the start', async () => {
    const w = await step3()
    await food(w).get('.row').trigger('click')
    expect(food(w).get('textarea[name="foodNote"]').attributes('rows')).toBe('3')
  })
})

describe('Booking step 3: the lists stay up to date (quiet refresh)', () => {
  const titles = () => useToast().toasts.value.map((t) => t.title)
  /** The lists the server gives now; a test changes them while the page is open. */
  let answers: StubAnswers
  let servicesFail = false

  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date', 'setInterval', 'clearInterval'] })
    vi.setSystemTime(new Date('2026-11-12T03:00:00Z'))
    useToast().toasts.value = []
    servicesFail = false
    answers = { foods: [...FOODS], its: [...ITS] }
    const stub = bookingStubs(roomDetail(12, 'Mekong Room'), answers).fetch
    vi.stubGlobal('fetch', (input: RequestInfo | URL, init?: RequestInit) => {
      if (servicesFail && /catering-packages|it-services/.test(String(input))) return Promise.resolve(new Response('{}', { status: 500 }))
      return stub(input, init)
    })
  })
  async function refresh() {
    vi.advanceTimersByTime(15_000)
    await flushPromises()
  }

  it('drops a turned-off item and shows a new one, with no click', async () => {
    const w = await step3()
    answers.foods = [FOODS[0]!, FOODS[2]!, FOODS[3]!, service(5, 'Sandwiches', 'MEALS')]
    answers.its = [ITS[0]!]
    await refresh()
    expect(names(w)).not.toContain('Rice soup')
    expect(names(w)).toContain('Sandwiches')
    expect(w.get('.svc[data-kind="it"]').findAll('.row .name').map((n) => n.text())).toEqual(['Projector'])
    expect(titles()).toEqual([])
  })

  it('takes a picked item off the booking when it is turned off, with a toast', async () => {
    const w = await step3()
    await food(w).findAll('.row').find((r) => r.text().includes('Rice soup'))!.trigger('click')
    await food(w).findAll('.row').find((r) => r.text().includes('Lunch box'))!.trigger('click')
    await w.get('.svc[data-kind="it"] .row').trigger('click')
    expect(food(w).get('.svc-h').text()).toContain('2 picked')
    answers.foods = FOODS.filter((f) => f.name !== 'Rice soup')
    answers.its = []
    await refresh()
    expect(food(w).get('.svc-h').text()).toContain('1 picked')
    expect(food(w).get('.row.on').text()).toContain('Lunch box')
    expect(w.get('.svc[data-kind="it"] .svc-h').text()).toContain('None')
    expect(titles()).toEqual(['Rice soup and Projector are no longer offered and were taken off your booking.'])
  })

  it('says "is" for one item taken off', async () => {
    const w = await step3()
    await food(w).findAll('.row').find((r) => r.text().includes('Rice soup'))!.trigger('click')
    answers.foods = FOODS.filter((f) => f.name !== 'Rice soup')
    await refresh()
    expect(titles()).toEqual(['Rice soup is no longer offered and was taken off your booking.'])
  })

  it('keeps the lists and the picks when a refresh fails', async () => {
    const w = await step3()
    await food(w).get('.row').trigger('click')
    servicesFail = true
    await refresh()
    expect(names(w)).toHaveLength(4)
    expect(food(w).get('.svc-h').text()).toContain('1 picked')
    expect(titles()).toEqual([])
  })
})
