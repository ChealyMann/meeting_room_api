<script setup lang="ts">
// One IT list (spec 2026-11-05-owner-and-it-pages-design, Part B): a tab of the IT Lead's IT setup,
// or IT Staff's My tasks (`mine`). Rows are grouped by setup day (Ready: by the day it was made
// ready), a row opens the panel, and in the Ledger pop-up the IT Lead assigns staff, and the
// assigned IT Staff mark a setup ready, the IT Lead too as a backup (owner, 3 Dec 2026). My tasks
// has a Done tab too (`mineDone`): my setups made ready or missed, newest first (owner, 3 Dec 2026).
// The filters live in the address (`from`, `to`, `q`), shared with the page.
import { CircleAlert, Clock } from 'lucide-vue-next'
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'

import { api } from '../../api'
import { getBooking } from '../../api/bookings'
import { ApiError } from '../../api/errors'
import { assignStaff, listItStaff, listTicketPage, markReady } from '../../api/it'
import type { BookingDetail, ITTicketItem, RoomListItem } from '../../api/types'
import BaseButton from '../../components/base/BaseButton.vue'
import EmptyState from '../../components/list/EmptyState.vue'
import PagingFoot from '../../components/list/PagingFoot.vue'
import TableSkeleton from '../../components/list/TableSkeleton.vue'
import { usePhone } from '../../composables/usePhone'
import { usePanelParam } from '../../composables/usePanelParam'
import { usePhnomPenhToday } from '../../composables/usePhnomPenhToday'
import { useResourceList } from '../../composables/useResourceList'
import { useToast } from '../../composables/useToast'
import { groupByDoneDay, groupBySetupDay, sessionDate, setupRows, type ItTab, type SetupRow } from '../../utils/itQueue'
import { startsAt } from '../../utils/reviewQueue'
import { formatDay } from '../../utils/time'
import { dateNumber, monthShort, weekdayShort } from '../staff/rules'
import BookingActionDialog from '../bookings/BookingActionDialog.vue'
import ITAssignDialog, { type AssignPerson } from './ITAssignDialog.vue'
import ITPanel from './ITPanel.vue'
import ITRow from './ITRow.vue'

const props = defineProps<{
  /** A tab of IT setup, or My tasks: `mine` (assigned to me, to do) or `mineDone` (made ready
   *  or missed). */
  tab: ItTab | 'mine' | 'mineDone'
  rooms: RoomListItem[]
  /** false: read only. */
  actions: boolean
  /** Mark ready only, no Assign or Change (IT Staff's My tasks, owner 3 Dec 2026). */
  readyOnly?: boolean
  /** More to reload with each refresh (the page's summary). */
  alsoRefresh?: () => unknown
}>()
const emit = defineEmits<{ changed: []; loaded: [items: SetupRow[], total: number] }>()

/** Ready or missed: paged, newest first, grouped by the day it was done. */
const done = props.tab === 'ready' || props.tab === 'mineDone'
const paged = done
const STATE = { to_assign: 'to_assign', in_progress: 'in_progress', ready: 'done', mine: 'in_progress', mineDone: 'done' } as const
const { list, result, loading, error, filtered, load, live } = useResourceList<ITTicketItem>(
  { from: 'string', to: 'string', q: 'string' },
  // To assign, In progress and My tasks on one page (short, grouped); Ready is paged.
  (params) =>
    listTicketPage(api, {
      state: STATE[props.tab],
      mine: props.tab === 'mine' || props.tab === 'mineDone',
      from: params.from as string | undefined,
      to: params.to as string | undefined,
      q: params.q as string | undefined,
      page: paged ? (params.page as number) : 1,
      size: paged ? (params.size as number) : 100,
    }),
  { activeFilter: false, paged, alsoRefresh: () => props.alsoRefresh?.() },
)
const items = computed(() => result.value?.items ?? [])

const today = usePhnomPenhToday()
const now = ref(new Date())
let tick: ReturnType<typeof setInterval> | undefined
onMounted(() => (tick = setInterval(() => (now.value = new Date()), 60_000)))
onBeforeUnmount(() => clearInterval(tick))

// A phone (owner, 21 Dec 2026: the same look as My bookings): the day head ("Today · 1"), then each
// day with its date on the left as a calendar app (today in a crimson circle) and its cards.
const phone = usePhone()
/** The setup's day: its session's, or the booking's first. */
const rowDate = (t: SetupRow) => (t.session ? sessionDate(t.session) : t.booking.first_session.date)
/** A group's cards by day, in their order. A computer: one run with no date. */
function byDay(items: SetupRow[]): { date: string | null; items: SetupRow[] }[] {
  if (!phone.value) return [{ date: null, items }]
  const map = new Map<string, SetupRow[]>()
  for (const t of items) {
    const d = rowDate(t)
    if (!map.has(d)) map.set(d, [])
    map.get(d)!.push(t)
  }
  return [...map].map(([date, list]) => ({ date, items: list }))
}
/** One head style on every tab: Ready's "Today · Mon 21 Dec" says only "Today" on a phone, as the
 *  others do; the date column has the date. */
const headLabel = (label: string) => (phone.value && /^(Today|Yesterday) · /.test(label) ? label.split(' · ')[0]! : label)

// IT sets up before every session: a booking with several is a row per session still to come.
const rows = computed(() => setupRows(items.value, now.value, done))
watch(rows, (list) => result.value && emit('loaded', list, result.value.total))
const groups = computed(() =>
  done
    ? groupByDoneDay(rows.value, today.value).map((g) => ({ ...g, today: false }))
    : groupBySetupDay(rows.value, today.value).map((g) => ({ ...g, today: g.key === 'today' })),
)

/** On a phone, Today's head says how soon the next of today's setups starts, on its right: a
 *  clock and "In 1 h 5 min" (owner pick B1, 7 Dec 2026). Not on Done, not once all have started. */
const nextUp = computed(() => {
  if (!phone.value || done) return null
  for (const t of rows.value) {
    const date = t.session ? sessionDate(t.session) : t.booking.first_session.date
    const start = (t.session?.start_time ?? t.booking.first_session.start_time).slice(0, 5)
    if (date !== today.value) continue
    const when = startsAt(date, start, now.value)
    if (when !== 'Started') return when.replace('Starts in', 'In')
  }
  return null
})

// The room's photo, from the rooms list (no extra call per row).
const roomOf = (id: number) => props.rooms.find((r) => r.id === id) ?? null
/** "Building A, Floor 2", after the room's name on a phone's card; null until the rooms load. */
const placeOf = (t: ITTicketItem) => {
  const r = roomOf(t.booking.room.id)
  return r ? `${r.building.name_en}, ${r.floor.floor_label}` : null
}
const thumbOf = (t: ITTicketItem) => roomOf(t.booking.room.id)?.cover_photo?.thumbnail_url ?? null
const photoOf = (t: ITTicketItem) => roomOf(t.booking.room.id)?.cover_photo?.url ?? null

const EMPTY: Record<ItTab | 'mine' | 'mineDone', [string, string]> = {
  to_assign: ['Nothing to assign', 'New IT setups show here once the bookings are approved.'],
  in_progress: ['Nothing in progress', 'Setups with staff assigned show here.'],
  ready: ['Nothing ready yet', 'Setups marked ready, and missed ones, show here.'],
  mine: ['Nothing to set up', 'Setups assigned to you show here.'],
  mineDone: ['Nothing done yet', 'Setups you made ready, and missed ones, show here.'],
}

// --- The panel (the open ticket lives in the address, ?id=5) --------------------------------
const panel = usePanelParam()
const openTicket = computed(() => items.value.find((t) => t.id === panel.id.value) ?? null)
const detail = ref<BookingDetail | null>(null)
let latest = 0
/** Bookings already asked for, by id: the panel opens complete instead of filling in while it
 *  slides in (owner, 7 Dec 2026: the slide was not smooth on a phone). A request still on its way
 *  is shared, never sent twice. */
const known = new Map<number, BookingDetail>()
const onTheWay = new Map<number, Promise<BookingDetail>>()
function fetchBooking(id: number): Promise<BookingDetail> {
  const running = onTheWay.get(id)
  if (running) return running
  const request = getBooking(api, id)
    .then((answer) => {
      known.set(id, answer)
      return answer
    })
    .finally(() => onTheWay.delete(id))
  onTheWay.set(id, request)
  return request
}
/** A finger or the mouse is down on a row: ask for its booking now, before the click opens the
 *  panel, so it is usually there when the panel appears. Not on the row's buttons (Assign staff,
 *  Mark ready): those open a pop-up, not the panel. */
function prefetch(t: ITTicketItem, event: PointerEvent) {
  if (event.target instanceof Element && event.target.closest('button')) return
  if (!known.has(t.booking.id)) fetchBooking(t.booking.id).catch(() => {})
}
watch(
  openTicket,
  async (t) => {
    const request = ++latest
    // What we already have shows at once; it is asked again so it is never stale.
    detail.value = t ? (known.get(t.booking.id) ?? null) : null
    if (!t) return
    try {
      const answer = await (onTheWay.get(t.booking.id) ?? getBooking(api, t.booking.id))
      known.set(t.booking.id, answer)
      if (request === latest) detail.value = answer
    } catch {
      // the panel still shows the setup; only the process bar is left out
    }
  },
  { immediate: true },
)

// --- Assign staff and mark ready (the Ledger pop-up) ----------------------------------------
type Step = 'assign' | 'ready'
const asking = ref<{ step: Step; ticket: ITTicketItem } | null>(null)
const notes = ref('')
const busy = ref(false)
const askError = ref('')
type StaffPick = Awaited<ReturnType<typeof listItStaff>>['items'][number]
const staff = ref<StaffPick[]>([])
const picked = ref<number[]>([])
const staffLoading = ref(false)
/** The IT Staff, without how busy they are, asked once when the page opens (IT Lead only): the
 *  Assign pop-up shows its people at once and keeps its height while it asks how busy each one is
 *  on this setup's day. Before, three grey rows turned into two people and the sheet jumped
 *  (owner's video, 7 Dec 2026). */
const knownStaff = ref<StaffPick[]>([])
onMounted(async () => {
  if (!props.actions || props.readyOnly || done) return
  try {
    knownStaff.value = (await listItStaff(api)).items
  } catch {
    // the pop-up falls back to grey rows while it loads
  }
})
const toast = useToast()

async function ask(step: Step, ticket: ITTicketItem) {
  asking.value = { step, ticket }
  notes.value = ticket.technician_notes ?? ''
  askError.value = ''
  picked.value = ticket.staff.map((s) => s.id)
  if (step === 'assign') {
    // Asked each time: how busy each person is depends on the setup's day and time.
    staff.value = []
    staffLoading.value = true
    try {
      staff.value = (await listItStaff(api, ticket.id)).items
      knownStaff.value = staff.value
    } catch (err) {
      askError.value = err instanceof ApiError ? err.message : 'Could not load the IT Staff.'
    } finally {
      staffLoading.value = false
    }
  }
}
/** Their other setups that day: this one is left out when they are already on it. */
function loadText(s: StaffPick): string | null {
  if (s.setups_that_day == null || !asking.value) return null
  const others = s.setups_that_day - (asking.value.ticket.staff.some((x) => x.id === s.id) ? 1 : 0)
  if (others <= 0) return 'Free that day'
  return `${others} other ${others === 1 ? 'setup' : 'setups'} that day`
}
/** Owner decision, 6 Nov 2026: a clash is a warning, not a block (rooms may be next door). */
function busyText(s: StaffPick): string | null {
  const first = s.busy?.[0]
  if (!first) return null
  const more = (s.busy?.length ?? 0) > 1 ? ` +${s.busy!.length - 1}` : ''
  // A booking with several sessions: say which day the clash is on.
  const day = (asking.value?.ticket.setups?.length ?? 0) > 1 ? `${formatDay(first.date).slice(0, -5)} ` : ''
  return `Busy ${day}at ${first.meeting_start.slice(0, 5)} · ${first.room_name_en}${more}`
}
/** The Assign pop-up's people, each with one small pill (owner pick V1, 7 Dec 2026): busy at
 *  the same time first (amber), else free that day (green), else how many other setups. */
const assignPeople = computed<AssignPerson[]>(() =>
  (staffLoading.value ? knownStaff.value : staff.value).map((s) => {
    const clash = busyText(s)
    const load = loadText(s)
    let pill: AssignPerson['pill'] = null
    if (staffLoading.value) pill = null
    else if (clash) {
      const first = s.busy![0]!
      const day = (asking.value?.ticket.setups?.length ?? 0) > 1 ? `${formatDay(first.date).slice(0, 3)} ` : ''
      pill = { tone: 'warn', text: `Busy ${day}${first.meeting_start.slice(0, 5)}`, full: clash }
    } else if (load === 'Free that day') pill = { tone: 'ok', text: 'Free', full: load }
    else if (load) pill = { tone: 'plain', text: load.replace(' other', '').replace(' that day', ''), full: load }
    return { id: s.id, name_en: s.name_en, name_kh: s.name_kh, avatar_url: s.avatar_url, pill }
  }),
)
/** "Today 14:00", "Tomorrow 09:00", "Tue 8 Dec 09:00": the meeting's start, in crimson. */
const assignWhen = computed(() => {
  const first = asking.value?.ticket.booking.first_session
  if (!first) return ''
  const next = new Date(`${today.value}T00:00:00Z`)
  next.setUTCDate(next.getUTCDate() + 1)
  const day =
    first.date === today.value ? 'Today' : first.date === next.toISOString().slice(0, 10) ? 'Tomorrow' : formatDay(first.date).slice(0, -5)
  return `${day} ${first.start_time.slice(0, 5)}`
})
const assignMeeting = computed(() => {
  const b = asking.value?.ticket.booking
  if (!b) return ''
  return b.session_count > 1 ? `${b.session_count} sessions · ${b.meeting_title}` : b.meeting_title
})
const askTimes = computed(() => {
  const b = asking.value?.ticket.booking
  return b ? `${b.first_session.start_time.slice(0, 5)}–${b.first_session.end_time.slice(0, 5)}` : ''
})

async function save() {
  if (!asking.value) return
  const { step, ticket } = asking.value
  const version = ticket.booking.version
  busy.value = true
  askError.value = ''
  try {
    if (step === 'assign') {
      // In the order of the list, so the same choice always sends the same body.
      const ids = staff.value.map((s) => s.id).filter((id) => picked.value.includes(id))
      await assignStaff(api, ticket.id, { user_ids: ids, technician_notes: notes.value.trim() || null, version })
      toast.show(`${ticket.booking.reference_code} staff assigned`, ticket.booking.meeting_title)
    } else {
      await markReady(api, ticket.id, { version })
      toast.show(`${ticket.booking.reference_code} ready`, ticket.booking.meeting_title)
    }
    asking.value = null
    if (step === 'ready' && panel.id.value === ticket.id) panel.close()
    await load()
    emit('changed')
  } catch (err) {
    askError.value = err instanceof ApiError ? err.message : 'Something went wrong.'
    // Changed by someone else, or a staff member was turned off: show the list as it is now.
    if (err instanceof ApiError && [403, 404, 409].includes(err.status)) {
      await load()
      emit('changed')
    }
  } finally {
    busy.value = false
  }
}
// The page's refresh button reads this (IT setup, My tasks).
defineExpose({ live })
</script>

<template>
  <div class="queue" :class="{ phone }">
    <div v-if="error" class="load-error" role="alert">
      <CircleAlert aria-hidden="true" />
      <div>
        <b>{{ error }}</b>
        <BaseButton variant="quiet" @click="load">Try again</BaseButton>
      </div>
    </div>
    <TableSkeleton v-else-if="loading && !result" :columns="['168px', '2fr', '220px']" />
    <EmptyState
      v-else-if="result && !items.length"
      :filtered="filtered"
      :title="filtered ? 'No setups match' : EMPTY[tab][0]"
      :text="filtered ? 'Nothing here matches these filters.' : EMPTY[tab][1]"
    >
      <BaseButton v-if="filtered" @click="list.reset()">Clear filters</BaseButton>
    </EmptyState>
    <template v-else-if="result">
      <section v-for="group in groups" :key="group.key" :aria-labelledby="`group-${group.key}`">
        <div class="group-head" :class="{ today: group.today }">
          <h2 :id="`group-${group.key}`">{{ headLabel(group.label) }}</h2>
          <span v-if="phone" class="dot" aria-hidden="true">·</span>
          <span class="n mono">{{ group.items.length }}</span>
          <span v-if="group.key === 'today' && nextUp" class="next-up">
            <Clock aria-hidden="true" /><span class="sr-only">Next setup starts </span>{{ nextUp }}
          </span>
        </div>
        <div v-for="d in byDay(group.items)" :key="d.date ?? 'all'" :class="{ 'it-day': d.date }">
          <div v-if="d.date" class="ph-date" :class="{ today: d.date === today }">
            <small aria-hidden="true">{{ weekdayShort(d.date).toUpperCase() }}</small><b aria-hidden="true">{{ dateNumber(d.date) }}</b>
            <span class="sr-only">{{ weekdayShort(d.date) }} {{ dateNumber(d.date) }} {{ monthShort(d.date) }}</span>
          </div>
          <ul class="timeline">
            <ITRow
              v-for="t in d.items"
              :key="t.rowKey"
              :ticket="t"
              :session="t.session"
              :photo="thumbOf(t)"
              :now="now"
              :today="today"
              :actions="actions"
              :can-assign="!readyOnly"
              :current="panel.id.value === t.id"
              :compact="phone"
              :place="placeOf(t)"
              @open="panel.open(t.id)"
              @pointerdown.passive="prefetch(t, $event)"
              @assign="ask('assign', t)"
              @ready="ask('ready', t)"
            />
          </ul>
        </div>
      </section>
      <PagingFoot
        v-if="paged && result.total > list.size.value"
        :page="list.page.value"
        :size="list.size.value"
        :total="result.total"
        @update:page="list.page.value = $event"
        @update:size="list.size.value = $event"
      />
    </template>

    <ITPanel
      v-if="openTicket"
      :key="`it-${openTicket.id}`"
      :ticket="openTicket"
      :detail="detail"
      :photo="photoOf(openTicket)"
      :actions="actions"
      :can-assign="!readyOnly"
      @close="panel.close"
      @assign="ask('assign', openTicket)"
      @ready="ask('ready', openTicket)"
    />

    <ITAssignDialog
      v-if="asking?.step === 'assign'"
      v-model:picked="picked"
      v-model:notes="notes"
      :when="assignWhen"
      :meeting="assignMeeting"
      :people="assignPeople"
      :loading="staffLoading && !knownStaff.length"
      :busy="busy"
      :error="askError"
      @back="asking = null"
      @confirm="save"
    />
    <BookingActionDialog
      v-else-if="asking"
      v-model="notes"
      action="approve"
      title="Mark this setup ready?"
      confirm-label="Mark ready"
      field-label="Technician notes (optional)"
      :max="1000"
      :no-field="true"
      :meeting="asking.ticket.booking.meeting_title"
      :reference="asking.ticket.booking.reference_code"
      :day="formatDay(asking.ticket.booking.first_session.date)"
      :times="askTimes"
      effect="The room is ready for the meeting. The booking is already confirmed."
      :busy="busy"
      :allowed="true"
      :error="askError"
      @back="asking = null"
      @confirm="save"
    />
  </div>
</template>

<style scoped>
.queue {
  flex: 1;
  min-height: 0;
  overflow-y: auto;
  border-top: 1px solid var(--color-rule-strong);
}
.group-head {
  position: sticky;
  top: 0;
  z-index: 2;
  display: flex;
  align-items: baseline;
  gap: 10px;
  padding: 14px 12px 8px;
  border-bottom: 1px solid var(--color-rule-strong);
  background: var(--color-paper);
}
.group-head h2 {
  margin: 0;
  font-size: 11px;
  font-weight: 600;
  letter-spacing: 0.08em;
  text-transform: uppercase;
  color: var(--color-intaglio);
}
.group-head .n {
  font-size: 11px;
  color: var(--color-intaglio);
}
.group-head.today {
  border-bottom-color: transparent;
  box-shadow: inset 0 -2px 0 var(--color-crimson);
}
.group-head.today h2,
.group-head.today .n {
  color: var(--color-crimson);
}
.timeline {
  margin: 0;
  padding: 10px 0 16px;
  list-style: none;
}
.mono {
  font-family: var(--font-mono);
  font-variant-numeric: tabular-nums;
}
/* A phone (owner pick, 7 Dec 2026): look B's day head ("Today · 1", no capitals, no line) and
   look B's timeline cards, one per setup (ITRow). */
.queue.phone {
  border-top: 0;
  /* The end of the list does not pull the page behind it. */
  overscroll-behavior: contain;
}
.phone .group-head {
  gap: 4px;
  padding: 20px 4px 10px;
  border-bottom: 0;
  box-shadow: none;
}
.phone .group-head h2 {
  font-size: 13px;
  letter-spacing: 0;
  text-transform: none;
  color: var(--color-ink);
}
.phone .group-head .dot,
.phone .group-head .n {
  font-family: var(--font-sans);
  font-size: 13px;
  font-weight: 400;
  color: var(--color-ink-off);
}
.phone .group-head.today h2 {
  color: var(--color-crimson);
}
/* How soon the next setup today starts, on the right of Today (owner pick B1, 7 Dec 2026). */
.next-up {
  display: flex;
  align-self: center;
  align-items: center;
  gap: 5px;
  margin-left: auto;
  font-size: 12px;
  font-weight: 600;
  color: var(--color-crimson);
  white-space: nowrap;
}
.next-up svg {
  flex: none;
  width: 14px;
  height: 14px;
}
.phone .timeline {
  display: grid;
  gap: 8px;
  min-width: 0;
  padding: 0;
}
/* A day: the date on the left (as My bookings; today in a crimson circle), its cards on the right. */
.it-day {
  display: grid;
  grid-template-columns: 44px minmax(0, 1fr);
  gap: 10px;
}
.it-day + .it-day {
  margin-top: 14px;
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
@media (max-width: 359px) {
  .it-day {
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
}
.load-error {
  display: flex;
  gap: 10px;
  margin-top: 16px;
  color: var(--color-crimson);
}
.load-error :deep(svg.lucide) {
  flex: none;
  width: 18px;
  height: 18px;
}
</style>
