<script setup lang="ts">
// The filter bar of IT setup and My tasks: search, the setup day range (From, To) and Clear
// filters, kept in the address (`q`, `from`, `to`) and read by each tab's list (ITQueue).
// On a phone (owner pick, 7 Dec 2026: look A "Compact rows") it is one row: the search, a
// calendar button that opens the two days under it, and the refresh button.
import { CalendarDays, X } from 'lucide-vue-next'
import { computed, ref } from 'vue'

import BaseButton from '../../components/base/BaseButton.vue'
import DatePicker from '../../components/base/DatePicker.vue'
import ListSearch from '../../components/list/ListSearch.vue'
import RefreshButton from '../../components/list/RefreshButton.vue'
import { useListQuery } from '../../composables/useListQuery'
import { useMediaQuery } from '../../composables/useMediaQuery'
import type { LiveRefresh } from '../../composables/useLiveRefresh'

defineProps<{
  /** The search box's spoken name: "Search setups". */
  searchLabel: string
  /** The list's refresh status: on a phone the refresh button sits in this row. */
  live: LiveRefresh | null
}>()

const list = useListQuery({ from: 'string', to: 'string', q: 'string' }, { activeFilter: false })
const f = computed(() => list.filters.value as Record<string, string | undefined>)
const anyFilter = computed(() => Object.keys(list.filters.value).length > 0)
const DAY = /^\d{4}-\d{2}-\d{2}$/
const dayOf = (key: 'from' | 'to') => {
  const value = f.value[key]
  return typeof value === 'string' && DAY.test(value) ? value : null
}
/** A day is picked: the phone's calendar button is marked. */
const anyDay = computed(() => !!(dayOf('from') || dayOf('to')))

const phone = useMediaQuery('(max-width: 760px)')
/** The phone's days row: open on press, and open at once when a day is already picked. */
const daysOpen = ref(anyDay.value)
const showDays = computed(() => !phone.value || daysOpen.value)
</script>

<template>
  <div class="filters" :class="{ phone }" role="search">
    <ListSearch :value="f.q ?? ''" :label="searchLabel" placeholder="Search title or reference" @search="list.set({ q: $event })" />
    <template v-if="phone">
      <button
        type="button"
        class="btn days-button"
        :class="{ on: anyDay }"
        :aria-label="anyDay ? 'Pick days (a day is picked)' : 'Pick days'"
        :aria-expanded="daysOpen"
        aria-controls="it-days"
        @click="daysOpen = !daysOpen"
      >
        <CalendarDays aria-hidden="true" />
      </button>
      <RefreshButton v-if="live" :live="live" />
    </template>
    <div v-if="showDays" id="it-days" class="days">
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
  </div>
</template>

<style scoped>
.filters {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
  margin: 20px 0 16px;
}
/* A computer: the days sit in the row itself, as before. */
.days {
  display: contents;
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

/* A phone: one row (search, days, refresh) with 44px targets; the days open under it. */
.filters.phone {
  flex-wrap: wrap;
  margin: 14px 0 10px;
}
.phone :deep(.search) {
  flex: 1 1 0;
  min-width: 0;
  max-width: none;
}
.phone :deep(.search .input) {
  height: 44px;
  border-radius: 10px;
}
.phone .days-button,
.phone :deep(.refresh) {
  flex: none;
  width: 44px;
  height: 44px;
  padding: 0;
  border-radius: 10px;
  color: var(--color-intaglio);
}
.phone .days-button svg,
.phone :deep(.refresh svg) {
  width: 18px;
  height: 18px;
}
.days-button.on {
  border-color: var(--color-crimson);
  background: var(--color-crimson-wash);
  color: var(--color-crimson);
}
.phone .days {
  display: grid;
  flex-basis: 100%;
  grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
  gap: 8px;
}
.phone .day {
  display: grid;
  gap: 4px;
}
.phone .day .date-picker {
  width: auto;
}
.phone .clear-filters {
  grid-column: 1 / -1;
  justify-self: start;
}
</style>
