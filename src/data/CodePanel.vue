<script setup lang="ts">
// Live view of the generated code (PLAN.md Phase 3): pick a platform, browse its files.
// Regenerated from the project on every change, never edited here (the spec is the source).
import { computed, ref, watch } from 'vue';
import JSZip from 'jszip';
import { EMITTERS } from '../emit';
import { slugOf } from '../export/package';
import { TARGET_NAMES } from '../spec/validate';
import type { Target } from '../spec/types';
import { useProject } from '../store/project';
import Icon from '../app/Icon.vue';

const store = useProject();
const targets = computed(() => store.project.meta.targets.filter((t) => EMITTERS[t]));
const target = ref<Target | undefined>(targets.value[0]);
watch(targets, (ts) => { if (!target.value || !ts.includes(target.value)) target.value = ts[0]; });

const files = computed(() => {
  if (!target.value) return {};
  try {
    return EMITTERS[target.value]!(store.project);
  } catch (e) {
    return { 'SCAFFOLD.md': `${(e as Error).message}\n\nFix the names flagged in the Problems bar and the code will appear here.\n` };
  }
});
const paths = computed(() => Object.keys(files.value).sort((a, b) => (a === 'SCAFFOLD.md' ? -1 : b === 'SCAFFOLD.md' ? 1 : a.localeCompare(b))));
const open = ref('SCAFFOLD.md');
watch(paths, (ps) => { if (!ps.includes(open.value)) open.value = ps[0] ?? ''; });
const short = (path: string) => path.replace(/^app\/src\/main\/(java\/.*?\/(?:ui|hosted)\/|res\/)/, (_m, g: string) => (g.startsWith('java') ? 'java/…/' : 'res/'));

async function download() {
  if (!target.value) return;
  const zip = new JSZip();
  const dir = zip.folder(`${slugOf(store.project)}-${target.value}-scaffold`)!;
  for (const [p, body] of Object.entries(files.value)) dir.file(p, body);
  const blob = await zip.generateAsync({ type: 'blob' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `${slugOf(store.project)}-${target.value}-scaffold.zip`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}
</script>

<template>
  <div class="panel">
    <p class="intro">The code generated from your design. It updates as you edit and is included in the handoff zip. Read-only: change the design, not the code.</p>
    <p v-if="!targets.length" class="muted">No code generator for {{ store.project.meta.targets.map((t) => TARGET_NAMES[t]).join(', ') }} yet.</p>
    <template v-else>
      <div class="bar">
        <span class="ui-seg">
          <button v-for="t in targets" :key="t" :class="{ on: t === target }" @click="target = t">{{ TARGET_NAMES[t] }}</button>
        </span>
        <button class="dl" title="Download just this platform's generated code" @click="download"><Icon name="download" />Download</button>
      </div>
      <ul class="files">
        <li v-for="p in paths" :key="p" :class="{ on: p === open }" :title="p" @click="open = p">{{ short(p) }}</li>
      </ul>
      <pre class="code">{{ files[open] }}</pre>
    </template>
  </div>
</template>

<style scoped>
.panel { padding: 12px 14px; display: flex; flex-direction: column; height: 100%; }
.intro { color: var(--muted); margin: 2px 0 10px; }
.muted { color: var(--muted); }
.bar { display: flex; flex-wrap: wrap; gap: 8px; align-items: center; margin-bottom: 10px; }
.dl { margin-left: auto; }
.files { list-style: none; margin: 0 0 8px; padding: 0; max-height: 30%; overflow: auto; }
.files li { padding: 3px 8px; border-radius: 3px; cursor: pointer; font-family: var(--mono); font-size: 12px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.files li:hover { background: var(--bg); }
.files li.on { background: var(--wash); color: var(--accent); }
.code { flex: 1; min-height: 200px; margin: 0; overflow: auto; padding: 12px; background: var(--bg); border-radius: 4px; font: 12px/1.5 var(--mono); white-space: pre; }
</style>
