// What the emitter tests run on: every gallery template, plus a sample that ships its own banner,
// colors and a collapsible section, which no gallery template has.
import { TEMPLATES, type Template } from '../src/templates';
import fieldStarter from './fixtures/field-starter.takui.json';

export const SAMPLES: Template[] = [
  ...TEMPLATES,
  { id: 'field-starter', name: 'Field starter (test only)', blurb: '', group: 'Examples', raw: fieldStarter },
];
