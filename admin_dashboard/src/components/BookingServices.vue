<script setup lang="ts">
// Food & IT (owner pick, 21 Dec 2026, look A "Order slip"; it replaces the two cards of 16 Nov):
// each one is a small printed order, like the ticket on top of the panel. The items, each with a
// mark at the end of a dotted line (a green check when it is OK, a dashed clock while it waits, an
// empty ring before it starts, a dash once the booking stopped); a torn line; the stub with when
// and who; then the notes as short "Name: text" lines. No food numbers anywhere (owner, 17 Nov).
// Food is checked by Protocol when they approve; IT moves from received to the room being ready.
// The same slips in My bookings, To review (Protocol and the room owner), IT setup and Bookings.
// IT is an add-on since 19 Nov 2026 (owner pick F): the setup goes on after the booking is
// confirmed, and a setup not ready when the meeting started says "Not marked ready" in crimson.
import { Check, Clock, Minus, X } from 'lucide-vue-next'
import { computed } from 'vue'

import type { BookingDetail } from '../api/types'
import { IT_WORDS, itState } from '../utils/itProgress'
import { formatDay, formatPhnomPenh } from '../utils/time'

const props = withDefaults(
  defineProps<{
    /** With `status` and `first_session` (a full booking) the slip can tell a missed setup. */
    booking: Pick<BookingDetail, 'display_status' | 'sessions' | 'catering' | 'it'> &
      Partial<Pick<BookingDetail, 'status' | 'first_session' | 'session_count'>>
    /** Who looks: the booker reads "You", everyone else "Booker". */
    viewer: 'booker' | 'staff'
    /** False while the food is not known yet (IT's panel before the booking loads). */
    food?: boolean
    /** IT help on top (the IT setup panel, owner pick 16 Nov 2026); food first everywhere else. */
    itFirst?: boolean
    /** The slip the reader checks stands out: food for Protocol, IT for IT. */
    lead?: 'food' | 'it' | null
  }>(),
  { food: true, itFirst: false, lead: null },
)
/** The slips in the order they show (and are read). */
const order = computed(() => {
  const kinds: Array<'food' | 'it'> = props.itFirst ? ['it', 'food'] : ['food', 'it']
  return kinds.filter((k) => k === 'it' || props.food)
})

const OPEN = ['PENDING_PROTOCOL', 'PENDING_OWNER', 'SETUP_IN_PROGRESS', 'CONFIRMED']
const open = computed(() => OPEN.includes(props.booking.display_status))
const stopped = computed(() => ['CANCELLED', 'REJECTED'].includes(props.booking.display_status))
const stopWord = computed(() => (props.booking.display_status === 'REJECTED' ? 'Not approved' : 'Cancelled'))
const who = computed(() => (props.viewer === 'booker' ? 'You' : 'Booker'))
// A list row's booking may carry only the count, not every session.
const sessionCount = computed(() => Math.max(props.booking.session_count ?? 0, props.booking.sessions?.length ?? 0))
const hhmm = (time: string) => time.slice(0, 5)
/** "Thu 24 Dec" (the year is on the ticket). */
const shortDay = (date: string) => formatDay(date).slice(0, -5)
/** "09:55" of "9 Dec 2026, 09:55". */
const clockOf = (iso: string) => formatPhnomPenh(iso).split(', ')[1] ?? ''

type Tone = 'ok' | 'wait' | 'stop' | 'off'
type Mark = 'ok' | 'wait' | 'todo' | 'stop' | 'off'
type Pill = { text: string; tone: Tone }
const MARK_ICON = { ok: Check, wait: Clock, stop: X, off: Minus, todo: null } as const

const foodPill = computed<Pill | null>(() => {
  const c = props.booking.catering
  if (!c) return null
  if (stopped.value) return { text: stopWord.value, tone: 'off' }
  if (c.decided_at) return { text: 'Approved', tone: 'ok' }
  return open.value ? { text: 'Waiting', tone: 'wait' } : null
})
const foodMark = computed<Mark>(() => {
  const t = foodPill.value?.tone
  return t === 'ok' ? 'ok' : t === 'wait' ? 'wait' : t === 'off' ? 'off' : 'todo'
})
const itPill = computed<Pill | null>(() => {
  const it = props.booking.it
  if (!it) return null
  if (it.status === 'READY') return { text: 'Room ready', tone: 'ok' }
  if (stopped.value) return { text: stopWord.value, tone: 'off' }
  if (!open.value) return null
  const b = props.booking
  if (b.status && b.first_session && itState({ status: b.status, first_session: b.first_session, it }, new Date()) === 'missed') {
    return { text: IT_WORDS.missed, tone: 'stop' }
  }
  if (it.status === 'ASSIGNED') return { text: 'Setting up', tone: 'wait' }
  return { text: it.forwarded_at ? 'Sent to IT' : 'Waiting', tone: 'wait' }
})
const itMark = computed<Mark>(() => {
  const it = props.booking.it
  const t = itPill.value?.tone
  if (t === 'ok' || t === 'stop' || t === 'off') return t
  return it?.status === 'ASSIGNED' ? 'wait' : 'todo'
})

/** The food stub: when to bring it, and who checked it. */
const foodStub = computed(() => {
  const c = props.booking.catering
  if (!c) return []
  const bring = sessionCount.value > 1 ? `Every session (${sessionCount.value} times)` : `${hhmm(c.delivery_time)} · ${shortDay(c.delivery_date)}`
  const checked = c.decided_by?.name_en ?? (stopped.value ? 'None' : 'Not yet')
  return [
    { label: 'Bring it at', value: bring, quiet: false },
    { label: 'Checked by', value: checked, quiet: !c.decided_by },
  ]
})
/** The IT stub: ready before the meeting (or when it was ready), and who sets it up. */
const itStub = computed(() => {
  const it = props.booking.it
  if (!it) return []
  const start = props.booking.first_session?.start_time ?? props.booking.sessions[0]?.start_time
  const ready = it.ready_at ? { label: 'Ready at', value: clockOf(it.ready_at) } : { label: 'Ready before', value: start ? hhmm(start) : '—' }
  const staff = it.staff.map((s) => s.name_en).join(', ')
  return [
    { ...ready, quiet: false },
    { label: 'IT staff', value: staff || (stopped.value ? 'None' : 'Not yet'), quiet: !staff },
  ]
})
const foodNotes = computed(() => {
  const c = props.booking.catering
  if (!c) return []
  return [
    c.remarks ? { who: who.value, text: c.remarks } : null,
    c.approver_notes ? { who: c.decided_by?.name_en ?? 'Protocol', text: c.approver_notes } : null,
  ].filter((n): n is { who: string; text: string } => !!n)
})
const itNotes = computed(() => {
  const it = props.booking.it
  if (!it) return []
  return [
    it.special_requirements ? { who: who.value, text: it.special_requirements } : null,
    it.technician_notes ? { who: it.ready_by?.name_en ?? it.staff[0]?.name_en ?? 'IT', text: it.technician_notes } : null,
  ].filter((n): n is { who: string; text: string } => !!n)
})
const names = (list: Array<Record<string, unknown>>) => list.map((x) => ({ id: String(x.id), name: String(x.name) }))
</script>

<template>
  <div class="svc">
    <template v-for="kind in order" :key="kind">
      <template v-if="kind === 'food'">
        <article v-if="booking.catering" class="slip" :class="{ lead: lead === 'food' }" data-kind="food">
          <header>
            <h3>Food &amp; drinks</h3>
            <span v-if="foodPill" class="pill" :class="foodPill.tone">{{ foodPill.text }}</span>
          </header>
          <ul class="items">
            <li v-for="p in names(booking.catering.packages)" :key="p.id">
              <span>{{ p.name }}</span><i aria-hidden="true" />
              <span class="mk" :class="foodMark" aria-hidden="true"><component :is="MARK_ICON[foodMark]" v-if="MARK_ICON[foodMark]" /></span>
            </li>
          </ul>
          <div class="perf" aria-hidden="true" />
          <dl class="stub">
            <div v-for="r in foodStub" :key="r.label"><dt>{{ r.label }}</dt><dd :class="{ quiet: r.quiet }">{{ r.value }}</dd></div>
          </dl>
          <div v-if="foodNotes.length" class="notes">
            <p v-for="(n, i) in foodNotes" :key="i"><b>{{ n.who }}:</b> {{ n.text }}</p>
          </div>
        </article>
        <p v-else class="none-line"><b>Food &amp; drinks</b> No food ordered.</p>
      </template>

      <template v-else>
        <article v-if="booking.it" class="slip" :class="{ lead: lead === 'it' }" data-kind="it">
          <header>
            <h3>IT help</h3>
            <span v-if="itPill" class="pill" :class="itPill.tone">{{ itPill.text }}</span>
          </header>
          <ul class="items">
            <li v-for="x in names(booking.it.items)" :key="x.id">
              <span>{{ x.name }}</span><i aria-hidden="true" />
              <span class="mk" :class="itMark" aria-hidden="true"><component :is="MARK_ICON[itMark]" v-if="MARK_ICON[itMark]" /></span>
            </li>
          </ul>
          <div class="perf" aria-hidden="true" />
          <dl class="stub">
            <div v-for="r in itStub" :key="r.label"><dt>{{ r.label }}</dt><dd :class="{ quiet: r.quiet }">{{ r.value }}</dd></div>
          </dl>
          <div v-if="itNotes.length" class="notes">
            <p v-for="(n, i) in itNotes" :key="i"><b>{{ n.who }}:</b> {{ n.text }}</p>
          </div>
        </article>
        <p v-else class="none-line"><b>IT help</b> No IT help asked.</p>
      </template>
    </template>
  </div>
</template>

<style scoped>
.svc {
  display: grid;
  gap: 14px;
}
.slip {
  position: relative;
  border: 1px solid var(--color-rule);
  border-radius: 16px;
  background: var(--color-paper);
}
/* The slip the reader checks (food for Protocol, IT for IT): white, with a firmer edge. */
.slip.lead {
  border-color: var(--color-rule-strong);
  background: var(--color-sheet);
  box-shadow: 0 1px 0 var(--color-rule-strong);
}
header {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 10px;
  padding: 16px 18px 6px;
}
h3 {
  margin: 0;
  font-size: 15px;
  font-weight: 600;
}
/* The status word with its tone, no pill box (state by icon and colour of the words). */
.pill {
  flex: none;
  font-size: 12.5px;
  font-weight: 500;
  white-space: nowrap;
}
.pill.ok {
  color: var(--color-ok);
}
.pill.wait {
  color: var(--color-warn);
}
.pill.stop {
  color: var(--color-crimson);
}
.pill.off {
  color: var(--color-intaglio);
}
.items {
  margin: 0;
  padding: 2px 18px 14px;
  list-style: none;
}
.items li {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 5px 0;
  font-size: 14.5px;
}
.items li > span:first-child {
  min-width: 0;
  overflow-wrap: anywhere;
}
/* The dotted line from the item to its mark, like a printed order. */
.items i {
  flex: 1;
  min-width: 16px;
  height: 0;
  border-bottom: 1.5px dotted var(--color-rule-strong);
  transform: translateY(4px);
}
.mk {
  display: grid;
  flex: none;
  place-items: center;
  width: 20px;
  height: 20px;
  box-sizing: border-box;
  border-radius: 50%;
}
.mk svg {
  width: 12px;
  height: 12px;
  stroke-width: 2.75;
}
.mk.ok {
  background: var(--color-ok);
  color: var(--color-sheet);
}
.mk.wait {
  border: 1.5px dashed var(--color-warn);
  color: var(--color-warn);
}
.mk.wait svg {
  width: 11px;
  height: 11px;
}
.mk.stop {
  background: var(--color-crimson);
  color: var(--color-sheet);
}
.mk.off {
  background: var(--color-field-disabled);
  color: var(--color-ink-off);
}
.mk.todo {
  border: 1.5px solid var(--color-rule-strong);
}
/* The torn line, with a half notch at each edge, like a ticket stub. */
.perf {
  position: relative;
  margin: 0 18px;
  border-top: 1.5px dashed var(--color-rule-strong);
}
.perf::before,
.perf::after {
  content: '';
  position: absolute;
  top: -10px;
  width: 18px;
  height: 18px;
  box-sizing: border-box;
  border: 1px solid var(--color-rule);
  border-radius: 50%;
  background: var(--color-sheet);
}
.perf::before {
  left: -28px;
  clip-path: inset(0 0 0 50%);
}
.perf::after {
  right: -28px;
  clip-path: inset(0 50% 0 0);
}
.stub {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 12px;
  margin: 0;
  padding: 12px 18px;
}
.stub div {
  display: grid;
  gap: 1px;
}
.stub dt {
  font-size: 12px;
  color: var(--color-intaglio);
}
.stub dd {
  margin: 0;
  font-size: 14px;
  font-weight: 500;
  overflow-wrap: anywhere;
  font-variant-numeric: tabular-nums;
}
.stub dd.quiet {
  font-weight: 400;
  color: var(--color-ink-off);
}
/* A phone: the stub reads like a receipt, one row each, the label at the left and the value at
   the right, so "Every session (2 times)" and two staff names keep their line. */
@media (max-width: 760px) {
  /* 16px inside, like the ticket and the Details cards, so every tab's text starts on one line. */
  header {
    padding: 16px 16px 6px;
  }
  .items {
    padding: 2px 16px 14px;
  }
  .perf {
    margin: 0 16px;
  }
  .perf::before {
    left: -26px;
  }
  .perf::after {
    right: -26px;
  }
  .slip .notes {
    padding: 0 16px 16px;
  }
  .stub {
    grid-template-columns: minmax(0, 1fr);
    gap: 8px;
    padding: 12px 16px;
  }
  .stub div {
    display: flex;
    align-items: baseline;
    justify-content: space-between;
    gap: 12px;
  }
  .stub dt {
    flex: none;
  }
  .stub dd {
    text-align: right;
  }
}
.notes {
  display: grid;
  gap: 6px;
  padding: 0 18px 16px;
}
.notes p {
  margin: 0;
  font-size: 13px;
  line-height: 1.5;
  overflow-wrap: anywhere;
}
.notes b {
  margin-right: 2px;
  font-weight: 500;
  color: var(--color-intaglio);
}
.none-line {
  display: flex;
  justify-content: space-between;
  gap: 12px;
  margin: 0;
  padding: 12px 0;
  border-bottom: 1px solid var(--color-rule);
  font-size: 13.5px;
  color: var(--color-ink-off);
}
.none-line b {
  font-weight: 600;
  color: var(--color-ink);
}
</style>
