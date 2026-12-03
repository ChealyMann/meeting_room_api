import { enableAutoUnmount, flushPromises, mount, type VueWrapper } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { defineComponent, h, ref } from 'vue'

import { useSessionStore } from '../../../stores/session'
import ReviewMessages from '../ReviewMessages.vue'

enableAutoUnmount(afterEach)

const ME = { id: 7, name_en: 'Sok Dara' }
const MATE = { id: 8, name_en: 'Chan Sophea' }
const msg = (id: number, kind: 'APPROVE' | 'REJECT', label: string, text: string, mine = true) => ({
  id,
  kind,
  label,
  text,
  mine,
  author: mine ? ME : MATE,
})

let saved: ReturnType<typeof msg>[]
let calls: string[]
let bodies: unknown[]
let failList = false
let answerSave: (() => Response) | null = null

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } })
}

beforeEach(() => {
  setActivePinia(createPinia())
  useSessionStore().accessToken = 'A1'
  saved = [
    msg(1, 'APPROVE', 'Door pass at front desk', 'Approved. Please show the door pass at the front desk.'),
    msg(2, 'APPROVE', 'Arrive early', 'Please arrive 10 minutes early.'),
    msg(3, 'REJECT', 'Room needed', 'The room is needed for another meeting.'),
    msg(4, 'APPROVE', 'VIP guests', 'Protocol will meet the guests at the gate.', false),
  ]
  calls = []
  bodies = []
  failList = false
  answerSave = null
  vi.stubGlobal(
    'fetch',
    vi.fn<typeof fetch>(async (input, init) => {
      const url = new URL(String(input))
      const method = init?.method ?? 'GET'
      calls.push(`${method} ${url.pathname}`)
      if (method === 'GET' && url.pathname === '/api/v1/protocol/messages') {
        if (failList) return json({ error: { code: 'INTERNAL_ERROR', message: 'Oops.' } }, 500)
        return json({ items: saved, total: saved.length })
      }
      if (method === 'POST' && url.pathname === '/api/v1/protocol/messages') {
        const body = JSON.parse(String(init?.body))
        bodies.push(body)
        if (answerSave) return answerSave()
        return json({ id: 99, mine: true, author: ME, ...body }, 201)
      }
      if (method === 'DELETE') return new Response(null, { status: 204 })
      return json({}, 404)
    }),
  )
})
afterEach(() => vi.unstubAllGlobals())

/** The panel with its note kept in a parent, like the dialog's box. */
async function mountPanel(action: 'approve' | 'reject' = 'approve', start = '') {
  const note = ref(start)
  const picked = vi.fn()
  const Host = defineComponent({
    setup: () => () =>
      h(ReviewMessages, {
        action,
        max: 1000,
        note: note.value,
        'onUpdate:note': (value: string) => (note.value = value),
        onPicked: picked,
      }),
  })
  const wrapper = mount(Host, { attachTo: document.body })
  await flushPromises()
  return { wrapper, note, picked }
}

const groups = (w: VueWrapper) =>
  w.findAll('.m-group').filter((g) => (g.element as HTMLElement).style.display !== 'none')
const labels = (w: VueWrapper) => w.findAll('.m-label').map((l) => l.text())
const rowOf = (w: VueWrapper, label: string) => w.findAll('.m-row').find((r) => r.find('.m-label').text() === label)!

describe('Saved messages beside the note', () => {
  it('shows only the dialog’s kind, mine first, then the team, with no Approve / Reject switch', async () => {
    const { wrapper } = await mountPanel('approve')
    expect(groups(wrapper).map((g) => g.get('h4').text())).toEqual(['Mine 02', 'Team 01'])
    expect(labels(wrapper)).toEqual(['Door pass at front desk', 'Arrive early', 'VIP guests'])
    expect(rowOf(wrapper, 'VIP guests').text()).toContain('Chan Sophea')
    expect(wrapper.find('.m-kinds').exists()).toBe(false)
    expect(wrapper.findAll('button').map((b) => b.text())).not.toContain('Reject')
  })

  it('shows only reject reasons in the Reject dialog', async () => {
    const { wrapper } = await mountPanel('reject')
    expect(labels(wrapper)).toEqual(['Room needed'])
  })

  it('puts a message into the note on a new line, once, with no marks on the row', async () => {
    const { wrapper, note, picked } = await mountPanel('approve', 'Welcome.')
    await rowOf(wrapper, 'Arrive early').get('.m-pick').trigger('click')
    expect(note.value).toBe('Welcome.\nPlease arrive 10 minutes early.')
    expect(picked).toHaveBeenCalledTimes(1)
    expect(rowOf(wrapper, 'Arrive early').text()).not.toMatch(/In note|Add/)

    await rowOf(wrapper, 'Arrive early').get('.m-pick').trigger('click')
    expect(note.value).toBe('Welcome.\nPlease arrive 10 minutes early.') // not twice
    expect(picked).toHaveBeenCalledTimes(2) // the caret still goes back to the box
  })

  it('shows the name alone when it says the same as the text', async () => {
    saved.push(msg(5, 'APPROVE', 'Look good', 'Look good'))
    const { wrapper } = await mountPanel()
    expect(rowOf(wrapper, 'Look good').find('.m-text').exists()).toBe(false)
    expect(rowOf(wrapper, 'Arrive early').get('.m-text').text()).toBe('Please arrive 10 minutes early.')
  })

  it('refuses a message that would make the note longer than the box allows', async () => {
    const { wrapper, note } = await mountPanel('approve', 'x'.repeat(990))
    await rowOf(wrapper, 'Arrive early').get('.m-pick').trigger('click')
    expect(note.value).toBe('x'.repeat(990))
    expect(wrapper.get('.m-problem').text()).toBe('The note is full (1000 characters). Remove some text first.')
  })

  it('searches names, words and who saved it, and says when nothing matches', async () => {
    const { wrapper } = await mountPanel()
    await wrapper.get('input[type="search"]').setValue('chan')
    expect(labels(wrapper)).toEqual(['VIP guests'])

    await wrapper.get('input[type="search"]').setValue('zzz')
    expect(wrapper.get('.m-note').text()).toContain('No message matches “zzz”.')
    await wrapper.findAll('.m-note button').find((b) => b.text() === 'Clear search')!.trigger('click')
    expect(labels(wrapper)).toHaveLength(3)
  })

  it('deletes my own message after asking on the row; a teammate’s has no bin', async () => {
    const { wrapper } = await mountPanel()
    expect(rowOf(wrapper, 'VIP guests').find('.m-bin').exists()).toBe(false)

    await rowOf(wrapper, 'Arrive early').get('.m-bin').trigger('click')
    await flushPromises()
    expect(rowOf(wrapper, 'Door pass at front desk').find('.m-confirm').exists()).toBe(false)
    const ask = wrapper.get('.m-confirm')
    expect(ask.get('.m-ask').text()).toBe('Delete this message?')
    expect(ask.findAll('button').map((b) => b.text())).toEqual(['Keep', 'Delete'])
    expect(rowOf(wrapper, 'Arrive early').classes()).toContain('asking')
    expect(document.activeElement?.textContent?.trim()).toBe('Keep')
    await ask.findAll('button').find((b) => b.text() === 'Keep')!.trigger('click')
    expect(wrapper.find('.m-confirm').exists()).toBe(false)

    await rowOf(wrapper, 'Arrive early').get('.m-bin').trigger('click')
    await wrapper.get('.m-confirm').findAll('button').find((b) => b.text() === 'Delete')!.trigger('click')
    await flushPromises()
    expect(calls).toContain('DELETE /api/v1/protocol/messages/2')
    expect(labels(wrapper)).toEqual(['Door pass at front desk', 'VIP guests'])
  })

  it('keeps the typed note as a new message of the dialog’s kind, named by its first line', async () => {
    const { wrapper, note } = await mountPanel('approve')
    const keep = wrapper.get('.m-keep-btn')
    expect(keep.attributes('disabled')).toBeDefined()

    note.value = 'Please bring the signed letter to the front desk before the meeting starts today.\nThank you.'
    await flushPromises()
    await wrapper.get('.m-keep-btn').trigger('click')
    await flushPromises()

    expect(bodies).toEqual([
      {
        kind: 'APPROVE',
        label: 'Please bring the signed letter to the front desk before…',
        text: 'Please bring the signed letter to the front desk before the meeting starts today.\nThank you.',
      },
    ])
    expect(labels(wrapper)[0]).toBe('Please bring the signed letter to the front desk before…')
    expect(wrapper.get('.m-row').classes()).toContain('fresh')
    expect(wrapper.get('.m-keep-btn').attributes('disabled')).toBeDefined() // saved already
  })

  it('needs 5 characters to keep a reject reason, and shows the API’s refusal', async () => {
    const { wrapper, note } = await mountPanel('reject')
    note.value = 'No.'
    await flushPromises()
    expect(wrapper.get('.m-keep-btn').attributes('title')).toBe('A reason needs at least 5 characters.')

    note.value = 'The room is closed for repairs.'
    answerSave = () => json({ error: { code: 'VALIDATION_ERROR', message: 'You can keep up to 100 messages. Delete one first.' } }, 422)
    await flushPromises()
    await wrapper.get('.m-keep-btn').trigger('click')
    await flushPromises()
    expect(wrapper.get('.m-problem').text()).toBe('You can keep up to 100 messages. Delete one first.')
  })

  it('says when the messages could not load, and the note still works', async () => {
    failList = true
    const { wrapper } = await mountPanel()
    expect(wrapper.text()).toContain('Saved messages could not load. You can still write a note.')
    failList = false
    await wrapper.findAll('.m-note button').find((b) => b.text() === 'Try again')!.trigger('click')
    await flushPromises()
    expect(labels(wrapper)).toHaveLength(3)
  })
})
