<script setup lang="ts">
// The steps of a booking with their names (owner pick, 21 Dec 2026, look A "Ticket"; it replaces
// the thin bar of 16 Nov): one circle per step joined by a line, each with its name under it.
// Done is a filled green circle with a check, the step waiting is a dashed amber ring with a clock
// (a wrench for IT setup), a stop is a filled crimson circle with an x, and a step to come is an
// empty ring with its number. The same steps under the ticket in every booking panel.
import { Check, Clock, Wrench, X } from 'lucide-vue-next'

import type { ProcessStep } from '../utils/bookingHistory'

defineProps<{ steps: ProcessStep[] }>()

const SPOKEN = { done: 'done', stop: 'stopped here', now: 'now', todo: 'not yet' } as const
</script>

<template>
  <ol class="step-progress" aria-label="Steps">
    <li v-for="(s, i) in steps" :key="i" :class="s.state">
      <span class="c" aria-hidden="true">
        <Check v-if="s.state === 'done'" />
        <X v-else-if="s.state === 'stop'" />
        <Wrench v-else-if="s.state === 'now' && s.label === 'IT setup'" />
        <Clock v-else-if="s.state === 'now'" />
        <span v-else class="n">{{ i + 1 }}</span>
      </span>
      <span class="name">{{ s.label }}</span>
      <span class="sr-only">, {{ SPOKEN[s.state] }}</span>
    </li>
  </ol>
</template>

<style scoped>
.step-progress {
  display: flex;
  margin: 0;
  padding: 0;
  list-style: none;
}
li {
  position: relative;
  display: grid;
  flex: 1;
  align-content: start;
  justify-items: center;
  gap: 6px;
  min-width: 0;
  padding: 0 3px;
  font-size: 11.5px;
  line-height: 1.25;
  text-align: center;
  color: var(--color-intaglio);
}
/* The line from the step before into this one: green once the step before is done. */
li::before {
  content: '';
  position: absolute;
  top: 13px;
  right: 50%;
  width: 100%;
  height: 2px;
  background: var(--color-rule-strong);
}
li:first-child::before {
  display: none;
}
li.done::before,
li.now::before,
li.stop::before {
  background: var(--color-ok);
}
.c {
  position: relative;
  z-index: 1;
  display: grid;
  place-items: center;
  width: 28px;
  height: 28px;
  box-sizing: border-box;
  border: 1.5px solid var(--color-rule-strong);
  border-radius: 50%;
  background: var(--color-sheet);
  color: var(--color-ink-off);
}
.c svg {
  width: 14px;
  height: 14px;
  stroke-width: 2.5;
}
.n {
  font-size: 11px;
  font-weight: 600;
  font-variant-numeric: tabular-nums;
}
.done .c {
  border-color: var(--color-ok);
  background: var(--color-ok);
  color: var(--color-sheet);
}
.now .c {
  border: 1.5px dashed var(--color-warn);
  color: var(--color-warn);
}
.stop .c {
  border-color: var(--color-crimson);
  background: var(--color-crimson);
  color: var(--color-sheet);
}
.done {
  color: var(--color-ink);
}
.now {
  color: var(--color-warn);
  font-weight: 500;
}
.stop {
  color: var(--color-crimson);
  font-weight: 500;
}
/* Names break only between words ("Room / owner"), never inside one ("Confirm / ed"). A word a
   little wider than its step stays centred under its circle. */
.name {
  overflow-wrap: normal;
  word-break: normal;
}
@media (max-width: 360px) {
  li {
    padding: 0 1px;
    font-size: 10.5px;
  }
}
.sr-only {
  position: absolute;
  width: 1px;
  height: 1px;
  overflow: hidden;
  clip-path: inset(50%);
  white-space: nowrap;
}
</style>
