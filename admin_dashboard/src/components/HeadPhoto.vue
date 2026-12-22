<script setup lang="ts">
// The room's photo at the start of a booking panel's head (owner pick, 21 Dec 2026, head look A
// "Slim"): 52px with 12px corners. A tap opens the photo big over everything; X, Escape or a tap
// beside the photo close it, and Escape then does not close the panel too. A room with no photo
// shows the door tile, which does nothing.
import { X } from 'lucide-vue-next'
import { nextTick, onBeforeUnmount, ref } from 'vue'

import { apiBaseUrl } from '../api'
import RoomPhoto from './RoomPhoto.vue'

const props = defineProps<{ path: string | null; alt: string; eager?: boolean }>()

const open = ref(false)
const opener = ref<HTMLButtonElement | null>(null)
const closer = ref<HTMLButtonElement | null>(null)

function onKey(event: KeyboardEvent) {
  if (event.key !== 'Escape') return
  // The panel closes on Escape unless someone already used it.
  event.preventDefault()
  close()
}

async function show() {
  if (!props.path) return
  open.value = true
  document.addEventListener('keydown', onKey, true)
  await nextTick()
  closer.value?.focus({ preventScroll: true })
}

function close() {
  if (!open.value) return
  open.value = false
  document.removeEventListener('keydown', onKey, true)
  opener.value?.focus({ preventScroll: true })
}
onBeforeUnmount(() => document.removeEventListener('keydown', onKey, true))
</script>

<template>
  <button v-if="path" ref="opener" type="button" class="head-photo" :aria-label="`See the photo of ${alt}`" @click="show">
    <RoomPhoto :path="path" :alt="alt" :eager="eager" />
  </button>
  <RoomPhoto v-else class="head-photo" :path="null" :alt="alt" />

  <Teleport to="body">
    <Transition name="viewer">
      <div v-if="open" class="viewer" role="dialog" aria-modal="true" :aria-label="alt" @click.self="close">
        <img :src="`${apiBaseUrl}${path}`" :alt="alt" />
        <button ref="closer" type="button" class="close" aria-label="Close the photo" @click="close">
          <X aria-hidden="true" />
        </button>
      </div>
    </Transition>
  </Teleport>
</template>

<style scoped>
.head-photo {
  flex: none;
  display: block;
  width: 52px;
  height: 52px;
  padding: 0;
  overflow: hidden;
  border: 0;
  border-radius: 12px;
  background: none;
}
button.head-photo {
  cursor: zoom-in;
  transition: transform 160ms cubic-bezier(0.23, 1, 0.32, 1);
}
.head-photo :deep(.room-photo) {
  width: 100%;
  height: 100%;
  border-radius: inherit;
}
.head-photo :deep(img) {
  transition: transform 500ms cubic-bezier(0.23, 1, 0.32, 1);
}
.head-photo.room-photo :deep(svg.lucide) {
  width: 22px;
  height: 22px;
}
button.head-photo:active {
  transform: scale(0.97);
}
@media (hover: hover) and (pointer: fine) {
  button.head-photo:hover :deep(img) {
    transform: scale(1.04);
  }
}
button.head-photo:focus-visible {
  outline: 2px solid var(--color-crimson);
  outline-offset: 2px;
}

/* The photo, big: over the panel and its scrim. */
.viewer {
  position: fixed;
  inset: 0;
  z-index: 60;
  display: grid;
  place-items: center;
  padding: max(56px, env(safe-area-inset-top)) 16px max(24px, env(safe-area-inset-bottom));
  background: rgba(20, 12, 6, 0.88);
}
.viewer img {
  max-width: min(100%, 1100px);
  max-height: 100%;
  border-radius: 14px;
  object-fit: contain;
}
.close {
  position: absolute;
  top: max(12px, env(safe-area-inset-top));
  right: max(12px, env(safe-area-inset-right));
  display: grid;
  place-items: center;
  width: var(--size-touch);
  height: var(--size-touch);
  border: 0;
  border-radius: 50%;
  background: rgba(255, 255, 255, 0.9);
  color: #2a1c13;
  cursor: pointer;
  transition: transform 160ms cubic-bezier(0.23, 1, 0.32, 1);
}
.close svg {
  width: 20px;
  height: 20px;
}
.close:active {
  transform: scale(0.92);
}
.close:focus-visible {
  outline: 2px solid #fff;
  outline-offset: 2px;
}
.viewer-enter-active,
.viewer-leave-active {
  transition: opacity 200ms ease;
}
.viewer-enter-active img {
  transition: transform 280ms cubic-bezier(0.23, 1, 0.32, 1);
}
.viewer-enter-from,
.viewer-leave-to {
  opacity: 0;
}
.viewer-enter-from img {
  transform: scale(0.96);
}
@media (prefers-reduced-motion: reduce) {
  .viewer-enter-active,
  .viewer-leave-active,
  .viewer-enter-active img,
  button.head-photo,
  .head-photo :deep(img) {
    transition-duration: 1ms;
  }
}
</style>
