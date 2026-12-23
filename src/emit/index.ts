// All code emitters (PLAN.md Phase 3). One FileMap per target the project builds for.
// TAKX was added 2026-11-10 after reading its 5.8.0 SDK (Swing + IUISpaceManager); WearTAK
// 2026-11-29 after reading its plugin SDK and host renderer (hosted card + settings schemas, Kotlin).

import type { Project, Target } from '../spec/types';
import { atakImages, emitAtak } from './atak';
import { cloudtakImages, emitCloudtak } from './cloudtak';
import { assertEmittable, dataUrlBytes, imageData, type FileMap, type ImagePaths, type ImageRef } from './common';
import { emitWebtak, webtakImages } from './webtak';
import { emitTakx, takxImages } from './takx';
import { emitWeartak, weartakImages } from './weartak';
import { emitWintak, wintakImages } from './wintak';

export type { FileMap, ImagePaths };

/** Every emitter refuses a project whose ids, keys or binds aren't plain identifiers */
const guarded = (emit: (p: Project) => FileMap) => (p: Project): FileMap => {
  assertEmittable(p);
  return emit(p);
};

export const EMITTERS: Partial<Record<Target, (p: Project) => FileMap>> = {
  atak: guarded(emitAtak),
  cloudtak: guarded(emitCloudtak),
  wintak: guarded(emitWintak),
  webtak: guarded(emitWebtak),
  takx: guarded(emitTakx),
  weartak: guarded(emitWeartak),
};

/** Generated scaffold per selected target that has an emitter */
export function emitScaffold(p: Project): Partial<Record<Target, FileMap>> {
  const out: Partial<Record<Target, FileMap>> = {};
  for (const t of p.meta.targets) {
    const emit = EMITTERS[t];
    if (emit) out[t] = emit(p);
  }
  return out;
}

/** Where each target's scaffold expects the uploaded pictures (launch icon, banner logos). The
 *  code references these paths; the handoff zip writes the PNG bytes there (FileMap is text only). */
export const IMAGES: Partial<Record<Target, (p: Project) => ImagePaths>> = {
  atak: atakImages,
  cloudtak: cloudtakImages,
  wintak: wintakImages,
  webtak: webtakImages,
  takx: takxImages,
  weartak: weartakImages,
};

/** PNG bytes per scaffold path, per selected target */
export function scaffoldImages(p: Project): Partial<Record<Target, Record<string, Uint8Array>>> {
  const out: Partial<Record<Target, Record<string, Uint8Array>>> = {};
  for (const t of p.meta.targets) {
    const paths = IMAGES[t]?.(p);
    if (!paths || !EMITTERS[t]) continue;
    const files: Record<string, Uint8Array> = {};
    for (const [ref, path] of Object.entries(paths) as [ImageRef, string][]) {
      const url = imageData(p, ref);
      if (url) files[path] = dataUrlBytes(url);
    }
    if (Object.keys(files).length) out[t] = files;
  }
  return out;
}
