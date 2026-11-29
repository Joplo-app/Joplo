---
name: visual-explanation
description: >-
  Translate complex abstract information — algorithms, system architectures,
  protocols, multi-rule workflows, or quantitative trade-offs — into clear
  spatial-kinetic visual explanations in Joplo without degenerating into
  animated slide decks or Bento text cards (复杂信息可视动化、视觉解释、原理动化、反PPT图解).
  Use alongside product-demo-director or explainer-director before writing TSX
  stage/layer view code whenever a beat explains how a mechanism works, how
  state or data transforms, or why a trade-off holds.
---

# Visual Explanation (Kinetic Information Design)

Turn abstract claims, formulas, rules, and system mechanics into **spatial structure + continuous object evolution** so a viewer understands causality by watching the stage, even with subtitles muted.

This skill sits between narrative planning (`product-demo-director` or `explainer-director`) and Joplo TSX authoring (`joplo` + enabled plugin skills). Do not write `<Canvas>`, architecture board (`<ArchNode>`/`<FlowEdge>`), `<Diagram>`, `<Sequence>`, or `<StateMachine>` TSX for a complex piece until every beat has a concrete spatial-kinetic mapping under the five invariants below.

## 1. Compile Information Structure & Budget Before Choosing Visuals

The #1 failure mode of code-generated explainers and reviews is **Frame-0 overload** — dumping every node, badge, alert, comparison table, and future mechanism onto screen at once, then trying to rescue attention with dimming or `spotlight`.

Before writing TSX, run three deterministic layout decisions (canonical reference & runnable TSX few-shot: [gate-progressive-fewshot.md](references/gate-progressive-fewshot.md)):

1. **Information structure → `layers` vs `<Canvas>` vs progressive reveal**:
   - **Task or coordinate shift** (e.g., single-loop mechanism → side-by-side track comparison → interactive scaling lab, or code diff → failure trace): split into native Joplo `layers: { ... }` + per-chapter `layer:`. Give each layer a self-contained opening premise so direct links work without replaying earlier chapters.
   - **Never turn a "Limits / Boundaries / Summary" chapter into a 3-column Bento card wall or single-step static lecture** (`PERSPECTIVE N` slide headers + bordered text boxes + bottom `<Alert>` wall). Run the **Swap-Order Litmus Test**: if swapping the order of 3 panels leaves the argument intact, it is a PPT slide, not a mechanism. Demonstrate limits visually: show non-monotonicity with a concrete counter-example operator (e.g., a 2D rotation overshooting its target) + unconnected isolated observed points; show unmeasured latency/memory with a physically disconnected probe socket (`✕ 未采集硬件实测`) beside the structural rails; show opaque internal state with numeric needles vs a separate readout head.
   - **Motion surface contract**: `motion`, `enter`, `exit`, `enterStagger`, and `exitStagger` execute **only** inside `<Canvas>` or `<ItemTrack>` with `@joplo-app/plugin-content` enabled (otherwise `MOTION_WITHOUT_SURFACE` warns and motion silently fails). When using discrete `layers`, wrap each animated layer in `<Canvas w={1280} h={800} drift={false}>` so FLIP flights still run cleanly without needing one giant panning world.
   - **Zero-click inline bridges (NO `?` tooltip crutches)**: never offload a load-bearing term (like "数值幅度" or "Gate") onto a `?` pill, concept popover, or branch detour. Unfold the minimal concrete operation inline beside the mechanism (e.g. a signed `-2 → -6 → -3` number line beside the return arc) before attaching the term.
   - **Shared-coordinate causality or feedback loop**: stay on one layer and reveal edges/nodes with `when` only as causality reaches them. Use a single pan-and-zoom `<Canvas>` **only** when continuous spatial proximity itself carries evidence (e.g. zooming inside a larger map and pulling back for context).
   - **Traceable proof & metadata** (source citations, test names, raw matrices): keep a concise reliability cue beside the claim (`教学示意 · 并发未测`) and offload full details to the quiet bottom-dock `work.context` (`sources` + `evidence`) instead of repeating badge rows and `<Alert>` boxes on every frame.
   - **Atomic joint facts** (e.g. two writes in one DB transaction): show inside one atomic boundary rather than splitting into two beats that teach a false intermediate failure window.
2. **Per-beat visible budget (plan what MUST NOT be visible yet on Frame 0)**:
   - Count **every independently readable chunk on screen** (nodes, badges, alerts, extra columns, future boundaries, tables — dimming or wrapping clutter inside a container does NOT make it free).
   - Start Frame 0 with only the minimal anchor (`1–3` meaningful chunks): e.g. `recognize / repeat` = 1 focus + ≤1 familiar anchor; `first trace / counter-intuitive delta` = 1 active change + ≤2 static anchors; `controlled compare` = 1 shared axis + 2–3 aligned options on identical input/scale.
   - Strip decorative outer dashboard chrome and badge soup; pick the visual form matched to the reading task (pure geometry for abstract math/ML, authentic UI screens for product behavior, real code editor + tight trace for code reviews — never force one dark-void aesthetic onto every domain):
3. **Self-contained comparison views**: whenever a chapter compares options across multiple dimensions, pin the shared input/baseline premise visibly at the top, give **every** compared axis a concrete option on stage (never drop an unintroduced third axis like "output tokens" into a 2-option chart without placing an explicit multi-token baseline beside it), and reveal options progressively across steps so jumping directly to any step remains immediately understandable.

| Underlying relationship | Pure geometric form in Joplo | Anti-pattern to reject |
|---|---|---|
| **Network depth, queues, or pipelines** ("how a pass traverses stages or loops") | Stack of thin bars/slots + a single glowing specimen pill (`motion="probe"`) physically traveling through them and looping along an SVG arc | Four bordered dashboard cards saying "Input / Compute / Output" |
| **Per-item compute budget or attention weight** ("easy vs hard tokens, resource allocation") | The actual words/items in a clean row with `1` vs `4` glowing dots (`•`) or proportional ticks directly underneath each item | Formulas or text badges (`"O(N) adaptive compute"`) |
| **Domain boundaries & service calls** ("what talks to what") | **Default**: intentional manual architecture board (`<BoardZone>`/`<ClusterBox>`/`<ArchNode>`/`<Database>`/`<QueuePipe>` + `<FlowEdge>` + `pulse()` / `setStatus()` + authentic `<TechIcon>`s); opt-in auto-layout `<Diagram>` + `trace()` only for dense 15+ node graphs | Bullet list of architecture layers |
| **Time-ordered request/reply** ("in what exact order hops occur") | `<Sequence>` with actors as columns and numbered messages traced row by row | Static prose paragraph describing step 1, step 2, step 3 |
| **Entity lifecycle & guard conditions** | `<StateMachine>` bound to state + transition highlights | Status badge table with text descriptions |
| **Trade-offs & scaling laws** ("weights stay flat while depth grows", "space vs time") | `@joplo-app/plugin-viz` `<BarChart orientation="horizontal" domain={[0, max]}>` with explicit fixed `domain` + `locked: true` so invariant bars stay pixel-identical in width across state switches, or `<ScatterPlot pareto="top-left" />` with automatic Pareto frontier polyline and optimal quadrant tint | A two-column "Pros / Cons" card, hand-rolled `<div>` bars, or auto-scaled charts where a `1×` invariant bar visually shrinks (`100% → 50% → 33%`) as another bar grows |
| **Epistemic limits & missing measurements** ("more steps ≠ always better", "hardware latency unmeasured") | Concrete 2D counter-example geometry (`motion` overshooting target) + isolated unconnected observed points + physically disconnected dashed probe socket (`✕ 未采集实测`) beside structural rails | 3-column bordered Bento "Limits" cards + `PERSPECTIVE` header + bottom `<Alert>` footnote box |
| **Before / after quantitative impact** ("CPU −70%, Memory −80%") | `@joplo-app/plugin-viz` `<DeltaBar>` (`variant="ghost"` default curtain-uncover retract with dashed baseline footprint, or `variant="paired"`) + silent observation beat | Abusing `<RatioBar>` (`100% / 100% · 节省 0% / 100%`) or FLIP-squashing text inside a shrinking div |
| **Part-to-whole breakdown, trends, timelines & attribution** | `@joplo-app/plugin-viz`: `<RatioBar>` (true part-to-whole only), `<LineChart>` + `revealTo()`, `<TimeLanes>` + `setCursor()` (narrow-bar external label auto-handled), `<Heatmap>` + `focusDatum('row:...')`, `<Sankey>` (cubic-Bezier ribbons), `<Waterfall>`, `<Radar>` (polygonal web) | Static prose bullets, hand-coded CSS bars, or unscaled horizontal boxes masquerading as flows |

- **Prevent `<FlowEdge>` paperclip detours in tight horizontal rows**: when adjacent nodes sit in a tight horizontal gap (`< 64px`) or carry wide `pulse()` labels, never force `fromSide="right" toSide="left"` with orthogonal routing — the router has to loop up and back around the clearance box. Switch the exit/entry ports to `fromSide="top" toSide="top"` with `route="curve"` and staggered `fromOffset`/`toOffset` (`-30%` / `0%` / `+30%`) so top arches stay crossing-free, and use `route="straight"` for short diagonal hops exiting a `<ClusterBox>` into a neighboring node.

Details and concrete layout recipes: [topology-and-motion.md](references/topology-and-motion.md).

## 2. Anchor on One Concrete Running Instance & Preserve Object Permanence

Abstract nouns (`data`, `context`, `payload`, `items`) force the viewer to simulate the example in working memory.

- **Pick one concrete specimen for the whole piece**: a real 4–6 token sentence, one `¥460` order, one `delete_files` tool call, or one failing request ID. Keep that exact specimen from hook to payoff.
- **Conserve object identity (`motion` key)**: when a sentence splits into tokens, when keys/values extract into a cache slot, or when seats shift between parties, reuse the **same `motion` key** across `when`-switched arrangements so Joplo flies the physical object from its origin to its destination. If the viewer cannot trace where an object came from, causal continuity is broken.

## 3. Scaffold Progressively to Cap Working Memory (Mayer Principles)

Never open a complex scene with every container, node, arrow, and metric already visible.

- **Pre-training before interaction**: introduce the minimal parts first (for example, input rail + model box), run one clean cycle, and only reveal the new structure (for example, the cache rack or billing queue) at the exact beat that motivates it.
- **Single-variable mutation per beat**: change one causal thing per step. If both the input changes and the rule changes in the same frame, split them into two beats.
- **Direct spatial labels by default**: place short labels directly beside the object they name; use a compact legend only when a dense quantitative chart genuinely requires one, keeping values proximate.
- **Complementary channels without breaking muted viewing**: spoken narration supplies causal connectors (`因为 / 但是 / 所以`), pointing cues, and scope; the stage retains essential definitions, units, states, and key limits so muted or CC-off viewing never loses required premises. Never copy full spoken paragraphs onto the stage, and never strip necessary terms/units in the name of "anti-redundancy".

## 4. Encode Meaning in Both Motion and Stillness (Static First When Better)

Follow strict visual restraint: every movement consumes the viewer's entire attention budget, so zero decorative bounce, spinning icons, vague "thinking glow" effects, or gratuitous transitions.

- **Static comparison beats motion when inspection matters**: if a static side-by-side comparison, state table, or execution trace lets viewers compare values or audit constraints faster than an animation, use the static view. Never force 3D or continuous animation for spectacle.
- **Discrete vs continuous honesty**: smooth animation interpolation is a visual bridge, not proof that discrete events happen continuously. Always pair quantitative plots with explicit units and scales — never draw unscaled curves to imply performance gains.
- **Color is never the only semantic channel**: pair color accents with persistent status labels, icons, or structural badges so paused, muted, and color-blind viewing remain unmistakable.
- **Mock vs real visual separation**: mark illustrative teaching models, fictional specs, and simulated traces clearly on stage; never style mock/illustrative visuals to look like verified production telemetry or passing integration test runs.
- **Displacement (`motion` flight)** = transfer of ownership, routing, or storage write.
- **Proportional growth (`grow` / `growUp` / width / count)** = change in magnitude, cost, probability, or pressure, always anchored at zero or a shared baseline.
- **Accent color & pulse** = the single active causal locus of the current beat (keep one primary accent meaning across chapters).
- **Deliberate stillness** = invariance, reuse, locking, or immutability. Contrast what **stays completely still** (cached K/V blocks, locked ledger rows, frozen upstream state) against the **one small piece that moves** (the single newly computed token). Stillness next to motion explains "reuse" faster than any paragraph.

## 5. Choreograph Deliberate Silence Windows ("When to Stop Talking")

Continuous narration during complex visual transitions overloads phonological and visual working memory simultaneously.

Insert an **observation window** whenever a beat contains multi-element FLIP flights, multi-hop `pulse()` or `trace()` flows, a state reversal, or a counter-intuitive proportional shift:
1. **Lead-in beat (orient & point)**: use a short spoken cue telling the viewer *where* to look and *what* to watch for (for example, `"注意看右侧显存槽：旧词元的 K 和 V 会发生什么。"`).
2. **Silent observation beat (`narrate(false)` + `hold(1.8–3.0)`)**: trigger the visual transformation with **no spoken audio**, letting the viewer's eyes follow the flight, lock-in, and meter shift uninterrupted. Keep a concise step title (`≤ 16` CJK chars) for orientation.
3. **Payoff beat (conclude)**: once the visual settles, resume narration to name the takeaway or introduce the next tension (`"旧的纹丝不动，只有新词元算了一次——这就是复用。但代价在下面……"`).

Pace asymmetry: **slow-motion** the first cycle of a new mechanism (`3–4` distinct beats); **fast-forward** repeated cycles once the mental model is formed (`1` compressed beat advancing multiple items with `enterStagger`).

## 6. Falsifiable Verification Gate Before Hand-Off

Run the full audit in [anti-ppt-audit.md](references/anti-ppt-audit.md) before delivering any visual piece:

1. **Muted-Frames Test (`--sheet`)**: render every slice with `npx joplo render --scenario-id <id> --sheet --out <tmp>/sheet.png` and inspect the PNG. Covering captions and narration, a reader must still see *what object changed, where it moved, and how quantities shifted*. Three consecutive frames that only swap text blocks fail the gate — rebuild them as spatial objects.
2. **Blind-Audio Test**: read `narrate()` lines in sequence without pictures. Reject any line that sounds like UI screen-reading (`"左边出现蓝框"`) or flat `"然后……然后……"` chaining.
3. **Film Continuity & Layout Audit**: run `npx joplo render <dir> --scenario-id <first> --film --chain --out <tmp>/film.png` (fix unintended red `CUT`; for long grey `STILL` ≥ 3.0 s during narration, add progressive stage content rather than cosmetic camera drift/nudges, while keeping deliberate reading and observation holds still) and verify zero overlapping labels, clipped containers, or host-chrome collisions (`<Canvas safe={[...]}>`).
4. **Zero-Tolerance Optical Layout Audit (`--audit-layout`)**: follow [typography-and-layout-craft.md](references/typography-and-layout-craft.md) — run a **Single-Beat Pilot** on the densest beat with real longest copy BEFORE scaling chapters, run `npx joplo render <dir> --scenario-id <id> --step-id <id#k> --out <tmp>/pilot.png --audit-layout`, and fix every `TEXT_OVERLAP`, `LINE_CROSSES_TEXT`, and `TEXT_CLIPPED` defect in source (never raise tolerances or ignore collisions). Also verify natural relationship wording (no lazy middle-dot term lists like `模型 · 数据 · 验证`), units/conditions glued beside values, and balanced negative space.
5. **30-Second Live Smoke Check**: open the real board/built page in a browser, play through the observation windows and interactive pause states, and confirm zero white screens or console errors.
