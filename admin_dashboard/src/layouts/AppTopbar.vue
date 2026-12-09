<script setup lang="ts">
import { ChevronLeft, ChevronRight, Menu, Moon, Sun } from 'lucide-vue-next'
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'

import { useSessionStore } from '../stores/session'
import { useUiStore } from '../stores/ui'
import { pageLabel, parentItem } from './nav'
import { formatDay, phnomPenhClock, phnomPenhDate } from '../utils/time'

/** `noMenu`: a phone with the bottom bar (one role) has no menu drawer, so no menu button. */
defineProps<{ menuOpen: boolean; noMenu?: boolean }>()
const emit = defineEmits<{ 'toggle-menu': [] }>()

const route = useRoute()
const router = useRouter()
const ui = useUiStore()
const session = useSessionStore()
// The menu's name for the page when it has one ("My rooms"), else the route's title.
/** The menu page this one sits under (Find a room › Book a room), shown first as a link back. */
const parent = computed(() => parentItem(route.name, session.roleCodes))
const title = computed(() => pageLabel(route.name, session.roleCodes) ?? route.meta.title ?? '')
/** On a phone a page under a menu page shows "‹ Find a room" in place of the menu button (owner
 *  pick A, 8 Dec 2026). When the last page was that one, it goes back, so it stays as it was
 *  (its filters); else (a link, or the room before Book) it opens that page. */
function back() {
  const to = parent.value?.route
  if (!to) return
  const last = router.options.history.state.back
  if (typeof last === 'string' && router.resolve(last).name === to) router.back()
  else router.push({ name: to })
}

// Today and the time in Phnom Penh ("Fri 6 Nov 2026", "07:48"), checked every 30s.
const today = ref('')
const now = ref('')
function tick() {
  const date = new Date()
  today.value = formatDay(phnomPenhDate(date))
  now.value = phnomPenhClock(date)
}
tick()
let timer: ReturnType<typeof setInterval> | undefined
onMounted(() => {
  timer = setInterval(tick, 30_000)
})
onBeforeUnmount(() => clearInterval(timer))
</script>

<template>
  <header class="topbar" :class="{ 'has-back': parent?.route }">
    <button v-if="parent?.route" type="button" class="back" :aria-label="`Back to ${parent.label}`" @click="back">
      <ChevronLeft aria-hidden="true" />{{ parent.label }}
    </button>
    <button
      v-if="!noMenu"
      type="button"
      class="icon-btn menu"
      aria-label="Menu"
      :aria-expanded="menuOpen"
      @click="emit('toggle-menu')"
    >
      <Menu aria-hidden="true" />
    </button>
    <button
      type="button"
      class="icon-btn rail-toggle"
      :aria-label="ui.railCollapsed ? 'Expand sidebar' : 'Collapse sidebar'"
      :title="ui.railCollapsed ? 'Expand sidebar' : 'Collapse sidebar'"
      :aria-pressed="ui.railCollapsed"
      @click="ui.toggleRail()"
    >
      <!-- The same menu icon as the phone button; the label says what a click does. -->
      <Menu aria-hidden="true" />
    </button>
    <nav class="path" aria-label="Breadcrumb">
      <span>Meeting Rooms</span>
      <ChevronRight aria-hidden="true" />
      <template v-if="parent?.route">
        <RouterLink :to="{ name: parent.route }">{{ parent.label }}</RouterLink>
        <ChevronRight aria-hidden="true" />
      </template>
      <b aria-current="page">{{ title }}</b>
    </nav>
    <!-- Look A (owner pick, 18 Nov 2026): the day in words, a hairline, the time in bold. The
         city and the year are in the hover title. -->
    <div class="clock" :title="`Phnom Penh · ${today} · ${now}`">
      <span class="today">{{ today.slice(0, -5) }}</span>
      <span class="bar" aria-hidden="true" />
      <span class="time mono">{{ now }}</span>
    </div>
    <button
      type="button"
      class="icon-btn theme"
      :aria-label="ui.theme === 'dark' ? 'Switch to day mode' : 'Switch to night mode'"
      :title="ui.theme === 'dark' ? 'Day mode' : 'Night mode'"
      @click="ui.toggleTheme()"
    >
      <Sun v-if="ui.theme === 'dark'" aria-hidden="true" />
      <Moon v-else aria-hidden="true" />
    </button>
  </header>
</template>

<style scoped>
.topbar {
  display: flex;
  flex: none;
  align-items: center;
  gap: 16px;
  height: 56px;
  padding: 0 24px;
  border-bottom: 1px solid var(--color-rule);
  background: var(--color-paper);
}
.menu {
  display: none;
  margin-left: -6px;
}
.rail-toggle {
  margin-left: -8px;
}
.path {
  display: flex;
  align-items: center;
  gap: 6px;
  min-width: 0;
  font-size: 13px;
  color: var(--color-intaglio);
}
.path span,
.path a,
.path b {
  white-space: nowrap;
}
/* The menu page this one sits under: a quiet link back. */
.path a {
  color: var(--color-intaglio);
  text-decoration: none;
  transition: color 120ms ease;
}
@media (hover: hover) and (pointer: fine) {
  .path a:hover {
    color: var(--color-ink);
    text-decoration: underline;
    text-underline-offset: 3px;
  }
}
.path b {
  overflow: hidden;
  text-overflow: ellipsis;
  color: var(--color-ink);
  font-weight: 500;
}
.clock {
  display: flex;
  align-items: center;
  gap: 10px;
  margin-left: auto;
  font-size: 13px;
  color: var(--color-intaglio);
  white-space: nowrap;
}
.clock .bar {
  width: 1px;
  height: 14px;
  background: var(--color-rule-strong);
}
.clock .time {
  color: var(--color-ink);
  font-size: 14px;
  font-weight: 600;
  font-variant-numeric: tabular-nums;
}
/* Tablets always show the folded rail, phones the drawer: no fold button there. */
@media (max-width: 1100px) {
  .rail-toggle {
    display: none;
  }
}
/* The phone's way back (shown only there). */
.back {
  display: none;
  align-items: center;
  gap: 2px;
  min-width: 0;
  height: var(--size-touch);
  margin-left: -8px;
  padding: 0 8px 0 4px;
  border: 0;
  border-radius: 12px;
  background: none;
  color: var(--color-ink);
  font: inherit;
  font-size: 15px;
  font-weight: 500;
  white-space: nowrap;
  cursor: pointer;
  -webkit-tap-highlight-color: transparent;
}
.back svg {
  flex: none;
  width: 24px;
  height: 24px;
  color: var(--color-intaglio);
}
.back:active {
  background: var(--color-field-disabled);
}
@media (max-width: 760px) {
  .topbar {
    gap: 8px;
    padding: 0 max(12px, env(safe-area-inset-right)) 0 max(12px, env(safe-area-inset-left));
  }
  .menu {
    display: inline-grid;
  }
  .has-back .back {
    display: inline-flex;
  }
  /* Only the page's name, the same size as "‹ Find a room" on a page under it (owner, 9 Dec
     2026: one font size in the top bar), on every phone width, not the small path. */
  .path > span,
  .path > a,
  .path > svg {
    display: none;
  }
  .path b {
    font-size: 15px;
  }
  /* Night mode is in Me (the bottom bar) or the menu's account card on a phone (owner, 9 Dec
     2026), so not in the top bar too. */
  .theme {
    display: none;
  }
  .has-back .menu,
  .has-back .path {
    display: none;
  }
}
@media (max-width: 480px) {
  .today,
  .clock .bar {
    display: none;
  }
}
</style>
