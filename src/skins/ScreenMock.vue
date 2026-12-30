<script setup lang="ts">
// One screen drawn the way a platform shows it, with no editor controls. The export dialog
// photographs it for the handoff's mockups; the project list and the start-point gallery use it
// as a small picture (Thumb.vue).
import { computed } from 'vue';
import type { Project, Screen, Target } from '../spec/types';
import { bannerIsTitleBar } from '../spec/banner';
import CanvasNode from '../canvas/CanvasNode.vue';
import BannerView from './BannerView.vue';
import { bannerFor } from './banner';
import { themeVars } from './theme';
import { styleOn } from '../spec/style';

const props = defineProps<{ project: Project; screen: Screen; target: Target; tab?: number; width: number }>();
const style = computed(() => styleOn(props.project, props.screen, props.target));
const banner = computed(() => bannerFor(props.project, props.screen, props.target));
/** WearTAK shows a dialog as its one plugin page: no dialog chrome, no close box */
const asDialog = computed(() => props.screen.surface === 'dialog' && props.target !== 'weartak');
</script>

<template>
  <div class="mock skin" :class="['skin-' + target, screen.surface, style && 'st-' + style]" :style="{ width: width + 'px', ...themeVars(project.theme, style) }">
    <div v-if="!bannerIsTitleBar(project, screen, target)" :class="asDialog ? 'd-title' : 'p-title'">
      <span>{{ screen.surface === 'settings' && target === 'atak' ? `Settings › ${screen.title}` : screen.title }}</span>
      <span v-if="screen.surface !== 'dialog' && target !== 'weartak'" class="mx">✕</span>
    </div>
    <BannerView v-if="banner" :look="banner" />
    <div class="mbody"><CanvasNode :node="screen.root" :ctx="{ project, style }" is-root ghost mockup :target="target" :tab="tab" /></div>
    <div v-if="asDialog" class="d-buttons">
      <template v-if="target === 'atak'"><span>CANCEL</span><span>OK</span></template>
      <template v-else><span class="k-btn">Cancel</span><span class="k-btn primary">OK</span></template>
    </div>
  </div>
</template>

<style scoped>
.mock { display: flex; flex-direction: column; }
.mock .mbody { padding: 22px 10px 12px; display: flex; flex-direction: column; }
.mock .mx { color: #888; font-weight: 400; }
</style>
