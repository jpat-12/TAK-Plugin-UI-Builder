// Which edition of TAK the packages are for. The site at <live url>/mil/ is the same builder
// built with VITE_EDITION=mil: its handoff tells the agent to build and sign for MIL, not CIV.
//
// The builder never signs anything itself (it exports a design, not an APK). The edition decides
// what the package tells whoever does. It belongs to the site, not the project file, so one
// .takui.json opens in both.

import type { Target } from '../spec/types';

export type Edition = 'civ' | 'mil';

export const EDITION: Edition = import.meta.env.VITE_EDITION === 'mil' ? 'mil' : 'civ';

export const editionTag = (e: Edition) => (e === 'mil' ? '-mil' : '');

/** Web clients run in the server's page, so there is one build for everyone */
const NO_EDITION: Target[] = ['webtak', 'cloudtak'];
export const hasEdition = (t: Target) => !NO_EDITION.includes(t);

/** Only ATAK's steps are known (its plugin template has a `mil` flavor). For the others we say so
 *  instead of guessing: see the note at the top of platforms.ts. */
const MIL_STEPS: Partial<Record<Target, string[]>> = {
  atak: [
    'Build the `mil` product flavor: `./gradlew assembleMilRelease` (`assembleMilDebug` while testing). Never deliver the output of a `Civ` task.',
    'Keep `mil` in `supportedFlavors` in `app/build.gradle`. The built APK\'s `plugin-api` manifest value must end in `.MIL` (`com.atakmap.app@<ATAK version>.MIL`), not `.CIV`. Check it in the APK, not only in the Gradle file.',
    'Use the ATAK-MIL SDK if you have it. The template can fall back to the CIV SDK to compile (`matchingFallbacks`); if you do that, say so in your report. It doesn\'t replace a test in ATAK-MIL.',
    'If the code looks up ATAK by package name, don\'t hard-code `com.atakmap.app.civ` (the template\'s `ATAK_PACKAGE_NAME` does).',
    'Name the release file `ATAK-Plugin-<Name>-<plugin version>-ATAK-<ATAK version>-mil-release.apk`.',
  ],
};
const otherSteps = (name: string) => [
  `Build against the MIL edition of the ${name} SDK that matches the installed app, and put \`mil\` instead of \`civ\` in the release file's name. The builder has no verified MIL steps for ${name}: if its SDK has no MIL edition, stop and ask me.`,
];

/** The "MIL edition" section of HANDOFF.md */
export function milSection(targets: Target[], names: Record<Target, string>): string[] {
  const out = [
    '## MIL edition', '',
    '**Build and sign this plugin for the MIL edition of TAK, not CIV.** Where an SDK, template, starter repo or build script defaults to CIV, switch it to MIL. This section wins over any CIV wording elsewhere.', '',
  ];
  for (const t of targets) {
    if (!hasEdition(t)) { out.push(`- **${names[t]}:** has no CIV or MIL edition. Build it the normal way.`); continue; }
    out.push(`- **${names[t]}:**`, ...(MIL_STEPS[t] ?? otherSteps(names[t])).map((s) => `  - ${s}`));
  }
  if (targets.some(hasEdition)) {
    out.push(
      '- **Signing:** nothing in this package is signed. A local build only carries a developer key. The release file has to be signed for MIL by whoever holds that signing process (for ATAK, TAK.gov). Before submitting, confirm that the submission will be built and signed as MIL. Never ask for, create or commit a release signing key.',
      '- **Check the result:** confirm the edition and the signing certificate of the signed file before anyone installs it, and report both.',
    );
  }
  out.push('');
  return out;
}

/** One line for the prompts, so an agent that skims HANDOFF.md still sees it */
export const MIL_PROMPT = 'This is for the MIL edition of TAK, not CIV. Build and sign for MIL, and follow the "MIL edition" section of HANDOFF.md wherever a template or SDK defaults to CIV.';
