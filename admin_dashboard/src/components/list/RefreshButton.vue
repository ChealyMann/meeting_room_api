<script lang="ts">
/** "just now", "42 s ago", "3 min ago", "2 h ago". */
export function updatedAgo(lastOk: number, now: number): string {
  const s = Math.max(0, Math.round((now - lastOk) / 1000))
  if (s < 10) return 'just now'
  if (s < 60) return `${s} s ago`
  if (s < 3600) return `${Math.floor(s / 60)} min ago`
  return `${Math.floor(s / 3600)} h ago`
}
</script>

<script setup lang="ts">
// The refresh button (owner pick, 12 Nov 2026: option 2): a square icon button beside the page's
// main button. It refreshes now, turns while it works, and says on hover when the data last
// loaded. Amber when the server cannot be reached (OfflineNote says it in words).
import { RotateCw } from 'lucide-vue-next'
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'

import type { LiveRefresh } from '../../composables/useLiveRefresh'

const props = defineProps<{
  live: LiveRefresh
  /** A phone's filter row (DESIGN.md "Phone"): on a phone a round 44px button. */
  pill?: boolean
}>()

// The hover text follows the clock (every second, for the "too many requests" count down).
const now = ref(Date.now())
let tick: ReturnType<typeof setInterval> | undefined
onMounted(() => (tick = setInterval(() => (now.value = Date.now()), 1_000)))
onBeforeUnmount(() => clearInterval(tick))

const waitLeft = computed(() => Math.max(0, Math.ceil((props.live.waitUntil.value - now.value) / 1000)))
const title = computed(() => {
  if (waitLeft.value) return `Too many requests · Wait ${waitLeft.value} s`
  if (props.live.failing.value) return "Can't reach the server · Try again"
  return `Updated ${updatedAgo(props.live.lastOk.value, now.value)} · Refresh`
})
// The turn (Emil Kowalski's motion rules): only when someone presses the button — the quiet
// refresh every 15 s stays still. One full turn plays even when the reload is instant, so the
// press is seen to work; a slow reload keeps turning, and it stops only at the end of a turn.
// The first turn sets off and settles (ease-in-out); the turns after it are steady (linear), so a
// slow reload on a phone does not pulse, slowing to a stop each turn (animation review, 7 Dec 2026).
const turning = ref(false)
const looping = ref(false)
const reducedMotion = () => !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
function stop() {
  turning.value = false
  looping.value = false
}
function refresh() {
  now.value = Date.now()
  looping.value = false
  turning.value = true
  void props.live.run()
}
/** The first turn ended: stop, or keep turning while the reload works. */
function firstTurnEnd() {
  if (!turning.value) return
  if (props.live.refreshing.value) looping.value = true
  else stop()
}
/** A steady turn ended: stop once the reload is done, never mid-turn. */
function loopTurnEnd() {
  if (!props.live.refreshing.value) stop()
}
// Reduced motion plays each animation once (styles/main.css), so no turn ends after the first:
// stop when the reload is done.
watch(
  () => props.live.refreshing.value,
  (busy) => {
    if (!busy && looping.value && reducedMotion()) stop()
  },
)
</script>

<template>
  <button
    type="button"
    class="btn refresh"
    :class="{ turning, looping, off: live.failing.value, pill }"
    aria-label="Refresh"
    :title="title"
    :aria-busy="live.refreshing.value || undefined"
    @click="refresh"
  >
    <RotateCw aria-hidden="true" @animationend="firstTurnEnd" @animationiteration="loopTurnEnd" />
  </button>
</template>

<style scoped>
.refresh {
  width: 36px;
  padding: 0;
  color: var(--color-intaglio);
  transition:
    border-color 160ms ease,
    color 160ms ease,
    transform 160ms var(--ease-out-quint);
}
/* Pressed: it gives a little, like every pressable thing here. */
.refresh:active {
  transform: scale(0.97);
}
.refresh svg {
  width: 16px;
  height: 16px;
}
/* One smooth turn per press (ease-in-out: it sets off and settles)... */
.refresh.turning svg {
  animation: turn 600ms cubic-bezier(0.65, 0, 0.35, 1);
}
/* ...and a slow reload keeps going with steady turns (constant motion is linear). */
.refresh.turning.looping svg {
  animation: turn-loop 600ms linear infinite;
}
.refresh.off {
  border-color: var(--color-warn);
  color: var(--color-warn);
}
/* A phone's filter row (DESIGN.md "Phone"): a round 44px button, its icon a little bigger. */
@media (max-width: 760px) {
  .refresh.pill {
    width: var(--size-touch);
    padding: 0;
  }
  .refresh.pill svg {
    width: 18px;
    height: 18px;
  }
}
@keyframes turn {
  to {
    transform: rotate(360deg);
  }
}
@keyframes turn-loop {
  to {
    transform: rotate(360deg);
  }
}
@media (hover: hover) and (pointer: fine) {
  .refresh:hover {
    color: var(--color-ink);
  }
}
/* Reduced motion: no turning; the icon fades softly instead (same timing, same stop). */
@keyframes fade {
  50% {
    opacity: 0.35;
  }
}
@media (prefers-reduced-motion: reduce) {
  .refresh.turning svg,
  .refresh.turning.looping svg {
    animation-name: fade;
    animation-timing-function: ease;
  }
}
</style>
