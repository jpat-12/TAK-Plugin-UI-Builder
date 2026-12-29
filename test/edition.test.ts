// The MIL build of the site (/mil/): its packages say MIL everywhere, and CIV packages don't change.
import { readFileSync } from 'node:fs';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { buildHandoff, buildPrompt } from '../src/export/handoff';
import { handoffFiles, handoffName } from '../src/export/package';
import { loadProject } from '../src/spec/load';
import type { Project, Target } from '../src/spec/types';

const base = (() => {
  const r = loadProject(JSON.parse(readFileSync('test/fixtures/event-cad.takui.json', 'utf8')));
  if (!r.ok) throw new Error('bad fixture');
  return r.project;
})();
const on = (...targets: Target[]): Project => ({ ...base, meta: { ...base.meta, targets } });
const md = (p: Project, edition?: 'civ' | 'mil') => buildHandoff(p, { generatedAt: '2026-12-29', edition });

afterEach(() => { vi.unstubAllEnvs(); vi.resetModules(); });

describe('MIL edition', () => {
  it('is off by default: a CIV package never mentions MIL', () => {
    const p = on('atak', 'wintak', 'takx', 'weartak', 'webtak', 'cloudtak');
    expect(md(p)).toBe(md(p, 'civ'));
    expect(md(p)).not.toMatch(/\bMIL\b/);
    expect(buildPrompt(p, 'zip')).not.toMatch(/\bMIL\b/);
    expect(handoffName(p)).toBe('event-cad-handoff');
  });

  it('ATAK: names the mil build, the .MIL plugin-api and the file name, and drops the CIV SDK wording', () => {
    const m = md(on('atak'), 'mil');
    for (const s of ['| Edition | **MIL** (not CIV) |', '`./gradlew assembleMilRelease`', '`com.atakmap.app@<ATAK version>.MIL`', '-mil-release.apk', '- **Signing:**', 'ATAK-MIL plugin in Java']) expect(m).toContain(s);
    expect(m).not.toContain('ATAK-CIV plugin');
    expect(m).toContain('- [ ] The ATAK release file is built and signed for MIL');
  });

  it('other apps: asks for MIL without inventing steps; web apps have no edition', () => {
    const m = md(on('takx', 'webtak'), 'mil');
    expect(m).toContain('no verified MIL steps for TAKX');
    expect(m).toContain('**WebTAK:** has no CIV or MIL edition');
    expect(m).not.toContain('The WebTAK release file is built and signed for MIL');
    expect(m).not.toContain('assembleMilRelease');
  });

  it('the zip prompt and folder name say MIL', () => {
    const files = handoffFiles(on('atak'), '2026-12-29', [], true, 'mil');
    expect(files['PROMPT.md']).toContain('Build and sign for MIL');
    expect(files['HANDOFF.md']).toContain('## MIL edition');
    expect(handoffName(base, 'mil')).toBe('event-cad-mil-handoff');
    expect(buildPrompt(on('atak'), 'inline', '', 'mil')).toContain('Build and sign for MIL');
  });

  it('VITE_EDITION=mil switches the whole site, including Build plugin', async () => {
    vi.stubEnv('VITE_EDITION', 'mil');
    vi.resetModules();
    const { handoffFiles: files } = await import('../src/export/package');
    const { finishPrompt, buildMessage } = await import('../src/ai/build');
    expect(files(on('atak'), '2026-12-29', [])['HANDOFF.md']).toContain('## MIL edition');
    expect(finishPrompt(on('atak'), 'atak')).toContain('Build and sign for MIL');
    expect(buildMessage(on('atak'), 'atak')).toContain('## MIL edition');
  });
});
