<script setup lang="ts">
// "Build plugin": pick one platform, Claude writes the code behind the actions, the user reads
// what came back (state per action, questions, warnings, the code) and downloads the source.
// It never says the plugin is finished: nothing here can compile it (see build.ts).
import { computed, ref, watch } from 'vue';
import JSZip from 'jszip';
import { useProject } from '../store/project';
import Icon from '../app/Icon.vue';
import { buildOpen } from '../app/ui';
import { EDITION, editionTag } from '../export/edition';
import { slugOf } from '../export/package';
import { TARGET_NAMES } from '../spec/validate';
import type { Target } from '../spec/types';
import { isRemembered, loadKey, MODEL, saveKey } from './keys';
import KeyField from './KeyField.vue';
import { buildFiles, checkBuild, type BuildCheck, type BuildReply } from './build';

const store = useProject();
const target = ref<Target>('atak');
const answers = ref('');
const key = ref(loadKey());
const remember = ref(isRemembered());
const busy = ref(false);
const written = ref(0);
const error = ref('');
const result = ref<{ reply: BuildReply; check: BuildCheck } | null>(null);
let abort: AbortController | null = null;

const targets = computed(() => store.project.meta.targets);
const errors = computed(() => store.issues.filter((i) => i.severity === 'error'));
const blocker = computed(() => (errors.value.length ? `Fix ${errors.value.length === 1 ? 'the error' : `the ${errors.value.length} errors`} in Problems first: ${errors.value[0]!.message}`
  : !store.project.actions.length ? 'This design has no actions, so there is no behavior to write. Use Export for agent instead.' : ''));

watch(buildOpen, (open) => {
  if (!open) return;
  if (!targets.value.includes(target.value)) target.value = targets.value[0]!;
  key.value = loadKey();
  remember.value = isRemembered();
});

async function build() {
  error.value = '';
  busy.value = true;
  written.value = 0;
  abort = new AbortController();
  saveKey(key.value.trim(), remember.value);
  try {
    const { requestBuild } = await import('./client');
    const reply = await requestBuild(key.value.trim(), store.project, target.value, {
      answers: answers.value, signal: abort.signal, onProgress: (n) => { written.value = n; },
    });
    result.value = { reply, check: checkBuild(store.project, target.value, reply) };
  } catch (e) {
    const known = (e as Error).name === 'DraftError';
    error.value = known ? (e as Error).message : `Something went wrong: ${(e as Error).message}`;
    if (!known) console.warn('[takui] build failed', e);
  } finally {
    busy.value = false;
    abort = null;
  }
}

async function download() {
  if (!result.value) return;
  const { reply, check } = result.value;
  const name = `${slugOf(store.project)}${editionTag(EDITION)}-${target.value}-source`;
  const zip = new JSZip();
  const dir = zip.folder(name)!;
  for (const [path, data] of Object.entries(buildFiles(store.project, target.value, reply, check, new Date().toISOString().slice(0, 10), MODEL))) dir.file(path, data);
  const a = document.createElement('a');
  a.href = URL.createObjectURL(await zip.generateAsync({ type: 'blob', compression: 'DEFLATE' }));
  a.download = `${name}.zip`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

function close() {
  abort?.abort();
  buildOpen.value = false;
  result.value = null;
  error.value = '';
}
const labelOf = (id: string) => store.project.actions.find((a) => a.id === id)?.label ?? id;
const STATUS = { done: 'Written', partial: 'Partly written', 'not-done': 'Not written' } as const;
</script>

<template>
  <div v-if="buildOpen" class="ui-scrim" @click.self="!busy && close()">
    <div class="ui-dlg dlg" role="dialog" aria-label="Build plugin">
      <header>
        <h2>Build plugin</h2>
        <button class="ui-x" aria-label="Close" @click="close"><Icon name="close" /></button>
      </header>

      <div v-if="!result" class="body">
        <p class="muted">Claude writes the code behind your buttons from each action's description, for one platform. You get source code to read, not a finished plugin: someone with the TAK SDK still has to connect it, compile it and test it.</p>
        <p v-if="blocker" class="err">{{ blocker }}</p>
        <template v-else>
          <div class="row" role="radiogroup" aria-label="Platform">
            <label v-for="t in targets" :key="t"><input v-model="target" type="radio" :value="t" :disabled="busy" /> {{ TARGET_NAMES[t] }}</label>
          </div>
          <label class="ans">Anything Claude should know? <small>optional: a server address, a CoT type, who receives what. Never a password.</small>
            <textarea v-model="answers" rows="3" :disabled="busy" />
          </label>
          <KeyField v-model="key" v-model:remember="remember" :disabled="busy">Each build is one {{ MODEL }} request with your whole design in it. It costs more than a draft: often under a dollar, and up to about $2 for a large plugin.</KeyField>
        </template>
        <p v-if="error" class="err" role="alert">{{ error }}</p>
        <div class="actions">
          <button v-if="busy" @click="abort?.abort()">Cancel</button>
          <button class="primary" :disabled="!!blocker || !key.trim() || busy" @click="build">{{ busy ? (written ? `Writing… ${Math.round(written / 100) / 10}k characters` : 'Thinking… (this can take a few minutes)') : `Build for ${TARGET_NAMES[target]}` }}</button>
        </div>
      </div>

      <div v-else class="body">
        <p v-if="result.check.errors.length" class="err" role="alert">This result can't be used:</p>
        <p v-else class="note"><b>Source code, not tested.</b> It has not been compiled or run in TAK. BUILD-REPORT.md in the download lists what is left.</p>
        <ul v-if="result.check.errors.length" class="err"><li v-for="(e, i) in result.check.errors" :key="i">{{ e }}</li></ul>

        <h3>Actions</h3>
        <ul class="states"><li v-for="a in result.reply.actions" :key="a.id"><span :class="a.status">{{ STATUS[a.status] }}</span> {{ labelOf(a.id) }}</li></ul>
        <template v-if="result.check.warnings.length">
          <h3>Read first</h3>
          <ul class="warn"><li v-for="(w, i) in result.check.warnings" :key="i">{{ w }}</li></ul>
        </template>
        <template v-if="result.reply.questions.length">
          <h3>Claude asks</h3>
          <ul><li v-for="(q, i) in result.reply.questions" :key="i">{{ q }}</li></ul>
          <textarea v-model="answers" rows="3" aria-label="Your answers" placeholder="Answer here, then build again…" />
        </template>
        <details><summary>The code</summary><pre>{{ result.reply.code }}</pre></details>
        <p v-if="error" class="err" role="alert">{{ error }}</p>
        <div class="actions">
          <button v-if="busy" @click="abort?.abort()">Cancel</button>
          <button v-else @click="result = null">Back</button>
          <button :disabled="busy" @click="build">{{ busy ? 'Building…' : 'Build again' }}</button>
          <button class="primary" :disabled="busy || !!result.check.errors.length" @click="download">Download source (.zip)</button>
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
.dlg { max-width: 680px; }
h3 { margin: 20px 0 6px; }
.muted, small { color: var(--muted); } small { font-weight: 400; }
.body > .muted { margin: 0 0 16px; }
.row { display: flex; gap: 8px 20px; flex-wrap: wrap; margin-bottom: 16px; }
.row label { display: inline-flex; align-items: center; gap: 8px; }
.ans { display: block; font-weight: 650; }
textarea { padding: 10px; margin-top: 6px; }
ul { margin: 4px 0; padding-left: 18px; }
.states { list-style: none; padding: 0; } .states li { padding: 3px 0; }
.states span { display: inline-block; min-width: 110px; font-weight: 650; }
.done { color: var(--ok); } .partial, .warn { color: var(--warn); } .not-done, .err { color: var(--err); }
.note { background: var(--bg); border-left: 4px solid var(--warn); padding: 10px 14px; margin: 0; }
summary { margin-top: 14px; font-weight: 650; }
pre { max-height: 40vh; overflow: auto; padding: 12px; background: var(--bg); border-radius: 4px; font: 12px/1.5 var(--mono); }
.actions { display: flex; gap: 8px; justify-content: flex-end; margin-top: 16px; flex-wrap: wrap; }
.actions button { padding: 8px 16px; }
</style>
