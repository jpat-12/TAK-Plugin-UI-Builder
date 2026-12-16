# Contributing to the WearTAK preview

This is the `weartak` branch: the TAK Plugin UI Builder with WearTAK (Wear OS watch) support.
It is published at https://jpat-12.github.io/TAK-Plugin-UI-Builder/weartak/ and rebuilds about
two minutes after each change lands here.

## 1. Fork and clone

1. On GitHub, open https://github.com/jpat-12/TAK-Plugin-UI-Builder and press **Fork**.
   Untick "Copy the main branch only", so your fork gets `weartak` too.
2. Clone your fork and switch to the branch:

   ```sh
   git clone https://github.com/<your-username>/TAK-Plugin-UI-Builder.git
   cd TAK-Plugin-UI-Builder
   git checkout weartak
   git checkout -b my-change     # one branch per change
   ```

## 2. Run it locally

Needs Node 20 or newer.

```sh
npm install
npm run dev
```

Open the address it prints (usually http://localhost:5173). The page reloads as you save files.
To see the watch, pick **WearTAK** as the preview platform.

Before you open a pull request, run the same checks the site runs:

```sh
npm run typecheck
npm test
npm run build
```

`npm test` skips the code-generation tests that need Android, .NET or Kotlin toolchains, and
says so in the test names. That's expected.

## Where the WearTAK code lives

| What | File |
| --- | --- |
| How a design becomes watch cards, the 16-card and 32-setting limits | `src/spec/weartak.ts` |
| Generated Kotlin plugin code | `src/emit/weartak.ts` |
| How the preview looks on the watch | `src/skins/themes/weartak.css`, the watch frame in `src/skins/frames.ts` and `src/canvas/Canvas.vue` |
| Tests | `test/emit-weartak.test.ts` |

`CLAUDE.md` and `PLAN.md` explain the project's rules (for example, the `Project` record is the
only thing the editor changes; everything else is computed from it).

## 3. Open a pull request

```sh
git push -u origin my-change
```

Then on GitHub open a pull request from your branch **into `jpat-12:weartak`** (not `main`).

- "WearTAK branch check" runs typecheck, tests and the build on your change.
- If you're on the auto-merge list and the check passes, the pull request merges by itself and
  the site redeploys, usually within five minutes. Otherwise it waits for review.
- Pull requests that change anything under `.github/` always wait for review.
- The first time you open a pull request, GitHub may hold the check until the owner approves it once.

Only the repository owner merges `weartak` into other branches.

## Keeping your fork up to date

```sh
git remote add upstream https://github.com/jpat-12/TAK-Plugin-UI-Builder.git   # once
git fetch upstream
git checkout weartak && git merge upstream/weartak
```

Start each new change from an up-to-date `weartak`.
