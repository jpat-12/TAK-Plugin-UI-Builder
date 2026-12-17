// New-project setup wizard: the answers it collects, and the pure function that turns a
// starting project (blank or a template) plus those answers into the project to open.
// No store access here, so it's testable on its own (test/setup.test.ts).

import { TARGETS, type Project, type Surface, type Target } from '../spec/types';

export interface SetupAnswers {
  name: string;
  description: string;
  packageId: string;
  author: string;
  targets: Target[];
  /** Blank projects only: how the first screen opens */
  surface?: Surface;
}

/** Same rule the Plugin panel enforces on Package id */
export const PACKAGE_RE = /^[a-z][a-z0-9_]*(\.[a-z][a-z0-9_]*)+$/;

/** "Shift Check-In" → "org.example.shiftcheckin". Each segment must start with a letter. */
export function suggestPackageId(name: string, prefix = 'org.example'): string {
  let last = name.toLowerCase().replace(/[^a-z0-9]+/g, '');
  if (!/^[a-z]/.test(last)) last = `plugin${last}`;
  return `${prefix}.${last}`;
}

/** The part before the last dot, kept when the name changes ("com.acme.old" → "com.acme") */
export function packagePrefix(id: string): string {
  const i = id.lastIndexOf('.');
  return i > 0 ? id.slice(0, i) : 'org.example';
}

/** Plain-words description of each platform, shown next to its checkbox */
export const TARGET_BLURBS: Record<Target, { device: string; blurb: string }> = {
  atak: { device: 'Android phone or tablet', blurb: 'The most common TAK app. A plugin opens as a side pane over the map.' },
  wintak: { device: 'Windows laptop or PC', blurb: 'A docked window inside WinTAK on Windows.' },
  webtak: { device: 'Web browser', blurb: 'The browser client that ships with TAK Server.' },
  cloudtak: { device: 'Web browser', blurb: 'The newer browser-based TAK client. A plugin is a side panel.' },
  takx: { device: 'Desktop (Windows, Mac, Linux)', blurb: 'The Java desktop TAK client.' },
  weartak: { device: 'Wear OS watch', blurb: 'A tiny round screen. Keep it to a few big buttons.' },
};

/** Problems with the answers, in plain words. Empty = ready to create. */
export function checkAnswers(a: SetupAnswers): string[] {
  const out: string[] = [];
  if (!a.name.trim()) out.push('Give the plugin a name.');
  if (!PACKAGE_RE.test(a.packageId)) out.push('Package id must be lowercase words joined by dots, like org.example.myplugin.');
  if (!a.targets.length) out.push('Pick at least one platform.');
  return out;
}

/**
 * The project to open. `base` is left untouched. Renaming follows the store's updateMeta rule:
 * screen titles and the launch label that still echo the old name take the new one.
 */
export function applySetup(base: Project, a: SetupAnswers): Project {
  const p = JSON.parse(JSON.stringify(base)) as Project;
  const oldName = p.meta.name;
  const name = a.name.trim();
  p.meta.name = name;
  p.meta.packageId = a.packageId;
  p.meta.description = a.description.trim();
  if (a.author.trim()) p.meta.author = a.author.trim();
  else delete p.meta.author;
  // keep the catalog order so the preview switch reads the same everywhere
  p.meta.targets = TARGETS.filter((t) => a.targets.includes(t));
  if (name !== oldName) {
    for (const s of p.screens) if (s.title === oldName) s.title = name;
    if (p.entry.label === oldName) p.entry.label = name;
  }
  if (a.surface) {
    const first = p.screens.find((s) => s.id === p.entry.openScreen) ?? p.screens[0]!;
    first.surface = a.surface;
  }
  return p;
}

/**
 * The text of "## Prompt <n>" in docs/ROUND-TRIP.md: the body of the first ````text fence
 * under that heading. The doc stays the single source, so the wizard never shows a stale copy.
 */
export function extractPrompt(md: string, n: number): string | undefined {
  const at = md.search(new RegExp(`^## Prompt ${n}\\b`, 'm'));
  if (at < 0) return undefined;
  const m = /^````text\r?\n([\s\S]*?)\r?\n````\s*$/m.exec(md.slice(at));
  return m?.[1];
}
