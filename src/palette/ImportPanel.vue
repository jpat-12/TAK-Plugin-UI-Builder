<script setup lang="ts">
// "From another project" (R-20): pick one of your saved projects, then add any of its
// elements at the selection. The elements' fields and actions come along (spec/importNodes.ts).
import { computed, ref } from 'vue';
import { CONTAINERS, ELEMENTS } from '../spec/catalog';
import type { Node, Project } from '../spec/types';
import { library } from '../app/projects';
import { useProject } from '../store/project';

const store = useProject();
const open = ref(false);
const pickedId = ref('');
const note = ref('');

const others = computed(() => library.entries.value.filter((e) => e.id !== library.currentId.value));
const source = computed<Project | undefined>(() => (pickedId.value ? library.read(pickedId.value) : undefined));

/** One line per element, indented by depth, so sections show what's inside them */
interface Row { node: Node; depth: number; label: string }
function rows(n: Node, depth: number, out: Row[]) {
  const spec = n.kind === 'container' ? CONTAINERS[n.type as keyof typeof CONTAINERS] : ELEMENTS[n.type];
  const words = [n.props.title, n.props.text, n.props.label, n.props.placeholder].find((v) => typeof v === 'string' && v.trim());
  out.push({ node: n, depth, label: `${spec?.label ?? n.type}${words ? ` · ${String(words).slice(0, 40)}` : ''}` });
  if (n.kind === 'container' && depth < 2) for (const c of n.children) rows(c, depth + 1, out);
}
const screens = computed(() => (source.value?.screens ?? []).map((s) => {
  const out: Row[] = [];
  for (const c of s.root.children) rows(c, 0, out);
  return { id: s.id, title: s.title, rows: out };
}));

function add(n: Node) {
  if (!source.value) return;
  const r = store.importFrom(source.value, [n.id]);
  if (!r) { note.value = 'Select a place that can hold elements first.'; return; }
  const extra = [r.fields.length && `${r.fields.length} data field${r.fields.length > 1 ? 's' : ''}`,
    r.actions.length && `${r.actions.length} action${r.actions.length > 1 ? 's' : ''}`].filter(Boolean);
  note.value = `Added${extra.length ? `, with ${extra.join(' and ')} it uses` : ''}.`;
}
</script>

<template>
  <section class="import">
    <h4><button class="toggle" :aria-expanded="open" @click="open = !open">{{ open ? '▾' : '▸' }} From another project</button></h4>
    <template v-if="open">
      <p v-if="!others.length" class="hint">Your other projects show here once you have more than one.</p>
      <template v-else>
        <select v-model="pickedId" aria-label="Project to copy from">
          <option value="">Pick a project…</option>
          <option v-for="e in others" :key="e.id" :value="e.id">{{ e.name }}</option>
        </select>
        <p v-if="pickedId && !source" class="hint">That project no longer opens.</p>
        <div v-for="s in screens" :key="s.id" class="screen">
          <div class="st">{{ s.title }}</div>
          <p v-if="!s.rows.length" class="hint">Empty screen.</p>
          <button v-for="r in s.rows" :key="r.node.id" class="row" :style="{ paddingLeft: 8 + r.depth * 12 + 'px' }"
            :title="'Add a copy at the selection'" @click="add(r.node)">{{ r.label }}</button>
        </div>
        <p v-if="note" class="hint" role="status">{{ note }}</p>
      </template>
    </template>
  </section>
</template>

<style scoped>
.import { margin-top: 10px; }
.toggle { background: none; border: 0; padding: 0; font: inherit; color: inherit; cursor: pointer; }
select { width: 100%; margin: 4px 0 6px; }
.screen { margin-bottom: 6px; }
.st { font-size: 11px; color: var(--muted); text-transform: uppercase; letter-spacing: .04em; margin: 4px 0 2px; }
.row { display: block; width: 100%; text-align: left; border: 1px solid var(--line); background: var(--panel); color: var(--fg);
  border-radius: 6px; padding: 4px 8px; margin: 2px 0; cursor: pointer; font: inherit; font-size: 12px;
  white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.row:hover { border-color: var(--accent); }
.hint { font-size: 12px; color: var(--muted); margin: 4px 0; }
</style>
