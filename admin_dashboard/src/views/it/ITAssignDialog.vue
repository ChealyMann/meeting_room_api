<script setup lang="ts">
// The IT Lead's "Assign IT Staff" pop-up (owner pick V1 "Soft cards", 7 Dec 2026, after the
// /impeccable demos): clean and minimal. The title, then one line saying when (in crimson) and
// which meeting; one light card per IT Staff with their face, English over Khmer, one small pill
// (Free, Busy 14:00, 2 setups) and a round check; the note box, always open (owner, 7 Dec 2026:
// no click to open it); and a foot with the faces of the
// people picked and a round Assign button with the count. No booking box, no needs, no search for
// 5 or fewer (it comes back above 5). A centred card on a computer, a floating sheet from the
// bottom on a phone. Mark ready, Approve and Reject keep the Ledger pop-up (BookingActionDialog).
import { CircleCheck, Search, TriangleAlert, X } from 'lucide-vue-next'
import { computed, nextTick, onBeforeUnmount, onMounted, onUnmounted, ref, useId } from 'vue'

import BaseButton from '../../components/base/BaseButton.vue'
import { fadeOutRemoved } from '../../components/base/fadeOutRemoved'
import StaffAvatar from '../../components/StaffAvatar.vue'

export interface AssignPerson {
  id: number
  name_en: string
  name_kh: string
  avatar_url: string | null
  /** The small pill: free that day, busy at the same time (a warning, not a block), or how
   *  many other setups they have that day; null says nothing. `full` is the whole sentence,
   *  for screen readers and on hover. */
  pill: { tone: 'ok' | 'warn' | 'plain'; text: string; full: string } | null
}

const props = defineProps<{
  /** "Today 14:00", "Tue 8 Dec 09:00": in crimson. */
  when: string
  /** The meeting, after the time (with "3 sessions ·" first for a booking with several). */
  meeting: string
  people: AssignPerson[]
  loading: boolean
  busy: boolean
  error?: string
}>()
const picked = defineModel<number[]>('picked', { required: true })
const notes = defineModel<string>('notes', { required: true })
const emit = defineEmits<{ back: []; confirm: [] }>()

const titleId = useId()
const whenId = useId()
const card = ref<HTMLElement | null>(null)
const backdrop = ref<HTMLElement | null>(null)
let opener: HTMLElement | null = null

/** A search box only for a long list (the Search Picker rule: more than five). */
const search = ref('')
const searchable = computed(() => props.people.length > 5)
const shown = computed(() => {
  const term = search.value.trim().toLowerCase()
  return term ? props.people.filter((p) => `${p.name_en} ${p.name_kh}`.toLowerCase().includes(term)) : props.people
})
/** The faces in the foot, in the order they were picked. */
const pickedPeople = computed(() =>
  picked.value.map((id) => props.people.find((p) => p.id === id)).filter((p): p is AssignPerson => !!p),
)
const pickedLabel = computed(() => {
  const n = pickedPeople.value.length
  if (!n) return ''
  return n === 1 ? pickedPeople.value[0]!.name_en : `${n} picked`
})

/** On a phone the parts rise in one after the other as the sheet opens (owner pick C, 7 Dec 2026).
 *  `--i` is each part's place in that order; after the opening, parts that appear later (a search,
 *  a reload) just show. */
const settled = ref(false)
const rise = (i: number) => ({ '--i': Math.min(i, 7) })
const firstCard = computed(() => (searchable.value ? 2 : 1))

function toggle(id: number) {
  picked.value = picked.value.includes(id) ? picked.value.filter((x) => x !== id) : [...picked.value, id]
}
function back() {
  if (!props.busy) emit('back')
}

// Capture phase, so Escape closes only this pop-up: the side panel under it checks
// `defaultPrevented` before it closes itself.
function onKey(event: KeyboardEvent) {
  if (event.key === 'Escape') {
    event.preventDefault()
    back()
    return
  }
  if (event.key !== 'Tab' || !card.value) return
  const stops = [...card.value.querySelectorAll<HTMLElement>('input:not([disabled]), textarea, button:not([disabled])')]
  const first = stops[0]
  const last = stops[stops.length - 1]
  if (!first || !last) return
  if (event.shiftKey && document.activeElement === first) {
    event.preventDefault()
    last.focus()
  } else if (!event.shiftKey && document.activeElement === last) {
    event.preventDefault()
    first.focus()
  }
}
onMounted(async () => {
  opener = document.activeElement instanceof HTMLElement ? document.activeElement : null
  document.addEventListener('keydown', onKey, true)
  await nextTick()
  card.value?.querySelector<HTMLElement>('.close')?.focus()
  setTimeout(() => (settled.value = true), 900)
})
// Closing: the page removes the pop-up (v-if), so its last frame is put back for the way out. A
// phone: the sheet slides back down and the layer behind fades (owner, 7 Dec 2026: "just a slide").
// A computer, or reduced motion: a 150ms fade.
function slideDownRemoved(el: HTMLElement | null) {
  const sheet = el?.querySelector<HTMLElement>('.assign-dialog')
  const phone = window.matchMedia?.('(max-width: 760px)').matches
  const still = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
  if (!el || !sheet || el.isConnected || !phone || still || typeof el.animate !== 'function') return fadeOutRemoved(el)
  el.setAttribute('inert', '')
  el.setAttribute('aria-hidden', 'true')
  el.style.pointerEvents = 'none'
  document.body.append(el)
  const timing = { duration: 240, easing: 'cubic-bezier(0.32, 0.72, 0, 1)', fill: 'forwards' as const }
  el.animate(
    [
      { backgroundColor: 'rgba(30, 10, 8, 0.32)', backdropFilter: 'blur(3px)' },
      { backgroundColor: 'rgba(30, 10, 8, 0)', backdropFilter: 'blur(0)' },
    ],
    timing,
  )
  sheet.animate([{ transform: 'translateY(0)' }, { transform: 'translateY(100%)' }], timing).onfinish = () => el.remove()
}
let leaving: HTMLElement | null = null
onBeforeUnmount(() => {
  document.removeEventListener('keydown', onKey, true)
  if (opener?.isConnected) opener.focus()
  leaving = backdrop.value
})
onUnmounted(() => slideDownRemoved(leaving))
</script>

<template>
  <Teleport to="body">
    <Transition name="assign" appear>
      <div ref="backdrop" class="assign-backdrop" @click.self="back">
        <div ref="card" class="assign-dialog" :class="{ settled }" role="dialog" aria-modal="true" :aria-labelledby="titleId" :aria-describedby="whenId">
          <span class="grab" aria-hidden="true" />
          <div class="head rise" :style="rise(0)">
            <h2 :id="titleId">Assign IT Staff</h2>
            <p :id="whenId" class="when-line"><span class="when">{{ when }}</span> · {{ meeting }}</p>
            <button type="button" class="close" aria-label="Close" :disabled="busy" @click="back"><X aria-hidden="true" /></button>
          </div>

          <div class="body">
            <label v-if="searchable" class="search rise" :style="rise(1)">
              <Search aria-hidden="true" />
              <input v-model="search" type="search" placeholder="Search IT Staff" aria-label="Search IT Staff" />
            </label>
            <ul v-if="loading" class="cards" aria-label="Loading IT Staff">
              <li v-for="n in 3" :key="n" class="card ghost" aria-hidden="true"><span class="ghost-face" /><span class="ghost-line" /></li>
            </ul>
            <ul v-else class="cards" aria-label="IT Staff">
              <li v-for="(p, n) in shown" :key="p.id" class="rise" :style="rise(firstCard + n)">
                <label class="card" :class="{ on: picked.includes(p.id) }">
                  <input type="checkbox" class="sr-only" :checked="picked.includes(p.id)" :disabled="busy" @change="toggle(p.id)" />
                  <StaffAvatar :name="p.name_en" :photo="p.avatar_url" :size="40" tinted />
                  <span class="names">
                    <span class="en">{{ p.name_en }}</span>
                    <span class="kh">{{ p.name_kh }}</span>
                  </span>
                  <span v-if="p.pill" class="pill" :class="p.pill.tone" :title="p.pill.full">
                    <TriangleAlert v-if="p.pill.tone === 'warn'" aria-hidden="true" />
                    <CircleCheck v-else-if="p.pill.tone === 'ok'" aria-hidden="true" />
                    <span aria-hidden="true">{{ p.pill.text }}</span>
                    <span class="sr-only">{{ p.pill.full }}</span>
                  </span>
                  <span class="check" aria-hidden="true">
                    <svg viewBox="0 0 24 24"><path d="M20 6 9 17l-5-5" /></svg>
                  </span>
                </label>
              </li>
              <li v-if="!shown.length" class="none">{{ people.length ? 'No IT Staff match.' : 'No IT Staff to pick.' }}</li>
            </ul>

            <label class="note rise" :style="rise(firstCard + shown.length)">
              <span>Note for staff <em>optional</em></span>
              <textarea v-model="notes" rows="2" maxlength="1000" :disabled="busy" />
            </label>
            <p v-if="error" class="error" role="alert">{{ error }}</p>
          </div>

          <div class="foot rise" :style="rise(firstCard + shown.length + 1)">
            <span class="faces" aria-live="polite">
              <StaffAvatar v-for="p in pickedPeople" :key="p.id" class="face" :name="p.name_en" :photo="p.avatar_url" :size="30" tinted />
              <span v-if="pickedLabel" class="faces-label">{{ pickedLabel }}</span>
            </span>
            <BaseButton
              variant="primary"
              class="confirm"
              :busy="busy"
              :disabled="!picked.length"
              :aria-label="picked.length ? `Assign ${picked.length} staff` : 'Assign staff'"
              @click="emit('confirm')"
            >
              {{ busy ? 'Assigning' : 'Assign' }}<span v-if="picked.length && !busy" class="count mono" aria-hidden="true">{{ picked.length }}</span>
            </BaseButton>
          </div>
        </div>
      </div>
    </Transition>
  </Teleport>
</template>

<style scoped>
.assign-backdrop {
  position: fixed;
  inset: 0;
  z-index: 70;
  display: grid;
  /* One column no wider than the window: the one-line meeting text must not widen it. */
  grid-template-columns: minmax(0, 1fr);
  place-items: center;
  padding: 16px;
  /* Never a scrollbar here: on a phone the sheet starts below the screen and slides up, and a
     scrollbar for that half second shifted everything sideways (owner, 7 Dec 2026). The card
     scrolls inside itself instead (max-height, .body). */
  overflow: hidden;
  background: rgba(30, 10, 8, 0.32);
  -webkit-backdrop-filter: blur(3px);
  backdrop-filter: blur(3px);
}
.assign-dialog {
  position: relative;
  display: flex;
  flex-direction: column;
  width: 100%;
  max-width: 460px;
  max-height: calc(100dvh - 32px);
  border-radius: 22px;
  background: var(--color-sheet);
  box-shadow:
    0 30px 70px rgba(23, 4, 4, 0.28),
    0 2px 10px rgba(23, 4, 4, 0.08);
}
.grab {
  display: none;
}
.head {
  position: relative;
  flex: none;
  padding: 20px 22px 14px;
}
h2 {
  margin: 0;
  padding-right: 44px;
  font-size: 21px;
  font-weight: 600;
  line-height: 1.3;
  letter-spacing: -0.015em;
}
.when-line {
  margin: 2px 0 0;
  padding-right: 30px;
  overflow: hidden;
  font-size: 13px;
  color: var(--color-ink-off);
  white-space: nowrap;
  text-overflow: ellipsis;
}
/* When, in crimson text: no tag around it (owner, 7 Dec 2026: the tag "ruins it"). */
.when {
  font-weight: 500;
  color: var(--color-crimson);
}
.close {
  position: absolute;
  top: 14px;
  right: 14px;
  display: grid;
  place-items: center;
  width: 34px;
  height: 34px;
  padding: 0;
  border: 0;
  border-radius: 50%;
  background: var(--color-field-disabled);
  color: var(--color-intaglio);
  cursor: pointer;
  transition: transform 160ms var(--ease-out-quint);
}
.close:active {
  transform: scale(0.94);
}
.close :deep(svg.lucide) {
  width: 15px;
  height: 15px;
}
.body {
  flex: 1;
  min-height: 0;
  overflow-y: auto;
  overscroll-behavior: contain;
  padding: 2px 14px 0;
}
.search {
  display: flex;
  align-items: center;
  gap: 8px;
  height: 42px;
  margin: 0 0 8px;
  padding: 0 14px;
  border: 1px solid var(--color-rule-strong);
  border-radius: 21px;
}
.search:focus-within {
  border-color: var(--color-crimson);
  box-shadow: var(--shadow-halo);
}
.search :deep(svg.lucide) {
  flex: none;
  width: 16px;
  height: 16px;
  color: var(--color-placeholder);
}
.search input {
  flex: 1;
  min-width: 0;
  height: 100%;
  margin: 0;
  padding: 0;
  border: 0;
  outline: none;
  background: none;
  color: var(--color-ink);
  font: 14px var(--font-sans);
}
.cards {
  display: flex;
  flex-direction: column;
  gap: 8px;
  margin: 0;
  padding: 0;
  list-style: none;
}
.card {
  display: flex;
  align-items: center;
  gap: 12px;
  min-height: 62px;
  padding: 10px 12px;
  border: 1.5px solid var(--color-rule);
  border-radius: 16px;
  background: var(--color-sheet);
  cursor: pointer;
  transition:
    border-color 160ms var(--ease-out-quint),
    background-color 160ms var(--ease-out-quint),
    transform 160ms var(--ease-out-quint);
}
.card:active {
  transform: scale(0.98);
}
.card:has(input:focus-visible) {
  outline: 2px solid var(--color-crimson);
  outline-offset: 2px;
}
.card.on {
  border-color: var(--color-crimson);
  background: color-mix(in srgb, var(--color-crimson) 3%, var(--color-sheet));
}
@media (hover: hover) and (pointer: fine) {
  .card:not(.on):hover {
    border-color: var(--color-rule-strong);
  }
}
.names {
  display: flex;
  flex: 1;
  flex-direction: column;
  min-width: 0;
}
.en {
  overflow: hidden;
  font-size: 14.5px;
  font-weight: 500;
  line-height: 1.3;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.kh {
  font-size: 12px;
  color: var(--color-ink-off);
}
.pill {
  display: inline-flex;
  flex: none;
  align-items: center;
  gap: 4px;
  height: 24px;
  padding: 0 9px;
  border-radius: 12px;
  background: var(--color-field-disabled);
  color: var(--color-intaglio);
  font-size: 11.5px;
  font-weight: 500;
  white-space: nowrap;
}
.pill :deep(svg.lucide) {
  width: 12px;
  height: 12px;
}
.pill.ok {
  background: color-mix(in srgb, var(--color-ok) 10%, var(--color-sheet));
  color: var(--color-ok);
}
.pill.warn {
  background: color-mix(in srgb, var(--color-warn) 10%, var(--color-sheet));
  color: var(--color-warn);
}
.check {
  display: grid;
  flex: none;
  place-items: center;
  width: 24px;
  height: 24px;
  border: 1.5px solid var(--color-rule-strong);
  border-radius: 50%;
  color: transparent;
  transition:
    background-color 160ms var(--ease-out-quint),
    border-color 160ms var(--ease-out-quint),
    transform 200ms var(--ease-out-quint);
}
.check svg {
  width: 13px;
  height: 13px;
  fill: none;
  stroke: currentColor;
  stroke-width: 2.75;
  stroke-linecap: round;
  stroke-linejoin: round;
}
.card.on .check {
  border-color: var(--color-crimson);
  background: var(--color-crimson);
  color: #fff;
  transform: scale(1.06);
}
.ghost {
  cursor: default;
}
.ghost-face {
  width: 40px;
  height: 40px;
  border-radius: 50%;
  background: var(--color-skeleton);
}
.ghost-line {
  width: 45%;
  height: 12px;
  border-radius: 4px;
  background: var(--color-skeleton);
}
.none {
  padding: 10px 4px;
  font-size: 13px;
  color: var(--color-ink-off);
}
.note {
  display: grid;
  gap: 6px;
  margin: 12px 8px 0;
  font-size: 12.5px;
  font-weight: 500;
  color: var(--color-intaglio);
}
.note em {
  font-style: normal;
  font-weight: 400;
  color: var(--color-ink-off);
}
.note textarea {
  min-height: 64px;
  padding: 8px 12px;
  border: 1px solid var(--color-rule-strong);
  border-radius: 12px;
  background: var(--color-sheet);
  color: var(--color-ink);
  font: 13.5px/1.5 var(--font-sans);
  resize: vertical;
}
.note textarea:focus {
  border-color: var(--color-crimson);
  outline: none;
  box-shadow: var(--shadow-halo);
}
.error {
  margin: 10px 0 0;
  padding: 10px 12px;
  border-radius: 12px;
  background: var(--color-crimson-wash);
  color: var(--color-crimson);
  font-size: 13px;
  font-weight: 500;
}
.foot {
  display: flex;
  flex: none;
  align-items: center;
  gap: 10px;
  padding: 16px 18px 18px;
}
.faces {
  display: flex;
  align-items: center;
  min-width: 0;
  margin-right: auto;
  padding-left: 4px;
}
.face {
  /* A small overlap only, so the initials of the face under it stay whole. */
  margin-left: -4px;
  box-shadow: 0 0 0 2px var(--color-sheet);
  animation: face-in 220ms var(--ease-out-quint);
}
.face:first-child {
  margin-left: 0;
}
@keyframes face-in {
  from {
    opacity: 0;
    transform: scale(0.7);
  }
}
.faces-label {
  margin-left: 8px;
  overflow: hidden;
  font-size: 12.5px;
  color: var(--color-ink-off);
  text-overflow: ellipsis;
  white-space: nowrap;
}
.confirm {
  flex: none;
  gap: 8px;
  height: 48px;
  padding: 0 22px;
  border-radius: 24px;
  font-size: 14.5px;
}
.count {
  display: grid;
  place-items: center;
  min-width: 22px;
  height: 22px;
  padding: 0 6px;
  border-radius: 11px;
  background: rgba(255, 255, 255, 0.2);
  font-size: 12px;
}

/* A phone: a sheet that floats up from the bottom, 8px from the edges. */
@media (max-width: 760px) {
  .assign-backdrop {
    place-items: end stretch;
    padding: 8px;
    padding-bottom: max(8px, env(safe-area-inset-bottom));
  }
  .assign-dialog {
    max-width: none;
    max-height: calc(100dvh - 48px);
    border-radius: 28px;
  }
  .grab {
    display: block;
    flex: none;
    width: 36px;
    height: 5px;
    margin: 8px auto 0;
    border-radius: 3px;
    background: var(--color-rule-strong);
  }
  .head {
    padding-top: 12px;
  }
  .search input,
  .note textarea {
    font-size: 16px;
  }
  .foot {
    padding: 14px 14px 12px;
  }
}

/* Opening: a short pop on a computer, a slide up on a phone. Closing: slideDownRemoved().
   Reduced motion: no movement, fades only. */
.assign-enter-active {
  transition: opacity 180ms ease;
}
.assign-enter-active .assign-dialog {
  transition: transform 260ms var(--ease-out-quint);
}
.assign-enter-from {
  opacity: 0;
}
.assign-enter-from .assign-dialog {
  transform: scale(0.96);
}
/* A phone: just a slide up (owner, 7 Dec 2026). The sheet itself never fades; only the dark
   layer behind it does (its colour, not its opacity, so the sheet stays solid). */
@media (max-width: 760px) {
  .assign-enter-active {
    transition:
      background-color 240ms ease,
      backdrop-filter 240ms ease;
  }
  .assign-enter-from {
    opacity: 1;
    background-color: rgba(30, 10, 8, 0);
    -webkit-backdrop-filter: blur(0);
    backdrop-filter: blur(0);
  }
  .assign-enter-active .assign-dialog {
    transition-duration: 320ms;
    transition-timing-function: var(--ease-drawer);
  }
  .assign-enter-from .assign-dialog {
    transform: translateY(100%);
  }
}
/* Then the parts rise in one after the other: the title, each person, the note, the foot
   (owner pick C, 7 Dec 2026), starting as the sheet lands. Phone only, not with reduced motion. */
@media (max-width: 760px) and (prefers-reduced-motion: no-preference) {
  .assign-dialog:not(.settled) .rise {
    animation: rise-in 300ms var(--ease-out-quint) both;
    animation-delay: calc(110ms + var(--i, 0) * 40ms);
  }
}
@keyframes rise-in {
  from {
    opacity: 0;
    transform: translateY(12px);
  }
}
/* Reduced motion: no movement, the sheet fades in instead. */
@media (prefers-reduced-motion: reduce) {
  .assign-enter-active .assign-dialog {
    transition: opacity 180ms ease;
  }
  .assign-enter-from .assign-dialog {
    transform: none;
    opacity: 0;
  }
}
</style>
