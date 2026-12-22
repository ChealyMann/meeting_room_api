<script setup lang="ts">
// Room availability (spec 2026-11-17-room-availability-design, owner pick 17 Nov 2026): every
// room's day on one page for the Protocol (their province) and the Admin (every room); since 21 Dec
// 2026 also for every Staff user, to see which rooms are free now or later (owner). Calm look A
// (owner, 17 Nov 2026: "clean and minimal", photos kept, no note or guide on top): the Food list's
// day buttons, one filter row (Free at, search, building), then one row per room: photo and name,
// one status said once, and its day bar (white open hours, grey past, blank closed, a red Now line). No summary numbers above the table (owner,
// twice). The day lives in the address (?date=2026-11-04; none = today).
// Hover a booking for its title, times and booker; click it for its drawer (?booking=ID): a booking
// waiting for Protocol opens the To review panel with Approve and Reject, anything else the Bookings
// drawer, like the Food list. Only a booking the reader may open opens (the API says so per block,
// `can_open`); a tap on any other shows its title, times and booker, as a hover does. A Staff
// user's own booking opens in My bookings, where they can cancel it and see the door pass.
import { Ban, CalendarClock, CalendarX, ChevronLeft, ChevronRight, CircleAlert, CircleCheck, Hourglass, Info, SlidersHorizontal, UserLock } from 'lucide-vue-next'
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'

import { api } from '../api'
import { getBooking } from '../api/bookings'
import { ApiError } from '../api/errors'
import { listAllRooms } from '../api/references'
import { getDaySchedule } from '../api/staff'
import type { BookingDetail, RoomDaySchedule, RoomListItem } from '../api/types'
import BaseButton from '../components/base/BaseButton.vue'
import BottomSheet from '../components/base/BottomSheet.vue'
import DatePicker from '../components/base/DatePicker.vue'
import EmptyState from '../components/list/EmptyState.vue'
import ListSearch from '../components/list/ListSearch.vue'
import OfflineNote from '../components/list/OfflineNote.vue'
import RefreshButton from '../components/list/RefreshButton.vue'
import SearchPicker, { type PickerItem } from '../components/list/SearchPicker.vue'
import TableSkeleton from '../components/list/TableSkeleton.vue'
import RoomPhoto from '../components/RoomPhoto.vue'
import { useLiveRefresh } from '../composables/useLiveRefresh'
import { usePanelParam } from '../composables/usePanelParam'
import { usePanelRecord } from '../composables/usePanelRecord'
import { useToast } from '../composables/useToast'
import { usePhnomPenhToday } from '../composables/usePhnomPenhToday'
import { usePhone } from '../composables/usePhone'
import { useSessionStore } from '../stores/session'
import { FILTER_WORDS } from '../utils/pickerWords'
import { blockKind, clockLabel, DAY_END, DAY_START, dayStatus, freeAtOptions, freeUntil, lanePct, roomStatus, toMinutes } from '../utils/roomDay'
import { addDays, formatDay, phnomPenhClock } from '../utils/time'
import BookingActionDialog from './bookings/BookingActionDialog.vue'
import BookingPanel from './bookings/BookingPanel.vue'
import ReviewPanel from './bookings/ReviewPanel.vue'
import { REVIEWERS } from './review/reviewers'

const route = useRoute()
const router = useRouter()
const session = useSessionStore()
/** On a phone the refresh sits in the search row, like the other phone pages (DESIGN.md "Phone"). */
const phone = usePhone()

// --- The day (in the address) and the clock ------------------------------------------------
const DAY = /^\d{4}-\d{2}-\d{2}$/
const today = usePhnomPenhToday()
const day = computed(() => {
  const value = route.query.date
  return typeof value === 'string' && DAY.test(value) ? value : today.value
})
const isToday = computed(() => day.value === today.value)
function go(next: string) {
  void router.push({ query: next === today.value ? {} : { date: next } })
}
const clock = ref(phnomPenhClock(new Date()))
const now = computed(() => toMinutes(clock.value))
let tick: ReturnType<typeof setInterval> | undefined
onMounted(() => (tick = setInterval(() => (clock.value = phnomPenhClock(new Date())), 20_000)))
onBeforeUnmount(() => clearInterval(tick))

// --- The building (option A, owner 17 Nov 2026): the page starts on the building picked last
// time, remembered in this browser, and asks only for its rooms; null = All buildings, with a
// heading per building. It is where you work, not a filter: Clear filters keeps it.
const BUILDING_KEY = 'nbc.admin.roomBuilding'
function readBuilding(): string | null {
  try {
    return localStorage.getItem(BUILDING_KEY)
  } catch {
    return null
  }
}
const buildingName = ref<string | null>(readBuilding())
watch(buildingName, (name) => {
  try {
    if (name) localStorage.setItem(BUILDING_KEY, name)
    else localStorage.removeItem(BUILDING_KEY)
  } catch {
    // Private mode or blocked storage: the choice lasts until reload.
  }
  void load()
})

// --- Rooms (once) and the day's bookings ------------------------------------------------
/** The day endpoint takes at most 200 rooms (MAX_DAY_ROOMS): more are asked in parts. */
const DAY_ROOMS_PER_CALL = 200
const rooms = ref<RoomListItem[] | null>(null)
const schedule = ref<Record<number, RoomDaySchedule['items']>>({})
/** The rooms whose day is loaded: only they show, so a room is never "free" before its day arrives. */
const loadedIds = ref<Set<number>>(new Set())
const loading = ref(false)
const error = ref('')
let latest = 0

/** The Admin and the Protocol look after the rooms here; everyone else (Staff, and a room owner or
 *  IT user who is also Staff) comes to find a free room. */
const looksAfter = computed(() => session.isAdmin || session.roleCodes.includes('PROTOCOL'))
/** The rooms to show. The API already gives only the rooms the reader may see (their province, a
 *  room owner's own rooms, every room for the Admin). The Admin and the Protocol see every active
 *  room; the others only rooms they can book (owner, 21 Dec 2026), as on Find a room. */
const myRooms = computed(() => (rooms.value ?? []).filter((r) => r.is_active && (looksAfter.value || r.is_bookable)))

/** `quiet` (only a real `true`): the live refresh — no spinner, a failure keeps what is shown. */
async function load(quietRefresh?: unknown) {
  const quiet = quietRefresh === true
  const request = ++latest
  if (!quiet) {
    loading.value = true
    error.value = ''
  }
  try {
    if (rooms.value === null) rooms.value = await listAllRooms(api)
    // A remembered building with no room of mine any more: All buildings (its watch loads again).
    const name = buildingName.value
    if (name && !myRooms.value.some((r) => r.building.name_en === name)) {
      buildingName.value = null
      return
    }
    const ids = myRooms.value.filter((r) => !name || r.building.name_en === name).map((r) => r.id)
    const parts: number[][] = []
    for (let i = 0; i < ids.length; i += DAY_ROOMS_PER_CALL) parts.push(ids.slice(i, i + DAY_ROOMS_PER_CALL))
    const answers = await Promise.all(parts.map((part) => getDaySchedule(api, day.value, part)))
    if (request === latest) {
      schedule.value = Object.fromEntries(answers.flatMap((a) => a.items).map((d) => [d.room_id, d.items]))
      loadedIds.value = new Set(ids)
    }
  } catch (err) {
    if (request === latest && quiet) throw err
    if (request === latest) error.value = err instanceof ApiError ? err.message : 'Something went wrong.'
  } finally {
    if (request === latest) loading.value = false
  }
}
watch(day, () => load(), { immediate: true })
const live = useLiveRefresh(() => (loading.value ? undefined : load(true)))

// --- Filters, with the app's dropdown (SearchPicker): Free at first (Now today, Any time on other
// days; null = Any time), then the search. No kind filter: the lock beside a private room's floor
// says it (calm look A).
const freeAt = ref<string | null>(null)
const q = ref('')
watch(isToday, (yes) => (freeAt.value = yes ? 'now' : null), { immediate: true })
const defaultFreeAt = computed(() => (isToday.value ? 'now' : null))
const filtered = computed(() => !!q.value || freeAt.value !== defaultFreeAt.value)
function clearFilters() {
  q.value = ''
  freeAt.value = defaultFreeAt.value
}
/** Now, then every half hour (today: only those still to come); Any time is the picker's empty choice. */
const freeAtItems = computed<PickerItem[]>(() =>
  // A picked time stays offered after the clock passes it, so the picker keeps showing it.
  freeAtOptions(isToday.value ? Math.min(now.value, Number(freeAt.value) || now.value) : 0)
    .filter((o) => o.value !== '')
    .map((o) => ({ value: o.value, label: o.label, keywords: o.value === 'now' ? clock.value : undefined })),
)
const buildingItems = computed<PickerItem[]>(() =>
  [...new Set(myRooms.value.map((r) => r.building.name_en))].sort().map((name) => ({ value: name, label: name })),
)
/** The Free at time in minutes, or null for Any time. */
const at = computed(() => (freeAt.value === null ? null : freeAt.value === 'now' ? now.value : Number(freeAt.value)))

const rows = computed(() => {
  const words = q.value.trim().toLowerCase()
  const list = myRooms.value
    .filter((r) => !words || `${r.name_en} ${r.name_kh} ${r.floor.floor_label} ${r.building.name_en}`.toLowerCase().includes(words))
    .filter((r) => (!buildingName.value || r.building.name_en === buildingName.value) && loadedIds.value.has(r.id))
    .map((room) => {
      const items = schedule.value[room.id] ?? []
      const time = at.value
      const status = time === null ? dayStatus(items) : roomStatus(room, items, time)
      return { room, items, until: time === null ? null : freeUntil(room, items, time), status }
    })
    .sort((a, b) => a.room.building.name_en.localeCompare(b.room.building.name_en) || a.room.name_en.localeCompare(b.room.name_en))
  if (at.value !== null) list.sort((a, b) => Number(a.until === null) - Number(b.until === null) || (b.until ?? 0) - (a.until ?? 0))
  return list
})
/** The status column's head: the time its words are about. */
const statusHead = computed(() => (at.value === null ? 'Day' : freeAt.value === 'now' ? 'Now' : `At ${clockLabel(at.value)}`))

// --- Free at answers "which room can I use then?": only the rooms free then show (owner, 17 Nov
// 2026). One line under the table shows the rest, at the bottom with why; a new time or day hides
// them again. Any time shows every room.
const showAll = ref(false)
watch([freeAt, day], () => (showAll.value = false))
const notFree = computed(() => (at.value === null ? 0 : rows.value.filter((r) => r.until === null).length))
const shown = computed(() => (at.value === null || showAll.value ? rows.value : rows.value.filter((r) => r.until !== null)))
const whenWords = computed(() => (freeAt.value === 'now' ? 'now' : at.value === null ? '' : `at ${clockLabel(at.value)}`))
const notFreeLine = computed(() => `${notFree.value} ${notFree.value === 1 ? 'room is' : 'rooms are'} not free ${whenWords.value}`)

/** Each status with its icon, never a coloured dot (owner rule). */
const STATUS_ICONS = { free: CircleCheck, booked: CalendarX, waiting: Hourglass, closed: Ban, some: CalendarClock }

// --- A phone (DESIGN.md "Phone"): one row of round controls (search, Filters, refresh), the day
// row under it, Free at and the building in a Filters sheet, then the tabs over the room cards;
// the colour key opens from an i button (owner picks A and A, 21 Dec 2026).
const sheet = ref<'filters' | 'key' | null>(null)
/** How many filters differ from the day's own (Free at, the building): the Filters badge. */
const filterCount = computed(() => Number(freeAt.value !== defaultFreeAt.value) + Number(!!buildingName.value))
function clearSheet() {
  freeAt.value = defaultFreeAt.value
  buildingName.value = null
}
const showLabel = computed(() => `Show ${rows.value.length} room${rows.value.length === 1 ? '' : 's'}`)
// --- The phone's tabs (owner pick, 21 Dec 2026): Free now · Busy · All, like My bookings' Coming
// up · Past; they take the place of the "not free" line. Any time: Free · Booked · All (free all
// day, or with a booking), short so Today and the i button fit beside them at 320px.
type Tab = 'free' | 'busy' | 'all'
const tab = ref<Tab>('free')
/** Free then (Free at), or free all day (Any time). */
const isFree = (r: { until: number | null; items: unknown[] }) => (at.value === null ? !r.items.length : r.until !== null)
// A new day or time starts on Free; Any time starts on All, since a room with one booking is
// still free most of the day.
watch([freeAt, day], () => (tab.value = at.value === null ? 'all' : 'free'), { immediate: true })
const tabs = computed(() => {
  const free = rows.value.filter(isFree).length
  return [
    { key: 'free' as Tab, word: at.value === null ? 'Free' : `Free ${whenWords.value}`, count: free },
    { key: 'busy' as Tab, word: at.value === null ? 'Booked' : 'Busy', count: rows.value.length - free },
    { key: 'all' as Tab, word: 'All', count: rows.value.length },
  ]
})
const tabRows = computed(() => rows.value.filter((r) => tab.value === 'all' || (tab.value === 'free') === isFree(r)))
const tabEmpty = computed(() =>
  tab.value === 'free' ? `No room is free ${at.value === null ? 'all day' : whenWords.value}.` : tab.value === 'busy' ? 'No room is busy.' : 'No room.',
)
/** The colour key's rows (the sheet behind the i button). */
const KEY = [
  { swatch: 'f', word: 'Free', line: 'No booking. You can book it.' },
  { swatch: 'b', word: 'Booked', line: 'Approved. Tap it to see more.' },
  { swatch: 'w', word: 'Waiting for approval', line: 'Asked for, not approved yet.' },
  { swatch: 'c', word: 'Closed', line: 'The room is not open then.' },
  { swatch: 'x', word: 'Past', line: 'This time has gone today.' },
  { swatch: 'n', word: 'Now', line: 'The red line is the time now.' },
]

/** All buildings: a heading per building with how many of its rooms are free then (or how many
 * rooms on Any time), its rooms below. One building: no heading (the picker says which). */
const grouped = computed(() => !buildingName.value && buildingItems.value.length > 1)
const groups = computed(() => {
  // A phone: the tab's rooms, as cards with no building heads.
  if (phone.value) return [{ name: null as string | null, words: '', none: false, rows: tabRows.value }]
  if (!grouped.value) return [{ name: null as string | null, words: '', none: false, rows: shown.value }]
  return [...new Set(rows.value.map((r) => r.room.building.name_en))].sort().map((name) => {
    const all = rows.value.filter((r) => r.room.building.name_en === name)
    const free = all.filter((r) => r.until !== null).length
    const words = at.value === null ? `${all.length} room${all.length === 1 ? '' : 's'}` : `${free || 'none'} free ${whenWords.value}`
    return { name, words, none: at.value !== null && !free, rows: shown.value.filter((r) => r.room.building.name_en === name) }
  })
})

const HOURS = Array.from({ length: 11 }, (_, i) => clockLabel((7 + i) * 60))
/** The hour labels, blank where the Now tag sits (today), so the tag never covers them: a label
 * runs about 35 minutes right of its line, the tag about 40 minutes each side of now. */
const hourLabels = computed(() =>
  HOURS.map((h) => {
    const at = toMinutes(h)
    return isToday.value && at > now.value - 70 && at < now.value + 40 ? '' : h
  }),
)
/** The room's own closed hours on the lane, grey with round ends: before it opens and after it
 * closes (the old colors, owner 17 Nov 2026: green free, hatched past, grey closed). */
function closedSpans(room: RoomListItem) {
  const opens = toMinutes(room.start_time)
  const closes = toMinutes(room.end_time)
  const spans: Array<{ left: string; width: string; borderRadius: string }> = []
  if (opens > DAY_START) spans.push({ left: '0%', width: `${lanePct(opens)}%`, borderRadius: '8px 0 0 8px' })
  if (closes < DAY_END) spans.push({ left: `${lanePct(closes)}%`, width: `${100 - lanePct(closes)}%`, borderRadius: '0 8px 8px 0' })
  return spans
}
/** Today, a booking that has ended (faded). */
const ended = (item: { end_time: string }) => isToday.value && toMinutes(item.end_time) <= now.value
const hhmm = (time: string) => time.slice(0, 5)
const span = (item: { start_time: string; end_time: string }) => {
  const left = lanePct(toMinutes(item.start_time))
  return { left: `calc(${left}% + 1px)`, width: `calc(${lanePct(toMinutes(item.end_time)) - left}% - 2px)` }
}
const SKELETON_COLUMNS = ['300px', '180px', '6fr']

// --- Hover: the booking's title, times and booker ------------------------------------------
type Item = RoomDaySchedule['items'][number]
const WAITING_FOR: Record<string, string> = { PENDING_PROTOCOL: 'Waiting for Protocol', PENDING_OWNER: 'Waiting for room owner' }
const tip = ref<{ item: Item; left: number; top: number; below: boolean } | null>(null)
function showTip(item: Item, event: Event) {
  const box = (event.currentTarget as HTMLElement).getBoundingClientRect()
  tipFor(item, box)
}
function tipFor(item: Item, box: DOMRect) {
  const below = box.top < 90
  tip.value = { item, left: Math.max(8, Math.min(box.left, window.innerWidth - 268)), top: below ? box.bottom + 8 : box.top - 8, below }
}
const hideTip = () => (tip.value = null)

// --- The drawer (?booking=ID) -------------------------------------------------------------
const panel = usePanelParam('booking')
const { record: openBooking, error: openError, load: loadOpen } = usePanelRecord(panel.id, (id) => getBooking(api, id))
function open(item: Item, event: Event) {
  // A phone has no hover: a booking that does not open shows its card on a tap instead.
  if (item.booking_id === null || !item.can_open) {
    tipFor(item, (event.currentTarget as HTMLElement).getBoundingClientRect())
    // A phone does not move focus on a tap, so blur never hides it: the next tap or scroll does.
    setTimeout(() => {
      document.addEventListener('pointerdown', hideTip, { once: true, capture: true })
      document.addEventListener('scroll', hideTip, { once: true, capture: true })
    })
    return
  }
  hideTip()
  if (item.is_mine && !looksAfter.value) {
    void router.push({ name: 'my-bookings', query: { booking: String(item.booking_id) } })
    return
  }
  panel.open(item.booking_id)
}
// A link to a booking the reader may not open (or one that is gone): say so, and close it.
watch(openError, (message) => {
  if (!message) return
  toast.show("You can't open this booking", 'It is not yours, or it was removed.')
  panel.close()
})
/** A Protocol decides a booking waiting for Protocol right here; anything else is read in the drawer. */
const canDecide = computed(() => openBooking.value?.display_status === 'PENDING_PROTOCOL' && session.roleCodes.includes('PROTOCOL'))
const coverOf = (roomId: number) => rooms.value?.find((r) => r.id === roomId)?.cover_photo?.url ?? null
async function onChanged(booking: BookingDetail) {
  openBooking.value = booking
  await load(true).catch(() => undefined)
}

// --- Approve and reject: the same pop-up as To review ---------------------------------------
type Decision = 'approve' | 'reject'
const asking = ref<Decision | null>(null)
const askText = ref('')
const askBusy = ref(false)
const askError = ref('')
const askFieldError = ref('')
const toast = useToast()
function ask(action: Decision) {
  asking.value = action
  askText.value = ''
  askError.value = ''
  askFieldError.value = ''
}
const askEffect = computed(() => {
  if (asking.value === 'reject') return 'The booking stops and the room is free again. The booker sees your reason.'
  return openBooking.value ? REVIEWERS.protocol.nextStepText(openBooking.value) : ''
})
const askTimes = computed(() => {
  const b = openBooking.value
  if (!b) return ''
  const more = b.session_count - 1
  return `${hhmm(b.first_session.start_time)}–${hhmm(b.first_session.end_time)}${more > 0 ? ` +${more} more` : ''}`
})
async function decide() {
  const booking = openBooking.value
  const action = asking.value
  if (!action || !booking) return
  const text = askText.value.trim()
  askBusy.value = true
  askError.value = ''
  askFieldError.value = ''
  try {
    if (action === 'approve') await REVIEWERS.protocol.approve(booking.id, { notes: text || null, version: booking.version })
    else await REVIEWERS.protocol.reject(booking.id, { reason: text, version: booking.version })
    toast.show(`${booking.reference_code} ${action === 'approve' ? 'approved' : 'rejected'}`, booking.meeting_title)
    asking.value = null
    panel.close()
    await load(true).catch(() => undefined)
  } catch (err) {
    if (err instanceof ApiError) {
      askFieldError.value = err.fields.reason ?? err.fields.notes ?? ''
      askError.value = askFieldError.value ? '' : err.message
      // Decided by someone else, started, or changed: show the day and the booking as they are now.
      if ([403, 404, 409].includes(err.status)) await Promise.all([load(true).catch(() => undefined), loadOpen()])
    } else {
      askError.value = 'Something went wrong.'
    }
  } finally {
    askBusy.value = false
  }
}
</script>

<template>
  <!-- Staff only: the Staff pages' frame (Find a room, My bookings), so the three menu pages
       line up; Protocol and the Admin keep the list pages' frame, like their other pages. -->
  <div class="places-page" :class="{ 'staff-frame': !looksAfter }">
    <div class="page-head">
      <h1>Room availability</h1>
      <span class="mono count">{{ formatDay(day) }}</span>
      <RefreshButton v-if="!phone" class="new" :live="live" />
    </div>

    <!-- A phone: one row of round controls; Free at and the building open in a sheet. -->
    <template v-if="phone">
      <div class="phone-bar" role="search">
        <ListSearch pill :value="q" label="Search rooms" placeholder="Search" @search="q = $event" />
        <button
          type="button"
          class="btn pill filters-btn"
          :class="{ on: filterCount > 0 }"
          :aria-label="filterCount ? `Filters, ${filterCount} set` : 'Filters'"
          aria-haspopup="dialog"
          @click="sheet = 'filters'"
        >
          <SlidersHorizontal aria-hidden="true" /><span v-if="filterCount" class="badge" aria-hidden="true">{{ filterCount }}</span>
        </button>
        <RefreshButton pill :live="live" />
      </div>
      <div class="day-row" role="group" aria-label="Day">
        <button type="button" class="btn pill round" aria-label="Previous day" @click="go(addDays(day, -1))">
          <ChevronLeft aria-hidden="true" />
        </button>
        <DatePicker id="rooms-day" label="Day" :model-value="day" @update:model-value="$event && go($event)" />
        <button type="button" class="btn pill round" aria-label="Next day" @click="go(addDays(day, 1))">
          <ChevronRight aria-hidden="true" />
        </button>
      </div>
      <BottomSheet :open="sheet === 'filters'" title="Filters" @close="sheet = null">
        <div class="sheet-groups">
          <div class="sheet-group">
            <span id="free-at-pills" class="box-lbl">Free at</span>
            <div class="pills" role="radiogroup" aria-labelledby="free-at-pills">
              <button type="button" role="radio" class="btn pill" :class="{ on: freeAt === null }" :aria-checked="freeAt === null" @click="freeAt = null">
                Any time
              </button>
              <button
                v-for="o in freeAtItems"
                :key="o.value"
                type="button"
                role="radio"
                class="btn pill"
                :class="{ on: freeAt === o.value }"
                :aria-checked="freeAt === o.value"
                @click="freeAt = String(o.value)"
              >
                {{ o.label }}
              </button>
            </div>
          </div>
          <div v-if="buildingItems.length > 1" class="sheet-group">
            <span id="building-pills" class="box-lbl">Building</span>
            <div class="pills" role="radiogroup" aria-labelledby="building-pills">
              <button type="button" role="radio" class="btn pill" :class="{ on: !buildingName }" :aria-checked="!buildingName" @click="buildingName = null">
                All buildings
              </button>
              <button
                v-for="b in buildingItems"
                :key="b.value"
                type="button"
                role="radio"
                class="btn pill"
                :class="{ on: buildingName === b.value }"
                :aria-checked="buildingName === b.value"
                @click="buildingName = String(b.value)"
              >
                {{ b.label }}
              </button>
            </div>
          </div>
        </div>
        <template #foot>
          <button type="button" class="sheet-clear" :disabled="!filterCount" @click="clearSheet">Clear</button>
          <button type="button" class="btn primary sheet-show" @click="sheet = null">{{ showLabel }}</button>
        </template>
      </BottomSheet>
      <BottomSheet :open="sheet === 'key'" title="What the colours mean" @close="sheet = null">
        <ul class="key-list">
          <li v-for="k in KEY" :key="k.swatch">
            <i class="key-swatch" :class="k.swatch" aria-hidden="true" />
            <div><b>{{ k.word }}</b><span>{{ k.line }}</span></div>
          </li>
        </ul>
      </BottomSheet>
    </template>
    <div v-else class="filters row-filters">
      <span id="free-at-label" class="free-at-label">Free at</span>
      <SearchPicker
        id="free-at"
        v-model="freeAt"
        class="free-at"
        searchable
        :items="freeAtItems"
        :words="FILTER_WORDS.freeAt"
        described-by="free-at-label"
      />
      <ListSearch :value="q" label="Search rooms" placeholder="Search room or floor" @search="q = $event" />
      <SearchPicker id="room-building" v-model="buildingName" class="narrow" :items="buildingItems" :words="FILTER_WORDS.building" />
      <BaseButton v-if="filtered" variant="quiet" class="clear-filters" @click="clearFilters">Clear filters</BaseButton>
      <!-- The day: one small group on the right instead of a row of buttons (owner, 17 Nov 2026). -->
      <div class="day-nav" role="group" aria-label="Day">
        <BaseButton v-if="!isToday" variant="quiet" class="today" @click="go(today)">Today</BaseButton>
        <button type="button" class="icon-btn" aria-label="Previous day" @click="go(addDays(day, -1))">
          <ChevronLeft aria-hidden="true" />
        </button>
        <DatePicker id="rooms-day" label="Day" :model-value="day" @update:model-value="$event && go($event)" />
        <button type="button" class="icon-btn" aria-label="Next day" @click="go(addDays(day, 1))">
          <ChevronRight aria-hidden="true" />
        </button>
      </div>
    </div>

    <OfflineNote :live="live" />
    <div v-if="phone && rooms && !error && myRooms.length" class="tab-row">
      <div class="tab-switch" role="tablist" aria-label="Rooms">
        <button
          v-for="t in tabs"
          :key="t.key"
          type="button"
          role="tab"
          :data-tab="t.key"
          :aria-selected="tab === t.key"
          :class="{ on: tab === t.key }"
          @click="tab = t.key"
        >
          {{ t.word }}<em>{{ t.count }}</em>
        </button>
      </div>
      <button v-if="!isToday" type="button" class="back-today" @click="go(today)">Today</button>
      <button type="button" class="key-btn" aria-label="What the colours mean" aria-haspopup="dialog" @click="sheet = 'key'">
        <Info aria-hidden="true" />
      </button>
    </div>
    <div class="sheet">
      <div v-if="error" class="summary load-error" role="alert">
        <CircleAlert aria-hidden="true" />
        <div>
          <b>{{ error }}</b>
          <BaseButton variant="quiet" @click="load">Try again</BaseButton>
        </div>
      </div>
      <TableSkeleton v-else-if="loading && rooms === null" :columns="SKELETON_COLUMNS" />
      <EmptyState v-else-if="rooms && !myRooms.length" title="No rooms to show." text="Rooms of your province/city show here." />
      <EmptyState v-else-if="rooms && !rows.length" title="No room matches these filters." text="Try another search or building.">
        <BaseButton @click="clearFilters">Clear filters</BaseButton>
      </EmptyState>
      <EmptyState v-else-if="rooms && !phone && !shown.length" :title="`No room is free ${whenWords}.`" text="Try another time, or see every room.">
        <BaseButton class="show-all" @click="showAll = true">Show all rooms</BaseButton>
      </EmptyState>
      <div v-else-if="rooms" class="table-scroll" :aria-busy="loading || undefined">
        <div class="timeline" role="table" :aria-label="`Rooms on ${formatDay(day)}`">
          <div class="trow head" role="row">
            <div role="columnheader">Room</div>
            <div role="columnheader">{{ statusHead }}</div>
            <div class="hcell" role="columnheader">
              <div class="hours">
                <span v-for="(h, i) in hourLabels" :key="i" class="hour">{{ h }}</span>
                <span v-if="isToday" class="tag now-tag mono" :style="{ left: `${lanePct(now)}%` }">Now {{ clock }}</span>
                <span v-if="at !== null && freeAt !== 'now'" class="tag at-tag mono" :style="{ left: `${lanePct(at)}%` }">{{ clockLabel(at) }}</span>
              </div>
            </div>
          </div>
          <template v-for="g in groups" :key="g.name ?? 'all'">
          <div v-if="g.name" class="group" role="row">
            <b role="rowheader">{{ g.name }}</b><span :class="{ none: g.none }">{{ g.words }}</span>
          </div>
          <div
            v-for="row in g.rows"
            :key="row.room.id"
            class="trow"
            role="row"
            :data-room="row.room.id"
            :data-free="at === null ? undefined : String(row.until !== null)"
          >
            <div class="room" role="cell">
              <RoomPhoto class="thumb" :path="row.room.cover_photo?.thumbnail_url ?? null" :alt="row.room.name_en" />
              <div class="names">
                <!-- Khmer only (owner, 17 Nov 2026); the search still finds the English name. -->
                <strong class="kh" :title="row.room.name_en">{{ row.room.name_kh || row.room.name_en }}</strong>
                <span class="sub">
                  <UserLock v-if="row.room.is_private" class="lock" aria-label="Private" />{{ row.room.floor.floor_label }} ·
                  <template v-if="!buildingName && !grouped">{{ row.room.building.name_en }} · </template>{{ row.room.capacity }} seats
                </span>
              </div>
            </div>
            <div class="status-cell" role="cell">
              <span class="status" :class="`s-${row.status.kind}`"><component :is="STATUS_ICONS[row.status.kind]" aria-hidden="true" />{{ row.status.text }}</span>
            </div>
            <div class="lane" role="cell" :title="`Open ${hhmm(row.room.start_time)}–${hhmm(row.room.end_time)}`">
              <span v-if="isToday" class="past" :style="{ width: `${lanePct(now)}%` }" />
              <span v-for="(c, ci) in closedSpans(row.room)" :key="ci" class="closed" :style="c" />
              <button
                v-for="(it, i) in row.items"
                :key="`${it.booking_id ?? 'm'}-${i}`"
                type="button"
                class="block"
                :class="[blockKind(it), { done: ended(it) }]"
                :style="span(it)"
                :data-booking="it.booking_id ?? undefined"
                :aria-disabled="!it.can_open || undefined"
                :aria-describedby="tip && tip.item === it ? 'room-tip' : undefined"
                @mouseenter="showTip(it, $event)"
                @mouseleave="hideTip"
                @focus="showTip(it, $event)"
                @blur="hideTip"
                @click="open(it, $event)"
              >
                <b>{{ it.is_masked ? 'Private booking' : it.title }}</b>
                <span class="when mono">{{ hhmm(it.start_time) }}–{{ hhmm(it.end_time) }}</span>
              </button>
              <span v-if="isToday" class="now-line" :style="{ left: `${lanePct(now)}%` }" />
              <span v-if="at !== null && freeAt !== 'now'" class="at-line" :style="{ left: `${lanePct(at)}%` }" />
            </div>
            <!-- A phone: each card has its own hours under its bar (the table's head is hidden). -->
            <div v-if="phone" class="row-hours" aria-hidden="true">
              <span v-for="(h, i) in HOURS" :key="i">{{ h }}</span>
            </div>
          </div>
          </template>
          <p v-if="phone && !tabRows.length" class="tab-empty">{{ tabEmpty }}</p>
        </div>
      </div>
    </div>

    <p v-if="rooms && !phone && shown.length && notFree" class="more">
      <span>{{ notFreeLine }}</span>
      <button type="button" class="show-all" @click="showAll = !showAll">{{ showAll ? 'Hide them' : 'Show them' }}</button>
    </p>

    <div v-if="rooms && shown.length && !phone" class="legend">
      <span><i class="f" />Free</span>
      <span><i class="b" />Booked</span>
      <span><i class="w" />Waiting for approval</span>
      <span><i class="c" />Closed</span>
      <span v-if="isToday"><i class="x" />Past</span>
    </div>

    <Teleport to="body">
      <div
        v-if="tip"
        id="room-tip"
        class="room-tip"
        role="tooltip"
        :class="{ below: tip.below }"
        :style="{ left: `${tip.left}px`, top: `${tip.top}px` }"
      >
        <b>{{ tip.item.is_masked ? 'Private booking' : tip.item.title }}</b>
        <span class="mono">{{ hhmm(tip.item.start_time) }}–{{ hhmm(tip.item.end_time) }}</span>
        <span v-if="!tip.item.is_masked && tip.item.requester_name"> · {{ tip.item.requester_name }}</span>
        <span v-if="!tip.item.is_masked && WAITING_FOR[tip.item.status]" class="waits">{{ WAITING_FOR[tip.item.status] }}</span>
      </div>
    </Teleport>

    <ReviewPanel
      v-if="openBooking && canDecide"
      :key="`review-${openBooking.id}`"
      :booking="openBooking"
      :photo-path="coverOf(openBooking.room.id)"
      :lead-card="REVIEWERS.protocol.leadCard"
      :note="REVIEWERS.protocol.panelNote(openBooking)"
      @close="panel.close"
      @approve="ask('approve')"
      @reject="ask('reject')"
    />
    <BookingPanel
      v-else-if="openBooking"
      :key="`booking-${openBooking.id}`"
      :booking="openBooking"
      :admin-actions="session.isAdmin"
      :photo-path="coverOf(openBooking.room.id)"
      @close="panel.close"
      @changed="onChanged"
    />

    <BookingActionDialog
      v-if="asking && openBooking"
      v-model="askText"
      :action="asking"
      :title="asking === 'approve' ? 'Approve this booking?' : 'Reject this booking?'"
      :confirm-label="asking === 'approve' ? 'Approve' : 'Reject'"
      :field-label="asking === 'approve' ? 'Notes (optional)' : 'Reason'"
      :max="1000"
      :min-length="asking === 'reject' ? 5 : 0"
      :meeting="openBooking.meeting_title"
      :reference="openBooking.reference_code"
      :day="formatDay(openBooking.first_session.date)"
      :times="askTimes"
      :effect="askEffect"
      :busy="askBusy"
      :allowed="true"
      :error="askError"
      :field-error="askFieldError"
      @back="asking = null"
      @confirm="decide"
    />
  </div>
</template>

<style scoped src="./listPage.css"></style>

<style scoped>
/* One filter row, plain like the other list pages; the day group sits at its right end. */
.row-filters {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
}
.day-nav {
  display: inline-flex;
  align-items: center;
  gap: 2px;
  margin-left: auto;
}
.day-nav .icon-btn {
  width: 34px;
  height: 34px;
}
.day-nav .icon-btn svg {
  width: 18px;
  height: 18px;
}
.day-nav .date-picker {
  width: 172px;
}
.day-nav .today {
  margin-right: 4px;
}
.row-filters > .narrow {
  width: 184px;
}
.free-at-label {
  color: var(--color-intaglio);
  font-size: 13px;
  white-space: nowrap;
}
.row-filters > .free-at {
  width: 150px;
}
/* All buildings: a heading per building, with how many of its rooms are free. */
.group {
  display: flex;
  align-items: baseline;
  gap: 10px;
  padding: 18px 12px 8px;
  border-bottom: 1px solid var(--color-rule-strong);
}
.group b {
  font-size: 13px;
  font-weight: 600;
}
.group span {
  color: var(--color-ok);
  font-size: 12.5px;
}
.group span.none {
  color: var(--color-ink-off);
}
/* The rooms Free at hides: one quiet line under the table. */
.more {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  gap: 4px 10px;
  margin: 12px 0 0;
  color: var(--color-intaglio);
  font-size: 13px;
}
.more button {
  padding: 0;
  border: 0;
  background: none;
  color: var(--color-crimson);
  font: inherit;
  font-weight: 500;
  cursor: pointer;
}
.more button:hover {
  text-decoration: underline;
}
.more button:focus-visible {
  outline: 2px solid var(--color-crimson);
  outline-offset: 2px;
  border-radius: 4px;
}
.clear-filters {
  color: var(--color-crimson);
}
/* The timeline: Room · status · the 07:00–18:00 day bar. */
.timeline {
  min-width: 940px;
}
.trow {
  display: grid;
  grid-template-columns: 300px 180px minmax(0, 1fr);
  align-items: center;
  border-bottom: 1px solid var(--color-rule);
}
.trow:last-child {
  border-bottom: 0;
}
.trow.head {
  position: sticky;
  top: 0;
  z-index: 3;
  background: var(--color-paper);
  border-bottom-color: var(--color-rule-strong);
}
.trow.head > div {
  padding: 10px 12px;
  color: var(--color-intaglio);
  font-size: 11px;
  font-weight: 500;
  letter-spacing: 0.08em;
  text-transform: uppercase;
}
.trow.head > .hcell {
  padding: 10px 16px 10px 0;
}
@media (hover: hover) and (pointer: fine) {
  .trow:not(.head):hover {
    background: var(--color-row-hover);
  }
}
.hours {
  position: relative;
  display: grid;
  grid-template-columns: repeat(11, 1fr);
}
.hours > span:not(.tag) {
  font-family: var(--font-mono);
  font-variant-numeric: tabular-nums;
  font-size: 11px;
  letter-spacing: 0;
  color: var(--color-ink-off);
}
.tag {
  position: absolute;
  top: -2px;
  z-index: 4;
  padding: 1px 7px;
  border-radius: 999px;
  color: #fff;
  font-size: 10.5px;
  letter-spacing: 0;
  white-space: nowrap;
  transform: translateX(-50%);
}
.now-tag {
  background: var(--color-crimson-fill);
}
.at-tag {
  top: 16px;
  background: var(--color-ok);
}
.room {
  display: grid;
  grid-template-columns: 52px minmax(0, 1fr);
  align-items: center;
  gap: 12px;
  padding: 12px;
  min-width: 0;
}
/* The photo stays, small and quiet: one size on every row. */
.thumb {
  width: 52px;
  height: 38px;
  border-radius: 6px;
}
.names {
  min-width: 0;
}
.names strong {
  display: block;
  overflow: hidden;
  font-weight: 500;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.names .kh {
  font-family: var(--font-kh);
  font-size: 14.5px;
  line-height: 1.5;
}
.names .sub {
  display: block;
  overflow: hidden;
  color: var(--color-ink-off);
  font-size: 12px;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.lock {
  display: inline-block;
  width: 11px;
  height: 11px;
  margin-right: 3px;
  vertical-align: -1px;
}
/* One status per row, said once: an icon and its words (never a coloured dot). */
.status-cell {
  padding: 12px;
  min-width: 0;
}
.status {
  display: inline-flex;
  align-items: center;
  gap: 7px;
  font-size: 13px;
  color: var(--color-intaglio);
}
.status svg {
  flex: none;
  width: 15px;
  height: 15px;
}
.status.s-free {
  color: var(--color-ok);
}
.status.s-booked {
  color: var(--color-crimson);
}
.status.s-waiting {
  color: var(--color-warn);
}
.status.s-closed {
  color: var(--color-ink-off);
}
/* The day bar, in the old colors (owner, 17 Nov 2026): green = free, hatched = past, grey = closed. */
.lane {
  position: relative;
  height: 34px;
  margin: 10px 16px 10px 0;
  border-radius: 8px;
  background-color: color-mix(in srgb, var(--color-ok) 12%, var(--color-sheet));
  /* 30-minute blocks (owner, 17 Nov 2026): a thin gap of the sheet every half hour, 22 on the
   * 07:00–18:00 lane, so each half hour reads as its own cell. */
  background-image: repeating-linear-gradient(
    to right,
    transparent 0,
    transparent calc(100% / 22 - 2px),
    var(--color-sheet) calc(100% / 22 - 2px),
    var(--color-sheet) calc(100% / 22)
  );
}
.past {
  position: absolute;
  top: 0;
  bottom: 0;
  left: 0;
  border-radius: 8px 0 0 8px;
  background: repeating-linear-gradient(135deg, color-mix(in srgb, var(--color-ink) 7%, transparent) 0 4px, transparent 4px 8px);
  pointer-events: none;
}
.lane > .closed {
  position: absolute;
  top: 0;
  bottom: 0;
  z-index: 1;
  background: var(--color-rule-strong);
  pointer-events: none;
}
.block {
  position: absolute;
  top: 3px;
  bottom: 3px;
  z-index: 1;
  display: flex;
  align-items: center;
  gap: 6px;
  min-width: 0;
  overflow: hidden;
  padding: 0 8px;
  border: 0;
  border-radius: 6px;
  font: inherit;
  text-align: left;
  white-space: nowrap;
  cursor: pointer;
  touch-action: manipulation;
  -webkit-user-select: none;
  user-select: none;
  transition:
    transform 160ms var(--ease-out-quint),
    box-shadow 160ms ease;
}
/* A booking the reader may not open does not lift: a tap only shows its card. The lift is only
 * for a mouse; a finger gets the press (DESIGN.md "Phone", Touch). */
@media (hover: hover) and (pointer: fine) {
  .block:not([aria-disabled='true']):hover {
    z-index: 3;
    transform: translateY(-1px);
    box-shadow: 0 4px 12px rgba(42, 28, 19, 0.12);
  }
}
.block:not([aria-disabled='true']):active {
  transform: scale(0.98);
}
.block[aria-disabled='true'] {
  cursor: default;
}
.block:focus-visible {
  z-index: 3;
  transform: translateY(-1px);
  box-shadow: 0 4px 12px rgba(42, 28, 19, 0.12);
}
.block:focus-visible {
  outline: 2px solid var(--color-ink);
  outline-offset: 1px;
}
.block b {
  overflow: hidden;
  font-size: 12px;
  font-weight: 500;
  text-overflow: ellipsis;
}
/* Only the title shows on the bar (calm look A); the times are in the hover card and stay here
 * for screen readers. */
.block .when {
  position: absolute;
  width: 1px;
  height: 1px;
  overflow: hidden;
  clip-path: inset(50%);
  white-space: nowrap;
}
/* Solid enough to read over the green and the hatched past (owner, 17 Nov 2026: "too light"). */
.block.booked {
  box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--color-crimson) 30%, transparent);
  background: color-mix(in srgb, var(--color-crimson) 18%, var(--color-sheet));
  color: var(--color-crimson);
}
.block.waiting {
  outline: 1px dashed color-mix(in srgb, var(--color-warn) 70%, transparent);
  outline-offset: -1px;
  background: color-mix(in srgb, var(--color-warn) 20%, var(--color-sheet));
  color: var(--color-warn);
}
/* An ended booking: a little quieter, still easy to read. */
.block.done {
  opacity: 0.8;
}
.block.masked {
  background: var(--color-field-disabled);
  color: var(--color-ink-off);
  cursor: default;
}
.now-line,
.at-line {
  position: absolute;
  top: -10px;
  bottom: -10px;
  z-index: 2;
  width: 2px;
  pointer-events: none;
}
.now-line {
  background: var(--color-crimson);
}
.at-line {
  background: var(--color-ok);
}
/* The legend under the table: what each color means. */
.legend {
  display: flex;
  flex-wrap: wrap;
  gap: 18px;
  margin-top: 12px;
  color: var(--color-intaglio);
  font-size: 12.5px;
}
.legend span {
  display: inline-flex;
  align-items: center;
  gap: 7px;
}
.legend i {
  display: inline-block;
  width: 14px;
  height: 14px;
  border-radius: 4px;
}
.legend .f {
  background: color-mix(in srgb, var(--color-ok) 18%, var(--color-sheet));
}
.legend .b {
  background: color-mix(in srgb, var(--color-crimson) 18%, var(--color-sheet));
  box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--color-crimson) 30%, transparent);
}
.legend .w {
  border: 1px dashed var(--color-warn);
  background: color-mix(in srgb, var(--color-warn) 18%, var(--color-sheet));
}
.legend .c {
  background: var(--color-rule-strong);
}
.legend .x {
  border: 1px solid var(--color-rule);
  background: repeating-linear-gradient(135deg, color-mix(in srgb, var(--color-ink) 14%, transparent) 0 3px, transparent 3px 6px);
}
/* Hover: a small dark card above the block (below it near the top of the window). */
.room-tip {
  position: fixed;
  z-index: 40;
  display: grid;
  max-width: 260px;
  padding: 8px 10px;
  border-radius: 10px;
  background: var(--color-ink);
  box-shadow: var(--shadow-toast);
  color: var(--color-sheet);
  font-size: 12.5px;
  line-height: 1.45;
  pointer-events: none;
  transform: translateY(-100%);
}
.room-tip.below {
  transform: none;
}
.room-tip b {
  font-weight: 600;
}
.room-tip span {
  opacity: 0.85;
}
.room-tip .waits {
  opacity: 1;
}
/* Staff only, on a computer: the Staff pages' frame (staff.css .st-page and .st-head): 32px
 * sides, 28px on top, the 30px title with the day under it, refresh at the right. */
@media (min-width: 761px) {
  .staff-frame {
    padding: 28px 32px 48px;
  }
  .staff-frame .page-head {
    display: grid;
    grid-template-columns: minmax(0, 1fr) auto;
    align-items: start;
    gap: 6px 16px;
  }
  .staff-frame .page-head h1 {
    font-size: 30px;
    letter-spacing: -0.025em;
    line-height: 1.15;
  }
  .staff-frame .page-head .count {
    grid-row: 2;
    padding: 0;
    font-family: var(--font-sans);
    font-size: 15px;
  }
  .staff-frame .page-head .new {
    grid-column: 2;
    grid-row: 1;
  }
}
.row-hours {
  display: none;
}
/* A phone (DESIGN.md "Phone"), like Find a room and My bookings: the page's 12px sides, one row of
 * round 44px controls, the day row, a day line, then one white card per room. */
@media (max-width: 760px) {
  /* No big title (the top bar names the page; screen readers keep it). */
  .page-head {
    display: contents;
  }
  .page-head h1 {
    position: absolute;
    width: 1px;
    height: 1px;
    overflow: hidden;
    clip-path: inset(50%);
    white-space: nowrap;
  }
  .page-head .count {
    display: none;
  }
  .phone-bar,
  .day-row {
    display: flex;
    align-items: center;
    gap: 8px;
  }
  .phone-bar {
    margin: 14px 0 8px;
  }
  .filters-btn,
  .round {
    position: relative;
    flex: none;
    width: var(--size-touch);
    padding: 0;
  }
  .filters-btn svg,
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
  /* The day: a round pill like the buttons beside it. */
  .day-row .date-picker {
    flex: 1;
    min-width: 0;
  }
  .day-row :deep(.trigger) {
    justify-content: center;
    gap: 8px;
    height: var(--size-touch);
    padding: 0 16px;
    border-radius: calc(var(--size-touch) / 2);
    font-size: 14px;
  }
  /* The tabs (owner pick, 21 Dec 2026): the phone tabs (words 22px apart, a 2px crimson line
   * under the open one, the count after), then Today on another day and the i button. */
  .tab-row {
    display: flex;
    align-items: center;
    gap: 6px;
    margin: 10px 0 16px;
    border-bottom: 1px solid var(--color-rule);
  }
  .tab-switch {
    display: flex;
    flex: 1;
    gap: 22px;
    overflow-x: auto;
    scrollbar-width: none;
  }
  .tab-switch::-webkit-scrollbar {
    display: none;
  }
  .tab-switch button {
    flex: none;
    height: 44px;
    margin-bottom: -1px;
    padding: 0;
    border: 0;
    border-bottom: 2px solid transparent;
    background: none;
    color: var(--color-ink);
    font: inherit;
    font-size: 14px;
    white-space: nowrap;
    cursor: pointer;
    touch-action: manipulation;
    -webkit-user-select: none;
    user-select: none;
  }
  .tab-switch button.on {
    border-bottom-color: var(--color-crimson);
    font-weight: 500;
  }
  .tab-switch em {
    margin-left: 5px;
    color: var(--color-ink-off);
    font-style: normal;
    font-variant-numeric: tabular-nums;
  }
  .tab-switch button.on em {
    color: inherit;
  }
  .tab-switch button:focus-visible {
    outline: 2px solid var(--color-crimson);
    outline-offset: -2px;
  }
  .tab-empty {
    margin: 24px 0;
    color: var(--color-ink-off);
    text-align: center;
  }
  .back-today {
    position: relative;
    flex: none;
    height: 36px;
    padding: 0 6px;
    border: 0;
    border-radius: 8px;
    background: none;
    color: var(--color-crimson);
    font: inherit;
    font-size: 13.5px;
    font-weight: 500;
    cursor: pointer;
    touch-action: manipulation;
    -webkit-user-select: none;
    user-select: none;
    transition: transform 120ms var(--ease-out-quint);
  }
  /* 44px to a finger, 36px to the eye. */
  .back-today::after {
    content: '';
    position: absolute;
    inset: -4px -2px;
  }
  .back-today:active,
  .key-btn:active {
    transform: scale(0.96);
  }
  .key-btn {
    display: grid;
    flex: none;
    place-items: center;
    width: var(--size-touch);
    height: var(--size-touch);
    margin-right: -10px;
    padding: 0;
    border: 0;
    border-radius: 50%;
    background: none;
    color: var(--color-intaglio);
    cursor: pointer;
    touch-action: manipulation;
    transition: transform 120ms var(--ease-out-quint);
  }
  .key-btn svg {
    width: 20px;
    height: 20px;
  }
  .back-today:focus-visible,
  .key-btn:focus-visible {
    outline: 2px solid var(--color-crimson);
    outline-offset: 2px;
  }
  /* The colour key sheet: each colour with one short line. */
  .key-list {
    display: grid;
    margin: 0;
    padding: 0;
    list-style: none;
  }
  .key-list li {
    display: grid;
    grid-template-columns: 40px minmax(0, 1fr);
    gap: 12px;
    align-items: center;
    padding: 11px 0;
    border-top: 1px solid var(--color-rule);
  }
  .key-list li:first-child {
    border-top: 0;
  }
  .key-list b {
    display: block;
    font-size: 14px;
    font-weight: 500;
  }
  .key-list span {
    display: block;
    color: var(--color-ink-off);
    font-size: 12.5px;
  }
  .key-swatch {
    position: relative;
    display: block;
    width: 40px;
    height: 24px;
    border-radius: 6px;
  }
  .key-swatch.f,
  .key-swatch.n {
    background: color-mix(in srgb, var(--color-ok) 14%, var(--color-sheet));
  }
  .key-swatch.b {
    background: color-mix(in srgb, var(--color-crimson) 18%, var(--color-sheet));
    box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--color-crimson) 30%, transparent);
  }
  .key-swatch.w {
    outline: 1px dashed color-mix(in srgb, var(--color-warn) 70%, transparent);
    outline-offset: -1px;
    background: color-mix(in srgb, var(--color-warn) 20%, var(--color-sheet));
  }
  .key-swatch.c {
    background: var(--color-rule-strong);
  }
  .key-swatch.x {
    box-shadow: inset 0 0 0 1px var(--color-rule);
    background: repeating-linear-gradient(135deg, color-mix(in srgb, var(--color-ink) 14%, transparent) 0 4px, transparent 4px 8px);
  }
  .key-swatch.n::after {
    content: '';
    position: absolute;
    top: -3px;
    bottom: -3px;
    left: 19px;
    width: 2px;
    background: var(--color-crimson);
  }
  /* The rooms: cards, no table lines and no sideways scroll. */
  /* The page scrolls, not the list: the list grows with its cards, so nothing lies on them. */
  .sheet {
    flex: none;
    border-top: 0;
  }
  .table-scroll {
    flex: none;
    overflow: visible;
  }
  .timeline {
    min-width: 0;
  }
  .trow.head {
    display: none;
  }
  .trow:not(.head) {
    display: block;
    margin-bottom: 16px;
    padding: 16px;
    border: 1px solid var(--color-rule);
    border-radius: 16px;
    background: var(--color-sheet);
  }
  .room {
    grid-template-columns: 56px minmax(0, 1fr);
    padding: 0;
  }
  .thumb {
    width: 56px;
    height: 42px;
    border-radius: 10px;
  }
  .names .kh {
    font-size: 15px;
    font-weight: 600;
  }
  .names .sub {
    font-size: 12.5px;
  }
  .status-cell {
    padding: 12px 0 0;
  }
  .status {
    font-size: 12.5px;
    font-weight: 500;
  }
  .lane {
    height: var(--size-touch);
    margin: 10px 0 0;
  }
  .now-line,
  .at-line {
    top: -4px;
    bottom: -4px;
  }
  /* Its hours under the bar: every other one, so they never touch; 17:00 would pass the edge. */
  .row-hours {
    display: grid;
    grid-template-columns: repeat(11, minmax(0, 1fr));
    margin-top: 6px;
    color: var(--color-ink-off);
    font-size: 11px;
    font-variant-numeric: tabular-nums;
  }
  .row-hours span:nth-child(even),
  .row-hours span:nth-child(11) {
    visibility: hidden;
  }
  /* A building: a group head in normal case, like the day heads. */
  .group {
    padding: 4px 4px 10px;
    border-bottom: 0;
  }
  .group span,
  .group span.none {
    color: var(--color-ink-off);
    font-size: 13px;
  }
  .more {
    margin: 0 4px 16px;
  }
  /* The Filters sheet: Free at and the building as round pills that wrap. */
  .sheet-groups {
    display: grid;
    gap: 22px;
  }
  .sheet-group {
    display: grid;
    gap: 10px;
  }
  .box-lbl {
    color: var(--color-ink);
    font-size: 13px;
    font-weight: 600;
  }
  .pills {
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
  }
  .pills .btn {
    padding: 0 16px;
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
}
/* A narrow phone: the search shows only its magnifier (still named "Search rooms"); the tabs sit
 * a little closer. */
@media (max-width: 359px) {
  .tab-switch {
    gap: 16px;
  }
  .phone-bar :deep(.input::placeholder) {
    color: transparent;
  }
}
@media (prefers-reduced-motion: reduce) {
  .block {
    transition: none;
  }
}
</style>
