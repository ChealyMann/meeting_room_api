<script setup lang="ts">
// One booking on My bookings on a phone (owner pick B2, 9 Dec 2026; DESIGN.md "Phone"): the time
// on the left of the IT pages' line with a hollow ring, then a white card with room to breathe.
// In the card: the status on its own small line (never among Food and IT: owner, 9 Dec 2026), the
// title (2 lines at most), with the room's photo at their right (as tall as the two, so no gap
// opens under a short title), then the room under the photo with the full width (1 line) and
// what comes with it as quiet words with icons (1 line).
// Long text is cut: a tap opens every detail.
import { Ban, CalendarDays, Check, CircleCheck, CircleX, Clock, Monitor, Radio, UserLock, Utensils, Wrench } from 'lucide-vue-next'
import { computed, type Component } from 'vue'

import RoomPhoto from '../../components/RoomPhoto.vue'

export type CardTone = 'ok' | 'wait' | 'off' | 'bad'
export type CardIcon = 'live' | 'ok' | 'setup' | 'wait' | 'bad' | 'cancelled' | 'done'

const props = defineProps<{
  start: string
  end: string
  title: string
  /** "Mekong Room · Floor 2 · A" */
  room: string
  /** `short`: the word on a narrow phone (under 360px), e.g. "Waiting" for "Waiting · Protocol";
   *  `said`: what a screen reader hears, in full ("Waiting for Protocol"). */
  status: { tone: CardTone; icon: CardIcon; word: string; short?: string; said?: string }
  photo: string | null
  photoAlt: string
  isPrivate: boolean
  /** "3 days" when it has several sessions, else null. */
  days: string | null
  food: boolean
  it: boolean
  live?: boolean
  past?: boolean
}>()
/** `prefetch`: a finger or the mouse is down on the card, before the click opens it. */
const emit = defineEmits<{ open: []; prefetch: [] }>()

const ICONS: Record<CardIcon, Component> = {
  live: Radio,
  ok: CircleCheck,
  setup: Wrench,
  wait: Clock,
  bad: CircleX,
  cancelled: Ban,
  done: Check,
}
interface Extra {
  key: string
  icon: Component
  text: string
}
const extras = computed(() => {
  const list: Extra[] = []
  if (props.isPrivate) list.push({ key: 'private', icon: UserLock, text: 'Private' })
  if (props.days) list.push({ key: 'days', icon: CalendarDays, text: props.days })
  if (props.food) list.push({ key: 'food', icon: Utensils, text: 'Food' })
  if (props.it) list.push({ key: 'it', icon: Monitor, text: 'IT help' })
  return list
})
/** All of it, for a screen reader and the long-press tooltip, since the card cuts long text. */
const spoken = computed(() =>
  [`${props.start} to ${props.end}`, props.status.said ?? props.status.word, props.title, props.room, ...extras.value.map((x) => x.text)].join(', '),
)
</script>

<template>
  <li class="mb-line" :class="{ live, past }">
    <div class="when" aria-hidden="true">
      <span class="start">{{ start }}</span>
      <span class="end">{{ end }}</span>
    </div>
    <div class="rail" aria-hidden="true"><span class="rail-dot" /><span class="rail-line" /></div>
    <button type="button" class="card" :aria-label="spoken" @pointerdown.passive="emit('prefetch')" @click="emit('open')">
      <RoomPhoto class="photo" :path="photo" :alt="photoAlt" />
      <span class="state" :class="status.tone"><component :is="ICONS[status.icon]" aria-hidden="true" /><span class="state-word" :class="{ long: status.short }">{{ status.word }}</span><span v-if="status.short" class="state-word short">{{ status.short }}</span></span>
      <span class="title">{{ title }}</span>
      <span class="room">{{ room }}</span>
      <span v-if="extras.length" class="extras">
        <span v-for="x in extras" :key="x.key" class="extra"><component :is="x.icon" aria-hidden="true" />{{ x.text }}</span>
      </span>
    </button>
  </li>
</template>

<style scoped>
.mb-line {
  display: grid;
  grid-template-columns: 50px 14px minmax(0, 1fr);
  column-gap: 8px;
  list-style: none;
}
.when {
  display: flex;
  flex-direction: column;
  align-items: flex-end;
  padding-top: 17px;
  font-variant-numeric: tabular-nums;
}
.start {
  font-size: 14px;
  font-weight: 600;
  line-height: 1.35;
  color: var(--color-ink);
}
.end {
  font-size: 12px;
  color: var(--color-ink-off);
}
/* The line runs down the gap under each card too, so a day's bookings are joined (as IT). */
.rail {
  display: flex;
  flex-direction: column;
  align-items: center;
}
.rail-dot {
  flex: none;
  width: 10px;
  height: 10px;
  margin-top: 22px;
  border: 2px solid color-mix(in srgb, var(--color-off-ring) 70%, var(--color-paper));
  border-radius: 50%;
  background: var(--color-paper);
  box-sizing: border-box;
}
.rail-line {
  flex: 1;
  width: 2px;
  background: var(--color-rule);
}
/* Room to breathe (owner, 9 Dec 2026). The whole card is one button: it opens the booking. */
.card {
  display: block;
  /* The photo floats in it, so the text runs beside and under it. */
  min-width: 0;
  margin-bottom: 16px;
  padding: 16px 16px 16px 18px;
  overflow: hidden;
  border: 1px solid var(--color-rule);
  border-radius: 16px;
  background: var(--color-sheet);
  color: var(--color-ink);
  font: inherit;
  text-align: left;
  cursor: pointer;
  -webkit-tap-highlight-color: transparent;
  transition:
    background-color 120ms ease,
    border-color 120ms ease;
}
.card:active {
  background: var(--color-row-hover);
}
.card:focus-visible {
  outline: 2px solid var(--color-crimson);
  outline-offset: 2px;
}
.live .card {
  border-color: color-mix(in srgb, var(--color-ok) 45%, transparent);
}
.photo {
  float: right;
  width: 64px;
  height: 48px;
  margin: 0 0 4px 12px;
  border-radius: 12px;
}
.past .photo :deep(img) {
  filter: saturate(0.55);
}
.state,
.title,
.room,
.extras {
  display: block;
}
.state {
  display: flex;
  align-items: center;
  gap: 5px;
  margin-bottom: 6px;
  font-size: 12.5px;
  font-weight: 500;
  line-height: 1.4;
}
.state-word.short {
  display: none;
}
.state-word {
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.state svg {
  flex: none;
  width: 14px;
  height: 14px;
}
.state.ok {
  color: var(--color-ok);
}
.state.wait {
  color: var(--color-warn);
}
.state.bad {
  color: var(--color-crimson);
}
.state.off {
  color: var(--color-ink-off);
}
/* Two lines at most, then "…" (owner, 9 Dec 2026: tap the card to see it all). */
.title {
  display: -webkit-box;
  overflow: hidden;
  font-size: 15px;
  font-weight: 600;
  line-height: 1.35;
  overflow-wrap: break-word;
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 2;
  line-clamp: 2;
}
.room {
  clear: right;
  margin-top: 4px;
  overflow: hidden;
  color: var(--color-intaglio);
  font-size: 13px;
  line-height: 1.45;
  text-overflow: ellipsis;
  white-space: nowrap;
}
/* Quiet words with icons, never pill boxes, on one line: what does not fit is left out. */
.extras {
  display: flex;
  clear: both;
  gap: 14px;
  height: 19px;
  margin-top: 12px;
  overflow: hidden;
  color: var(--color-ink-off);
  font-size: 12.5px;
  line-height: 19px;
  white-space: nowrap;
}
.extra {
  display: inline-flex;
  flex: none;
  align-items: center;
  gap: 5px;
}
.extra svg {
  width: 13px;
  height: 13px;
}
/* A narrow phone (under 360px): a smaller photo, so the title keeps whole words. */
@media (max-width: 359px) {
  .state-word.long {
    display: none;
  }
  .state-word.short {
    display: inline;
  }
  .photo {
    width: 52px;
    height: 40px;
    margin-left: 10px;
    border-radius: 10px;
  }
  .card {
    padding: 14px 14px 14px 16px;
  }
}
@media (prefers-reduced-motion: reduce) {
  .card {
    transition-duration: 1ms;
  }
}
</style>
