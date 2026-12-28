<script setup lang="ts">
// One line drawing from icons.ts. Decorative: the button or label around it carries the words.
import { computed } from 'vue';
import { ICONS } from './icons';

const props = defineProps<{ name: string; size?: number }>();
const body = computed(() => ICONS[props.name] ?? '');
</script>

<template>
  <svg class="ico" :width="size ?? 16" :height="size ?? 16" viewBox="0 0 20 20" aria-hidden="true" v-html="body" />
</template>

<style scoped>
.ico { flex: none; fill: none; stroke: currentColor; stroke-width: 1.6; stroke-linejoin: round; stroke-linecap: round; }
</style>
