// Bookings for the Admin: the list of all bookings, a room's schedule, the day's food list, and the
// Admin's actions on one booking (cancel, and approve or reject as backup reviewer).
import type { ApiClient } from './client'
import { toQuery } from './query'
import type {
  AdminActionsOut,
  BookingDetail,
  BookingListItem,
  CateringOrderItem,
  DecidedBookingItem,
  DoorPassOut,
  ItemList,
  Page,
  ReviewSummary,
  ScheduleItem,
} from './types'

/** The blocking sessions of one room, `from`..`to` (Phnom Penh days, at most 31). */
export function getRoomSchedule(client: ApiClient, roomId: number, from: string, to: string): Promise<ItemList<ScheduleItem>> {
  return client.request<ItemList<ScheduleItem>>('GET', `/api/v1/rooms/${roomId}/schedule` + toQuery({ from, to }))
}

/** Food orders of bookings whose first session is on `day`; the Admin sees every province. */
export function getFoodList(client: ApiClient, day: string): Promise<ItemList<CateringOrderItem>> {
  return client.request<ItemList<CateringOrderItem>>('GET', '/api/v1/protocol/catering' + toQuery({ date: day }))
}

/** The API's filters for the Admin list (B-32). `status` is a display status; days are Phnom Penh days. */
export interface BookingFilters {
  status?: string
  province?: string
  room_id?: number
  from?: string
  to?: string
  q?: string
  page?: number
  size?: number
}

export function listBookingPage(client: ApiClient, f: BookingFilters): Promise<Page<BookingListItem>> {
  return client.request<Page<BookingListItem>>('GET', '/api/v1/bookings' + toQuery({ ...f }))
}

/** The Protocol's list: bookings of rooms in their province (no province filter; empty with none). */
export function listProtocolBookingPage(client: ApiClient, f: BookingFilters): Promise<Page<BookingListItem>> {
  const { province: _province, ...rest } = f
  return client.request<Page<BookingListItem>>('GET', '/api/v1/protocol/bookings' + toQuery({ ...rest }))
}

// The Protocol's decisions (T3 to T6): notes are optional; a reason is 5 to 1000 characters.
const PROTOCOL = '/api/v1/protocol/bookings'
export function protocolApprove(client: ApiClient, id: number, body: { notes: string | null; version: number }): Promise<BookingDetail> {
  return client.request<BookingDetail>('POST', `${PROTOCOL}/${id}/approve`, { json: body })
}
export function protocolReject(client: ApiClient, id: number, body: { reason: string; version: number }): Promise<BookingDetail> {
  return client.request<BookingDetail>('POST', `${PROTOCOL}/${id}/reject`, { json: body })
}

/** The bookings this Protocol approved or rejected, newest decision first (their province only). */
export function listProtocolDecidedPage(
  client: ApiClient,
  f: Omit<BookingFilters, 'status' | 'province'> & { decision: 'APPROVED' | 'REJECTED' },
): Promise<Page<DecidedBookingItem>> {
  return client.request<Page<DecidedBookingItem>>('GET', `${PROTOCOL}/decided` + toQuery({ ...f }))
}

/** Waiting in the province now, and this Protocol's approvals and rejections today. */
export function getProtocolSummary(client: ApiClient): Promise<ReviewSummary> {
  return client.request<ReviewSummary>('GET', `${PROTOCOL}/summary`)
}

// The room owner's list and decisions (T7 to T9): bookings of the private rooms they own now.
const OWNER = '/api/v1/owner/bookings'
export function listOwnerBookingPage(client: ApiClient, f: BookingFilters): Promise<Page<BookingListItem>> {
  const { province: _province, ...rest } = f
  return client.request<Page<BookingListItem>>('GET', OWNER + toQuery({ ...rest }))
}
export function ownerApprove(client: ApiClient, id: number, body: { notes: string | null; version: number }): Promise<BookingDetail> {
  return client.request<BookingDetail>('POST', `${OWNER}/${id}/approve`, { json: body })
}
export function ownerReject(client: ApiClient, id: number, body: { reason: string; version: number }): Promise<BookingDetail> {
  return client.request<BookingDetail>('POST', `${OWNER}/${id}/reject`, { json: body })
}
export function listOwnerDecidedPage(
  client: ApiClient,
  f: Omit<BookingFilters, 'status' | 'province'> & { decision: 'APPROVED' | 'REJECTED' },
): Promise<Page<DecidedBookingItem>> {
  return client.request<Page<DecidedBookingItem>>('GET', `${OWNER}/decided` + toQuery({ ...f }))
}
export function getOwnerSummary(client: ApiClient): Promise<ReviewSummary> {
  return client.request<ReviewSummary>('GET', `${OWNER}/summary`)
}

export function getBooking(client: ApiClient, id: number): Promise<BookingDetail> {
  return client.request<BookingDetail>('GET', `/api/v1/bookings/${id}`)
}

/** Only for a confirmed booking (else 404); never shown unless the Admin asks. */
export function getDoorPass(client: ApiClient, id: number): Promise<DoorPassOut> {
  return client.request<DoorPassOut>('GET', `/api/v1/bookings/${id}/door-pass`)
}

/** The calendar file (text/calendar), one event per session. */
export function getBookingIcs(client: ApiClient, id: number): Promise<Blob> {
  return client.requestBlob(`/api/v1/bookings/${id}/ics`)
}

/** The request slip (ប័ណ្ណស្នើ) as a Word file. Only for a confirmed booking (else 404). */
export function getRequestSlip(client: ApiClient, id: number): Promise<Blob> {
  return client.requestBlob(`/api/v1/bookings/${id}/request-slip`)
}

// The Admin's actions (B-33, B-34): cancel any open booking; approve or reject as a backup.
const ADMIN = '/api/v1/admin/bookings'

/** What the Admin may do with this booking now; the buttons follow it. */
export function getAdminActions(client: ApiClient, id: number): Promise<AdminActionsOut> {
  return client.request<AdminActionsOut>('GET', `${ADMIN}/${id}/actions`)
}
export function adminCancel(client: ApiClient, id: number, body: { reason: string | null; version: number }): Promise<BookingDetail> {
  return client.request<BookingDetail>('POST', `${ADMIN}/${id}/cancel`, { json: body })
}
export function adminApprove(client: ApiClient, id: number, body: { notes: string | null; version: number }): Promise<BookingDetail> {
  return client.request<BookingDetail>('POST', `${ADMIN}/${id}/approve`, { json: body })
}
export function adminReject(client: ApiClient, id: number, body: { reason: string | null; version: number }): Promise<BookingDetail> {
  return client.request<BookingDetail>('POST', `${ADMIN}/${id}/reject`, { json: body })
}
