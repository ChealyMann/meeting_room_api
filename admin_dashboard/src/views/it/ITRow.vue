<script setup lang="ts">
// One IT setup as a soft row (owner pick, 6 Nov 2026: "Clean 3 · Soft rows", the same row as
// To review): the meeting time first (no set-up time on the row: it stays in the panel), the
// room's photo with the reference, the title, the room, soft tags for what to set up and the
// staff, then the status and the buttons the ticket's state allows. IT sets up before every
// session (owner decision, 6 Nov 2026): a booking with several sessions comes once per session
// (`session`), with that session's time and "Session 2 of 5". Staff are for all of them, and can be
// assigned or changed while sessions remain, even on a confirmed booking; Mark ready is once, on
// the first session (owner decisions, 6 Nov 2026), and confirms the booking.
// On a phone (`compact`, owner pick 7 Dec 2026: look B "Timeline") it is a small card instead,
// its time on the left, then a thin line with a ring that joins the day's setups: the title, the
// room, what to set up as small pills, the status when it says more than the button, and a footer
// with the staff and the text buttons, or the result (Ready, by whom; Missed). No photo, no booker.
import { CircleAlert, CircleCheck, MapPin } from 'lucide-vue-next'
import { computed, toRef } from 'vue'

import type { ITSetup, ITTicketItem } from '../../api/types'
import BaseButton from '../../components/base/BaseButton.vue'
import SoftRow from '../../components/SoftRow.vue'
import StaffAvatar from '../../components/StaffAvatar.vue'
import { useSessionStore } from '../../stores/session'
import { sessionDate } from '../../utils/itQueue'
import { startsAt } from '../../utils/reviewQueue'
import { rowBooker } from '../../utils/booker'
import { formatDay, phnomPenhClock, sentLabel } from '../../utils/time'
import { useTicketFacts } from './ticketFacts'

const props = defineProps<{
  ticket: ITTicketItem
  /** One session's setup of a booking with several, or null (the booking as a whole). */
  session?: ITSetup | null
  /** The room's cover thumbnail, or null. */
  photo: string | null
  now: Date
  today: string
  /** false: read only (My tasks). */
  actions: boolean
  /** false: Mark ready only (IT Staff, owner 3 Dec 2026). */
  canAssign: boolean
  current?: boolean
  /** A phone: the compact row. */
  compact?: boolean
  /** "Building A, Floor 2" after the room on the compact row, or null. */
  place?: string | null
  /** The compact row says its day under the time (the group head does not: This week, Later). */
  showDay?: boolean
}>()
const emit = defineEmits<{ open: []; assign: []; ready: [] }>()

/** "by you" when I pressed Ready myself. */
const meId = useSessionStore().user?.id
const { b, isOpen, soon, needs, staffNames, state } = useTicketFacts(toRef(props, 'ticket'), toRef(props, 'now'), toRef(props, 'today'))
const hhmm = (time: string) => time.slice(0, 5)
const start = computed(() => props.session?.start_time ?? b.value.first_session.start_time)
const end = computed(() => props.session?.end_time ?? b.value.first_session.end_time)
const date = computed(() => (props.session ? sessionDate(props.session) : b.value.first_session.date))
const day = computed(() => (date.value === props.today ? 'Today' : formatDay(date.value).slice(0, -5)))
const more = computed(() => {
  if (props.session) return `Session ${props.session.session_number} of ${props.ticket.setups.length}`
  return b.value.session_count > 1 ? `+${b.value.session_count - 1} more` : null
})
/** A session after the first: a reminder, with no Mark ready of its own. */
const laterSession = computed(() => (props.session?.session_number ?? 1) > 1)
/** A session to come with nobody on it (also when the first session was missed). */
const needsStaff = computed(() => !!props.session && !staffNames.value.length)
/** How soon this row's session starts, while the setup is still to do. */
const startsSoon = computed(() => {
  if (!props.session) return soon.value
  return (isOpen.value || needsStaff.value) && props.session.date <= props.today ? startsAt(date.value, start.value, props.now) : null
})
/** Ready, missed, how soon it starts, or what comes next. */
const status = computed(() => {
  if (needsStaff.value) return startsSoon.value ? { text: startsSoon.value, tone: 'alert' } : { text: 'Next: Assign staff', tone: 'next' }
  const again = { text: 'Set up again for this session', tone: 'next' }
  // A later session of a booking made ready (or missed) once: the same staff set up again.
  if (laterSession.value && (state.value === 'ready' || state.value === 'missed')) return again
  if (state.value === 'missed') return { text: 'Missed · not marked ready', tone: 'alert' }
  if (state.value === 'ready') {
    const at = props.ticket.ready_at ? ` · ${phnomPenhClock(new Date(props.ticket.ready_at))}` : ''
    const by = props.ticket.ready_by ? ` · by ${props.ticket.ready_by.id === meId ? 'you' : props.ticket.ready_by.name_en}` : ''
    return { text: `Ready${at}${by}`, tone: 'ok' }
  }
  if (startsSoon.value) return { text: startsSoon.value, tone: 'alert' }
  if (state.value === 'staffed') return laterSession.value ? again : { text: 'Next: Mark ready', tone: 'next' }
  return { text: 'Next: Assign staff', tone: 'next' }
})
/** The buttons this ticket's state allows, the same in both looks. */
interface Act {
  key: string
  label: string
  aria?: string
  primary: boolean
  does: 'assign' | 'ready'
}
const acts = computed<Act[]>(() => {
  if (!props.actions) return []
  const ready: Act = { key: 'ready', label: 'Mark ready', primary: true, does: 'ready' }
  if (props.canAssign && (isOpen.value || props.session)) {
    if (props.ticket.status === 'RECEIVED') return [{ key: 'assign', label: 'Assign staff', primary: true, does: 'assign' }]
    const change: Act = { key: 'change', label: 'Change', aria: 'Change staff', primary: false, does: 'assign' }
    return isOpen.value && !laterSession.value ? [change, ready] : [change]
  }
  // IT Staff: Mark ready only (owner, 3 Dec 2026).
  return isOpen.value && !laterSession.value && props.ticket.status === 'ASSIGNED' ? [ready] : []
})

// --- The compact row (a phone) ---------------------------------------------------------------
/** What to set up as pills: the first two, then "+2" for the rest (a booker's note counts). */
const PILLS = 2
const pillNames = computed(() => [...needs.value.map((n) => n.name), ...(props.ticket.special_requirements ? ['Note'] : [])])
const pillsMore = computed(() => pillNames.value.length > PILLS + 1)
const pills = computed(() => {
  const all = pillNames.value
  return pillsMore.value ? [...all.slice(0, PILLS), `+${all.length - PILLS}`] : all
})
/** "You" for me, so IT Staff see at once who they share the setup with. */
const crew = computed(() => props.ticket.staff.map((s) => (s.id === meId ? 'You' : s.name_en)).join(', '))
/** Ready or missed (not a later session's reminder): said in the footer, where the button was
 *  (owner, 7 Dec 2026), with who pressed Ready under it. */
const result = computed(() => {
  if (needsStaff.value || laterSession.value) return null
  if (state.value === 'missed') return { tone: 'alert', text: 'Missed', under: 'Not marked ready' }
  if (state.value !== 'ready') return null
  const at = props.ticket.ready_at ? ` ${phnomPenhClock(new Date(props.ticket.ready_at))}` : ''
  const by = props.ticket.ready_by ? `by ${props.ticket.ready_by.id === meId ? 'you' : props.ticket.ready_by.name_en}` : null
  return { tone: 'ok', text: `Ready${at}`, under: by }
})
/** How soon it starts, in full ("Starts in 4 h 30 min", then "Started"), as a small pill just above
 *  the card, outside it, all day long (owner, 7 Dec 2026: show the full info, hide nothing). */
const soonFull = computed(() => (startsSoon.value && status.value.text === startsSoon.value ? startsSoon.value : null))
/** "Next: Mark ready" says no more than its button; the result and how soon it starts have their own place. */
const statusShown = computed(
  () => !result.value && !soonFull.value && !(status.value.text.startsWith('Next:') && acts.value.length),
)
</script>

<template>
  <li
    v-if="compact"
    class="it-line"
    :class="[`state-${state}`, { current }]"
    :data-ticket="ticket.id"
    tabindex="0"
    @click="emit('open')"
    @keydown.enter.self="emit('open')"
  >
    <span v-if="soonFull" class="soon-pill">{{ soonFull }}</span>
    <div class="when">
      <span class="start">{{ hhmm(start) }}</span>
      <span class="end">{{ hhmm(end) }}</span>
      <span v-if="showDay" class="when-day">{{ day }}</span>
    </div>
    <div class="rail" aria-hidden="true"><span v-if="soonFull" class="rail-top" /><span class="rail-dot" /><span class="rail-line" /></div>
    <div class="card">
      <h3 class="title">{{ b.meeting_title }}</h3>
      <span class="where">
        {{ b.room.name_en }}<template v-if="place"> · {{ place }}</template><template v-if="more"> · {{ more }}</template>
      </span>
      <span v-if="pills.length" class="pills" :title="pillNames.join(', ')">
        <span v-for="(p, k) in pills" :key="k" class="pill" :class="{ more: pillsMore && k === PILLS }">{{ p }}</span>
        <span class="sr-only">: {{ pillNames.join(', ') }}</span>
      </span>
      <span v-if="statusShown" class="state-word" :class="status.tone">{{ status.text }}</span>
      <div class="foot">
        <span v-if="!staffNames.length" class="nobody">No staff yet</span>
        <span v-else class="crew" :title="`IT Support: ${staffNames.join(', ')}`">
          <span class="faces"><StaffAvatar v-for="s in ticket.staff" :key="s.id" :name="s.name_en" :photo="s.avatar_url ?? null" :size="20" /></span>
          <span class="crew-names">{{ crew }}</span>
        </span>
        <span v-if="acts.length" class="line-acts" @click.stop @keydown.enter.stop>
          <button
            v-for="a in acts"
            :key="a.key"
            type="button"
            class="text-act"
            :class="{ main: a.primary }"
            :aria-label="a.aria"
            @click="a.does === 'assign' ? emit('assign') : emit('ready')"
          >
            {{ a.label }}
          </button>
        </span>
        <span v-else-if="result" class="result" :class="result.tone">
          <span class="result-main"><component :is="result.tone === 'ok' ? CircleCheck : CircleAlert" aria-hidden="true" />{{ result.text }}</span>
          <span v-if="result.under" class="result-under">{{ result.under }}</span>
        </span>
      </div>
    </div>
  </li>
  <SoftRow
    v-else
    :class="`state-${state}`"
    :data-ticket="ticket.id"
    :start="hhmm(start)"
    :end="hhmm(end)"
    :day="day"
    :more="more"
    :photo="photo"
    :photo-alt="b.room.name_en"
    :reference="b.reference_code"
    :title="b.meeting_title"
    :current="current"
    :soon="date === today"
    :booker="rowBooker(b)"
    :sent="sentLabel(b.created_at, now)"
    @open="emit('open')"
  >
    <template #line>
      <span class="bit"><MapPin aria-hidden="true" /><span class="kh">{{ b.room.name_kh }}</span></span>
      <span class="bit">{{ b.room.name_en }}</span>
    </template>
    <template #tags>
      <span v-for="n in needs" :key="n.name" class="soft-tag chk"><component :is="n.icon" aria-hidden="true" />{{ n.name }}</span>
      <span v-if="ticket.special_requirements" class="soft-tag note" :title="ticket.special_requirements">
        Note<span class="sr-only">: {{ ticket.special_requirements }}</span>
      </span>
      <span v-if="!staffNames.length" class="soft-tag warn"><span class="who">IT Support</span><span class="staff">No staff yet</span></span>
      <span v-else class="soft-tag ink people" :title="`IT Support: ${staffNames.join(', ')}`">
        <span class="who">IT Support</span>
        <span class="faces"><StaffAvatar v-for="s in ticket.staff" :key="s.id" :name="s.name_en" :photo="s.avatar_url ?? null" :size="18" /></span>
        <span class="staff">{{ staffNames.join(', ') }}</span>
      </span>
    </template>
    <template #status>
      <span class="state-word" :class="status.tone">{{ status.text }}</span>
    </template>
    <template v-if="acts.length" #actions>
      <BaseButton
        v-for="a in acts"
        :key="a.key"
        :variant="a.primary ? 'primary' : 'secondary'"
        :class="{ change: !a.primary }"
        :aria-label="a.aria"
        @click="a.does === 'assign' ? emit('assign') : emit('ready')"
      >
        {{ a.label }}
      </BaseButton>
    </template>
  </SoftRow>
</template>

<style scoped>
.kh {
  font-family: var(--font-kh);
  font-weight: 500;
  color: var(--color-ink);
}
.soft-tag :deep(svg.lucide) {
  flex: none;
  width: 13px;
  height: 13px;
}
.faces {
  display: inline-flex;
}
/* "IT Support" leads the staff tag (owner, 13 Nov 2026), quieter than the names, with a thin
   line after it. */
.who {
  padding-right: 7px;
  border-right: 1px solid color-mix(in srgb, currentColor 25%, transparent);
  font-weight: 500;
  opacity: 0.75;
}
.faces > :deep(.staff-avatar) {
  box-shadow: 0 0 0 2px var(--color-field-disabled);
}
.faces > :deep(.staff-avatar + .staff-avatar) {
  margin-left: -5px;
}
.state-word {
  font-size: 12px;
  font-weight: 500;
  white-space: nowrap;
}
.state-word.alert {
  color: var(--color-crimson);
}
.state-word.ok {
  color: var(--color-ok);
}
.state-word.next {
  font-weight: 400;
  color: var(--color-intaglio);
}
.change {
  border-color: transparent;
  background: var(--color-field-disabled);
}
/* --- The compact row (a phone): look B "Timeline": time, a line with a ring, the card ------ */
.it-line {
  display: grid;
  grid-template-columns: 50px 14px minmax(0, 1fr);
  grid-template-rows: auto auto;
  column-gap: 8px;
  list-style: none;
  cursor: pointer;
}
.when {
  grid-column: 1;
  grid-row: 2;
}
.rail {
  grid-column: 2;
  grid-row: 1 / 3;
}
.card {
  grid-column: 3;
  grid-row: 2;
}
/* The line runs down the gap under each card too, so a day's setups are joined. */
.rail {
  display: flex;
  flex-direction: column;
  align-items: center;
}
/* Not ".ring": that is a Tailwind class (a dark box-shadow). */
.rail-dot {
  flex: none;
  width: 10px;
  height: 10px;
  margin-top: 15px;
  border: 2px solid color-mix(in srgb, var(--color-off-ring) 70%, var(--color-paper));
  border-radius: 50%;
  background: var(--color-paper);
  box-sizing: border-box;
}
/* Over the pill's row the line goes on from the card above (not over a day's first card), and
   the dot stays level with its card's top. */
.rail-top {
  flex: none;
  width: 2px;
  height: 41px; /* 26px pill row + the dot's 15px */
  background: var(--color-rule);
}
.it-line:first-child .rail-top {
  background: none;
}
.rail-top + .rail-dot {
  margin-top: 0;
}
.rail-line {
  flex: 1;
  width: 2px;
  background: var(--color-rule);
}
.it-line:focus-visible {
  outline: none;
}
.it-line:focus-visible .card {
  outline: 2px solid var(--color-crimson);
  outline-offset: 2px;
}
.when {
  display: flex;
  flex-direction: column;
  align-items: flex-end;
  padding-top: 10px;
  font-variant-numeric: tabular-nums;
}
.when .start {
  font-size: 14px;
  font-weight: 600;
  line-height: 1.35;
  color: var(--color-ink);
}
.when .end {
  font-size: 12px;
  color: var(--color-ink-off);
}
/* "Wed 16 Dec" breaks into "Wed" and "16 Dec", so it fits the time's width. */
.when-day {
  margin-top: 4px;
  font-size: 11px;
  font-weight: 500;
  line-height: 1.3;
  color: var(--color-intaglio);
  text-align: right;
}
.card {
  position: relative;
  display: flex;
  flex-direction: column;
  gap: 4px;
  min-width: 0;
  margin-bottom: 10px;
  padding: 10px 12px;
  border: 1px solid var(--color-rule);
  border-radius: 12px;
  background: var(--color-sheet);
  transition: background-color 120ms ease;
}
/* A press on the card, not on its text button: only what will act lights up. */
.it-line:active:not(:has(.text-act:active)) .card {
  background: var(--color-row-hover);
}
.it-line.current .card {
  border-color: var(--color-danger-line);
  background: var(--color-crimson-wash);
}
/* How soon it starts: a small crimson pill just above the card, outside it (owner, 7 Dec 2026).
   Its row is 26px (20 + 6), so the rail knows where the card starts. */
.soon-pill {
  grid-column: 3;
  grid-row: 1;
  justify-self: start;
  box-sizing: border-box;
  height: 20px;
  margin-bottom: 6px;
  padding: 0 8px;
  line-height: 20px;
  border-radius: 99px;
  background: var(--color-crimson-wash);
  color: var(--color-crimson);
  font-size: 12px;
  font-weight: 600;
  white-space: nowrap;
}
.title {
  display: -webkit-box;
  margin: 0;
  overflow: hidden;
  font-size: 15px;
  font-weight: 600;
  line-height: 1.35;
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 2;
  line-clamp: 2;
}
.where {
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  font-size: 13px;
  color: var(--color-intaglio);
}
/* One line: long names end in "…", and "+2" always shows. */
.pills {
  display: flex;
  gap: 4px;
  min-width: 0;
  margin-top: 2px;
}
.pill {
  flex: 0 1 auto;
  min-width: 0;
  padding: 2px 8px;
  overflow: hidden;
  border-radius: 99px;
  background: var(--color-field-disabled);
  color: var(--color-ink);
  font-size: 12px;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.pill.more {
  flex: none;
}
.it-line .state-word {
  font-size: 12px;
  white-space: normal;
}
/* The staff and the buttons share a line; with two buttons the staff get a line of their own. */
.foot {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 2px 8px;
  margin-top: 4px;
}
.nobody,
.crew {
  display: flex;
  flex: 1 1 110px;
  align-items: center;
  gap: 6px;
  min-width: 0;
  font-size: 12px;
}
.nobody {
  color: var(--color-warn);
}
.crew {
  color: var(--color-intaglio);
}
.crew-names {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.crew .faces > :deep(.staff-avatar) {
  box-shadow: 0 0 0 2px var(--color-sheet);
}
.it-line.current .crew .faces > :deep(.staff-avatar) {
  box-shadow: 0 0 0 2px var(--color-crimson-wash);
}
.crew .faces > :deep(.staff-avatar + .staff-avatar) {
  margin-left: -5px;
}
/* Ready or Missed, on the right of the footer: the word with its icon, then a small line under. */
.result {
  display: flex;
  flex: none;
  flex-direction: column;
  align-items: flex-end;
  margin-left: auto;
  text-align: right;
}
.result-main {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  font-size: 13px;
  font-weight: 600;
}
.result-main svg {
  width: 15px;
  height: 15px;
}
.result.ok .result-main {
  color: var(--color-ok);
}
.result.alert .result-main {
  color: var(--color-crimson);
}
.result-under {
  font-size: 12px;
  color: var(--color-ink-off);
}
.line-acts {
  display: flex;
  flex: none;
  gap: 4px;
  margin-left: auto;
  margin-right: -8px;
  cursor: default;
}
/* Look B's text buttons: crimson words, 36px high for the thumb. */
.text-act {
  height: 36px;
  padding: 0 8px;
  border: 0;
  border-radius: 8px;
  background: none;
  color: var(--color-intaglio);
  font: inherit;
  font-size: 14px;
  font-weight: 500;
  cursor: pointer;
  transition:
    background-color 140ms ease,
    transform 160ms cubic-bezier(0.23, 1, 0.32, 1);
}
.text-act.main {
  color: var(--color-crimson);
  font-weight: 600;
}
.text-act:active {
  background: var(--color-crimson-wash);
  transform: scale(0.97);
}
@media (prefers-reduced-motion: reduce) {
  .card,
  .text-act {
    transition-duration: 1ms;
  }
}
</style>
