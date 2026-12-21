<script setup lang="ts">
// One booking on My bookings on a phone (owner picks, 21 Dec 2026; DESIGN.md "Phone"): the
// "Apple Calendar line" card. The start over the end on the left, a thin soft grey line in the
// same place on every card (the time column has a fixed width), then the title (2 lines at most)
// and the room. The status line shows only when something is not plain good (owner, 21 Dec 2026:
// "no status line = all good"): Waiting, IT setup and Happening now on Coming up; Cancelled and
// Rejected on Past. The line is the same grey for every status.
// Long text is cut: a tap opens every detail, and the button says it all to a screen reader.
import { Ban, Check, CircleCheck, CircleX, Clock, Radio, Wrench } from 'lucide-vue-next'
import { computed, type Component } from 'vue'

export type CardTone = 'ok' | 'wait' | 'off' | 'bad'
export type CardIcon = 'live' | 'ok' | 'setup' | 'wait' | 'bad' | 'cancelled' | 'done'

const props = defineProps<{
  start: string
  end: string
  title: string
  /** "Mekong Room · Floor 2 · A" */
  room: string
  /** The status line, or null when the booking is plain good (Confirmed, Completed).
   *  `short`: the word on a narrow phone (under 360px), e.g. "Waiting" for "Waiting for Protocol". */
  status: { tone: CardTone; icon: CardIcon; word: string; short?: string } | null
  /** What a screen reader hears for the status, in full, even when no line shows ("Confirmed"). */
  said: string
  isPrivate: boolean
  /** "3 days" when it has several sessions, else null. */
  days: string | null
  food: boolean
  it: boolean
  live?: boolean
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
/** All of it, for a screen reader and the long-press tooltip, since the card cuts long text. */
const spoken = computed(() => {
  const extras = [props.isPrivate && 'Private', props.days, props.food && 'Food', props.it && 'IT help'].filter(Boolean)
  return [`${props.start} to ${props.end}`, props.said, props.title, props.room, ...extras].join(', ')
})
</script>

<template>
  <li class="mb-line" :class="{ live }">
    <button type="button" class="card" :aria-label="spoken" @pointerdown.passive="emit('prefetch')" @click="emit('open')">
      <span class="when" aria-hidden="true">
        <span class="start">{{ start }}</span>
        <span class="end">{{ end }}</span>
      </span>
      <span class="line" aria-hidden="true" />
      <span class="info">
        <span class="title">{{ title }}</span>
        <span class="room">{{ room }}</span>
        <span v-if="status" class="state" :class="status.tone"
          ><component :is="ICONS[status.icon]" aria-hidden="true" /><span class="state-word" :class="{ long: status.short }">{{ status.word }}</span
          ><span v-if="status.short" class="state-word short">{{ status.short }}</span></span
        >
      </span>
    </button>
  </li>
</template>

<style scoped>
.mb-line {
  list-style: none;
}
/* The whole card is one button: it opens the booking. */
.card {
  display: grid;
  grid-template-columns: auto 1px minmax(0, 1fr);
  gap: 10px;
  width: 100%;
  padding: 14px 14px 14px 12px;
  border: 1px solid var(--color-rule);
  border-radius: 16px;
  background: var(--color-sheet);
  color: var(--color-ink);
  font: inherit;
  text-align: left;
  cursor: pointer;
  touch-action: manipulation;
  -webkit-tap-highlight-color: transparent;
  -webkit-user-select: none;
  user-select: none;
  transition:
    transform 120ms ease,
    border-color 120ms ease;
}
.card:active {
  transform: translateY(1px) scale(0.985);
  transition-duration: 90ms;
}
@media (hover: hover) and (pointer: fine) {
  .card:hover {
    transform: translateY(-2px);
    border-color: var(--color-rule-strong);
    transition-duration: 180ms;
  }
}
.card:focus-visible {
  outline: 2px solid var(--color-crimson);
  outline-offset: 2px;
}
.live .card {
  border-color: color-mix(in srgb, var(--color-ok) 45%, transparent);
}
/* A fixed width (in the time's own font), so the line sits in the same place on every card
   (owner, 21 Dec 2026) and the time takes no more room than "16:00" needs. */
.when {
  display: grid;
  align-content: start;
  width: 4.6ch;
  font-size: 14px;
  line-height: 1.3;
  text-align: right;
  font-variant-numeric: tabular-nums;
}
.start {
  font-weight: 600;
}
.end {
  color: var(--color-ink-off);
  font-size: 12.5px;
}
/* Thin and soft grey, the same for every status (owner, 21 Dec 2026). */
.line {
  background: color-mix(in srgb, var(--color-ink) 12%, transparent);
}
.info {
  display: grid;
  min-width: 0;
}
/* Two lines at most, then "…": tap the card to see it all. */
.title {
  display: -webkit-box;
  overflow: hidden;
  font-size: 16px;
  font-weight: 600;
  line-height: 1.35;
  overflow-wrap: break-word;
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 2;
  line-clamp: 2;
}
.room {
  margin-top: 2px;
  overflow: hidden;
  color: color-mix(in srgb, var(--color-ink) 84%, transparent);
  font-size: 14.5px;
  line-height: 1.45;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.state {
  display: flex;
  align-items: center;
  gap: 6px;
  margin-top: 6px;
  font-size: 13.5px;
  font-weight: 500;
  line-height: 1.4;
}
.state svg {
  flex: none;
  width: 15px;
  height: 15px;
}
.state-word {
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.state-word.short {
  display: none;
}
.state.ok {
  color: var(--color-ok);
}
.state.wait {
  color: var(--color-warn);
}
/* Rejected is the one colour on Past (taste: the accent once); Cancelled is grey, never faded. */
.state.bad {
  color: var(--color-crimson);
}
.state.off {
  color: var(--color-ink-off);
}
/* A narrow phone (under 360px): tighter, and "Waiting" for the long words. */
@media (max-width: 359px) {
  .card {
    gap: 8px;
    padding: 12px 12px 12px 10px;
  }
  .when {
    font-size: 13.5px;
  }
  .state-word.long {
    display: none;
  }
  .state-word.short {
    display: inline;
  }
}
@media (prefers-reduced-motion: reduce) {
  .card {
    transition-duration: 1ms;
  }
}
</style>
