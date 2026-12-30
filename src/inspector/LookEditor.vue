<script setup lang="ts">
// "Launch icon & colors": the plugin's own look. Upload a launch icon (resized to a square PNG
// in the spec) and pick custom colors that every screen, preview and mockup uses.
import { computed, ref, watch } from 'vue';
import { contrast, dominantColors, isHex, PLATFORM_BG, UI_CONTRAST } from '../spec/color';
import { STYLE_NAMES } from '../spec/style';
import { STYLES, type Style, type Theme } from '../spec/types';
import { TARGET_NAMES } from '../spec/validate';
import { useProject } from '../store/project';
import { iconFromFile, iconPixels } from './icon';
import Icon from '../app/Icon.vue';
import { PRESETS, themeFrom, type ColorPreset } from './presets';

const store = useProject();
const entry = computed(() => store.project.entry);
const theme = computed<Theme>(() => store.project.theme ?? {});
const targets = computed(() => store.project.meta.targets);

// ---- icon ----
const fileInput = ref<HTMLInputElement | null>(null);
const iconError = ref('');
const dragging = ref(false);
async function useFile(f: File | undefined) {
  iconError.value = '';
  if (!f) return;
  try {
    store.updateEntry({ iconImage: await iconFromFile(f) });
  } catch (e) {
    iconError.value = (e as Error).message;
  }
}
function onDrop(e: DragEvent) {
  dragging.value = false;
  useFile(e.dataTransfer?.files[0]);
}

/** "From my icon": a full color set per main color of the uploaded icon */
const fromIcon = ref<ColorPreset[]>([]);
watch(() => entry.value.iconImage, async (src) => {
  fromIcon.value = [];
  if (!src) return;
  try {
    const colors = dominantColors(await iconPixels(src), 3);
    fromIcon.value = colors.map((c, i) => ({ name: colors.length > 1 ? `From icon ${i + 1}` : 'From icon', theme: themeFrom(c, targets.value) }));
  } catch { /* unreadable image: no suggestions */ }
}, { immediate: true });

// ---- style ----
const STYLE_CARDS: { style: Style | undefined; name: string; hint: string }[] = [
  { style: undefined, name: 'Standard', hint: 'Looks like the rest of each TAK app' },
  ...STYLES.map((s) => ({ style: s, name: STYLE_NAMES[s], hint: { rounded: 'Curved buttons and boxes', phone: 'Grouped rows, like a phone\'s settings' }[s] })),
];
/** What a chosen style can't reach on the platforms this plugin is for */
const styleLimits = computed(() => {
  if (!theme.value.style) return '';
  const out: string[] = [];
  if (targets.value.includes('atak') && store.project.screens.some((s) => s.surface === 'settings')) out.push('ATAK draws its own settings screens');
  if (targets.value.includes('weartak')) out.push('WearTAK draws the watch page itself');
  return out.length ? `${out.join(', and ')}, so the style doesn't show there.` : '';
});

// ---- colors ----
type ColorRole = 'accent' | 'primary' | 'header';
const ROLES: { key: ColorRole; label: string; hint: string; fallback: string }[] = [
  { key: 'accent', label: 'Highlight', hint: 'Headings, the active tab, input underlines, toggles and sliders', fallback: '#33b5e5' },
  { key: 'primary', label: 'Main buttons', hint: 'Buttons set to the "primary" style. Their text turns black or white to stay readable.', fallback: '#2c5f73' },
  { key: 'header', label: 'Title bar', hint: 'The bar across the top of each screen', fallback: '#111111' },
];
const draft = ref<Record<string, string>>({});
function commitHex(key: ColorRole, v: string) {
  const hex = v.trim().startsWith('#') ? v.trim() : '#' + v.trim();
  if (isHex(hex)) store.updateTheme({ [key]: hex.toLowerCase() });
  delete draft.value[key];
}
const applyPreset = (t: Theme) => store.updateTheme({ ...t });
const clearColors = () => store.updateTheme({ accent: undefined, primary: undefined, header: undefined });
const isActive = (t: Theme) => t.accent === theme.value.accent && t.primary === theme.value.primary && t.header === theme.value.header;

/** Accent readability per selected platform, worst first */
const accentCheck = computed(() => {
  const a = theme.value.accent;
  if (!a) return null;
  const rows = targets.value.map((t) => ({ t, r: contrast(a, PLATFORM_BG[t]) })).sort((x, y) => x.r - y.r);
  return { worst: rows[0]!, ok: rows.every((x) => x.r >= UI_CONTRAST) };
});
</script>

<template>
  <div class="look" data-tour="look">
    <h3>Launch icon &amp; colors</h3>
    <div class="row"><span class="l">Button label</span><input :value="entry.label" @input="store.updateEntry({ label: ($event.target as HTMLInputElement).value })" /></div>

    <div class="iconrow">
      <button class="tile" :class="{ drag: dragging }" title="Upload a picture (or drop one here)"
        @click="fileInput?.click()" @dragover.prevent="dragging = true" @dragleave="dragging = false" @drop.prevent="onDrop">
        <img v-if="entry.iconImage" :src="entry.iconImage" alt="Launch icon" />
        <span v-else><Icon name="plus" :size="20" />Icon</span>
      </button>
      <div class="iconside">
        <div class="sizes" v-if="entry.iconImage">
          <img :src="entry.iconImage" width="32" height="32" alt="" /><img :src="entry.iconImage" width="20" height="20" alt="" />
          <span class="muted">toolbar sizes</span>
        </div>
        <div class="buttons">
          <button @click="fileInput?.click()">{{ entry.iconImage ? 'Replace…' : 'Upload picture…' }}</button>
          <button v-if="entry.iconImage" class="danger" @click="store.updateEntry({ iconImage: undefined })">Remove</button>
        </div>
        <p class="muted">PNG, JPG or SVG. A simple shape on a transparent background works best; it's shrunk to a square.</p>
      </div>
      <input ref="fileInput" type="file" accept="image/png,image/jpeg,image/svg+xml,image/webp" hidden @change="useFile(($event.target as HTMLInputElement).files?.[0]); ($event.target as HTMLInputElement).value = ''" />
    </div>
    <p v-if="iconError" class="err">{{ iconError }}</p>
    <div class="row"><span class="l">Icon idea</span><input :value="entry.icon ?? ''" :placeholder="entry.iconImage ? 'optional, e.g. ambulance' : 'or describe one: ambulance'" @input="store.updateEntry({ icon: ($event.target as HTMLInputElement).value || undefined })" /></div>

    <h4 id="style-h">Style</h4>
    <div class="styles" role="group" aria-labelledby="style-h">
      <button v-for="c in STYLE_CARDS" :key="c.name" class="style" :class="{ on: theme.style === c.style }" :aria-pressed="theme.style === c.style" @click="store.updateTheme({ style: c.style })">
        <span class="mini" :class="'m-' + (c.style ?? 'standard')" aria-hidden="true"><i /><i /><b /></span>
        <span class="sname">{{ c.name }}</span><span class="shint">{{ c.hint }}</span>
      </button>
    </div>
    <p class="muted">Changes your plugin's own screens. The app's map, toolbar and menus stay as they are. {{ styleLimits }}</p>

    <h4>Colors</h4>
    <div class="presets">
      <button v-for="pr in [...fromIcon, ...PRESETS]" :key="pr.name" class="preset" :class="{ on: isActive(pr.theme) }" :title="pr.name" @click="applyPreset(pr.theme)">
        <i :style="{ background: pr.theme.header }" /><i :style="{ background: pr.theme.primary }" /><i :style="{ background: pr.theme.accent }" />
        <span>{{ pr.name }}</span>
      </button>
    </div>
    <div v-for="r in ROLES" :key="r.key" class="crow" :title="r.hint">
      <span class="l">{{ r.label }}</span>
      <input type="color" :value="theme[r.key] ?? r.fallback" :aria-label="r.label + ' color'" @input="store.updateTheme({ [r.key]: ($event.target as HTMLInputElement).value })" />
      <input class="hex" :class="{ unset: !theme[r.key] }" :value="draft[r.key] ?? theme[r.key] ?? 'default'" spellcheck="false"
        @focus="draft[r.key] = theme[r.key] ?? ''" @input="draft[r.key] = ($event.target as HTMLInputElement).value"
        @change="commitHex(r.key, ($event.target as HTMLInputElement).value)" @blur="delete draft[r.key]" />
      <button v-if="theme[r.key]" class="reset" title="Use the platform's own color" @click="store.updateTheme({ [r.key]: undefined })"><Icon name="reset" /></button>
    </div>
    <p v-if="accentCheck" :class="accentCheck.ok ? 'ok' : 'err'">
      {{ accentCheck.ok ? 'Highlight is easy to see' : 'Highlight is hard to see' }} on
      {{ TARGET_NAMES[accentCheck.worst.t] }}'s dark panel ({{ accentCheck.worst.r.toFixed(1) }}:1, aim for {{ UI_CONTRAST }}:1 or more).
    </p>
    <div class="buttons">
      <button v-if="theme.accent || theme.primary || theme.header" @click="clearColors">Use platform colors</button>
    </div>
    <p class="muted">The launch button is the ATAK toolbar tool, CloudTAK's home-menu icon, WinTAK's ribbon button, TAKX's toolbar button and WearTAK's entry in the watch's plugin list. Colors apply to every screen.</p>
  </div>
</template>

<style scoped>
h3 { margin: 22px 0 10px; padding-top: 18px; border-top: 1px solid var(--line); }
h4 { margin: 18px 0 8px; }
.row { display: grid; grid-template-columns: 92px minmax(0, 1fr); gap: 8px; align-items: center; margin: 7px 0; }
.row.top { align-items: start; }
.l { color: var(--muted); }
.buttons { display: flex; gap: 8px; flex-wrap: wrap; margin: 6px 0; }
.err { color: var(--err); } .ok { color: var(--ok); }
.err, .ok { margin: 6px 0; }
.muted { color: var(--muted); font-size: 12.5px; margin: 6px 0; }
.iconrow { display: grid; grid-template-columns: 72px 1fr; gap: 12px; align-items: start; margin: 12px 0; }
/* dark checkerboard: TAK toolbars are dark, and transparency should be visible */
.tile, .tile:hover { width: 72px; height: 72px; padding: 6px; border: 1px solid var(--edge); border-radius: 4px;
  background: #1c1c1c repeating-conic-gradient(#262626 0 25%, #1c1c1c 0 50%) 0 0 / 12px 12px; color: #d5d5d5; }
.tile.drag { outline: 3px solid var(--accent); }
.tile img { width: 100%; height: 100%; object-fit: contain; }
.tile span { display: flex; flex-direction: column; align-items: center; gap: 2px; }
.sizes { display: flex; gap: 8px; align-items: center; }
.sizes img { background: #1c1c1c; border-radius: 3px; padding: 3px; }
.styles { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 6px; }
.style { display: flex; flex-direction: column; align-items: stretch; justify-content: flex-start; gap: 3px; padding: 6px; text-align: left; white-space: normal; }
.style.on { background: var(--wash); border-color: var(--accent); box-shadow: inset 0 0 0 1px var(--accent); }
.sname { font-weight: 650; }
.shint { color: var(--muted); font-size: 12px; line-height: 1.3; }
/* tiny drawings of two inputs and a button; always dark, like the panels they stand for */
.mini { display: flex; flex-direction: column; gap: 5px; padding: 8px; margin-bottom: 3px; background: #1c1c1c; border-radius: 3px; }
.mini i { height: 11px; border-bottom: 2px solid #33b5e5; }
.mini b { height: 12px; margin-top: 2px; background: #2c5f73; }
.m-rounded i { border: 0; border-radius: 6px; background: #3a3e42; }
.m-rounded b { border-radius: 99px; background: #2f7f9e; }
.m-phone { background: #0e1012; }
.m-phone i { border: 0; border-radius: 4px 4px 0 0; background: linear-gradient(90deg, transparent 8%, #f4f5f6 0 38%, transparent 0 66%, #9aa1a9 0 92%, transparent 0) center / 100% 3px no-repeat #2b2f35; }
.m-phone i + i { margin-top: -4px; border-radius: 0 0 4px 4px; }
.m-phone b { border-radius: 4px; background: #2673d9; }
.presets { display: grid; grid-template-columns: 1fr 1fr; gap: 4px; margin-bottom: 12px; }
.preset { justify-content: flex-start; gap: 0; padding: 4px 6px; border-color: transparent; background: none; text-align: left; }
.preset.on { background: var(--wash); border-color: var(--accent); }
.preset i { width: 12px; height: 20px; flex: none; }
.preset span { margin-left: 8px; }
.crow { display: grid; grid-template-columns: 92px 34px minmax(0, 1fr) 28px; gap: 8px; align-items: center; margin: 7px 0; }
.hex { font-family: var(--mono); font-size: 12.5px; }
.hex.unset { color: var(--muted); }
.reset { padding: 5px; border-color: transparent; background: none; }
</style>
