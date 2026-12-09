// Bookings already asked for, by id, for My bookings' panel (owner pick C, 9 Dec 2026: load
// first, then slide the full panel). Asking starts when a finger touches a card, before the click
// opens the panel; a request still on its way is shared, never sent twice (as the IT pages do).
import { api } from '../../api'
import { getBooking } from '../../api/bookings'
import type { BookingDetail } from '../../api/types'

const known = new Map<number, BookingDetail>()
const onTheWay = new Map<number, Promise<BookingDetail>>()

/** What we already have for this booking, if anything (it may be a little old). */
export function knownBooking(id: number): BookingDetail | null {
  return known.get(id) ?? null
}

/** Asks for the booking, or joins the request already on its way. */
export function fetchBooking(id: number): Promise<BookingDetail> {
  const running = onTheWay.get(id)
  if (running) return running
  const request = getBooking(api, id)
    .then((answer) => {
      known.set(id, answer)
      return answer
    })
    .finally(() => onTheWay.delete(id))
  onTheWay.set(id, request)
  return request
}

/** A finger or the mouse is down on a booking: ask for it now, quietly. */
export function prefetchBooking(id: number): void {
  if (!known.has(id)) fetchBooking(id).catch(() => {})
}

/** A booking changed here (cancelled): keep the newest. */
export function rememberBooking(booking: BookingDetail): void {
  known.set(booking.id, booking)
}

/** For tests: forget everything. */
export function forgetBookings(): void {
  known.clear()
  onTheWay.clear()
}
