# Joplo storytelling and planning: story

The PM lens, cases and coverage in this topic apply only to works attached to a feature. General storytelling also applies to standalone work()/chapter() pieces; those do not need review cases.

A demo is a short story a viewer follows without you: who wants what, what gets in the way, what the product does, and the visible result.
Plan it in a few lines before writing TSX, surface any unresolved decision, then build. Sources: docs/research/storytelling-and-demos.md.

## 1. Show the product working, not slides
Joplo exists to demonstrate product behavior and mechanisms with visuals and motion. It is not a PPT tool: a demo made of text cards, bullet lists, or multi-column summary walls has failed, however good the text.
- Swap-order litmus test (for non-comparison screens): if a screen presents 3 static text panels whose order can be shuffled with zero loss to the argument (no shared comparison axis, baseline, or causal link), it is a slide deck, not an explanation. Rebuild it as physical movement, a concrete counter-example, proportional geometry, or a state change. (Controlled parallel comparisons may legitimately reorder options when they share one visible baseline, unit, and delta.)
- Every step = Action (a click, typing, an incoming message, a system event) → Reaction (a new row, a status, a toast, a trace, an object moving) → Meaning (why this change matters to the user's goal or mental model). Skipping Meaning leaves viewers watching clicks without knowing what was proved.
- Match the narrative spine to the job: product demos follow user state change (Context → Problem → target Outcome → Workflow → edge Behavior → open Decision); explainers build a mental model (shared premise AND → misconception or bottleneck BUT → mechanism & new trade-off THEREFORE, never a paper's Intro/Method/Results table of contents).
- Show, do not tell: a claim like 'invites are fast' becomes the invite happening on screen; 'the queue absorbs spikes' becomes animated flow packets or a trace through the queue while the UI stays responsive.
- On-screen writing has a supporting role: captions narrate what is on screen, explain() says why it matters, cards only open, close, jump in time, or switch roles.
- Pick the visual by what you prove: UI flow → the product screens; who calls whom → the diagram plugin; time order → sequence view; lifecycle → lifecycle view; two answers → options A/B on the same scenario.
Slide version (wrong): the same points as cards, nothing to operate, nothing changes.
```tsx
flow('Invite by email', { start: '/members' })
  .card('Invite by email', { points: ['Enter an email', 'Teammate gets a link', 'Joins the same day'] })
  .card('Why it matters', { points: ['Faster onboarding', 'Fewer support tickets'] })
```
Product version (right): the same points, proven by the interface.
```tsx
flow('Invite a teammate', { start: '/members' })
  .card('Ana needs Leo in the space today', { sub: 'She is the space admin' })
  .click('btn_invite', 'Ana opens Invite', set($.ui.inviteOpen, true))
  .type('in_email', 'leo@acme.com', 'Ana enters Leo's email')
  .click('btn_send', 'The invite is on its way', set($.ui.inviteOpen, false),
    push($.data.pending, { email: 'leo@acme.com', status: 'Pending' }), toast.success('Invite sent to leo@acme.com'))
  .card('Now Leo', { role: 'leo' })
  .click('mail_join', 'Leo opens the link and lands in the space', go('/space'), done('Leo joins the same day'))
```
Backend behind the same feature: put a diagram layer alongside the UI (prefer intentional manual composition with edge flow pulses and node status updates; use opt-in auto-layout trace() for dense graphs or sequences — see npx joplo skill diagram), then drive it in .system('Send mail', 'The mail job runs in the background', ...) and show the failure plus the error the user sees. Full examples: examples/invite, examples/agent-arch.

## 2. Plan the demo first, in proportion to what could go wrong
For a single, clearly scoped comparison, let the authoring data be the plan. Identify who acts, what stays fixed, which premise varies and what they should be able to predict. Show both outcomes in stable positions. Give the viewer a way to try the counterexample. Keep critical assumptions visible even when muted. A separate plan file adds little when it would just copy these fields.
For a multi-source story, a hidden failure window, or a decision that needs an audit trail, use the full planning sequence: source → claim & information-loss ledgers → audience & observable goal → prerequisite map → cognitive-to-storyboard decisions → script & visual plan → TSX → fidelity & playback checks. Keep internal planning artifacts (such as narrative-plan.yaml or BEAT_SHEET.md) in the project for auditability; share only goal, key assumptions, and real choices in your reply, and never force viewers to read raw planning tables or fill upfront questionnaires.
- Medium intake check: decide whether text, a static diagram, a plain code diff, a dynamic explainer, or an interactive Joplo show is the fastest accurate medium. Never force a show when one sentence or a static graphic is clearer.
- Audience and observable goal: specify role, decision/task, assumed_known concepts, key prerequisites, likely misconceptions, time budget, and an observable behavior goal (for example "can predict the next value after a gated update and state what remains untested", never vague "understand X"). Use explicit revisable assumptions when details are missing.
- Epistemic fidelity (claim ledger & information-loss ledger):
  - Claim ledger: for every must-know claim record id, statement, kind (source_fact | observed_execution | inference | proposal | illustrative_model | unknown), source_refs, conditions, uncertainty, importance, covered_by (scene/beat), and verification_status. Only verified sources or actual runs earn source_fact or observed_execution; model self-confidence is never evidence. Downgrade unsupported claims to proposal/unknown or drop them.
  - Information-loss ledger: record what was compressed, deferred, skipped, or simplified (item, disposition, reason, impact, mainline_cue, source_entry). Decision-critical risks and substantive limitations must NEVER be omitted as harmless or delayed for dramatic suspense.
  - Mock vs real boundary: visually and verbally separate fictional specs, mocked responses, and illustrative teaching models from real execution and real tests. Label unexecuted checks not_run; never imply that a passing demo proves a passing concurrency or integration test.
- Cognitive-to-storyboard compilation (how information structure, prerequisite distance, and complexity decide each beat):
  - Delete-premise test: write one falsifiable judgment per critical claim, then delete a premise and re-run that judgment. If deleting it changes the answer, scope, or ship decision, that premise belongs on the mainline; otherwise move deep details to optional branches or read-only context.
  - 1. Information structure decides where to look and when objects appear:
    - Traceable proof only (source citations, test names, raw matrices): keep a short reliability marker beside the claim ("simulated / concurrency not_run") and offload the full ledger to optional read-only context instead of crowding every frame with badges and tables.
    - Coordinate or task shift (e.g. tracing hops vs inspecting a code diff, or following one block vs comparing architectures): split into distinct work().layers with chapter/flow(..., { layer }). Give each layer a self-contained opening premise so direct chapter links work without replaying the prior chapter. Never split a "limits" or "summary" section into a static 3-card slide wall: demonstrate limits directly via concrete counter-examples, isolated unconnected observed points, or a physically disconnected "unmeasured" probe socket beside the mechanism.
    - Sequential causality or feedback loops sharing coordinates: keep on one layer and reveal edges/nodes progressively as causality reaches them. Use a pan-and-zoom spatial canvas only when continuous spatial proximity itself carries evidence; when using discrete layers that still animate object flights or entrances, wrap each animated layer in a fixed-frame spatial canvas (drift off) so motion properties actually execute.
    - Controlled comparison: keep one fixed view with identical input and shared explicit scale/domain (never auto-scale separate charts so an invariant bar visually shrinks when another bar grows); establish the baseline first, then reveal the second/third option step by step.
    - Atomic joint facts (e.g. two writes inside one database transaction): present as one atomic boundary rather than splitting into two beats that accidentally teach a false intermediate failure window.
  - 2. Prerequisite distance decides whether viewers must stop and learn:
    - Known (viewer can point at the object and predict the operation): use directly; reuse the same label across chapters; avoid lecturing experts (expertise reversal).
    - One hop away (known object, one missing relation or operation): bridge inline with zero extra clicks — demonstrate the concrete operation in plain words right beside the mechanism first (for example, an inline signed number line beside a return loop), then attach the formal term directly to that settled result. Never offload a load-bearing term onto a popup or click-to-open help detour.
    - Multi-hop or unknown: if load-bearing under the delete-premise test, trace back to a known anchor and add short zero-click inline prerequisite beat(s) (or narrow the claim); if optional precision/formula, move to an optional branch (autoplay: false) or read-only sources/evidence so skipping it leaves every mainline judgment intact.
    - Cache consistency: whenever an early simplified model is refined later, explicitly state what still holds and where the earlier simplification breaks down; never silently redefine a term or swap an entity's meaning.
  - 3. Comprehension operation decides per-beat visible budget and pacing (authoring defaults, not a fabricated brain score):
    - Plan what MUST NOT be visible yet on frame zero. Count every independently readable chunk on screen (extra badges, future nodes, test tables, side alerts — dimming or boxing clutter does not make it free). Start frame zero with only the minimal anchor (typically 1–3 meaningful chunks) and reveal later structures via when or a new layer only on the beat that motivates them.
    - Recognize / repeated cycle: 1 primary focus + at most 1 familiar reference; short pointer or static label; no forced silence needed.
    - First trace / counter-intuitive delta: 1 active change + at most 2 static references; point on beat k → run the change silently on beat k+1 (narrate(false) + hold(2.2) starting point) → name and conclude on beat k+2. Putting hold(2.2) on the same beat as long narration waits only max(hold, narration), so exclusive visual inspection needs its own silent beat.
    - Controlled comparison / exception / attribution: 1 shared axis, 2–3 aligned options + stable baseline; keep the settled comparison still (hold(4) starting point) rather than adding fake motion or CSS pulse tricks to silence STILL hints. Never collapse a multi-point limits lecture into one long static narration step.
    - Conflict order: fact fidelity & decision-critical limits → layer/perspective split → zero-click inline prerequisite bridge → per-beat visible budget. Never fix an overloaded screen by merely extending hold time.
  - Abstraction ladder (L0 conclusion → L1 minimal local map → L2 mechanism → L3 boundaries & trade-offs → L4 raw evidence): treat L0–L4 as on-demand retrieval depth, not five mandatory screens.
- Four task-specific narrative grammars (pick the one matching the job):
  1. Concept / explainer: problem → concrete phenomenon → intuition → mechanism (conserved object, single variable per beat) → formal representation → limits & counter-examples. Ending: viewer can predict or explain a novel case.
  2. Product feature / internal spec: user friction → target outcome → happy path (Action → Reaction → Meaning) → unknown/timeout/error states & boundaries → value, scope & open decisions. Ending: reviewer can verify rules and decide.
  3. System / code change review: change intent → old behavior & exact failure window → minimal diff & new boundary (e.g. transaction or contract) → same-input crash/retry simulation → real test evidence (passed / failed / not_run) & remaining risks. Visuals locate and clarify causality; they never replace reading the diff and source. Ending: reviewer can approve, question, or request changes.
  4. Option comparison / decision: shared goal & evaluation dimensions → identical inputs across options A/B → exact divergence point → honest trade-offs → unresolved uncertainty. Ending: viewer knows why to pick or defer.
- Diagnostic few-shot (information structure + prerequisite bridge + progressive budget, engine-neutral):
  Raw brief: explain state magnitude, a gate on a repeated update, and whether this makes training safe. Viewer can read a signed number line. Observable goal: predict the next value and state how far the evidence reaches.
  - Relation 1 — magnitude of one number (1 hop from zero; recognize): show one illustrative point at -2 on a number line; count two units from zero BEFORE naming it magnitude 2.
  - Relation 2 — fraction of a proposed change (2 hops: separate starting value from proposed delta, then scale the delta; first trace + controlled compare): keep the same scale; show full proposed move (-4 → -6) in silence first, reset to -2 leaving -6 as an outline, then move one quarter (-4 * 1/4 = -1 → -3) in silence BEFORE naming the control a gate.
  - Relation 3 — real-model stability (missing evidence; scope bound) & formula (skippable): label the scalar example on frame one, state explicitly that a smaller scalar step does not prove training stability, and put the equation in an optional autoplay: false branch.
  - Bad cut: open with a full layer tower, a red ceiling, a gate widget, and an equation while saying "the second pass explodes; the gate keeps training safe" — viewers cannot tell what the gauge measures, what the gate multiplies, or where the ceiling came from.
  - Good cut (transfer check: from -2 with the same -4 proposal, take half → lands at -4 with magnitude 4; if a viewer halves -2 instead, repair the bridge before adding visuals):
```ts
import { $, chapter, fork, hold, narrate, patch, work, type JNode } from '@joplo-app/kit';

// The enabled visual plugin builds stage using $.ui flags so nothing future appears on frame 0.
export function makeGateWork(stage: JNode) {
  const move = (value: number) => patch($.ui, { value, magnitude: 'Magnitude ' + Math.abs(value) });
  return work({
    title: 'What does a gate change?',
    summary: 'Scalar teaching model, not a measured neural-network trace.',
    pace: { systemLead: 0 },
    stage,
    state: { ui: {
      value: -2, magnitude: 'Magnitude 2', ruler: false, showMagnitude: false,
      proposed: false, showFullOutline: false, showGate: false, caveat: false,
    } },
    scenarios: {
      anchor: chapter('Measure one number', { expected: 'Magnitude is distance from zero, not sign' })
        .system('Start at -2', narrate('Start with one illustrative number at minus two.')).key('scalar')
        .system('Count from zero', patch($.ui, { ruler: true, showMagnitude: true }),
          narrate('Minus two sits two units from zero. Call that distance its magnitude.')).key('distance'),
      full: chapter('Take the whole proposed move', { expected: 'Starting at -2 and moving -4 lands at -6' })
        .system('Propose -4', patch($.ui, { proposed: true }),
          narrate('Now propose moving four units left. Watch where the full move lands.')).key('propose')
        .system('Move to -6', move(-6), narrate(false), hold(2.2)).key('full-move'),
      gated: chapter('Take one quarter of the move', { expected: 'The gate scales the proposed move, not the old value' })
        .system('Reset to -2', patch($.ui, { value: -2, magnitude: 'Magnitude 2', showFullOutline: true }),
          narrate('Keep the old landing as an outline. From minus two, take one quarter of the same minus four move.')).key('reset')
        .system('Move to -3', move(-3), narrate(false), hold(2.2)).key('quarter-move')
        .system('Name the gate and scope', patch($.ui, { showGate: true, caveat: true }),
          narrate('That fraction of the proposed move is the gate. One scalar step does not prove training stability.'),
          fork('Optional: view equation', 'equation')).key('name-gate')
        .system('Transfer: take half', patch($.ui, { value: -2, magnitude: 'Magnitude 2', showFullOutline: false }),
          narrate('Try half of the same minus four move from minus two. Where does it land, and how far from zero?')).key('transfer-ask')
        .system('Lands at -4', move(-4), narrate(false), hold(4)).key('transfer-answer'),
      equation: chapter('View the equation', { autoplay: false, from: null })
        .system('Substitute the step', narrate('Multiply minus four by one quarter to get minus one, then add it to minus two.'),
          fork('Back to gated chapter', 'gated'), hold(4)).key('formula'),
    },
  });
}
```
- One to three points: what viewers must verify or believe after watching. Break chapters by self-contained comprehension sub-goals rather than forcing one chapter per bullet.
- Scenario list, one line per scenario: Given (who, where, starting state) → When (the user's actions) → Then (the visible result), plus how it opens and how it ends.
- Length: a scenario is usually 5–12 steps, roughly 20–60 s at 1× as an initial pacing guideline (check flags one over 90 s; npx joplo outline prints every estimate, driven by action duration plus the max of dwell and narration). Always yield to actual reading and observation needs rather than forcing uniform step times.
- Minimal Decision Recipe (first reviewable draft in minutes): for a feature decision, start with **1 thin happy path + 1 failure/recovery path** (plus any genuinely open boundary) on the smallest screen that proves the state change; add Option B only when a real trade-off needs comparing, and expand remaining cases after the first board check.
- Visual role mapping & single-beat pilot before scaling chapters: inspect .claude/skills/joplo-plugins/SKILL.md and npx joplo components first, then define one compact visual system (safe area, fixed color-to-meaning map, and CJK/Latin/numeral type roles). Before building all chapters, build and render the single hardest or densest beat with real longest copy, run --audit-layout (zero TEXT_OVERLAP, LINE_CROSSES_TEXT, or TEXT_CLIPPED), and verify optical alignment and negative-space balance before expanding. Align visible content edges rather than wrapper rectangles; place units, conditions, and denominators directly beside values; replace lazy middle-dot term lists ("forecast · data · check") with explicit relationships ("forecast vs observed result"); keep author process notes and boilerplate footnotes off the main stage (in read-only work.context), while ALWAYS keeping decision-critical conditions, units, and denominators visibly attached beside the claim they qualify; and never crop or rescale evidence merely to force equal widths. Prefer a static comparison or trace whenever animation adds no causal clarity; never treat smooth interpolation as proof that discrete events occur continuously; never draw unscaled curves or decorative glow effects to imply performance gains or "model thinking". Ground abstract mechanics on one concrete running specimen, contrast stillness against motion to show reuse, and verify adjacent beats fail a swap test (if swapping visuals across adjacent beats still reads fine, the picture is not carrying the argument).
- Optional comprehension verification: design at least one low-cost observable check across four levels (recognition → explanation → prediction → transfer) or a concrete review task (locating evidence, identifying risks or failure conditions). Checks must remain optional so viewers can complete the mainline without answering questions; mark unverified understanding as unknown, never infer mastery from dwell time or clicks, and never treat a wrong prediction as authorization to alter requirements.
- Unsure how to frame it? Offer two or three one-line framings and let the user pick.
- Candidate minimal plan file (lightweight author artifact, not a compiler schema):
```yaml
narrative:
  version: "0.1"
  task_type: concept_explanation # | product_feature | code_review | option_comparison
  goal: "Observable behavior the viewer can demonstrate afterward"
  audience: { role: "...", assumed_known: [], misconceptions: [] }
  source_refs: []
  claims:
    - { id: C1, kind: source_fact, importance: critical, text: "...", source_refs: [], conditions: [], verification_status: verified }
  concepts:
    - { id: core_concept, requires: [] }
  scenes:
    - id: S1
      goal: "..."
      checkpoint: true
      beats:
        - { id: B1, cognitive_task: compare, claim_ids: [C1], requires: [], introduce: [core_concept], primary_focus: "...", retain_entities: [], state_delta: "...", pacing: { mode: auto_with_hold, density: medium }, evidence_kind: illustrative_model }
  losses:
    - { item: "...", disposition: deferred, reason: "...", impact: "..." }
  validation:
    - { claim_id: C1, method: prediction, prompt: "...", expected: "..." }
```
- Recreating an existing video, GIF or screen recording: read it before planning. Extract frames into contact sheets (for example ffmpeg -i ref.gif -vf "fps=1,tile=3x3" sheet%02d.png, written outside the project) and list its chapters, the states each chapter passes through and every on-screen sentence; those become slices, steps and narration (shared cases only for feature review). Map the reference's own chrome to the player's instead of redrawing it: its chapter label → chapter title (case title in feature review) and the player's step title, its bottom progress → the player's chapter list, its key badge → the host key record after .press(), its spoken captions → narrate()/say(). Ask about anything the reference does not show (chapters cut off, unseen states) instead of inventing it; replace third-party logos with neutral shapes.

## 3. PM lens: from a need to roles, goal, cases, and scenarios
This PM method applies only to works attached to a feature. For a standalone work, plan audience, takeaway and chapters with work()/chapter(); do not invent cases, coverage or rules.
Joplo already has the parts of a user story; fill them in that spirit.
- roles: who it is for, specific ('Workspace admin', 'Invited teammate'), not 'User'. Use role('Name', { desc }) keys when layers or cards belong to a person; plain names are fine otherwise.
- goal (the I want + so that): one sentence, who can do what and why, independent of the solution so options A/B are two answers to it.
  Good: 'Workspace admins invite teammates by email so the team can start working the same day'. Bad: 'Invite button', 'A better invite experience'.
- cases are the acceptance criteria: the title is the Given (the situation), expected is the Then (what the viewer must see), priority is how much it matters.
  Write expected for every high-priority case; it is the line reviewers check the demo against. npx joplo outline lists cases without one.
- rules are the business constraints a Then depends on ('Only admins can invite'); link them to cases and elements, and to steps with uses().
- One scenario = one When and one Then. The steps are the When; the last steps show the Then (a visible state plus done('…')). Several Whens: split the scenario.
- Splitting, in this order: one thin end-to-end happy path (entry → result) first; then one scenario per business-rule variant, data variant, role, and failure.
  Do not split by step (fill in / review / publish): every scenario goes from its entry to a result. More than 5–6 high-priority cases, or two roles with different goals: split the feature.
- Edge cases: walk the eight dimensions (npx joplo skill cases), and ask what if the user does steps out of order, skips an optional step, or comes back later. Each adopted answer is a case with its own expected and a scenario.
- INVEST check per scenario: Independent (its own start state), Valuable (ends on a visible result), Small (fits the length above), Testable (expected says exactly what appears).
- Direction still open? Build only the main scenario of options A and B first; add every case after the user picks.

## 4. Openings, middles, endings
- Opening: the first step or an opening .card('…', { sub }) says who is trying to do what and why, in one sentence. No logo, no 'So you open the app'.
- Middle: each step proves one thing with a visible action and a visible change; the cause must be visible (a click, an incoming message, a time-jump card).
  A screen that changes with no trigger reads as a screensaver. Mock results come from steps: set(), toast(), go().
- Ending: pick one strategy, either stop on the result (done('…') with the result on screen) or a closing .card with points: at most 3–4 short points.
- Transitions: keep something on screen across a change (the same list, the same person); cards only for time jumps, role switches, opening, and ending.
- Where the viewer looks each moment (one focus per step, spotlight, highlight, callout, numbered, hold): npx joplo skill focus; layers and shots: npx joplo skill demo.

## 5. Captions and explain
- One idea per caption, about 24 units (CJK 1, other characters 0.5). Subject + verb, active voice, the visible action first: 'Ana sends the invite', 'The link expires after 7 days'.
- explain (about 48 units) says why it matters or what it means; never repeat the caption.
- System steps are narration of what happened ('The server rejects the address'), not labels ('System event').
- Same name for the same person or thing throughout; button and field names exactly as on screen; no internal ids or API names unless the audience is engineers.
- No filler ('Now let us…', 'a whole new experience'): every sentence does a job. Do not invent numbers or facts; record guesses as ai_assumption rules.
- Cover text: flow('Slice title', { description }) is the cover sentence, 30 units at most (DESCRIPTION_TOO_LONG). The cover falls back to the feature goal.
- Rhythm: every short step waits 3 s, so a run of trivial steps feels like a metronome. Merge trivial steps (type, then click) and give key results an explain.
- Titles, chapters and pacing targets:
  - Internal review work title: 10–18 CJK chars (25–45 Latin chars); put the subject and decision in the first 10–12 CJK chars. External title: 14–22 CJK (35–55 Latin); GitHub README badges truncate at 28 Unicode code points (first 27 + ellipsis), so never open with a series prefix.
  - Linear chapters (2–5 min shows): split into 3–6 chapters of ~25–60 s each (for YouTube chapters keep ≥ 3 chapters and ≥ 10 s each). Name chapters in 4–10 CJK chars (max 14) or 2–5 English words (max 32 chars) with the distinguishing noun first: Action-Outcome ('Retry hits original order') for feature reviews, Question-Hook ('Paid, yet timed out?') for explainers, or Stage-Milestone ('Ledger dedup') for architecture walkthroughs — never generic sets like 'Intro / Principles / Summary'.
  - Step caption vs narration: keep top-left step captions to 4–10 CJK chars (visible state), and spoken narrate() lines to 12–30 CJK chars / 6–18 English words (3–8 s; split above 10 s) explaining *why* without repeating the caption.
  - Six-beat framing grammar (shared across reviews and explainers): Establish wide context → Push in when detail needs magnification → Action → Reaction → Meaning → Silent observation window (reusable helper: const observe = (s = 2.2) => [narrate(false), hold(s)]) → Controlled A/B on identical inputs → Pull back to land the decision or open question.

## 6. Narration: narrate() is a presenter talking, not the caption read aloud
When the board or the published site reads a demo aloud, each step reads, in order of preference: narrate() in the narrator's voice; else say(), the character's own line in that role's voice; else the caption in the narrator's voice (cards read title and sub). Use narrate(false) on a deliberately silent step: it suppresses narration, say(), caption/card fallback and the spoken subtitle; the step title stays visible and voice-paced streams use their normal text speed. narrate('') remains an error, not a silence marker. Without narrate(false), the existing fallback is unchanged. A caption read aloud sounds like a screen reader, so give the steps that will be heard a narrate() line, written the way a person walks a colleague through a feature. It may later be recorded by a real voice, so write how people speak.
- Short first: one sentence, two at most, mostly 3–8 seconds. Cut every word the screen already shows; the viewer is watching.
- Each line does one job: orient (who, where, what we are about to see), point (what to look at now and why it matters), connect (carry the viewer from the last step: 'Now over to Ajie'), or conclude (what this proved).
- Say what the caption cannot: the intent, the reason, the consequence. Never repeat the caption word for word; name an on-screen label only when the viewer must find it.
- Spoken sentences: subject first, active voice, one idea each. Commas and periods are the breaths; no brackets, slashes, arrows, emoji, or markdown.
- Write numbers, money, times, and versions the way they are said in the demo's language ('four hundred sixty' rather than '¥460'; 'version two' rather than 'v2').
- Deliberate observation windows (know when to stop talking): when a step carries a complex visual transition — objects flying into new slots, a multi-hop trace, or coupled quantities shifting — point the viewer's eyes in the preceding beat, then run the visual step with narrate(false) and hold(1.8–3) so spoken words do not compete with visual working memory; resume narration on the next beat to land the takeaway.
- Transitions carry the story: role switches, time jumps, and closing cards need a line that tells the viewer why we moved.
- Plain and concrete, not flowery: no metaphors, slogans, or hype. Vivid means specific: real names, amounts, and times.
- Not every step needs its own line: a trivial step can keep its short caption, and a character's say() can carry a moment ('Count me in!').
- Once a piece will be heard, every step without narrate()/say() reads its caption aloud ('Hover the mic', 'Click Done'), which sounds like a screen reader. Listen for those: merge a hover or setup step into the step that explains it, give a short narrate() to the clicks that stay, or drop steps that only exist to show a tooltip.
- An on-screen headline and narration play together: narrate the point in spoken words (the why, the consequence) rather than reading the headline back, since the subtitle would show the same sentence twice.
- say() is first person, what the character would really say; narration about the characters goes in narrate().
- Who says it: a user action's say() uses the role of the layer it lands on. A system step has no acting person, so it reads in the narrator's voice unless you name the speaker: say('Book it for Friday', { role: 'me' }). Use that for a person talking to the product (voice input, a call, a voice assistant) while the screen reacts in system steps.
- These audio options require matching CLI, Kit and Core versions. An older Kit/Core can ignore unknown narrate/say options and use the normal provider path, so never promise zero provider calls for mixed old packages. Upgrade the toolchain together and run joplo voice --dry-run: supplied lines must show audio: provided and zero estimatedBillableChars before generation. Old strict Cloud readers also need the matching contract upgrade before accepting these new Step fields; build locally until that deployment gate is satisfied.
- Reuse prepared audio with narrate('Presenter words', { audio: asset('./presenter.wav') }) or say('Actor words', { role: 'actor', audio: localResource('voices', 'line', 'existing take') }). The text still drives subtitles and role labels; the selected clip uses the existing narration track and recording/ducking path. Read the resource plugin's skill to prepare its artifact first. A supplied clip never calls a TTS provider and contributes zero generation characters, even if it is missing or invalid; fix the resource diagnostic instead of retrying voice generation. Remote URL strings and file paths are not implicit downloads: use asset() or a localResource() reference. narrate wins over say; narrate(false) suppresses both. With an explicit clip, use one selected narrate/say effect per step; do not concatenate multiple lines around one clip. Audio is literal: translating subtitles does not translate a supplied recording; prepare the matching recording and script for each content language.
- Voice input / dictation: one system step per spoken phrase, say(phrase, { role }) plus stream($.ui.text, fullTextSoFar, { pace: 'voice' }), so the subtitle shows the phrase, the speaker's voice reads it and the transcript grows in step with the voice. Put the presenter's explanation in narrate() on separate steps (pauses, results); one step reads only one line, and narrate() wins over say().
- Open with the person and their goal; close with the one to three points, as speech, not a list read aloud. Write in the demo's language.
Wrong, it reads the interface: .click('share', 'Xiaoyu shares the itinerary', narrate('Click Share to share the itinerary.'))
Right, it says why: .click('share', 'Xiaoyu shares the itinerary', narrate('She sends it as a link, so Ajie needs no app.'))
A character speaking: .click('can_go', 'Ajie replies: I can go', say('Count me in!'))
Check: read every line aloud in order without looking at the screen. It should sound like one person telling one story, briskly.

## 7. Explainers and news-style demos (a topic, not a product)
When the demo explains a topic (an election, a policy, a market move) instead of a product, the rules above still hold: every beat does real cognitive work through visible structure, state, or evidence, never a slide of bullets; static inspection is valid when it beats motion. The full method (package, hook, progressive views, conserved objects, work()/chapter() default continuation, review): the installed explainer plugin skill.
- Arc: a hook naming what happened and who it happened to → the rule in about 30 seconds → the reveal (numbers change on screen) → a twist or context (history, base rates) → why it matters to the viewer → a short closing card. Write one chapter() slice per question under work().scenarios; the published site plays continuing chapters back to back without a countdown, like one video.
- Chapter titles are what viewers read in the sidebar: write a question ('What is on the ballot?'), with expected describing what the viewer can now explain. The UI adds chapter numbers; standalone works need no option or cases.
- Separate distinct analytical perspectives with work().layers and per-chapter layer: instead of bolting unrelated views onto one oversized pan-and-zoom spatial canvas. Reserve a single large spatial canvas for stories where continuous spatial proximity itself carries the meaning (such as zooming into one subsystem inside a larger map and pulling back for context); when discrete layers still need object flights or entrances, wrap each animated layer in its own fixed-frame spatial canvas (drift off) so motion runs natively without losing direct-link framing. Never split a "limits" or "comparison" chapter into a static 3-card text wall — demonstrate limits with a concrete counter-example, isolated unconnected observed points, or a disconnected "unmeasured" probe socket, and lock a shared numeric domain on comparison charts so invariant bars never shrink as another bar grows.
- Self-contained comparison chapters: keep the shared premise (same input, baseline, and what is being compared) visibly anchored at the top, align every compared option on identical dimensions, and never drop an unintroduced axis onto a chart without first showing a concrete option that varies on that axis. Reveal options progressively across steps so deep-linking straight to any step still makes immediate sense without rewatching earlier chapters.
- Graphics that carry the story: pick specialized primitives from your enabled plugins first (check .claude/skills/joplo-plugins/SKILL.md and npx joplo components for topology, sequence, lifecycle, chart, metric, comparison, code/terminal, and spatial camera capabilities); drop down to styled raw elements only for custom kinetic geometry (such as a seat chart filling up or tokens flying) that no enabled plugin covers, plus real licensed photos where evidence matters.
- Facts: keep every number in one data module with its source and as-of time, show a source line on each graphic, separate called or projected results from final ones, and leave out what you cannot verify rather than hedging on screen.
- Collect assets before drawing complex visuals: list the needed interface primitives, fonts, icons and sounds; prefer suitable reusable libraries or licensed assets over hand-built SVG or models. Keep redistributable files in assets/ and record each source URL, author, license and modifications in assets/SOURCES.md; retain license files and show attribution where required. A library license does not automatically establish the license of its bundled fonts, logos or samples. Scope third-party styles and embed required assets for offline playback.
- Photos: use public-domain or properly licensed images, credit them on stage when the license asks, keep a CREDITS file next to them, and strip EXIF / GPS metadata before embedding.
- Follow the audience's conventions and state them in a legend (Chinese stock viewers expect red up, green down).

## Asset-led multimodal stories
- Before TSX, inventory the actual assets: subject, source URL, creator, license, intended crop/tint, and whether the picture is evidence or an illustrative reconstruction. A historic painting of a forest is not a photograph of a specific location. Keep the inventory with the project, and put required attribution on stage.
- Separate a source's narrow claim from a popular retelling and your own interpretation. A wordplay, anecdote or resemblance is not proof of historical causation. If source checking changes the premise, correct narration and interactions together; do not preserve a pleasing but unsupported reveal.
- Choose one persistent visual subject and one question per chapter. Change its material, scale, surroundings and sound at the era boundary; keep reading text still. Write each beat as picture + action + spoken sentence + evidence.
- Start with one real asset and one fully playable chapter. Verify initial framing, a close-up, input, reset and a local build before commissioning a whole batch. Keep a spending ledger separate from estimates, and count the final bytes rather than prompt limits.
- Explicitly distinguish the main sequence from optional branches and return paths. A closing menu may return to earlier chapters without making those chapters optional; verify autoplay order in the published player.

## 8. Before handing over: P0 hard gates, P1 rubric & review checklist
- npx joplo outline: per entry, standalone slices and duration; for features, who it is for, the goal, each case with its expected result and coverage per work, and each scenario's steps, duration, opening and ending.
- npx joplo check: CAPTION_TOO_LONG, EXPLAIN_TOO_LONG, DESCRIPTION_TOO_LONG, CARD_TEXT_TOO_LONG, SCENARIO_TOO_LONG, HAPPY_PATH_ONLY, CASE_NOT_COVERED (names the expected result). Automated checks catch structural, replay, and timing bugs; they never prove factual accuracy or audience understanding.
- P0 release hard gates (all 7 must pass; P1 polish scores never offset a P0 failure):
  1. Zero uncorrected critical factual errors or misleading visuals;
  2. Every critical claim's conditions, risks, and sources are covered or marked explicitly unknown (block release if missing evidence invalidates a key conclusion);
  3. Mainline has no unrecoverable prerequisite gaps (skipping optional branches leaves mainline intact);
  4. Key states and deltas stay observable, paused-readable, and replayable;
  5. Mock, simulated, and illustrative content is visibly and verbally distinct from observed real execution;
  6. Spoken narration, on-stage labels, and visual changes stay consistent in timing and meaning;
  7. Existing playback, exploration, feedback, and export behavior remain intact.
- P1 review rubric (score each 0 = missing/wrong, 1 = partial, 2 = met, citing concrete scene/beat evidence): narrative goal clarity, single-focus discipline, cognitive pacing, object permanence across scenes, visual-text contiguity, muted/color-blind accessibility, simplification source-back links, and verification usefulness.
- Human review checklist:
  - Can I state what this piece wants me to understand and why it matters?
  - Can I spot the current focus, state delta, and link to the previous scene?
  - Can I skip optional branches, pause on results, and trace back to primary evidence?
  - Can I tell verified facts, assumptions, simulations, and unknowns apart?
  - Can I explain the mechanism, predict a new case, or complete the real review task?
  - Did I waste time on pointless UI choreography, animation waits, or hunting for references?
- Read only the captions from start to end: do they tell the story? Then look only at key frames (npx joplo render --step-id …): does the screen show it without captions?
- If the key frames look like slide thumbnails (mostly cards, bullet points, or a screen that never changes), rebuild those steps as actions and visible changes (section 1).
- Tell the user which cases have no expected result yet, which options do not cover a high-priority case, and which claims or tests remain unverified or not_run.

Related topics: authoring, cases, demo, focus
<!-- joplo-skill 0.11.0 sha256:214cb990cdc80dddcb6f173e18ddad584c3414c7770a27b507575faf91f38f98 -->
