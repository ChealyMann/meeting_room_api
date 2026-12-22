import { flushPromises, mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { defineComponent, h } from 'vue'
import { createMemoryHistory, createRouter, RouterView } from 'vue-router'

import type { UserDetail } from '../../api/types'
import { useSessionStore } from '../../stores/session'
import { useUiStore } from '../../stores/ui'
import AppShell from '../AppShell.vue'
import { NAV_GROUPS } from '../nav'

// The phone's bottom bar for someone with one role (owner pick A, 9 Dec 2026).
const Page = defineComponent({ render: () => h('p', 'page') })
const Root = defineComponent({ render: () => h(RouterView) })
// Every menu page, so the menu drawer's links resolve too.
const names = [...new Set(['profile', 'no-access', ...NAV_GROUPS.flatMap((g) => g.items.map((i) => i.route!))])]

function makeRouter() {
  return createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: '/sign-in', name: 'sign-in', component: Page },
      {
        path: '/',
        component: AppShell,
        children: [
          ...names.map((name) => ({ path: name === 'home' ? '' : name, name, component: Page, meta: { title: name } })),
          { path: 'find-room/:roomId', name: 'staff-room', component: Page, meta: { title: 'Room' } },
        ],
      },
    ],
  })
}

async function mountAs(roles: string[], path: string, phone = true) {
  vi.stubGlobal('matchMedia', (query: string) => ({ matches: phone && query === '(max-width: 760px)', addEventListener() {}, removeEventListener() {} }))
  const router = makeRouter()
  await router.push(path)
  const session = useSessionStore()
  session.accessToken = 'A1'
  session.user = {
    id: 1,
    name_en: 'Sok Dara',
    email: 'dara@company.com',
    roles: roles.map((code) => ({ code, name_en: code, name_kh: '' })),
    must_change_password: false,
    avatar_url: null,
    updated_at: 't1',
  } as unknown as UserDetail
  const wrapper = mount(Root, { global: { plugins: [router] }, attachTo: document.body })
  await flushPromises()
  return { wrapper, router }
}
const tabWords = (w: Awaited<ReturnType<typeof mountAs>>['wrapper']) => w.findAll('.bottom-bar .tab .word').map((t) => t.text())
const sheet = () => document.body.querySelector<HTMLElement>('.sheet-layer .bottom-sheet')

beforeEach(() => {
  setActivePinia(createPinia())
  document.body.innerHTML = ''
  // The waiting counts: 3 bookings wait for the Protocol.
  vi.stubGlobal('fetch', async () => new Response(JSON.stringify({ waiting: 3, decided_today: 0, approved_today: 0, rejected_today: 0 }), { headers: { 'Content-Type': 'application/json' } }))
})
afterEach(() => vi.unstubAllGlobals())

describe('the bottom bar on a phone', () => {
  it('gives Staff their pages and Me, marks the open one, and has no menu drawer or menu button', async () => {
    const { wrapper } = await mountAs(['STAFF'], '/find-room')
    expect(tabWords(wrapper)).toEqual(['Find a room', 'My bookings', 'Free rooms', 'Me'])
    expect(wrapper.get('.bottom-bar a[aria-current="page"]').text()).toBe('Find a room')
    expect(wrapper.find('aside.rail').exists()).toBe(false)
    expect(wrapper.find('header .menu').exists()).toBe(false)
    expect(wrapper.find('.shell').classes()).toContain('has-bar')
  })

  it('goes to another tab', async () => {
    const { wrapper, router } = await mountAs(['STAFF'], '/find-room')
    await wrapper.findAll('.bottom-bar a.tab')[1]!.trigger('click')
    await flushPromises()
    expect(router.currentRoute.value.name).toBe('my-bookings')
    expect(wrapper.get('.bottom-bar a[aria-current="page"]').text()).toBe('My bookings')
  })

  it('gives the Protocol four short tabs and the waiting count on To review', async () => {
    const { wrapper } = await mountAs(['PROTOCOL'], '/review')
    expect(tabWords(wrapper)).toEqual(['To review', 'Bookings', 'Food', 'Rooms', 'Me'])
    expect(wrapper.get('.bottom-bar .badge').text()).toBe('3')
    expect(wrapper.get('.bottom-bar .badge').attributes('aria-label')).toBe('3 waiting')
  })

  it('hides on a page under a tab, which has its own way back', async () => {
    const { wrapper } = await mountAs(['STAFF'], '/find-room/4')
    expect(wrapper.find('.bottom-bar').exists()).toBe(false)
    expect(wrapper.find('header .menu').exists()).toBe(false)
  })

  it('keeps the menu drawer for the Admin, for two roles, and on a computer', async () => {
    for (const [roles, path, phone] of [
      [['ADMIN'], '/offices', true],
      [['STAFF', 'ROOM_OWNER'], '/find-room', true],
      [['STAFF'], '/find-room', false],
    ] as const) {
      const { wrapper } = await mountAs([...roles], path, phone)
      expect(wrapper.find('.bottom-bar').exists()).toBe(false)
      expect(wrapper.find('aside.rail').exists()).toBe(true)
      wrapper.unmount()
    }
  })

  it('Me opens a sheet with My profile, Night mode and Sign out', async () => {
    const { wrapper, router } = await mountAs(['STAFF'], '/find-room')
    await wrapper.get('.bottom-bar .tab.me').trigger('click')
    await flushPromises()
    expect(sheet()!.querySelector('.who-text')!.textContent).toContain('Sok Dara')
    expect([...sheet()!.querySelectorAll('.row-word')].map((r) => r.textContent?.trim())).toEqual(['My profile', 'Night mode', 'Sign out'])

    const ui = useUiStore()
    sheet()!.querySelector<HTMLButtonElement>('[role="switch"]')!.click()
    await flushPromises()
    expect(ui.theme).toBe('dark')

    sheet()!.querySelector<HTMLButtonElement>('.row.out')!.click()
    await flushPromises()
    expect(router.currentRoute.value.name).toBe('sign-in')
  })

  it('marks Me on My profile', async () => {
    const { wrapper } = await mountAs(['STAFF'], '/profile')
    expect(wrapper.get('.bottom-bar .tab.me').classes()).toContain('on')
    expect(wrapper.find('.bottom-bar a[aria-current="page"]').exists()).toBe(false)
  })
})
