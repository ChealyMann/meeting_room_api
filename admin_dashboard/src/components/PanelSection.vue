<script setup lang="ts">
// One group in a booking panel tab (owner pick, 21 Dec 2026, look A "Ticket"; it replaces the
// light card of 16 Nov): no box, a small heading in sentence case (and something on its right),
// then its rows on hairlines. Every tab is made of these, so Details, Files and History look alike.
defineProps<{ title: string }>()
</script>

<template>
  <section class="panel-section">
    <h3>
      <span>{{ title }}</span>
      <slot name="extra" />
    </h3>
    <slot />
  </section>
</template>

<style scoped>
.panel-section + .panel-section {
  margin-top: 22px;
}
h3 {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 8px;
  margin: 0 0 2px;
  font-size: 13px;
  font-weight: 600;
  color: var(--color-ink);
}
</style>
