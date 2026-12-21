<script setup lang="ts">
// Create, edit and detail open here, over the list (DSH-G03, DESIGN.md "Side Panel").
// The list stays visible beside it; Escape and the scrim close it.
import { X } from 'lucide-vue-next'
import { computed, nextTick, onBeforeUnmount, onUnmounted, ref, useId, watch } from 'vue'

import { useConfirm } from '../../composables/useConfirm'
import RefChip from '../RefChip.vue'
import { noteLeaving, panelIn, panelOut, scrimIn, scrimOut, slideOutRemoved } from './panelMotion'

const props = defineProps<{
  open: boolean
  title: string
  subtitle?: string
  serial?: string
  /** A booking's head (owner pick, 21 Dec 2026, look A "Slim"): the serial is a chip under the
   *  title that copies it, and the photo, title and X sit on one centre line. */
  copySerial?: boolean
}>()
/** `opened`: the slide in has ended, so heavy content can be drawn without stopping it. */
const emit = defineEmits<{ close: []; opened: [] }>()

// A serial's prefix is crimson: "RM" in "RM·0058", "NBC" in a booking's "NBC-26-48213".
const serialParts = computed<[string, string] | null>(() => {
  const serial = props.serial
  if (!serial) return null
  const cut = serial.search(/[·-]/)
  return cut < 0 ? [serial, ''] : [serial.slice(0, cut), serial.slice(cut)]
})

const titleId = useId()
const panel = ref<HTMLElement | null>(null)
const scrim = ref<HTMLElement | null>(null)
let opener: HTMLElement | null = null

const FIELDS = 'input:not([type="hidden"]):not([disabled]), select:not([disabled]), textarea:not([disabled])'

/** The first field that needs attention, else the first field, else the close button. */
function focusFirst(scroll = true) {
  const root = panel.value
  if (!root) return
  const target =
    root.querySelector<HTMLElement>('.panel-body [aria-invalid="true"]') ??
    root.querySelector<HTMLElement>(`.panel-body :is(${FIELDS})`) ??
    root.querySelector<HTMLElement>('button[aria-label="Close"]')
  // On opening, without scrolling: the panel starts off screen and slides in, and a focus that
  // scrolls to meet it (Safari pans the page) fights the slide (owner, 7 Dec 2026, as with the
  // Assign sheet). A form jumping to a field with an error still scrolls to it.
  target?.focus({ preventScroll: !scroll })
}

const { current: openQuestion } = useConfirm()

// Escape while a confirm question is open answers that question only (ConfirmHost), not the panel.
function onKey(event: KeyboardEvent) {
  if (event.key === 'Escape' && !openQuestion.value && !event.defaultPrevented) emit('close')
}

watch(
  () => props.open,
  async (open) => {
    if (open) {
      opener = document.activeElement instanceof HTMLElement ? document.activeElement : null
      document.addEventListener('keydown', onKey)
      await nextTick()
      focusFirst(false)
      // No slide running (no animation support, a test, a panel that took an open one's place):
      // it is open already. Otherwise the Transition's after-enter says so when the slide ends.
      const el = panel.value
      if (!el || typeof el.getAnimations !== 'function' || !el.getAnimations().some((a) => a.playState === 'running')) emit('opened')
    } else {
      document.removeEventListener('keydown', onKey)
      opener?.focus()
      opener = null
    }
  },
  { immediate: true },
)

// The app removes panels with v-if instead of setting open=false: give focus back then too,
// and slide out (or hand over to the panel that replaces this one, see panelMotion.ts).
let leaving: { panel: HTMLElement | null; scrim: HTMLElement | null } | null = null
onBeforeUnmount(() => {
  document.removeEventListener('keydown', onKey)
  if (props.open && opener?.isConnected) opener.focus()
  if (props.open) {
    leaving = { panel: panel.value, scrim: scrim.value }
    noteLeaving(panel.value, scrim.value)
  }
})
onUnmounted(() => {
  if (leaving) slideOutRemoved(leaving.panel, leaving.scrim)
})

defineExpose({ focusFirst })
</script>

<template>
  <Teleport to="body">
    <Transition appear :css="false" @enter="scrimIn" @leave="scrimOut">
      <div v-if="open" ref="scrim" class="scrim" aria-hidden="true" @click="emit('close')" />
    </Transition>
    <Transition appear :css="false" @enter="panelIn" @after-enter="emit('opened')" @leave="panelOut">
      <aside
        v-if="open"
        ref="panel"
        class="panel"
        role="dialog"
        aria-modal="false"
        :aria-labelledby="titleId"
      >
        <!-- With a cover (a booking's room photo) the title sits on the photo, white on a soft
             shade, and the X floats at its top right. -->
        <div v-if="$slots.cover" class="panel-cover">
          <slot name="cover" />
        </div>
        <header class="panel-head" :class="{ 'on-cover': $slots.cover, slim: copySerial }">
          <slot name="lead" />
          <div class="titles">
            <h2 :id="titleId">{{ title }}</h2>
            <RefChip v-if="copySerial && serial" :value="serial" class="ref" />
            <span v-else-if="subtitle || serial" class="subtitle">
              <template v-if="subtitle">{{ subtitle }}</template>
              <template v-if="subtitle && serial"> · </template>
              <span v-if="serialParts" class="serial">
                <span class="prefix">{{ serialParts[0] }}</span>{{ serialParts[1] }}
              </span>
            </span>
          </div>
          <div class="head-actions">
            <slot name="actions" />
            <button type="button" class="icon-btn" aria-label="Close" @click="emit('close')">
              <X aria-hidden="true" />
            </button>
          </div>
        </header>
        <div class="panel-body">
          <slot />
        </div>
        <footer v-if="$slots.foot" class="panel-foot">
          <slot name="foot" />
        </footer>
      </aside>
    </Transition>
  </Teleport>
</template>

<style scoped>
.scrim {
  position: fixed;
  inset: 0;
  z-index: 35;
  background: var(--color-scrim);
}
.panel {
  /* The side space of the head, body and foot; what reaches the panel's edges (a booking's band,
     its tabs) uses it too. 20px; on a phone the thin 12px (DESIGN.md "Phone"). */
  --panel-pad: 20px;
  position: fixed;
  top: 0;
  right: 0;
  bottom: 0;
  z-index: 36;
  display: flex;
  flex-direction: column;
  width: 440px;
  max-width: 100%;
  border-left: 1px solid var(--color-rule);
  background: var(--color-sheet);
  box-shadow: var(--shadow-panel);
  /* No will-change: transform here: it would make the pickers inside (fixed to the window) fix
     to the panel instead, in the wrong place. */
}
.panel-head {
  display: flex;
  align-items: flex-start;
  gap: 12px;
  padding: 16px 12px 16px var(--panel-pad);
  border-bottom: 1px solid var(--color-rule);
}
.titles {
  min-width: 0;
}
/* The serial ends the second line: "Head Office · OF·0003". */
.subtitle .serial {
  font-size: 11.5px;
}
h2 {
  margin: 0;
  font-size: 17px;
  font-weight: 600;
  line-height: 1.35;
}
.subtitle {
  display: block;
  font-size: 12.5px;
  color: var(--color-intaglio);
}
/* A booking: the photo, the title over its reference chip, and X on one centre line. */
.panel-head.slim {
  align-items: center;
  padding-block: 12px;
}
.slim .titles {
  flex: 1;
  display: grid;
  justify-items: start;
  gap: 6px;
}
.slim h2 {
  font-size: 16.5px;
  line-height: 1.28;
  text-wrap: balance;
}
.slim .head-actions {
  align-self: center;
}
.slim .icon-btn {
  transition:
    background-color 140ms ease,
    color 140ms ease,
    transform 160ms cubic-bezier(0.23, 1, 0.32, 1);
}
.slim .icon-btn:active {
  transform: scale(0.92);
}
/* Small buttons beside the X (e.g. a booking's calendar file), then the X itself. */
.head-actions {
  display: flex;
  flex: none;
  gap: 2px;
  margin-left: auto;
}
.panel-cover {
  position: relative;
  flex: none;
  height: 210px;
  overflow: hidden;
  background: var(--color-paper);
}
.panel-cover :deep(img),
.panel-cover :deep(.room-photo) {
  width: 100%;
  height: 100%;
  object-fit: cover;
}
.panel-cover::after {
  content: '';
  position: absolute;
  inset: 0;
  background: linear-gradient(180deg, rgba(10, 6, 4, 0.32) 0%, rgba(10, 6, 4, 0) 34%, rgba(10, 6, 4, 0.74) 100%);
  pointer-events: none;
}
/* The head lies over the cover's lower part; the photo is 210px tall. */
.panel-head.on-cover {
  position: absolute;
  top: 0;
  left: 0;
  right: 0;
  height: 210px;
  flex-direction: column;
  justify-content: flex-end;
  gap: 6px;
  padding: 16px var(--panel-pad);
  border-bottom: 0;
  color: #fff;
  pointer-events: none;
}
.on-cover > * {
  pointer-events: auto;
}
.on-cover h2 {
  font-size: 20px;
  line-height: 1.25;
  text-wrap: balance;
}
.on-cover .subtitle,
.on-cover .serial,
.on-cover .serial .prefix {
  color: rgba(255, 255, 255, 0.9);
}
.on-cover .head-actions {
  position: absolute;
  top: 12px;
  right: 12px;
}
.on-cover .head-actions .icon-btn {
  border-radius: 8px;
  background: rgba(255, 255, 255, 0.9);
  color: #2a1c13;
}
@media (hover: hover) and (pointer: fine) {
  .on-cover .head-actions .icon-btn:hover {
    background: #fff;
  }
}
.panel-body {
  flex: 1;
  overflow-y: auto;
  /* Scrolling to the end of the panel does not scroll the list behind it. */
  overscroll-behavior: contain;
  padding: 16px var(--panel-pad) 24px;
}
.panel-foot {
  display: flex;
  justify-content: flex-end;
  gap: 8px;
  padding: 12px var(--panel-pad);
  border-top: 1px solid var(--color-rule);
  background: var(--color-paper);
}

/* A phone (owner, 9 Dec 2026: the same rules as the pages): the whole screen, the thin 12px
   sides (more where the notch needs it), clear of the notch at the top and the home bar at the
   bottom, and 44px buttons for a finger. */
@media (max-width: 760px) {
  .panel {
    --panel-pad: max(12px, env(safe-area-inset-left), env(safe-area-inset-right));
    width: 100%;
    border-left: 0;
  }
  .panel-head {
    padding-top: max(16px, env(safe-area-inset-top));
    padding-right: max(8px, env(safe-area-inset-right));
  }
  .panel-head.slim {
    padding-top: max(12px, env(safe-area-inset-top));
  }
  .panel-head.on-cover {
    padding-top: max(16px, env(safe-area-inset-top));
  }
  .on-cover .head-actions {
    top: max(12px, env(safe-area-inset-top));
    right: max(12px, env(safe-area-inset-right));
  }
  .head-actions :deep(.icon-btn) {
    width: var(--size-touch);
    height: var(--size-touch);
  }
  .panel-foot :deep(.btn) {
    height: var(--size-touch);
  }
  /* Clear of the phone's home bar. */
  .panel-foot {
    padding-bottom: max(12px, env(safe-area-inset-bottom));
  }
  .panel-body:last-child {
    padding-bottom: calc(24px + env(safe-area-inset-bottom));
  }
}
</style>
