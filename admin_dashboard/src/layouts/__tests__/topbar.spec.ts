import { mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { defineComponent, h } from 'vue'
import { createMemoryHistory, createRouter, createWebHistory } from 'vue-router'

import { useSessionStore } from '../../stores/session'
import AppTopbar from '../AppTopbar.vue'

const Page = defineComponent({ render: () => h('p') })

async function titleAt(roles: string[], name: string, metaTitle: string) {
  useSessionStore().user = { roles: roles.map((code) => ({ code })) } as never
  const router = createRouter({ history: createMemoryHistory(), routes: [{ path: '/x', name, component: Page, meta: { title: metaTitle } }] })
  await router.push('/x')
  const wrapper = mount(AppTopbar, { props: { menuOpen: false }, global: { plugins: [router] } })
  return wrapper.text()
}

beforeEach(() => setActivePinia(createPinia()))

describe('AppTopbar title', () => {
  it('says My rooms on the owner page of a Protocol who owns a room', async () => {
    expect(await titleAt(['PROTOCOL', 'ROOM_OWNER'], 'owner-review', 'To review')).toContain('My rooms')
  })

  it('puts the menu page first on a page under it, as a link back (Find a room › Book a room)', async () => {
    useSessionStore().user = { roles: [{ code: 'STAFF' }] } as never
    const router = createRouter({
      history: createMemoryHistory(),
      routes: [
        { path: '/find-room', name: 'find-room', component: Page, meta: { title: 'Find a room' } },
        { path: '/book/3', name: 'book', component: Page, meta: { title: 'Book a room' } },
      ],
    })
    await router.push('/book/3')
    const wrapper = mount(AppTopbar, { props: { menuOpen: false }, global: { plugins: [router] } })
    const back = wrapper.get('.path a')
    expect([back.text(), back.attributes('href')]).toEqual(['Find a room', '/find-room'])
    expect(wrapper.get('.path [aria-current="page"]').text()).toBe('Book a room')
  })

  it('has a way back on a phone: back to the menu page when it was the last page, else opens it', async () => {
    useSessionStore().user = { roles: [{ code: 'STAFF' }] } as never
    // The browser's history: it keeps the last page, as in the app.
    const make = () =>
      createRouter({
        history: createWebHistory(),
        routes: [
          { path: '/find-room', name: 'find-room', component: Page, meta: { title: 'Find a room' } },
          { path: '/find-room/3', name: 'staff-room', component: Page, meta: { title: 'Room' } },
          { path: '/book/3', name: 'book', component: Page, meta: { title: 'Book a room' } },
        ],
      })
    // From Find a room (with its filters): back, so it stays as it was.
    const first = make()
    await first.push('/find-room?people=8')
    await first.push('/find-room/3')
    const w1 = mount(AppTopbar, { props: { menuOpen: false }, global: { plugins: [first] } })
    expect(w1.get('header').classes()).toContain('has-back')
    expect([w1.get('.back').text(), w1.get('.back').attributes('aria-label')]).toEqual(['Find a room', 'Back to Find a room'])
    await w1.get('.back').trigger('click')
    await vi.waitFor(() => expect(first.currentRoute.value.fullPath).toBe('/find-room?people=8'))
    // Book, opened from the room: the room was the last page, so Find a room opens.
    const second = make()
    await second.push('/find-room/3')
    await second.push('/book/3')
    const w2 = mount(AppTopbar, { props: { menuOpen: false }, global: { plugins: [second] } })
    await w2.get('.back').trigger('click')
    await vi.waitFor(() => expect(second.currentRoute.value.fullPath).toBe('/find-room'))
  })

  it('has no way back on a menu page', async () => {
    useSessionStore().user = { roles: [{ code: 'STAFF' }] } as never
    const router = createRouter({ history: createMemoryHistory(), routes: [{ path: '/find-room', name: 'find-room', component: Page }] })
    await router.push('/find-room')
    const w = mount(AppTopbar, { props: { menuOpen: false }, global: { plugins: [router] } })
    expect(w.find('.back').exists()).toBe(false)
    expect(w.get('header').classes()).not.toContain('has-back')
  })

  it('keeps the page title otherwise', async () => {
    expect(await titleAt(['ROOM_OWNER'], 'owner-review', 'To review')).toContain('To review')
    expect(await titleAt(['ADMIN'], 'profile', 'My profile')).toContain('My profile')
  })
})

describe('AppTopbar clock', () => {
  afterEach(() => vi.useRealTimers())

  it("shows today's date and the time in Phnom Penh, and turns the day at midnight there", async () => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date('2026-11-06T16:59:00Z')) // 23:59 on Fri 6 Nov in Phnom Penh
    const router = createRouter({ history: createMemoryHistory(), routes: [{ path: '/x', component: Page }] })
    await router.push('/x')
    const wrapper = mount(AppTopbar, { props: { menuOpen: false }, global: { plugins: [router] } })
    // Look A (owner pick, 18 Nov 2026): the day in words, then the time in bold; the city and
    // the year are in the hover title.
    const clock = () => wrapper.get('.clock')
    expect([clock().get('.today').text(), clock().get('.time').text()]).toEqual(['Fri 6 Nov', '23:59'])
    expect(clock().attributes('title')).toBe('Phnom Penh · Fri 6 Nov 2026 · 23:59')

    await vi.advanceTimersByTimeAsync(60_000)
    expect([clock().get('.today').text(), clock().get('.time').text()]).toEqual(['Sat 7 Nov', '00:00'])
    expect(clock().attributes('title')).toBe('Phnom Penh · Sat 7 Nov 2026 · 00:00')
    wrapper.unmount()
  })
})
