<script setup lang="ts">
// One booking waiting for the Protocol (spec 2026-11-05-protocol-review-design, "The side panel"):
// a small room photo by the title and the code, then the ticket (owner pick, 21 Dec 2026, look A
// "Ticket": the status in the reviewer's words, the day, time and room, the steps with their
// names), a one-line note when there is one, then tabs: the meeting, the food and the IT help,
// history; then Reject and Approve (Approve is the dark main button; no Close: the × closes).
// Decisions happen in the page's confirm pop-up. No "Starts in … decide before" line (owner,
// 19 Nov 2026: removed; the row says how soon).
import { Check, FileText, TriangleAlert } from 'lucide-vue-next'
import { computed, ref, watch } from 'vue'

import type { BookingDetail } from '../../api/types'
import BaseButton from '../../components/base/BaseButton.vue'
import BookingDetails from '../../components/BookingDetails.vue'
import BookingFiles from '../../components/BookingFiles.vue'
import BookingHistory from '../../components/BookingHistory.vue'
import BookingServices from '../../components/BookingServices.vue'
import BookingTabs from '../../components/BookingTabs.vue'
import BookingTicket from '../../components/BookingTicket.vue'
import PanelSection from '../../components/PanelSection.vue'
import SidePanel from '../../components/base/SidePanel.vue'
import { SLIP_KIND, SLIP_LABEL, SLIP_NAME, useRequestSlip } from '../../composables/useRequestSlip'
import RoomPhoto from '../../components/RoomPhoto.vue'
import { buildHistory } from '../../utils/bookingHistory'
import type { HolidayMap } from '../../utils/holidays'

const props = defineProps<{
  booking: BookingDetail
  /** The room's cover photo (full size), or null. */
  photoPath: string | null
  /** A booking already decided: where it is now, and only Close (spec 2026-11-05-protocol-decided). */
  readOnly?: boolean
  /** The Food & IT card this reviewer checks, on a light background (Protocol: food). */
  leadCard?: 'food' | 'it' | null
  /** One note for the reviewer on amber wash (the R4 note, the Protocol's notes), or null. */
  note?: string | null
  /** Public holidays by day: the sessions on one are marked in When (To review). */
  holidays?: HolidayMap
}>()
const emit = defineEmits<{ close: []; approve: []; reject: [] }>()

// The request slip (ប័ណ្ណស្នើ): only on a decided, confirmed booking.
const slip = useRequestSlip(() => (props.readOnly ? props.booking : null))

const steps = computed(() => buildHistory(props.booking).steps)
/** Who reads it, for the ticket's words: the Protocol checks the food; the room owner does not. */
const viewer = computed(() => (props.leadCard === 'food' ? 'protocol' : 'owner'))

// Tabs (owner pick, 16 Nov 2026): the photo, the steps and the buttons stay; the rest is split.
// A count on Food & IT says there is something to check; Files shows only when there are files.
type Tab = 'details' | 'services' | 'files' | 'history'
const tab = ref<Tab>('details')
watch(
  () => props.booking.id,
  () => (tab.value = 'details'),
)
const count = (n: number) => (n ? ` ${n}` : '')
const tabs = computed(() => {
  const services = (props.booking.catering?.packages.length ?? 0) + (props.booking.it?.items.length ?? 0)
  const files = props.booking.attachments?.length ?? 0
  const list: Array<{ id: Tab; label: string }> = [
    { id: 'details', label: 'Details' },
    { id: 'services', label: `Food & IT${count(services)}` },
  ]
  if (files) list.push({ id: 'files', label: `Files${count(files)}` })
  list.push({ id: 'history', label: 'History' })
  return list
})
</script>

<template>
  <SidePanel
    :open="true"
    :title="booking.meeting_title"
    :serial="booking.reference_code"
    @close="emit('close')"
  >
    <template #lead><RoomPhoto class="room-thumb" :path="photoPath" :alt="booking.room.name_en" /></template>
    <div class="review-panel">
      <BookingTicket :booking="booking" :viewer="viewer" :steps="steps" />

      <p v-if="note" class="warn">
        <TriangleAlert aria-hidden="true" />
        <span>{{ note }}</span>
      </p>

      <BookingTabs v-model="tab" :tabs="tabs" class="tab-bar" />

      <section v-show="tab === 'details'" id="tabpanel-details" role="tabpanel" aria-labelledby="tab-details">
        <BookingDetails :booking="booking" :holidays="holidays" />
      </section>

      <section v-show="tab === 'history'" id="tabpanel-history" role="tabpanel" aria-labelledby="tab-history">
        <PanelSection title="History"><BookingHistory :booking="booking" :bar="false" /></PanelSection>
      </section>

      <section v-show="tab === 'services'" id="tabpanel-services" role="tabpanel" aria-labelledby="tab-services">
        <BookingServices :booking="booking" viewer="staff" :lead="leadCard ?? null" />
      </section>

      <section
        v-if="booking.attachments?.length"
        v-show="tab === 'files'"
        id="tabpanel-files"
        role="tabpanel"
        aria-labelledby="tab-files"
      >
        <PanelSection title="Files">
          <BookingFiles :booking-id="booking.id" :files="booking.attachments" />
        </PanelSection>
      </section>
    </div>

    <template v-if="slip.hasSlip.value || !readOnly" #foot>
      <div class="foot">
        <p v-if="slip.error.value" class="slip-error" role="alert">{{ slip.error.value }}</p>
        <div class="panel-foot-row">
          <BaseButton v-if="slip.hasSlip.value" variant="ink" class="kh slip-btn" :busy="slip.busy.value" :aria-label="SLIP_LABEL" @click="slip.download">
            <FileText aria-hidden="true" /><span class="slip-name">{{ SLIP_NAME }}</span><span class="slip-kind">{{ ` ${SLIP_KIND}` }}</span>
          </BaseButton>
          <template v-if="!readOnly">
            <BaseButton variant="danger" @click="emit('reject')">Reject</BaseButton>
            <BaseButton variant="ink" @click="emit('approve')"><Check aria-hidden="true" />Approve</BaseButton>
          </template>
        </div>
      </div>
    </template>
  </SidePanel>
</template>

<style scoped>
/* Look B (owner pick, 16 Nov 2026): a small photo by the title, and a one-line warning. */
.room-thumb {
  flex: none;
  width: 56px;
  height: 56px;
  border-radius: 12px;
}
.warn {
  display: flex;
  align-items: flex-start;
  gap: 6px;
  margin: 0;
  color: var(--color-ink-off);
  font-size: 12px;
  line-height: 1.5;
}
.warn :deep(svg.lucide) {
  flex: none;
  width: 13px;
  height: 13px;
  margin-top: 2px;
  color: var(--color-warn);
}
.review-panel {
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
.slip-error {
  margin: 0;
  font-size: 13px;
  color: var(--color-crimson);
}
</style>
