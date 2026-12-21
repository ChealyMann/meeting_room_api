<script setup lang="ts">
// My bookings (Staff), layout 2 "Folders on the left" (owner pick, 20 Nov 2026; no calendar: the
// owner removed it). On the left: search, then the folders Coming up (with Waiting and Confirmed
// under it) and Past & cancelled, each with its count. On the right: the To review soft rows
// (look E) grouped by day; only the rows scroll on a laptop. The row's cream footer says where the
// booking is and what happens next. A row opens its details; ?booking=<id> opens them too.
// Status always has an icon, never a dot.
// On a phone (owner picks, 21 Dec 2026; DESIGN.md "Phone"): no title; one row with the tabs Coming
// up and Past and, at their right, round buttons (search, Status on Coming up, refresh); a tap on
// search turns the row into the search box with Cancel. Coming up: a "Next meeting" card
// with the room's photo, then "After that" with a calendar date column on the left (today in a
// crimson circle) and one MyBookingCard per booking. Past: newest first under month heads. Every
// card says its status with its icon (owner, 21 Dec 2026). No floating Book a room (owner, 9 Dec
// 2026): Find a room is a tab.
import {
  Ban,
  Building2,
  Check,
  CalendarDays,
  CircleCheck,
  CircleX,
  Clock,
  ListFilter,
  MapPin,
  Monitor,
  Navigation,
  Plus,
  Radio,
  Search,
  UserLock,
  Users,
  Utensils,
  Wrench,
} from 'lucide-vue-next'
import { computed, nextTick, onMounted, ref, type Component } from 'vue'
import { useRoute, useRouter } from 'vue-router'

import { api } from '../../api'
import { listBookableRooms, listMyBookings } from '../../api/staff'
import type { BookingDetail, BookingListItem } from '../../api/types'
import BaseButton from '../../components/base/BaseButton.vue'
import BottomSheet from '../../components/base/BottomSheet.vue'
import EmptyState from '../../components/list/EmptyState.vue'
import ListSearch from '../../components/list/ListSearch.vue'
import OfflineNote from '../../components/list/OfflineNote.vue'
import RefreshButton from '../../components/list/RefreshButton.vue'
import RoomPhoto from '../../components/RoomPhoto.vue'
import SoftRow from '../../components/SoftRow.vue'
import { useLiveRefresh } from '../../composables/useLiveRefresh'
import { usePhone } from '../../composables/usePhone'
import { mapSearchUrl } from '../../utils/mapLink'
import { startsAt } from '../../utils/reviewQueue'
import { phnomPenhClock, phnomPenhDate, sentLabel } from '../../utils/time'
import BookingDetailDialog from './BookingDetailDialog.vue'
import { prefetchBooking } from './bookingCache'
import MyBookingCard, { type CardIcon } from './MyBookingCard.vue'
import { dateNumber, monthShort, weekdayShort } from './rules'
import './staff.css'

const route = useRoute()
const router = useRouter()
const phone = usePhone()

const items = ref<BookingListItem[]>([])
const covers = ref<Record<number, string | null>>({})
const loaded = ref(false)
const failed = ref(false)
const tab = ref<'soon' | 'past'>('soon')
const now = ref(new Date())

const PAST = ['REJECTED', 'CANCELLED', 'COMPLETED']
const WAITING = ['PENDING_PROTOCOL', 'PENDING_OWNER']
/** The session the row shows: the next one not ended, else the first. */
const sessionOf = (b: BookingListItem) => b.next_session ?? b.first_session
const startOf = (b: BookingListItem) => `${sessionOf(b).date} ${sessionOf(b).start_time}`
const today = computed(() => phnomPenhDate(now.value))
const hhmm = (t: string) => t.slice(0, 5)

const query = ref('')
const matches = (b: BookingListItem) => {
  const q = query.value.trim().toLowerCase()
  return !q || [b.meeting_title, b.room.name_en, b.room.name_kh, b.reference_code].some((text) => text.toLowerCase().includes(q))
}
const soon = computed(() => items.value.filter((b) => !PAST.includes(b.display_status) && matches(b)).sort((x, y) => (startOf(x) < startOf(y) ? -1 : 1)))
const past = computed(() => items.value.filter((b) => PAST.includes(b.display_status) && matches(b)).sort((x, y) => (startOf(x) < startOf(y) ? 1 : -1)))

type Status = 'all' | 'wait' | 'ok'
const status = ref<Status>('all')
const isWaiting = (b: BookingListItem) => WAITING.includes(b.display_status)
const shownSoon = computed(() => soon.value.filter((b) => status.value === 'all' || (status.value === 'wait') === isWaiting(b)))
const shown = computed(() => (tab.value === 'soon' ? shownSoon.value : past.value))

/** A session under way right now (only a confirmed booking meets). */
const isLive = (b: BookingListItem) => {
  const s = b.next_session
  const clock = phnomPenhClock(now.value)
  return b.display_status === 'CONFIRMED' && !!s && s.date === today.value && hhmm(s.start_time) <= clock && clock < hhmm(s.end_time)
}

const longDay = (iso: string) => `${weekdayShort(iso)} ${dateNumber(iso)} ${monthShort(iso)}`
/** The rows by the day of the session they show. */
const days = computed(() => {
  const map = new Map<string, BookingListItem[]>()
  for (const b of shown.value) {
    const d = sessionOf(b).date
    if (!map.has(d)) map.set(d, [])
    map.get(d)!.push(b)
  }
  return [...map].map(([date, list]) => ({ date, list, isToday: date === today.value && tab.value === 'soon' }))
})

/** The folders on the left: a folder picks the tab and the status filter at once. */
const folders = computed(() => {
  const waiting = soon.value.filter(isWaiting).length
  return [
    { key: 'soon-all', tab: 'soon' as const, status: 'all' as const, label: 'Coming up', icon: CalendarDays, count: soon.value.length, sub: false },
    { key: 'soon-wait', tab: 'soon' as const, status: 'wait' as const, label: 'Waiting', icon: Clock, count: waiting, sub: true },
    { key: 'soon-ok', tab: 'soon' as const, status: 'ok' as const, label: 'Confirmed', icon: CircleCheck, count: soon.value.length - waiting, sub: true },
    { key: 'past', tab: 'past' as const, status: 'all' as const, label: 'Past & cancelled', icon: Check, count: past.value.length, sub: false },
  ]
})
const isOpen = (f: { tab: 'soon' | 'past'; status: Status }) => tab.value === f.tab && (f.tab === 'past' || status.value === f.status)
function openFolder(f: { tab: 'soon' | 'past'; status: Status }) {
  tab.value = f.tab
  status.value = f.status
}

/** The footer's left side: the status with its icon, and what happens next. */
interface State {
  tone: 'ok' | 'wait' | 'off' | 'bad'
  icon: Component
  word: string
  next: string
}
function stateOf(b: BookingListItem): State {
  if (isLive(b)) return { tone: 'ok', icon: Radio, word: 'Happening now', next: `Until ${hhmm(b.next_session!.end_time)} · your door pass works until then` }
  switch (b.display_status) {
    case 'CONFIRMED':
      return { tone: 'ok', icon: CircleCheck, word: 'Confirmed', next: b.has_it ? 'Door pass ready · IT sets up the room' : 'Door pass ready' }
    case 'SETUP_IN_PROGRESS':
      return { tone: 'wait', icon: Wrench, word: 'IT setup', next: 'IT is getting the room ready' }
    case 'PENDING_PROTOCOL':
      return { tone: 'wait', icon: Clock, word: 'Waiting for Protocol', next: b.room.is_private ? 'Protocol checks it next, then the room owner' : 'Protocol checks it next' }
    case 'PENDING_OWNER':
      return { tone: 'wait', icon: Clock, word: 'Waiting for the room owner', next: 'Private room · the owner decides' }
    case 'REJECTED':
      return { tone: 'bad', icon: CircleX, word: 'Rejected', next: 'Open it to see the reason' }
    case 'CANCELLED':
      return { tone: 'off', icon: Ban, word: 'Cancelled', next: 'This booking was cancelled' }
    default:
      return { tone: 'off', icon: Check, word: 'Completed', next: 'This meeting is over' }
  }
}
const soonText = (b: BookingListItem) => {
  if (tab.value !== 'soon' || isLive(b) || sessionOf(b).date !== today.value) return ''
  const text = startsAt(sessionOf(b).date, sessionOf(b).start_time, now.value)
  return text === 'Started' ? '' : text
}
const moreText = (b: BookingListItem) => (b.session_count > 1 ? `${b.session_count} days` : null)
const place = (b: BookingListItem) => [b.room.floor?.floor_label, b.room.building?.short_name || b.room.building?.name_en].filter(Boolean).join(' · ')

/** `quiet`: the live refresh — what is shown stays when it fails. */
async function loadList(quiet = false) {
  try {
    items.value = (await listMyBookings(api, { page: 1, size: 100 })).items
    now.value = new Date()
    failed.value = false
  } catch (err) {
    if (quiet) throw err
    failed.value = true
  } finally {
    loaded.value = true
  }
}
const live = useLiveRefresh(() => loadList(true))

onMounted(async () => {
  await loadList()
  // Photos are a nice extra: without them the rows still work.
  listBookableRooms(api, { size: 100 })
    .then((page) => (covers.value = Object.fromEntries(page.items.map((r) => [r.id, r.cover_photo?.url ?? null]))))
    .catch(() => undefined)
})

const openId = computed(() => {
  const id = Number(route.query.booking)
  return Number.isInteger(id) && id > 0 ? id : null
})
const openBooking = (id: number) => router.replace({ query: { ...route.query, booking: String(id) } })
const closeBooking = () => {
  const { booking: _drop, ...rest } = route.query
  void _drop
  router.replace({ query: rest })
}
function changed(detail: BookingDetail) {
  items.value = items.value.map((b) =>
    b.id === detail.id ? { ...b, status: detail.status, display_status: detail.display_status, version: detail.version } : b,
  )
}
const coverOf = (roomId: number) => covers.value[roomId] ?? null
/** What the list knows of a booking, for the panel's head before the booking loads. */
function previewOf(id: number) {
  const b = items.value.find((x) => x.id === id)
  return b ? { title: b.meeting_title, reference: b.reference_code, room: b.room.name_en } : null
}

// --- A phone -------------------------------------------------------------------------------------
/** The Status sheet (Coming up only). */
const sheet = ref(false)
const STATUS_WORD: Record<Status, string> = { all: 'All', wait: 'Waiting', ok: 'Confirmed' }
const statusChoices = computed(() => {
  const waiting = soon.value.filter(isWaiting).length
  return [
    { key: 'all' as const, label: 'All coming up', help: 'Every booking still to come', icon: CalendarDays, n: soon.value.length },
    { key: 'wait' as const, label: 'Waiting', help: 'Protocol or the room owner decides', icon: Clock, n: waiting },
    { key: 'ok' as const, label: 'Confirmed', help: 'The room is yours', icon: CircleCheck, n: soon.value.length - waiting },
  ]
})
/** The search box takes the tabs' row while it is open, and stays open while a search is set. */
const searchOpen = ref(false)
const topRow = ref<HTMLElement | null>(null)
async function openSearch() {
  searchOpen.value = true
  await nextTick()
  // preventScroll: focus must not scroll the page under the row (DESIGN.md "Phone").
  topRow.value?.querySelector<HTMLInputElement>('input[type="search"]')?.focus({ preventScroll: true })
}
function closeSearch() {
  query.value = ''
  searchOpen.value = false
}
const showLabel = computed(() => (shownSoon.value.length === 1 ? 'Show 1 booking' : `Show ${shownSoon.value.length} bookings`))
/** The card's status line (owner, 21 Dec 2026: every card says its status, so a new user never has
 *  to open a booking to know it): Confirmed in green, Waiting in amber, Completed and Cancelled in
 *  grey, Rejected in crimson. `said` is the full status for a screen reader. */
function cardStatus(b: BookingListItem): { line: { tone: State['tone']; icon: CardIcon; word: string; short?: string }; said: string } {
  const s = stateOf(b)
  if (isLive(b)) return { line: { tone: s.tone, icon: 'live', word: s.word }, said: s.word }
  const icon: Record<string, CardIcon> = {
    CONFIRMED: 'ok',
    SETUP_IN_PROGRESS: 'setup',
    PENDING_PROTOCOL: 'wait',
    PENDING_OWNER: 'wait',
    REJECTED: 'bad',
    CANCELLED: 'cancelled',
  }
  const word: Record<string, string> = { PENDING_OWNER: 'Waiting for room owner' }
  const short = WAITING.includes(b.display_status) ? 'Waiting' : undefined
  return { line: { tone: s.tone, icon: icon[b.display_status] ?? 'done', word: word[b.display_status] ?? s.word, short }, said: s.word }
}
const roomLine = (b: BookingListItem) => [b.room.name_en, place(b)].filter(Boolean).join(' · ')
const bookings = (n: number) => (n === 1 ? '1 booking' : `${n} bookings`)

/** Coming up: the first booking to come, as the big card on top. */
const nextOne = computed(() => (tab.value === 'soon' ? (shownSoon.value[0] ?? null) : null))
const nextWhen = (b: BookingListItem) => {
  const d = sessionOf(b).date
  return `${d === today.value ? 'Today' : longDay(d)} · ${hhmm(sessionOf(b).start_time)}–${hhmm(sessionOf(b).end_time)}`
}
/** The words at the right of "Next meeting": under way, or how soon it starts today. */
const nextSoon = computed(() => {
  const b = nextOne.value
  if (!b) return null
  if (isLive(b)) return { live: true, text: 'Happening now' }
  const text = soonText(b)
  return text ? { live: false, text } : null
})

interface PhoneDay {
  date: string
  isToday: boolean
  list: BookingListItem[]
}
function byDay(list: BookingListItem[]): PhoneDay[] {
  const map = new Map<string, BookingListItem[]>()
  for (const b of list) {
    const d = sessionOf(b).date
    if (!map.has(d)) map.set(d, [])
    map.get(d)!.push(b)
  }
  return [...map].map(([date, rows]) => ({ date, list: rows, isToday: date === today.value && tab.value === 'soon' }))
}
const monthWord = (iso: string) => new Date(`${iso}T00:00:00Z`).toLocaleString('en-GB', { month: 'long', timeZone: 'UTC' })
/** The phone's lists under their heads: "After that" on Coming up, one head a month on Past. */
const phoneGroups = computed(() => {
  if (tab.value === 'soon') {
    const rest = shownSoon.value.slice(1)
    return rest.length ? [{ key: 'after', title: 'After that', count: bookings(rest.length), days: byDay(rest) }] : []
  }
  const map = new Map<string, BookingListItem[]>()
  for (const b of past.value) {
    const key = sessionOf(b).date.slice(0, 7)
    if (!map.has(key)) map.set(key, [])
    map.get(key)!.push(b)
  }
  const year = today.value.slice(0, 4)
  return [...map].map(([key, list]) => ({
    key,
    title: key.startsWith(year) ? monthWord(`${key}-01`) : `${monthWord(`${key}-01`)} ${key.slice(0, 4)}`,
    count: bookings(list.length),
    days: byDay(list),
  }))
})
function pickTab(next: 'soon' | 'past') {
  tab.value = next
  if (next === 'past') status.value = 'all'
}
</script>

<template>
  <section class="st-page my-page">
    <header class="head" :class="{ 'sr-only': phone }">
      <h1>My bookings</h1>
      <div v-if="!phone" class="actions">
        <RefreshButton :live="live" />
        <BaseButton variant="primary" @click="router.push({ name: 'find-room' })"><Plus aria-hidden="true" />Book a room</BaseButton>
      </div>
    </header>
    <OfflineNote :live="live" class="offline" />

    <!-- A phone: the tabs, then one row of round controls (DESIGN.md "Phone"). -->
    <template v-if="phone">
      <div ref="topRow" class="ph-top">
        <div v-if="searchOpen" class="ph-search" role="search">
          <ListSearch pill :value="query" label="Search my bookings by title, room or reference" placeholder="Title, room or reference" @search="query = $event" />
          <button type="button" class="ph-cancel" @click="closeSearch">Cancel</button>
        </div>
        <template v-else>
          <div class="ph-tabs" role="tablist" aria-label="My bookings">
            <button type="button" role="tab" :aria-selected="tab === 'soon'" :class="{ on: tab === 'soon' }" @click="pickTab('soon')">
              Coming up<em>{{ soon.length }}</em>
            </button>
            <button type="button" role="tab" :aria-selected="tab === 'past'" :class="{ on: tab === 'past' }" @click="pickTab('past')">
              Past<em>{{ past.length }}</em>
            </button>
          </div>
          <div class="ph-tools">
            <button type="button" class="btn pill round search-btn" aria-label="Search my bookings" @click="openSearch"><Search aria-hidden="true" /></button>
            <button
              v-if="tab === 'soon'"
              type="button"
              class="btn pill round status-btn"
              :class="{ on: status !== 'all' }"
              :aria-label="`Status: ${STATUS_WORD[status]}`"
              aria-haspopup="dialog"
              @click="sheet = true"
            >
              <ListFilter aria-hidden="true" /><span v-if="status !== 'all'" class="badge" aria-hidden="true">1</span>
            </button>
            <RefreshButton :live="live" pill />
          </div>
        </template>
      </div>
      <BottomSheet :open="sheet" title="Status" @close="sheet = false">
        <div class="choices" role="radiogroup" aria-label="Show">
          <button
            v-for="c in statusChoices"
            :key="c.key"
            type="button"
            role="radio"
            class="choice"
            :class="c.key"
            :aria-checked="status === c.key"
            @click="status = c.key"
          >
            <span class="choice-icon"><component :is="c.icon" aria-hidden="true" /></span>
            <span class="choice-text"><b>{{ c.label }}</b><span>{{ c.help }}</span></span>
            <span class="choice-n">{{ c.n }}</span>
            <span class="choice-mark" aria-hidden="true" />
          </button>
        </div>
        <template #foot>
          <button type="button" class="sheet-clear" :disabled="status === 'all'" @click="status = 'all'">Clear</button>
          <button type="button" class="btn primary sheet-show" @click="sheet = false">{{ showLabel }}</button>
        </template>
      </BottomSheet>
    </template>

    <div class="frame">
      <nav v-if="!phone" class="folders" aria-label="My bookings">
        <label class="search">
          <Search aria-hidden="true" />
          <input v-model="query" type="search" placeholder="Title, room or reference" aria-label="Search my bookings by title, room or reference" />
        </label>
        <div class="folder-list">
          <template v-for="f in folders" :key="f.key">
            <span v-if="f.key === 'past'" class="sep" aria-hidden="true" />
            <button type="button" class="folder" :class="[f.key, { sub: f.sub }]" :aria-current="isOpen(f) ? 'page' : undefined" @click="openFolder(f)">
              <component :is="f.icon" aria-hidden="true" />
              <span class="label">{{ f.label }}</span>
              <span class="n mono">{{ f.count }}</span>
            </button>
          </template>
        </div>
      </nav>

      <div class="main">
        <p v-if="failed" class="st-empty" role="alert"><b>Your bookings could not load</b></p>
        <EmptyState v-else-if="loaded && query.trim() && !shown.length" title="Nothing found" :text="`No bookings match “${query.trim()}”.`">
          <BaseButton @click="query = ''">Clear search</BaseButton>
        </EmptyState>
        <EmptyState v-else-if="loaded && tab === 'soon' && !soon.length" title="Nothing coming up" text="Book a room and it shows here.">
          <BaseButton variant="primary" @click="router.push({ name: 'find-room' })">Book a room</BaseButton>
        </EmptyState>
        <EmptyState v-else-if="loaded && tab === 'soon' && !shownSoon.length" title="Nothing here" :text="status === 'wait' ? 'No booking is waiting for approval.' : 'No confirmed booking coming up.'">
          <BaseButton @click="status = 'all'">Show all</BaseButton>
        </EmptyState>
        <EmptyState v-else-if="loaded && tab === 'past' && !past.length" title="Nothing here yet" text="Past, cancelled and not approved bookings show here." />
        <template v-else-if="loaded && phone">
          <section v-if="nextOne" class="next" aria-labelledby="next-head">
            <div class="ph-sec first">
              <h2 id="next-head">Next meeting</h2>
              <span v-if="nextSoon" class="next-soon" :class="{ live: nextSoon.live }"
                ><component :is="nextSoon.live ? Radio : Clock" aria-hidden="true" />{{ nextSoon.text }}</span
              >
            </div>
            <article class="next-card" :class="{ live: isLive(nextOne) }">
              <RoomPhoto class="next-photo" :path="coverOf(nextOne.room.id)" :alt="nextOne.room.name_en" eager />
              <div class="next-body">
                <span v-if="!isLive(nextOne)" class="next-state" :class="cardStatus(nextOne).line.tone"
                  ><component :is="stateOf(nextOne).icon" aria-hidden="true" />{{ stateOf(nextOne).word }}</span
                >
                <h3 class="next-title">{{ nextOne.meeting_title }}</h3>
                <ul class="next-facts">
                  <li><CalendarDays aria-hidden="true" /><span>{{ nextWhen(nextOne) }}</span></li>
                  <li><MapPin aria-hidden="true" /><span class="cut">{{ roomLine(nextOne) }}</span></li>
                </ul>
                <div class="next-actions">
                  <button type="button" class="btn primary pill next-open" @pointerdown.passive="prefetchBooking(nextOne.id)" @click="openBooking(nextOne.id)">Open booking</button>
                  <a v-if="mapSearchUrl(nextOne.room.map_query)" class="btn pill next-map" :href="mapSearchUrl(nextOne.room.map_query)!" target="_blank" rel="noopener"
                    ><Navigation aria-hidden="true" />Get directions</a
                  >
                </div>
              </div>
            </article>
          </section>
          <section v-for="g in phoneGroups" :key="g.key" class="ph-group" :aria-labelledby="`ph-${g.key}`">
            <div class="ph-sec" :class="{ first: tab === 'past' && g === phoneGroups[0] }">
              <h2 :id="`ph-${g.key}`">{{ g.title }}</h2>
              <span class="count">{{ g.count }}</span>
            </div>
            <section v-for="d in g.days" :key="d.date" class="ph-day" :aria-label="d.isToday ? 'Today' : longDay(d.date)">
              <div class="ph-date" :class="{ today: d.isToday }" aria-hidden="true">
                <small>{{ weekdayShort(d.date).toUpperCase() }}</small><b>{{ dateNumber(d.date) }}</b>
              </div>
              <ul class="ph-list">
                <MyBookingCard
                  v-for="b in d.list"
                  :key="b.id"
                  :start="hhmm(sessionOf(b).start_time)"
                  :end="hhmm(sessionOf(b).end_time)"
                  :title="b.meeting_title"
                  :room="roomLine(b)"
                  :status="cardStatus(b).line"
                  :said="cardStatus(b).said"
                  :is-private="b.room.is_private"
                  :days="moreText(b)"
                  :food="b.has_catering"
                  :it="b.has_it"
                  :live="isLive(b)"
                  @prefetch="prefetchBooking(b.id)"
                  @open="openBooking(b.id)"
                />
              </ul>
            </section>
          </section>
        </template>
        <template v-else-if="loaded">
          <section v-for="d in days" :key="d.date" class="day">
            <h2 class="day-head" :class="{ today: d.isToday }">
              {{ d.isToday ? `Today · ${longDay(d.date)}` : longDay(d.date) }}
              <span class="n mono">{{ String(d.list.length).padStart(2, '0') }}</span>
            </h2>
            <ul class="rows">
              <SoftRow
                v-for="b in d.list"
                :key="b.id"
                :class="{ 'is-live': isLive(b), 'is-past': tab === 'past' }"
                :start="hhmm(sessionOf(b).start_time)"
                :end="hhmm(sessionOf(b).end_time)"
                :day="d.isToday ? 'Today' : `${weekdayShort(d.date)} ${dateNumber(d.date)}`"
                :more="moreText(b)"
                :photo="coverOf(b.room.id)"
                :photo-alt="b.room.name_en"
                :reference="b.reference_code"
                :title="b.meeting_title"
                :soon="d.isToday"
                :sent="sentLabel(b.created_at, now)"
                @pointerdown.passive="prefetchBooking(b.id)"
                @open="openBooking(b.id)"
              >
                <template #line>
                  <span class="bit"><MapPin aria-hidden="true" /><span class="kh">{{ b.room.name_kh }}</span></span>
                  <span class="bit">{{ b.room.name_en }}</span>
                  <span v-if="place(b)" class="bit"><Building2 aria-hidden="true" />{{ place(b) }}</span>
                  <span class="bit"><Users aria-hidden="true" /><span class="mono">{{ b.attendees }}</span></span>
                </template>
                <template v-if="b.room.is_private || b.has_catering || b.has_it" #tags>
                  <span v-if="b.room.is_private" class="soft-tag warn"><UserLock aria-hidden="true" />Private</span>
                  <span v-if="b.has_catering" class="soft-tag"><Utensils aria-hidden="true" />Food</span>
                  <span v-if="b.has_it" class="soft-tag"><Monitor aria-hidden="true" />IT help</span>
                </template>
                <template #lead>
                  <span class="stt" :class="stateOf(b).tone"><component :is="stateOf(b).icon" aria-hidden="true" />{{ stateOf(b).word }}</span>
                  <span class="nx">{{ stateOf(b).next }}</span>
                </template>
                <template v-if="soonText(b)" #status>
                  <span class="soon-pill"><Clock aria-hidden="true" />{{ soonText(b) }}</span>
                </template>
              </SoftRow>
            </ul>
          </section>
        </template>
      </div>
    </div>

    <BookingDetailDialog
      v-if="openId"
      :booking-id="openId"
      :cover="coverOf(items.find((b) => b.id === openId)?.room.id ?? 0)"
      :preview="previewOf(openId)"
      @close="closeBooking"
      @changed="changed"
    />
  </section>
</template>

<style scoped>
.head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
}
.head h1 {
  margin: 0;
  font-size: 30px;
  font-weight: 600;
  letter-spacing: -0.025em;
  line-height: 1.15;
}
.actions {
  display: flex;
  gap: 8px;
}
.offline {
  margin: 16px 0 0;
}
/* Folders on the left, the rows on the right (layout 2, owner pick 20 Nov 2026) */
.frame {
  display: grid;
  grid-template-columns: 248px minmax(0, 1fr);
  gap: 28px;
  align-items: start;
  margin-top: 22px;
}
.folders {
  display: grid;
  gap: 14px;
}
.search {
  position: relative;
}
.search svg {
  position: absolute;
  top: 50%;
  left: 12px;
  width: 15px;
  height: 15px;
  color: var(--color-ink-off);
  transform: translateY(-50%);
  pointer-events: none;
}
.search input {
  box-sizing: border-box;
  width: 100%;
  height: 38px;
  padding: 0 12px 0 36px;
  border: 1px solid var(--color-rule-strong);
  border-radius: 11px;
  outline: none;
  background: var(--color-sheet);
  color: var(--color-ink);
  font: inherit;
  font-size: 13px;
}
.search input:focus {
  border-color: var(--color-crimson);
  box-shadow: 0 0 0 3px rgba(153, 27, 27, 0.12);
}
.folder-list {
  display: grid;
  gap: 2px;
}
.folder {
  display: grid;
  grid-template-columns: 18px minmax(0, 1fr) auto;
  align-items: center;
  gap: 10px;
  height: 40px;
  padding: 0 12px;
  border: 0;
  border-radius: 10px;
  background: none;
  color: var(--color-intaglio);
  font: inherit;
  font-size: 14px;
  font-weight: 500;
  text-align: left;
  cursor: pointer;
  transition:
    background-color 140ms ease,
    color 140ms ease;
}
.folder svg {
  width: 16px;
  height: 16px;
}
.folder.sub {
  grid-template-columns: 16px minmax(0, 1fr) auto;
  height: 36px;
  padding-left: 30px;
  font-size: 13.5px;
  font-weight: 400;
}
.folder.sub svg {
  width: 14px;
  height: 14px;
}
.folder.soon-wait svg {
  color: var(--color-warn);
}
.folder.soon-ok svg {
  color: var(--color-ok);
}
.folder .label {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.folder .n {
  color: var(--color-ink-off);
  font-size: 12px;
}
.folder[aria-current='page'] {
  background: var(--color-sheet);
  box-shadow:
    0 1px 3px rgba(42, 28, 19, 0.08),
    inset 0 0 0 1px var(--color-rule);
  color: var(--color-ink);
}
.folder[aria-current='page'] .n {
  color: var(--color-crimson);
}
.folder:focus-visible {
  outline: 2px solid var(--color-crimson);
  outline-offset: 2px;
}
.sep {
  height: 1px;
  margin: 8px 12px;
  background: var(--color-rule);
}
.main {
  min-width: 0;
}
.n {
  font-weight: 500;
}
/* Day groups (same head as To review) */
.day + .day {
  margin-top: 18px;
}
.day-head {
  position: sticky;
  top: 0;
  z-index: 3;
  /* Its own layer: Safari paints a row's photo tag (backdrop blur) above a plain sticky head. */
  transform: translateZ(0);
  display: flex;
  align-items: baseline;
  gap: 8px;
  margin: 0 0 12px;
  padding: 10px 2px 8px;
  border-bottom: 1px solid var(--color-rule-strong);
  background: var(--color-paper);
  color: var(--color-intaglio);
  font-size: 11.5px;
  font-weight: 600;
  letter-spacing: 0.08em;
  text-transform: uppercase;
}
/* While stuck, the space under the head's line is covered too (fading out), so a row sliding
   under it never shows a cut edge in that gap (owner, 20 Nov 2026). */
.day-head::after {
  content: '';
  position: absolute;
  top: 100%;
  right: 0;
  left: 0;
  height: 14px;
  margin-top: 1px;
  background: linear-gradient(var(--color-paper) 55%, transparent);
  pointer-events: none;
}
.day-head.today::after {
  margin-top: 2px;
}
.day:first-child .day-head {
  padding-top: 0;
}
.day-head .n {
  letter-spacing: 0;
}
.day-head.today {
  border-bottom: 2px solid var(--color-crimson);
  color: var(--color-crimson);
}
.day-head.today .n {
  color: var(--color-crimson);
}
/* The rows stack under the day head (z-index 3), even where Safari puts a row on its own layer. */
.rows {
  position: relative;
  z-index: 0;
  margin: 0;
  padding: 0;
}
/* The row's footer: status + what happens next on the left */
.stt {
  display: inline-flex;
  align-items: center;
  gap: 7px;
  font-size: 13.5px;
  font-weight: 600;
  white-space: nowrap;
}
.stt svg {
  width: 15px;
  height: 15px;
}
.stt.ok {
  color: var(--color-ok);
}
.stt.wait {
  color: var(--color-warn);
}
.stt.off {
  color: var(--color-ink-off);
}
.stt.bad {
  color: var(--color-crimson);
}
.nx {
  min-width: 0;
  overflow: hidden;
  padding-left: 12px;
  border-left: 1px solid var(--color-rule-strong);
  text-overflow: ellipsis;
  white-space: nowrap;
}
.soon-pill {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  height: 26px;
  padding: 0 10px;
  border: 1px solid var(--color-danger-line);
  border-radius: 999px;
  background: var(--color-sheet);
  color: var(--color-crimson);
  font-size: 12.5px;
  font-weight: 500;
  white-space: nowrap;
}
.soon-pill svg {
  width: 13px;
  height: 13px;
}
.rows :deep(.soft-row.is-live) {
  border-color: color-mix(in srgb, var(--color-ok) 45%, transparent);
}
.rows :deep(.soft-row.is-live .time) {
  background: color-mix(in srgb, var(--color-ok) 14%, transparent);
  color: var(--color-ok);
}
.rows :deep(.soft-row.is-past .photo img) {
  filter: saturate(0.55);
}
@media (hover: hover) and (pointer: fine) {
  .folder:not([aria-current='page']):hover {
    background: var(--color-field-disabled);
    color: var(--color-ink);
  }
}
/* Laptop and wider: the page stays still and only the rows scroll (owner, 20 Nov 2026). */
@media (min-width: 861px) {
  .my-page {
    overflow: hidden;
    padding-bottom: 0;
  }
  .frame {
    flex: 1;
    min-height: 0;
    align-items: stretch;
  }
  .folders {
    align-self: start;
  }
  .main {
    min-height: 0;
    /* The scrollbar sits in the page's right padding, so the rows end under the Book a room button. */
    margin-right: -14px;
    padding: 0 1px 32px 0;
    overflow-y: auto;
    scrollbar-gutter: stable;
  }
}
/* iPad and smaller (owner, 20 Nov 2026): a folder column would squeeze each row into its narrow
   look, so the folders become one line over the list, search at its right, and the rows get the
   full width. Above 860px only the rows still scroll. */
@media (max-width: 1280px) {
  .frame {
    grid-template-columns: minmax(0, 1fr);
    grid-template-rows: auto minmax(0, 1fr);
    gap: 16px;
    margin-top: 18px;
  }
  .folders {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 10px 16px;
  }
  .search {
    order: 2;
    flex: 1 1 190px;
    max-width: 300px;
    margin-left: auto;
  }
  .folder-list {
    display: flex;
    flex-wrap: wrap;
    gap: 4px;
  }
  .folder,
  .folder.sub {
    grid-template-columns: auto auto auto;
    gap: 8px;
    height: 38px;
    padding: 0 14px;
    font-size: 13.5px;
  }
  .sep {
    display: none;
  }
}
/* Touch screens: 44px targets for a finger. */
@media (pointer: coarse) {
  .search input,
  .folder,
  .folder.sub {
    height: 44px;
  }
}
/* iPad portrait and phone: search across the full width, the folders under it. */
@media (max-width: 860px) {
  .search {
    order: 0;
    flex-basis: 100%;
    max-width: none;
    margin-left: 0;
  }
}
@media (max-width: 640px) {
  .head h1 {
    font-size: 22px;
    white-space: nowrap;
  }
  .nx {
    flex-basis: 100%;
    padding-left: 0;
    border-left: 0;
    white-space: normal;
  }
}
/* --- A phone (owner pick B2, 9 Dec 2026; DESIGN.md "Phone") ------------------------------ */
/* One row (owner, 21 Dec 2026): the tabs (words with a crimson line under the open one, as the IT
   pages) and, at their right, round 44px buttons. */
.ph-top {
  display: flex;
  align-items: center;
  gap: 8px;
  min-height: 50px;
  border-bottom: 1px solid var(--color-rule);
}
.ph-tabs {
  display: flex;
  align-self: stretch;
  gap: 22px;
  min-width: 0;
}
.ph-tabs button {
  margin-bottom: -1px;
  padding: 0;
  border: 0;
  border-bottom: 2px solid transparent;
  background: none;
  color: var(--color-intaglio);
  font: inherit;
  font-size: 14px;
  white-space: nowrap;
  cursor: pointer;
  touch-action: manipulation;
  -webkit-tap-highlight-color: transparent;
}
.ph-tabs button.on {
  border-bottom-color: var(--color-crimson);
  color: var(--color-ink);
  font-weight: 500;
}
.ph-tabs button:focus-visible {
  outline: 2px solid var(--color-crimson);
  outline-offset: 2px;
}
.ph-tabs em {
  margin-left: 5px;
  font-style: normal;
  font-variant-numeric: tabular-nums;
}
.ph-tools {
  display: flex;
  gap: 6px;
  margin-left: auto;
}
.round {
  position: relative;
  flex: none;
  width: var(--size-touch);
  padding: 0;
}
.round svg {
  width: 18px;
  height: 18px;
}
.badge {
  position: absolute;
  top: -3px;
  right: -3px;
  min-width: 18px;
  height: 18px;
  padding: 0 5px;
  box-sizing: border-box;
  border-radius: 9px;
  background: var(--color-crimson-fill);
  color: #fff;
  font-size: 11px;
  font-weight: 600;
  line-height: 18px;
  text-align: center;
}
/* Search open: the box takes the whole row, Cancel at its right clears it and brings the tabs back. */
.ph-search {
  display: flex;
  flex: 1;
  align-items: center;
  gap: 8px;
  min-width: 0;
  padding: 6px 0;
}
.ph-cancel {
  flex: none;
  height: var(--size-touch);
  padding: 0 4px;
  border: 0;
  background: none;
  color: var(--color-crimson);
  font: inherit;
  font-size: 14.5px;
  font-weight: 500;
  cursor: pointer;
  touch-action: manipulation;
  -webkit-user-select: none;
  user-select: none;
}
.ph-cancel:focus-visible {
  outline: 2px solid var(--color-crimson);
  outline-offset: 2px;
}
/* A narrow phone (under 360px): the tabs and buttons sit closer, so they fit on one row. */
@media (max-width: 359px) {
  .ph-tabs {
    gap: 14px;
  }
  .ph-tabs button {
    font-size: 13.5px;
  }
  .ph-tools {
    gap: 4px;
  }
  .round,
  .ph-tools :deep(.refresh.pill) {
    width: 40px;
    height: 40px;
  }
}
/* The Status sheet: three choices as rows, a ring at the right of each. */
.choices {
  display: grid;
}
.choice {
  display: grid;
  grid-template-columns: 34px minmax(0, 1fr) auto 22px;
  align-items: center;
  gap: 12px;
  min-height: 60px;
  padding: 8px 0;
  border: 0;
  border-bottom: 1px solid var(--color-rule);
  background: none;
  color: var(--color-ink);
  font: inherit;
  text-align: left;
  cursor: pointer;
  -webkit-tap-highlight-color: transparent;
}
.choice:last-child {
  border-bottom: 0;
}
.choice-icon {
  display: grid;
  width: 34px;
  height: 34px;
  place-items: center;
  border-radius: 10px;
  background: var(--color-field-disabled);
  color: var(--color-intaglio);
}
.choice.wait .choice-icon {
  background: color-mix(in srgb, var(--color-warn) 12%, transparent);
  color: var(--color-warn);
}
.choice.ok .choice-icon {
  background: color-mix(in srgb, var(--color-ok) 12%, transparent);
  color: var(--color-ok);
}
.choice-icon svg {
  width: 17px;
  height: 17px;
}
.choice-text {
  display: grid;
  min-width: 0;
}
.choice-text b {
  font-size: 15px;
  font-weight: 500;
}
.choice-text span {
  color: var(--color-intaglio);
  font-size: 12.5px;
}
.choice-n {
  color: var(--color-ink-off);
  font-size: 14px;
  font-variant-numeric: tabular-nums;
}
.choice-mark {
  width: 22px;
  height: 22px;
  box-sizing: border-box;
  border: 2px solid var(--color-rule-strong);
  border-radius: 50%;
  transition:
    border-color 140ms ease,
    box-shadow 140ms ease;
}
.choice[aria-checked='true'] .choice-mark {
  border-color: var(--color-crimson);
  box-shadow: inset 0 0 0 4px var(--color-sheet), inset 0 0 0 11px var(--color-crimson);
}
.choice:focus-visible {
  outline: 2px solid var(--color-crimson);
  outline-offset: -2px;
}
.sheet-clear {
  height: 44px;
  padding: 0 4px;
  border: 0;
  background: none;
  color: var(--color-intaglio);
  font: inherit;
  font-size: 14px;
  text-decoration: underline;
  text-underline-offset: 3px;
  cursor: pointer;
}
.sheet-clear:disabled {
  opacity: 0.45;
  cursor: default;
}
.sheet-show {
  height: 48px;
  padding: 0 24px;
  border-radius: 24px;
  font-size: 14.5px;
}
/* Section heads: "Next meeting", "After that", a month on Past (owner picks, 21 Dec 2026). */
.ph-sec {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 12px;
  padding: 26px 4px 4px;
}
.ph-sec.first {
  padding-top: 20px;
}
.ph-sec h2 {
  margin: 0;
  color: var(--color-ink);
  font-size: 15px;
  font-weight: 600;
}
.ph-sec > .count {
  color: var(--color-ink-off);
  font-size: 13px;
  white-space: nowrap;
}
.ph-group + .ph-group .ph-sec {
  padding-top: 30px;
}
.next .ph-sec {
  padding-bottom: 10px;
}
.next-soon {
  display: inline-flex;
  align-items: center;
  align-self: center;
  gap: 6px;
  color: var(--color-crimson);
  font-size: 14px;
  font-weight: 600;
  white-space: nowrap;
}
.next-soon.live {
  color: var(--color-ok);
}
.next-soon svg {
  width: 16px;
  height: 16px;
}
/* The next meeting: the room's photo inset 8px (radius 18 - 8 = 10, concentric), then the
   meeting, then Open booking and Get directions (stacked under 360px). */
/* The whole card opens the booking (owner, 21 Dec 2026): Open booking's tap area covers the card,
   Get directions sits above it. The card presses in as one piece, and lifts only under a mouse. */
.next-card {
  position: relative;
  overflow: hidden;
  cursor: pointer;
  -webkit-tap-highlight-color: transparent;
  transition:
    transform 120ms ease,
    border-color 120ms ease;
  border: 1px solid var(--color-rule);
  border-radius: 18px;
  background: var(--color-sheet);
}
.next-card.live {
  border-color: color-mix(in srgb, var(--color-ok) 45%, transparent);
}
.next-photo {
  height: 150px;
  margin: 8px 8px 0;
  border-radius: 10px;
}
.next-body {
  display: grid;
  gap: 10px;
  padding: 14px 16px 16px;
}
.next-state {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  font-size: 14px;
  font-weight: 500;
}
.next-state svg {
  width: 16px;
  height: 16px;
}
.next-state.wait {
  color: var(--color-warn);
}
.next-state.ok {
  color: var(--color-ok);
}
.next-title {
  margin: 0;
  color: var(--color-ink);
  font-size: 20px;
  font-weight: 600;
  line-height: 1.3;
  letter-spacing: -0.01em;
  overflow-wrap: break-word;
  text-wrap: balance;
}
.next-facts {
  display: grid;
  gap: 4px;
  margin: 0;
  padding: 0;
  color: color-mix(in srgb, var(--color-ink) 84%, transparent);
  font-size: 15px;
  list-style: none;
  font-variant-numeric: tabular-nums;
}
.next-facts li {
  display: flex;
  align-items: center;
  gap: 10px;
  min-width: 0;
}
.next-facts svg {
  flex: none;
  width: 17px;
  height: 17px;
  color: var(--color-ink-off);
}
.next-facts .cut {
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.next-actions {
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto;
  gap: 8px;
  margin-top: 4px;
}
.next-actions .btn {
  padding: 0 18px;
  font-size: 15px;
  font-weight: 500;
  text-decoration: none;
  touch-action: manipulation;
}
.next-actions .btn:only-child {
  grid-column: 1 / -1;
}
.next-open::after {
  content: '';
  position: absolute;
  inset: 0;
  border-radius: 18px;
}
/* The button itself never moves (a moved button would take its tap area with it): the card does. */
.next-actions .next-open:active {
  transform: none;
}
.next-card:has(.next-open:active) {
  transform: translateY(1px) scale(0.985);
  transition-duration: 90ms;
}
.next-map {
  position: relative;
  z-index: 1;
}
@media (hover: hover) and (pointer: fine) {
  .next-card:hover {
    transform: translateY(-2px);
    border-color: var(--color-rule-strong);
    transition-duration: 180ms;
  }
}
/* A day: the date on the left (as a calendar app; today in a crimson circle), its cards on the right. */
.ph-day {
  display: grid;
  grid-template-columns: 44px minmax(0, 1fr);
  gap: 10px;
  padding-top: 14px;
}
.ph-date {
  display: grid;
  justify-items: center;
  align-content: start;
  padding-top: 6px;
}
.ph-date small {
  color: var(--color-ink-off);
  font-size: 12px;
  font-weight: 600;
}
.ph-date b {
  display: grid;
  width: 38px;
  height: 38px;
  place-items: center;
  border-radius: 50%;
  color: var(--color-ink);
  font-size: 19px;
  font-weight: 600;
  line-height: 1;
  font-variant-numeric: tabular-nums;
}
.ph-date.today small {
  color: var(--color-crimson);
}
.ph-date.today b {
  background: var(--color-crimson);
  color: #ffffff;
}
.ph-list {
  display: grid;
  gap: 8px;
  margin: 0;
  padding: 0;
}
/* A narrow phone (under 360px): a narrower date, and the two buttons stack. */
@media (max-width: 359px) {
  .ph-day {
    grid-template-columns: 34px minmax(0, 1fr);
    gap: 8px;
  }
  .ph-date small {
    font-size: 11px;
  }
  .ph-date b {
    width: 32px;
    height: 32px;
    font-size: 16px;
  }
  .next-actions {
    grid-template-columns: minmax(0, 1fr);
  }
}
@media (max-width: 760px) {
  .my-page {
    padding-top: 0;
  }
  .frame {
    margin-top: 0;
  }
}
@media (prefers-reduced-motion: reduce) {
  .choice-mark {
    transition-duration: 1ms;
  }
}
</style>
