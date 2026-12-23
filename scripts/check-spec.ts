// Checks a project file the way the builder's Open… button does (src/spec/load.ts), from the
// command line. For coding agents that write a .takui.json from an existing plugin
// (docs/ROUND-TRIP.md): it says whether the file will open, and lists what would block export.
//
//   npm run check -- path/to/my-plugin.takui.json
//
// Exit code 0 = opens with no errors (warnings are fine); 1 = won't open, or export is blocked.

import { readFileSync } from 'node:fs';
import { loadProject } from '../src/spec/load';

const file = process.argv[2];
if (!file) {
  console.error('Usage: npm run check -- <file.takui.json>');
  process.exit(2);
}

const r = loadProject(readFileSync(file, 'utf8'));
for (const i of r.issues) console.log(`${i.severity.toUpperCase()}  ${i.message}${i.path ? `  (${i.path})` : ''}`);
const errors = r.issues.filter((i) => i.severity === 'error').length;
const warnings = r.issues.length - errors;
if (!r.ok) console.log('WILL NOT OPEN in the builder.');
else if (errors) console.log(`Opens, but export is blocked: ${errors} error(s), ${warnings} warning(s).`);
else console.log(`OK: opens and exports. ${warnings} warning(s).`);
process.exit(r.ok && !errors ? 0 : 1);
