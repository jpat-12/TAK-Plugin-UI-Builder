import { describe, expect, it } from 'vitest';
import { applySetup, checkAnswers, packagePrefix, PACKAGE_RE, suggestPackageId, TARGET_BLURBS, type SetupAnswers } from '../src/app/setup';
import { newProject } from '../src/spec/factory';
import { loadProject } from '../src/spec/load';
import { TARGETS } from '../src/spec/types';
import { validateProject as validate } from '../src/spec/validate';
import { TEMPLATES } from '../src/templates';

const answers = (over: Partial<SetupAnswers> = {}): SetupAnswers => ({
  name: 'Shift Check-In', description: '', packageId: 'org.example.shiftcheckin', author: '', targets: ['atak'], ...over,
});

describe('new-project setup', () => {
  it('suggests a valid package id from any name', () => {
    expect(suggestPackageId('Shift Check-In')).toBe('org.example.shiftcheckin');
    expect(suggestPackageId('911 Dispatch', 'com.acme')).toBe('com.acme.plugin911dispatch');
    for (const n of ['', '!!!', 'Ünïcode', '3D Map']) expect(suggestPackageId(n)).toMatch(PACKAGE_RE);
    expect(packagePrefix('com.acme.tools.old')).toBe('com.acme.tools');
  });

  it('flags missing answers in plain words', () => {
    expect(checkAnswers(answers())).toEqual([]);
    expect(checkAnswers(answers({ name: ' ', packageId: 'Bad', targets: [] }))).toHaveLength(3);
  });

  it('configures a blank project and leaves the base untouched', () => {
    const base = newProject();
    const p = applySetup(base, answers({ description: ' Report fitness. ', author: 'SAR IT', targets: ['weartak', 'atak', 'cloudtak'], surface: 'dialog' }));
    expect(p.meta).toMatchObject({ name: 'Shift Check-In', packageId: 'org.example.shiftcheckin', description: 'Report fitness.', author: 'SAR IT' });
    expect(p.meta.targets).toEqual(['atak', 'cloudtak', 'weartak']); // catalog order
    expect(p.screens[0]!.title).toBe('Shift Check-In');
    expect(p.entry.label).toBe('Shift Check-In');
    expect(p.screens[0]!.surface).toBe('dialog');
    expect(base.meta.name).toBe('My Plugin');
    expect(validate(p).filter((i) => i.severity === 'error')).toEqual([]);
  });

  it('keeps every template valid whatever platforms are picked', () => {
    for (const t of TEMPLATES) {
      const r = loadProject(t.raw);
      if (!r.ok) throw new Error(`${t.id} failed to load`);
      const p = applySetup(r.project, answers({ name: 'Renamed', targets: [...TARGETS] }));
      expect(p.meta.name).toBe('Renamed');
      expect(p.screens.length).toBe(r.project.screens.length);
      expect(validate(p).filter((i) => i.severity === 'error'), t.id).toEqual([]);
    }
  });

  it('describes every platform', () => {
    for (const t of TARGETS) expect(TARGET_BLURBS[t].blurb.length).toBeGreaterThan(10);
  });
});
