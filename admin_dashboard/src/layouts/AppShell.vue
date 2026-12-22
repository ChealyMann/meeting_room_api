<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { useRoute } from 'vue-router'

import AppToast from '../components/base/AppToast.vue'
import { useMediaQuery } from '../composables/useMediaQuery'
import { usePhone } from '../composables/usePhone'
import { useSessionStore } from '../stores/session'
import { useUiStore } from '../stores/ui'
import AppRail from './AppRail.vue'
import AppTopbar from './AppTopbar.vue'
import BottomBar from './BottomBar.vue'
import { bottomTabsFor } from './nav'
import PageView from './PageView.vue'

// Below 760px the rail is a drawer opened from the top bar.
const railOpen = ref(false)

// Icons-only rail: on tablets always, on wide screens when the user folds it.
const ui = useUiStore()
const phone = usePhone()
const tablet = useMediaQuery('(min-width: 761px) and (max-width: 1100px)')
const compact = computed(() => !phone.value && (tablet.value || ui.railCollapsed))
const route = useRoute()

// A phone and one role (owner pick A, 9 Dec 2026): a bottom bar in place of the menu drawer. It
// shows on its tabs' pages and on My profile; a page under a tab (a room, Book a room) has its
// own way back in the top bar and its own bar at the bottom, so it shows no tab bar.
const session = useSessionStore()
const tabs = computed(() => (phone.value ? bottomTabsFor(session.roleCodes) : null))
const barShown = computed(() => !!tabs.value && (route.name === 'profile' || tabs.value.some((t) => t.route === route.name)))
watch(
  () => route.fullPath,
  () => (railOpen.value = false),
)
</script>

<template>
  <div class="shell" :class="{ compact, 'has-bar': barShown }">
    <a href="#main" class="skip">Skip to content</a>
    <AppRail v-if="!tabs" :open="railOpen" :compact="compact" @close="railOpen = false" />
    <div v-if="railOpen && !tabs" class="drawer-scrim" aria-hidden="true" @click="railOpen = false" />
    <div class="work">
      <AppTopbar :menu-open="railOpen" :no-menu="!!tabs" @toggle-menu="railOpen = !railOpen" />
      <main id="main" tabindex="-1" class="page">
        <PageView />
      </main>
      <BottomBar v-if="barShown && tabs" :tabs="tabs" />
    </div>
    <AppToast />
  </div>
</template>

<style scoped>
.shell {
  display: grid;
  grid-template-columns: 248px minmax(0, 1fr);
  height: 100vh;
  height: 100dvh;
  min-height: 640px;
  /* The rail slides when it folds or opens. */
  transition: grid-template-columns 240ms var(--ease-drawer);
}
.work {
  display: flex;
  flex-direction: column;
  min-width: 0;
  min-height: 0;
}
/* `relative`: what a page places with position: absolute (the hidden file inputs of My profile's
   photo and signature, any sr-only text) is placed in the page that scrolls, never against the
   window. Placed against the window, those on My profile made the window 933px taller than the
   screen on a phone, so it scrolled past the app and the bottom bar stopped in the middle with
   empty space under it (owner, 9 Dec 2026; the same cause as Find a room's card on 8 Dec). */
.page {
  position: relative;
  flex: 1;
  min-height: 0;
  display: flex;
  flex-direction: column;
  overflow-y: auto;
  padding: 24px;
}
.page:focus {
  outline: none;
}
.skip {
  position: fixed;
  left: 12px;
  top: 12px;
  z-index: 60;
  padding: 8px 12px;
  border-radius: 8px;
  background: var(--color-sheet);
  color: var(--color-ink);
  box-shadow: var(--shadow-toast);
  transform: translateY(-200%);
}
.skip:focus {
  transform: none;
}
.drawer-scrim {
  display: none;
}
.shell.compact {
  grid-template-columns: 64px minmax(0, 1fr);
}
@media (max-width: 760px) {
  .shell {
    grid-template-columns: minmax(0, 1fr);
    min-height: 0;
  }
  /* Clear of the notch (sideways) and the home bar (viewport-fit=cover in index.html). Thin
     sides, 12px (owner, 9 Dec 2026), so cards get the width; 12px under the top bar too (owner,
     21 Dec 2026: "too much space"), and the first row of a page adds none of its own. */
  .page {
    padding: 12px max(12px, env(safe-area-inset-right)) calc(20px + env(safe-area-inset-bottom))
      max(12px, env(safe-area-inset-left));
  }
  /* The bottom bar keeps the home bar's room itself, and the list scrolls right up to it: no
     empty strip of page above the bar (owner, 9 Dec 2026: "fix the gap"). Each list keeps its
     own room at its end. */
  .shell.has-bar .page {
    padding-bottom: 0;
  }
  .drawer-scrim {
    display: block;
    position: fixed;
    inset: 0;
    z-index: 30;
    background: rgba(38, 7, 7, 0.32);
  }
}
</style>
