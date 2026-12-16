// Reads a project from a file the user picked: a .takui.json, a handoff zip from "Export for
// agent…" (its ui-spec.json), or a zip of an imported plugin's takui/ folder. Shared by
// Open…, the wizard's import step and the landing page.

import JSZip from 'jszip';
import { loadProject } from '../spec/load';
import type { Project } from '../spec/types';

export type FileResult = { ok: true; project: Project; from: string } | { ok: false; message: string };

/** In a zip: the first *.takui.json that isn't the import baseline, else ui-spec.json */
export function pickFromZip(names: string[]): string | undefined {
  const files = names.filter((n) => !n.endsWith('/') && !n.split('/').some((p) => p.startsWith('.') || p === '__MACOSX'));
  return files.find((n) => /\.takui\.json$/i.test(n) && !/(^|\/)baseline\.takui\.json$/i.test(n))
    ?? files.find((n) => /(^|\/)ui-spec\.json$/i.test(n));
}

export async function readProjectFile(f: File): Promise<FileResult> {
  let text: string;
  let from = f.name;
  if (/\.zip$/i.test(f.name) || f.type === 'application/zip') {
    let zip: JSZip;
    try { zip = await JSZip.loadAsync(await f.arrayBuffer()); } catch { return { ok: false, message: `${f.name} isn't a zip file this can read.` }; }
    const name = pickFromZip(Object.keys(zip.files));
    if (!name) return { ok: false, message: `${f.name} has no .takui.json or ui-spec.json inside.` };
    text = await zip.file(name)!.async('string');
    from = `${f.name} → ${name}`;
  } else {
    text = await f.text();
  }
  const r = loadProject(text);
  if (!r.ok) return { ok: false, message: `Couldn't open ${from}:\n\n${r.issues.slice(0, 8).map((i) => '• ' + i.message).join('\n')}` };
  return { ok: true, project: r.project as Project, from };
}

/** Download a project as <slug>.takui.json (the real save: browser storage is only a scratch copy) */
export function downloadProject(p: Project) {
  const slug = (p.meta.name || 'plugin').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'plugin';
  const blob = new Blob([JSON.stringify(p, null, 2) + '\n'], { type: 'application/json' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `${slug}.takui.json`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}
