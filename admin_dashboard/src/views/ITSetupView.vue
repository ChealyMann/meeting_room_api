<script setup lang="ts">
// The IT Lead's IT setup (spec 2026-11-05-owner-and-it-pages-design, Part B): today's ring and
// line, the tabs To assign · In progress · Ready (missed setups show on Ready), and the filters
// (search, setup day range) kept in the address and shared by the tabs.
import { computed, onMounted, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'

import { api } from '../api'
import { getItSummary } from '../api/it'
import { listAllRooms } from '../api/references'
import type { ITSummary, RoomListItem } from '../api/types'
import OfflineNote from '../components/list/OfflineNote.vue'
import RefreshButton from '../components/list/RefreshButton.vue'
import QueueHead, { type HeadTab } from '../components/QueueHead.vue'
import { usePhnomPenhToday } from '../composables/usePhnomPenhToday'
import { usePhone } from '../composables/usePhone'
import { reportWaiting } from '../composables/useWaitingCounts'
import { itRing, itSummaryLine, itTabFrom, type ItTab, type SetupRow } from '../utils/itQueue'
import ITFilters from './it/ITFilters.vue'
import ITQueue from './it/ITQueue.vue'

const summary = ref<ITSummary | null>(null)
async function loadSummary() {
  try {
    summary.value = await getItSummary(api)
    reportWaiting('it-setup', summary.value.to_assign) // the menu agrees
  } catch {
    // no ring and no numbers: the lists still work
  }
}
const today = usePhnomPenhToday()
onMounted(loadSummary)
watch(today, loadSummary)
// The queue below reloads the summary with each refresh, and hands up its refresh status.
const queue = ref<InstanceType<typeof ITQueue> | null>(null)
const live = computed(() => queue.value?.live ?? null)
// A phone (owner pick A, 21 Dec 2026): the Filter button sits in the tabs' row, and its sheet says
// how many setups the list shows.
const phone = usePhone()
const shown = ref<number | null>(null)
const onLoaded = (list: SetupRow[]) => (shown.value = list.length)

// Rooms, loaded once: where each room is (office · building · floor) and its photo.
const rooms = ref<RoomListItem[]>([])
onMounted(async () => {
  try {
    rooms.value = await listAllRooms(api)
  } catch {
    // rows show no place line and the plain tile
  }
})

const route = useRoute()
const router = useRouter()
const tab = computed<ItTab>(() => itTabFrom(route.query.tab))
const tabs = computed<HeadTab[]>(() => {
  const s = summary.value
  return [
    { key: 'to_assign', label: 'To assign', count: s ? s.to_assign : null },
    { key: 'in_progress', label: 'In progress', count: s ? s.in_progress : null },
    { key: 'ready', label: 'Ready', count: s ? s.ready_today : null },
  ]
})
/** Another tab: the filters stay; the page and the open setup do not. */
function selectTab(next: string) {
  const query = { ...route.query }
  for (const key of ['tab', 'page', 'id']) delete query[key]
  if (next !== 'to_assign') query.tab = next
  void router.replace({ query })
}
</script>

<template>
  <div class="places-page it-page it-setup">
    <QueueHead
      title="IT setup"
      :line="summary ? itSummaryLine(summary) : null"
      :ring="summary ? itRing(summary) : null"
      :tabs="tabs"
      :tab="tab"
      @select="selectTab"
    >
      <template #actions>
        <ITFilters v-if="phone" search-label="Search setups" :live="live" :shown="shown" />
        <RefreshButton v-else-if="live" class="head-refresh" :live="live" />
      </template>
    </QueueHead>
    <OfflineNote v-if="live" :live="live" class="offline" />

    <ITFilters v-if="!phone" search-label="Search setups" :live="live" />

    <ITQueue
      ref="queue"
      :key="tab"
      :tab="tab"
      :rooms="rooms"
      :actions="true"
      :also-refresh="loadSummary"
      @changed="loadSummary"
      @loaded="onLoaded"
    />
  </div>
</template>

<style scoped src="./listPage.css"></style>
<style scoped src="./it/itPage.css"></style>
