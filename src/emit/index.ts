// All code emitters (PLAN.md Phase 3). One FileMap per target the project builds for.
// TAKX was added 2026-11-10 after reading its 5.8.0 SDK (Swing + IUISpaceManager); WearTAK
// 2026-11-29 after reading its plugin SDK and host renderer (hosted card + settings schemas, Kotlin).

import type { Project, Target } from '../spec/types';
import { emitAtak } from './atak';
import { emitCloudtak } from './cloudtak';
import { assertEmittable, type FileMap } from './common';
import { emitWebtak } from './webtak';
import { emitTakx } from './takx';
import { emitWeartak } from './weartak';
import { emitWintak } from './wintak';

export type { FileMap };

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
