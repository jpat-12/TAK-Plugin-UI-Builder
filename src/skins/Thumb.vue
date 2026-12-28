<script setup lang="ts">
// A small live picture of a project's first screen. It is the real preview, scaled down, so it
// can never go stale the way a saved image would.
import { computed } from 'vue';
import type { Project, Target } from '../spec/types';
import { SKINNED } from './frames';
import ScreenMock from './ScreenMock.vue';

const props = defineProps<{ project: Project }>();
const WIDTH = 380;
const target = computed<Target>(() => {
  const ts = props.project.meta.targets.filter((t) => SKINNED.includes(t));
  // the watch face is drawn for a round screen, so any other platform makes a better picture
  return ts.find((t) => t !== 'weartak') ?? ts[0] ?? 'atak';
});
const screen = computed(() => props.project.screens.find((s) => s.id === props.project.entry.openScreen) ?? props.project.screens[0]);
</script>

<template>
  <span class="thumb skin" :class="'skin-' + target" aria-hidden="true" inert>
    <ScreenMock v-if="screen" class="shot" :project="project" :screen="screen" :target="target" :width="WIDTH" />
  </span>
</template>

<style scoped>
/* container units let the picture fill whatever column it is put in: 100cqw / 380px as a scale */
.thumb { display: block; position: relative; container-type: inline-size; aspect-ratio: 4 / 3; overflow: hidden; border-radius: 3px; text-align: left; }
.shot { position: absolute; top: 0; left: 0; transform-origin: 0 0; scale: calc(tan(atan2(100cqw, 380px))); }
</style>
