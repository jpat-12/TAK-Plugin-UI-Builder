# TAK Plugin UI Builder

Design the screens of a TAK plugin by dragging and dropping, in your web browser. No coding needed. When you're
happy with it, export a package that a coding agent (such as Claude Code) or a developer turns into a real plugin.

### ▶ [Open the builder](https://jpat-12.github.io/TAK-Plugin-UI-Builder/)

Nothing to install and no account. Your designs are saved in your own browser.

## What it looks like

![The builder with a Team Status Board open: components to drag on the left, an ATAK tablet preview in the middle, and the settings of the selected Update status button on the right](docs/images/editor.png)

*The editor. Drag parts from the left onto the screen, then say on the right what each one does. Made-up data.*

![The Hand off to a coding agent window: checks, notes, a Download handoff button, and a preview of what the agent reads](docs/images/export.png)

*The export window, with a preview of what the coding agent will read. Made-up data.*

**New to TAK?** TAK (Team Awareness Kit) is a family of map apps that public-safety and other teams use to see each
other on a live map. A **plugin** is an add-on that gives one of those apps a new screen or tool. The builder can
design for six of them: **ATAK** (Android), **WinTAK** and **TAKX** (Windows), **WebTAK** and **CloudTAK** (web browser)
and **WearTAK** (watch).

## Make your first plugin screen

1. [Open the builder](https://jpat-12.github.io/TAK-Plugin-UI-Builder/) on a computer. Dragging needs a mouse. On a
   touch screen, tap an item to add it.
2. Click **Take the 2-minute tour**. It shows each step on the real screen. The same steps are written out in
   [docs/WALKTHROUGH.md](docs/WALKTHROUGH.md).
3. Click **New project**, choose a starting point (blank, or a template such as Team Status Board or Incident
   Report), give it a name and pick the TAK apps it is for.
4. Drag headings, buttons, inputs and lists onto the screen.
5. Click a button you added and describe in plain words what it should do, for example "Send my status to the team".
6. Fix anything the **Problems** bar lists as an error.
7. Click **Export for agent…** and download the zip, or copy the prompt.

## What you get, and what to do with it

The builder makes the **design**, not a finished plugin. The zip holds:

| File | What it is |
|---|---|
| `HANDOFF.md` | The full description of your plugin, for whoever builds it |
| `PROMPT.md` | A ready-made instruction to paste into a coding agent |
| `ui-spec.json` | The design as data |
| Mockups | A picture of each screen |
| `scaffold/` | Starter code for each app you picked |

Give the zip to a developer, or open it in a coding agent and paste in `PROMPT.md`. Building the final plugin also
needs that app's own developer kit (for ATAK, the free SDK from [tak.gov](https://tak.gov)) and testing in the real app.

**Already have a plugin?** [docs/ROUND-TRIP.md](docs/ROUND-TRIP.md) shows how to bring its screens in here, change them,
and send the changes back to the code.

## Good to know

- **Keep a copy.** Projects are stored only in this browser, and clearing its data deletes them. **Save file**
  downloads your project, and **Open a file…** brings it back on any computer.
- **Describe…** lets Claude draft a screen from your words. It is optional and needs your own Anthropic API key,
  which Anthropic bills to you. The key is kept in your browser and sent only to Anthropic.
- **Build plugin…** has Claude write the code behind your buttons for one app, with the same API key. You get
  source code for a developer to finish and compile, not a plugin you can install.
- **Screen styles only change your plugin.** Rounded and Phone style (under Look) don't touch ATAK's own map, toolbar or
  menus.
- **The previews are close, not exact.** Check the finished plugin in the real app.
- **Spell check** knows US English only.
- **Building for the MIL edition of TAK?** Use the [MIL version](https://jpat-12.github.io/TAK-Plugin-UI-Builder/mil/).
  It is the same builder, but its packages say to build and sign for MIL instead of CIV. The builder itself signs
  nothing. It keeps its own list of projects; **Save file** and **Open a file…** move one across.
- **Try what's coming next** in the [dev preview](https://jpat-12.github.io/TAK-Plugin-UI-Builder/dev/). It saves its
  projects separately, so it can't change yours.

## Run it on your own computer

You need [Node.js](https://nodejs.org) 20 or newer and git.

```bash
git clone https://github.com/jpat-12/TAK-Plugin-UI-Builder.git
cd TAK-Plugin-UI-Builder
npm install
npm run dev        # then open http://localhost:5173
```

| Command | What it does |
|---|---|
| `npm test` | Runs the tests. The ones that need a platform's own compiler are skipped if it isn't installed |
| `npm run typecheck` | Checks the types |
| `npm run build` | Makes the static website in `dist/`, which works from any folder on a web server |
| `npm run schema` | Rebuilds `schema/takui-v1.schema.json` after a change to `src/spec/schema.ts` |

How the code is laid out, what is finished, and why it works the way it does:
[docs/DEVELOPMENT.md](docs/DEVELOPMENT.md).

What each version brings, and what hasn't been tested yet: [CHANGELOG.md](CHANGELOG.md).

Found a problem or missing something? [Open an issue](https://github.com/jpat-12/TAK-Plugin-UI-Builder/issues).

## Credits

- The map lines behind the work area are real: Mount Washington, New Hampshire, drawn from USGS 3DEP elevation data
  (public domain) through the [Terrain Tiles](https://registry.opendata.aws/terrain-tiles/) open dataset.
- Fonts: [National Park](https://github.com/benhoepner/National-Park) and
  [Atkinson Hyperlegible Next](https://github.com/googlefonts/atkinson-hyperlegible-next), both under the SIL Open Font
  License. They ship with the site, so nothing is loaded from a font service.

## License

[MIT](LICENSE). Use, fork and ship it, including in closed-source and government work.

**What the builder generates belongs to you.** Exported code, specs, mockups and handoff files
(everything from Export for agent…, the Code tab and Save file) are yours to use under any license,
with no attribution required. The MIT notice covers the builder's own source, not the plugins you
make with it.
