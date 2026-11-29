---
name: explainer-director
description: >-
  Plan, script, and direct science, engineering, paper-breakdown, architecture,
  or history explainers in Joplo so viewers build a lasting mental model rather
  than receiving a dump of terms or paper sections (科普视频导演、技术原理解析、论文拆解叙事、知识可视化脚本).
  Use when turning a technical mechanism, research paper, system principle, or
  domain topic into a playable Joplo explainer work.
---

# Explainer Director (Mental-Model & Cognitive Narrative Design)

Turn dense technical material, research papers, or real-world black boxes into a **guided mental-model construction** in Joplo. A good explainer never dumps facts or mirrors an academic paper's table of contents (`Intro → Method → Results → Conclusion`); it makes the viewer **feel the need for a concept first**, then watch that concept emerge and resolve the tension on stage.

Always pair this skill with `visual-explanation` to translate beats into spatial-kinetic stage mechanics, and read `npx joplo skill authoring` + `npx joplo skill content` (and `diagram` / `alda` / `av` if enabled) for Joplo's `work() + chapter()` contracts.

## 1. Compile Prerequisites & Progressive Beats Before TSX

Treat `npx joplo skill story` as the canonical source for the Claim Ledger, Information Loss Ledger, Delete-Premise Test, and P0/P1 gates. Before writing TSX, produce a compact author plan (`narrative-plan.yaml` or `BEAT_SHEET.md` — never force viewers to read planning tables or fill questionnaires):

1. **Medium Intake & Epistemic Grounding**: Confirm dynamic/interactive presentation beats text or a static graphic. Record critical claims (`source_fact` / `observed_execution` / `inference` / `proposal` / `illustrative_model` / `unknown`), conditions, and deferred losses; never treat model confidence or an illustrative teaching model as empirical proof.
2. **Audience, Observable Goal & Prerequisite Bridge Rule**: Define `assumed_known`, misconceptions, and an observable behavior goal (`能从起点与建议改变量算出新落点并指出未测边界`, never vague `了解 X`). Apply the **Prerequisite Distance Policy** from `npx joplo skill story`:
   - `Known` → use directly, skip re-teaching (avoid expertise reversal);
   - `1 hop away` → demonstrate the concrete operation in plain words first, then attach the formal term directly to that object;
   - `≥ 2 hops or unknown` → if load-bearing under the Delete-Premise Test, insert a short **zero-click inline operational bridge** right on the mainline stage (never offload a required term onto a `?` tooltip pill or popup detour; or narrow the claim); if optional precision/formula, move to `autoplay: false` or read-only `work.context` sources/evidence so skipping it leaves every mainline judgment intact.
   - **Cache Consistency**: when refining an earlier simplified model, explicitly state what still holds and where the simplification breaks down.
3. **First-Frame Cut & Progressive Beat Plan** (see worked example in [gate-progressive-fewshot.md](../visual-explanation/references/gate-progressive-fewshot.md)): Decide explicitly **what MUST NOT appear yet on Frame 0** (`1–3` meaningful chunks max on opening). Pick the narrative spine:
   - **Mechanism (机制拆解)**: `熟悉现象 → 朴素代价/矛盾 → 核心结构 → 单步运转 → 规模化权衡`
   - **Discovery (探索破误)**: `直觉问题 → 常见错误猜测 → 实验/反例推翻 → 真实因果`
   - **Evolution (演进推演)**: `初代方案 → 撞上瓶颈 → 关键突破 → 引发的新问题 → 当前形态`
4. **Visual System Spec, Single-Beat Pilot & Perspective Topology (`visual-explanation`)**: Follow [typography-and-layout-craft.md](../visual-explanation/references/typography-and-layout-craft.md) to pin one compact visual system (safe areas, fixed semantic colors, CJK/Latin/numeral type roles) and render + `--audit-layout` the **single hardest beat** with real longest copy before building all chapters. Split genuinely distinct coordinate systems into clean Joplo `layers` + per-chapter `layer:` — wrapping each animated layer in `<Canvas w={1280} h={800} drift={false}>` so `motion`/`enter` actually execute — and reserve one large pan-and-zoom `<Canvas>` only when spatial proximity / overview-vs-detail zoom is itself part of the mental model. **Never turn a Limits or Comparison chapter into 3-column Bento text cards + `<Alert>` footnote wall** (run the Swap-Order Litmus Test: show limits via concrete counter-examples, isolated unconnected points, or a disconnected "unmeasured" probe socket). Keep process/defensive copy off stage in `work.context`, avoid lazy middle-dot term lists, and anchor on one concrete running specimen.
5. **Joplo `work() + chapter()` Build & Verify**: Compile (`check` 0 errors), run `--audit-layout` (`0` `TEXT_OVERLAP`, `0` `LINE_CROSSES_TEXT`, `0` `TEXT_CLIPPED`), inspect `--sheet` muted frames at full size, review `--film --chain` (keep intentional static holds still instead of adding cosmetic drift), and smoke-test in the real browser.

## 2. Core Scripting Principles for `narrate()`

1. **Open on a concrete puzzle or familiar friction**, never `"今天我们来介绍 X"` or a textbook definition.
2. **Create demand before naming jargon**: show the concrete operation in plain words first (`"离零两格"` → `"只收下四分之一"`), then attach the technical term (`数值幅度` / `Gate`) directly to the settled result.
3. **Active voice, causal connectors**: link beats with **`因为 / 但是 / 所以`** rather than flat `"然后……接着……"`.
4. **Point interpretation, do not screen-read**: never narrate `"画面左边出现蓝色方块"`; direct eyes to what changed and why.
5. **Fence every simplification explicitly**: compute illustrative numbers from one transparent formula, label `教学示意` on first use, and never convert a scalar illustration into a real-model stability or performance guarantee.
6. **Close the opening loop honestly**: land on a transferable check or crisp scope summary (no `"感谢观看"` and no forced pullback to a giant map if the piece uses multi-perspective layers).

## 3. Pacing & Comprehension Verification

- **Match dwell to reading and observation, not fixed seconds**: slow down on first-time or counter-intuitive transitions (point beat → silent `narrate(false)` + `hold(2.2)` observation beat → settle & name), compress repeated cycles only after the exact relation is already established in script, and hold static comparisons (`hold(4)` starting point) long enough to scan without adding fake motion.
- **Quality gate**: pass all 7 P0 Hard Gates and score the P1 0/1/2 Rubric in `npx joplo skill story` (see domain supplement in [beat-sheet-and-eval.md](references/beat-sheet-and-eval.md)), plus attach at least one optional verification prompt (`recognition / explanation / prediction / transfer`) that never blocks mainline playback.
