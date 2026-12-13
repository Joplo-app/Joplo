export const skill = `# Standard UI: ui

Use this plugin for application interfaces, forms, overlays, navigation, data displays, device frames and HTML fallback content. Install @joplo-app/plugin-ui, import ui from it and list ui in config.plugins. The engine enables nothing implicitly.

## Pick by expression role (before reaching for raw divs or plain Cards)
- **Metrics & structured data**: \`Stat\` (KPI + diff + progress), \`RingProgress\`, \`Progress\`, \`KeyValue\`, \`DataCard\` (auto highlights changed fields old → new), \`DataTable\`, \`Table\`. For quantitative charts, ratios, and before/after comparisons (\`DeltaBar\`, \`BarChart\`, \`RatioBar\`, \`LineChart\`, \`TimeLanes\`, \`ScatterPlot\`, \`Heatmap\`, \`Sankey\`, \`Waterfall\`, \`Radar\`), use \`@joplo-app/plugin-viz\`.
- **One object over time**: read \`npx joplo skill ui/changes\`. Write initial fields once and only the updates per step. Spread \`changes(spec)\` into a work or use \`ChangeSequence\` in a custom stage.
- **Same event, different rules**: read \`npx joplo skill ui/decision\`. Spread \`decision(spec)\` into a standalone work for an interactive comparison and a matching chapter. Use \`DecisionMap\` for just the stage.
- **Before / after & A/B**: \`Compare\` + \`Compare.Side\` (responsive side-by-side or toggle comparison that preserves height).
- **Code & CLI**: \`Terminal\` (\`Terminal.Command\`, \`Terminal.Output\`, \`Terminal.Input\`), \`Code\` (with \`block\` / \`redact\`), \`Kbd\`.
- **AI, agents & messaging**: \`ChatMessage\`, \`ToolCall\` (\`running|done|error\`), \`Thinking\`, \`Artifact\` + \`Artifact.Ref\`, \`Email\`, \`PromptInput\`.
- **Lifecycle & sequences**: \`StateFlow\` (auto highlights current & completed states), \`Timeline\`, \`Stepper\`.
- **Product frames & whiteboards**: \`AppShell\`, \`BrowserWindow\`, \`Phone\`, \`Board\` + \`Note\` + \`Arrow\`.
- **Interactive controls**: \`Button\`, \`ActionIcon\`, \`Menu\`, \`Tabs\`, \`SegmentedControl\`, \`Select\`, \`MultiSelect\`, \`Switch\`, \`Checkbox\`, \`Radio.Group\`, \`TextInput\`, \`Modal\`, \`Drawer\`, \`TabBar\`.
- **HTML fallbacks (\`div\`, \`span\`, \`p\`, …)**: use only for lightweight layout wrappers or custom geometry, never to hand-roll cards, tables, gauges, or terminals that already exist above.

## Combining ui with other plugins
- **+ content (\`Canvas\` / \`camera\`)**: mount \`BrowserWindow\`, \`Stat\`, \`Compare\`, or \`Terminal\` clusters inside \`<Canvas>\` zones so the camera travels across product states instead of cutting between static slides.
- **+ diagram**: embed \`Stat\`, \`Code\`, \`Terminal\`, \`Badge\`, or \`ChatMessage\` directly inside diagram \`BoardZone\`/\`ClusterBox\`/\`ArchNode\`/\`DeviceFrame\` children, or show a live architecture layer beside the UI.
- **+ viz / code / av / alda**: pair UI KPI cards with data visualizations (\`@joplo-app/plugin-viz\`), live animated code diffs (\`@joplo-app/plugin-code\`), engine-clock \`Video\`/\`Lottie\`/\`sfx\` (\`@joplo-app/plugin-av\`), and ducked BGM (\`@joplo-app/plugin-alda\`).

## Start and verify
- HTML fallback nodes forward scalar data-* and aria-* attributes, role and title to their DOM element. Reserve data-j* for Joplo; use your own prefix such as data-app-frame for export/test selectors. id remains a Joplo node identity exposed as data-jid, not a DOM id. Event handlers and arbitrary DOM properties are not forwarded.
- Import author markers directly from @joplo-app/plugin-ui and write normal TSX. The compiler emits ui:Button and other namespaced types; write HTML tags directly, which compile to ui:div, ui:span, etc.
- Read joplo skill ui/components for the enabled catalog; joplo components Menu DataTable gives props, behavior groups and runnable author snippets. If two plugins share a short name, request the full namespaced name.
- Give interactive elements stable ids. Describe their behavior with flow steps, disabled plus disabledReason, or unmodeled. Run check, then render the affected steps; passing schema validation alone does not prove the intended screen is visible.

## State and visibility
- type / select / toggle steps write inputs[id]. Use value, checked or defaultValue for initial visuals. Paused audiences can type (including multiline PromptInput), change Switch/Checkbox/Radio/Select/SegmentedControl, switch Tabs, TabBar, Pagination, Compare, DecisionMap or ChangeSequence and expand Accordion locally; value/checked bindings synchronize local views. Playing, jumping or Reset discards these edits. A matching next scripted action wins; an action in another reachable scenario asks to switch.
- Select accepts the displayed label or stored value; MultiSelect toggles membership. For a bound option list, ensure the list exists before the select step.
- Modal and Drawer use opened, only; the old open alias is not supported. Menu forwards opened to its own dropdown; an explicitly set child value wins, and a nested menu owns its own state.
- AppShell regions and Phone child width use the same declared layout data as playback. A narrow screen can hide a target even when when is true; check the actual viewport before changing the step.
- Image accepts embedded project assets via asset('./photo.jpg') and direct localResource(...) references from enabled image plugins. Pass the reference directly as src; do not interpolate it into a string. Check generation diagnostics separately: accepting a resource reference does not prove its artifact exists. URLs and ordinary paths intentionally draw a placeholder; fix IMAGE_PLACEHOLDER by embedding the file. fit accepts cover, contain or fill. Image.Region exposes a source-image rectangle to the standard focus effects.
- Display properties are declared per component for translation. Identifiers, structural values and unrelated props are not automatically display text; for custom content, declare text or exact textPaths traits in its own plugin. For nested data, target titles/labels precisely; do not translate an entire configuration object containing colors or identifiers.
- Compare places two qualitative outcomes in the same work. For quantitative before/after deltas, part-to-whole ratios, trends, and charts, enable \`@joplo-app/plugin-viz\` (\`npx joplo skill viz\`). Read ui/patterns for Compare switching and image focus examples.

## Migration and recovery
- Standard controls use Juice 0.8. Keep importing author markers from this plugin. The stage is collected as data, so importing React controls from Juice in a work bypasses the Joplo contract. Use the plugin's documented props. Existing themes still color the stage. Standard controls have Juice shapes even with a rough stroke.
- If an older work looks cramped, check the longest label, focus ring, fit, and overlays with the real theme. Use documented padding, width, and wrapping instead of targeting internal button spans. Test the same action by keyboard, in a paused view, and after resuming. For a list inside an overlay, check the last option with the camera zoomed. Arrow keys move focus, Enter chooses and Escape closes. While local changes override the script, the player hides its scripted caption and target cue. Inspect desktop and narrow layouts. Fixed-size video keeps its authored framing.
- Plugin unavailable placeholders indicate a missing or mismatched runtime: reinstall matching package versions and rerun build. The ui catalog, runtime and author markers are checked together by the release smoke test. Runtime imports must be production dependencies or explicit shared host services: a working workspace or prebuilt web bundle does not prove the package runtime can load after a clean install.

Related topics: components, authoring, focus, check, plugins
`;

export const changesGuide = `# One object over time

When a viewer asks "what changed at this step?", keep the same fields in place. For alternative rules applied to one event use npx joplo skill ui/decision instead. For quantitative trends use a chart with a shared scale.

## Runnable work

With ui enabled in config.plugins, save this in works/stock.tsx.

\`\`\`tsx
import { work } from '@joplo-app/kit';
import { changes } from '@joplo-app/plugin-ui';

export default work({
  title: 'Two items left',
  summary: 'A model that reserves stock before payment.',
  ...changes({
    id: 'stock',
    question: 'Does payment reduce availability a second time?',
    fields: {
      free: { label: 'Available', initial: 2 },
      held: { label: 'Reserved', initial: 0 },
      sold: { label: 'Sold', initial: 0 },
    },
    steps: [
      { key: 'hold', action: 'Reserve both', set: { free: 0, held: 2 }, code: 'reserve(2)' },
      { key: 'pay', action: 'Pay for one', set: { held: 1, sold: 1 }, reason: 'Payment moves a reserved item to sold.' },
      { key: 'cancel', action: 'Cancel the other', set: { free: 1, held: 0 } },
    ],
  }),
});
\`\`\`

## Author and verify

Write absolute new values in set. Omitted fields keep their previous value, including zero. The left value is the previous scripted state even after a jump backwards. Use short field labels with units. Aim for 2–4 rows and 2–4 actions on phones. Longer lists scroll to the current action. For a large state space, split at a real change of question. Keep code literal, short and public. It never runs. The optional reason supplies narration. When the same line is absent from subtitles (for example during local exploration), the stage shows it beside the result. Each action becomes a caption. Keep the key stable across revisions.

The helper supplies both stage and scenarios. To keep custom scenarios, use <ChangeSequence {...spec} /> and .select(spec.id, 'pay') in your chapter. Omit value and defaultValue for the initial state.

Run npx joplo check, then npx joplo render --scenario-id stock.stock --sheet --out stock.png. In dev, jump to the last step, select the middle step and reset. Verify the before and after values without sound. Here the three counts should always add up to two. A passing check alone cannot prove that rule.

CHANGES_UPDATE means a field was misspelled or the new value is invalid. CHANGES_UNCHANGED means nothing visible changed. Merge that step into its cause. Give steps distinct keys and fields distinct labels. Use ids and keys starting with a letter, up to 64 letters, digits, underscores or hyphens. Avoid reserved object names.
`;

export const decisionGuide = `# One event, different outcomes

Use this when the question is "what changes if this rule changes?" Keep the input, actor and timing identical. For two full screens use Compare. For changes over time read npx joplo skill ui/changes. For numeric comparisons use a shared scale.

## Runnable work

With ui enabled in config.plugins, save this in works/retry.tsx.

\`\`\`tsx
import { work } from '@joplo-app/kit';
import { decision } from '@joplo-app/plugin-ui';

export default work({
  title: 'Retry after timeout',
  summary: 'A model of a server that deduplicates requests by key.',
  ...decision({
    id: 'retry',
    question: 'How many writes survive a retry?',
    condition: 'The first write committed but its reply was lost.',
    action: 'Retry the same write',
    options: [
      { value: 'fresh', label: 'New key', result: 'Two writes', reason: 'The server sees another request.', code: 'write(newId())' },
      { value: 'reuse', label: 'Original key', result: 'One write', reason: 'The server returns the recorded reply.', code: 'write(savedId)' },
    ],
    invariant: 'Both paths assume the first key is still recorded.',
  }),
});
\`\`\`

## Author and verify

The helper returns stage and scenarios. It builds one chapter keyed by id, one select step per option in order. The result is the caption. The optional reason is narration. Give every path a short code expression to emphasize the tokens between the common prefix and suffix. This is a literal text comparison. Code is public and never executed. Use a code-focused plugin for full diffs. Keep credentials and private review notes out of every display field. The model proves no service behavior.

DECISION_ID needs an id starting with a letter. Avoid reserved object names. Keep value stable across edits and translations. It is also the step key. Use 2–4 distinct paths, short labels, and one observable result each. Prefer two for long copy. DECISION_DUPLICATE means a value or label collides. DECISION_OPTION needs a value beginning with a letter (up to 64 letters, digits, underscores or hyphens), a label and a result. DECISION_SELECTION requires a declared value. DECISION_TEXT points at missing or invalid text. For DECISION_OPTIONS split unrelated questions.

To compose a custom work, use <DecisionMap {...spec} /> in a stage with your own chapter and .select(spec.id, 'reuse'). Use value or defaultValue for an initial selection. The helper supplies both stage and scenarios, so spreading it over existing fields replaces them.

Run npx joplo check and npx joplo render --scenario-id retry.retry --sheet --out paths.png. Open dev, pause and select both options. Test the final option on a narrow screen with subtitles visible. Keep the full code expression clear of the subtitle band. The next scripted selection advances once. Other local selections are discarded on resume or reset. A viewer should be able to identify the shared event, point at the changed rule, and predict the result with audio off. If the answer depends on a fleeting cue, put the missing condition next to the action or in invariant.
`;

export const patterns = `# UI recipes and pitfalls

## Compare two outcomes in place
\`\`\`tsx
<Compare id="policy" defaultValue="a" value={$.ui.pick}>
  <Compare.Side value="a" label="Keep draft"><Text>The draft stays available.</Text></Compare.Side>
  <Compare.Side value="b" label="Clear draft"><Text>The editor is empty.</Text></Compare.Side>
</Compare>
\`\`\`
Use .select('policy', 'b') to show the second outcome during a flow. Paused viewers can also select the labeled buttons. Replay and bindings use the stable value of each Side. COMPARE_DUPLICATE_VALUE identifies repeated keys. A nested Compare owns its own pair. Put layout wrappers inside each Side. Auto uses two columns at stage width 768 and above, and a shared panel below it. Force mode="toggle" to compare at the same location on every viewport, or mode="side-by-side" to keep both outcomes visible. Toggle mode reserves enough height for both sides and disables interaction with the hidden side. Select the side before targeting its controls in a flow.

## Focus on a detail inside an image
\`\`\`tsx
<Image src={asset('./billing.png')} alt="Billing" h={320} fit="contain">
  <Image.Region id="quota" rect={[0.60, 0.18, 0.22, 0.09]} label="Quota" />
</Image>
\`\`\`
Give callout('quota', 'Available this month'), highlight('quota'), spotlight('quota') or shot('quota') the region id. Measure x and width against the original image width, y and height against its height. Start at the top left. For example, [600, 90, 220, 45] pixels on a 1000 × 500 screenshot gives the rect above. The anchor follows image loading, resizing, fit and object position. Cover clips the target along with the image. Use contain or adjust position if the crop removes the detail entirely. Fill stretches each axis independently. Placeholders have no image region to target.
IMAGE_REGION_RECT means the rectangle needs four finite fractions, positive dimensions and bounds within the original.

## A prompt the audience can actually edit
PromptInput renders a native textarea. Arbitrary text is disposable exploration and follows the same first-input pause, bound value synchronization and reset/resume rules as other text fields. Captures and disabled prompts remain read-only. Keep submission in a declared click/press step or free reaction; editing alone does not call a model or send anything. Test a non-script phrase with a real keyboard, because replayed .type() does not prove that audience input works.

## Readable period interfaces
Make the working interface the subject: enlarge input text, action targets and visible results together, rather than using a large year beside a tiny window. A compact chapter label and one source line can carry context; keep the full attribution/license inventory with the assets.

For a collected CSS device frame, retain only licensed generic shell parts and record the adaptations; a later frame library is not evidence of a historical model. When CSS or fonts are embedded into an offline export, retain the applicable full license notices in that exported asset as well as in the repository. Scope and match the original selector specificity when resizing a speaker or button, otherwise an apparently correct override can lose to a library descendant rule. Use the rendered control dimensions to verify the override.

HTML text nodes may be wrapped in spans by this renderer. Avoid blanket descendant-span hiding to remove one note: it can also hide the main text. Remove the unwanted note from the authored tree or give that specific element a class. Device children with z-index can also overpaint a later sibling: give a transition scrim and its focal object explicit stacking levels and inspect the real pixels.

## Styling a collected interface library
Vendor only the required, redistributable CSS primitives; scope them under an authored root class. Exclude unverified bundled fonts, icon files and logos rather than treating the stylesheet's license as permission for all assets. Record the exact extraction and selector changes alongside retained licenses.

Choose --jp-stroke: clean in a project theme when CSS supplies historical borders and button bevels. UI components supply inline defaults for size, padding and color; a class alone may not win. Prefer documented props or explicit style overrides for ordinary cases. When a reusable vendor theme must own these values, narrowly scoped !important declarations can override just those defaults. Check computed styles, the actual rendered button and text contrast; do not globally change --jp-ink merely to tint a button.

Native inputs are the editable surface; their displayed text is not a real backend. A local send reaction can set ui.sent while the result bubble reads inputs.<fieldId>, so the audience sees their own text without copying it into script data. Use a named work.free object, give each reaction a stable key, and retain the deterministic send effects in a scenario. Verify the same reaction in the actual built site as well as the board; a valid script does not prove that publication retained local reaction data. Test a non-script phrase: an exact next action can commit the script instead, and an exact action belonging to another scenario can prompt to switch.


These examples use this explicitly enabled plugin. Engine flow/state/review rules remain in the engine skill.

## A whole flow on one whiteboard
Use when reviewers should see the whole feature, not one screen at a time: several screens side by side, joined by arrows, with sticky notes for edge cases, and the camera walking from screen to screen.
- One layer: <Canvas w h> (from @joplo-app/plugin-content, enable content too) containing one <Board>. Place each screen as <BrowserWindow id label url pos="absolute" top left w h> (or a Phone) and write its page inside with normal ui components; they stay clickable and typeable.
- <Arrow from to label> joins two element ids on the same Board (a button to the next screen reads best). <Note pos="absolute" top left color> holds a comment that stays on the board; callout() is for a reason that belongs to one step only. Arrow must be a direct child of Board; ARROW_TARGET_UNKNOWN means no element on that Board has the id.
- <Arrow from="job" to="job" label="Retry on timeout" /> draws a loop outside the right edge with its label beyond the curve. Leave space for the label on that side. Use a negative bend such as bend={-0.4} to put the loop and label on the left.
- Reveal the next screen and its arrow in the same step with when; an arrow to a hidden element is not drawn. Arrows draw themselves in when they appear during playback.
- Per step: camera('screenA', 'screenB') frames the pair being connected. End with a camera on every visible screen and note, not camera() of the whole world, which leaves empty paper when later screens are hidden.
- Leave 160–280 px between screens for arrow labels; keep notes slightly rotated (default -2°) and screens straight. Text inside screens is read at the zoom of a two-screen shot: check it in a rendered storyboard.

## Recreating a product screen recording (an editor, a chat box, voice input)
Use when the reference is a real product's recording and the look must match closely: one fixed screen whose small parts change (caret, hints, a timer, a waveform), not a tour of pages.
- Frame it like the recording: one layer holding a content <Canvas> at the view size (1280×800) with drift={false}, the product UI centred in it, and chapter or brand labels as screen children. No camera moves are needed; a drifting camera makes small UI text shimmer.
- Write the screen with HTML tags and a project theme scoped to one root class (--jp-stroke: clean). There are no svg/img tags: draw line icons as CSS mask-image data-URL SVGs on an empty span, so they take currentColor. Replace third-party logos with neutral shapes.
- Put the editable text in state split around the cursor: before, the clickable character, the words being added, the caret, an inline hint, after. An empty string draws nothing, so one tree covers an empty box, appending at the end and inserting mid-sentence. Keep the box's text column bottom-aligned with overflow hidden ("scrolls to the newest line") and pad its bottom for anything hanging under the caret.
- Clicking into the middle of text: only interactive elements can be click targets, and a plain span gives NOT_INTERACTIVE. Wrap the character to click in <a id> styled exactly like the body text, then move it into "after" in the click step.
- Live details (caret blink, waveform, a blinking tail) are CSS @keyframes in the theme: the engine clock samples and pauses them. Static frames (storyboards, deep links, thumbnails) show the animation's start, so give bars a static base height per element and animate only transform; otherwise "talking" looks silent in every screenshot.
- Text that appears while someone talks: stream(…, { pace: 'voice' }) with say(…, { role }) on each phrase step (engine skill, story). Write each step's full text so far; the earlier words stay put and only the new ones type out in step with the voice.
- The host already draws a key record after .press('⌃D') and floats the step title at the top left and the subtitle at the bottom centre. Do not draw your own keycap; keep a chapter label clear of the collapsed title dot (about 56 px from the left) and important content out of the bottom centre.
- A product recording explains itself: config({ autoFocus: false }) removes the automatic pulse rings around changed elements.
- Translations are longer: let a headline wrap (text-wrap: balance) instead of nowrap, and use overflow-wrap: anywhere rather than word-break: break-all, which splits English words. Text split across state values needs spaces at the seams in English (engine skill, publish). Render each language with render --content <lang>.

## Controls over a visual story
- Use Image with asset() for the actual downloaded artwork; keep source/creator/license/modification details beside the files. CSS crop/opacity changes still belong in that record. Do not use a remote URL as an offline-image substitute.
- On a dark art background, Button's default filled variant may draw a Rough fill over your custom CSS. Use variant="subtle" when authoring the whole surface, set text size/color explicitly, and choose --jp-stroke: clean in the project theme when appropriate. A class does not automatically override component inline font/color values. Verify contrast, focus and hitbox after the final composition.
- Hover and dragging need a visible click alternative. A discrete timeline can use one draggable handle plus labeled endpoint buttons; keep the effects identical in both paths. Use a large enough drop zone and test it after the Canvas scales, not only at design resolution.

### authoring: worked example
Place this work in features/<f>/works/<key>.tsx and declare unknown_email in the feature cases; cases are only available under a feature.
\`\`\`tsx
import { $, done, flow, work, page, set } from '@joplo-app/kit';
import { Alert, Button, Loader, Stack, TextInput } from '@joplo-app/plugin-ui';
const send = (name: string, cases: string[]) => flow(name, { start: '/reset', cases })
  .type('email', 'ana@exmple.com').click('send', 'Send the reset link', set($.ui.sending, true));
export default work({
  title: 'A · Email link', summary: 'Send a reset link by email',
  state: { ui: { sending: false, sent: false, emailError: '' } },
  routes: { '/reset': page({ title: 'Reset password' }, <Stack>
    <TextInput id="email" label="Email" error={$.ui.emailError} />
    <Button id="send" disabled={$.ui.sending} disabledReason="Sending…">Send link</Button>
    <Loader when={$.ui.sending} />
    <Alert id="sent" color="green" when={$.ui.sent}>Check your inbox</Alert>
  </Stack>) },
  scenarios: {
    unknown_email: send('Typo, then retry', ['unknown_email'])
      .system('No account for this email', set($.ui.sending, false), set($.ui.emailError, 'No account with this email'))
      .type('email', 'ana@example.com', set($.ui.emailError, ''))
      .click('send', 'Retry', set($.ui.sending, true))
      .system('Server accepts', set($.ui.sending, false), set($.ui.sent, true), done('Link sent after retry')),
  },
});
\`\`\`

From authoring:
Native UI controls need no free declaration: Tabs, Accordion, text inputs, Switch, Checkbox, Radio, Select and SegmentedControl change local values. A bound checked/value prop updates locally too, keeping two views of the same state synchronized. Keep the scripted result in step effects; do not store audience input or credentials in the source.

From authoring:
- layouts/app.tsx: export default layout(<AppShell header={{ height: 56 }} navbar={{ width: 240, breakpoint: 'sm' }}><AppShell.Navbar>…</AppShell.Navbar><AppShell.Main><Outlet/></AppShell.Main><Slot name="overlay"/></AppShell>).

From authoring:
- asset('./photo.jpg'): reads an image next to the calling file and returns a data URI for <Image src> or a CSS backgroundImage (see components).

From authoring:
- on: { '/members': { actions: <Button id="invite">Invite</Button> } }: add elements to a slot on an existing route.

From authoring:
- routes: { '/members/new': page({ title: 'New member' }, <Stack>…</Stack>) }: add a route for this option.

From authoring:
- Props can bind: <TextInput id="email" error={$.ui.emailError}/>, <Text>{$.data.name}</Text>.

From authoring:
- Overlays: <Modal id="dlg" opened={$.ui.open} title="…">; Drawer works the same way. Only opened controls visibility.

From authoring:
- Use Stack / Group / SimpleGrid / Grid props: <Group justify="space-between">, <SimpleGrid cols={{ base: 1, md: 3 }}>.

From authoring:
- Use responsive objects { base, xs, sm, md, lg, xl }, or visibleFrom="sm" / hiddenFrom="sm". AppShell collapses navigation below navbar.breakpoint.

From authoring:
- Set input labels directly: <TextInput id="email" label="Email"/>. Auto captions use them.

From demo:
- Drag begins on a declared drag target before stage pan/plugin orbit; Enter or Space on that target provides the scripted drag alternative. Pointerdown pauses immediately and lets the same drag finish. Hover never pauses playback, but matches normally while paused; touch activates hover by tapping and follows the pause-and-apply rule. Editable input keeps its first key, Space and arrow keys. The first wheel event pauses and scrolls; keep its inertia in the scroll area before stage zoom.

From demo:
- Each page has one device, desktop by default. page({ viewport: 'mobile' }, tree) uses a Phone frame at a fixed width of 390.

From demo:
- To show a phone turned sideways (a landscape app, a video player), write <Phone landscape> in a layer: the screen is 772 × 358 with the notch on the left.

From demo:
- Each layer tab shows an icon so viewers can tell layers apart when many tabs are squeezed: layer('Terminal', <Cli/>, { icon: 'terminal' }). Presets: window, browser, mobile, desktop, terminal, chat, agent, server, data, email, doc, flow. Default: mobile for mobile layers, otherwise window.

From demo:
  <Grid h="100%"><Grid.Col span={6}><Stack h="100%"><ScrollArea style={{ flex: 1, minHeight: 0 }}>Messages</ScrollArea>

From demo:
  <Group><PromptInput id="prompt"/><Button id="send">Send</Button></Group></Stack></Grid.Col></Grid>

From demo:
- The same applies to placeholders and artifacts: use h="100%" on Placeholder; Artifact fills its container by default.

From demo:
- What gets squeezed: in an h="100%" column, a Table, DataTable, or ScrollArea shrinks to the space left and scrolls inside. Rows stay in the DOM and check passes, but viewers see fewer rows.

From demo:
- .card('Title', { sub?, points?, role? }, ...effects): one large sentence filling the stage, as a step. Use for openings, endings, time jumps, and role switches.

From demo:
- Agent UI: <Thinking title={$.ui.thought} active={$.ui.thinking} duration="6 seconds">Process</Thinking> shows thinking;

From demo:
  <Artifact title="itinerary.md" kind="doc" status={$.ui.planStatus}>Content</Artifact> is a side artifact; reference it in the conversation with <Artifact.Ref id="…"/>.

From demo:
- Email: a simple external email card. The card is not interactive; buttons in its body use ordinary steps.

From demo:
  Example: <Email from="Camping assistant" to="Ajie" subject="Itinerary updated" time="Friday 20:05">Body</Email>.

From demo:
- DataCard / StateFlow: place in a separate layer and switch to it with shot. Only these two components show this step's changes and before/after values. StateFlow marks earlier states completed according to states order.

From demo:
  Example: layer('Itinerary data', <Stack><StateFlow value={$.data.trip.status} states={['draft','shared']} labels={{ draft: 'Draft', shared: 'Shared' }}/><DataCard title="Itinerary" value={$.data.trip} fields={[{ key: 'status', label: 'Status' }]}/></Stack>).

From demo:
- Filled buttons default to --jp-ink, so changing --jp-ink also recolors body text. There is no primary-color variable yet: set the brand color on the button itself, <Button color="#e8590c">, instead of overriding inline styles.

From focus:
  Skipped on purpose: modals and drawers (their backdrop already says it), DataCard / StateFlow (they show their own change), more than 3 changes at once, a new page or layer, the same element changing again or another line appended to the same log, and any step where you wrote a focus yourself.

From focus:
- Secrets and private data: <Code redact>sk-live-…</Code>, or redact={not($.ui.revealed)} to unblur after a step. Blurred, layout unchanged, on every step.

From check:
- Group props: label, icon (client, service, model, database, queue, storage, external, tool, user, cloud, gateway, lock, network, device, box, brain), tone (gray, blue, green, orange, red, purple, teal), group (parent id). Groups nest.

From check:
- IMAGE_PLACEHOLDER: <Image src> is a URL or plain path, which is never loaded. Put the file in the project and write src={asset('./photo.jpg')}, or pass a localResource(...) reference directly from an enabled image plugin. Resource generation failures have their own diagnostics; this warning does not determine whether generated bytes exist.

From check:
- INVALID_IMAGE_FIT: <Image fit> accepts cover, contain or fill.

From check:
- UI_DATA_MISSING / UI_DATA_SHAPE (warning): <DataTable> expects records={...} (not rows) plus columns; <Table> expects data={{ head, body }} (not data={{ rows }} or top-level rows) or Table.Thead/Table.Tbody children; <DataCard> expects value={...} as a record object or state binding (not rows/data/items). Legitimate empty arrays ([]), fetching={true}, and state bindings pass without warnings.

From check:
An element that looks usable (Button, TextInput, Select, NavLink, a, …; see components) has an id but no step in any scenario of this option. Viewers will try it; decide what happens:

Common pitfall: Only catalog components and the listed HTML tags exist; <br/> is UNKNOWN_COMPONENT, so write 'Line 1\\nLine 2' inside <Text>

Common pitfall: UI and HTML belong to this plugin: import author markers directly from @joplo-app/plugin-ui, explicitly enable ui in config.plugins, and read ui/components. The engine has no bare-name or old-IR compatibility layer.`;

export function componentGuide(docs: Record<string,string>, examples: Record<string,string>): string {
 return ['# UI component catalog', 'Import these markers from @joplo-app/plugin-ui; enable ui in config.plugins.', ...Object.entries(docs).map(([name,doc]) => ['## '+name, doc, ...(examples[name] ? ['', '```tsx', examples[name]!, '```'] : [])].join('\n'))].join('\n\n');
}
