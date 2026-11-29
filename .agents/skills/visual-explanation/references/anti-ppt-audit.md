# Anti-PPT & Visual Comprehension Audit

Run this checklist before declaring any Joplo explainer or complex demo complete. Any failed item requires structural revision, not copy polishing.

## 1. Hard Structural Rejections (Anti-PPT & Anti-Dashboard Gate)

- [ ] **No optical collisions or lines crossing glyphs (with verified coverage)**: Did `--audit-layout` report `0` `TEXT_OVERLAP`, `0` `LINE_CROSSES_TEXT`, and `0` `TEXT_CLIPPED` with **`truncated: false`** and reviewed `unknowns` on dense beats (plus transition/safe-area checks where relevant)? Never allow axis hairlines or connectors to cut through text without an opaque backing plate painted above the line, and never fix a failed alignment check by raising tolerance.
- [ ] **Optical alignment, units/conditions glued, no middle-dot soup**: Are titles optically aligned to visible figure edges (not container boxes), units/denominators/decision-critical conditions placed directly beside numbers (and never drawn as arbitrary unscaled bars for qualitative claims!), and lazy middle-dot term strings (`模型 · 数据 · 验证`) replaced with natural explicit relationships?
- [ ] **Single-beat pilot passed before scaling**: Was the densest/hardest beat rendered and inspected at realistic player scale (critical labels ≥ 14 design px) with real longest copy before expanding the remaining chapters?
- [ ] **Non-generic visual test (refined swap test)**: On mechanism/limits screens, if you swap 3 static text panels or swap adjacent beats' visuals without breaking the explanation, the visuals are generic decoration — redesign them. (On controlled side-by-side comparisons, verify instead that a shared visible axis/baseline lets a viewer read the exact delta immediately.)
- [ ] **Interactive pause-state parity**: When paused, click EVERY interactive button/control on stage — verify that active highlight/selection indicator, chart bars/dots, numeric readouts, and captions/notes stay 100% consistent with zero contradictory stale states!
- [ ] **No SaaS dashboard soup or slide headers**: Did you wrap geometric concepts or limits inside bordered Bento cards with `PERSPECTIVE N` headers, pill badges, and bottom `<Alert>` walls? Strip the outer boxes — let layer stacks, return arcs, token rows, counter-example operators, and proportional bars float directly on clean negative space (`≥ 65%` background void per close-up shot).
- [ ] **No single-step narration lectures**: Does any chapter or layer hold one static screen for `≥ 4.5s` while narrating 3 separate ideas (even with `done()`, caught by `NARRATION_STATIC_BEAT`)? Break it into observable visual beats where each claim physically happens on stage.
- [ ] **No `?` tooltip crutches for load-bearing jargon**: Does understanding the mainline require clicking a `?` pill, opening a popup, or detouring to a glossary branch? Unfold every load-bearing concept inline on stage with zero extra clicks (plain concrete operation first, term attached after it settles).
- [ ] **No dead `motion` / `enter` props outside `<Canvas>`**: If a stage or layer uses `motion`, `enter`, `exit`, or `enterStagger`, is `@joplo-app/plugin-content` enabled and is every animated element inside a `<Canvas>` or `<ItemTrack>` (zero `MOTION_WITHOUT_SURFACE` warnings)?
- [ ] **No shrinking invariant bars**: When a `<BarChart>` compares an invariant quantity (`1×` weights) against a changing quantity (`r = 1 → 2 → 3`) across steps or buttons, does it pass an explicit fixed `domain={[0, max]}` so the invariant bar stays pixel-identical in width instead of shrinking?
- [ ] **No fake CSS pulse or cosmetic drift to dodge `STILL`**: Never add decorative pulsing bars or subtle `camera()` drift (`CAMERA_DRIFT_ONLY`) just to silence `STILL` checks — either change meaningful state or keep a calm reading/observation frame with `<Canvas drift={false}>`.
- [ ] **No neighbor bleed in close-ups**: In `--sheet`, does a close-up shot accidentally clip half of an adjacent panel at the frame edge? Increase inter-zone spacing (`≥ 360` design px) or tighten `camera()` targets.
- [ ] **No card-swap chapters**: Do 3+ consecutive steps merely hide one text box and show another? If yes, merge into one persistent geometry where objects move, loop, accumulate, or transform in place.
- [ ] **No stage-subtitle echo**: Does any on-stage banner repeat the step's `narrate()` or caption sentence? Strip sentences off the stage; keep only object values, short labels (`≤ 16` CJK chars), and pinned question/answer tags.
- [ ] **No unmotivated first-frame dump**: Does step 0 display more than 2–3 visual groups before the viewer knows what problem is being solved? Hide downstream machinery (`when={...}` or `opacity`) until its beat arrives.
- [ ] **No orphan disappearance**: When an input transforms into an internal representation or cached state, does it fly/morph via a shared `motion` key rather than vanishing while an unrelated box appears elsewhere?
- [ ] **No unlabelled illustrative numbers or fake execution**: Are schematic numbers, fictional specs, and simulated traces clearly marked `示意` / `模拟` / `illustrative` on screen, and visibly separated from observed real execution or verified test results? Never connect two isolated observed data points into a fake trend line.
- [ ] **No color-only semantics or unscaled curves**: Can a viewer still read every critical state when paused, muted, or viewed without color? Do all quantitative charts carry explicit units and scales (no decorative "thinking glow" or unscaled trend lines)?
- [ ] **No hidden critical limits**: Are key caveats, failure windows, and scope conditions visible in the mainline rather than hidden behind optional tooltips or withheld until a dramatic ending?

## 2. Pacing & Observation Gate

- [ ] **Deliberate silence present**: Does at least the key mechanism or state-transition beat use `narrate(false)` + `hold(...)` (after a pointing cue) so the viewer can watch the motion without competing speech?
- [ ] **Asymmetric dwell**: Do novel mechanisms and trade-off payoffs get noticeably more time (`hold(4–6)` or multi-beat breakdown) than routine setup or repeated iterations?
- [ ] **Pause-and-explore affordance**: Where natural, can a curious viewer pause playback and click/toggle a control (`onClick` or `work.free`) to test a parameter (such as context length, temperature, or failure branch) on the exact same visual model?

## 3. Mechanical & Browser Evidence Gate

- [ ] `npx joplo check` reports `0` errors.
- [ ] `npx joplo render --scenario-id <slice> --sheet` inspected visually for every slice: zero clipped edges, zero overlapping labels, readable text at actual camera zoom, and clean separation from top-left step badge and bottom subtitle bar.
- [ ] `npx joplo render <dir> --scenario-id <first> --film --chain` inspected: zero unintended red `CUT` markers and zero unintended grey `STILL` spans (`≥ 3.0s` dead air while narration talks with no visual change; deliberate calm reading/comparison holds are allowed when the viewer is scanning settled evidence).
- [ ] Real browser 30-second smoke test: page opens cleanly, playback advances across chapters, pause exploration responds, zero console/page errors.
