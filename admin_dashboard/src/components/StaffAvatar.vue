<script setup lang="ts">
// A person's round photo (it needs the token, so it is loaded as a blob), or their initials on
// crimson wash while it loads or when they have none. The name is said by the text beside it.
// `tinted`: the initials on one of four soft tones picked from the name, so faces side by side
// are told apart (the Assign IT Staff pop-up, owner pick V1, 7 Dec 2026).
import { computed } from 'vue'

import { usePrivateImage } from '../composables/usePrivateImage'

const props = withDefaults(defineProps<{ name: string; photo: string | null; size?: number; tinted?: boolean }>(), {
  size: 32,
  tinted: false,
})

// Faces are kept once loaded, so they show at once wherever they come back.
const { imageUrl } = usePrivateImage(() => props.photo, () => null, true)
const initials = computed(() =>
  props.name
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((word) => word.charAt(0).toUpperCase())
    .join(''),
)
const TONES = ['crimson', 'ok', 'warn', 'ink'] as const
const tone = computed(() => {
  if (!props.tinted) return null
  let sum = 0
  for (const ch of props.name) sum = (sum * 31 + ch.charCodeAt(0)) >>> 0
  return TONES[sum % TONES.length]
})
</script>

<template>
  <span class="staff-avatar" :class="tone && `tone-${tone}`" :style="{ width: `${size}px`, height: `${size}px`, fontSize: `${Math.round(size * 0.34)}px` }" aria-hidden="true">
    <img v-if="imageUrl" :src="imageUrl" alt="" />
    <template v-else>{{ initials }}</template>
  </span>
</template>

<style scoped>
.staff-avatar {
  display: inline-grid;
  flex: none;
  place-items: center;
  overflow: hidden;
  border-radius: 50%;
  background: var(--color-crimson-wash);
  color: var(--color-crimson);
  font-weight: 600;
  line-height: 1;
}
/* Soft tones from the theme's own colours, so they follow the night theme too. */
.tone-ok {
  background: color-mix(in srgb, var(--color-ok) 13%, var(--color-sheet));
  color: var(--color-ok);
}
.tone-warn {
  background: color-mix(in srgb, var(--color-warn) 13%, var(--color-sheet));
  color: var(--color-warn);
}
.tone-ink {
  background: color-mix(in srgb, var(--color-intaglio) 13%, var(--color-sheet));
  color: var(--color-intaglio);
}
img {
  width: 100%;
  height: 100%;
  object-fit: cover;
}
</style>
