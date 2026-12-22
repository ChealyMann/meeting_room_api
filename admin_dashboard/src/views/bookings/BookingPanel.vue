<script setup lang="ts">
// One booking (DSH-B02 to B04), in the Admin's Bookings, the Food list and Room availability.
// Look A "Ticket" (owner pick, 21 Dec 2026), the same as My bookings, To review and IT setup: a
// small room photo by the title, the status and the ticket, then tabs (Details, Food & IT, Files,
// History). There is no form; the Admin's only changes are the actions the API allows (cancel, and
// approve or reject as backup reviewer). The foot has one row: Reject and Approve while the Admin
// can decide, else the calendar file and the slip; the rest is in the ⋯ menu (door pass, copy
// reference, cancel). The door pass shows only when asked, and only for a confirmed booking.
import { CalendarArrowDown, Check, CircleX, Copy, FileText, KeyRound, X } from 'lucide-vue-next'
import { computed, onMounted, ref, watch } from 'vue'

import { api } from '../../api'
import { adminApprove, adminCancel, adminReject, getAdminActions, getBooking, getBookingIcs, getDoorPass } from '../../api/bookings'
import { ApiError } from '../../api/errors'
import { getRoom } from '../../api/rooms'
import { SLIP_KIND, SLIP_LABEL, SLIP_NAME, useRequestSlip } from '../../composables/useRequestSlip'
import { downloadBlob } from '../../utils/download'
import type { AdminActionsOut, BookingDetail, DoorPassOut } from '../../api/types'
import BaseButton from '../../components/base/BaseButton.vue'
import BookingDetails from '../../components/BookingDetails.vue'
import BookingFiles from '../../components/BookingFiles.vue'
import BookingHistory from '../../components/BookingHistory.vue'
import BookingServices from '../../components/BookingServices.vue'
import BookingTabs from '../../components/BookingTabs.vue'
import BookingTicket from '../../components/BookingTicket.vue'
import PanelMoreMenu, { type MenuItem } from '../../components/PanelMoreMenu.vue'
import PanelSection from '../../components/PanelSection.vue'
import HeadPhoto from '../../components/HeadPhoto.vue'
import SidePanel from '../../components/base/SidePanel.vue'
import BookingActionDialog, { type BookingAction } from './BookingActionDialog.vue'
import { useToast } from '../../composables/useToast'
import { buildHistory } from '../../utils/bookingHistory'
import { statusLabel } from '../../utils/bookingLabels'
import { confirmText } from '../../utils/reviewQueue'
import { formatDay } from '../../utils/time'

// `adminActions` false (a Protocol): no Admin actions are asked for or shown.
// `photoPath`: the room's cover, when the page has it (Room availability). Without it (Bookings,
// Food list) the panel asks for the room's cover itself; the door tile shows until it comes, or
// when the room has none.
const props = withDefaults(defineProps<{ booking: BookingDetail; adminActions?: boolean; photoPath?: string | null }>(), {
  adminActions: true,
  photoPath: undefined,
})
const loadedCover = ref<string | null>(null)
const cover = computed(() => (props.photoPath !== undefined ? props.photoPath : loadedCover.value))
watch(
  () => props.booking.room.id,
  (roomId) => {
    if (props.photoPath !== undefined) return
    loadedCover.value = null
    // A photo is a nice extra: the panel works without it.
    getRoom(api, roomId)
      .then((room) => {
        if (room.id === props.booking.room.id) loadedCover.value = room.cover_photo?.url ?? null
      })
      .catch(() => undefined)
  },
  { immediate: true },
)
const emit = defineEmits<{ close: []; changed: [booking: BookingDetail] }>()

const history = computed(() => buildHistory(props.booking))

type Tab = 'details' | 'services' | 'files' | 'history'
const tab = ref<Tab>('details')
/** A tab's content is built the first time it is opened, then kept (like My bookings). */
const built = ref<Set<Tab>>(new Set(['details']))
watch(tab, (now) => {
  if (!built.value.has(now)) built.value = new Set([...built.value, now])
})
const count = (n: number) => (n ? ` ${n}` : '')
const hasFiles = computed(() => (props.booking.attachments?.length ?? 0) > 0)
const tabs = computed(() => {
  const b = props.booking
  const services = (b.catering?.packages.length ?? 0) + (b.it?.items.length ?? 0)
  const list: Array<{ id: Tab; label: string }> = [
    { id: 'details', label: 'Details' },
    { id: 'services', label: `Food & IT${count(services)}` },
  ]
  if (hasFiles.value) list.push({ id: 'files', label: `Files${count(b.attachments.length)}` })
  list.push({ id: 'history', label: 'History' })
  return list
})

const hhmm = (time: string) => time.slice(0, 5)

// The door pass, fetched only when asked from the ⋯ menu; an expired one gets a small word.
const doorPass = ref<DoorPassOut | undefined>(undefined)
const passError = ref('')
async function showDoorPass() {
  passError.value = ''
  try {
    doorPass.value = await getDoorPass(api, props.booking.id)
  } catch (err) {
    passError.value = err instanceof ApiError ? err.message : 'Something went wrong.'
  }
}

// The Admin's actions (B-33, B-34): the buttons follow what the API allows now, and each
// opens a confirm pop-up (BookingActionDialog) with an optional reason (D-35) before anything
// is sent.
type Action = BookingAction
const actions = ref<AdminActionsOut | null>(null)
const step = ref<Action | null>(null)
const stepText = ref('')
const stepBusy = ref(false)
const stepError = ref('')
const fieldError = ref('')
const toast = useToast()

async function loadActions() {
  try {
    actions.value = await getAdminActions(api, props.booking.id)
  } catch {
    actions.value = null // no buttons; the booking still shows
  }
}
onMounted(() => {
  if (props.adminActions) void loadActions()
})

const STEP_WORDS: Record<Action, { title: string; confirm: string; label: string; max: number; done: string }> = {
  cancel: { title: 'Cancel this booking?', confirm: 'Cancel booking', label: 'Reason (optional)', max: 500, done: 'cancelled' },
  approve: { title: 'Approve this booking?', confirm: 'Approve', label: 'Notes (optional)', max: 1000, done: 'approved' },
  reject: { title: 'Reject this booking?', confirm: 'Reject', label: 'Reason (optional)', max: 1000, done: 'rejected' },
}
const stepWords = computed(() => (step.value ? STEP_WORDS[step.value] : null))
const actingFor = computed(() =>
  actions.value?.stage === 'PROTOCOL' ? 'You act for Protocol.' : actions.value?.stage === 'OWNER' ? 'You act for the room owner.' : '',
)
const stepEffect = computed(() => {
  if (step.value === 'cancel') return 'The room is free again. The booker sees the reason when they open the booking.'
  if (step.value === 'reject') return 'The booking stops and the room is free again.'
  if (actions.value?.stage === 'PROTOCOL' && props.booking.route === 'R2') return 'It goes to the room owner next.'
  return confirmText(props.booking.has_it)
})

// The first session's times, and how many more there are: "14:00–15:30 +2 more".
const stepTimes = computed(() => {
  const first = props.booking.first_session
  const more = props.booking.session_count - 1
  return `${hhmm(first.start_time)}–${hhmm(first.end_time)}${more > 0 ? ` +${more} more` : ''}`
})

function openStep(action: Action) {
  step.value = action
  stepText.value = ''
  stepError.value = ''
  fieldError.value = ''
}

async function confirmStep() {
  if (!step.value) return
  const action = step.value
  const text = stepText.value.trim() || null
  const version = props.booking.version
  stepBusy.value = true
  stepError.value = ''
  fieldError.value = ''
  try {
    const updated =
      action === 'cancel'
        ? await adminCancel(api, props.booking.id, { reason: text, version })
        : action === 'approve'
          ? await adminApprove(api, props.booking.id, { notes: text, version })
          : await adminReject(api, props.booking.id, { reason: text, version })
    toast.show(`${updated.reference_code} ${STEP_WORDS[action].done}`, statusLabel(updated.display_status))
    step.value = null
    emit('changed', updated)
    await loadActions()
  } catch (err) {
    if (err instanceof ApiError) {
      fieldError.value = err.fields.reason ?? err.fields.notes ?? ''
      stepError.value = fieldError.value ? '' : err.message
      // Someone else acted, or the booking moved on: show the booking as it is now, so a retry
      // sends its new version, and offer only what is still allowed.
      if (err.status === 403 || err.status === 409) {
        try {
          emit('changed', await getBooking(api, props.booking.id))
        } catch {
          // the message already says to reload
        }
        await loadActions()
      }
    } else {
      stepError.value = 'Something went wrong.'
    }
  } finally {
    stepBusy.value = false
  }
}

// The request slip (ប័ណ្ណស្នើ) of a confirmed booking, as a Word file.
const slip = useRequestSlip(() => props.booking)

const icsBusy = ref(false)
const icsError = ref('')
async function downloadIcs() {
  icsBusy.value = true
  icsError.value = ''
  try {
    downloadBlob(await getBookingIcs(api, props.booking.id), `${props.booking.reference_code}.ics`)
  } catch (err) {
    icsError.value = err instanceof ApiError ? err.message : 'Something went wrong.'
  } finally {
    icsBusy.value = false
  }
}

async function copyRef() {
  try {
    await navigator.clipboard.writeText(props.booking.reference_code)
    toast.show('Reference copied', props.booking.reference_code)
  } catch {
    toast.show('Could not copy', props.booking.reference_code)
  }
}

/** The Admin can approve or reject now: those two take the foot, the rest goes in the menu. */
const deciding = computed(() => !!actions.value && (actions.value.approve || actions.value.reject))
const menu = computed<MenuItem[]>(() => {
  const list: MenuItem[] = []
  if (props.booking.status === 'CONFIRMED' && !doorPass.value) list.push({ label: 'Show door pass', icon: KeyRound, run: showDoorPass })
  if (deciding.value) list.push({ label: 'Calendar file', icon: CalendarArrowDown, run: downloadIcs })
  if (deciding.value && slip.hasSlip.value) list.push({ label: SLIP_LABEL, icon: FileText, run: slip.download })
  list.push({ label: 'Copy reference', icon: Copy, run: copyRef })
  if (actions.value?.cancel) list.push({ label: 'Cancel booking', icon: CircleX, danger: true, run: () => openStep('cancel') })
  return list
})
const footError = computed(() => icsError.value || slip.error.value || passError.value)
</script>

<template>
  <SidePanel copy-serial
    :open="true"
    :title="booking.meeting_title"
    :serial="booking.reference_code"
    @close="emit('close')"
  >
    <template #lead><HeadPhoto :path="cover" :alt="booking.room.name_en" /></template>
    <div class="booking-panel">
      <BookingTicket :booking="booking" :viewer="adminActions ? 'admin' : 'staff'" :steps="history.steps" />

      <BookingTabs v-model="tab" :tabs="tabs" class="tab-bar" />

      <section v-show="tab === 'details'" id="tabpanel-details" role="tabpanel" aria-labelledby="tab-details">
        <BookingDetails :booking="booking" viewer="staff" />
      </section>

      <section v-show="tab === 'services'" id="tabpanel-services" role="tabpanel" aria-labelledby="tab-services">
        <BookingServices v-if="built.has('services')" :booking="booking" viewer="staff" />
      </section>

      <section v-if="hasFiles" v-show="tab === 'files'" id="tabpanel-files" role="tabpanel" aria-labelledby="tab-files">
        <PanelSection v-if="built.has('files')" title="Files">
          <BookingFiles :booking-id="booking.id" :files="booking.attachments" />
        </PanelSection>
      </section>

      <section v-show="tab === 'history'" id="tabpanel-history" role="tabpanel" aria-labelledby="tab-history">
        <PanelSection v-if="built.has('history')" title="History"><BookingHistory :booking="booking" :bar="false" /></PanelSection>
      </section>
    </div>

    <template #foot>
      <div class="foot">
        <p v-if="footError" class="foot-error" role="alert">{{ footError }}</p>
        <div v-if="doorPass" class="pass">
          <KeyRound :size="16" aria-hidden="true" />
          <span class="pass-label">Door pass</span>
          <span class="pass-code">{{ doorPass.passcode }}</span>
          <span v-if="doorPass.expired" class="expired">Expired</span>
          <button type="button" class="round" aria-label="Hide door pass" title="Hide" @click="doorPass = undefined">
            <X :size="15" aria-hidden="true" />
          </button>
        </div>
        <div class="panel-foot-row">
          <template v-if="deciding">
            <BaseButton v-if="actions?.reject" variant="danger" @click="openStep('reject')">Reject</BaseButton>
            <BaseButton v-if="actions?.approve" variant="ink" @click="openStep('approve')"><Check aria-hidden="true" />Approve</BaseButton>
          </template>
          <template v-else>
            <BaseButton variant="ink" :busy="icsBusy" @click="downloadIcs"><CalendarArrowDown aria-hidden="true" />Calendar file</BaseButton>
            <BaseButton v-if="slip.hasSlip.value" class="kh slip-btn compact" :busy="slip.busy.value" :aria-label="SLIP_LABEL" @click="slip.download">
              <FileText aria-hidden="true" /><span class="slip-name">{{ SLIP_NAME }}</span><span class="slip-kind">{{ ` ${SLIP_KIND}` }}</span>
            </BaseButton>
          </template>
          <PanelMoreMenu :items="menu" />
        </div>
      </div>
    </template>
  </SidePanel>

  <BookingActionDialog
    v-if="step && stepWords"
    v-model="stepText"
    :action="step"
    :title="stepWords.title"
    :confirm-label="stepWords.confirm"
    :field-label="stepWords.label"
    :max="stepWords.max"
    :meeting="booking.meeting_title"
    :reference="booking.reference_code"
    :day="formatDay(booking.first_session.date)"
    :times="stepTimes"
    :acting-for="step !== 'cancel' ? actingFor : ''"
    :effect="stepEffect"
    :busy="stepBusy"
    :allowed="!!actions?.[step]"
    :error="stepError"
    :field-error="fieldError"
    @back="step = null"
    @confirm="confirmStep"
  />
</template>

<style scoped>
.booking-panel {
  display: grid;
  gap: 18px;
}
.tab-bar {
  margin-block: 0 -4px;
}
.foot {
  display: grid;
  flex: 1;
  gap: 8px;
  min-width: 0;
}
.foot-error {
  margin: 0;
  font-size: 13px;
  color: var(--color-crimson);
}
/* The door pass, asked from the ⋯ menu: one quiet row over the buttons. */
.pass {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 8px 8px 8px 12px;
  border-radius: 12px;
  background: var(--color-paper);
  color: var(--color-intaglio);
  font-size: 13px;
}
.pass-label {
  white-space: nowrap;
}
.pass-code {
  flex: 1;
  font-family: var(--font-mono);
  font-size: 16px;
  font-weight: 500;
  letter-spacing: 0.12em;
  color: var(--color-ink);
  font-variant-numeric: tabular-nums;
}
.expired {
  color: var(--color-crimson);
  font-size: 12.5px;
}
.round {
  display: grid;
  flex: none;
  place-items: center;
  width: 30px;
  height: 30px;
  padding: 0;
  border: 0;
  border-radius: 50%;
  background: var(--color-sheet);
  color: var(--color-ink);
  cursor: pointer;
}
.round:focus-visible {
  outline: 2px solid var(--color-ink);
  outline-offset: 2px;
}
</style>
