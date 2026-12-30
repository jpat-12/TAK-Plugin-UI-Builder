# Walkthrough: design your first plugin

*Version 2.0.2 (dev). Checked against the code and run on December 30, 2026.*

The UI Builder is for anyone with an idea for a TAK plugin. TAK (Team Awareness Kit) is a family of map apps that teams use to see each other on a live map. A plugin is an add-on that gives one of those apps a new screen or tool. You drag the parts of a screen into place, say in plain words what each button does, and hand the result to a developer or a coding agent.

> **You get a design, not a finished plugin.** Someone still has to build it with that app's developer kit and test it in the real app. The screen styles and the Portrait switch are new in 2.0.2. On December 30, 2026 they were in the dev preview only, and no styled plugin had been opened in a real TAK app.

## What you need

- A computer with a mouse. On a touch screen you tap a part to add it instead of dragging.
- A web browser. There is nothing to install and no account.

Pick the page that fits you:

| Page | Address | Use it for |
|---|---|---|
| Main site | jpat-12.github.io/TAK-Plugin-UI-Builder/ | Normal work |
| Dev preview | jpat-12.github.io/TAK-Plugin-UI-Builder/dev/ | Trying what is new before it is released |
| MIL version | jpat-12.github.io/TAK-Plugin-UI-Builder/mil/ | Plugins for the MIL edition of TAK |

Each page keeps its own list of projects. To move a project, use **Save file** on one page and **Open a file…** on the other.

## Start a project

This guide builds a small Shift Check-In plugin: one question, two answers and a send button. The builder can also teach you this on screen: click **Take the 2-minute tour**.

1. Open the page. On your first visit the **Set up your first plugin** window opens by itself. Later, click **New project**.
2. Click **Blank**. To get further faster, choose a ready-made screen such as **Team Status Board** or **Incident Report**.

<img src="images/walkthrough/uib-wiz1.png" alt="Choosing a starting point. All names and data in these pictures are made up." width="496">

*Choosing a starting point. All names and data in these pictures are made up.*

3. Type `Shift Check-In` under **Plugin name**. Leave **How should it open?** on **Side panel**. Click **Next**.
4. Tick the TAK apps the plugin is for, then click **Next**. You can change this later.
5. Read the summary and click **Create project**. If **Show me around after it opens** is ticked, a 30-second look around starts.

## Lay out the screen

<img src="images/walkthrough/uib-button.png" alt="The editor. Parts on the left, your screen in the middle, settings for the selected part on the right." width="800">

*The editor. Parts on the left, your screen in the middle, settings for the selected part on the right.*

1. On the **Add** tab, drag **Heading** onto the dark panel. Clicking it also adds it.
2. Your screen updates as you work. Click anything on it to select it.
3. With the heading selected, type `How's your shift?` in **Text** on the right. Then add **Radio buttons** and a **Button** the same way. Change the button's **Text** to `Send check-in`.
4. With the button selected, find **When…** and set **click** to **+ New action…**.
5. Under **What should it do?** write what should happen, for example: `Send my answer to the team lead as a CoT and show "Sent"`. (CoT, Cursor on Target, is the message format TAK apps share.) The builder of the plugin works from this sentence, so say who gets what and what the user sees.
6. Look at the bar at the bottom. It should say **No problems**. If not, click it to open the list, then click an item to jump to it.

To move a part without dragging, select it and use **Up** or **Down** under **Move**, or press Alt with the up or down arrow. **Ctrl+Z** undoes.

## Name the answers

A data field is something the plugin remembers. Connect the radio buttons to one so the answer can be sent.

1. Click the radio buttons on your screen. Under **Connected data**, choose **+ New data field…**.
2. Open the **Data** tab on the left.
3. Change `Option 1` to `Fit for duty` and `Option 2` to `Need relief`. Click a color square to change its color.

<img src="images/walkthrough/uib-datapanel.png" alt="The Data tab after step 3." width="304">

*The Data tab after step 3.*

## Choose a look

1. Click the map in the preview so that nothing is selected.
2. On the right, scroll down to **Launch icon & colors**.
3. Under **Style**, pick one:
    - **Standard** looks like the rest of each TAK app.
    - **Rounded** has curved buttons and boxes.
    - **Phone style** groups things into rows, like a phone's settings. It can suit people who are new to ATAK.
4. Pick a color set under **Colors**, or set **Highlight**, **Main buttons** and **Title bar** yourself. **Use platform colors** takes your colors off again.
5. To add your own launch icon, click **Upload picture…**.

<img src="images/walkthrough/uib-picker.png" alt="The style and color choices." width="272">

*The style and color choices.*

| <img src="images/walkthrough/uib-rounded.png" alt="The same screen in Rounded." width="280"> | <img src="images/walkthrough/uib-phone.png" alt="The same screen in Phone style." width="280"> |
|---|---|
| *The same screen in Rounded.* | *The same screen in Phone style.* |

A style changes your plugin's own screens only. The TAK app's map, toolbar and menus, ATAK settings screens and WearTAK pages keep their own look.

## Check it on other devices

1. Above the ATAK preview, click **Portrait** to see the device held upright. ATAK then opens the plugin along the bottom.
2. Use the two lists beside it to try a phone, a full-size panel or another screen size.
3. If you picked more than one app, click its name to see the design there. To add an app, click the map, then tick it under **Platforms** on the right.

| <img src="images/walkthrough/uib-upright.png" alt="Portrait, in Phone style. The half-screen height is an estimate, not measured on a phone." width="280"> | <img src="images/walkthrough/uib-cloudtak.png" alt="The same design in CloudTAK's look." width="280"> |
|---|---|
| *Portrait, in Phone style. The half-screen height is an estimate, not measured on a phone.* | *The same design in CloudTAK's look.* |

The previews are close, not exact.

## Save it and hand it over

1. Click **Save file**. You get `shift-check-in.takui.json`, which is your design. Keep it: projects are stored only in this browser, and clearing its data deletes them.
2. Click **Export for agent…**.

<img src="images/walkthrough/uib-export.png" alt="The export window. The right side shows what the coding agent will read." width="576">

*The export window. The right side shows what the coding agent will read.*

3. Check that it says **No errors**. Errors block the export. Spelling mistakes do not, but they end up in the plugin.
4. Add notes if you have any, such as which ATAK version to build for.
5. Click **Download handoff (.zip)** and give the zip to your developer. To use a coding agent, unzip it, open the folder in the agent and paste in the text of `PROMPT.md`.

**For the MIL edition of TAK:** do the same on the MIL version of the page. Its zip has `mil` in the name and tells the developer to build and sign for MIL. The builder itself signs nothing. It has exact steps for ATAK only, and no plugin from a MIL package has been tried in ATAK-MIL yet.

## Work on it again later

- Click **Projects** at the top left to see your projects. You can open, **Rename**, **Download** or **Delete** each one.
- To continue on another computer, click **Open a file…** and choose your `.takui.json` file.
- To redesign a plugin that already exists, click **Import an existing plugin** and follow the three steps on screen. A coding agent reads the plugin's code and makes the file for you.
- **Describe…** lets Claude draft a screen from your words, and **Build plugin…** lets Claude write the code behind your buttons. Both are optional and need your own Anthropic API key, which Anthropic bills to you. Neither has been tested with a real key.

## If something goes wrong

| Problem | What to do |
|---|---|
| Your project is gone | Browser data was probably cleared, or you are on another page (main, dev or MIL). Open your saved `.takui.json` file with **Open a file…**. |
| **Download handoff (.zip)** is gray | There is an error in the design. Click **Show me** to jump to the list. |
| You don't see **Style** or **Portrait** | That page has an older version. Try the dev preview. **Portrait** shows only for ATAK. |
| An app is missing above the preview | Click the map, then tick the app under **Platforms**. |
| A correct word is marked as misspelled | Click the word and add it to the dictionary. Spell check knows US English only. |
| A ≈ sign beside a part | That part is approximate on one of the apps you picked. |
