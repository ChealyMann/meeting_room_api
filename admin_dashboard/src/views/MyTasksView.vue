<script setup lang="ts">
// IT Staff's My tasks (spec 2026-11-05-owner-and-it-pages-design, Part B). Two tabs (owner,
// 3 Dec 2026): To do, the setups assigned to me that are not ready yet, by setup day, where I mark
// a setup ready myself; and Done, my setups made ready or missed, newest first, so I can look back.
// Assigning stays with the IT Lead. The tab and the filters live in the address, like IT setup.
import { computed, onMounted, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'

import { api } from '../api'
import { listAllRooms } from '../api/references'
import type { RoomListItem } from '../api/types'
import OfflineNote from '../components/list/OfflineNote.vue'
import RefreshButton from '../components/list/RefreshButton.vue'
import QueueHead, { type HeadTab } from '../components/QueueHead.vue'
import { usePhnomPenhToday } from '../composables/usePhnomPenhToday'
import { usePhone } from '../composables/usePhone'
import { reportWaiting } from '../composables/useWaitingCounts'
import { myTasksLine, type SetupRow } from '../utils/itQueue'
import ITFilters from './it/ITFilters.vue'
import ITQueue from './it/ITQueue.vue'

type TaskTab = 'todo' | 'done'

const today = usePhnomPenhToday()
const route = useRoute()
const router = useRouter()
const tab = computed<TaskTab>(() => (route.query.tab === 'done' ? 'done' : 'todo'))

// Rooms, loaded once: where each room is (office · building · floor) and its photo.
const rooms = ref<RoomListItem[]>([])
onMounted(async () => {
  try {
    rooms.value = await listAllRooms(api)
  } catch {
    // rows show no place line and the plain tile
  }
})

// To do's line and count come from its own list; Done keeps the last ones known.
const line = ref<string | null>(null)
const todo = ref<number | null>(null)
const tabs = computed<HeadTab[]>(() => [
  { key: 'todo', label: 'To do', count: todo.value },
  { key: 'done', label: 'Done', count: null },
])
// A phone (owner pick A, 21 Dec 2026): the Filter button sits in the tabs' row, and its sheet says
// how many setups the list shows.
const phone = usePhone()
const shown = ref<number | null>(null)
function onLoaded(items: SetupRow[], total: number) {
  shown.value = items.length
  if (tab.value !== 'todo') return
  line.value = myTasksLine(items, today.value)
  todo.value = total
  reportWaiting('my-tasks', total) // the menu agrees
}
/** Another tab: the filters stay; the page and the open setup do not. */
function selectTab(next: string) {
  const query = { ...route.query }
  for (const key of ['tab', 'page', 'id']) delete query[key]
  if (next === 'done') query.tab = 'done'
  void router.replace({ query })
}

// The queue hands up its refresh status for the button and the note.
const queue = ref<InstanceType<typeof ITQueue> | null>(null)
const live = computed(() => queue.value?.live ?? null)
</script>

<template>
  <div class="places-page it-page my-tasks">
    <QueueHead
      title="My tasks"
      :line="tab === 'todo' ? line : 'Setups you made ready, and missed ones, newest first.'"
      :ring="null"
      no-ring
      :tabs="tabs"
      :tab="tab"
      @select="selectTab"
    >
      <template #actions>
        <ITFilters v-if="phone" search-label="Search my setups" :live="live" :shown="shown" />
        <RefreshButton v-else-if="live" class="head-refresh" :live="live" />
      </template>
    </QueueHead>
    <OfflineNote v-if="live" :live="live" class="offline" />

    <ITFilters v-if="!phone" search-label="Search my setups" :live="live" />

    <ITQueue
      ref="queue"
      :key="tab"
      :tab="tab === 'done' ? 'mineDone' : 'mine'"
      :rooms="rooms"
      :actions="true"
      ready-only
      @loaded="onLoaded"
    />
  </div>
</template>

<style scoped src="./listPage.css"></style>
<style scoped src="./it/itPage.css"></style>
