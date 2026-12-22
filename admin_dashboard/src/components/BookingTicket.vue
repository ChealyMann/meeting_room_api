<script setup lang="ts">
// The top of every booking panel (owner pick, 21 Dec 2026, look A "Ticket"): a ticket that opens
// with the status, then the date tile, the time, how far away it is and the room, then the steps
// with their names. My bookings, To review, IT setup and the Admin's Bookings all show it.
// The status is one line in its tone (owner, 21 Dec 2026, "A · One line"): an icon (never a dot)
// and a short word at the left; the `right` slot holds the IT setup words after a thin line where
// they are shown. Too long for the width, a side ends in "…" instead of taking a second line.
import { Ban, Check, Clock, ExternalLink, MapPin, UserLock, X } from 'lucide-vue-next'
import { computed } from 'vue'

import type { BookingListItem } from '../api/types'
import type { ProcessStep } from '../utils/bookingHistory'
import { statusWords, ticketWhen, type Viewer } from '../utils/bookingTicket'
import { mapSearchUrl } from '../utils/mapLink'
import StepProgress from './StepProgress.vue'

const props = defineProps<{
  /** A list row is enough (IT shows the ticket before the full booking loads). */
  booking: Pick<BookingListItem, 'first_session' | 'session_count' | 'display_status' | 'route' | 'room'>
  viewer: Viewer
  steps: ProcessStep[]
  /** For tests: the time now. */
  now?: Date
}>()

const status = computed(() => statusWords(props.booking, props.viewer))
const when = computed(() => ticketWhen(props.booking, props.now ?? new Date()))
const room = computed(() => props.booking.room)
const mapUrl = computed(() => mapSearchUrl(room.value.map_query))
/** "Mekong Room · 3rd floor, Techo Building"; a part the row does not carry is left out. */
const roomPlace = computed(() => {
  const where = [room.value.floor?.floor_label, room.value.building?.name_en].filter(Boolean).join(', ')
  return where ? `${room.value.name_en} · ${where}` : room.value.name_en
})
const ICONS = { ok: Check, wait: Clock, bad: X, off: Ban } as const
/** A booking that stopped reads as past: the ticket is faded and the time struck through. */
const stopped = computed(() => ['CANCELLED', 'REJECTED'].includes(props.booking.display_status))
</script>

<template>
  <div class="booking-ticket">
    <div class="ticket" :class="{ stopped }">
      <div class="stat" :class="status.tone">
        <component :is="ICONS[status.tone]" class="ic" aria-hidden="true" />
        <b :title="status.word">{{ status.word }}</b>
        <span v-if="$slots.right" class="right"><slot name="right" /></span>
      </div>
      <div class="when">
        <div class="date" aria-hidden="true">
          <small>{{ when.dow }}</small><b>{{ when.day }}</b><span>{{ when.month }}</span>
        </div>
        <div>
          <div class="time">{{ when.time }}</div>
          <div class="rel">
            <!-- One line on purpose: Vue drops the space at a line break between tags. -->
            <span class="nw">{{ when.weekday }} ·</span> <span class="nw">{{ when.length }} ·</span> <span class="nw"><b>{{ when.rel }}</b>{{ when.more ? ' ·' : '' }}</span> <span v-if="when.more" class="nw">+{{ when.more }} more {{ when.more === 1 ? 'day' : 'days' }}</span>
          </div>
        </div>
      </div>
      <div class="room">
        <MapPin class="pin" aria-hidden="true" />
        <div class="name">
          <span class="kh">{{ room.name_kh }}</span>
          <span v-if="room.is_private" class="private"><UserLock aria-hidden="true" />Private</span>
        </div>
        <a v-if="mapUrl" class="map" :href="mapUrl" target="_blank" rel="noopener">Maps<ExternalLink aria-hidden="true" /></a>
        <span class="en">{{ roomPlace }}</span>
      </div>
    </div>

    <StepProgress :steps="steps" class="steps" />
  </div>
</template>

<style scoped>
/* A few words that never break apart, each with the dot after it ("1 h 30 min ·"), so a line may
   end with a dot but never starts with one. */
.nw {
  white-space: nowrap;
}
.booking-ticket {
  display: grid;
  gap: 14px;
}
.ticket {
  border: 1px solid var(--color-rule);
  border-radius: 16px;
  background: var(--color-paper);
}
/* The status: one line in its tone across the top of the ticket, its corners inside the ticket's
   (16 − 1). */
.stat {
  --tone: var(--color-ok);
  display: flex;
  align-items: center;
  gap: 8px;
  min-height: 44px;
  padding: 0 14px;
  border-radius: 15px 15px 0 0;
  border-bottom: 1px solid color-mix(in srgb, var(--tone) 18%, var(--color-rule));
  background: color-mix(in srgb, var(--tone) 9%, var(--color-paper));
  white-space: nowrap;
}
.stat.wait {
  --tone: var(--color-warn);
}
.stat.bad {
  --tone: var(--color-crimson);
}
.stat.off {
  --tone: var(--color-intaglio);
}
.ic {
  flex: none;
  width: 17px;
  height: 17px;
  stroke-width: 2.25;
  color: var(--tone);
}
.stat b {
  flex: 0 1 auto;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  font-size: 13.5px;
  font-weight: 600;
  color: var(--tone);
}
/* IT at the right, after a thin line; it gives up its room before the status word does. */
.right {
  display: flex;
  flex: 0 3 auto;
  align-items: center;
  align-self: stretch;
  min-width: 0;
  margin-left: auto;
  padding-left: 12px;
  border-left: 1px solid color-mix(in srgb, var(--tone) 22%, var(--color-rule));
  font-size: 12.5px;
  font-weight: 500;
}
.right > :deep(*) {
  min-width: 0;
}
.when {
  display: grid;
  grid-template-columns: 62px minmax(0, 1fr);
  gap: 16px;
  align-items: center;
  padding: 14px;
}
/* Concentric with the ticket: 16 − 1 − 14 is too tight, so the tile keeps a small 9px corner. */
.date {
  display: grid;
  align-content: center;
  justify-items: center;
  height: 68px;
  border: 1px solid var(--color-rule);
  border-radius: 9px;
  background: var(--color-sheet);
  line-height: 1;
}
.date small {
  font-size: 10.5px;
  font-weight: 600;
  letter-spacing: 0.08em;
  color: var(--color-crimson);
}
.date b {
  margin: 4px 0 3px;
  font-size: 24px;
  font-weight: 600;
  font-variant-numeric: tabular-nums;
}
.date span {
  font-size: 11px;
  color: var(--color-intaglio);
}
.time {
  font-size: 24px;
  font-weight: 600;
  line-height: 1.15;
  letter-spacing: -0.01em;
  font-variant-numeric: tabular-nums;
}
.rel {
  font-size: 13px;
  color: var(--color-intaglio);
}
.rel b {
  font-weight: 500;
  color: var(--color-ink);
}
.room {
  display: grid;
  grid-template-columns: 20px minmax(0, 1fr) auto;
  gap: 0 10px;
  align-items: start;
  padding: 12px 14px;
  border-top: 1px dashed var(--color-rule-strong);
}
.pin {
  grid-row: span 2;
  width: 16px;
  height: 16px;
  margin-top: 3px;
  color: var(--color-intaglio);
}
.kh {
  font-family: var(--font-kh);
  font-size: 14px;
  font-weight: 500;
}
/* The English name and the place take the whole width under the name and Maps. */
.en {
  grid-column: 2 / -1;
  display: block;
  font-size: 12.5px;
  color: var(--color-intaglio);
}
/* "Private": the person-and-lock icon, as everywhere (owner, 20 Nov 2026). */
/* The Khmer name, then Private; Private goes under the name when the line is full. */
.name {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 2px 8px;
  min-width: 0;
}
.private {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 1px 8px;
  border-radius: 999px;
  background: var(--color-field-disabled);
  color: var(--color-warn);
  font-size: 11.5px;
  font-weight: 500;
  vertical-align: 1px;
}
.private svg {
  width: 13px;
  height: 13px;
}
.map {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  font-size: 12.5px;
  color: var(--color-ink);
  text-underline-offset: 3px;
}
.map svg {
  width: 12px;
  height: 12px;
}
.map:focus-visible {
  border-radius: 4px;
  outline: 2px solid var(--color-ink);
  outline-offset: 2px;
}
.ticket.stopped .when,
.ticket.stopped .room {
  opacity: 0.7;
}
/* A phone: 16px inside, like the Details cards and the Food & IT slips; Maps is a 44px tap target
   that takes no more room than its words. */
@media (max-width: 760px) {
  .stat {
    padding: 0 16px;
  }
  .when {
    padding: 16px;
  }
  .room {
    padding: 12px 16px;
  }
  .map {
    min-height: var(--size-touch);
    margin: -11px -8px -11px 0;
    padding: 0 8px;
  }
}
.ticket.stopped .time {
  text-decoration: line-through;
  text-decoration-color: var(--color-intaglio);
  text-decoration-thickness: 1.5px;
}
.steps {
  /* The height of one row of steps, kept while they load (IT shows the ticket first). */
  min-height: 48px;
  margin-top: 4px;
}
</style>
