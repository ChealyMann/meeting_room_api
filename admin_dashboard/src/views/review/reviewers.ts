// Whose To review page it is (spec 2026-11-05-owner-and-it-pages-design, Part A: "like Protocol").
// The page is the same for the Protocol and the room owner; what differs lives here: the API
// calls, the row's process bar, what to check, what approving leads to, and which rooms.
import { api } from '../../api'
import {
  getOwnerSummary,
  getProtocolSummary,
  listOwnerBookingPage,
  listOwnerDecidedPage,
  listProtocolBookingPage,
  listProtocolDecidedPage,
  ownerApprove,
  ownerReject,
  protocolApprove,
  protocolReject,
  type BookingFilters,
} from '../../api/bookings'
import type { BookingDetail, BookingListItem, DecidedBookingItem, Page, ReviewSummary, RoomListItem } from '../../api/types'
import { ownerCheckLabels, ownerNextStepText, ownerRowSteps, protocolNotes } from '../../utils/ownerQueue'
import { checkLabels, nextStepText, rowSteps, type RowStep } from '../../utils/reviewQueue'

export type ReviewerKey = 'protocol' | 'owner'

export interface ReviewLabel {
  kind: string
  text: string
  /** Servings, for food. */
  count?: number
  /** More people than seats. */
  over?: boolean
}

type DecidedFilters = Omit<BookingFilters, 'status' | 'province'> & { decision: 'APPROVED' | 'REJECTED' }

export interface Reviewer {
  key: ReviewerKey
  waitingStatus: 'PENDING_PROTOCOL' | 'PENDING_OWNER'
  /** The panel's subtitle while the booking waits. */
  waitingLabel: string
  /** The empty queue's line. */
  emptyText: string
  /** A team's queue: the Protocols of a province share it and see each other's decisions, with
   * who decided (owner, 17 Nov 2026). A room owner's queue is theirs alone. */
  team: boolean
  list(f: BookingFilters): Promise<Page<BookingListItem>>
  approve(id: number, body: { notes: string | null; version: number }): Promise<BookingDetail>
  reject(id: number, body: { reason: string; version: number }): Promise<BookingDetail>
  decided(f: DecidedFilters): Promise<Page<DecidedBookingItem>>
  summary(): Promise<ReviewSummary>
  rowSteps(item: BookingListItem): RowStep[]
  /** `seats`: the room's capacity, or null when not known. */
  labels(detail: BookingDetail, seats: number | null): ReviewLabel[]
  nextStepText(detail: BookingDetail): string
  /** The Food & IT card this reviewer checks, on a light background (owner pick, 16 Nov 2026). */
  leadCard: 'food' | null
  /** One note on amber wash in the panel, or null. */
  panelNote(detail: BookingDetail): string | null
  /** The rooms of the room filter. */
  rooms(all: RoomListItem[], user: { id?: number; province?: { code: string } | null } | null): RoomListItem[]
}

export const REVIEWERS: Record<ReviewerKey, Reviewer> = {
  protocol: {
    key: 'protocol',
    waitingStatus: 'PENDING_PROTOCOL',
    waitingLabel: 'Waiting for Protocol',
    emptyText: 'New bookings in your province/city show here.',
    team: true,
    list: (f) => listProtocolBookingPage(api, f),
    approve: (id, body) => protocolApprove(api, id, body),
    reject: (id, body) => protocolReject(api, id, body),
    decided: (f) => listProtocolDecidedPage(api, f),
    summary: () => getProtocolSummary(api),
    rowSteps,
    labels: (detail) => checkLabels(detail),
    nextStepText,
    leadCard: 'food',
    panelNote: (detail) => (detail.route === 'R4' ? 'The owner books their own room: you check the food and IT only.' : null),
    rooms: (all, user) => {
      const province = user?.province?.code
      return all.filter((r) => !province || r.province.code === province)
    },
  },
  owner: {
    key: 'owner',
    waitingStatus: 'PENDING_OWNER',
    waitingLabel: 'Waiting for room owner',
    emptyText: 'Bookings of your rooms show here once the Protocol approves them.',
    team: false,
    list: (f) => listOwnerBookingPage(api, f),
    approve: (id, body) => ownerApprove(api, id, body),
    reject: (id, body) => ownerReject(api, id, body),
    decided: (f) => listOwnerDecidedPage(api, f),
    summary: () => getOwnerSummary(api),
    rowSteps: ownerRowSteps,
    labels: ownerCheckLabels,
    nextStepText: ownerNextStepText,
    leadCard: null,
    panelNote: (detail) => {
      const notes = protocolNotes(detail)
      return notes ? `The Protocol wrote: “${notes}”` : null
    },
    rooms: (all, user) => all.filter((r) => r.is_private && user?.id !== undefined && r.owner?.id === user.id),
  },
}
