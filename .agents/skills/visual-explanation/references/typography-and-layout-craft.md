# Typography, Optical Alignment & Single-Beat Pilot Craft

> Distilled from high-craft visual layout systems (including `ref-to-pptx` optical rules) and adapted natively for Joplo's dynamic, code-native stage. Apply this guide alongside `SKILL.md` before building multi-chapter explainers or product/review shows.

## 1. Lock One Compact Visual System Before Writing All Chapters

Never improvise font sizes, accent colors, or safe margins chapter by chapter. Before authoring TSX, pin five concrete decisions in `shared/tokens.ts` (or `shared/data.ts`):

1. **Canvas & safe bands**: logical view (`1280×800` default for discrete per-layer `<Canvas drift={false}>`, or larger world with explicit `<Canvas safe={[top, right, bottom, left]}>`). Keep top-left step title (`y < 88`) and bottom subtitle band (`y > 700`) clear of primary diagrams and labels.
2. **Semantic color map (fixed across the whole work)**: assign at most 1 primary active accent + 1–2 structural tones (e.g. invariant/locked = emerald, active computation/delta = coral/orange, input/reference = sky, unmeasured/caution = amber, error/overshoot = danger). Color never shifts meaning between chapters and is never the sole channel.
3. **Role-based type scale (separate CJK / Latin / numerals)**:
   - Main headline (`26–32px`, tight line-height `1.2–1.3`, crisp visual anchor);
   - Mechanism & object label (`16–20px`, bold, attached directly to the object);
   - Numeric reading & unit (`tabular-nums`, unit/denominator glued right beside the value — never force eyes to hunt another column for `%`, `×`, or `ms`);
   - Quiet source/scope caption (`13–15px`, muted ink, readable at weakest contrast point).
4. **Evidence protection**: never crop, distort, or rescale real benchmark/paper charts merely to make two panels equal size; keep original units, axes, and conditions intact.
5. **Process copy off stage, decision-critical conditions ON stage**: keep bibliography lists, author checklists, and meta-process notes in `work.context` (quiet bottom-dock Evidence drawer), while ALWAYS keeping decision-critical conditions, dataset scopes, units, and denominators visibly attached right beside the claim or chart they qualify.

## 2. Single-Beat Pilot First (Never Build 5 Chapters Blind)

Before expanding a multi-chapter show, execute a **1-beat visual pilot**:

1. Pick the **single hardest or densest beat** (longest real Chinese/English labels, tightest axis/connector geometry, or richest side-by-side comparison).
2. Build ONLY that layer/beat first using real longest copy (never short placeholders!), along with its immediately preceding step if motion/transition matters.
3. Render that exact step with `--audit-layout` (declaring `--audit-safe-area` when subtitles/top badges matter):
   ```sh
   npx joplo render <dir> --scenario-id <id> --step-id <id#k> --out .tmp/pilot.png --audit-layout
   ```
4. Inspect **both** the `.layout.json` (`TEXT_OVERLAP = 0`, `LINE_CROSSES_TEXT = 0`, `TEXT_CLIPPED = 0`, AND **`truncated: false`**, verifying `coverage` counts and reviewing `unknowns`!) **and** the full-resolution PNG at normal player scale (check that smallest critical labels remain ≥ 14 design px so they stay legible when scaled to a ~960px player width!).
5. Repair any optical tension, wrap break, or negative-space imbalance in the shared visual tokens first; only once the pilot feels effortless and calm, expand the remaining chapters.

## 3. Optical Alignment, Hairline Discipline & Negative-Space Weight

- **Align visible ink and geometry centers, not wrapper boxes**: a diagram title aligns to the visible left edge of the main figure (accounting for axis padding), not to an invisible container edge. Centered module headings stay centered over their visual group.
- **Zero lines crossing glyphs (`LINE_CROSSES_TEXT`)**: stop tick hairlines and anchor rules strictly before label typography, or break the line behind the label using a real opaque backing plate (`background` alpha ≥ 0.9). Never let an axis rule or dashed connector slice through digits or CJK characters.
- **Zero text collisions (`TEXT_OVERLAP`)**: never place floating annotations via magic `marginTop` offsets from dynamic positions; anchor axis labels cleanly to the axis edge and keep callouts outside tick bands.
- **Test whether the quiet side feels weightless**: for sparse or asymmetric compositions, mentally hide decorative accents/glows and inspect the major mass + negative space silhouette. Calm negative space should frame the trajectory or contrast rather than feeling accidental or lopsided.
- **Natural relationship language (ban lazy middle-dot soup)**: avoid defaulting to strings of nouns glued with middle dots (`模型 · 数据 · 验证`, `权重 · 循环 · 边界`). State the concrete relationship directly (`权重不变，循环加倍`, `模型预测与实测结果`).

## 4. Task-Indexed Dynamic Visual Archetypes (Adapted from `R01–R10 / G01–G15`)

Pick the spatial skeleton by **what cognitive task the viewer is performing on this beat**, and pass its built-in verification test on the rendered frame:

| Viewer Task | Dynamic Joplo Visual Skeleton | Verification Test on Rendered Frame |
|---|---|---|
| **Compare same-condition results (`R05`)** | Parallel tracks or fixed-`domain` horizontal `<BarChart>` sharing one visible baseline, order, and scale (`domain={[0, max]}`). | Scan horizontally at one condition: can you read both values and spot the exact delta without rescaling in your head? |
| **Explain failure, mechanism, or before/after delta (`R03`)** | Single concrete specimen (`motion="probe"`) traveling through the exact causal path; keep unchanged objects completely still while only the delta moves. | Mute subtitles and trace the specimen across steps: can you pinpoint where failure or reuse happened? |
| **Overview → detail zoom with re-anchoring (`R04 / G06`)** | Establish the full machine first, then open an inline micro-lens beside the exact port/junction (or push `camera()` in) reusing identical names, colors, and coordinate anchors. | From the close-up micro-lens, can you point back to the exact port on the main machine where this value lives? |
| **Single primary empirical chart (`R06 / R07`)** | Give the primary evidence plot maximum readable area; attach short direct annotations right at the relevant point/interval; keep isolated observations unconnected (never fake-interpolate). | Point to any observed value: are its unit, dataset condition, and `source_fact` / `not_run` status immediately legible right beside it? |
| **Side-by-side option trade-off (`G12`)** | Pin the shared problem & identical input at the top; align options along identical physical axes (e.g. block height = weights, loop ticks = internal depth, staggered pills = draft tokens). | Ask "which knob changed for A vs B vs C?" — each option's visual silhouette alone should answer it. |
| **Interactive prediction & self-check (`G13 / G14`)** | Present the prompt + live visual model on one screen; let the viewer predict before the silent transition runs, and wire `onClick` / native controls so pausing lets them test another value on the exact same model. | Pause and toggle the control: do bar geometry, labels, and takeaway stay 100% consistent with no stale copy? |
| **Adjacent-beat swap test** | Every beat's geometry must belong specifically to its claim. | Swap the visuals of two adjacent beats: if the script still reads smoothly, the visuals are generic decoration — redesign them. |
