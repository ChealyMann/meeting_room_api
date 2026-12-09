<script setup lang="ts">
// How many people (Find a room): a − / + stepper and quick picks. In the People chip on a
// computer, in the Filters sheet on a phone. Two or more roots, so the chip's box lays them out.
const people = defineModel<number>({ required: true })
const PEOPLE = [2, 4, 8, 12, 20, 50, 100]
</script>

<template>
  <span class="box-lbl">How many people?</span>
  <div class="stepper">
    <button type="button" aria-label="Fewer people" :disabled="!people" @click="people = Math.max(0, people - 1)">−</button>
    <output aria-live="polite">{{ people || 'Any' }}</output>
    <button type="button" aria-label="More people" @click="people += 1">+</button>
  </div>
  <div class="quick">
    <button v-for="n in PEOPLE" :key="n" type="button" :data-people="n" :class="{ on: people === n }" @click="people = n">{{ n }}+</button>
  </div>
</template>

<style scoped>
.box-lbl {
  font-size: 12px;
  font-weight: 500;
  color: var(--color-intaglio);
}
.stepper {
  display: inline-flex;
  align-items: center;
  gap: 4px;
}
.stepper button {
  width: 36px;
  height: 36px;
  border: 1px solid var(--color-rule-strong);
  border-radius: 10px;
  background: var(--color-sheet);
  color: var(--color-ink);
  font: inherit;
  font-size: 16px;
  cursor: pointer;
  user-select: none;
}
.stepper button:disabled {
  opacity: 0.45;
  cursor: default;
}
.stepper output {
  min-width: 48px;
  font-size: 16px;
  font-weight: 600;
  text-align: center;
}
.quick {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}
.quick button {
  padding: 5px 12px;
  border: 1px solid var(--color-rule-strong);
  border-radius: 999px;
  background: var(--color-sheet);
  color: var(--color-ink);
  font: inherit;
  font-size: 12.5px;
  cursor: pointer;
}
.quick button.on {
  border-color: var(--color-crimson-fill);
  background: var(--color-crimson-fill);
  color: #fff;
}
</style>
