# Changelog

## 2.0.2

- **Two new screen styles, under Look: Rounded and Phone style.** Rounded keeps the TAK app's own colors with curved
  buttons, boxes and inputs. Phone style groups fields into rows like a phone's settings, with a large title, for people
  who are new to ATAK. Standard stays the default, and your own colors still win. The generated code for ATAK, WinTAK,
  TAKX, WebTAK and CloudTAK follows the style, not only the preview.
- **Portrait and landscape.** A switch above the ATAK preview turns the phone or tablet upright. ATAK then opens a
  plugin along the bottom of the screen instead of on the right, so the preview does too.
- Fixed in the WebTAK code: a hidden part of a screen, such as the tab you aren't on, could stay visible, a divider
  shrank to a dot, and a tap beside a group of choices picked the first one.
- Fixed in the TAKX code: status badges were too small to read.

**Good to know:** a style changes only what your plugin draws. ATAK's map, toolbar and menus, ATAK settings screens and
WearTAK pages keep their own look.
**Not tested yet:** a styled plugin built with a real TAK SDK and opened in the real app.

## 2.0.1

- **A MIL version at `/mil/`.** The same builder, for people whose plugin goes on the MIL edition of TAK. Its packages
  tell the developer or coding agent to build and sign for MIL instead of CIV, with the exact steps for ATAK, and the
  zip has `mil` in its name. It keeps its own project list. Project files open in both.
- The normal builder and its packages don't change.

**Good to know:** the builder doesn't sign anything, in either version. Signing happens when the finished plugin is
built. For TAKX, WinTAK and WearTAK the package says to use the MIL edition but has no checked steps for it.
**Not tested yet:** a plugin from a MIL package, built with a MIL SDK and loaded in ATAK-MIL.

## 2.0.0

The new look from 1.0.2 is now version 2.0.0.

- Projects saved with any 1.x version open as before. The project file format hasn't changed.
- Removed the Civil Air Patrol and Indiana University starting points. Projects already made from them still open and
  export as before.
- The README now shows pictures of the builder.

## 1.0.2

- **A new look for the builder.** The work area is a topographic map with real contour lines, and the panels are its
  margin. It has its own colors, fonts and icons, in light and dark. Your designs, the previews and the generated code
  don't change.
- **Pictures instead of icons.** The start-point gallery and your project list show each plugin's real first screen.
- Every component in the Add list has a small drawing of what it is.
- The project list, the top bar and the editor now fit a phone screen. Dragging still needs a mouse.
- The ATAK preview no longer draws the record button at the bottom left of its map.
- **Fixed:** in pictures of pop-up screens for WinTAK, CloudTAK, WebTAK and TAKX, the OK button took the builder's
  own blue. It now has the platform's color, or yours if you set one.

## 1.0.1

- **One name at the top.** With the home banner on, the plugin's name showed twice: in the title bar and again on the
  banner under it. Now it shows once, in the preview, the pictures, the handoff and the generated code. The title bar
  keeps the name and the banner keeps its logos and second line. In ATAK, which gives a panel no title bar, the banner
  shows the name.
- If that leaves the banner empty, the Problems bar says so and how to fix it.
- The prompt for the coding agent now says that a project's own rules (`CLAUDE.md` or `AGENTS.md`) come first.
- Updated the building blocks with known security flaws, including zod, which checks every project file you open.

**Not tested yet:** the WearTAK starter code from this change hasn't been compiled.

## 1.0.0

First release. Design the screens of a TAK plugin by dragging and dropping in the browser, then export a package that a
developer or a coding agent turns into a real plugin. It gives you a design and starter code, **not a finished plugin**.

**What it does**

- Designs for ATAK, CloudTAK, WebTAK, TAKX, WearTAK and WinTAK, with a preview for each. WinTAK is in
  long-term support; for a new Windows plugin, pick TAKX.
- Eight templates, a guided tour, spell check, and a list of problems in plain words.
- Export: a full description, pictures of every screen, the design as data, and starter code for each app.
- Bring in an existing plugin's screens, or copy elements from another project.
- Your own launch icon, colors and home banner.
- **Describe…** drafts a screen from your words, and **Build plugin…** writes the code behind the buttons as source.
  Both are optional and use your own Anthropic API key.

**Not tested yet**

- **Describe…** and **Build plugin…** with a real API key. They were tested with canned replies, so how good the
  drafted screens and code are is unknown.
- Any exported plugin built with a real TAK SDK and run in ATAK, TAKX, WebTAK, CloudTAK or WinTAK, or on a watch.
- The WearTAK starter code with a custom icon or banner hasn't been compiled.
- A first-time user who doesn't write code trying it without help.
- The previews are close to the real apps, not exact.

What was tested: the automated tests, the type check and the site build. The starter code of every
template, plain and with an icon, colors and banner, compiles for ATAK, WinTAK, CloudTAK and TAKX and runs for WebTAK.
These compile checks use each platform's compiler, not the TAK SDK, and are skipped on a computer without those tools.

**Known limits:** dragging needs a mouse (touch screens can tap to add), spell check knows US English only, and projects
are stored only in your browser, so save a file to keep a copy.
