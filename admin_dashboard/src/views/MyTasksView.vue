<script setup lang="ts">
// IT Staff's My tasks (spec 2026-11-05-owner-and-it-pages-design, Part B). Two tabs (owner,
// 3 Dec 2026): To do, the setups assigned to me that are not ready yet, by setup day, where I mark
// a setup ready myself; and Done, my setups made ready or missed, newest first, so I can look back.
// Assigning stays with the IT Lead. The tab and the filters live in the address, like IT setup.
import { X } from 'lucide-vue-next'
import { computed, onMounted, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'

import { api } from '../api'
import { listAllRooms } from '../api/references'
import type { RoomListItem } from '../api/types'
import BaseButton from '../components/base/BaseButton.vue'
import DatePicker from '../components/base/DatePicker.vue'
import ListSearch from '../components/list/ListSearch.vue'
import OfflineNote from '../components/list/OfflineNote.vue'
import RefreshButton from '../components/list/RefreshButton.vue'
import QueueHead, { type HeadTab } from '../components/QueueHead.vue'
import { useListQuery } from '../composables/useListQuery'
import { usePhnomPenhToday } from '../composables/usePhnomPenhToday'
import { reportWaiting } from '../composables/useWaitingCounts'
import { myTasksLine, type SetupRow } from '../utils/itQueue'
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

// The filter bar only: each tab's list (ITQueue) reads the same address keys.
const list = useListQuery({ from: 'string', to: 'string', q: 'string' }, { activeFilter: false })
const f = computed(() => list.filters.value as Record<string, string | undefined>)
const anyFilter = computed(() => Object.keys(list.filters.value).length > 0)
const DAY = /^\d{4}-\d{2}-\d{2}$/
const dayOf = (key: 'from' | 'to') => {
  const value = f.value[key]
  return typeof value === 'string' && DAY.test(value) ? value : null
}

// To do's line and count come from its own list; Done keeps the last ones known.
const line = ref<string | null>(null)
const todo = ref<number | null>(null)
const tabs = computed<HeadTab[]>(() => [
  { key: 'todo', label: 'To do', count: todo.value },
  { key: 'done', label: 'Done', count: null },
])
function onLoaded(items: SetupRow[], total: number) {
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
  <div class="places-page my-tasks">
    <QueueHead
      title="My tasks"
      :line="tab === 'todo' ? line : 'Setups you made ready, and missed ones, newest first.'"
      :ring="null"
      no-ring
      :tabs="tabs"
      :tab="tab"
      @select="selectTab"
    >
      <template #actions><RefreshButton v-if="live" :live="live" /></template>
    </QueueHead>
    <OfflineNote v-if="live" :live="live" class="offline" />

    <div class="filters" role="search">
      <ListSearch
        :value="f.q ?? ''"
        label="Search my setups"
        placeholder="Search title or reference"
        @search="list.set({ q: $event })"
      />
      <div class="day">
        <span class="label" aria-hidden="true">From</span>
        <DatePicker
          id="filter-from"
          label="From"
          placeholder="Any day"
          clearable
          :max="dayOf('to')"
          :model-value="dayOf('from')"
          @update:model-value="list.set({ from: $event })"
        />
      </div>
      <div class="day">
        <span class="label" aria-hidden="true">To</span>
        <DatePicker
          id="filter-to"
          label="To"
          placeholder="Any day"
          clearable
          :min="dayOf('from')"
          :model-value="dayOf('to')"
          @update:model-value="list.set({ to: $event })"
        />
      </div>
      <BaseButton v-if="anyFilter" variant="quiet" class="clear-filters" @click="list.reset()">
        <X aria-hidden="true" />
        Clear filters
      </BaseButton>
    </div>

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

<style scoped>
.offline {
  margin: 16px 0 0;
}
.day {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  font-size: 12.5px;
  color: var(--color-ink-off);
}
.day .date-picker {
  width: 164px;
}
.clear-filters {
  color: var(--color-crimson);
}
</style>
