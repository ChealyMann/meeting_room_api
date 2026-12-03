<script setup lang="ts">
// The page area of the shell: the current route's page. Find a room stays alive while a room or
// its booking form is open, so going back (top bar, rail or browser) shows the same filters,
// cards and scroll (owner, 1 Dec 2026). Only the newest kept page is held.
const KEPT = ['FindRoomView']
</script>

<template>
  <!-- Keyed by page: catering packages and IT services share one view and must not share its state. -->
  <RouterView v-slot="{ Component, route }">
    <KeepAlive :include="KEPT" :max="1">
      <component :is="Component" :key="String(route.name)" />
    </KeepAlive>
  </RouterView>
</template>
