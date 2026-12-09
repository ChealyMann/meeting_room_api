<script setup lang="ts">
// The equipment a room must have (Find a room): a search box for a long list, what is picked as
// tags with × (owner, 20 Nov 2026), then a checkbox per item. In the Equipment chip on a
// computer, in the Filters sheet on a phone.
import { Search, X } from 'lucide-vue-next'
import { computed, ref } from 'vue'

import { SEARCH_FROM } from '../../../components/list/SearchPicker.vue'

const props = defineProps<{ list: { id: number; name: string }[] }>()
const equipment = defineModel<number[]>({ required: true })

const equipmentQuery = ref('')
const shownEquipment = computed(() => {
  const q = equipmentQuery.value.trim().toLowerCase()
  return q ? props.list.filter((e) => e.name.toLowerCase().includes(q)) : props.list
})
const pickedEquipment = computed(() => props.list.filter((e) => equipment.value.includes(e.id)))
function toggleEquipment(id: number, on: boolean) {
  equipment.value = on ? [...equipment.value, id] : equipment.value.filter((x) => x !== id)
}
</script>

<template>
  <span class="box-lbl">The room must have</span>
  <label v-if="list.length >= SEARCH_FROM" class="pl-search">
    <Search :size="16" aria-hidden="true" />
    <input v-model="equipmentQuery" type="search" placeholder="Search equipment" aria-label="Search equipment" />
  </label>
  <p v-if="pickedEquipment.length" class="eq-tags">
    <span v-for="e in pickedEquipment" :key="e.id" class="eq-tag">
      {{ e.name }}<button type="button" :aria-label="`Remove ${e.name}`" @click="toggleEquipment(e.id, false)"><X :size="13" aria-hidden="true" /></button>
    </span>
    <button type="button" class="eq-clear" @click="equipment = []">Clear</button>
  </p>
  <p v-if="!shownEquipment.length" class="eq-none">No equipment matches "{{ equipmentQuery.trim() }}"</p>
  <div class="checks">
    <label v-for="e in shownEquipment" :key="e.id">
      <input type="checkbox" :data-equipment="e.id" :checked="equipment.includes(e.id)" @change="toggleEquipment(e.id, ($event.target as HTMLInputElement).checked)" />
      {{ e.name }}
    </label>
  </div>
</template>

<style scoped>
.box-lbl {
  font-size: 12px;
  font-weight: 500;
  color: var(--color-intaglio);
}
.checks {
  display: grid;
  gap: 2px;
  max-height: 260px;
  overflow: auto;
}
.pl-search {
  display: flex;
  align-items: center;
  gap: 8px;
  height: 38px;
  padding: 0 12px;
  border: 1px solid var(--color-rule-strong);
  border-radius: 10px;
  background: var(--color-sheet);
  color: var(--color-ink-off);
}
.pl-search:focus-within {
  border-color: var(--color-crimson);
  box-shadow: 0 0 0 3px rgba(153, 27, 27, 0.12);
}
.pl-search input {
  flex: 1;
  min-width: 0;
  border: 0;
  outline: 0;
  background: none;
  color: var(--color-ink);
  font: inherit;
  font-size: 13.5px;
}
.eq-tags {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px;
  margin: 0;
}
.eq-tag {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 3px 6px 3px 10px;
  border-radius: 999px;
  background: var(--color-crimson-wash);
  color: var(--color-crimson);
  font-size: 12px;
  font-weight: 500;
}
.eq-tag button {
  display: grid;
  place-items: center;
  padding: 0;
  border: 0;
  background: none;
  color: inherit;
  cursor: pointer;
}
.eq-clear {
  margin-left: auto;
  padding: 2px 4px;
  border: 0;
  background: none;
  color: var(--color-crimson);
  font: inherit;
  font-size: 12.5px;
  font-weight: 500;
  cursor: pointer;
}
.eq-none {
  margin: 0;
  color: var(--color-ink-off);
  font-size: 13px;
}
.checks label {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 6px 4px;
  border-radius: 8px;
  font-size: 13.5px;
  cursor: pointer;
}
.checks input {
  width: 16px;
  height: 16px;
  accent-color: var(--color-crimson-fill);
}
@media (hover: hover) and (pointer: fine) {
  .checks label:hover {
    background: var(--color-field-disabled);
  }
}
</style>
