<script setup lang="ts">
// A booking's reference as a small chip under the panel title (owner pick, 21 Dec 2026, head look
// A "Slim"): "NBC" in crimson, the copy icon always shown (no hover on a phone), and a tap copies
// it. The chip is 26px; its tap area is 44px tall.
import { Check, Copy } from 'lucide-vue-next'
import { computed, onBeforeUnmount, ref } from 'vue'

import { useToast } from '../composables/useToast'
import { copyText } from '../utils/copyText'

const props = defineProps<{ value: string }>()

const toast = useToast()
const copied = ref(false)
let timer: ReturnType<typeof setTimeout> | undefined

/** "NBC" and "-26-36583". */
const parts = computed(() => {
  const cut = props.value.search(/[·-]/)
  return cut < 0 ? [props.value, ''] : [props.value.slice(0, cut), props.value.slice(cut)]
})

async function copy() {
  if (!(await copyText(props.value))) {
    toast.show('Could not copy the reference', 'Select it and copy it by hand.')
    return
  }
  toast.show('Reference copied', props.value)
  copied.value = true
  clearTimeout(timer)
  timer = setTimeout(() => (copied.value = false), 1400)
}
onBeforeUnmount(() => clearTimeout(timer))
</script>

<template>
  <button type="button" class="ref-chip" :class="{ copied }" :aria-label="`Copy the reference ${value}`" @click="copy">
    <span class="v"><span class="prefix">{{ parts[0] }}</span>{{ parts[1] }}</span>
    <Check v-if="copied" aria-hidden="true" />
    <Copy v-else aria-hidden="true" />
  </button>
</template>

<style scoped>
.ref-chip {
  position: relative;
  display: inline-flex;
  align-items: center;
  gap: 6px;
  height: 26px;
  padding: 0 8px;
  border: 0;
  border-radius: 7px;
  background: var(--color-field-disabled);
  color: var(--color-intaglio);
  font: inherit;
  font-size: 11.5px;
  font-weight: 500;
  font-variant-numeric: tabular-nums;
  cursor: copy;
  transition:
    background-color 140ms ease,
    color 140ms ease,
    transform 160ms cubic-bezier(0.23, 1, 0.32, 1);
}
/* A 44px tall tap area around the 26px chip. */
.ref-chip::after {
  content: '';
  position: absolute;
  inset: -9px -4px;
}
.prefix {
  font-weight: 600;
  color: var(--color-crimson);
}
.ref-chip svg {
  flex: none;
  width: 12px;
  height: 12px;
  opacity: 0.75;
}
.ref-chip.copied {
  color: var(--color-ok);
}
.ref-chip.copied svg {
  opacity: 1;
}
.ref-chip:active {
  transform: scale(0.96);
}
@media (hover: hover) and (pointer: fine) {
  .ref-chip:hover {
    background: color-mix(in srgb, var(--color-ink) 8%, var(--color-field-disabled));
    color: var(--color-ink);
  }
}
.ref-chip:focus-visible {
  outline: 2px solid var(--color-crimson);
  outline-offset: 2px;
}
@media (prefers-reduced-motion: reduce) {
  .ref-chip {
    transition-duration: 1ms;
  }
}
</style>
