import { describe, expect, it } from 'vitest'

import { bottomTabsFor, NAV_ICONS, navFor, navIcon, pageLabel, parentItem, roleTitle } from '../nav'

const shape = (roles: string[]) =>
  navFor(roles).map((group) => ({ title: group.title, items: group.items.map((item) => item.route) }))

describe('navFor', () => {
  it("gives an Admin today's menu: Daily, then the four setup groups", () => {
    expect(shape(['ADMIN'])).toEqual([
      { title: 'Daily', items: ['bookings', 'food-list', 'room-availability', 'home'] },
      { title: 'Places', items: ['offices', 'buildings', 'floors'] },
      { title: 'Catalog', items: ['room-types', 'equipment', 'catering-packages', 'it-services', 'public-holidays'] },
      { title: 'Organisation', items: ['departments', 'divisions', 'positions', 'slip-settings'] },
      { title: 'People', items: ['users', 'roles'] },
    ])
  })

  it('gives a Protocol only Daily: To review, Bookings, Food list, Room availability', () => {
    expect(shape(['PROTOCOL', 'STAFF'])).toEqual([{ title: 'Daily', items: ['find-room', 'my-bookings', 'review', 'bookings', 'food-list', 'room-availability'] }])
    const review = navFor(['PROTOCOL'])[0]!.items[0]!
    expect(review).toMatchObject({ label: 'To review', icon: 'inbox' })
    expect(NAV_ICONS[review.icon]).toBeDefined()
  })

  it('puts To review first for an Admin who is also Protocol', () => {
    expect(shape(['ADMIN', 'PROTOCOL'])[0]).toEqual({ title: 'Daily', items: ['review', 'bookings', 'food-list', 'room-availability', 'home'] })
  })

  it('gives a Room owner To review and Bookings', () => {
    expect(shape(['ROOM_OWNER', 'STAFF'])).toEqual([
      { title: 'Daily', items: ['find-room', 'my-bookings', 'owner-review', 'bookings', 'room-availability'] },
    ])
    expect(navFor(['ROOM_OWNER'])[0]!.items[0]).toMatchObject({ label: 'To review', icon: 'inbox' })
  })

  it('calls the owner page My rooms for a Protocol who also owns a room', () => {
    expect(shape(['PROTOCOL', 'ROOM_OWNER'])).toEqual([{ title: 'Daily', items: ['review', 'owner-review', 'bookings', 'food-list', 'room-availability'] }])
    const mine = navFor(['PROTOCOL', 'ROOM_OWNER'])[0]!.items[1]!
    expect(mine).toMatchObject({ label: 'My rooms', icon: 'door-open' })
  })

  it('gives the IT Lead IT setup and IT Staff My tasks', () => {
    expect(shape(['IT_LEAD'])).toEqual([{ title: 'Daily', items: ['it-setup'] }])
    expect(shape(['IT_STAFF'])).toEqual([{ title: 'Daily', items: ['my-tasks'] }])
    expect(shape(['IT_LEAD', 'IT_STAFF'])).toEqual([{ title: 'Daily', items: ['it-setup', 'my-tasks'] }])
    for (const item of navFor(['IT_LEAD', 'IT_STAFF'])[0]!.items) expect(NAV_ICONS[item.icon]).toBeDefined()
  })

  it('gives Staff Find a room, My bookings and Room availability, with icons', () => {
    expect(shape(['STAFF'])).toEqual([{ title: 'Daily', items: ['find-room', 'my-bookings', 'room-availability'] }])
    for (const item of navFor(['STAFF'])[0]!.items) expect(NAV_ICONS[item.icon]).toBeDefined()
    expect(navFor(['STAFF'])[0]!.items.map((item) => item.label)).toEqual(['Find a room', 'My bookings', 'Room availability'])
  })

  it('shows Room availability once to someone with several roles that see it (owner, 21 Dec 2026)', () => {
    for (const roles of [['PROTOCOL', 'STAFF'], ['ADMIN', 'STAFF'], ['PROTOCOL', 'ROOM_OWNER', 'STAFF'], ['IT_LEAD', 'STAFF']]) {
      const routes = navFor(roles).flatMap((group) => group.items.map((item) => item.route))
      expect(routes.filter((route) => route === 'room-availability'), roles.join('+')).toHaveLength(1)
    }
  })

  it('gives anyone else nothing', () => {
    expect(navFor([])).toEqual([])
  })
})

describe('roleTitle', () => {
  it('names the first dashboard role the user has', () => {
    expect(roleTitle(['ADMIN', 'ROOM_OWNER'])).toBe('Admin')
    expect(roleTitle(['PROTOCOL', 'ROOM_OWNER'])).toBe('Protocol')
    expect(roleTitle(['ROOM_OWNER', 'STAFF'])).toBe('Room owner')
    expect(roleTitle(['IT_LEAD', 'IT_STAFF'])).toBe('IT Lead')
    expect(roleTitle(['IT_STAFF'])).toBe('IT Staff')
    expect(roleTitle(['STAFF'])).toBe('Staff')
  })
})

describe('pageLabel and navIcon', () => {
  it('name the owner page My rooms for a Protocol who owns a room, everywhere', () => {
    expect(pageLabel('owner-review', ['PROTOCOL', 'ROOM_OWNER'])).toBe('My rooms')
    expect(pageLabel('owner-review', ['ROOM_OWNER'])).toBe('To review')
    expect(navIcon('owner-review', ['PROTOCOL', 'ROOM_OWNER'])).toBe(NAV_ICONS['door-open'])
    expect(navIcon('owner-review', ['ROOM_OWNER'])).toBe(NAV_ICONS.inbox)
  })

  it('know nothing of a page outside the menu', () => {
    expect(pageLabel('profile', ['ADMIN'])).toBeNull()
    expect(navIcon('profile', ['ADMIN'])).toBeUndefined()
  })
})

describe('parentItem', () => {
  it('finds the menu item a page belongs to: a room and its booking page sit under Find a room', () => {
    expect(parentItem('staff-room', ['STAFF'])?.route).toBe('find-room')
    expect(parentItem('book', ['STAFF'])?.label).toBe('Find a room')
  })

  it('is null for a menu page itself and for a page under nothing', () => {
    expect(parentItem('find-room', ['STAFF'])).toBeNull()
    expect(parentItem('profile', ['STAFF'])).toBeNull()
  })
})

describe('the phone’s bottom bar (owner pick A, 9 Dec 2026)', () => {
  const words = (roles: string[]) => bottomTabsFor(roles)?.map((t) => t.label) ?? null
  it('gives each one-role person their menu pages as tabs, in the menu’s order', () => {
    // Staff read "Free rooms", so it is not taken for Find a room; Protocol keeps "Rooms".
    expect(words(['STAFF'])).toEqual(['Find a room', 'My bookings', 'Free rooms'])
    expect(words(['PROTOCOL'])).toEqual(['To review', 'Bookings', 'Food', 'Rooms'])
    expect(words(['ROOM_OWNER'])).toEqual(['To review', 'Bookings'])
    expect(words(['IT_LEAD'])).toEqual(['IT setup'])
    expect(words(['IT_STAFF'])).toEqual(['My tasks'])
  })
  it('keeps the drawer for the Admin and for two or more roles', () => {
    expect(bottomTabsFor(['ADMIN'])).toBeNull()
    expect(bottomTabsFor(['STAFF', 'ROOM_OWNER'])).toBeNull()
    expect(bottomTabsFor([])).toBeNull()
  })
})
