// The Protocol's saved messages for approve notes and reject reasons (owner, 3 Dec 2026, look C):
// their own, then the ones the other Protocols of their province/city saved (read only).
import type { ApiClient } from './client'
import type { ItemList, ReviewMessageCreate, ReviewMessageOut } from './types'

const URL = '/api/v1/protocol/messages'

export function listReviewMessages(client: ApiClient): Promise<ItemList<ReviewMessageOut>> {
  return client.request<ItemList<ReviewMessageOut>>('GET', URL)
}

/** 409 DUPLICATE when the same text was saved for the same kind; 422 at 100 messages. */
export function saveReviewMessage(client: ApiClient, body: ReviewMessageCreate): Promise<ReviewMessageOut> {
  return client.request<ReviewMessageOut>('POST', URL, { json: body })
}

/** Only my own; another Protocol's message is 404. */
export function deleteReviewMessage(client: ApiClient, id: number): Promise<void> {
  return client.request<void>('DELETE', `${URL}/${id}`)
}
