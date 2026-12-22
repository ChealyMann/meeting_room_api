<script setup lang="ts">
// The filter bar of IT setup and My tasks: search, the setup day range (From, To) and Clear
// filters, kept in the address (`q`, `from`, `to`) and read by each tab's list (ITQueue).
// On a phone (owner pick A, 21 Dec 2026: "one line", as My bookings) the page puts this in the tabs'
// row: one round Filter button at the right of the tabs, with a crimson count of what is set. It
// opens a bottom sheet with the search and the two days. No refresh button in the row: the list
// reloads by itself every 15 s, and the sheet has the refresh.
import { SlidersHorizontal, X } from 'lucide-vue-next'
import { computed, ref } from 'vue'

import BaseButton from '../../components/base/BaseButton.vue'
import BottomSheet from '../../components/base/BottomSheet.vue'
import DatePicker from '../../components/base/DatePicker.vue'
import ListSearch from '../../components/list/ListSearch.vue'
import RefreshButton from '../../components/list/RefreshButton.vue'
import { useListQuery } from '../../composables/useListQuery'
import { usePhone } from '../../composables/usePhone'
import type { LiveRefresh } from '../../composables/useLiveRefresh'

const props = defineProps<{
  /** The search box's spoken name: "Search setups". */
  searchLabel: string
  /** The list's refresh status: on a phone the refresh button is in the sheet. */
  live: LiveRefresh | null
  /** How many setups the list shows, for the sheet's "Show 3 setups"; null while loading. */
  shown?: number | null
}>()

const list = useListQuery({ from: 'string', to: 'string', q: 'string' }, { activeFilter: false })
const f = computed(() => list.filters.value as Record<string, string | undefined>)
const anyFilter = computed(() => Object.keys(list.filters.value).length > 0)
const DAY = /^\d{4}-\d{2}-\d{2}$/
const dayOf = (key: 'from' | 'to') => {
  const value = f.value[key]
  return typeof value === 'string' && DAY.test(value) ? value : null
}
/** What is set, for the Filter button's count: the search, and the days (one for both). */
const setCount = computed(() => Number(!!f.value.q) + Number(!!(dayOf('from') || dayOf('to'))))

const phone = usePhone()
const sheet = ref(false)
const showLabel = computed(() => {
  const n = props.shown
  if (n === null || n === undefined) return 'Show setups'
  return n === 1 ? 'Show 1 setup' : `Show ${n} setups`
})
</script>

<template>
  <template v-if="phone">
    <button
      type="button"
      class="btn pill filters-btn"
      :class="{ on: setCount > 0 }"
      :aria-label="setCount ? `Filters, ${setCount} set` : 'Filters'"
      aria-haspopup="dialog"
      @click="sheet = true"
    >
      <SlidersHorizontal aria-hidden="true" /><span v-if="setCount" class="badge" aria-hidden="true">{{ setCount }}</span>
    </button>
    <BottomSheet :open="sheet" title="Filters" @close="sheet = false">
      <div class="sheet-groups">
        <div class="sheet-group" role="search">
          <span class="box-lbl" aria-hidden="true">Search</span>
          <ListSearch :value="f.q ?? ''" :label="searchLabel" placeholder="Title or reference" pill @search="list.set({ q: $event })" />
        </div>
        <div class="sheet-group">
          <span class="box-lbl" aria-hidden="true">Setup day</span>
          <div class="sheet-days">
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
          </div>
        </div>
        <div v-if="live" class="sheet-refresh">
          <span>The list updates by itself.</span>
          <RefreshButton :live="live" pill />
        </div>
      </div>
      <template #foot>
        <button type="button" class="sheet-clear" :disabled="!anyFilter" @click="list.reset()">Clear</button>
        <button type="button" class="btn primary sheet-show" @click="sheet = false">{{ showLabel }}</button>
      </template>
    </BottomSheet>
  </template>
  <div v-else class="filters" role="search">
    <ListSearch :value="f.q ?? ''" :label="searchLabel" placeholder="Search title or reference" pill @search="list.set({ q: $event })" />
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
</template>

<style scoped>
.filters {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
  margin: 20px 0 16px;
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

/* A phone: the round Filter button at the right of the tabs (the page's tab row, itPage.css). */
.filters-btn {
  position: relative;
  flex: none;
  width: var(--size-touch);
  padding: 0;
}
.filters-btn svg {
  width: 18px;
  height: 18px;
}
.badge {
  position: absolute;
  top: -3px;
  right: -3px;
  min-width: 18px;
  height: 18px;
  padding: 0 5px;
  box-sizing: border-box;
  border-radius: 9px;
  background: var(--color-crimson-fill);
  color: #fff;
  font-size: 11px;
  font-weight: 600;
  line-height: 18px;
  text-align: center;
}
/* The sheet: Search, then the two days side by side, then the refresh. */
.sheet-groups {
  display: grid;
  gap: 22px;
}
.sheet-group {
  display: grid;
  gap: 10px;
}
.box-lbl {
  color: var(--color-ink);
  font-size: 13px;
  font-weight: 600;
}
.sheet-days {
  display: grid;
  grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
  gap: 8px;
}
.sheet-days .day {
  display: grid;
  gap: 4px;
}
.sheet-days .day .date-picker {
  width: auto;
}
.sheet-refresh {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding-top: 14px;
  border-top: 1px solid var(--color-rule);
  color: var(--color-intaglio);
  font-size: 13.5px;
}
.sheet-clear {
  height: 44px;
  padding: 0 4px;
  border: 0;
  background: none;
  color: var(--color-intaglio);
  font: inherit;
  font-size: 14px;
  text-decoration: underline;
  text-underline-offset: 3px;
  cursor: pointer;
  touch-action: manipulation;
}
.sheet-clear:disabled {
  opacity: 0.45;
  cursor: default;
}
.sheet-show {
  height: 48px;
  padding: 0 24px;
  border-radius: 24px;
  font-size: 14.5px;
}
/* A narrow phone (under 360px): a 40px button, so it fits beside the three tabs. */
@media (max-width: 359px) {
  .filters-btn {
    width: 40px;
    height: 40px;
  }
}
</style>
