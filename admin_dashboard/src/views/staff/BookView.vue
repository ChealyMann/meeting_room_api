<script setup lang="ts">
// Book a room (Staff): four steps on the left, the side card on the right, no page scroll on a
// computer. Step 1 is the week table; the time picked on the room page arrives in the query.
import { ChevronLeft, ChevronRight } from 'lucide-vue-next'
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'

import { api } from '../../api'
import { getRoomSchedule } from '../../api/bookings'
import { uploadAttachment } from '../../api/attachments'
import { getRoom } from '../../api/rooms'
import type { ServiceOut } from '../../api/services'
import { ApiError } from '../../api/errors'
import { checkBooking, listActiveServices, listHolidays, sendBooking } from '../../api/staff'
import type { BookingCheckResult, BookingStep, PublicHolidayOut, RoomDetail, ScheduleItem } from '../../api/types'
import { useLiveRefresh } from '../../composables/useLiveRefresh'
import { usePhone } from '../../composables/usePhone'
import { usePhnomPenhToday } from '../../composables/usePhnomPenhToday'
import { useToast } from '../../composables/useToast'
import { addDays, phnomPenhClock } from '../../utils/time'
import { isTouchDevice } from '../../utils/touch'
import MeetingStep from './book/MeetingStep.vue'
import { meetingErrors, type MeetingErrors } from './book/meetingErrors'
import ReviewStep from './book/ReviewStep.vue'
import ServicesStep from './book/ServicesStep.vue'
import SideCard from './book/SideCard.vue'
import StepBar from './book/StepBar.vue'
import { useBookingDraft } from './book/useBookingDraft'
import WeekTable from './book/WeekTable.vue'
import TimePick from './TimePick.vue'
import { dayLabel, roomHours, toMin, toTime, daysFrom, type PickedSession } from './rules'
import './staff.css'

const STEPS = ['Schedule', 'Meeting details', 'Food & IT', 'Review']
const WEEK = 7

const route = useRoute()
const router = useRouter()
const today = usePhnomPenhToday()
const tomorrow = computed(() => addDays(today.value, 1))
const roomId = Number(route.params.roomId)

/**
 * The time picked before (the room page, or Find a room), when the query holds a whole one:
 * `date` for one day, or `dates` (a comma list, Find a room's "day to day") for several, with
 * `start` and `end` the same every day.
 */
function fromQuery(): PickedSession[] {
  const { date, dates, start, end } = route.query
  const list = typeof dates === 'string' ? dates.split(',') : typeof date === 'string' ? [date] : []
  if (typeof start !== 'string' || typeof end !== 'string') return []
  if (!/^\d{2}:\d{2}$/.test(start) || !/^\d{2}:\d{2}$/.test(end)) return []
  const a = toMin(start)
  const b = toMin(end)
  if (b <= a || !list.length || !list.every((d) => /^\d{4}-\d{2}-\d{2}$/.test(d))) return []
  return list.map((d) => ({ date: d, a, b }))
}
const picked = fromQuery()
const first = picked[0] ?? null
const { draft, addSession, removeSession, toCheckBody, toCreateBody } = useBookingDraft(roomId, picked)
const toast = useToast()

const room = ref<RoomDetail | null>(null)
const busy = ref<ScheduleItem[]>([])
const holidays = ref<PublicHolidayOut[]>([])
const foods = ref<ServiceOut[]>([])
const its = ref<ServiceOut[]>([])
const failed = ref(false)
const message = ref('')
const reached = ref(1)

const now = () => toMin(phnomPenhClock(new Date()))
const hours = computed(() => (room.value ? roomHours(room.value) : { open: 480, close: 1080 }))

// The week window: page 0 starts today (weekends too); the arrows move one window. A window is 7
// days, or fewer when the table is narrow (iPad, owner 20 Nov 2026: "fewer days"), so every day
// column keeps a picked pill's "07:00–08:00" on one line. On a touch screen (an iPad, even with a
// trackpad) the pill's × always shows (104px a column); with only a mouse it shows on hover (84px),
// so a laptop keeps 7 days.
const MIN_COLUMN = isTouchDevice() ? 104 : 84
const perView = ref(WEEK)
const firstPage = () => {
  if (!first) return 0
  const index = daysFrom(today.value, WEEK * 12).indexOf(first.date)
  return index < 0 ? 0 : Math.floor(index / perView.value)
}
const page = ref(firstPage())

// A phone (owner pick B, 9 Dec 2026; DESIGN.md "Phone"): step 1 is the room page's picker (a day,
// how long, a free start time) for one time; "Several days?" opens the week table. The picker
// looks two weeks ahead.
const phone = usePhone()
const PHONE_DAYS = 14
const phonePick = ref(picked.length <= 1)
const picker = ref<InstanceType<typeof TimePick> | null>(null)
const pickerDays = computed(() => daysFrom(today.value, PHONE_DAYS))
const usePicker = computed(() => phone.value && phonePick.value)
const days = computed(() =>
  usePicker.value ? pickerDays.value : daysFrom(today.value, perView.value * (page.value + 1)).slice(perView.value * page.value),
)
// The picker's choice is the booking's one time; un-picking leaves none.
watch(
  () => picker.value?.picked ?? null,
  (choice, before) => {
    // Only while the picker is on screen: leaving step 1 removes it, which is no un-picking.
    if (!usePicker.value || !picker.value || draft.step !== 1 || (!choice && !before)) return
    draft.sessions.splice(0, draft.sessions.length, ...(choice ? [choice] : []))
    if (choice) message.value = ''
  },
)
const lengthText = (m: number) => (m < 60 ? `${m} min` : m % 60 ? `${Math.floor(m / 60)} h ${m % 60}` : `${m / 60} h`)
/** The bottom bar's two lines: what is picked so far (or what comes next), on every step. */
const barText = computed(() => {
  const list = draft.sessions
  const when =
    list.length === 0
      ? null
      : list.length === 1
        ? { top: dayLabel(list[0]!.date), sum: `${toTime(list[0]!.a)}–${toTime(list[0]!.b)} · ${lengthText(list[0]!.b - list[0]!.a)}` }
        : { top: `${list.length} times`, sum: `${dayLabel(list[0]!.date)} – ${dayLabel(list[list.length - 1]!.date)}` }
  if (draft.step === 1) return when ?? { top: 'No time yet', sum: 'Pick a start time' }
  if (draft.step === 4) return { top: 'Ready to send', sum: draft.title.trim() || room.value?.name_en || '' }
  return { top: when ? `${when.top} · ${when.sum.split(' · ')[0]}` : '', sum: room.value?.name_en ?? '' }
})
const tableBox = ref<HTMLElement | null>(null)
let sizer: ResizeObserver | null = null
function fitDays(width: number) {
  if (!width) return
  // 52px of hour labels, then columns 6px apart. A phone shows two days at a time (owner, 9 Dec
  // 2026), so each day's column is wide enough to read and to tap.
  const fit = phone.value ? 2 : Math.max(3, Math.min(WEEK, Math.floor((width - 52 + 6) / (MIN_COLUMN + 6))))
  if (fit === perView.value) return
  const firstShown = perView.value * page.value
  perView.value = fit
  page.value = Math.floor(firstShown / fit) // keep the first day in view
}
watch(tableBox, (el) => {
  sizer?.disconnect()
  if (!el || typeof ResizeObserver === 'undefined') return
  sizer = new ResizeObserver(([entry]) => fitDays(entry?.contentRect.width ?? 0))
  sizer.observe(el)
})
onBeforeUnmount(() => sizer?.disconnect())
const range = computed(() => `${dayLabel(days.value[0]!)} – ${dayLabel(days.value[days.value.length - 1]!)}`)

async function loadWeek() {
  const from = days.value[0]!
  const to = days.value[days.value.length - 1]!
  const [schedule, offDays] = await Promise.all([getRoomSchedule(api, roomId, from, to), listHolidays(api, from, to)])
  busy.value = schedule.items
  holidays.value = offDays
}
/**
 * Food and IT lists. They are not needed for step 1: a list that fails keeps what it had (empty
 * at first), and the booking goes on. A picked item that an Admin turned off meanwhile is taken
 * off the booking with a toast, so Send does not fail on it at the end.
 */
async function loadServices() {
  const [f, i] = await Promise.all([
    listActiveServices(api, 'catering').catch(() => null),
    listActiveServices(api, 'it').catch(() => null),
  ])
  const gone = [...dropTurnedOff('foods', foods.value, f), ...dropTurnedOff('its', its.value, i)]
  if (f) foods.value = f
  if (i) its.value = i
  if (gone.length === 1) toast.show(`${gone[0]} is no longer offered and was taken off your booking.`)
  else if (gone.length) toast.show(`${joinNames(gone)} are no longer offered and were taken off your booking.`)
  if (gone.length && draft.step === 4) void runCheck() // "After you send" may change (no IT, no IT setup)
}
/** Takes picks missing from `fresh` off the draft; returns their names. Nothing when `fresh` failed. */
function dropTurnedOff(list: 'foods' | 'its', old: ServiceOut[], fresh: ServiceOut[] | null): string[] {
  if (!fresh) return []
  const gone = draft[list].filter((id) => !fresh.some((s) => s.id === id))
  if (!gone.length) return []
  draft[list] = draft[list].filter((id) => !gone.includes(id))
  return gone.map((id) => old.find((s) => s.id === id)?.name ?? 'An item')
}
const joinNames = (n: string[]) => (n.length > 1 ? `${n.slice(0, -1).join(', ')} and ${n[n.length - 1]}` : n[0]!)

onMounted(async () => {
  try {
    room.value = await getRoom(api, roomId)
    await loadWeek()
    await loadServices()
  } catch {
    failed.value = true
  }
})
watch(
  () => days.value.join(),
  () => loadWeek().catch(() => (failed.value = true)),
)
// Quiet refresh: a time someone else just booked turns busy here, and food or IT an Admin turned
// off or on leaves or joins the lists, with no click.
useLiveRefresh(() => (room.value ? Promise.all([loadWeek(), loadServices()]) : undefined))

function add(s: PickedSession) {
  addSession(s)
  message.value = ''
}

// Step 2 shows its errors once someone tried to leave it; they then follow the typing.
const tried = ref(false)
/** Messages the API gave for step 2 fields on send; they go once that step is left again. */
const serverErrors = ref<MeetingErrors>({})
const errors = computed<MeetingErrors>(() => ({
  ...(tried.value && room.value ? meetingErrors(draft, room.value) : {}),
  ...serverErrors.value,
}))

/** The step that owns an API field name, or null when no step does. */
function stepOfField(field: string): number | null {
  if (field.startsWith('sessions') || field === 'room_id') return 1
  if (/^(meeting_|attendees|participant_emails|private_justification)/.test(field)) return 2
  if (/^(catering|it)\b/.test(field)) return 3
  return null
}
const STEP_FIELDS: Record<string, keyof MeetingErrors> = {
  meeting_title: 'title',
  attendees: 'people',
  private_justification: 'justification',
}

function go(step: number) {
  if (step > 1 && draft.sessions.length === 0) {
    draft.step = 1
    message.value = usePicker.value ? 'Pick a start time first.' : 'Pick at least one time in the table.'
    return
  }
  if (step > 2 && room.value && Object.keys(meetingErrors(draft, room.value)).length) {
    tried.value = true
    draft.step = 2
    reached.value = Math.max(reached.value, 2)
    return
  }
  message.value = ''
  if (draft.step === 2) serverErrors.value = {}
  draft.step = step as 1 | 2 | 3 | 4
  reached.value = Math.max(reached.value, step)
}

// Step 4 asks the API first: its steps feed "After you send"; a problem keeps Send off.
const check = ref<BookingCheckResult | null>(null)
const checking = ref(false)
const sending = ref(false)
const problemStep = computed(() => {
  const fields = Object.keys(check.value?.problem?.fields ?? {})
  return fields.map(stepOfField).find((n) => n !== null) ?? null
})
async function runCheck() {
  check.value = null
  checking.value = true
  try {
    check.value = await checkBooking(api, toCheckBody())
  } catch (error) {
    message.value = error instanceof ApiError ? error.message : 'The booking could not be checked.'
  } finally {
    checking.value = false
  }
}
watch(
  () => draft.step,
  (step) => {
    if (step === 4) void runCheck()
  },
)
const PATH: Record<BookingStep, string> = {
  PROTOCOL: 'Protocol checks it',
  OWNER: 'The room owner checks it',
  IT_SETUP: 'IT gets the room ready',
  CONFIRMED: 'Confirmed',
}

/** The booking is sent; now its files, one by one. A file that fails never undoes the booking:
 *  the booker adds it again from My bookings. Returns how many failed. */
async function uploadFiles(bookingId: number): Promise<number> {
  let failed = 0
  for (const file of draft.files) {
    try {
      await uploadAttachment(api, bookingId, file)
    } catch {
      failed += 1
    }
  }
  return failed
}

async function send() {
  if (!room.value || sending.value) return
  sending.value = true
  message.value = ''
  try {
    const saved = await sendBooking(api, toCreateBody())
    // Confirmed when sent (an owner's own room, R3): files are locked already, so none are tried.
    const failed = saved.status === 'CONFIRMED' ? 0 : await uploadFiles(saved.id)
    if (failed) toast.show(`Request sent. ${failed} file${failed === 1 ? '' : 's'} could not be added — add ${failed === 1 ? 'it' : 'them'} from My bookings.`)
    else toast.show(room.value.is_private ? 'Request sent. Protocol and the room owner check it next.' : 'Request sent. Protocol checks it next.')
    await router.push({ name: 'my-bookings' })
  } catch (error) {
    if (!(error instanceof ApiError)) {
      message.value = 'The request could not be sent. Try again.'
      return
    }
    // Back to the step that owns the field, with everything typed kept.
    const owned = Object.keys(error.fields)
      .map((field) => ({ field, step: stepOfField(field) }))
      .filter((x): x is { field: string; step: number } => x.step !== null)
    const target = owned.length ? Math.min(...owned.map((x) => x.step)) : null
    if (target === 2) {
      serverErrors.value = Object.fromEntries(
        owned.filter((x) => STEP_FIELDS[x.field]).map((x) => [STEP_FIELDS[x.field], error.fields[x.field]]),
      )
    }
    if (target) draft.step = target as 1 | 2 | 3
    message.value = target === 2 && Object.keys(serverErrors.value).length ? '' : error.message
    if (target === 1) loadWeek().catch(() => undefined)
  } finally {
    sending.value = false
  }
}
const sendOff = computed(() => draft.step === 4 && (checking.value || sending.value || !!check.value?.problem))
function next() {
  if (draft.step === 4) send()
  else go(draft.step + 1)
}
const nextLabel = computed(() => (draft.step < STEPS.length ? `Next: ${STEPS[draft.step]}` : 'Send request'))
function back() {
  if (draft.step > 1) go(draft.step - 1)
  else router.push({ name: 'staff-room', params: { roomId } })
}
</script>

<template>
  <section class="st-page book-page">
    <p v-if="failed" class="st-empty" role="alert"><b>This room could not load</b></p>
    <template v-else-if="room">
      <header class="bf-head">
        <h1 :class="{ 'sr-only': phone }">Book {{ room.name_en }}</h1>
        <StepBar v-if="!phone" :steps="STEPS" :current="draft.step" :reachable="(n) => n <= reached" @jump="go" />
        <!-- A phone: the step's name, "Step 2 of 4", and four thin bars (done green, now crimson). -->
        <div v-else class="ph-steps">
          <p class="ph-step-line">
            <b>{{ STEPS[draft.step - 1] }}</b><span>Step {{ draft.step }} of {{ STEPS.length }}</span>
          </p>
          <span class="ph-segs" aria-hidden="true">
            <i v-for="n in STEPS.length" :key="n" :class="{ done: n < draft.step, now: n === draft.step }" />
          </span>
        </div>
      </header>
      <div class="bf">
        <main class="bf-main">
          <!-- A phone: one day or several, a switch like Internal / External, never a line of text
               with a link (owner, 9 Dec 2026). -->
          <div v-if="draft.step === 1 && phone" class="st-seg ph-days" role="radiogroup" aria-label="How many days">
            <button type="button" role="radio" :aria-checked="phonePick" :class="{ on: phonePick }" @click="phonePick = true">One day</button>
            <button type="button" role="radio" :aria-checked="!phonePick" :class="{ on: !phonePick }" @click="phonePick = false">Several days</button>
          </div>
          <template v-if="draft.step === 1 && usePicker">
            <TimePick
              ref="picker"
              bare
              :days="pickerDays"
              :today="today"
              :now="now()"
              :hours="hours"
              :busy="busy"
              :holidays="holidays"
              :initial="draft.sessions[0] ?? null"
              cta="Next"
            />
          </template>
          <template v-else-if="draft.step === 1">
            <div class="week-nav">
              <button type="button" class="arrow" aria-label="Earlier days" :disabled="page === 0" @click="page--">
                <ChevronLeft :size="16" aria-hidden="true" />
              </button>
              <span class="range">{{ range }}</span>
              <button type="button" class="arrow" aria-label="Later days" @click="page++">
                <ChevronRight :size="16" aria-hidden="true" />
              </button>
            </div>
            <div ref="tableBox" class="table-box" />
            <WeekTable
              :days="days"
              :hours="hours"
              :busy="busy"
              :holidays="holidays"
              :sessions="draft.sessions"
              :today="today"
              :now="now()"
              @add="add"
              @remove="removeSession"
            />
            <p v-if="phone" class="ph-hint">Tap an hour to pick it. Tap a picked time to take it off.</p>
          </template>
          <MeetingStep v-else-if="draft.step === 2" :draft="draft" :room="room" :errors="errors" />
          <ServicesStep v-else-if="draft.step === 3" :draft="draft" :foods="foods" :its="its" />
          <ReviewStep
            v-else
            :draft="draft"
            :room="room"
            :foods="foods"
            :its="its"
            :check="check"
            :problem-step="problemStep"
            @jump="go"
          />
        </main>
        <!-- A phone: no side card. Its message shows here, "After you send" on step 4, and the
             summary with Back and Next in the bar at the bottom. -->
        <template v-if="phone">
          <p v-if="message" class="ph-msg" role="alert">{{ message }}</p>
          <div v-if="draft.step === 4" class="after ph-card">
            <h3>After you send</h3>
            <ol class="bf-path">
              <li class="on"><i />You send it<small>Now</small></li>
              <li v-for="s in check?.steps ?? []" :key="s"><i />{{ PATH[s] }}</li>
              <li class="end"><i />You can cancel any time before it starts</li>
            </ol>
            <p v-if="checking" class="checking">Checking…</p>
          </div>
          <div class="ph-bar">
            <button type="button" class="ph-back" :aria-label="draft.step === 1 ? 'Back to the room' : 'Back'" @click="back">
              <ChevronLeft :size="20" aria-hidden="true" />
            </button>
            <p class="ph-sum">
              <span>{{ barText.top }}</span><b>{{ barText.sum }}</b>
            </p>
            <button type="button" class="ph-next" :disabled="sendOff" @click="next">{{ draft.step === 4 ? 'Send request' : 'Next' }}</button>
          </div>
        </template>
        <SideCard
          v-else
          :room="room"
          :sessions="draft.sessions"
          :holidays="holidays"
          :today="today"
          :tomorrow="tomorrow"
          :message="message"
          @remove="removeSession"
        >
          <div v-if="draft.step === 4" class="after">
            <h3>After you send</h3>
            <ol class="bf-path">
              <li class="on"><i />You send it<small>Now</small></li>
              <li v-for="s in check?.steps ?? []" :key="s"><i />{{ PATH[s] }}</li>
              <li class="end"><i />You can cancel any time before it starts</li>
            </ol>
            <p v-if="checking" class="checking">Checking…</p>
          </div>
          <template #actions>
            <button type="button" class="bf-btn quiet" @click="back">{{ draft.step === 1 ? 'Cancel' : 'Back' }}</button>
            <button type="button" class="bf-btn next" :disabled="sendOff" @click="next">{{ nextLabel }}</button>
          </template>
        </SideCard>
      </div>
    </template>
  </section>
</template>

<style scoped>
.book-page {
  padding: 22px 28px 24px;
  overflow: hidden;
}
.bf-head {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 12px 24px;
  margin-bottom: 18px;
}
.bf-head h1 {
  margin: 0;
  font-size: 26px;
  font-weight: 600;
  letter-spacing: -0.025em;
}
.bf {
  display: grid;
  flex: 1;
  grid-template-columns: minmax(0, 1fr) 340px;
  gap: 20px;
  min-height: 0;
}
.bf-main {
  display: flex;
  flex-direction: column;
  min-height: 0;
  padding: 16px 18px 18px;
  border-radius: 20px;
  background: var(--color-sheet);
  box-shadow: 0 10px 36px rgba(30, 22, 17, 0.06), 0 1px 4px rgba(30, 22, 17, 0.04);
}
.week-nav {
  display: flex;
  align-items: center;
  gap: 10px;
  margin-bottom: 12px;
}
.range {
  font-size: 14px;
  font-weight: 500;
}
.arrow {
  display: grid;
  place-items: center;
  width: 32px;
  height: 32px;
  border: 0;
  border-radius: 10px;
  background: var(--color-field-disabled);
  color: var(--color-ink);
  cursor: pointer;
  transition: background-color 160ms ease, transform 160ms var(--ease-out-quint);
}
.arrow:disabled {
  color: var(--color-ink-off);
  cursor: default;
}
.arrow:active:not(:disabled),
.bf-btn:active {
  transform: scale(0.97);
}
.bf-btn {
  flex: 1;
  height: 42px;
  padding: 0 16px;
  border: 0;
  border-radius: 12px;
  font: inherit;
  font-size: 14px;
  font-weight: 500;
  white-space: nowrap;
  cursor: pointer;
  transition: background-color 160ms ease, transform 160ms var(--ease-out-quint);
}
.bf-btn.quiet {
  flex: none;
  background: var(--color-field-disabled);
  color: var(--color-ink);
}
.bf-btn.next {
  background: var(--color-crimson-fill);
  color: #fff;
}
.bf-btn.next:disabled {
  background: var(--color-rule-strong);
  cursor: not-allowed;
  transform: none;
}
.after {
  margin-top: 18px;
}
.after h3 {
  margin: 0 0 10px;
  font-size: 14px;
  font-weight: 600;
}
.bf-path {
  margin: 0;
  padding: 0;
  list-style: none;
}
.bf-path li {
  position: relative;
  display: flex;
  align-items: baseline;
  gap: 8px;
  padding: 0 0 14px 22px;
  font-size: 13.5px;
}
.bf-path li::before {
  content: '';
  position: absolute;
  top: 10px;
  bottom: -2px;
  left: 5px;
  width: 1.5px;
  background: var(--color-rule);
}
.bf-path li:last-child::before {
  display: none;
}
.bf-path i {
  position: absolute;
  top: 5px;
  left: 1px;
  width: 10px;
  height: 10px;
  border-radius: 50%;
  background: var(--color-sheet);
  box-shadow: inset 0 0 0 1.5px var(--color-rule-strong);
}
.bf-path li.on i {
  background: var(--color-crimson-fill);
  box-shadow: none;
}
.bf-path li.end {
  color: var(--color-intaglio);
}
.bf-path small {
  margin-left: auto;
  color: var(--color-ink-off);
  font-size: 12px;
}
.checking {
  margin: 0;
  color: var(--color-ink-off);
  font-size: 13px;
}
@media (hover: hover) and (pointer: fine) {
  .bf-btn.next:not(:disabled):hover {
    background: var(--color-crimson-deep);
  }
  .arrow:not(:disabled):hover,
  .bf-btn.quiet:hover {
    background: var(--color-rule);
  }
}
@media (max-width: 1000px) {
  .book-page {
    overflow: auto;
  }
  .bf {
    grid-template-columns: 1fr;
  }
  .bf-main {
    min-height: 520px;
  }
}
/* --- A phone (owner pick B, 9 Dec 2026; DESIGN.md "Phone") --------------------------------
   No title, the step line, one white card per step with the thin 12px sides, and a white bar
   always at the bottom (Back, what is picked, Next), above the home bar; the page keeps room for
   it, so nothing ends under it. */
.ph-steps {
  flex-basis: 100%;
}
.ph-step-line {
  display: flex;
  align-items: baseline;
  gap: 8px;
  margin: 0;
}
.ph-step-line b {
  font-size: 17px;
  font-weight: 600;
}
.ph-step-line span {
  margin-left: auto;
  color: var(--color-ink-off);
  font-size: 12.5px;
  font-variant-numeric: tabular-nums;
}
.ph-segs {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 4px;
  margin-top: 8px;
}
.ph-segs i {
  height: 4px;
  border-radius: 2px;
  background: var(--color-rule);
  transition: background-color 200ms ease;
}
.ph-segs i.done {
  background: var(--color-ok);
}
.ph-segs i.now {
  background: var(--color-crimson-fill);
}
.ph-days {
  display: grid;
  grid-template-columns: 1fr 1fr;
  margin-bottom: 16px;
}
.ph-days button {
  height: 40px;
  font-size: 14px;
}
.ph-msg {
  margin: 0;
  padding: 10px 14px;
  border-radius: 12px;
  background: var(--color-crimson-wash);
  color: var(--color-crimson);
  font-size: 13.5px;
}
.ph-card {
  margin: 0;
  padding: 14px 16px;
  border: 1px solid var(--color-rule);
  border-radius: 16px;
  background: var(--color-sheet);
}
.ph-bar {
  position: fixed;
  right: 0;
  bottom: 0;
  left: 0;
  z-index: 20;
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 12px max(12px, env(safe-area-inset-right)) calc(12px + env(safe-area-inset-bottom)) max(12px, env(safe-area-inset-left));
  border-top: 1px solid var(--color-rule);
  background: var(--color-sheet);
  box-shadow: 0 -6px 20px rgba(23, 4, 4, 0.06);
}
.ph-back {
  display: grid;
  flex: none;
  width: 48px;
  height: 48px;
  place-items: center;
  border: 0;
  border-radius: 24px;
  background: var(--color-field-disabled);
  color: var(--color-ink);
  cursor: pointer;
  -webkit-tap-highlight-color: transparent;
  transition: transform 160ms var(--ease-out-quint);
}
.ph-sum {
  display: grid;
  flex: 1;
  min-width: 0;
  margin: 0;
}
.ph-sum span {
  overflow: hidden;
  color: var(--color-ink-off);
  font-size: 12px;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.ph-sum b {
  overflow: hidden;
  font-size: 14px;
  font-weight: 600;
  font-variant-numeric: tabular-nums;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.ph-next {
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
  transition: transform 160ms var(--ease-out-quint);
}
.ph-next:disabled {
  background: var(--color-rule-strong);
  cursor: not-allowed;
}
.ph-back:active,
.ph-next:active:not(:disabled) {
  transform: scale(0.97);
}
@media (max-width: 760px) {
  .book-page {
    padding: 14px 0 calc(96px + env(safe-area-inset-bottom));
    overflow: auto;
    /* A pull at the top never reloads the page (the browser's pull-to-refresh lost the booking). */
    overscroll-behavior: contain;
    /* A field the keyboard opens for scrolls into view above the bottom bar, not under it. */
    scroll-padding-bottom: calc(96px + env(safe-area-inset-bottom));
  }
  .bf-head {
    margin-bottom: 12px;
  }
  /* Each part as tall as it needs, from the top: no stretching to fill the screen. */
  .bf {
    display: grid;
    flex: none;
    grid-template-columns: minmax(0, 1fr);
    align-content: start;
    gap: 12px;
  }
  .bf-main {
    min-height: 0;
    overflow: hidden;
    padding: 16px;
    border: 1px solid var(--color-rule);
    border-radius: 16px;
    box-shadow: none;
  }
  .arrow {
    width: var(--size-touch);
    height: var(--size-touch);
    border-radius: 22px;
  }
  /* The arrows at the ends, the days in the middle (the demo's week table). */
  .week-nav .range {
    flex: 1;
    text-align: center;
  }
  .ph-hint {
    margin: 12px 0 0;
    color: var(--color-intaglio);
    font-size: 12.5px;
  }
  /* The day chips scroll to the card's edges (16px inside here, 20px in the room's sheet). */
  .bf-main :deep(.tp-days) {
    margin: 0 -16px;
    padding: 2px 16px;
    scroll-padding-inline: 16px;
  }
}
@media (prefers-reduced-motion: reduce) {
  .arrow,
  .bf-btn,
  .ph-back,
  .ph-next,
  .ph-segs i {
    transition: none;
  }
}
</style>
