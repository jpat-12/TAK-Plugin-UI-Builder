<script setup lang="ts">
// Palette over spec/catalog.ts. Drag onto the canvas, or click to add at the selection
// (click works on touch screens, where HTML5 drag-and-drop doesn't).
import { computed, ref } from 'vue';
import { CONTAINERS, ELEMENTS, type Category, type ComponentSpec } from '../spec/catalog';
import { useProject } from '../store/project';
import { endDrag, startDrag } from '../canvas/dnd';
import ImportPanel from './ImportPanel.vue';
import Icon from '../app/Icon.vue';

const store = useProject();
const q = ref('');

const GROUPS: { cat: Category; label: string }[] = [
  { cat: 'layout', label: 'Layout' },
  { cat: 'tak', label: 'TAK' },
  { cat: 'input', label: 'Inputs' },
  { cat: 'text', label: 'Text' },
  { cat: 'display', label: 'Display' },
  { cat: 'data', label: 'Lists & tables' },
];

type Item = { kind: 'container' | 'element'; type: string; spec: ComponentSpec };
const items: Item[] = [
  ...Object.entries(CONTAINERS).map(([type, spec]) => ({ kind: 'container' as const, type, spec })),
  ...Object.entries(ELEMENTS).map(([type, spec]) => ({ kind: 'element' as const, type, spec })),
];

const groups = computed(() => {
  const term = q.value.trim().toLowerCase();
  return GROUPS.map((g) => ({
    ...g,
    items: items.filter((i) => i.spec.category === g.cat && (!term || `${i.spec.label} ${i.type} ${i.spec.description}`.toLowerCase().includes(term))),
  })).filter((g) => g.items.length);
});

const targetsWarn = (i: Item) => store.project.meta.targets.filter((t) => i.spec.support[t] === 'approx' || i.spec.support[t] === 'none');

function add(i: Item) {
  const at = store.insertionPoint();
  store.addNode(i.kind, i.type, at.parentId, at.index);
}
</script>

<template>
  <div class="palette">
    <input v-model="q" class="search" type="search" placeholder="Search components…" aria-label="Search components" />
    <section v-for="g in groups" :key="g.cat">
      <h4>{{ g.label }}</h4>
      <button
        v-for="i in g.items"
        :key="i.type"
        class="item"
        :class="i.kind"
        draggable="true"
        :data-tour="'pal-' + i.type"
        :title="i.spec.description + (targetsWarn(i).length ? `\n\nApproximate on: ${targetsWarn(i).join(', ')}` : '')"
        @dragstart="startDrag($event, { op: 'new', kind: i.kind, type: i.type })"
        @dragend="endDrag"
        @click="add(i)"
      >
        <Icon :name="i.type" :size="20" /><span>{{ i.spec.label }}<span v-if="targetsWarn(i).length" class="approx" aria-label="approximate on a selected platform">≈</span></span>
      </button>
    </section>
    <p class="hint">Drag onto the screen, or click to add inside the selected layout block. Items marked <span class="approx">≈</span> are approximate on one of your platforms.</p>
    <ImportPanel />
  </div>
</template>

<style scoped>
.palette { padding: 10px 10px 20px; }
section { display: grid; grid-template-columns: 1fr 1fr; gap: 1px 4px; margin-top: 14px; }
h4 { grid-column: 1 / -1; padding: 0 6px 3px; }
.item { display: grid; grid-template-columns: 20px minmax(0, 1fr); gap: 8px; align-items: center; min-height: 34px; padding: 4px 6px; border: 0; background: none; cursor: grab; text-align: left; line-height: 1.15; }
.item svg { color: var(--accent); }
.item.container svg { color: var(--container); }
.item:active { cursor: grabbing; }
.approx { margin-left: 3px; color: var(--warn); }
.hint { color: var(--muted); font-size: 12.5px; margin: 16px 6px 0; }
</style>
