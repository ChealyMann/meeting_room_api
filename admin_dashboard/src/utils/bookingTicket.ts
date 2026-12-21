// The top of every booking panel (owner pick, 21 Dec 2026, look A "Ticket"): one status line in
// the reader's own words, then a ticket with the day, the time and the room. The same ticket in My
// bookings, To review, IT setup and the Admin's Bookings; only the words change by who reads it.
import type { BookingDetail } from '../api/types'
import { phnomPenhDate } from './time'

// "staff": a Protocol or room owner reading the Bookings list, who cannot decide there.
export type Viewer = 'booker' | 'protocol' | 'owner' | 'it' | 'admin' | 'staff'
export type Tone = 'ok' | 'wait' | 'bad' | 'off'

const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']
const MONTHS = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC']
const DAY_MS = 86_400_000

const hhmm = (time: string) => time.slice(0, 5)
const minutes = (time: string) => {
  const [h, m] = time.split(':').map(Number)
  return h! * 60 + m!
}

/** 60 → "1 hour", 90 → "1 h 30 min", 45 → "45 min". */
export function lengthWords(min: number): string {
  const h = Math.floor(min / 60)
  const m = min % 60
  if (!m) return h === 1 ? '1 hour' : `${h} hours`
  return h ? `${h} h ${m} min` : `${m} min`
}

/** How far a day is from today: "today", "tomorrow", "in 3 days", "yesterday", "12 days ago". */
export function relativeDay(date: string, today: string): string {
  const n = Math.round((Date.parse(`${date}T00:00:00Z`) - Date.parse(`${today}T00:00:00Z`)) / DAY_MS)
  if (n === 0) return 'today'
  if (n === 1) return 'tomorrow'
  if (n === -1) return 'yesterday'
  return n > 0 ? `in ${n} days` : `${-n} days ago`
}

export interface TicketWhen {
  /** "THU", "24", "DEC" for the date tile. */
  dow: string
  day: string
  month: string
  /** "10:00–11:00" */
  time: string
  /** "Thursday" */
  weekday: string
  /** "1 hour" */
  length: string
  /** "in 3 days" */
  rel: string
  /** The other sessions of a booking over several days (0 for one). */
  more: number
}

/** The first session on the ticket; the others are counted ("+2 more days") and listed in Details. */
export function ticketWhen(b: Pick<BookingDetail, 'first_session' | 'session_count'>, now: Date): TicketWhen {
  const s = b.first_session
  const d = new Date(`${s.date}T00:00:00Z`)
  return {
    dow: WEEKDAYS[d.getUTCDay()]!.slice(0, 3).toUpperCase(),
    day: String(d.getUTCDate()),
    month: MONTHS[d.getUTCMonth()]!,
    time: `${hhmm(s.start_time)}–${hhmm(s.end_time)}`,
    weekday: WEEKDAYS[d.getUTCDay()]!,
    length: lengthWords(minutes(s.end_time) - minutes(s.start_time)),
    rel: relativeDay(s.date, phnomPenhDate(now)),
    more: Math.max(0, b.session_count - 1),
  }
}

export interface StatusWords {
  /** "Confirmed", "Waiting for you" */
  word: string
  /** The few words after it: "the room is yours"; may be empty. */
  line: string
  tone: Tone
}

/** The status line in the reader's own words. */
export function statusWords(b: Pick<BookingDetail, 'display_status' | 'route'>, viewer: Viewer): StatusWords {
  switch (b.display_status) {
    case 'PENDING_PROTOCOL':
      // No "decide before" for Protocol (owner, 19 Nov 2026: the row's "Starts in" pill says it).
      if (viewer === 'protocol') return { word: 'Waiting for you', line: '', tone: 'wait' }
      if (viewer === 'admin') return { word: 'Waiting for Protocol', line: 'you can decide for them', tone: 'wait' }
      return { word: 'Waiting for Protocol', line: viewer === 'booker' ? 'they decide before it starts' : '', tone: 'wait' }
    case 'PENDING_OWNER':
      if (viewer === 'owner') return { word: 'Waiting for you', line: 'Protocol said yes', tone: 'wait' }
      if (viewer === 'admin') return { word: 'Waiting for the room owner', line: 'you can decide for them', tone: 'wait' }
      return { word: 'Waiting for the room owner', line: viewer === 'booker' ? 'Protocol said yes' : '', tone: 'wait' }
    case 'SETUP_IN_PROGRESS':
      return { word: 'IT setup', line: 'IT is getting the room ready', tone: 'wait' }
    case 'CONFIRMED':
      return { word: 'Confirmed', line: viewer === 'booker' ? 'the room is yours' : '', tone: 'ok' }
    case 'COMPLETED':
      return { word: 'Completed', line: 'the meeting is over', tone: 'ok' }
    case 'REJECTED':
      return { word: 'Not approved', line: '', tone: 'bad' }
    case 'CANCELLED':
      return { word: 'Cancelled', line: '', tone: 'off' }
    default:
      return { word: String(b.display_status), line: '', tone: 'off' }
  }
}
