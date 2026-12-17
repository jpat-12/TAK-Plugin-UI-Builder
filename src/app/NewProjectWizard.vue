<script setup lang="ts">
// "New…" wizard: asks a few questions (start point, name, platforms), builds the project from
// the answers (setup.ts), then starts the look-around tour. Also greets a first-time visitor.
import { computed, nextTick, onMounted, ref, watch } from 'vue';
import { newProject } from '../spec/factory';
import { loadProject } from '../spec/load';
import { TARGETS, type Project, type Target } from '../spec/types';
import { TARGET_NAMES } from '../spec/validate';
import { useProject } from '../store/project';
import { TEMPLATES } from '../templates';
import { hasOriented, isFirstVisit, markWelcomed, startTour } from '../tour/state';
import { applySetup, checkAnswers, extractPrompt, packagePrefix, suggestPackageId, TARGET_BLURBS, type SetupAnswers } from './setup';
import { wizardOpen, wizardStart } from './ui';
import { readProjectFile } from './openFile';
import { startProject } from './projects';
import roundTrip from '../../docs/ROUND-TRIP.md?raw';

const store = useProject();
const STEPS = ['Start', 'Name', 'Platforms', 'Finish'] as const;
const step = ref(0);
const firstVisit = ref(false);

// ---- step 1: start point ----
const BLANK = 'blank';
const startId = ref(BLANK);
const groups = (['Start from', 'Examples'] as const).map((g) => ({ g, items: TEMPLATES.filter((t) => t.group === g) }));
function baseFor(id: string): Project {
  const t = TEMPLATES.find((x) => x.id === id);
  const r = t && loadProject(t.raw);
  return r && r.ok ? r.project : newProject();
}
const base = ref<Project>(newProject());
const startName = computed(() => (startId.value === BLANK ? 'Blank'
  : startId.value === IMPORT ? `Imported from ${importedFrom.value}`
  : TEMPLATES.find((t) => t.id === startId.value)?.name ?? 'Blank'));

// ---- step 1, import: an agent reads an existing plugin and writes a project file ----
const IMPORT = 'import';
const importing = ref(false);
const PROMPT = extractPrompt(roundTrip, 1) ?? '';
const copied = ref(false);
const importError = ref('');
const importedFrom = ref('');
const dragOver = ref(false);
async function copyPrompt() {
  try { await navigator.clipboard.writeText(PROMPT); } catch {
    // clipboard blocked (http, old browser): select the text so Ctrl+C works
    const pre = document.querySelector('.prompt pre');
    if (pre) window.getSelection()?.selectAllChildren(pre);
    return;
  }
  copied.value = true;
  setTimeout(() => { copied.value = false; }, 2000);
}
async function onImportFile(f: File | undefined) {
  importError.value = '';
  if (!f) return;
  const r = await readProjectFile(f);
  if (!r.ok) { importError.value = r.message; return; }
  importedFrom.value = r.from;
  startId.value = IMPORT;
  base.value = r.project;
  a.value = fresh(r.project, false);
  pkgTouched.value = true; // an imported plugin already has its real package id
  importing.value = false;
  step.value = 1;
}

// ---- steps 2–3: answers ----
const a = ref<SetupAnswers>(fresh(newProject(), true));
const pkgTouched = ref(false);
function fresh(p: Project, blank: boolean): SetupAnswers {
  return {
    name: blank ? '' : p.meta.name,
    description: p.meta.description,
    packageId: p.meta.packageId,
    author: p.meta.author ?? '',
    targets: [...p.meta.targets],
    surface: blank ? 'pane' : undefined,
  };
}
function pickStart(id: string) {
  startId.value = id;
  base.value = baseFor(id);
  a.value = fresh(base.value, id === BLANK);
  pkgTouched.value = false;
  step.value = 1;
}
/** the package id follows the name as it's typed, until the user edits the id themselves */
function onName() {
  const n = a.value.name;
  if (!pkgTouched.value && n.trim()) a.value.packageId = suggestPackageId(n, packagePrefix(base.value.meta.packageId));
}
function toggle(t: Target) {
  a.value.targets = a.value.targets.includes(t) ? a.value.targets.filter((x) => x !== t) : [...a.value.targets, t];
}
const allOn = computed(() => a.value.targets.length === TARGETS.length);
const problems = computed(() => checkAnswers(a.value));
const stepOk = computed(() => {
  if (step.value === 1) return !!a.value.name.trim() && !problems.value.some((p) => p.startsWith('Package'));
  if (step.value === 2) return a.value.targets.length > 0;
  return problems.value.length === 0;
});

// ---- step 4: create ----
const showAround = ref(true);
const nameInput = ref<HTMLInputElement | null>(null);

function reset() {
  step.value = 0;
  importing.value = wizardStart.value === 'import';
  wizardStart.value = 'pick';
  importError.value = '';
  startId.value = BLANK;
  base.value = newProject();
  a.value = fresh(base.value, true);
  pkgTouched.value = false;
  showAround.value = !hasOriented();
}
watch(wizardOpen, (on) => { if (on) reset(); });
watch(step, async (s) => { if (s === 1) { await nextTick(); nameInput.value?.focus(); } });

function close() {
  wizardOpen.value = false;
  markWelcomed();
}
function next() {
  if (!stepOk.value) return;
  if (step.value < STEPS.length - 1) step.value++;
  else create();
}
function create() {
  if (problems.value.length) return;
  // a new entry in the project list: whatever was open before stays there
  startProject(applySetup(base.value, a.value));
  firstVisit.value = false;
  close();
  if (showAround.value) startTour('orient');
}

onMounted(() => {
  if (isFirstVisit() && !store.project.screens.some((sc) => sc.root.children.length)) {
    firstVisit.value = true;
    wizardOpen.value = true;
  }
});
</script>

<template>
  <div v-if="wizardOpen" class="scrim" @click.self="close" @keydown.esc="close">
    <div class="wiz" role="dialog" aria-label="New project">
      <header>
        <h2>{{ firstVisit ? 'Welcome! Let\'s set up your plugin' : 'New project' }}</h2>
        <button class="x" aria-label="Close" @click="close">✕</button>
      </header>
      <ol class="steps">
        <li v-for="(label, k) in STEPS" :key="label" :class="{ on: k === step, done: k < step }">
          <button :disabled="k > step" @click="step = k"><span>{{ k < step ? '✓' : k + 1 }}</span>{{ label }}</button>
        </li>
      </ol>

      <!-- 1 · start point -->
      <section v-if="step === 0 && importing" class="imp">
        <p class="lead">Bring in a plugin that's already built. Your coding agent reads its code and writes a project file this builder can open.</p>
        <ol>
          <li>Open the plugin's code in your coding agent (Claude Code, for example).</li>
          <li>Copy this prompt and paste it in. The agent doesn't change any plugin code.
            <div class="prompt">
              <button class="copy" @click="copyPrompt">{{ copied ? '✓ Copied' : 'Copy prompt' }}</button>
              <pre>{{ PROMPT }}</pre>
            </div>
          </li>
          <li>Upload what it made: <code>takui/&lt;name&gt;.takui.json</code>, or a zip of the <code>takui</code> folder.
            <label class="drop" :class="{ over: dragOver }" @dragover.prevent="dragOver = true" @dragleave="dragOver = false"
              @drop.prevent="dragOver = false; onImportFile($event.dataTransfer?.files[0])">
              <input type="file" accept=".json,.zip,application/json,application/zip" @change="onImportFile(($event.target as HTMLInputElement).files?.[0]); ($event.target as HTMLInputElement).value = ''" />
              <b>Choose a file</b> or drop it here
            </label>
          </li>
        </ol>
        <p v-if="importError" class="err pre">{{ importError }}</p>
        <p class="muted">Later, to send your changes back to the code, use Prompt 2 in the builder's round-trip guide (docs/ROUND-TRIP.md).</p>
      </section>

      <section v-else-if="step === 0">
        <p class="lead">What would you like to start from? A template gets you further along. You can change everything later.</p>
        <div class="grid">
          <button class="card blank" :class="{ sel: startId === BLANK }" data-tour="wiz-blank" @click="pickStart(BLANK)">
            <span class="icon">＋</span><b>Blank</b><small>An empty screen. Build it yourself.</small>
          </button>
          <button class="card" :class="{ sel: startId === IMPORT }" data-tour="wiz-import" @click="importing = true">
            <span class="icon">⇪</span><b>Import an existing plugin</b><small>Your coding agent turns a built plugin into a project here.</small>
          </button>
        </div>
        <template v-for="grp in groups" :key="grp.g">
          <h3>{{ grp.g }}</h3>
          <div class="grid">
            <button v-for="t in grp.items" :key="t.id" class="card" :class="{ sel: startId === t.id }" :data-tour="'tpl-' + t.id" @click="pickStart(t.id)">
              <span class="icon">{{ t.icon }}</span><b>{{ t.name }}</b><small>{{ t.blurb }}</small>
            </button>
          </div>
        </template>
      </section>

      <!-- 2 · name and details -->
      <section v-else-if="step === 1" @keydown.enter.exact="($event.target as HTMLElement).tagName !== 'TEXTAREA' && next()">
        <p class="lead">What's your plugin called? This name shows on its launch button and at the top of its screen.</p>
        <label class="f">Plugin name
          <input ref="nameInput" v-model="a.name" @input="onName" placeholder="e.g. Shift Check-In" spellcheck="true" />
        </label>
        <label class="f">What does it do? <small>(optional, one or two sentences)</small>
          <textarea v-model="a.description" rows="2" placeholder="e.g. Lets team members report whether they're fit for duty at the start of a shift." />
        </label>
        <div v-if="a.surface" class="f">How should it open?
          <div class="opts">
            <label :class="{ sel: a.surface === 'pane' }"><input v-model="a.surface" type="radio" value="pane" /><b>Side panel</b><small>Slides in beside the map. Best for most plugins.</small></label>
            <label :class="{ sel: a.surface === 'dialog' }"><input v-model="a.surface" type="radio" value="dialog" /><b>Pop-up</b><small>A small box in the middle of the screen, for quick one-off tasks.</small></label>
          </div>
        </div>
        <details class="more">
          <summary>Developer details <small>(filled in for you)</small></summary>
          <label class="f">Package id <small>(lowercase, dot-separated; your coding agent uses it as the app id)</small>
            <input v-model="a.packageId" class="mono" spellcheck="false" @input="pkgTouched = true" />
          </label>
          <label class="f">Author or team <small>(optional)</small>
            <input v-model="a.author" placeholder="e.g. County SAR IT" />
          </label>
        </details>
        <p v-for="p in problems.filter((x) => !x.startsWith('Pick'))" :key="p" class="err">{{ p }}</p>
      </section>

      <!-- 3 · platforms -->
      <section v-else-if="step === 2">
        <p class="lead">Which TAK apps should this plugin run on? Pick every one you want. It's one design for all of them.</p>
        <p class="tip">ℹ The preview switch above the canvas only shows the platforms you tick here. You can add or remove platforms later under <b>Plugin → Platforms</b> in the right-hand panel.</p>
        <div class="plats">
          <label v-for="t in TARGETS" :key="t" class="plat" :class="{ sel: a.targets.includes(t) }">
            <input type="checkbox" :checked="a.targets.includes(t)" @change="toggle(t)" />
            <span><b>{{ TARGET_NAMES[t] }}</b> <em>{{ TARGET_BLURBS[t].device }}</em><small>{{ TARGET_BLURBS[t].blurb }}</small></span>
          </label>
        </div>
        <button class="link" @click="a.targets = allOn ? ['atak'] : [...TARGETS]">{{ allOn ? 'Just ATAK' : 'Select all' }}</button>
        <p v-if="!a.targets.length" class="err">Pick at least one platform.</p>
      </section>

      <!-- 4 · summary -->
      <section v-else>
        <p class="lead">Here's your project. Create it when you're ready.</p>
        <dl class="sum">
          <dt>Name</dt><dd>{{ a.name }}</dd>
          <dt>Starts from</dt><dd>{{ startName }}<template v-if="a.surface"> · {{ a.surface === 'pane' ? 'side panel' : 'pop-up' }}</template></dd>
          <dt>Platforms</dt><dd>{{ TARGETS.filter((t) => a.targets.includes(t)).map((t) => TARGET_NAMES[t]).join(', ') }}</dd>
          <template v-if="a.description.trim()"><dt>Does</dt><dd>{{ a.description }}</dd></template>
          <dt>Package id</dt><dd class="mono">{{ a.packageId }}</dd>
        </dl>
        <label class="check"><input v-model="showAround" type="checkbox" /> Show me around after it opens (30 seconds)</label>
        <p v-for="p in problems" :key="p" class="err">{{ p }}</p>
      </section>

      <footer>
        <button v-if="step > 0" @click="step--">Back</button>
        <button v-else-if="importing" @click="importing = false">Back</button>
        <span class="spacer" />
        <button v-if="firstVisit && step === 0" class="ghost" @click="close">Skip, I'll explore</button>
        <button v-if="step > 0" class="primary" :disabled="!stepOk" @click="next">{{ step === STEPS.length - 1 ? 'Create project' : 'Next' }}</button>
      </footer>
    </div>
  </div>
</template>

<style scoped>
.scrim { position: fixed; inset: 0; background: rgba(0, 0, 0, .45); display: flex; align-items: center; justify-content: center; z-index: 50; padding: 16px; }
.wiz { background: var(--panel); color: var(--fg); border-radius: 10px; width: min(760px, 100%); max-height: 90vh; display: flex; flex-direction: column; box-shadow: 0 20px 60px rgba(0,0,0,.4); }
header { display: flex; justify-content: space-between; align-items: center; padding: 16px 20px 0; }
h2 { margin: 0; font-size: 18px; } h3 { margin: 16px 0 8px; font-size: 12px; text-transform: uppercase; letter-spacing: .06em; color: var(--muted); }
.x { border: 0; background: none; color: var(--muted); font-size: 16px; cursor: pointer; }
.steps { display: flex; gap: 4px; list-style: none; margin: 12px 20px 0; padding: 0 0 10px; border-bottom: 1px solid var(--line); }
.steps li { flex: 1; }
.steps button { width: 100%; display: flex; align-items: center; gap: 6px; border: 0; background: none; color: var(--muted); font: inherit; font-size: 12px; padding: 2px 0; cursor: pointer; }
.steps button:disabled { cursor: default; }
.steps span { width: 20px; height: 20px; border-radius: 50%; display: inline-grid; place-items: center; background: var(--bg); border: 1px solid var(--line); font-size: 11px; }
.steps .on button { color: var(--fg); font-weight: 600; } .steps .on span { background: var(--accent); border-color: var(--accent); color: #fff; }
.steps .done span { background: color-mix(in srgb, var(--ok) 20%, var(--panel)); border-color: var(--ok); color: var(--ok); }
section { padding: 12px 20px; overflow: auto; flex: 1; min-height: 0; }
.lead { margin: 0 0 10px; font-size: 14px; }
.tip { margin: 0 0 10px; padding: 8px 10px; border-radius: 6px; background: color-mix(in srgb, var(--accent) 10%, var(--panel)); font-size: 12px; }
.grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(200px, 1fr)); gap: 8px; margin-top: 8px; }
.card { display: grid; grid-template-columns: 34px 1fr; grid-template-rows: auto auto; column-gap: 8px; text-align: left; font: inherit; padding: 10px; border: 1px solid var(--line); border-radius: 8px; background: var(--bg); color: var(--fg); cursor: pointer; }
.card:hover, .card.sel { border-color: var(--accent); }
.icon { grid-row: span 2; font-size: 22px; line-height: 34px; text-align: center; }
.card small { color: var(--muted); font-size: 12px; }
.blank .icon { color: var(--accent); }
.f { display: flex; flex-direction: column; gap: 4px; margin: 0 0 12px; font-size: 12px; font-weight: 600; }
.f small, .more summary small { font-weight: 400; color: var(--muted); }
input:not([type='checkbox']):not([type='radio']), textarea { font: inherit; font-size: 13px; font-weight: 400; padding: 6px 8px; border: 1px solid var(--line); border-radius: 6px; background: var(--bg); color: var(--fg); }
.mono { font-family: ui-monospace, Consolas, monospace; }
.opts { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; font-weight: 400; }
.opts label, .plat { display: grid; grid-template-columns: auto 1fr; column-gap: 8px; padding: 8px 10px; border: 1px solid var(--line); border-radius: 8px; background: var(--bg); cursor: pointer; }
.opts label input { grid-row: span 2; }
.opts small, .plat small { color: var(--muted); font-size: 12px; display: block; }
.opts .sel, .plat.sel { border-color: var(--accent); background: color-mix(in srgb, var(--accent) 8%, var(--bg)); }
.plats { display: grid; grid-template-columns: repeat(auto-fill, minmax(320px, 1fr)); gap: 8px; }
.plat em { font-style: normal; color: var(--muted); font-size: 12px; margin-left: 4px; }
.more { margin: 4px 0 8px; } .more summary { cursor: pointer; font-size: 12px; margin-bottom: 8px; }
.link { border: 0; background: none; color: var(--accent); font: inherit; font-size: 12px; padding: 6px 0; cursor: pointer; }
.sum { display: grid; grid-template-columns: 110px 1fr; gap: 6px 10px; margin: 0 0 14px; font-size: 13px; }
.sum dt { color: var(--muted); } .sum dd { margin: 0; }
.check { display: flex; align-items: center; gap: 6px; font-size: 13px; }
.err { color: var(--err); font-size: 12px; margin: 4px 0 0; } .err.pre { white-space: pre-wrap; }
.imp ol { margin: 0; padding-left: 20px; display: flex; flex-direction: column; gap: 10px; font-size: 13px; }
.prompt { position: relative; margin-top: 6px; border: 1px solid var(--line); border-radius: 8px; background: var(--bg); }
.prompt pre { margin: 0; padding: 10px; max-height: 220px; overflow: auto; font: 11px/1.45 ui-monospace, Consolas, monospace; white-space: pre-wrap; }
.copy { position: absolute; top: 6px; right: 14px; font: inherit; font-size: 12px; font-weight: 600; padding: 5px 12px; border: 1px solid var(--accent); border-radius: 6px; background: var(--accent); color: #fff; cursor: pointer; }
.drop { display: block; margin-top: 6px; padding: 18px; text-align: center; border: 2px dashed var(--line); border-radius: 8px; cursor: pointer; color: var(--muted); }
.drop b { color: var(--accent); } .drop.over, .drop:hover { border-color: var(--accent); }
.drop input { display: none; }
.muted { color: var(--muted); font-size: 12px; margin-top: 12px; }
code { font: 12px ui-monospace, Consolas, monospace; background: var(--bg); padding: 0 3px; border-radius: 3px; }
footer { display: flex; gap: 6px; padding: 12px 20px; border-top: 1px solid var(--line); }
.spacer { flex: 1; }
footer button { font: inherit; font-size: 13px; padding: 6px 14px; border: 1px solid var(--line); border-radius: 6px; background: var(--bg); color: var(--fg); cursor: pointer; }
footer button:disabled { opacity: .4; cursor: default; }
.primary { background: var(--accent) !important; border-color: var(--accent) !important; color: #fff !important; font-weight: 600; }
.ghost { border-color: transparent !important; background: none !important; color: var(--muted) !important; }
@media (max-width: 600px) { .opts { grid-template-columns: 1fr; } .steps button { font-size: 0; } .steps span { font-size: 11px; } }
</style>
