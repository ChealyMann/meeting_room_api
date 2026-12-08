<script setup lang="ts">
// A room (Staff), look A "Split" (owner pick, 20 Nov 2026): the big photo with small photos under
// it, then the status, the names and the facts, the description, what is in the room and good to
// know; the "Book a time" card stays on the right while the page scrolls. Nothing is written on
// the photo. Continue opens the booking with that time already picked.
// A phone (owner pick A, 8 Dec 2026; DESIGN.md "Phone"): the room first (a photo to swipe, with
// small bars under it instead of the small photos), and a bar at the bottom with the status and
// "Book a time", which opens the picker in a bottom sheet; the top bar shows "‹ Find a room".
import { ArrowRight, Building2, Check, Clock, Layers, MapPin, Ruler, Tag, User, UserLock, Users } from 'lucide-vue-next'
import { computed, onMounted, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'

import { api, apiBaseUrl } from '../../api'
import { getRoomSchedule } from '../../api/bookings'
import { getRoom } from '../../api/rooms'
import { listHolidays } from '../../api/staff'
import type { PublicHolidayOut, RoomDetail, ScheduleItem } from '../../api/types'
import BottomSheet from '../../components/base/BottomSheet.vue'
import { useLiveRefresh } from '../../composables/useLiveRefresh'
import { usePhone } from '../../composables/usePhone'
import { usePhnomPenhToday } from '../../composables/usePhnomPenhToday'
import { iconFor } from '../../utils/equipmentIcons'
import { phnomPenhClock } from '../../utils/time'
import PhotoGallery from './PhotoGallery.vue'
import { busySpans, nowLine, roomHours, toMin, toTime, daysFrom } from './rules'
import TimePick from './TimePick.vue'
import './staff.css'

const route = useRoute()
const router = useRouter()
const today = usePhnomPenhToday()
const roomId = Number(route.params.roomId)
const room = ref<RoomDetail | null>(null)
const busy = ref<ScheduleItem[]>([])
const holidays = ref<PublicHolidayOut[]>([])
const failed = ref(false)
const shown = ref(0)
const phone = usePhone()
const sheetOpen = ref(false)
const picker = ref<InstanceType<typeof TimePick> | null>(null)
/** The phone sheet's Continue follows the time picked in the picker. */
const choice = computed(() => picker.value?.picked ?? null)
const bookWord = computed(() => (room.value?.is_private ? 'Request a time' : 'Book a time'))

const now = () => toMin(phnomPenhClock(new Date()))
const hours = computed(() => (room.value ? roomHours(room.value) : { open: 480, close: 1080 }))
/** The next seven days, weekends too; today is left out when less than 30 minutes stay open. */
const days = computed(() =>
  daysFrom(today.value, 8)
    .filter((d) => d !== today.value || now() < hours.value.close - 30)
    .slice(0, 7),
)
const line = computed(() => nowLine(busySpans(busy.value, today.value), hours.value, today.value, today.value, now()))
const about = computed(() => room.value?.description || room.value?.short_desc || '')
const openText = computed(() => `${toTime(hours.value.open)}–${toTime(hours.value.close)}`)

onMounted(async () => {
  try {
    room.value = await getRoom(api, roomId)
    const first = days.value[0]!
    const last = days.value[days.value.length - 1]!
    const [schedule, offDays] = await Promise.all([getRoomSchedule(api, roomId, first, last), listHolidays(api, first, last)])
    busy.value = schedule.items
    holidays.value = offDays
  } catch {
    failed.value = true
  }
})

// Quiet refresh: the free times and the status line follow new bookings with no click.
useLiveRefresh(async () => {
  if (!room.value) return
  busy.value = (await getRoomSchedule(api, roomId, days.value[0]!, days.value[days.value.length - 1]!)).items
})

function pick(p: { date: string; a: number; b: number }) {
  router.push({ name: 'book', params: { roomId }, query: { date: p.date, start: toTime(p.a), end: toTime(p.b) } })
}
</script>

<template>
  <section class="st-page room-page">
    <p v-if="failed" class="st-empty" role="alert"><b>This room could not load</b></p>
    <div v-else-if="room" class="room">
      <div class="info">
        <div class="photos">
          <div class="main">
            <PhotoGallery v-model:shown="shown" :photos="room.photos" :name="room.name_en" :dots="false" />
            <span v-if="room.photos.length > 1" class="count">{{ shown + 1 }} / {{ room.photos.length }}</span>
          </div>
          <div v-if="phone && room.photos.length > 1" class="dots" aria-hidden="true">
            <span v-for="(p, n) in room.photos" :key="p.id" :class="{ on: n === shown }" />
          </div>
          <div v-else-if="room.photos.length > 1" class="thumbs">
            <button
              v-for="(p, n) in room.photos"
              :key="p.id"
              type="button"
              :aria-label="`Photo ${n + 1}`"
              :aria-current="n === shown"
              @click="shown = n"
            >
              <img :src="`${apiBaseUrl}${p.url}`" alt="" loading="lazy" />
            </button>
          </div>
        </div>

        <div class="names">
          <p class="tags">
            <span class="st-now now" :class="line.tone"><Clock :size="14" aria-hidden="true" />{{ line.text }}</span>
            <span v-if="room.is_private" class="lock"><UserLock :size="13" aria-hidden="true" />Private</span>
          </p>
          <p class="kh">{{ room.name_kh }}</p>
          <h1>{{ room.name_en }}</h1>
          <p class="facts">
            <span><Users :size="14" aria-hidden="true" /><b class="num">{{ room.capacity }}</b> seats</span>
            <span v-if="room.size_sqm"><Ruler :size="14" aria-hidden="true" /><b class="num">{{ room.size_sqm }}</b> m²</span>
            <span><Layers :size="14" aria-hidden="true" />{{ room.floor.floor_label }}</span>
          </p>
        </div>

        <p v-if="about" class="about">{{ about }}</p>

        <div class="two">
          <section v-if="room.equipment.length" aria-labelledby="in-room">
            <h2 id="in-room" class="h-sec">In the room</h2>
            <ul class="equip">
              <li v-for="e in room.equipment" :key="e.id">
                <span class="ico"><component :is="iconFor(e.icon) ?? Check" :size="16" aria-hidden="true" /></span>{{ e.name }}
              </li>
            </ul>
          </section>
          <section aria-labelledby="good-to-know">
            <h2 id="good-to-know" class="h-sec">Good to know</h2>
            <dl class="know">
              <div><Clock :size="14" aria-hidden="true" /><dt>Open</dt><dd><span class="num">{{ openText }}</span> every day</dd></div>
              <div><Tag :size="14" aria-hidden="true" /><dt>Room type</dt><dd>{{ room.category.name_en }}</dd></div>
              <div><Building2 :size="14" aria-hidden="true" /><dt>Building</dt><dd>{{ room.building.name_en }}</dd></div>
              <div><MapPin :size="14" aria-hidden="true" /><dt>Site</dt><dd>{{ room.location.name_en }}</dd></div>
              <div v-if="room.owner"><User :size="14" aria-hidden="true" /><dt>Owner</dt><dd>{{ room.owner.name_en }}</dd></div>
            </dl>
          </section>
        </div>
      </div>

      <aside v-if="!phone" class="card" aria-label="Book a time">
        <h2>Book a time</h2>
        <p v-if="room.is_private" class="private"><UserLock :size="13" aria-hidden="true" />Protocol and the room owner both check it</p>
        <TimePick :days="days" :today="today" :now="now()" :hours="hours" :busy="busy" :holidays="holidays" cta="Continue" @pick="pick" />
        <button type="button" class="more" @click="router.push({ name: 'book', params: { roomId } })">
          Several days? Pick on the calendar<ArrowRight :size="14" aria-hidden="true" />
        </button>
      </aside>
      <template v-else>
        <div class="book-bar">
          <p class="bar-text">
            <span class="st-now now" :class="line.tone">{{ line.text }}</span>
            <span class="bar-open">Open <span class="num">{{ openText }}</span></span>
          </p>
          <button type="button" class="bar-book" @click="sheetOpen = true">{{ bookWord }}</button>
        </div>
        <BottomSheet :open="sheetOpen" :title="bookWord" @close="sheetOpen = false">
          <p v-if="room.is_private" class="private"><UserLock :size="13" aria-hidden="true" />Protocol and the room owner both check it</p>
          <TimePick ref="picker" bare :days="days" :today="today" :now="now()" :hours="hours" :busy="busy" :holidays="holidays" cta="Continue" @pick="pick" />
          <template #foot>
            <button type="button" class="more" @click="router.push({ name: 'book', params: { roomId } })">Several days?</button>
            <button type="button" class="sheet-go" :disabled="!choice" @click="picker?.go()">
              <template v-if="choice">Continue<span class="go-time"> · <span class="num">{{ toTime(choice.a) }}–{{ toTime(choice.b) }}</span></span></template>
              <template v-else>Pick a start time</template>
            </button>
          </template>
        </BottomSheet>
      </template>
    </div>
  </section>
</template>

<style scoped>
/* The page padding is the shared .st-page one, the same as Find a room (owner, 20 Nov 2026). */
.room {
  display: grid;
  grid-template-columns: minmax(0, 1fr) 404px;
  gap: 36px;
  align-items: start;
}
.info {
  display: grid;
  gap: 26px;
  min-width: 0;
}
/* Photos: the big one, then the small ones in a row. */
.photos {
  display: grid;
  gap: 8px;
}
/* The photo takes the screen height that is left, so the name and facts show without scrolling
   (owner, 20 Nov 2026). */
.main {
  position: relative;
  overflow: hidden;
  height: clamp(240px, calc(100vh - 430px), 500px);
  border-radius: 18px;
  background: var(--color-field-disabled);
}
.count {
  position: absolute;
  right: 12px;
  bottom: 12px;
  z-index: 2;
  padding: 3px 9px;
  border-radius: 999px;
  background: rgba(20, 10, 8, 0.62);
  color: #fff;
  font-size: 12px;
  font-variant-numeric: tabular-nums;
}
.thumbs {
  display: flex;
  gap: 8px;
  overflow-x: auto;
  padding-bottom: 2px;
}
.thumbs button {
  flex: 0 0 auto;
  width: 96px;
  aspect-ratio: 4 / 3;
  overflow: hidden;
  padding: 0;
  border: 2px solid transparent;
  border-radius: 12px;
  background: var(--color-field-disabled);
  opacity: 0.72;
  cursor: pointer;
  transition: opacity 160ms ease, border-color 160ms ease;
}
.thumbs button[aria-current='true'] {
  border-color: var(--color-ink);
  opacity: 1;
}
.thumbs img {
  display: block;
  width: 100%;
  height: 100%;
  object-fit: cover;
}
@media (hover: hover) and (pointer: fine) {
  .thumbs button:hover {
    opacity: 1;
  }
}
/* Status, names and facts. */
.names {
  display: grid;
  gap: 8px;
}
.tags {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px 16px;
  margin: 0;
}
.lock {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  color: var(--color-warn);
  font-size: 12.5px;
  font-weight: 500;
}
/* Khmer over English (owner, 20 Nov 2026; DESIGN.md "Two Names Rule"). */
.kh {
  margin: 0;
  color: var(--color-ink);
  font-family: var(--font-kh);
  font-size: 28px;
  font-weight: 600;
  line-height: 1.4;
}
h1 {
  margin: -6px 0 0;
  color: var(--color-intaglio);
  font-size: 16px;
  font-weight: 500;
}
.facts {
  display: flex;
  flex-wrap: wrap;
  gap: 6px 18px;
  margin: 4px 0 0;
  color: var(--color-intaglio);
  font-size: 13.5px;
}
.facts > span {
  display: inline-flex;
  align-items: center;
  gap: 7px;
  white-space: nowrap;
}
/* Numbers in the page's own font, of one width (owner, 8 Dec 2026: not the code font). */
.num {
  font-weight: 400;
  font-variant-numeric: tabular-nums;
}
.about {
  max-width: 64ch;
  margin: 0;
  color: var(--color-ink-off);
}
/* In the room | Good to know */
.two {
  display: grid;
  grid-template-columns: minmax(0, 1.1fr) minmax(0, 1fr);
  gap: 32px;
  padding-top: 22px;
  border-top: 1px solid var(--color-rule);
}
.h-sec {
  margin: 0 0 12px;
  font-size: 13.5px;
  font-weight: 600;
}
.equip {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(150px, 1fr));
  gap: 10px 16px;
  margin: 0;
  padding: 0;
  list-style: none;
}
.equip li {
  display: flex;
  align-items: center;
  gap: 10px;
  font-size: 13.5px;
}
.ico {
  display: grid;
  flex: none;
  place-items: center;
  width: 34px;
  height: 34px;
  border-radius: 10px;
  background: var(--color-field-disabled);
  color: var(--color-intaglio);
}
.know {
  display: grid;
  margin: 0;
}
.know > div {
  display: grid;
  grid-template-columns: 22px 100px minmax(0, 1fr);
  align-items: center;
  gap: 8px;
  padding: 10px 0;
  border-top: 1px solid var(--color-rule);
  font-size: 13.5px;
}
.know > div:first-child {
  padding-top: 0;
  border-top: 0;
}
.know svg {
  color: var(--color-intaglio);
}
.know dt {
  color: var(--color-intaglio);
}
.know dd {
  min-width: 0;
  margin: 0;
}
/* The card stays on the right while the page scrolls. */
.card {
  position: sticky;
  top: 0; /* the page's own top padding already keeps it off the edge */
  padding: 24px;
  border-radius: 22px;
  background: var(--color-sheet);
  box-shadow: 0 14px 44px rgba(30, 22, 17, 0.12), 0 2px 6px rgba(30, 22, 17, 0.05);
}
.card h2 {
  margin: 0 0 4px;
  font-size: 19px;
  font-weight: 600;
  letter-spacing: -0.015em;
}
.private {
  display: flex;
  align-items: center;
  gap: 6px;
  margin: 0 0 14px;
  color: var(--color-warn);
  font-size: 12.5px;
}
.card :deep(.tp) {
  margin-top: 14px;
}
.more {
  display: flex;
  align-items: center;
  gap: 4px;
  margin: 12px auto 0;
  padding: 0;
  border: 0;
  background: none;
  color: var(--color-crimson);
  font: inherit;
  font-size: 13px;
  font-weight: 500;
  cursor: pointer;
}
@media (hover: hover) and (pointer: fine) {
  .more:hover {
    text-decoration: underline;
  }
}
/* Narrow: one column; the card comes right after the names and facts. */
@media (max-width: 1000px) {
  .room {
    grid-template-columns: minmax(0, 1fr);
    gap: 26px;
  }
  .main {
    height: auto;
    aspect-ratio: 16 / 10;
  }
  .info {
    display: contents;
  }
  .card {
    position: static;
    order: 1;
  }
  .about,
  .two {
    order: 2;
  }
}
@media (max-width: 640px) {
  .main {
    aspect-ratio: 4 / 3;
  }
  .thumbs button {
    width: 76px;
  }
  .names > .kh {
    font-size: 24px;
  }
  .two {
    grid-template-columns: minmax(0, 1fr);
    gap: 24px;
  }
  .know > div {
    grid-template-columns: 22px 92px minmax(0, 1fr);
  }
}
/* A phone (owner pick A, 8 Dec 2026; DESIGN.md "Phone"). The photo is wide and is swiped (no
   arrows); small bars under it show which photo is on, the long one in ink. "In the room" is
   pills that wrap. The book bar stays at the bottom, above the home bar, and the page keeps room
   for it, so the last line of "Good to know" is never under it. */
.dots,
.book-bar {
  display: none;
}
@media (max-width: 760px) {
  .room-page {
    padding-bottom: calc(104px + env(safe-area-inset-bottom));
  }
  .room {
    gap: 22px;
  }
  .photos {
    gap: 10px;
  }
  .main {
    aspect-ratio: 16 / 10;
  }
  .dots {
    display: flex;
    justify-content: center;
    gap: 6px;
  }
  .dots span {
    width: 6px;
    height: 6px;
    border-radius: 3px;
    background: var(--color-rule-strong);
    transition: width 220ms var(--ease-out-quint), background-color 220ms ease;
  }
  .dots span.on {
    width: 18px;
    background: var(--color-ink);
  }
  .names {
    gap: 4px;
  }
  .names > .kh {
    font-size: 24px;
  }
  h1 {
    margin: -4px 0 0;
    font-size: 15px;
  }
  .facts {
    gap: 6px 16px;
    margin-top: 6px;
    font-size: 13px;
  }
  .about {
    font-size: 14px;
    line-height: 1.55;
  }
  .two {
    gap: 22px;
    padding-top: 0;
    border-top: 0;
  }
  .h-sec {
    margin-bottom: 10px;
    font-size: 13px;
  }
  .equip {
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
  }
  .equip li {
    gap: 6px;
    height: 34px;
    padding: 0 14px 0 10px;
    border: 1px solid var(--color-rule);
    border-radius: 17px;
    background: var(--color-sheet);
    font-size: 13px;
  }
  .ico {
    width: auto;
    height: auto;
    background: none;
  }
  .book-bar {
    position: fixed;
    right: 0;
    bottom: 0;
    left: 0;
    z-index: 20;
    display: flex;
    align-items: center;
    gap: 12px;
    padding: 12px max(16px, env(safe-area-inset-right)) calc(12px + env(safe-area-inset-bottom))
      max(16px, env(safe-area-inset-left));
    border-top: 1px solid var(--color-rule);
    background: var(--color-sheet);
    box-shadow: 0 -6px 20px rgba(23, 4, 4, 0.06);
  }
  .bar-text {
    display: grid;
    flex: 1;
    gap: 2px;
    min-width: 0;
    margin: 0;
  }
  .bar-text .now {
    font-size: 13px;
    line-height: 1.3;
    white-space: normal;
  }
  .bar-open {
    color: var(--color-intaglio);
    font-size: 12.5px;
  }
  .bar-book,
  .sheet-go {
    flex: none;
    height: 48px;
    padding: 0 22px;
    border: 0;
    border-radius: 24px;
    background: var(--color-crimson-fill);
    color: #fff;
    font: inherit;
    font-size: 15px;
    font-weight: 500;
    cursor: pointer;
    -webkit-tap-highlight-color: transparent;
    transition: transform 160ms var(--ease-out-quint), background-color 150ms ease;
  }
  .bar-book:active,
  .sheet-go:active:not(:disabled) {
    transform: scale(0.97);
  }
  .sheet-go {
    padding: 0 20px;
    font-size: 14.5px;
  }
  .sheet-go:disabled {
    background: var(--color-field-disabled);
    color: var(--color-ink-off);
    cursor: not-allowed;
  }
  .more {
    margin: 0;
    min-height: var(--size-touch);
    font-size: 13.5px;
    white-space: nowrap;
  }
}
/* A narrow phone: the buttons keep their words whole; Continue leaves out the time, which the
   picked start time already shows. */
@media (max-width: 359px) {
  .bar-book {
    padding: 0 18px;
    font-size: 14px;
  }
  .go-time {
    display: none;
  }
}
@media (prefers-reduced-motion: reduce) {
  .dots span,
  .bar-book,
  .sheet-go {
    transition-duration: 1ms;
  }
}
</style>
