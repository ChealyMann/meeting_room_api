<script setup lang="ts">
// The ⋯ button at the end of a booking panel's foot (owner pick, 13 Nov 2026, look C "one main
// button + menu"): the actions that are not the main one. A menu that opens above the button from
// its corner; a click outside or Escape closes it (Escape closes only the menu, not the panel),
// and an item in crimson (Cancel booking) sits under a line at the end.
import { Ellipsis } from 'lucide-vue-next'
import { nextTick, onBeforeUnmount, ref, type Component } from 'vue'

export interface MenuItem {
  label: string
  icon: Component
  danger?: boolean
  run: () => void
}

const props = defineProps<{ items: MenuItem[] }>()

const open = ref(false)
const box = ref<HTMLElement | null>(null)
const button = ref<HTMLButtonElement | null>(null)
function onOutside(event: PointerEvent) {
  if (!box.value?.contains(event.target as Node)) close()
}
async function show() {
  open.value = true
  document.addEventListener('pointerdown', onOutside)
  await nextTick()
  box.value?.querySelector<HTMLButtonElement>('[role="menuitem"]')?.focus()
}
function close(refocus = false) {
  open.value = false
  document.removeEventListener('pointerdown', onOutside)
  if (refocus) button.value?.focus()
}
function pick(item: MenuItem) {
  close()
  item.run()
}
onBeforeUnmount(() => document.removeEventListener('pointerdown', onOutside))
const plain = () => props.items.filter((i) => !i.danger)
const danger = () => props.items.filter((i) => i.danger)
</script>

<template>
  <div ref="box" class="more" @keydown.esc.prevent="close(true)">
    <button
      ref="button"
      type="button"
      class="sq"
      aria-label="More actions"
      aria-haspopup="menu"
      :aria-expanded="open"
      @click="open ? close() : show()"
    >
      <Ellipsis :size="18" aria-hidden="true" />
    </button>
    <Transition name="menu">
      <div v-if="open" class="menu" role="menu">
        <button v-for="item in plain()" :key="item.label" type="button" role="menuitem" @click="pick(item)">
          <component :is="item.icon" :size="16" aria-hidden="true" />{{ item.label }}
        </button>
        <template v-if="danger().length">
          <hr v-if="plain().length" />
          <button v-for="item in danger()" :key="item.label" type="button" role="menuitem" class="red" @click="pick(item)">
            <component :is="item.icon" :size="16" aria-hidden="true" />{{ item.label }}
          </button>
        </template>
      </div>
    </Transition>
  </div>
</template>

<style scoped>
.more {
  position: relative;
  flex: none;
}
.sq {
  display: grid;
  place-items: center;
  width: 42px;
  height: 42px;
  padding: 0;
  border: 0;
  border-radius: 12px;
  background: var(--color-field-disabled);
  color: var(--color-ink);
  cursor: pointer;
  transition:
    background-color 160ms ease,
    transform 160ms var(--ease-out-quint);
}
.sq:active {
  transform: scale(0.97);
}
.sq:focus-visible {
  outline: 2px solid var(--color-crimson);
  outline-offset: 2px;
}
.menu {
  position: absolute;
  right: 0;
  bottom: calc(100% + 8px);
  z-index: 2;
  display: grid;
  min-width: 210px;
  padding: 6px;
  border: 1px solid var(--color-rule);
  border-radius: 12px;
  background: var(--color-sheet);
  box-shadow: var(--shadow-toast);
  transform-origin: bottom right;
}
.menu button {
  display: flex;
  align-items: center;
  gap: 10px;
  height: 38px;
  padding: 0 10px;
  border: 0;
  border-radius: 5px; /* concentric with the menu: 12 - 1 - 6 */
  background: none;
  color: var(--color-ink);
  font: inherit;
  font-size: 13.5px;
  text-align: left;
  cursor: pointer;
}
.menu button:focus-visible {
  outline: 2px solid var(--color-ink);
  outline-offset: -2px;
}
.menu .red {
  color: var(--color-crimson);
}
.menu hr {
  margin: 4px 2px;
  border: 0;
  border-top: 1px solid var(--color-rule);
}
.menu-enter-active,
.menu-leave-active {
  transition:
    opacity 150ms ease,
    transform 150ms var(--ease-out-quint);
}
.menu-enter-from,
.menu-leave-to {
  opacity: 0;
  transform: scale(0.96);
}
@media (hover: hover) and (pointer: fine) {
  .sq:hover {
    background: var(--color-rule);
  }
  .menu button:hover {
    background: var(--color-row-hover);
  }
  .menu .red:hover {
    background: var(--color-crimson-wash);
  }
}
@media (prefers-reduced-motion: reduce) {
  .sq,
  .menu-enter-active,
  .menu-leave-active {
    transition: none;
  }
}
@media (max-width: 760px) {
  .sq {
    width: var(--size-touch);
    height: var(--size-touch);
  }
}
</style>
