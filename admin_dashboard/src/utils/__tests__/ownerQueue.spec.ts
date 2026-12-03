import { describe, expect, it } from 'vitest'

import type { BookingDetail, BookingListItem } from '../../api/types'
import { listItem } from '../../test-utils/bookings'
import { ownerCheckLabels, ownerNextStepText, ownerRowSteps, protocolNotes } from '../ownerQueue'

const item = (changes: Record<string, unknown> = {}) => listItem(21, { route: 'R2', status: 'PENDING_OWNER', ...changes }) as unknown as BookingListItem
const review = (notes: string | null, by_admin = false) => ({
  stage: 'PROTOCOL',
  decision: 'APPROVED',
  reviewer: { id: 9, name_en: 'Chan Sophea' },
  notes,
  reviewed_at: '2026-11-05T02:00:00Z',
  by_admin,
})
const detail = (changes: Record<string, unknown> = {}) =>
  ({
    ...item(),
    attendees: 10,
    meeting_type: 'INTERNAL',
    private_justification: 'Board members attend',
    reviews: [review(null)],
    catering: null,
    it: null,
    ...changes,
  }) as unknown as BookingDetail

describe('ownerRowSteps', () => {
  it('shows Sent and Protocol done, then the gap into Confirmed when there is no IT', () => {
    expect(ownerRowSteps(item({ has_it: false }))).toEqual([
      { label: 'Sent', state: 'done' },
      { label: 'Protocol', state: 'done' },
      { label: 'Confirmed', state: 'todo', gap: true },
    ])
  })

  it('puts IT setup after Confirmed when IT help was asked (an add-on since 19 Nov 2026)', () => {
    expect(ownerRowSteps(item({ has_it: true }))).toEqual([
      { label: 'Sent', state: 'done' },
      { label: 'Protocol', state: 'done' },
      { label: 'Confirmed', state: 'todo', gap: true },
      { label: 'IT setup', state: 'todo' },
    ])
  })
})

describe('ownerNextStepText', () => {
  it('says what approving leads to', () => {
    expect(ownerNextStepText(detail({ has_it: false }))).toBe('It is confirmed, with a door pass.')
    expect(ownerNextStepText(detail({ has_it: true }))).toBe('It is confirmed, with a door pass. IT gets the setup to do.')
  })
})

describe('ownerCheckLabels', () => {
  it('shows the private reason, the Governor, people vs seats and the Protocol notes', () => {
    const labels = ownerCheckLabels(
      detail({ attendees: 25, meeting_type: 'EXTERNAL_WITH_GOVERNOR', reviews: [review('Check the projector')] }),
      20,
    )
    expect(labels).toEqual([
      { kind: 'private', text: 'Private · reason given' },
      { kind: 'governor', text: 'With Governor' },
      { kind: 'seats', text: '25 people · 20 seats', over: true },
      { kind: 'protocol-notes', text: 'Protocol notes' },
    ])
  })

  it('says when no reason was given and when the people fit', () => {
    const labels = ownerCheckLabels(detail({ private_justification: null, attendees: 10 }), 20)
    expect(labels).toEqual([
      { kind: 'private', text: 'Private · no reason' },
      { kind: 'seats', text: '10 people · 20 seats' },
    ])
  })

  it('leaves the seats out when the room size is not known', () => {
    const texts = ownerCheckLabels(detail({ attendees: 25 }), null).map((l) => l.text)
    expect(texts).toEqual(['Private · reason given'])
    expect(texts.join(' ')).not.toMatch(/NaN|undefined|null/)
  })

  it('shows no food or IT label', () => {
    const labels = ownerCheckLabels(detail({ catering: { packages: [{ name: 'Lunch box' }] }, it: { items: [{ name: 'Projector' }] } }), 20)
    expect(labels.map((l) => l.kind)).toEqual(['private', 'seats'])
  })
})

describe('protocolNotes', () => {
  it('reads the notes of the Protocol approval, also an Admin backup one', () => {
    expect(protocolNotes(detail({ reviews: [review('Check the projector', true)] }))).toBe('Check the projector')
    expect(ownerCheckLabels(detail({ reviews: [review('Check the projector', true)] }), 20).map((l) => l.kind)).toContain('protocol-notes')
  })

  it('is null without notes', () => {
    expect(protocolNotes(detail({ reviews: [review(null)] }))).toBeNull()
    expect(protocolNotes(detail({ reviews: [review('   ')] }))).toBeNull()
    expect(protocolNotes(detail({ reviews: [] }))).toBeNull()
  })
})
