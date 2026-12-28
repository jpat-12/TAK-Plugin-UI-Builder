import { describe, expect, it } from 'vitest';
import { ICONS } from '../src/app/icons';
import { CONTAINERS, ELEMENTS } from '../src/spec/catalog';
import { SURFACES, TARGETS } from '../src/spec/types';

describe('icons', () => {
  it.each([...Object.keys(CONTAINERS), ...Object.keys(ELEMENTS), ...TARGETS, ...SURFACES])('%s has a drawing', (name) => {
    expect(ICONS[name]).toBeTruthy();
  });
});
