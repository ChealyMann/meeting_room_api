<script setup lang="ts">
// A phone's bottom sheet (DESIGN.md "Phone"): docked to the sides and the bottom, only its top
// corners round, a grab bar, a title with a round ×, the content, and a foot clear of the home
// bar. It slides up in --duration-sheet-in and back down in --duration-sheet-out on the drawer
// curve; the layer behind only fades (no blur). Escape, the ×, or a tap on the layer closes it;
// Tab stays inside, and the button that opened it gets the focus back.
import { X } from 'lucide-vue-next'
import { nextTick, onBeforeUnmount, ref, useId, watch } from 'vue'

const props = defineProps<{ open: boolean; title: string }>()
const emit = defineEmits<{ close: [] }>()

const titleId = useId()
const sheet = ref<HTMLElement | null>(null)
let opener: HTMLElement | null = null

// Capture phase, so Escape closes only this sheet (a list open inside it uses its own Escape
// first and marks it used).
function onKey(event: KeyboardEvent) {
  if (event.key === 'Escape' && !event.defaultPrevented) {
    event.preventDefault()
    emit('close')
    return
  }
  if (event.key !== 'Tab' || !sheet.value) return
  const stops = [...sheet.value.querySelectorAll<HTMLElement>('input:not([disabled]), textarea, button:not([disabled])')]
  const first = stops[0]
  const last = stops[stops.length - 1]
  if (!first || !last) return
  if (event.shiftKey && document.activeElement === first) {
    event.preventDefault()
    last.focus()
  } else if (!event.shiftKey && document.activeElement === last) {
    event.preventDefault()
    first.focus()
  }
}

watch(
  () => props.open,
  async (now) => {
    if (now) {
      opener = document.activeElement instanceof HTMLElement ? document.activeElement : null
      document.addEventListener('keydown', onKey)
      await nextTick()
      // Without scrolling: the sheet starts below the screen, and a focus that scrolls to meet
      // it cancels the slide (DESIGN.md "Phone").
      sheet.value?.querySelector<HTMLElement>('.sheet-close')?.focus({ preventScroll: true })
    } else {
      document.removeEventListener('keydown', onKey)
      if (opener?.isConnected) opener.focus({ preventScroll: true })
      opener = null
    }
  },
  { immediate: true },
)
onBeforeUnmount(() => document.removeEventListener('keydown', onKey))
</script>

<template>
  <Teleport to="body">
    <Transition name="sheet" :duration="{ enter: 320, leave: 240 }">
      <div v-if="open" class="sheet-layer">
        <div class="sheet-dim" aria-hidden="true" @click="emit('close')" />
        <section ref="sheet" class="bottom-sheet" role="dialog" aria-modal="true" :aria-labelledby="titleId">
          <span class="sheet-grab" aria-hidden="true" />
          <header class="sheet-head">
            <h2 :id="titleId">{{ title }}</h2>
            <button type="button" class="sheet-close" aria-label="Close" @click="emit('close')"><X aria-hidden="true" /></button>
          </header>
          <div class="sheet-body">
            <slot />
          </div>
          <footer v-if="$slots.foot" class="sheet-foot">
            <slot name="foot" />
          </footer>
        </section>
      </div>
    </Transition>
  </Teleport>
</template>

<style scoped>
.sheet-layer {
  position: fixed;
  inset: 0;
  z-index: 70;
  display: flex;
  flex-direction: column;
  justify-content: flex-end;
  /* Never a scrollbar here while the sheet slides up (it would shift the page sideways). */
  overflow: hidden;
}
.sheet-dim {
  position: absolute;
  inset: 0;
  background: rgba(30, 10, 8, 0.32);
  animation: sheet-dim-in 240ms ease backwards;
}
/* No fill after the slide: a transform left on the sheet would hold the lists that open inside
   it (they are fixed to the window). */
.bottom-sheet {
  position: relative;
  display: flex;
  flex-direction: column;
  max-height: calc(100dvh - 40px);
  border-radius: var(--radius-sheet) var(--radius-sheet) 0 0;
  background: var(--color-sheet);
  box-shadow: var(--shadow-sheet);
  animation: sheet-in var(--duration-sheet-in) var(--ease-drawer) backwards;
}
.sheet-grab {
  flex: none;
  width: 36px;
  height: 5px;
  margin: 8px auto 0;
  border-radius: 3px;
  background: var(--color-rule-strong);
}
.sheet-head {
  display: flex;
  flex: none;
  align-items: center;
  gap: 12px;
  padding: 12px 20px 4px;
}
.sheet-head h2 {
  flex: 1;
  margin: 0;
  font-size: 17px;
  font-weight: 600;
}
.sheet-close {
  display: grid;
  flex: none;
  place-items: center;
  width: 36px;
  height: 36px;
  padding: 0;
  border: 0;
  border-radius: 50%;
  background: var(--color-field-disabled);
  color: var(--color-intaglio);
  cursor: pointer;
  transition: transform 160ms var(--ease-out-quint);
}
.sheet-close:active {
  transform: scale(0.94);
}
.sheet-close svg {
  width: 18px;
  height: 18px;
}
.sheet-body {
  flex: 1 1 auto;
  min-height: 0;
  overflow: auto;
  overscroll-behavior: contain;
  padding: 14px 20px 20px;
}
.sheet-foot {
  display: flex;
  flex: none;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 14px 20px max(14px, env(safe-area-inset-bottom));
  border-top: 1px solid var(--color-rule);
}
/* Going out: back down the way it came, a little faster; the layer fades with it. */
.sheet-leave-active .bottom-sheet {
  animation: sheet-out var(--duration-sheet-out) var(--ease-drawer) forwards;
}
.sheet-leave-active .sheet-dim {
  animation: sheet-dim-out var(--duration-sheet-out) ease forwards;
}
@keyframes sheet-in {
  from {
    transform: translateY(100%);
  }
}
@keyframes sheet-out {
  to {
    transform: translateY(100%);
  }
}
@keyframes sheet-dim-in {
  from {
    opacity: 0;
  }
}
@keyframes sheet-dim-out {
  to {
    opacity: 0;
  }
}
</style>
