# Joplo diagnostics: check

## Music checks
Referenced music is inspected by its enabled plugin on the author machine: duration, part note counts and marker times. Check these against chapter holds; short loops over long scenes and music ending early warn. Unknown start markers are errors when the local inspector is available. Missing local tools warn without blocking unrelated checks; this is not proof that sound was rendered. Build reports each audio asset's bytes/duration, aggregate raw and embedded bytes, and complete site size. Check publication and decoded-memory budgets in the enabled plugin guide; a compressed file's size does not represent PCM memory. Sound-library attribution is cached with the artifact; missing required attribution blocks publication even when score inspection is unavailable. Listen to playback/export; when only measurements were possible, report LUFS/peak and explicitly say not verified by human listening. Read the enabled music plugin's skill for composition and recovery.


STEP_KEY_INVALID: use a letter followed by up to 63 letters/digits/underscores/hyphens. STEP_KEY_DUPLICATE: each step key must be unique within its scenario; keep the same key only for the same action across versions. See diff for identity guidance.

Run npx joplo check [dir]. Use --work <standalone-key|feature.option> to narrow structure checks and replay; --format json gives machine output.
The whole project still compiles. Work filtering does not hide project compilation errors. Source files load locally.

## Read the output
`file:line:column  severity  CODE  message`
Example: features/invite/works/a.tsx:12:5  warning  UNBOUND_INTERACTIVE  Interactive element has no demo step.
- File and line/column identify the edit location. Read nearby source and fix only that location; do not rewrite the page.
- The location is the author element or call that caused the problem. joplo.config.ts:1:1 means no source location was known.
- One root cause in a shared view (a layout, a component reused in routes and layers) prints once with "(affects N views)" and counts once; JSON adds affects: [view ids].
- error exits 1; usage errors exit 2; warning/info only exits 0.
- The last line totals error, warning, info. Run check again after fixing.

## Common codes → fixes
- WORK_INVALID (error): read the specific reason: default export must be work({...}); title and summary must each be nonempty; scenarios must be an object of flow()/chapter() entries; stage must be a JSX element; layers must be a layer-entry object; stage and layers cannot coexist. A project with no pages needs stage, layers, on or routes. Multiple invalid fields produce separate reasons. Standalone order must be finite; an invalid value has a work ref. Match the diagnostic code and ref, not an old full message.
- PROJECT_MODULE_CONFIG (error): when loading a project without tsconfig.json fails, add jsx: "react-jsxdev" and jsxImportSource: "@joplo-app/kit" plus package.json type: module. The message ends with underlying error: inspect it for a missing dependency or an author-code exception as well as JSX/module setup; fix that cause and rerun. A bare project that loads successfully is accepted.
- LOAD_FAILED "was compiled without Joplo's JSX runtime": a TSX file outside the project directory (shared components above several projects in one repository) is compiled with the JSX settings of its own nearest tsconfig.json, not the project's. The diagnostic points at that file; give its folder (or the repository root) a tsconfig.json with jsx: "react-jsxdev" and jsxImportSource: "@joplo-app/kit", or add the /** @jsxRuntime automatic */ /** @jsxImportSource @joplo-app/kit */ pragmas. node_modules packages are never recompiled this way; ship plugin components as compiled packages instead. The board watches only the project directory, so after editing a shared file save any project file (or rerun check) to reload it.
- WORK_ID_CONFLICT (error): rename the work file or feature folder so their entry keys differ.
- WORK_SLICES_MIXED (error): use all chapter() for a linear work or all flow() for independent slices, including options under a feature.
- WORK_FEATURE_ONLY (error): standalone works cannot declare focus/tradeoffs/coverage/rules/questions, slice cases or step uses(). Remove those fields or attach the work to a feature for design review.
- WORK_STANDALONE_ONLY (error): a feature-attached work cannot declare audience/roles/draft/order. Put shared roles and ordering on feature(); audience/draft belong to a standalone work.
- OPTIONS_DIR_RENAMED (error): "Rename this directory to works/ and migrate the authoring call to work({ title, summary })". Keep the feature-attached file at features/<f>/works/<key>.tsx; there are no legacy builder or directory aliases.
- FROM_UNKNOWN (error): copy an existing slice key from the diagnostic's available-slices list; omit from for normal chapter continuation, or use from: null to restart.
- WORK_EMPTY (info): add the first entry under scenarios, for example opening: chapter('Opening').system('Begin', narrate('Hello')). An empty work remains visible locally but is skipped in publish/review; explicit build --work selection fails.
- WORK_DRAFT_SKIPPED (info): a draft was excluded from publish/review; remove draft: true only when it is ready. Explicit --work selection of a draft fails instead of publishing empty content.
- FREE_ACTION_INVALID / FREE_TARGET_MISSING / FREE_EFFECT_INVALID: give each free reaction a valid targeted action in this work and only set, append or toast with valid leaf state paths. Move navigation, completion, media and plugin effects into flow steps; for a click, use the element's onClick instead.
- EVENT_EFFECT_INVALID: onClick takes effect helpers only (set, push, toast, go, uses; one or an array) with valid state paths. Move done(), camera, focus cues, narration and plugin effects into the step that clicks it.
- EVENT_NOT_INTERACTIVE: the element cannot be clicked, so onClick would never run; put it on a button, link, menu item or other interactive component.
- EVENT_UNSUPPORTED: only onClick takes effects for now; bind inputs with value={$.ui.x} and put other reactions in steps or work.free.
- EVENT_CONFLICT: the same id has different onClick on two stages of one work; give the elements different ids, or make the behavior identical (shared layout links).
- FREE_EVENT_CONFLICT: a work.free click reaction duplicates an element's onClick; move its effects into onClick and delete the free entry.
- STEP_REPEATS_EVENT (warning): the step writes a path its target's onClick already writes; delete the write from the step.
- MOCK_INVALID: mock(name, outcomes) needs an id-like name and at least one response('Event name', ...effects); a response cannot call another mock.
- MOCK_CONFLICT: two different mocks share one name in a work; give each request its own name, or reuse the same mock object.
- MOCK_OUTCOME_UNKNOWN: flow({ api }) names an outcome the mock does not have; copy one from the outcomes listed in the message.
- MOCK_OUTCOMES_EXHAUSTED: the slice calls the mock more times than flow({ api }) lists outcomes; list one outcome per call, in order.
- MOCK_OUTCOMES_LEFTOVER: flow({ api }) lists more outcomes than the slice calls that mock (or names a mock the slice never calls); remove the extra entries.
- MOCK_OUTCOME_UNUSED (warning): no slice of the work shows this outcome; add a slice that picks it with flow({ api }), or delete the outcome.
- FLOW_API_INVALID: flow({ api }) maps mock names to arrays of outcome names, for example api: { sendInvite: ['timeout', 'ok'] }.
- ACTION_INVALID / ACTION_UNKNOWN / ACTION_DATA_INVALID / ACTION_TARGET_INVALID / ACTION_DESTINATION_MISSING / ACTION_DESTINATION_INVALID / PLUGIN_ACTION_INVALID: check the action shape, enabled plugin declaration, exact payload fields/ranges, allowed target type, and drag/scroll endpoint. Read the plugin skill; keep endpoints in the current stage, then rerun check.
- UNKNOWN_COMPONENT: Choose a supported name from components; do not invent components.
- UNKNOWN_PLUGIN / PLUGIN_PARENT / PLUGIN_INVALID / PLUGIN_DUPLICATE / PLUGIN_RUNTIME_MISSING: plugin components need their package in config({ plugins: [...] }) once, written inside the parent named in the message; a missing runtime means reinstall the package (npx joplo skill plugins).
- LOCAL_RESOURCE_FAILED / LOCAL_RESOURCE_TIMEOUT / LOCAL_RESOURCE_TOO_LARGE: an optional local resource could not compile. Playback continues without it; the board shows the source location and reason without resetting the timeline. Repair the native tool/input and retry build; for playback, switch scenarios, toggle sound off/on, or reload first. A failed media slot currently survives a simple pause/play, so that alone may not retry resource generation. Successful regeneration clears the warning. check does not execute native tools, so verify actual playback/build too (plugins).
- PLUGIN_DATA_INVALID: plugin output failed its JSON/schema contract, or the complete published IR exceeds depth 100 after shared references are expanded (root depth 0, including primitive leaves). For depth errors, flatten the cache or replace nested objects with string ids, then rebuild and verify that the published output can be compared with itself. See npx joplo skill plugins for the output contract.
- MISSING_ID / DUPLICATE_ID: Give interactive elements stable ids unique within the stage; update step references.
- EFFECT_INVALID: Use documented helpers, with arrays for composition. Arbitrary or misspelled effect objects are rejected, never interpreted as done().
- FUNCTION_PROP: callbacks never run. Write onClick={set(...)} / onClick={[...]} with effects, or put the behavior in flow steps.
- UNKNOWN_CASE / UNKNOWN_RULE / INVALID_REFERENCE: Check case, rule, and reference keys and their owning work.
- UNKNOWN_SLOT / UNKNOWN_ROUTE / UNKNOWN_LAYOUT: Check routes, layouts, and Slot declarations; add elements only to existing locations.
- FEATURE_ORDER_INVALID: feature({ order }) must be a finite number; omit it for natural folder-name order. NaN, Infinity and strings are invalid.
- UNKNOWN_PICK: pick must be a work filename under this feature's works/.
- NOT_PICKED: The feature has no picked option and will not publish. Review options, then set feature.pick to the chosen filename.
- ROUTE_EXISTS: An option route duplicates an existing route. Use on to add elements, or choose a new route.
- BAD_ROUTE: The route does not start with /. Use an absolute static product route.
- DUPLICATE_ELEMENT: Duplicate element ids within a stage. Change only conflicting ids and update references.
- CAPTION_TOO_LONG: Top-left step title or fallback subtitle exceeds 24 units (CJK 1, other 0.5, whitespace ignored). Keep one visible state per step; move rationale to explain() or narrate(). See demo.
- EXPLAIN_TOO_LONG: Shorten the explain note to about 48 units, using the same CJK 1 / other 0.5 calculation. Put detailed rationale in a separate explanation layer. See demo.
- SAY_TOO_LONG / NARRATE_TOO_LONG (warning): spoken line exceeds 10 seconds (using measured prepared audio duration when available, else estimated speech duration — roughly 43 CJK chars or 127 Latin letters). Autoplay waits until it finishes; tighten or split the step.
- SAY_EMPTY / NARRATE_EMPTY: say() needs the character's words, narrate() the narrator's. Remove it to fall back to the caption.
- SAY_ROLE_CONFLICT: one step has say(…, { role }) lines from two different roles. A step reads one speaker; split the lines into consecutive steps.
- AUDIO_SOURCE_INVALID / AUDIO_INVALID: supply asset() audio bytes or an enabled localResource() reference, prepare a valid decodable audio artifact and check again. No remote URL fetching or provider fallback occurs for explicit audio.
- SPEECH_AUDIO_CONFLICT / HOLD_AUDIO_CONFLICT / HOLD_AUDIO_INVALID: one selected speech effect/clip and one audio-derived hold per step; pad is finite 0–30 seconds. Keep say(text, { role, audio }), not say(role, text).
- AUDIO_TIMING_MEASURED / AUDIO_TIMING_ESTIMATED (info): measured duration is from matching prepared audio; estimated means no matching measurement is available. Neither check nor outline creates TTS audio. voice reports a missing supplied resource in failed/total.failed even when every ordinary TTS clip is already cached; zero billable missing/chars does not mean all supplied audio is ready. Prepared content measurements take priority over conflicting plugin inspect hints. Changing the line, voice or content language invalidates the old cached timing. A measured duration plus pad still cannot truncate required actions or plugin effectHold.
- PACE_INVALID: work({ pace: { systemLead } }) accepts a finite 0–30 seconds (0 removes system pre-commit lead); omit it to preserve the default 0.9 seconds. hold() only controls post-commit dwell.
- STREAM_PACE_INVALID: stream()'s pace is only 'voice' (follow this step's spoken line); omit it for model-output speed.
- VOICE_CONFIG_INVALID: config({ voice }) takes { profile?, narrator?, roles?: { roleKey: 'voice' }, locales?: { ja: { narrator?, roles? } } } with non-empty strings. API keys never go in the config.
- LOCALES_INVALID / LOCALES_UNDECLARED: config({ locales }) lists supported languages once each, source language first; every locales/<lang>.json must be listed there and must not be the source language. LOCALE_FILE_INVALID: the file must be one JSON object of "source text": "translation" strings.
- I18N_MISSING / I18N_STALE / I18N_UNUSED (warnings): texts with no translation (viewers see the source text), a source text that changed (the closest old entry is shown: rename the key and update the translation), entries nothing uses. npx joplo i18n add <lang> adds the missing keys.
- DESCRIPTION_TOO_LONG: flow('Slice title', { description }) is the scenario cover sentence; keep it within 30 units, one sentence saying what this scenario shows. See story.
- CARD_TEXT_TOO_LONG (info): a transition card's sub is over 48 units, a point over 24, or more than 4 points. Keep one sentence and a few short points; move details into steps.
- READING_BUDGET_SHORT (info): the displayed card or step text needs noticeably longer to read than the step's visible dwell time. Shorten the copy, split into two steps, or add hold().
- CHAPTERS_TOO_FEW (info): a standalone linear work runs 2 minutes or longer with fewer than 3 main playable chapters. Break it into 3–6 chapters (~25–60 s each) so viewers can scan and jump back cleanly.
- CHAPTER_TITLE_GENERIC (info): two or more chapters in a linear work use bare placeholder titles ('Intro', 'Principles', 'Summary', or equivalent bare placeholders). Name each chapter after its concrete question, outcome, or stage.
- SCENARIO_TOO_LONG (info): the scenario plays over 90 s at 1×. One scenario tells one thing: split it (happy path, then each recovery) or branch with fork(). npx joplo outline shows the pacing.
- HAPPY_PATH_ONLY (info): every case is a main-flow case and every scenario succeeds. Ask about input, permission, async, and lifecycle cases (see cases), then add an error-and-recovery scenario. Do not invent behavior. This applies only to feature review; standalone explainers use work()/chapter() and have no cases.
- STAGE_RAW_HTML_HEAVY (info): a stage renders mostly raw HTML fallback tags with no expressive plugin components or kinetic plugin properties, even though richer roles are already enabled. Run npx joplo components or read .claude/skills/joplo-plugins/SKILL.md and replace static HTML boxes with specialized primitives from your enabled plugins.
- WORK_TEXT_ONLY_STAGE (info): a multi-step work builds its stages exclusively from layout, text, or annotation containers with no expressive or interactive plugin components, plugin step effects, kinetic properties, or media tracks. Inspect .claude/skills/joplo-plugins/SKILL.md and combine richer visual carriers (topology, charts, metrics, comparisons, code/terminal, or interactive screens) instead of text-only panels.
- SCENE_TEXT_ONLY_SLIDE (info): a single layer or route renders only layout, text, or annotation elements (such as badges and alerts — annotation roles do not count as a visual mechanism) with no specialized chart/diagram/code/interactive carrier, kinetic properties, or state-driven visual geometry. Rebuild that slide-like layer as a concrete mechanism, counter-example, or proportional chart rather than a text-card wall.
- ROLE_UNKNOWN: A layer, card or say() role is not in the work or feature roles. Declare roles as { key: role('Name') }; see demo.
- ICON_UNKNOWN: A layer icon is not a preset. Use one of window, browser, mobile, desktop, terminal, chat, agent, server, data, email, doc, flow; see demo.
- FORK_UNKNOWN: fork must target another scenario key in the same work; it cannot reference itself.
- MARK_UNKNOWN: The mark target is absent from this step's route stage (after go() and back() in earlier steps) or, with layers, from every layer. Check the element id; currently hidden targets are valid references.
- SHOT_UNKNOWN: The shot target is absent from this step's stage and all layers. Check its id and layer; see demo.
- FOCUS_UNKNOWN / CALLOUT_EMPTY / CALLOUT_SIDE_INVALID / HOLD_INVALID: spotlight, highlight, numbered, callout need existing element ids (in a layer, or on this step's route stage); callout needs one short sentence and side top/right/bottom/left; hold takes 0.5–30 seconds. See focus.
- FOCUS_OFF_LAYER (warning): a spotlight / highlight / numbered / callout / mark target is not in the layer the director shows after this step, so nobody sees it. Add shot('<id>') to switch there, or point at an element in the shown layer. See focus.
- FOCUS_CONFLICT (warning): the step's shot frames one thing while a cue points outside it. Point both at the same thing, add the id to the shot, or split the step.
- CALLOUT_TOO_LONG (warning): callout text over about 24 units (same count as captions). Say the reason in a few words; move the rest to explain().
- FOCUS_IDLE (info): three or more system steps in a row change nothing on stage. Merge them, or enrich the stage with real visual progression (set() visible state, highlight, callout, shot) rather than adding subtle camera drift to mask an idle stage.
- NARRATION_STATIC_BEAT (info): a system step narrates for about 4.5 s or longer while nothing changes on stage (including a single-step static narration lecture that calls done(); only multi-step closing beats are exempted). Enrich the stage with progressive content (reveal a detail, highlight or call out an element, update visible state, or split into visual sub-beats) instead of leaving it static or adding cosmetic camera drift.
- INVALID_REDACT / AUTOFOCUS_INVALID: redact takes true/false or a condition (redact={not($.ui.revealed)}); config({ autoFocus }) takes true or false.
- FROM_UNKNOWN / FROM_CYCLE / FROM_FAILED: from must name another scenario key in the same work, the dependency must not loop, and the preceding scenario must replay successfully. Fix that scenario first.
- FROM_WITH_START: from already determines the starting route; remove start or start a separate story.
- LAYER_UNKNOWN: Invalid layer key, missing content, or flow('Slice title', { layer }) names no declared layer. Use letters/digits/underscores/hyphens, do not start with @, and provide nonempty JSX.
- In opt-in auto-layout diagrams, every node belongs to a domain group (2–6 groups; one group around everything reports PLUGIN_UNGROUPED). For curated 3–14 node architectures, prefer intentional manual composition and explicit connectors (see npx joplo skill diagram).
Read the relevant installed plugin skill for the visual component, its props and recovery rules.
- Node kind: client, service, model, database, queue, storage, external, tool, user. description says the responsibility in a few words; edge label says what flows.
Read the relevant installed plugin skill for the visual component, its props and recovery rules.
- TRACE_AMBIGUOUS: Multiple candidate edges or messages between two nodes. Use the specific edge / message id in trace.
- UNKNOWN_PLUGIN_NODE: An edge, transition, or message endpoint is not a node / group / state / participant id in the same diagram. Correct the endpoint ids.
- UNKNOWN_PLUGIN_GROUP / PLUGIN_GROUP_CONFLICT / PLUGIN_GROUP_CYCLE: group="…" names a missing group, disagrees with the group the element is nested in, or makes groups contain each other. Use nesting or group=, not both. See diagram.
- PLUGIN_EDGE_INTO_OWN_GROUP: An edge connects an element to a group that contains it. Connect to an element inside, or to another group.
Read the relevant installed plugin skill for visual component props and recovery rules.
- PLUGIN_LAYOUT_FAILED (warning): An opt-in automatic layout failed and fell back to a simple grid. Check its edges and groups, or switch to intentional manual composition.
- THEME_UNKNOWN: config({ theme }) names neither a built-in nor themes/<name>.css. Use a built-in or add that CSS file; see Write a theme in demo.
- ELEMENT_PROP: A component prop contains JSX. Use strings for icons, such as leftSection="+", and children for content.
- ASSUMPTION_CONFIRMED: Keep AI assumptions `pending`. After user confirmation, record the actual origin; do not change only status.
- UNBOUND_INTERACTIVE: see the section below.
- INVALID_CONDITION: when got a plain boolean, number, or string (when={!x}, when={mode === 'code'}). Use a condition such as when={eq($.ui.mode, 'code')}, or render conditionally in your code: {flag && <X/>}. See authoring.
- DISABLED_WITHOUT_REASON: Add disabledReason explaining why the element cannot be used: a string, disabledReason="Only admins can invite", or a binding, disabledReason={$.ui.sendHint}.
- INVALID_DISABLED_REASON: disabledReason got a number, condition, or other value. Use a string or a whole-value binding; for text that changes, set() it into state and bind it.
- OUTCOME_MISMATCH: flow('Slice title', { outcome }) and done(…, outcome) disagree; the badge uses flow's. Make them agree (cancelled corresponds to other).
- CASE_NOT_COVERED: Add a scenario or declare coverage truthfully. Ask about missing behavior first. The message names high priority and the case's expected result, which is what the new scenario must end on.
- EXPRESSED_WITHOUT_SCENARIO / COVERAGE_WITHOUT_REASON: Add a scenario or a reason for `not_applicable`/`excluded`.
- RULE_ELEMENT_NOT_FOUND: Check rule.elements against element ids in the related work stages.
- PENDING_AI_ASSUMPTION: Ask the user to confirm; keep `pending` until then.
- EMPTY_SCENARIO: Decide whether actions are needed. Zero steps are valid for showing initial states such as permissions.
- MISSING_TARGET / MISSING_SCENE: Check step targets, the start route, and the stage after go.
- TARGET_HIDDEN / TARGET_DISABLED: Check initial state and preceding set effects so the action is executable at that step.
- NOT_INTERACTIVE / NOT_A_FIELD: Choose the right component or action; input actions require value components.
- ALREADY_COMPLETED / NOTHING_TO_GO_BACK: Fix steps after done, or add route navigation before back.
- LOAD_FAILED / WRONG_EXPORT / INVALID_SCHEMA: Follow the message to fix imports, default exports, or field structure.
- CONTEXT_REFERENCE_UNKNOWN / CONTEXT_EVIDENCE_INVALID: Fix public work.context / .context() references: evidence and source IDs must exist on the same work, source_fact requires sourceRefs, and observed_execution cannot combine with testStatus "not_run".
- NARRATIVE_PLAN_INVALID / NARRATIVE_REFERENCE_UNKNOWN / NARRATIVE_PREREQUISITE_CYCLE / NARRATIVE_PREREQUISITE_GAP / NARRATIVE_CLAIM_UNCOVERED: When a project includes narrative-plan.yaml at its root, npx joplo check parses it and verifies slice_key, step_keys, claim_ids, source_refs, acyclic concept prerequisites along the real mainline playSequence order (optional autoplay: false branches cannot satisfy mainline prerequisites or critical claims), and critical-claim coverage. Projects without narrative-plan.yaml skip this check cleanly.

## UNBOUND_INTERACTIVE: is every interaction expressed?
Read the relevant installed plugin skill for the visual component, its props and recovery rules.
1. Show it: add a step to a scenario, .click('send') or .type('email', 'ana@example.com'). Inputs that only display a value need a .type step too.
2. It cannot be used here: disabled={true} with disabledReason="Only admins can invite". A conditional disabled does not count; it still needs a step for the enabled state.
3. Out of scope for this prototype: add unmodeled (note="…" optional). Clicking it shows "This demo does not cover …".
Do not add fake steps just to silence the warning.

When the user points to a stage element, read selection first for its exact location.

## Scope of automated checks
npx joplo check verifies schema, references, deterministic replay, focus conflicts, reading/voice timing, and stage-composition heuristics. It cannot verify factual accuracy, primary source truthfulness, mock-vs-real honesty, or human comprehension — always run the P0 epistemic-fidelity gates and manual review checklist in npx joplo skill story before handing over.

Related topics: authoring, plugins, selection, diff
<!-- joplo-skill 0.10.0 sha256:c62e800e405eafe4eaa3b3d2ce36526eac7679da262508f4e8a8ecc60a504946 -->
