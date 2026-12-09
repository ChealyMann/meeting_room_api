<script setup lang="ts">
// The phone's bottom bar (owner pick A, 9 Dec 2026), for someone with one role: their menu pages
// as tabs (an icon and a short word), then Me (their photo). The open tab is crimson on a soft
// crimson pill; a page's waiting count sits on its tab. Me opens a sheet with My profile, Night
// mode and Sign out. AppShell shows the bar on the tabs' own pages and on My profile.
import { ChevronRight, LogOut, Moon, UserRound } from 'lucide-vue-next'
import { computed, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'

import BaseSwitch from '../components/base/BaseSwitch.vue'
import BottomSheet from '../components/base/BottomSheet.vue'
import { usePrivateImage } from '../composables/usePrivateImage'
import { useWaitingCounts } from '../composables/useWaitingCounts'
import { useSessionStore } from '../stores/session'
import { useUiStore } from '../stores/ui'
import { NAV_ICONS, roleTitle, type NavItem } from './nav'

defineProps<{ tabs: NavItem[] }>()

const route = useRoute()
const router = useRouter()
const session = useSessionStore()
const ui = useUiStore()
const waiting = useWaitingCounts()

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
const roleName = computed(() => roleTitle(session.roleCodes))

const me = ref(false)
const meOn = computed(() => me.value || route.name === 'profile')
watch(
  () => route.fullPath,
  () => (me.value = false),
)
const night = computed({
  get: () => ui.theme === 'dark',
  set: () => ui.toggleTheme(),
})
async function signOut() {
  me.value = false
  await session.signOut()
  await router.push({ name: 'sign-in' })
}
</script>

<template>
  <nav class="bottom-bar" aria-label="Main">
    <RouterLink v-for="t in tabs" :key="t.route" v-slot="{ href, navigate }" :to="{ name: t.route! }" custom>
      <a :href="href" class="tab" :aria-current="!meOn && route.name === t.route ? 'page' : undefined" @click="navigate">
        <span class="pill">
          <component :is="NAV_ICONS[t.icon]" aria-hidden="true" />
          <span v-if="waiting[t.route!]" class="badge" :aria-label="`${waiting[t.route!]} waiting`">{{ waiting[t.route!] }}</span>
        </span>
        <span class="word">{{ t.label }}</span>
      </a>
    </RouterLink>
    <button type="button" class="tab me" :class="{ on: meOn }" aria-haspopup="dialog" :aria-expanded="me" @click="me = true">
      <span class="pill">
        <span class="face" aria-hidden="true">
          <img v-if="photo" :src="photo" alt="" />
          <template v-else>{{ initials }}</template>
        </span>
      </span>
      <span class="word">Me</span>
    </button>
  </nav>

  <BottomSheet :open="me" title="Me" @close="me = false">
    <div class="who">
      <span class="face big" aria-hidden="true">
        <img v-if="photo" :src="photo" alt="" />
        <template v-else>{{ initials }}</template>
      </span>
      <span class="who-text">
        <b>{{ session.user?.name_en }}</b>
        <span>{{ session.user?.email }}</span>
        <em>{{ roleName }}</em>
      </span>
    </div>
    <div class="rows">
      <RouterLink :to="{ name: 'profile' }" class="row" @click="me = false">
        <span class="row-icon"><UserRound aria-hidden="true" /></span>
        <span class="row-word">My profile</span>
        <ChevronRight class="row-go" aria-hidden="true" />
      </RouterLink>
      <div class="row">
        <span class="row-icon"><Moon aria-hidden="true" /></span>
        <label class="row-word" for="me-night">Night mode</label>
        <BaseSwitch id="me-night" v-model="night" />
      </div>
      <button type="button" class="row out" @click="signOut">
        <span class="row-icon"><LogOut aria-hidden="true" /></span>
        <span class="row-word">Sign out</span>
      </button>
    </div>
  </BottomSheet>
</template>

<style scoped>
/* In the page's flow under the content, so nothing hides under it; clear of the home bar. */
.bottom-bar {
  display: flex;
  flex: none;
  padding: 0 max(6px, env(safe-area-inset-right)) env(safe-area-inset-bottom) max(6px, env(safe-area-inset-left));
  border-top: 1px solid var(--color-rule);
  background: var(--color-sheet);
  box-shadow: 0 -6px 20px rgba(42, 28, 19, 0.05);
}
.tab {
  display: flex;
  flex: 1;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 3px;
  min-width: 0;
  height: 64px;
  padding: 0;
  border: 0;
  background: none;
  color: var(--color-intaglio);
  font: inherit;
  text-decoration: none;
  cursor: pointer;
  -webkit-tap-highlight-color: transparent;
  transition: color 120ms ease;
}
.pill {
  position: relative;
  display: grid;
  width: 56px;
  height: 30px;
  place-items: center;
  border-radius: 15px;
  transition: background-color 150ms ease;
}
.pill > svg {
  width: 22px;
  height: 22px;
}
.word {
  max-width: 100%;
  overflow: hidden;
  font-size: 11.5px;
  line-height: 1.3;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.tab[aria-current='page'],
.tab.me.on {
  color: var(--color-crimson);
}
.tab[aria-current='page'] .word,
.tab.me.on .word {
  font-weight: 600;
}
.tab[aria-current='page'] .pill {
  background: var(--color-crimson-wash);
}
.tab:focus-visible {
  outline: none;
}
.tab:focus-visible .pill {
  outline: 2px solid var(--color-crimson);
  outline-offset: 2px;
}
.badge {
  position: absolute;
  top: -3px;
  right: 6px;
  min-width: 18px;
  height: 18px;
  padding: 0 5px;
  box-sizing: border-box;
  border: 2px solid var(--color-sheet);
  border-radius: 9px;
  background: var(--color-crimson-fill);
  color: #fff;
  font-size: 10.5px;
  font-weight: 600;
  font-variant-numeric: tabular-nums;
  line-height: 14px;
  text-align: center;
}
.face {
  display: grid;
  width: 26px;
  height: 26px;
  overflow: hidden;
  place-items: center;
  border-radius: 50%;
  background: var(--color-field-disabled);
  color: var(--color-intaglio);
  font-size: 10.5px;
  font-weight: 600;
  transition: box-shadow 150ms ease;
}
.face img {
  width: 100%;
  height: 100%;
  object-fit: cover;
}
.tab.me.on .face {
  box-shadow: 0 0 0 2px var(--color-crimson);
}
/* The Me sheet. */
.who {
  display: flex;
  align-items: center;
  gap: 14px;
}
.face.big {
  width: 56px;
  height: 56px;
  font-size: 19px;
}
.who-text {
  display: grid;
  min-width: 0;
}
.who-text b {
  font-size: 17px;
  font-weight: 600;
}
.who-text span,
.who-text em {
  overflow: hidden;
  color: var(--color-intaglio);
  font-size: 13px;
  font-style: normal;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.rows {
  margin-top: 16px;
  border-top: 1px solid var(--color-rule);
}
.row {
  display: flex;
  align-items: center;
  gap: 14px;
  width: 100%;
  min-height: 56px;
  padding: 0;
  border: 0;
  border-bottom: 1px solid var(--color-rule);
  background: none;
  color: var(--color-ink);
  font: inherit;
  font-size: 15px;
  text-align: left;
  text-decoration: none;
  cursor: pointer;
  -webkit-tap-highlight-color: transparent;
}
.row:last-child {
  border-bottom: 0;
}
.row-icon {
  display: grid;
  width: 34px;
  height: 34px;
  flex: none;
  place-items: center;
  border-radius: 10px;
  background: var(--color-field-disabled);
  color: var(--color-intaglio);
}
.row-icon svg {
  width: 17px;
  height: 17px;
}
.row-word {
  flex: 1;
  cursor: pointer;
}
.row-go {
  width: 18px;
  height: 18px;
  color: var(--color-ink-off);
}
.row.out {
  color: var(--color-crimson);
  font-weight: 500;
}
.row.out .row-icon {
  background: var(--color-crimson-wash);
  color: var(--color-crimson);
}
.row:focus-visible {
  outline: 2px solid var(--color-crimson);
  outline-offset: -2px;
}
@media (prefers-reduced-motion: reduce) {
  .tab,
  .pill,
  .face {
    transition-duration: 1ms;
  }
}
</style>
