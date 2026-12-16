# Round trip: existing plugin → builder → back to code

Use this when a TAK plugin **already exists** and you want to change its UI in the builder
instead of describing changes in prose. A coding agent reads the plugin's code and writes a
project file the builder can open. You edit it visually. You hand the result back and the
agent changes the real code to match.

```
 plugin code ──(Prompt 1: agent)──► my-plugin.takui.json + takui/ notes
                                          │
                              Open… in the builder, edit
                                          │
                     Save file (.takui.json)  or  Export for agent (.zip)
                                          │
 plugin code ◄──(Prompt 2: agent)── edited spec, compared with the baseline by id
```

## How to use it

1. Open the plugin's repository in your coding agent (Claude Code etc.) and paste **Prompt 1**.
2. The agent commits a `takui/` folder to the plugin repo. In the builder, click **Open…** and
   pick `takui/<name>.takui.json`. (Or start from **New project → Import an existing plugin**,
   which shows Prompt 1 with a copy button and takes the upload.)
   Use the **dev preview** (https://jpat-12.github.io/TAK-Plugin-UI-Builder/dev/) if the file
   uses custom colors, a banner or the WearTAK target. The live site doesn't read those yet.
3. Edit. Keep the ids of things you didn't mean to replace (see *Limits*).
4. Click **Save file** (simplest), or **Export for agent…** for the zip with mockups.
5. Put the file in the plugin repo (for example `takui/edited.takui.json`, or unzip into
   `takui/export/`) and paste **Prompt 2**.

---

## Prompt 1: make a builder project from an existing plugin

````text
You are working in an existing TAK plugin repository. Read its UI code and write a project file
that the TAK Plugin UI Builder can open, so I can edit the UI visually and hand it back to you.
Don't change any plugin code in this task.

## The format (read it, don't guess it)
Clone https://github.com/jpat-12/TAK-Plugin-UI-Builder (branch `dev`) next to this repo and run
`npm ci` in it. The format is `takui/v1`. Read these files before writing anything:
- src/spec/types.ts: the Project shape (meta, state, actions, entry, theme, banner, screens, handoff)
- src/spec/catalog.ts: the ONLY allowed component types, their props, which data types each can
  bind to, and which events each fires
- src/spec/validate.ts: the rules the builder enforces
- test/fixtures/*.takui.json: two complete, valid examples
- src/export/platforms.ts: how each spec concept maps to ATAK / WinTAK / WebTAK / CloudTAK /
  TAKX / WearTAK. Read it backwards to map this plugin's widgets to spec nodes.

Hard rules from the schema (src/spec/schema.ts):
- Objects are strict: no keys beyond those in types.ts, anywhere. Put nothing extra in the file.
- `spec` is exactly "takui/v1". `meta.packageId` looks like org.example.myplugin (lowercase,
  dots). `meta.version` is MAJOR.MINOR.PATCH. `meta.targets` lists the platforms this repo
  builds for, from: atak, wintak, webtak, cloudtak, takx, weartak.
- State keys: letters, digits and _ and start with a letter. Node, screen and action ids may
  also use -. Every node id is unique across the whole project.
- Layout is nested containers (stack, row, grid, tabs, section, collapsible, scroll, list).
  There are no pixel positions. Each screen's `root` is a container. Each child of `tabs` is a
  container with a `title` prop.
- Images are PNG data: URLs only (`entry.iconImage` 192×192, banner logos 128 px high).

## How to map the code
1. **Find every screen** the plugin shows: ATAK DropDownReceivers, layouts and preference XML;
   WinTAK XAML views and dock panes; WebTAK DOM panels; CloudTAK Vue panels; TAKX JPanels;
   WearTAK main-UI cards and settings schema. Each one is a `screen` with surface `pane`,
   `dialog` or `settings`. `entry` is the launch button: its label, an icon hint, and the
   screen it opens.
2. **Build each screen's node tree** in the same order and nesting as the real layout. Use the
   closest catalog type for every widget. Copy the real visible text (labels, button text,
   hints, titles) word for word.
3. **Reuse the code's ids as node ids** (for example the Android `@+id/sendButton` →
   `send-button`, a XAML `x:Name`, a DOM id) so each node can be traced back. Make one up only
   where the code has none.
4. **State**: every value the UI shows or edits becomes a state field with the right type
   (string, number, boolean, enum with its options and colors, datetime, point, contact, list
   with itemFields). Set `persisted: true` for values saved across restarts (SharedPreferences,
   localStorage, settings). Bind inputs and live labels to these keys. Inside a repeating list,
   bind with `$item.<field>`.
5. **Actions**: every handler a control triggers (click, change, itemClick, ...) becomes an
   action with the closest `kind`. Write `intent` as one or two plain sentences of what it does
   *today*, for a non-coder. Wire controls to actions with `on`, using only events the catalog
   lists for that type.
6. **visibleWhen** for widgets the code shows or hides from one state value (eq, neq, truthy,
   falsy). For anything more complex, leave it visible and note it.
7. **Theme and banner** only if the plugin clearly has its own accent, button or header color,
   or a branded header.
8. **handoff.notes**: start with
   "Imported from existing code at <repo> @ <commit>. Mapping: takui/takui-map.json. Gaps:
   takui/IMPORT-NOTES.md."
   This text survives editing and comes back to you.

## What you can't represent: approximate it and write it down
The builder has no custom widgets, per-element fonts or colors, map overlays, radial or
map-item menus, more than one launch point, runtime-generated screens, or animations. For
each one, use the nearest catalog component (or leave it out), and list it in IMPORT-NOTES.md
so it isn't lost when changes come back. Never invent a component type: an unknown type opens
but blocks export.

## Output: commit these to a `takui/` folder in this repo
- `takui/<plugin-slug>.takui.json`: the project, pretty-printed (2 spaces).
- `takui/baseline.takui.json`: an identical copy. This is the "before" for Prompt 2. Never
  edit it by hand.
- `takui/takui-map.json`: where each spec item lives in the code:
  `{ "commit": "<sha>", "screens": { "<screenId>": ["path/File.java", "res/layout/x.xml"] },
     "nodes": { "<nodeId>": { "file": "...", "symbol": "R.id.sendButton" } },
     "state": { "<key>": { "file": "...", "symbol": "prefs key / field / property" } },
     "actions": { "<actionId>": { "file": "...", "symbol": "onSendClicked" } } }`
- `takui/IMPORT-NOTES.md`: per screen, what was approximated or left out and why, plus any
  platform-specific differences when the repo builds for more than one target.

## Check before you finish
Run `npm run check -- <path to takui/<plugin-slug>.takui.json>` in the builder clone. It uses
the builder's own loader. Fix every ERROR. Warnings are fine, but mention them. Repeat until it
says "OK". Then tell me in a few lines: the screens found, what's approximated, and the file to
open with the builder's Open… button.
````

---

## Prompt 2: apply the edited design back to the code

````text
I edited this plugin's UI in the TAK Plugin UI Builder. Apply my changes to the real code.

Inputs, in this repo:
- `takui/baseline.takui.json`: the design as it was imported (the "before")
- the edited design (the "after"): <takui/edited.takui.json | takui/export/<name>-handoff/ui-spec.json>
- `takui/takui-map.json` and `takui/IMPORT-NOTES.md` from the import

The format is takui/v1. If you don't have the builder repo yet, clone
https://github.com/jpat-12/TAK-Plugin-UI-Builder (branch `dev`), run `npm ci`, and read
src/spec/types.ts and src/spec/catalog.ts.

Steps:
1. Run `npm run check -- <after file>` in the builder clone. If it reports errors, stop and tell me.
2. **Compare before and after by id**, not by position. Node ids, screen ids, state keys and
   action ids are stable across edits. Produce a change list:
   - node added (id not in before), removed (id gone), moved (new parent or order), or props,
     bind, on, visibleWhen or targetOverrides changed
   - screen added, removed or retitled. entry, theme or banner changed.
   - state field added, removed, retyped, options changed, persisted changed
   - action added or removed, or its intent, kind or params changed (a changed intent means
     the behavior must change)
   An id like `send-2` usually means I duplicated `send`. A removed id plus a new id of the same
   type in the same place may be a rename: say which you assumed.
3. Show me the change list and your plan per file (use takui-map.json to find the code). Ask
   about anything ambiguous, such as a new action whose intent needs a server URL. Then
   implement it.
4. Change only what the list says. Keep the existing architecture, styles, strings files and
   everything listed in IMPORT-NOTES.md. Don't regenerate screens from scratch.
5. If the input is a zip export: its HANDOFF.md and scaffold/ are written for a NEW plugin, so
   don't follow "build exactly" literally. Use the mockups to check the look, and the scaffold
   only as a reference for how a newly added component could be built.
6. Build and run the repo's tests for every target in meta.targets that this machine can build.
   Say which ones you couldn't build.
7. When it works: copy the after file over `takui/baseline.takui.json` and
   `takui/<plugin-slug>.takui.json`, update takui-map.json (new ids, new files, the new
   commit), and update IMPORT-NOTES.md. The next round then starts from the current code.
8. Report: what changed per screen, what you couldn't do and why, and what to verify by hand on
   a device.
````

---

## Limits today

Checked against the `dev` branch, 2026-12-16.

- **Zips open too.** **Open…**, the landing page and the wizard's *Import an existing plugin*
  read a `.takui.json`, a zip of the `takui/` folder (it skips `baseline.takui.json`), or the
  export zip (its `ui-spec.json`).
- **The spec has nowhere to store "where this is in the code".** Every object in the schema is
  strict, so the link from spec to code lives in `takui/takui-map.json` next to it. Node ids
  are the join key. They only change when you rename or duplicate something in the builder.
- **The import is approximate.** Only catalog components exist. Custom views, per-widget
  styling, map overlays, radial menus, extra launch points, and logic beyond one-condition
  visibility don't survive. The agent writes them in IMPORT-NOTES.md so Prompt 2 can keep them.
- **Behavior is text.** Actions carry an `intent` sentence, not code. Changing an intent asks
  the agent to change behavior. It isn't applied mechanically.
- **The export's HANDOFF.md assumes a new plugin.** Prompt 2 tells the agent to treat the zip
  as a diff instead.
- **Live site vs dev.** Custom colors, the banner and the WearTAK target are only on `dev`
  (the `/dev/` preview) until it's merged to `main`.
- PLAN.md §9 says the builder won't reverse-parse generated code. This flow keeps that: the
  agent does the reading, and the builder only sees a normal `takui/v1` file.

## Proposed builder changes (not built)

These would make the round trip smoother. They aren't built yet: say which ones you want.

1. ~~**Open a handoff zip.**~~ Built: **Open…** reads `.zip` files (see *Limits*).
2. **An optional `origin` block in the spec**: `{ repo, commit, importedAt }` on the project
   and an optional `src` string per node, both ignored by emitters. Then the mapping travels
   inside the file and the builder could show "from MainDropDown.java" in the inspector.
   Schema change: types.ts + schema.ts + `npm run schema`. It's additive, so no version bump.
3. **"Changes since import" in the export.** If the project has an `origin`, the export
   dialog could also write `CHANGES.md` (added, removed and changed by id), computed from a
   read-only baseline file the user opens alongside. Then Prompt 2 needs no diff step. The
   baseline is an input to a pure function, not an editable copy, so it keeps the one-store rule.
4. **An "Imported" mode for HANDOFF.md** that drops "build exactly what is described" and
   "start from scaffold/" when the project has an `origin`.

`npm run check -- <file>` (scripts/check-spec.ts) already exists for agents. It runs the
same loader as **Open…**.
