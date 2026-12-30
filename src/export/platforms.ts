// Per-platform build guidance written into HANDOFF.md. This is ORIENTATION for the coding
// agent, not a spec: each block says how the spec's concepts usually map onto that host, and
// tells the agent to defer to the real SDK / starter repo where they disagree. Where a detail
// is unverified it says so; don't harden guesses into instructions.

import type { Target } from '../spec/types';

/** The CloudTAK plugin guide and template that the CloudTAK export builds on */
export const CLOUDTAK_GUIDE_URL = 'https://github.com/jpat-12/CloudTAK-Plugin-Development';

export interface PlatformGuide {
  name: string;
  stack: string;
  /** How each spec concept maps to the host. Keys match the bullet labels in HANDOFF.md. */
  mapping: { concept: string; how: string }[];
  rules: string[];
}

export const PLATFORM_GUIDES: Record<Target, PlatformGuide> = {
  atak: {
    name: 'ATAK (Android)',
    stack: 'ATAK-CIV plugin in Java or Kotlin, built against the ATAK plugin SDK from tak.gov (match the SDK version to the target ATAK version).',
    mapping: [
      { concept: 'pane screen', how: 'A DropDownReceiver showing an inflated res/layout XML, opened at half or full width. Held upright, ATAK puts the pane along the bottom instead of on the right, so give showDropDown both sizes: HALF_WIDTH, FULL_HEIGHT for landscape and FULL_WIDTH, HALF_HEIGHT for portrait. Follow the SDK\'s plugin template for registration.' },
      { concept: 'dialog screen', how: 'An Android AlertDialog (or a DialogFragment) with its own layout XML.' },
      { concept: 'settings screen', how: 'A PreferenceScreen XML registered in ATAK\'s settings for this plugin; persisted fields become preferences.' },
      { concept: 'launch button', how: 'The plugin\'s toolbar tool (icon + label from the spec\'s entry).' },
      { concept: 'layout blocks', how: 'stack → vertical LinearLayout, row → horizontal LinearLayout, scroll → ScrollView, tabs → TabHost/TabLayout, list → ListView/RecyclerView with one row layout.' },
      { concept: 'persisted fields', how: 'SharedPreferences, keyed with the plugin package id as a prefix.' },
      { concept: 'cot-send actions', how: 'Build a CotEvent and dispatch it through ATAK\'s CoT dispatcher (internal or external as the intent requires).' },
      { concept: 'map-pick actions', how: 'A map click listener / point-picking tool that returns a GeoPoint, then closes itself.' },
      { concept: 'notify actions', how: 'style=toast → Toast; notification → ATAK\'s NotificationUtil (stays in the tray); alert → AlertDialog with an OK button, built with the MapView context, not the plugin context.' },
      { concept: 'timer / stat / alert', how: 'Plain TextViews: a timer re-renders once a second (the generated Views class does this); an alert is a tinted TextView.' },
    ],
    rules: [
      'Use the spec\'s node ids (camelCased) as Android view ids so the layout can be traced back to the design.',
      'Do the network and file work off the UI thread. Report failures to the user with a Toast and log stack traces with Log.e.',
      'Never commit local.properties, keystores or API keys.',
    ],
  },
  cloudtak: {
    name: 'CloudTAK (web)',
    stack: 'CloudTAK web plugin: Vue 3 single-file components with a class-based plugin entry (install / enable / disable), compiled inside CloudTAK.',
    mapping: [
      { concept: 'pane screen', how: 'A route-mounted Vue panel component with Tabler styling.' },
      { concept: 'launch button', how: 'A home-menu entry (icon + label).' },
      { concept: 'settings screen', how: 'A settings panel/route for the plugin.' },
      { concept: 'persisted fields', how: 'Plugin-namespaced storage. If the plugin has a server side, store there and keep localStorage as the offline fallback only.' },
      { concept: 'cot-send actions', how: 'CloudTAK\'s map/worker CoT APIs. Use the documented plugin APIs before any internal reach-ins.' },
      { concept: 'notify actions', how: 'An inline alert in the panel (TablerInlineAlert), or the host\'s toast/notification API if the plugin API exposes one; style=alert → a TablerModal.' },
      { concept: 'alert / loading / empty', how: 'Prefer the host\'s Tabler components where the plugin can import them: TablerInlineAlert, TablerLoading, TablerNone. The generated markup uses the equivalent Tabler CSS classes.' },
    ],
    rules: [
      `Start from the CloudTAK plugin guide, ${CLOUDTAK_GUIDE_URL}: read AGENTS.md, then docs/00-cloudtak-14.md for where plugin files go on CloudTAK 14.`,
      'Register routes in install(), never in enable()/disable().',
      'Wrap every component/icon passed to CloudTAK in markRaw().',
      'Namespace all keys and route names (plugin-<name>, home-menu-<name>).',
      'Must pass vue-tsc --noEmit and eslint: CloudTAK\'s build fails otherwise.',
      'Never edit CloudTAK core files.',
    ],
  },
  wintak: {
    name: 'WinTAK (Windows)',
    stack: 'WinTAK plugin in C#/.NET with WPF views, built against the WinTAK SDK for the target WinTAK version.',
    mapping: [
      { concept: 'pane screen', how: 'A WPF UserControl (XAML) hosted in a WinTAK dock pane.' },
      { concept: 'dialog screen', how: 'A WPF Window shown as a dialog.' },
      { concept: 'launch button', how: 'A ribbon button that shows the dock pane.' },
      { concept: 'layout blocks', how: 'stack → StackPanel, row → StackPanel Orientation=Horizontal (or Grid), scroll → ScrollViewer, tabs → TabControl, list → ItemsControl/ListView with a DataTemplate.' },
      { concept: 'data fields', how: 'A view model with INotifyPropertyChanged; bind controls to it in XAML.' },
      { concept: 'notify actions', how: 'style=toast/notification → WinTAK\'s notification service from the SDK; alert → MessageBox.Show.' },
      { concept: 'grid', how: 'UniformGrid with Columns set; timers tick from one DispatcherTimer in the view model.' },
    ],
    rules: [
      'Follow the SDK\'s plugin template for how the plugin is discovered and how the dock pane and ribbon are registered.',
      'Keep network work async, and marshal UI updates to the dispatcher thread.',
    ],
  },
  webtak: {
    name: 'WebTAK (browser)',
    stack: 'WebTAK plugin: plain JavaScript loaded by WebTAK as a single classic <script>, so author ES modules but bundle to one IIFE with no import/export at runtime.',
    mapping: [
      { concept: 'pane screen', how: 'A floating DOM panel over the WebTAK map, with styles injected by the plugin.' },
      { concept: 'launch button', how: 'A WebTAK menu entry that toggles the panel.' },
      { concept: 'persisted fields', how: 'localStorage, namespaced with the plugin package id.' },
      { concept: 'http / server calls', how: 'WebTAK\'s page origin is an authenticated TAK Server session, so same-origin Marti API calls need no extra login.' },
      { concept: 'notify actions', how: 'A small auto-hiding banner inside the panel (no WebTAK toast API is documented); style=alert → an in-panel confirm box, not window.alert.' },
    ],
    rules: [
      'No framework is assumed. Keep the bundle small and dependency-free unless the notes say otherwise.',
      'Prefix every DOM id, class and storage key with the plugin name to avoid collisions with WebTAK.',
    ],
  },
  takx: {
    name: 'TAKX (desktop)',
    stack: 'TAKX app plugin: Java 17 + Swing, built against the TAKX Platform API (gov.takx:platform) from a TAKX install. Verified against the TAKX 5.8.0 SDK; its curriculum\'s RavenAppPlugin is the reference.',
    mapping: [
      { concept: 'plugin class', how: '@AppPlugin(spec = @PluginSpecification(family, type, version, iconPath), descriptor = @PluginDescriptor(name, ...)) on a class extending AAppPlugin; build UI in start(), remove it in stop(). Don\'t use canRunHeadless (deprecated for removal).' },
      { concept: 'pane screen', how: 'A JPanel mounted with delegate.getUISpaceManager().addComponent(new ComponentDescriptorBuilder(panel, title).setComponentPosition(ComponentPosition.RIGHT).build(), panel), then showComponent(panel).' },
      { concept: 'launch button', how: 'The panel\'s ComponentDescriptor: setToolbarButtonVisible(true) + setTooltipText(label) + setIcon(...).' },
      { concept: 'dialog screen', how: 'A JPanel shown in a JOptionPane / JDialog.' },
      { concept: 'layout blocks', how: 'stack/row → BoxLayout, section → titled border, tabs → JTabbedPane, scroll → JScrollPane, list → rows rebuilt from the data, table → JTable.' },
      { concept: 'threading', how: 'Touch Swing only on the Event Dispatch Thread: mark UI methods @InvokeOnEDT (as the SDK example does) or use SwingUtilities.invokeLater.' },
      { concept: 'globe', how: 'delegate.getGlobeManager().getLastFocusedGlobe().goTo(location) to show a location (see the SDK\'s RavenAppPanel).' },
      { concept: 'notify actions', how: 'style=alert → JOptionPane.showMessageDialog on the EDT; toast/notification → a TAKX notification API if the Platform API exposes one, else a status line in the panel.' },
      { concept: 'master / detail', how: 'A JSplitPane with the list on top and details below, as the TAK.gov physiology-dashboard plugin does, when a screen pairs a table with a detail section.' },
    ],
    rules: [
      'Only use the TAKX Platform API (gov.takx.api / gov.takx.platform). Client internals are not plugin API.',
      'Build with the SDK project\'s build.gradle (takxInstallDir, takxVersion, takKernelVersion, worldwindVersion must match the install).',
    ],
  },
  weartak: {
    name: 'WearTAK (Wear OS watch)',
    stack: 'WearTAK watch plugin: a standalone Wear OS app in Kotlin (JVM 17, compile/target API 34, min 30) built from the WearTAK plugin starter (weartak-plugin-template on TAK.gov) against the WearTAK plugin SDK. WearTAK itself draws the plugin\'s page and settings from schemas the plugin returns (hosted UI); ATAK Companion is optional. Target WearTAK 5.8.4. Checked against SDK bd4ec11, host 1524217 and starter f9850fd (public mirrors on github.com/aegorsuch).',
    mapping: [
      { concept: 'plugin', how: 'Keep the starter\'s exported plugin service (intent action com.weartak.plugin.action.PLUGIN_SERVICE, permission com.weartak.plugin.permission.BIND_PLUGIN), its IWearTakPlugin Binder, lifecycle and signing setup. Change the application id, namespace, labels and icon.' },
      { concept: 'launch button', how: 'The plugin\'s entry in WearTAK Settings → Plugins (its display name). There is no tile or complication entry point in the starter: don\'t add one.' },
      { concept: 'pane and dialog screens', how: 'The hosted page: getMainUiSchema() returns at most 16 cards (MainUiCardParcel). STATUS = bold title + subtitle, ACTION = a chip or an SDK icon (MainUiActionContract). One page per plugin, so the plugin switches which screen\'s cards it returns and shows a HEADER_END BACK icon off the home screen.' },
      { concept: 'settings screen', how: 'getSettingsSchema(): hosted fields TOGGLE / STRING / SELECT / NUMBER (max 32). This is the only place the watch can enter text or numbers.' },
      { concept: 'layout blocks', how: 'Flatten to one vertical card list: section and tab titles become bold cards, rows stack, consecutive icon actions with the same actionGroup share a line (up to 3).' },
      { concept: 'buttons and taps', how: 'ACTION cards; WearTAK calls invokeMainUiAction(actionId, args) with string-only JSON args and then re-reads the page. Only an explicit tap may dispatch an action.' },
      { concept: 'live values', how: 'Rebuild the schema on every getMainUiSchema() call with current values in subtitles (the host ignores KEY_VALUE_LIST content and getMainUiState()), and call PluginHostNotifier.mainUiStateChanged when data changes.' },
      { concept: 'cot-send / map actions', how: 'Use the host controls the plugin is given at initialization (CoT dispatch, markers, map layers) or the optional Host Services SDK (Bloodhound / map target actions, constrained TAK Server REST). Check host capabilities first; no paired phone is needed.' },
      { concept: 'notify actions', how: 'Through the host control: PluginToast for a toast, an AlertRequestParcel for an alert.' },
      { concept: 'persisted fields', how: 'SharedPreferences keyed with the plugin package id; settings values come back through applySettingsWithResult.' },
    ],
    rules: [
      'Use the SDK\'s real types and method names (including version suffixes like initializePluginV2 / V3); never recreate SDK types or invent host APIs.',
      'The starter\'s bundled SDK AARs predate ACTION cards. Build the SDK at the pinned commit (or use an authorized artifact), swap both AARs, and implement any new IWearTakPlugin methods. Don\'t invent a Maven coordinate.',
      'Validate schemas with MainUiSchemaContractValidator / SettingsSchemaContractValidator and keep within the limits: 16 cards, 32 settings fields, ids up to 128 UTF-8 bytes, titles and labels up to 256.',
      'Never put credentials in card text or action args; the host rejects args named like token, secret or password.',
      'Binder calls and network work go off the UI thread. Drop host controls on disconnect and reacquire them on rebind.',
      'Build with ./gradlew --no-daemon :app:testDebugUnitTest :app:assembleDebug (JDK 17 + Android SDK). Official and signed builds run on TAK.gov CI; never commit signing secrets.',
      'Don\'t claim it works on a watch unless it was installed and tested on one.',
    ],
  },
};
