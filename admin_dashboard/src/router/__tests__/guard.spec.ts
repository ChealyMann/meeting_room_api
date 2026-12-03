import { describe, expect, it } from 'vitest'

import { homeFor, resolveNavigation, type Nav } from '../guard'

const nav = (name: string, fullPath: string, meta: Nav['meta'] = {}): Nav => ({ name, fullPath, meta })

const ADMIN_ONLY = ['ADMIN']
const HOME = nav('home', '/', { roles: ADMIN_ONLY })
const OFFICES = nav('offices', '/offices', { roles: ADMIN_ONLY })
const BOOKINGS = nav('bookings', '/bookings', { roles: ['ADMIN', 'PROTOCOL', 'ROOM_OWNER'] })
const OWNER_REVIEW = nav('owner-review', '/owner-review', { roles: ['ROOM_OWNER'] })
const IT_SETUP = nav('it-setup', '/it-setup', { roles: ['IT_LEAD'] })
const MY_TASKS = nav('my-tasks', '/my-tasks', { roles: ['IT_STAFF'] })
const REVIEW = nav('review', '/review', { roles: ['PROTOCOL'] })
const PROFILE = nav('profile', '/profile')
const SIGN_IN = nav('sign-in', '/sign-in', { public: true })
const CHANGE = nav('change-password', '/change-password')
const NO_ACCESS = nav('no-access', '/no-access')
const FIND_ROOM = nav('find-room', '/find-room', { roles: ['STAFF'] })
const BOOK = nav('book', '/book/12', { roles: ['STAFF'] })

const signedOut = { signedIn: false, mustChangePassword: false, roles: [] }
const mustChange = { signedIn: true, mustChangePassword: true, roles: ['ADMIN'] }
const staff = { signedIn: true, mustChangePassword: false, roles: ['STAFF'] }
const admin = { signedIn: true, mustChangePassword: false, roles: ['ADMIN'] }
const protocol = { signedIn: true, mustChangePassword: false, roles: ['PROTOCOL', 'STAFF'] }
const both = { signedIn: true, mustChangePassword: false, roles: ['ADMIN', 'PROTOCOL'] }
const owner = { signedIn: true, mustChangePassword: false, roles: ['ROOM_OWNER', 'STAFF'] }

describe('IT', () => {
  const lead = { signedIn: true, mustChangePassword: false, roles: ['IT_LEAD'] }
  const itStaff = { signedIn: true, mustChangePassword: false, roles: ['IT_STAFF', 'STAFF'] }

  it('sends the IT Lead to IT setup and IT Staff to My tasks', () => {
    expect(homeFor(['IT_LEAD'])).toBe('it-setup')
    expect(homeFor(['IT_STAFF'])).toBe('my-tasks')
    expect(homeFor(['IT_LEAD', 'IT_STAFF'])).toBe('it-setup')
    expect(resolveNavigation(IT_SETUP, lead)).toBe(true)
    expect(resolveNavigation(MY_TASKS, itStaff)).toBe(true)
  })

  it('keeps them out of other pages', () => {
    expect(resolveNavigation(OFFICES, lead)).toEqual({ name: 'it-setup' })
    expect(resolveNavigation(IT_SETUP, itStaff)).toEqual({ name: 'my-tasks' })
    expect(resolveNavigation(BOOKINGS, itStaff)).toEqual({ name: 'my-tasks' })
  })
})

describe('Room owner', () => {
  it('lands on the owner To review and may open Bookings', () => {
    expect(homeFor(['ROOM_OWNER'])).toBe('owner-review')
    expect(resolveNavigation(SIGN_IN, owner)).toEqual({ name: 'owner-review' })
    expect(resolveNavigation(OWNER_REVIEW, owner)).toBe(true)
    expect(resolveNavigation(BOOKINGS, owner)).toBe(true)
  })

  it('is sent home from Admin and Protocol pages', () => {
    expect(resolveNavigation(OFFICES, owner)).toEqual({ name: 'owner-review' })
    expect(resolveNavigation(REVIEW, owner)).toEqual({ name: 'owner-review' })
  })

  it('keeps the Protocol home for a Protocol who also owns a room', () => {
    expect(homeFor(['PROTOCOL', 'ROOM_OWNER'])).toBe('review')
    expect(homeFor(['STAFF'])).toBe('find-room')
  })
})

describe('resolveNavigation', () => {
  it('sends a signed-out user to sign-in and remembers the page', () => {
    expect(resolveNavigation(HOME, signedOut)).toEqual({ name: 'sign-in', query: { redirect: '/' } })
    expect(resolveNavigation(PROFILE, signedOut)).toEqual({ name: 'sign-in', query: { redirect: '/profile' } })
  })

  it('lets a signed-out user open public pages', () => {
    expect(resolveNavigation(SIGN_IN, signedOut)).toBe(true)
  })

  it('opens only the password page until the password is changed', () => {
    expect(resolveNavigation(PROFILE, mustChange)).toEqual({ name: 'change-password' })
    expect(resolveNavigation(HOME, mustChange)).toEqual({ name: 'change-password' })
    expect(resolveNavigation(SIGN_IN, mustChange)).toEqual({ name: 'change-password' })
    expect(resolveNavigation(CHANGE, mustChange)).toBe(true)
  })

  it('checks the password before the roles', () => {
    expect(resolveNavigation(HOME, { ...mustChange, roles: ['STAFF'] })).toEqual({ name: 'change-password' })
  })

  it('sends a Staff user to Find a room, and home from Admin and Protocol pages', () => {
    expect(resolveNavigation(SIGN_IN, staff)).toEqual({ name: 'find-room' })
    expect(resolveNavigation(NO_ACCESS, staff)).toEqual({ name: 'find-room' })
    expect(resolveNavigation(HOME, staff)).toEqual({ name: 'find-room' })
    expect(resolveNavigation(BOOKINGS, staff)).toEqual({ name: 'find-room' })
    expect(resolveNavigation(FIND_ROOM, staff)).toBe(true)
    expect(resolveNavigation(BOOK, staff)).toBe(true)
  })

  it('sends a user with no role at all to no-access', () => {
    const nobody = { signedIn: true, mustChangePassword: false, roles: [] }
    expect(resolveNavigation(HOME, nobody)).toEqual({ name: 'no-access' })
    expect(resolveNavigation(NO_ACCESS, nobody)).toBe(true)
  })

  it('keeps a Protocol home on To review while they may also book', () => {
    expect(homeFor(['PROTOCOL', 'STAFF'])).toBe('review')
    expect(resolveNavigation(BOOK, protocol)).toBe(true)
  })

  it('sends a signed-in admin away from sign-in and no-access', () => {
    expect(resolveNavigation(SIGN_IN, admin)).toEqual({ name: 'home' })
    expect(resolveNavigation(NO_ACCESS, admin)).toEqual({ name: 'home' })
  })

  it('lets an admin open the Admin pages, but not the Protocol queue', () => {
    expect(resolveNavigation(PROFILE, admin)).toBe(true)
    expect(resolveNavigation(HOME, admin)).toBe(true)
    expect(resolveNavigation(CHANGE, admin)).toBe(true)
    expect(resolveNavigation(REVIEW, admin)).toEqual({ name: 'home' })
  })

  it('lets a Protocol open their pages and sends them home from Admin pages', () => {
    expect(resolveNavigation(REVIEW, protocol)).toBe(true)
    expect(resolveNavigation(BOOKINGS, protocol)).toBe(true)
    expect(resolveNavigation(PROFILE, protocol)).toBe(true)
    expect(resolveNavigation(OFFICES, protocol)).toEqual({ name: 'review' })
    expect(resolveNavigation(HOME, protocol)).toEqual({ name: 'review' })
    expect(resolveNavigation(SIGN_IN, protocol)).toEqual({ name: 'review' })
    expect(resolveNavigation(NO_ACCESS, protocol)).toEqual({ name: 'review' })
  })

  it('opens both sets of pages for an Admin who is also Protocol, home staying Rooms', () => {
    expect(resolveNavigation(HOME, both)).toBe(true)
    expect(resolveNavigation(REVIEW, both)).toBe(true)
    expect(resolveNavigation(SIGN_IN, both)).toEqual({ name: 'home' })
  })
})

describe('homeFor', () => {
  it('is Rooms for an Admin, To review for a Protocol, Find a room for Staff, and no-access otherwise', () => {
    expect(homeFor(['ADMIN'])).toBe('home')
    expect(homeFor(['PROTOCOL'])).toBe('review')
    expect(homeFor(['PROTOCOL', 'ADMIN'])).toBe('home')
    expect(homeFor(['STAFF'])).toBe('find-room')
    expect(homeFor([])).toBe('no-access')
  })
})
