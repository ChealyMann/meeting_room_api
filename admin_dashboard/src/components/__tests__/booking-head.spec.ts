import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { useToast } from '../../composables/useToast'
import HeadPhoto from '../HeadPhoto.vue'
import RefChip from '../RefChip.vue'

enableAutoUnmount(afterEach)

// A booking panel's head (owner pick, 21 Dec 2026, look A "Slim"): the room photo opens big, and
// the reference is a chip that copies it.
const writeText = vi.fn<(text: string) => Promise<void>>()

beforeEach(() => {
  writeText.mockReset().mockResolvedValue(undefined)
  vi.stubGlobal('navigator', { clipboard: { writeText } })
  useToast().toasts.value = []
})
afterEach(() => {
  vi.unstubAllGlobals()
  document.body.innerHTML = ''
})

describe('RefChip', () => {
  it('shows the reference with "NBC" apart, and copies it on a tap', async () => {
    const w = mount(RefChip, { props: { value: 'NBC-26-36583' } })
    expect(w.get('.prefix').text()).toBe('NBC')
    expect(w.text()).toBe('NBC-26-36583')
    expect(w.get('button').attributes('aria-label')).toBe('Copy the reference NBC-26-36583')
    await w.get('button').trigger('click')
    await flushPromises()
    expect(writeText).toHaveBeenCalledWith('NBC-26-36583')
    expect(useToast().toasts.value.map((t) => [t.title, t.detail])).toEqual([['Reference copied', 'NBC-26-36583']])
    expect(w.get('button').classes()).toContain('copied')
  })
})

describe('HeadPhoto', () => {
  const photo = () => document.body.querySelector<HTMLElement>('.viewer')

  it('opens the photo big on a tap, and Escape closes the photo but not the panel', async () => {
    const panelKey = vi.fn<(e: KeyboardEvent) => void>()
    document.addEventListener('keydown', panelKey)
    const w = mount(HeadPhoto, { props: { path: '/uploads/rooms/12/a.jpg', alt: 'Mekong Room' }, attachTo: document.body })
    await w.get('button.head-photo').trigger('click')
    expect(photo()?.querySelector('img')?.getAttribute('src')).toContain('/uploads/rooms/12/a.jpg')
    expect(document.activeElement?.getAttribute('aria-label')).toBe('Close the photo')

    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }))
    await flushPromises()
    expect(photo()).toBeNull()
    // The panel listens for Escape too; it sees the key as used.
    expect(panelKey.mock.calls[0]![0].defaultPrevented).toBe(true)
    expect(document.activeElement).toBe(w.get('button.head-photo').element)
    document.removeEventListener('keydown', panelKey)
  })

  it('shows the door tile, which opens nothing, when the room has no photo', () => {
    const w = mount(HeadPhoto, { props: { path: null, alt: 'Mekong Room' } })
    expect(w.find('button').exists()).toBe(false)
    expect(w.get('.head-photo').classes()).toContain('none')
  })
})
