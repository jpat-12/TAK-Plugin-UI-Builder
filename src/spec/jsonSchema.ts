// JSON Schema rendering of projectSchema — shape only; cross-reference rules live in
// validate.ts and are summarized in the description so agents know they exist.
// Used by scripts/ and tests, never the app.

import { z } from 'zod';
import { projectSchema } from './schema';
import { SPEC_VERSION } from './types';

export const SCHEMA_PATH = 'schema/takui-v1.schema.json';

export function buildJsonSchema(): string {
  const schema = z.toJSONSchema(projectSchema, { target: 'draft-7' });
  const out = {
    $comment: `GENERATED from src/spec/schema.ts by \`npm run schema\` — do not edit by hand.`,
    title: `TAK Plugin UI Builder project (${SPEC_VERSION})`,
    description:
      'Platform-neutral plugin UI spec. Shape only — the builder additionally checks: unique ids, ' +
      'bind/on/visibleWhen references, bind type compatibility and allowed events per component ' +
      '(src/spec/catalog.ts), and per-target support warnings.',
    ...schema,
  };
  return JSON.stringify(out, null, 2) + '\n';
}
