import { enableAutoUnmount, mount } from '@vue/test-utils'
import { afterEach, describe, expect, it } from 'vitest'

import { bookingDetail, bookingItem } from '../../test-utils/staff'
import { lengthWords, relativeDay, statusWords } from '../../utils/bookingTicket'
import BookingTicket from '../BookingTicket.vue'

enableAutoUnmount(afterEach)

// The top of every booking panel (owner pick, 21 Dec 2026, look A "Ticket").
const NOW = new Date('2026-11-12T03:00:00Z') // Thu 12 Nov, 10:00 in Phnom Penh

function ticket(status: string, date: string, changes: Record<string, unknown> = {}, viewer = 'booker') {
  const booking = bookingDetail(bookingItem(7, 'Budget review', status, date, changes))
  return mount(BookingTicket, { props: { booking: booking as never, viewer: viewer as never, steps: [], now: NOW } })
}

describe('BookingTicket', () => {
  it('shows the day on a tile, the time, and how far away it is', () => {
    const w = ticket('CONFIRMED', '2026-11-13')
    expect(w.get('.date').text()).toBe('FRI13NOV')
    expect(w.get('.rel').text()).toContain('Friday')
    expect(w.get('.rel b').text()).toBe('tomorrow')
  })

  it('opens the ticket with the status in the reader’s own words, on one line', () => {
    const w = ticket('CONFIRMED', '2026-11-13')
    expect(w.get('.ticket > .stat.ok').text()).toBe('Confirmed')
    expect(ticket('PENDING_PROTOCOL', '2026-11-13', {}, 'protocol').get('.stat.wait b').text()).toBe('Waiting for you')
  })

  it('marks a private room with the lock icon word', () => {
    const w = ticket('CONFIRMED', '2026-11-13', { room: { ...bookingItem(7, 'x', 'CONFIRMED', '2026-11-13').room, is_private: true } })
    expect(w.get('.room .private').text()).toBe('Private')
  })

  it('fades a cancelled booking', () => {
    expect(ticket('CANCELLED', '2026-11-13').get('.ticket').classes()).toContain('stopped')
  })
})

describe('ticket words', () => {
  it('says a length in hours and minutes', () => {
    expect([lengthWords(60), lengthWords(90), lengthWords(45), lengthWords(120)]).toEqual(['1 hour', '1 h 30 min', '45 min', '2 hours'])
  })

  it('says how far a day is', () => {
    const today = '2026-11-12'
    expect(['2026-11-12', '2026-11-13', '2026-11-11', '2026-11-15', '2026-11-01'].map((d) => relativeDay(d, today))).toEqual([
      'today',
      'tomorrow',
      'yesterday',
      'in 3 days',
      '11 days ago',
    ])
  })

  it('says "you" to the reviewer it waits for, and who it waits for to the others', () => {
    expect(statusWords({ display_status: 'PENDING_OWNER', route: 'R2' }, 'owner')).toEqual({ word: 'Waiting for you', tone: 'wait' })
    expect(statusWords({ display_status: 'PENDING_OWNER', route: 'R2' }, 'admin')).toEqual({
      word: 'Waiting for the room owner',
      tone: 'wait',
    })
  })
})
