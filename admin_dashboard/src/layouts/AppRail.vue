<script setup lang="ts">
import { ChevronDown, ChevronRight, ChevronUp, LogOut, Moon, Sun, UserRound, X } from 'lucide-vue-next'
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'

import { homeFor } from '../router/guard'
import { useSessionStore } from '../stores/session'
import { useUiStore } from '../stores/ui'
import { usePrivateImage } from '../composables/usePrivateImage'
import { useWaitingCounts } from '../composables/useWaitingCounts'
import { NAV_ICONS as ICONS, navFor, roleTitle, type NavGroup, type NavItem } from './nav'

const props = defineProps<{ open: boolean; compact: boolean }>()
const emit = defineEmits<{ close: [] }>()

// Served from public/, not bundled.
const LOGO = '/nbc-logo.png'

const session = useSessionStore()
const router = useRouter()
const route = useRoute()
/** A page under this item (a room, its booking form): the item stays marked. */
const isUnder = (item: NavItem) => typeof route.name === 'string' && !!item.pages?.includes(route.name)

// Setup groups fold; the one holding the current page opens by itself, the others keep what
// the Admin chose. The folded (icon-only) rail shows every link, with no group headers.
// The menu follows the user's roles: an Admin gets the setup groups, a Protocol only Daily.
const groups = computed(() => navFor(session.roleCodes))
const setupAt = computed(() => groups.value.findIndex((group) => group.foldable))
/** The rail's subtitle: the dashboard role the user works as. */
const roleName = computed(() => roleTitle(session.roleCodes))
/** Bookings waiting for me, by route name (To review items). */
const waiting = useWaitingCounts()
const opened = ref<Record<string, boolean>>({})
const isOpen = (group: NavGroup) => !!opened.value[group.title ?? '']
function toggle(group: NavGroup) {
  opened.value = { ...opened.value, [group.title ?? '']: !isOpen(group) }
}
watch(
  () => route.name,
  (name) => {
    const holder = groups.value.find((group) => group.foldable && group.items.some((item) => item.route === name))
    if (holder && !isOpen(holder)) toggle(holder)
  },
  { immediate: true },
)

// Folded rail (owner decision, 4 Nov 2026, option A): one icon per setup group; its links pop
// out in a small menu beside it. The icon of the group holding the current page is marked.
const holds = (group: NavGroup) => group.items.some((item) => item.route === route.name)
// The open menu, by group title (a stored group object would come back wrapped by Vue).
const menuTitle = ref<string | null>(null)
const menuGroup = computed(() => groups.value.find((group) => group.title === menuTitle.value) ?? null)
const menuAt = ref({ top: 0, left: 0, pointer: 0 })
const menuEl = ref<HTMLElement | null>(null)
function toggleMenu(group: NavGroup, event: MouseEvent) {
  if (menuTitle.value === group.title) {
    menuTitle.value = null
    return
  }
  const button = event.currentTarget as HTMLElement
  const box = button.getBoundingClientRect()
  // Clear of the rail's edge, not just the icon; the pointer is level with the icon's middle.
  const railRight = button.closest('aside')?.getBoundingClientRect().right ?? box.right
  const top = Math.max(8, box.top - 14)
  menuAt.value = { top, left: railRight + 14, pointer: box.top + box.height / 2 - top - 5 }
  menuTitle.value = group.title
}
watch([() => route.name, () => props.compact], () => (menuTitle.value = null))
function onPointerDown(event: PointerEvent) {
  const target = event.target as Element | null
  if (!menuGroup.value || !target) return
  if (menuEl.value?.contains(target) || target.closest('.group-icon')) return
  menuTitle.value = null
}
onMounted(() => document.addEventListener('pointerdown', onPointerDown))
onBeforeUnmount(() => document.removeEventListener('pointerdown', onPointerDown))

// The user's photo, when they have one; otherwise the initials show.
const { imageUrl: photo } = usePrivateImage(
  () => session.user?.avatar_url ?? null,
  () => session.user?.updated_at,
)

const initials = computed(() =>
  (session.user?.name_en ?? '')
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((word) => word.charAt(0).toUpperCase())
    .join(''),
)

// The account menu (owner pick A, 18 Nov 2026): only my photo (and name when open) at the foot;
// a click opens a small card with My profile, Night mode and Sign out. Folded, it opens beside
// the rail; open, above my name. Fixed to the window: the rail clips what overflows it.
const ui = useUiStore()
const accountOpen = ref(false)
const accountAt = ref({ left: 0, bottom: 0 })
const accountBtn = ref<HTMLElement | null>(null)
const accountEl = ref<HTMLElement | null>(null)
function toggleAccount() {
  if (accountOpen.value) return closeAccount()
  const button = accountBtn.value
  if (!button) return
  const box = button.getBoundingClientRect()
  const rail = button.closest('aside')?.getBoundingClientRect()
  accountAt.value = props.compact
    ? { left: (rail?.right ?? box.right) + 10, bottom: Math.max(8, window.innerHeight - box.bottom) }
    : { left: box.left, bottom: window.innerHeight - box.top + 8 }
  accountOpen.value = true
  void nextTick(() => accountEl.value?.querySelector<HTMLElement>('[role="menuitem"]')?.focus())
}
function closeAccount(refocus = false) {
  accountOpen.value = false
  if (refocus) accountBtn.value?.focus()
}
watch([() => route.name, () => props.compact], () => closeAccount())
function onAccountPointer(event: PointerEvent) {
  const target = event.target as Node | null
  if (!accountOpen.value || !target) return
  if (accountEl.value?.contains(target) || accountBtn.value?.contains(target)) return
  closeAccount()
}
onMounted(() => document.addEventListener('pointerdown', onAccountPointer))
onBeforeUnmount(() => document.removeEventListener('pointerdown', onAccountPointer))

async function signOut() {
  closeAccount()
  await session.signOut()
  await router.push({ name: 'sign-in' })
}

function onKey(event: KeyboardEvent) {
  if (event.key !== 'Escape') return
  if (accountOpen.value) closeAccount(true)
  else if (menuTitle.value) menuTitle.value = null
  else emit('close')
}
onMounted(() => window.addEventListener('keydown', onKey))
onBeforeUnmount(() => window.removeEventListener('keydown', onKey))
</script>

<template>
  <aside class="rail" :class="{ open, compact }" aria-label="Main">
    <div class="brand">
      <!-- The logo and name go to my home page (owner, 18 Nov 2026), as after signing in. -->
      <RouterLink class="home" :to="{ name: homeFor(session.roleCodes) }" title="Home" aria-label="Meeting Rooms, home">
        <img :src="LOGO" alt="" width="36" height="36" />
        <div class="brand-text"><b>Meeting Rooms</b><span>{{ roleName }}</span></div>
      </RouterLink>
      <button type="button" class="close" aria-label="Close menu" @click="emit('close')">
        <X aria-hidden="true" />
      </button>
    </div>

    <nav class="nav">
      <template v-for="(group, index) in groups" :key="group.title ?? 'top'">
        <h2 v-if="index === setupAt && !compact">Setup</h2>
        <span v-if="index === setupAt && compact" class="divider" aria-hidden="true" />
        <h2 v-if="group.title && !group.foldable && !compact">{{ group.title }}</h2>
        <button
          v-if="group.foldable && compact"
          type="button"
          class="group-icon"
          :class="{ holds: holds(group) }"
          :aria-label="group.title ?? ''"
          :title="group.title ?? ''"
          aria-haspopup="menu"
          :aria-expanded="menuTitle === group.title ? 'true' : 'false'"
          @click="toggleMenu(group, $event)"
        >
          <component :is="ICONS[group.icon ?? '']" aria-hidden="true" />
        </button>
        <button
          v-if="group.foldable && !compact"
          type="button"
          class="fold"
          :aria-expanded="isOpen(group) ? 'true' : 'false'"
          :title="group.title ?? ''"
          @click="toggle(group)"
        >
          <component :is="ICONS[group.icon ?? '']" aria-hidden="true" />
          <span class="label">{{ group.title }}</span>
          <span class="count">{{ group.items.length }}</span>
          <ChevronDown v-if="isOpen(group)" class="chevron" aria-hidden="true" />
          <ChevronRight v-else class="chevron" aria-hidden="true" />
        </button>
        <div v-if="!group.foldable || (!compact && isOpen(group))" :class="{ sub: group.foldable }">
        <template v-for="item in group.items" :key="item.label">
          <RouterLink
            v-if="item.route"
            v-slot="{ href, navigate, isExactActive }"
            :to="{ name: item.route }"
            custom
          >
            <a
              :href="href"
              :aria-current="isExactActive || isUnder(item) ? 'page' : undefined"
              :title="item.label"
              @click="navigate"
            >
              <component :is="ICONS[item.icon]" aria-hidden="true" />
              <span class="label">{{ item.label }}</span>
              <span v-if="waiting[item.route]" class="wait mono" :aria-label="`${waiting[item.route]} waiting`">
                {{ waiting[item.route] }}
              </span>
            </a>
          </RouterLink>
          <a v-else role="link" aria-disabled="true" title="Coming soon">
            <component :is="ICONS[item.icon]" aria-hidden="true" />
            <span class="label">{{ item.label }}</span>
          </a>
        </template>
        </div>
      </template>
    </nav>

    <Teleport to="body">
      <div
        v-if="menuGroup && compact"
        ref="menuEl"
        class="rail-menu"
        role="menu"
        :aria-label="menuGroup.title ?? ''"
        :style="{ top: `${menuAt.top}px`, left: `${menuAt.left}px` }"
      >
        <span class="menu-pointer" aria-hidden="true" :style="{ top: `${menuAt.pointer}px` }" />
        <div class="menu-head">
          <span class="menu-tile"><component :is="ICONS[menuGroup.icon ?? '']" aria-hidden="true" /></span>
          <span class="menu-title">{{ menuGroup.title }}</span>
          <span class="menu-count">{{ menuGroup.items.length }}</span>
        </div>
        <template v-for="item in menuGroup.items" :key="item.label">
          <RouterLink v-if="item.route" v-slot="{ href, navigate, isExactActive }" :to="{ name: item.route }" custom>
            <a :href="href" role="menuitem" :aria-current="isExactActive || isUnder(item) ? 'page' : undefined" @click="navigate">
              <component :is="ICONS[item.icon]" aria-hidden="true" />
              {{ item.label }}
            </a>
          </RouterLink>
        </template>
      </div>
    </Teleport>

    <div class="who">
      <button
        ref="accountBtn"
        type="button"
        class="me"
        aria-haspopup="menu"
        :aria-expanded="accountOpen"
        :aria-label="`Account menu, ${session.user?.name_en ?? ''}`"
        :title="compact ? session.user?.name_en : undefined"
        @click="toggleAccount"
      >
        <span class="initials" aria-hidden="true">
          <img v-if="photo" :src="photo" alt="" />
          <template v-else>{{ initials }}</template>
        </span>
        <span class="me-text" aria-hidden="true">
          <b>{{ session.user?.name_en }}</b>
          <span>{{ session.user?.email }}</span>
        </span>
        <ChevronUp class="me-chev" aria-hidden="true" />
      </button>
    </div>

    <Teleport to="body">
      <div
        v-if="accountOpen"
        ref="accountEl"
        class="account-menu"
        :class="{ beside: compact }"
        role="menu"
        aria-label="Account"
        :style="{ left: `${accountAt.left}px`, bottom: `${accountAt.bottom}px` }"
      >
        <div class="acc-head">
          <span class="initials" aria-hidden="true">
            <img v-if="photo" :src="photo" alt="" />
            <template v-else>{{ initials }}</template>
          </span>
          <span class="acc-text">
            <b>{{ session.user?.name_en }}</b>
            <span>{{ session.user?.email }}</span>
            <em>{{ roleName }}</em>
          </span>
        </div>
        <RouterLink role="menuitem" :to="{ name: 'profile' }" @click="closeAccount()">
          <UserRound aria-hidden="true" />My profile
        </RouterLink>
        <button type="button" role="menuitem" @click="ui.toggleTheme()">
          <Sun v-if="ui.theme === 'dark'" aria-hidden="true" />
          <Moon v-else aria-hidden="true" />
          {{ ui.theme === 'dark' ? 'Day mode' : 'Night mode' }}
        </button>
        <button type="button" role="menuitem" class="out" @click="signOut">
          <LogOut aria-hidden="true" />Sign out
        </button>
      </div>
    </Teleport>
  </aside>
</template>

<style scoped>
.rail {
  display: flex;
  flex-direction: column;
  min-height: 0;
  overflow: hidden; /* clips text while the rail narrows */
  background: var(--color-rail);
  color: var(--color-rail-ink);
  border-right: 1px solid var(--color-rail-line);
}
.brand {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 20px 14px 16px; /* logo at 14px: centred in the 64px folded rail too */
}
.home {
  display: flex;
  flex: 1;
  align-items: center;
  gap: 12px;
  min-width: 0;
  margin: -4px;
  padding: 4px;
  border-radius: 10px;
  color: inherit;
  text-decoration: none;
  transition: background-color 140ms ease;
}
@media (hover: hover) and (pointer: fine) {
  .home:hover {
    background: var(--color-rail-raised);
  }
}
.brand img {
  width: 36px;
  height: 36px;
}
.brand b {
  display: block;
  font-size: 14px;
  font-weight: 600;
  letter-spacing: 0.01em;
}
.brand-text span {
  display: block;
  font-size: 12px;
  color: var(--color-rail-muted);
}
.close {
  display: none;
}

.nav {
  flex: 1;
  overflow-x: hidden;
  overflow-y: auto;
  padding: 8px 8px 16px; /* same in both states, so icons never move */
  scrollbar-color: var(--color-rail-line) transparent;
}
.nav h2 {
  margin: 16px 8px 4px 16px;
  font-size: 11px;
  font-weight: 500;
  letter-spacing: 0.08em;
  text-transform: uppercase;
  color: var(--color-rail-muted);
  white-space: nowrap;
}
.nav a {
  position: relative;
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 7px 10px 7px 16px; /* icon at 8 + 16 = 24px: centred in the 64px rail */
  overflow: hidden;
  border-radius: 6px;
  color: var(--color-rail-ink);
  font-size: 13.5px;
  text-decoration: none;
  white-space: nowrap;
  transition: background-color 120ms ease;
}
.nav a svg.lucide {
  color: var(--color-rail-muted);
}
/* A setup group's header: the same row as a link, with its count and a chevron. */
.fold {
  display: flex;
  align-items: center;
  gap: 10px;
  width: 100%;
  padding: 7px 10px 7px 16px;
  overflow: hidden;
  border: 0;
  border-radius: 6px;
  background: none;
  color: var(--color-rail-ink);
  font: inherit;
  font-size: 13.5px;
  white-space: nowrap;
  text-align: left;
  cursor: pointer;
  transition: background-color 120ms ease;
}
@media (hover: hover) and (pointer: fine) {
  .fold:hover {
    background: rgba(255, 255, 255, 0.05);
  }
}
.fold svg.lucide {
  color: var(--color-rail-muted);
}
.fold .label {
  flex: 1;
}
.fold .count {
  font-family: var(--font-mono);
  font-variant-numeric: tabular-nums;
  font-size: 11px;
  color: var(--color-rail-muted);
}
.fold .chevron {
  width: 14px;
  height: 14px;
}
/* An open group's links sit under its header, on a thin rail line. */
.sub {
  margin: 2px 0 6px 23px;
  padding-left: 6px;
  border-left: 1px solid var(--color-rail-line);
}
.sub a {
  padding-left: 12px;
  font-size: 13px;
}
@media (hover: hover) and (pointer: fine) {
  .nav a[href]:hover {
    background: rgba(255, 255, 255, 0.05);
  }
}
.nav a[aria-disabled='true'] {
  color: var(--color-rail-muted);
  cursor: default;
}
.nav a[aria-current='page'] {
  background: var(--color-rail-raised);
}
.nav a[aria-current='page'] svg.lucide {
  color: var(--color-thread);
}
/* The security thread: a windowed 1px gold line, like the thread woven through a note. */
.nav a[aria-current='page']::before {
  content: '';
  position: absolute;
  left: 0;
  top: 6px;
  bottom: 6px;
  width: 1px;
  background: repeating-linear-gradient(
    to bottom,
    var(--color-thread) 0 5px,
    transparent 5px 8px
  );
}
.rail :focus-visible {
  outline-color: var(--color-thread);
}

.who {
  display: flex;
  align-items: center;
  gap: 4px;
  padding: 12px 12px 12px 10px; /* initials at 10 + 6 = 16px: centred in the 64px rail */
  border-top: 1px solid var(--color-rail-line);
}
.me {
  display: flex;
  flex: 1;
  align-items: center;
  gap: 10px;
  min-width: 0;
  padding: 5px 6px;
  border: 0;
  border-radius: 10px;
  background: transparent;
  color: inherit;
  font: inherit;
  text-align: left;
  cursor: pointer;
  transition: background-color 140ms ease;
}
.me[aria-expanded='true'] {
  background: rgba(255, 255, 255, 0.06);
}
@media (hover: hover) and (pointer: fine) {
  .me:hover {
    background: rgba(255, 255, 255, 0.06);
  }
}
.me-chev {
  flex: none;
  width: 16px;
  height: 16px;
  margin-left: auto;
  color: var(--color-rail-muted);
  transition: transform 200ms var(--ease-out-quint);
}
.me[aria-expanded='true'] .me-chev {
  transform: rotate(180deg);
}

/* The account card: white, above my name (open rail) or beside my photo (folded rail). */
.account-menu {
  position: fixed;
  z-index: 60;
  display: flex;
  flex-direction: column;
  gap: 2px;
  width: 240px;
  padding: 6px;
  border: 1px solid var(--color-rule);
  border-radius: 14px;
  background: var(--color-sheet);
  color: var(--color-ink);
  box-shadow:
    0 16px 40px -10px rgba(42, 28, 19, 0.35),
    0 2px 6px rgba(42, 28, 19, 0.06);
  font-family: var(--font-sans);
  transform-origin: bottom left;
  animation: account-in 180ms var(--ease-out-quint);
}
@keyframes account-in {
  from {
    opacity: 0;
    transform: scale(0.96) translateY(4px);
  }
}
.account-menu.beside {
  transform-origin: left bottom;
}
.acc-head {
  display: flex;
  align-items: center;
  gap: 10px;
  margin-bottom: 4px;
  padding: 8px 8px 10px;
  border-bottom: 1px solid var(--color-rule);
}
.acc-text {
  min-width: 0;
}
.acc-text b,
.acc-text span {
  display: block;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.acc-text b {
  font-size: 13px;
  font-weight: 600;
}
.acc-text span {
  font-size: 11.5px;
  color: var(--color-intaglio);
}
.acc-text em {
  display: inline-block;
  margin-top: 3px;
  padding: 1px 7px;
  border-radius: 999px;
  background: var(--color-crimson-wash);
  color: var(--color-crimson);
  font-size: 10.5px;
  font-style: normal;
  font-weight: 600;
}
.account-menu [role='menuitem'] {
  display: flex;
  align-items: center;
  gap: 9px;
  width: 100%;
  padding: 8px;
  border: 0;
  border-radius: 7px; /* concentric: 14 - 1 - 6 */
  background: none;
  color: var(--color-ink);
  font: inherit;
  font-size: 13px;
  text-align: left;
  text-decoration: none;
  cursor: pointer;
}
.account-menu [role='menuitem']:focus-visible {
  background: var(--color-paper);
  outline: none;
}
@media (hover: hover) and (pointer: fine) {
  .account-menu [role='menuitem']:hover {
    background: var(--color-paper);
    outline: none;
  }
}
.account-menu [role='menuitem'] svg {
  width: 16px;
  height: 16px;
  color: var(--color-intaglio);
}
.account-menu .out,
.account-menu .out svg {
  color: var(--color-crimson);
}
@media (prefers-reduced-motion: reduce) {
  .account-menu {
    animation: none;
  }
}
.initials {
  flex: none;
  display: grid;
  place-items: center;
  width: 32px;
  height: 32px;
  border-radius: 50%;
  overflow: hidden;
  background: var(--color-rail-raised);
  color: var(--color-thread);
  font-size: 12px;
  font-weight: 600;
}
.initials img {
  width: 100%;
  height: 100%;
  object-fit: cover;
}
.me-text {
  min-width: 0;
}
.me-text b,
.me-text span {
  display: block;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.me-text b {
  font-size: 13px;
  font-weight: 500;
}
.me-text span {
  font-size: 12px;
  color: var(--color-rail-muted);
}
.sign-out,
.close {
  flex: none;
  padding: 6px;
  border: 0;
  border-radius: 6px;
  background: none;
  color: var(--color-rail-muted);
  cursor: pointer;
}
@media (hover: hover) and (pointer: fine) {
  .sign-out:hover,
  .close:hover {
    color: var(--color-rail-ink);
    background: rgba(255, 255, 255, 0.06);
  }
}

/* Text that fades when the rail folds. Opening: fade in after the rail has made room. */
.brand-text,
.nav h2,
.nav .label {
  white-space: nowrap;
  transition: opacity 160ms var(--ease-out-quint) 80ms;
}

/* Folded rail (toggle, or always on tablets): icons only. Icons keep their place; text
   fades out fast (no delay) and stays in the accessibility tree, so links keep their names. */
/* Folded: the daily links, a line, then one icon per setup group (its links pop out). */
.divider {
  display: block;
  height: 1px;
  margin: 10px 18px;
  background: var(--color-rail-line);
}
.group-icon {
  position: relative;
  display: flex;
  align-items: center;
  width: 100%;
  padding: 7px 10px 7px 16px; /* the icon lines up with the links above */
  border: 0;
  border-radius: 6px;
  background: none;
  color: var(--color-rail-muted);
  cursor: pointer;
}
.group-icon[aria-expanded='true'] {
  background: rgba(255, 255, 255, 0.05);
}
@media (hover: hover) and (pointer: fine) {
  .group-icon:hover {
    background: rgba(255, 255, 255, 0.05);
  }
}
.group-icon.holds {
  background: var(--color-rail-raised);
  color: var(--color-thread);
}
.group-icon.holds::before {
  content: '';
  position: absolute;
  left: 0;
  top: 6px;
  bottom: 6px;
  width: 1px;
  background: repeating-linear-gradient(to bottom, var(--color-thread) 0 5px, transparent 5px 8px);
}
.rail-menu {
  position: fixed;
  z-index: 60;
  display: flex;
  flex-direction: column;
  gap: 2px;
  width: 240px;
  box-sizing: border-box;
  padding: 6px;
  border: 1px solid var(--color-rule);
  border-radius: 12px;
  background: var(--color-sheet);
  box-shadow: 0 16px 36px rgba(42, 28, 19, 0.14), 0 2px 6px rgba(42, 28, 19, 0.06);
  font-family: var(--font-sans);
}
/* The pointer: a small turned square on the menu's left edge, toward the group icon. */
.menu-pointer {
  position: absolute;
  left: -6px;
  width: 10px;
  height: 10px;
  background: var(--color-sheet);
  border-left: 1px solid var(--color-rule);
  border-bottom: 1px solid var(--color-rule);
  transform: rotate(45deg);
}
.menu-head {
  display: flex;
  align-items: center;
  gap: 10px;
  margin-bottom: 4px;
  padding: 10px 10px 12px;
  border-bottom: 1px solid var(--color-rule);
}
.menu-tile {
  display: grid;
  place-items: center;
  width: 30px;
  height: 30px;
  border-radius: 8px;
  background: var(--color-crimson-wash);
  color: var(--color-crimson);
}
.menu-tile svg {
  width: 16px;
  height: 16px;
}
.menu-title {
  flex: 1;
  font-size: 14px;
  font-weight: 600;
  color: var(--color-ink);
}
.menu-count {
  font-family: var(--font-mono);
  font-variant-numeric: tabular-nums;
  font-size: 11px;
  color: var(--color-ink-off);
}
.rail-menu a {
  position: relative;
  display: flex;
  align-items: center;
  gap: 10px;
  height: 38px;
  padding: 0 10px;
  border-radius: 5px; /* concentric: 12 - 1 - 6 */
  color: var(--color-ink);
  font-size: 13.5px;
  text-decoration: none;
}
.rail-menu a svg {
  width: 16px;
  height: 16px;
  color: var(--color-intaglio);
}
.rail-menu a[aria-current='page'] svg {
  color: var(--color-crimson);
}
@media (hover: hover) and (pointer: fine) {
  .rail-menu a:hover {
    background: var(--color-row-hover);
  }
}
.rail-menu a[aria-current='page'] {
  background: var(--color-crimson-wash);
  color: var(--color-crimson);
  font-weight: 500;
}
.rail-menu a:focus-visible {
  outline: none;
  box-shadow: var(--shadow-halo);
}
.group-icon:focus-visible {
  outline: 2px solid var(--color-thread);
  outline-offset: -2px;
}
.compact .brand-text,
.compact .nav h2,
.compact .nav .label {
  opacity: 0;
  transition: opacity 100ms var(--ease-out-quint);
}
/* Initials over the sign-out button: the 64px rail still lets the user sign out.
   This switch is instant by design. */
.compact .who {
  flex-direction: column;
  justify-content: center;
  padding: 12px 8px;
}
.compact .me {
  flex: none;
  padding: 0;
}
.compact .me-text,
.compact .me-chev {
  display: none;
}
.compact .me {
  border-radius: 50%;
}

/* Phone: the rail is a drawer. */
@media (max-width: 760px) {
  .rail {
    display: none;
  }
  .rail.open {
    display: flex;
    position: fixed;
    inset: 0 auto 0 0;
    z-index: 40;
    width: min(280px, 86vw);
    animation: drawer-in 240ms var(--ease-out-quint);
  }
  .close {
    display: inline-grid;
    margin-left: auto;
  }
}
@keyframes drawer-in {
  from {
    transform: translateX(-24px);
    opacity: 0;
  }
}
/* Bookings waiting for me (To review items): a small crimson count after the label; on the
   folded rail, a dot on the icon. */
.wait {
  margin-left: auto;
  min-width: 20px;
  padding: 1px 6px;
  border-radius: 10px;
  background: var(--color-crimson);
  color: #fff;
  font-size: 11px;
  font-weight: 600;
  line-height: 16px;
  text-align: center;
}
.compact .wait {
  position: absolute;
  top: 6px;
  right: 6px;
  min-width: 8px;
  width: 8px;
  height: 8px;
  padding: 0;
  overflow: hidden;
  color: transparent;
}
</style>
