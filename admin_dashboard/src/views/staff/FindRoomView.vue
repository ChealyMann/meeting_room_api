<script setup lang="ts">
// Find a room (Staff): bookable rooms as photo cards with a live line, 24 at a time; the next 24
// load when the end of the list comes into view (owner decision, 12 Nov 2026: infinite scroll).
// Filters are chips (owner pick, 13 Nov 2026): When (one day or day to day, and a time), People,
// Office, Equipment, and Shared / Private. All of them are asked of the server; with a time, it
// sends only rooms free then on every day. Each page's day comes in one request.
// Rooms by province (owner, 7 Dec 2026): the server sends only the rooms of the user's province, so
// the office chip lists only that province's offices; a user with no office is asked to get one.
// On a phone (owner pick A, 8 Dec 2026; DESIGN.md "Phone"): no title, one row of round controls
// (search, the day, Filters with how many are set, refresh), each opening a bottom sheet; a day
// head over the list ("Today · 4 rooms"); and smaller room cards (RoomCard).
import { Building2, CalendarDays, LoaderCircle, Monitor, Search, SlidersHorizontal, Users, X } from 'lucide-vue-next'
import { computed, nextTick, onActivated, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { onBeforeRouteLeave, useRouter } from 'vue-router'

import { api } from '../../api'
import { listBuildings, listEquipment, listOffices } from '../../api/references'
import { getDaySchedule, listBookableRooms } from '../../api/staff'
import type { RoomDaySchedule, RoomListItem } from '../../api/types'
import { useLiveRefresh } from '../../composables/useLiveRefresh'
import { usePhnomPenhToday } from '../../composables/usePhnomPenhToday'
import { usePhone } from '../../composables/usePhone'
import { useSessionStore } from '../../stores/session'
import { phnomPenhClock } from '../../utils/time'
import BottomSheet from '../../components/base/BottomSheet.vue'
import ListSearch from '../../components/list/ListSearch.vue'
import OfflineNote from '../../components/list/OfflineNote.vue'
import RefreshButton from '../../components/list/RefreshButton.vue'
import RoomCard from './RoomCard.vue'
import EquipmentFilter from './find/EquipmentFilter.vue'
import FilterChip from './find/FilterChip.vue'
import PeopleFilter from './find/PeopleFilter.vue'
import PlaceList, { type PlaceBuilding, type PlaceOffice } from './find/PlaceList.vue'
import WhenPicker from './find/WhenPicker.vue'
import {
  anyTime,
  bookQuery,
  countLine,
  datesOf,
  freeQuery,
  hasTime,
  isRange,
  phoneHead,
  PICK_DAYS,
  whenLabel,
  whenSet,
  whenShort,
  type When,
} from './find/when'
import { busySpans, nowLine, roomHours, toMin, toTime, daysFrom, type NowLine } from './rules'
import './staff.css'

const PAGE_SIZE = 24 // four rows of a wide screen
const DAY_CHUNK = 200 // the day endpoint's room limit (MAX_DAY_ROOMS)
const SEARCH_WAIT_MS = 250

const router = useRouter()
const session = useSessionStore()
/** The user's province: only its offices are listed (every office for the Admin). */
const myProvince = computed(() => session.user?.province ?? null)
/** No office, so no province and no rooms: ask the Admin for one (not the Admin, who sees all). */
const noOffice = computed(() => !session.isAdmin && !myProvince.value)
const today = usePhnomPenhToday()
const rooms = ref<RoomListItem[]>([])
const total = ref(0)
const days = ref<Record<number, RoomDaySchedule['items']>>({})
const loading = ref(true) // the first page of a search
const loadingMore = ref(false)
const failed = ref(false)
let pageNo = 0
let request = 0 // the newest search; older answers are dropped

// --- Filters ---------------------------------------------------------------------------
const q = ref('')
const query = ref('') // q, once typing stops
const kind = ref<'all' | 'shared' | 'private'>('all')
const pickDays = computed(() => daysFrom(today.value, PICK_DAYS))
const firstDay = computed(() => pickDays.value[0]!)
const when = ref<When>(anyTime(firstDay.value))
const people = ref(0)
const office = ref<'all' | number>('all')
const building = ref<'all' | number>('all')
const equipment = ref<number[]>([])
const hasMore = computed(() => rooms.value.length < total.value)

const filters = () => ({
  q: query.value.trim() || undefined,
  is_private: kind.value === 'all' ? undefined : kind.value === 'private',
  location_id: office.value === 'all' ? undefined : office.value,
  building_id: building.value === 'all' ? undefined : building.value,
  min_capacity: people.value || undefined,
  equipment_ids: equipment.value,
  ...freeQuery(when.value, pickDays.value),
})

// The day the live lines are about: the one day picked, or today.
const lineDay = computed(() => (isRange(when.value) ? today.value : when.value.first))

async function loadDays(ids: number[]) {
  const day = lineDay.value
  for (let i = 0; i < ids.length; i += DAY_CHUNK) {
    const answer = await getDaySchedule(api, day, ids.slice(i, i + DAY_CHUNK))
    days.value = { ...days.value, ...Object.fromEntries(answer.items.map((row) => [row.room_id, row.items])) }
  }
}

/** A new search: the first page, from the top. */
async function load() {
  const mine = ++request
  loading.value = true
  failed.value = false
  try {
    const page = await listBookableRooms(api, { ...filters(), page: 1, size: PAGE_SIZE })
    if (mine !== request) return
    rooms.value = page.items
    total.value = page.total
    pageNo = 1
    days.value = {}
    if (page.items.length) await loadDays(page.items.map((r) => r.id))
  } catch {
    if (mine === request) failed.value = true
  } finally {
    if (mine === request) loading.value = false
  }
  if (mine === request) void fillIfEndNear()
}

/** The next 24, when the end of the list comes into view (or Show more is pressed). */
async function loadMore() {
  if (loading.value || loadingMore.value || !hasMore.value) return
  const mine = request
  loadingMore.value = true
  try {
    const page = await listBookableRooms(api, { ...filters(), page: pageNo + 1, size: PAGE_SIZE })
    if (mine !== request) return
    const known = new Set(rooms.value.map((r) => r.id))
    const fresh = page.items.filter((r) => !known.has(r.id)) // a room added meanwhile shifts the pages
    rooms.value = [...rooms.value, ...fresh]
    total.value = page.total
    pageNo += 1
    if (fresh.length) await loadDays(fresh.map((r) => r.id))
  } catch {
    // Show more stays; the next scroll or click tries again.
  } finally {
    loadingMore.value = false
  }
  void fillIfEndNear()
}

onMounted(() => {
  if (!noOffice.value) void load()
})
let typing: ReturnType<typeof setTimeout> | undefined
watch(q, (text) => {
  clearTimeout(typing)
  typing = setTimeout(() => (query.value = text), SEARCH_WAIT_MS)
})
// Any filter change is a new search; the same filters again (a chip set back) are not.
watch(() => JSON.stringify(filters()), () => load())
// Another day with no time: the same rooms, that day's bookings for their lines.
watch(lineDay, () => {
  if (loading.value || !rooms.value.length) return
  days.value = {}
  void loadDays(rooms.value.map((r) => r.id))
})
// Quiet refresh: the live lines of every loaded room follow new bookings with no click.
const live = useLiveRefresh(() => (loading.value || !rooms.value.length ? undefined : loadDays(rooms.value.map((r) => r.id))))

// The end of the list: a line under the cards; when it comes near the view, the next page loads.
const page = ref<HTMLElement | null>(null)
const end = ref<HTMLElement | null>(null)
let observer: IntersectionObserver | null = null
onMounted(() => {
  if (typeof IntersectionObserver === 'undefined') return // Show more still works
  observer = new IntersectionObserver((entries) => entries.some((e) => e.isIntersecting) && void loadMore(), {
    root: page.value,
    rootMargin: '0px 0px 600px 0px',
  })
})
watch(end, (el, old) => {
  if (old) observer?.unobserve(old)
  if (el) observer?.observe(el)
})
// The browser tells us only when the end comes INTO view. If it is still in view after a load (a
// tall screen), it says nothing more: so after every load, look again and load on while it is near.
async function fillIfEndNear() {
  await nextTick()
  if (!end.value || !page.value || !page.value.clientHeight || !hasMore.value) return
  const view = page.value.getBoundingClientRect()
  if (end.value.getBoundingClientRect().top < view.bottom + 600) void loadMore()
}
onBeforeUnmount(() => {
  observer?.disconnect()
  clearTimeout(typing)
})
// The page stays alive while a room is open (PageView): the list scrolls inside it, and a page
// put back in the document starts at the top, so its place is kept on leaving and set again.
let scrolled = 0
onBeforeRouteLeave(() => {
  scrolled = page.value?.scrollTop ?? 0
})
onActivated(async () => {
  await nextTick()
  if (page.value) page.value.scrollTop = scrolled
})

// Offices, buildings and equipment for the chips. Each list is read once; a failure hides its chip.
const offices = ref<PlaceOffice[]>([])
const buildings = ref<PlaceBuilding[]>([])
const equipmentList = ref<{ id: number; name: string }[]>([])
onMounted(async () => {
  const [o, b, e] = await Promise.allSettled([listOffices(api), listBuildings(api), listEquipment(api)])
  if (o.status === 'fulfilled')
    offices.value = o.value
      .filter((x) => x.is_active && (session.isAdmin || x.province?.code === myProvince.value?.code))
      .map((x) => ({ id: x.id, en: x.name_en, kh: x.name_kh ?? '', province: x.province ?? null }))
  // Only the buildings of the listed offices (when the offices could not load, every building).
  const shown = new Set(offices.value.map((x) => x.id))
  if (b.status === 'fulfilled')
    buildings.value = b.value
      .filter((x) => x.is_active && (o.status !== 'fulfilled' || shown.has(x.location_id)))
      .map((x) => ({ id: x.id, office: x.location_id, en: x.name_en, kh: x.name_kh ?? '' }))
  if (e.status === 'fulfilled') equipmentList.value = e.value.filter((x) => x.is_active).map((x) => ({ id: x.id, name: x.name }))
})
const showPlace = computed(() => offices.value.length > 1 || buildings.value.length > 1)
function pickOffice(id: 'all' | number) {
  office.value = id
  building.value = 'all'
}
/** One click picks; a building picks its office too. */
function pickPlace(o: 'all' | number, b: 'all' | number) {
  office.value = o
  building.value = b
}
const placeLabel = computed(() => {
  const o = offices.value.find((x) => x.id === office.value)
  const b = buildings.value.find((x) => x.id === building.value)
  if (b) return o ? `${o.en.replace(/ Branch$/, '')} · ${b.en}` : b.en
  if (o) return o.en
  return offices.value.length > 1 ? 'Site' : 'Building'
})
const equipmentLabel = computed(() =>
  equipment.value.length ? equipmentList.value.filter((e) => equipment.value.includes(e.id)).map((e) => e.name).join(', ') || 'Equipment' : 'Equipment',
)

// --- Lines and counts ------------------------------------------------------------------
const now = () => toMin(phnomPenhClock(new Date()))
function lineOf(room: RoomListItem): NowLine {
  const w = when.value
  const n = datesOf(w, pickDays.value).length
  // With a time the server sent only rooms free then on every day.
  if (hasTime(w)) return { tone: 'ok', text: isRange(w) ? `Free all ${n} days` : `Free ${toTime(w.start!)}–${toTime(w.end!)}` }
  if (isRange(w)) return { tone: 'off', text: 'Pick a time' }
  const busy = busySpans(days.value[room.id] ?? [], w.first)
  const hours = roomHours(room)
  if (w.first === today.value) return nowLine(busy, hours, today.value, today.value, now())
  if (!busy.length) return { tone: 'ok', text: 'Free all day' }
  const booked = busy.reduce((sum, s) => sum + s.b - s.a, 0)
  if (booked >= hours.close - hours.open) return { tone: 'alert', text: 'Full' }
  return { tone: 'off', text: `${busy.length} ${busy.length === 1 ? 'booking' : 'bookings'} that day` }
}
const count = computed(() => countLine(when.value, pickDays.value, today.value, total.value))
const anySet = computed(
  () =>
    !!query.value.trim() ||
    kind.value !== 'all' ||
    whenSet(when.value, firstDay.value) ||
    !!people.value ||
    office.value !== 'all' ||
    building.value !== 'all' ||
    equipment.value.length > 0,
)

function clear() {
  clearTimeout(typing)
  q.value = ''
  query.value = ''
  kind.value = 'all'
  when.value = anyTime(firstDay.value)
  people.value = 0
  office.value = 'all'
  building.value = 'all'
  equipment.value = []
}
const KINDS = [
  ['all', 'All'],
  ['shared', 'Shared'],
  ['private', 'Private'],
] as const

// --- A phone (owner pick A, 8 Dec 2026) -------------------------------------------------
const phone = usePhone()
/** The bottom sheet open: the day and time, or the other filters. */
const sheet = ref<'when' | 'filters' | null>(null)
watch(phone, (now) => {
  if (!now) sheet.value = null
})
/** The phone's search box waits for typing to stop itself (ListSearch), so its text goes at once. */
function searchNow(text: string) {
  clearTimeout(typing)
  q.value = text
  query.value = text
}
const head = computed(() => phoneHead(when.value, pickDays.value, today.value, total.value))
/** How many of the Filters sheet's filters are set: the number on its button. */
const filterCount = computed(
  () => [!!people.value, office.value !== 'all' || building.value !== 'all', equipment.value.length > 0, kind.value !== 'all'].filter(Boolean).length,
)
const showLabel = computed(() => (loading.value ? 'Show rooms' : `Show ${total.value} ${total.value === 1 ? 'room' : 'rooms'}`))
function clearFilters() {
  people.value = 0
  pickOffice('all')
  equipment.value = []
  kind.value = 'all'
}
</script>

<template>
  <section ref="page" class="st-page find-room">
    <header class="st-head head" :class="{ 'sr-only': phone }">
      <div>
        <h1>Find a room</h1>
        <p v-if="!phone" class="count-line"><b :class="{ free: count.free }">{{ count.count }}</b>{{ count.rest }}</p>
      </div>
      <RefreshButton v-if="!phone" :live="live" />
    </header>
    <OfflineNote :live="live" class="offline" />

    <div v-if="noOffice" class="st-empty no-office" role="status">
      <b>You have no office yet</b>
      <span>Ask Admin to set your office. Then you can see and book the rooms of your province.</span>
    </div>
    <template v-else>
      <!-- A phone: one row of round controls; the day and the other filters open in sheets. -->
      <div v-if="phone" class="phone-bar" role="search">
        <ListSearch pill :value="query" label="Search rooms" placeholder="Search" @search="searchNow" />
        <button type="button" class="btn pill when-btn" :class="{ on: whenSet(when, firstDay) }" aria-haspopup="dialog" @click="sheet = 'when'">
          <CalendarDays aria-hidden="true" /><span class="sr-only">When: </span><span class="cut">{{ whenShort(when, today) }}</span>
        </button>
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
        <RefreshButton :live="live" pill />
      </div>
      <div v-else class="bar" role="search">
        <label class="st-search">
          <Search :size="16" aria-hidden="true" />
          <input v-model="q" type="search" placeholder="Search a room" aria-label="Search rooms" />
        </label>

        <FilterChip
          class="chip-when"
          :label="whenLabel(when, pickDays, today)"
          :set="whenSet(when, firstDay)"
          wide
          @clear="when = anyTime(firstDay)"
        >
          <template #icon><CalendarDays :size="16" aria-hidden="true" /></template>
          <WhenPicker v-model="when" :days="pickDays" :today="today" :now="now()" />
        </FilterChip>

        <FilterChip class="chip-people" :label="people ? `${people}+ people` : 'People'" :set="!!people" @clear="people = 0">
          <template #icon><Users :size="16" aria-hidden="true" /></template>
          <PeopleFilter v-model="people" />
        </FilterChip>

        <FilterChip
          v-if="showPlace"
          class="chip-place"
          :label="placeLabel"
          :set="office !== 'all' || building !== 'all'"
          @clear="pickOffice('all')"
        >
          <template #icon><Building2 :size="16" aria-hidden="true" /></template>
          <PlaceList :offices="offices" :buildings="buildings" :office="office" :building="building" :mine="myProvince" @pick="pickPlace" />
        </FilterChip>

        <FilterChip v-if="equipmentList.length" class="chip-equipment" :label="equipmentLabel" :set="equipment.length > 0" @clear="equipment = []">
          <template #icon><Monitor :size="16" aria-hidden="true" /></template>
          <EquipmentFilter v-model="equipment" :list="equipmentList" />
        </FilterChip>

        <div class="st-seg" role="radiogroup" aria-label="Room type">
          <button
            v-for="k in KINDS"
            :key="k[0]"
            type="button"
            role="radio"
            :data-kind="k[0]"
            :aria-checked="kind === k[0]"
            :class="{ on: kind === k[0] }"
            @click="kind = k[0]"
          >
            {{ k[1] }}
          </button>
        </div>
        <button v-if="anySet" type="button" class="clear-all" @click="clear">Clear filters</button>
      </div>

      <BottomSheet :open="phone && sheet === 'when'" title="When" @close="sheet = null">
        <WhenPicker v-model="when" :days="pickDays" :today="today" :now="now()" />
        <template #foot>
          <button type="button" class="sheet-clear" :disabled="!whenSet(when, firstDay)" @click="when = anyTime(firstDay)">Clear</button>
          <button type="button" class="btn primary sheet-show" @click="sheet = null">{{ showLabel }}</button>
        </template>
      </BottomSheet>
      <BottomSheet :open="phone && sheet === 'filters'" title="Filters" @close="sheet = null">
        <div class="sheet-groups">
          <div class="sheet-group"><PeopleFilter v-model="people" /></div>
          <div v-if="showPlace" class="sheet-group">
            <span class="box-lbl">Site</span>
            <PlaceList :offices="offices" :buildings="buildings" :office="office" :building="building" :mine="myProvince" @pick="pickPlace" />
          </div>
          <div v-if="equipmentList.length" class="sheet-group"><EquipmentFilter v-model="equipment" :list="equipmentList" /></div>
          <div class="sheet-group">
            <span id="kind-label" class="box-lbl">Room type</span>
            <div class="kind-pills" role="radiogroup" aria-labelledby="kind-label">
              <button
                v-for="k in KINDS"
                :key="k[0]"
                type="button"
                role="radio"
                class="btn pill"
                :data-kind="k[0]"
                :aria-checked="kind === k[0]"
                :class="{ on: kind === k[0] }"
                @click="kind = k[0]"
              >
                {{ k[1] }}
              </button>
            </div>
          </div>
        </div>
        <template #foot>
          <button type="button" class="sheet-clear" :disabled="!filterCount" @click="clearFilters">Clear all</button>
          <button type="button" class="btn primary sheet-show" @click="sheet = null">{{ showLabel }}</button>
        </template>
      </BottomSheet>

      <h2 v-if="phone && !failed" class="day-head" :class="{ today: head.today }">{{ head.day }}<span> · {{ head.rest }}</span></h2>
      <p v-if="failed" class="st-empty" role="alert"><b>The rooms could not load</b><button type="button" class="st-chip" @click="load()">Try again</button></p>
      <div v-else-if="rooms.length" class="cards">
        <RoomCard
          v-for="room in rooms"
          :key="room.id"
          :room="room"
          :now="lineOf(room)"
          @details="router.push({ name: 'staff-room', params: { roomId: room.id } })"
          @book="router.push({ name: 'book', params: { roomId: room.id }, query: bookQuery(when, pickDays) })"
        />
      </div>
      <div v-else-if="!loading && !hasMore" class="st-empty">
        <b>{{ hasTime(when) ? (isRange(when) ? 'No room is free on all these days' : 'No room is free then') : 'No room matches' }}</b>
        <span>{{ hasTime(when) ? 'Try another time, fewer days, or fewer filters.' : 'Try other filters, or clear them.' }}</span>
        <button type="button" class="st-chip clear" @click="clear"><X :size="14" aria-hidden="true" />Clear filters</button>
      </div>

      <!-- The end of the list: it loads the next rooms as it nears the view; the button is for the keyboard. -->
      <div v-if="!failed && !loading && hasMore" ref="end" class="more-row">
        <span v-if="loadingMore" class="loading-more"><LoaderCircle :size="16" class="spin" aria-hidden="true" />Loading more rooms</span>
        <button v-else type="button" class="st-chip more" @click="loadMore">Show more rooms</button>
      </div>
    </template>
  </section>
</template>

<style scoped>
.head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 16px;
}
.count-line b {
  color: var(--color-ink);
  font-weight: 500;
}
.count-line b.free {
  color: var(--color-ok);
}.offline {
  margin: 18px 0 0;
}
.bar {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 10px;
  margin: 26px 0 30px;
}
.clear-all {
  padding: 4px;
  border: 0;
  background: none;
  color: var(--color-intaglio);
  font: inherit;
  font-size: 13px;
  text-decoration: underline;
  text-underline-offset: 3px;
  cursor: pointer;
}
.cards {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(280px, 1fr));
  gap: 30px 24px;
}
.more-row {
  display: flex;
  justify-content: center;
  min-height: 40px;
  margin-top: 28px;
}
.loading-more {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  color: var(--color-ink-off);
  font-size: 13.5px;
}
.spin {
  animation: spin 800ms linear infinite;
}
@keyframes spin {
  to {
    transform: rotate(360deg);
  }
}
/* A phone (owner pick A, 8 Dec 2026; DESIGN.md "Phone"). */
.phone-bar {
  display: flex;
  align-items: center;
  gap: 8px;
  margin: 14px 0 6px;
}
.when-btn {
  max-width: 42%;
  padding: 0 14px;
}
.when-btn .cut {
  overflow: hidden;
  text-overflow: ellipsis;
}
.filters-btn {
  position: relative;
  width: var(--size-touch);
  padding: 0;
}
.filters-btn svg,
.when-btn svg {
  flex: none;
  width: 18px;
  height: 18px;
}
.when-btn svg {
  width: 16px;
  height: 16px;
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
.day-head {
  display: flex;
  align-items: baseline;
  gap: 4px;
  margin: 0;
  padding: 14px 4px 10px;
  color: var(--color-ink);
  font-size: 13px;
  font-weight: 600;
}
.day-head.today {
  color: var(--color-crimson);
}
.day-head span {
  color: var(--color-ink-off);
  font-weight: 400;
}
.sheet-groups {
  display: grid;
  gap: 22px;
}
.sheet-group {
  display: grid;
  gap: 10px;
}
.box-lbl,
.sheet-group :deep(.box-lbl) {
  color: var(--color-ink);
  font-size: 13px;
  font-weight: 600;
}
.sheet-group :deep(.stepper button) {
  width: var(--size-touch);
  height: var(--size-touch);
  border-radius: 50%;
}
.sheet-group :deep(.quick) {
  gap: 8px;
}
.sheet-group :deep(.quick button) {
  min-width: 52px;
  height: 40px;
  padding: 0 12px;
  border-radius: 20px;
  font-size: 14px;
}
.sheet-group :deep(.checks) {
  max-height: none;
}
.kind-pills {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}
.kind-pills .btn {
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
/* A narrow phone (under 360px): the search box is too small for its word, so it shows only the
   magnifier (it is still named "Search rooms"), rather than a cut "Se". */
@media (max-width: 359px) {
  .phone-bar :deep(.input::placeholder) {
    color: transparent;
  }
}
@media (max-width: 760px) {
  .find-room {
    padding-top: 0;
  }
  .cards {
    grid-template-columns: minmax(0, 1fr);
    gap: 16px;
  }
}
@media (prefers-reduced-motion: reduce) {
  .spin {
    animation-duration: 2s;
  }
}
</style>
