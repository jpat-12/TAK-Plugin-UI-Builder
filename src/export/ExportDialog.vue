<script setup lang="ts">
// Export: readiness checks → handoff settings → preview → zip / prompt / HANDOFF.md.
// Errors block export (PLAN.md: the agent can't build from a broken spec); warnings and
// spelling don't. Mockups are rendered by mounting each screen off-screen in mockup mode and
// capturing it with html-to-image, so they come from the same rendering code as the canvas.
import { computed, nextTick, ref } from 'vue';
import { toBlob } from 'html-to-image';
import { useProject } from '../store/project';
import { SKINNED } from '../skins/frames';
import ScreenMock from '../skins/ScreenMock.vue';
import Icon from '../app/Icon.vue';
import { frameFor } from '../canvas/view';
import { TARGET_NAMES } from '../spec/validate';
import type { Screen, Target } from '../spec/types';
import { buildHandoff, buildPrompt } from './handoff';
import { buildZip, handoffName, tabsOf, type RenderedMockup } from './package';
import { EDITION } from './edition';
import { exportOpen } from './state';

const store = useProject();
const p = computed(() => store.project);
const today = () => new Date().toISOString().slice(0, 10);

const errors = computed(() => store.issues.filter((i) => i.severity === 'error'));
const warnings = computed(() => store.issues.filter((i) => i.severity === 'warning'));
const blocked = computed(() => errors.value.length > 0);

const mockTargets = computed(() => p.value.meta.targets.filter((t) => SKINNED.includes(t)));
const withMockups = ref(true);
const withScaffold = ref(true);
const codeTargets = computed(() => p.value.meta.targets);
const preview = computed(() => buildHandoff(p.value, { generatedAt: today() }));

const busy = ref('');
const done = ref('');

// ---- mockup rendering ----
const job = ref<{ target: Target; screen: Screen; tab?: number } | null>(null);
const stage = ref<HTMLElement | null>(null);
const paneWidth = (t: Target) => Math.min(frameFor(t).pane, 560);
const frame = () => new Promise<void>((r) => requestAnimationFrame(() => requestAnimationFrame(() => r())));

async function renderMockups(): Promise<RenderedMockup[]> {
  const out: RenderedMockup[] = [];
  // tabbed screens render once per tab, so the agent sees every tab's content
  type Shot = { screen: Screen; tab?: number; label?: string };
  const shots = p.value.screens.flatMap((screen): Shot[] => {
    const tabs = tabsOf(screen);
    return tabs.length ? tabs.map((label, tab) => ({ screen, tab, label })) : [{ screen }];
  });
  const total = mockTargets.value.length * shots.length;
  for (const target of mockTargets.value) {
    for (const { screen, tab, label } of shots) {
      busy.value = `Rendering mockup ${out.length + 1} of ${total}…`;
      job.value = { target, screen, tab };
      await nextTick();
      await frame();
      // skipFonts: the previews use system fonts only; without it the builder's own fonts are packed into every picture
      const blob = await toBlob(stage.value!.firstElementChild as HTMLElement, { pixelRatio: 2, skipFonts: true });
      if (blob) out.push({ target, screen: screen.id, tab, label, png: new Uint8Array(await blob.arrayBuffer()) });
    }
  }
  job.value = null;
  return out;
}

function download(blob: Blob, name: string) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

async function onZip() {
  done.value = '';
  try {
    const shots = withMockups.value ? await renderMockups() : [];
    busy.value = 'Building zip…';
    download(await buildZip(p.value, today(), shots, withScaffold.value), `${handoffName(p.value)}.zip`);
    done.value = `Downloaded ${handoffName(p.value)}.zip. Unzip it, open the folder in Claude Code, and paste PROMPT.md.`;
  } catch (e) {
    console.warn('[takui] export failed', e);
    done.value = `Export failed: ${(e as Error).message}`;
  } finally {
    busy.value = '';
    job.value = null;
  }
}

async function onCopyPrompt() {
  const text = buildPrompt(p.value, 'inline', buildHandoff(p.value, { generatedAt: today() }));
  try {
    await navigator.clipboard.writeText(text);
  } catch {
    // clipboard API blocked (permissions / insecure context): fall back to a selectable textarea copy
    const ta = document.createElement('textarea');
    ta.value = text;
    document.body.appendChild(ta);
    ta.select();
    document.execCommand('copy');
    ta.remove();
  }
  done.value = `Copied a ${Math.round(text.length / 1000)}k-character prompt. Paste it into Claude Code in an empty folder. (No mockups in this mode; use the zip for those.)`;
}

function onMd() {
  download(new Blob([buildHandoff(p.value, { generatedAt: today() })], { type: 'text/markdown' }), 'HANDOFF.md');
}
function goToProblems() {
  exportOpen.value = false;
  const first = errors.value[0];
  if (first?.ref) store.select(first.ref);
}
</script>

<template>
  <div v-if="exportOpen" class="ui-scrim" @click.self="!busy && (exportOpen = false)">
    <div class="ui-dlg dlg" role="dialog" aria-label="Export handoff">
      <header>
        <h2>Hand off to a coding agent</h2>
        <button class="ui-x" aria-label="Close" :disabled="!!busy" @click="exportOpen = false"><Icon name="close" /></button>
      </header>

      <div class="cols">
        <section class="left">
          <p v-if="EDITION === 'mil'" class="edition"><b>MIL edition.</b> The package tells whoever builds it to build and sign for MIL, not CIV. The builder doesn't sign anything itself.</p>
          <h3>Checks</h3>
          <ul class="checks">
            <li :class="blocked ? 'bad' : 'good'">
              <template v-if="blocked"><Icon name="error" />{{ errors.length }} error{{ errors.length === 1 ? '' : 's' }}: fix before exporting.
                <button class="link" @click="goToProblems">Show me</button>
                <ul class="errs"><li v-for="(e, i) in errors.slice(0, 4)" :key="i">{{ e.message }}</li></ul>
              </template>
              <template v-else><Icon name="check" />No errors</template>
            </li>
            <li :class="warnings.length ? 'meh' : 'good'"><Icon :name="warnings.length ? 'alert' : 'check'" />{{ warnings.length ? `${warnings.length} warning${warnings.length === 1 ? '' : 's'}: the agent will see them as they are` : 'No warnings' }}</li>
            <li :class="store.spelling.length ? 'meh' : 'good'"><Icon :name="store.spelling.length ? 'spelling' : 'check'" />{{ store.spelling.length ? `${store.spelling.length} possible typo${store.spelling.length === 1 ? '' : 's'}: they'll ship in the plugin's text` : 'No typos found' }}</li>
          </ul>

          <h3>Notes for the agent <small>optional, saved with the project</small></h3>
          <textarea rows="4" spellcheck="true" :value="p.handoff?.notes ?? ''"
            placeholder="e.g. Target ATAK 5.6. Send CoT to our test TAK Server. Ask before adding any network calls."
            @input="store.setHandoffNotes(($event.target as HTMLTextAreaElement).value)" />

          <h3>Start from <small>repo, folder or URL per platform, optional</small></h3>
          <label v-for="t in p.meta.targets" :key="t" class="starter">
            <span>{{ TARGET_NAMES[t] }}</span>
            <input :value="p.handoff?.starters?.[t] ?? ''" spellcheck="false"
              :placeholder="t === 'atak' ? 'e.g. example-org/atak-template' : t === 'cloudtak' ? 'e.g. example-org/cloudtak-template' : 'official SDK template'"
              @input="store.setStarter(t, ($event.target as HTMLInputElement).value)" />
          </label>

          <h3>Include</h3>
          <label class="chk"><input v-model="withMockups" type="checkbox" :disabled="!mockTargets.length" />
 <span>Pictures of every screen ({{ p.screens.length }} screen{{ p.screens.length === 1 ? '' : 's' }}, every tab, on {{ mockTargets.map((t) => TARGET_NAMES[t]).join(', ') || 'no previewable platform' }})</span></label>

          <label class="chk"><input v-model="withScaffold" type="checkbox" :disabled="!codeTargets.length" />
            <span>Starter code ({{ codeTargets.map((t) => TARGET_NAMES[t]).join(', ') || 'none for these platforms' }})</span></label>

          <div class="actions">
            <button class="primary" :disabled="blocked || !!busy" @click="onZip">Download handoff (.zip)</button>
            <button :disabled="blocked || !!busy" title="One self-contained prompt: HANDOFF.md + spec, no images" @click="onCopyPrompt">Copy prompt for Claude Code</button>
            <button class="link" :disabled="!!busy" @click="onMd">Just HANDOFF.md</button>
          </div>
          <p v-if="busy" class="busy">{{ busy }}</p>
          <p v-else-if="done" class="done">{{ done }}</p>
          <p class="muted">The zip holds <code>HANDOFF.md</code>, <code>ui-spec.json</code>, <code>PROMPT.md</code>, <code>mockups/</code><template v-if="p.entry.iconImage">, <code>assets/icon.png</code></template> and <code>scaffold/</code>.</p>
        </section>

        <section class="right">
          <h3>What the agent reads</h3>
          <pre class="md">{{ preview }}</pre>
        </section>
      </div>
    </div>

    <!-- off-screen mockup stage: one screen, one platform, no editor chrome -->
    <div v-if="job" class="stage-wrap" aria-hidden="true">
      <div ref="stage"><ScreenMock :project="p" :screen="job.screen" :target="job.target" :tab="job.tab" :width="paneWidth(job.target)" /></div>
    </div>
  </div>
</template>

<style scoped>
.dlg { max-width: 1100px; }
.cols { display: grid; grid-template-columns: 400px minmax(0, 1fr); min-height: 0; flex: 1; border-top: 1px solid var(--line); }
.left { overflow: auto; padding: 18px 24px 22px; }
.right { display: flex; flex-direction: column; min-height: 0; background: var(--bg); border-radius: 0 0 6px 0; padding: 18px 0 0 24px; }
h3 { margin: 24px 0 8px; } h3:first-child { margin-top: 0; }
.edition { margin: 0 0 18px; padding: 10px 12px; border-left: 4px solid var(--accent); background: var(--bg); }
.edition + h3 { margin-top: 0; }
.checks { list-style: none; padding: 0; margin: 0; }
.checks > li { padding: 3px 0; } .checks svg { vertical-align: -3px; margin-right: 8px; }
.good { color: var(--ok); } .bad { color: var(--err); } .meh { color: var(--warn); }
.errs { margin: 6px 0 0 24px; padding: 0; color: var(--fg); }
.starter { display: grid; grid-template-columns: 80px 1fr; gap: 8px; align-items: center; margin: 7px 0; }
.chk { display: flex; gap: 9px; align-items: flex-start; margin: 7px 0; } .chk input { margin-top: 2px; }
.actions { display: flex; flex-direction: column; gap: 8px; margin-top: 22px; }
.actions button:not(.link) { padding: 10px 14px; font-size: 15px; }
.actions .link { align-self: flex-start; }
.busy { color: var(--accent); } .done { color: var(--ok); }
.muted { color: var(--muted); font-size: 12.5px; }
.md { flex: 1; min-height: 300px; overflow: auto; margin: 0; padding: 0 24px 24px 0; font: 12px/1.6 var(--mono); white-space: pre-wrap; }
.stage-wrap { position: fixed; left: -20000px; top: 0; }
@media (max-width: 860px) { .cols { grid-template-columns: 1fr; overflow: auto; } .left { overflow: visible; padding: 16px; } .right { padding-left: 16px; } }
</style>
