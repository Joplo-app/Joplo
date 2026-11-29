# Beat Sheet Contract & Comprehension Eval Rubric

## 1. Lightweight Narrative Plan Contract (`narrative-plan.yaml` or `BEAT_SHEET.md`)

Write this compact author artifact before TSX. Keep it out of the viewer's way unless requested; never force upfront viewer questionnaires.

```yaml
narrative:
  version: "0.1"
  task_type: concept_explanation # | product_feature | code_review | option_comparison
  goal: "观众能预测固定已训练 block 下增加循环次数是否自动新增参数"
  audience:
    role: "理解基础 Transformer 的工程师"
    assumed_known: [transformer_block, hidden_state]
    misconceptions: ["每次循环都会创建新参数"]
  source_refs:
    - { id: geiping_2025, title: "Geiping et al. (2025) Recurrent Depth", url: "https://arxiv.org/abs/2502.05171" }
  claims:
    - id: C1
      kind: source_fact # source_fact | observed_execution | inference | proposal | illustrative_model | unknown
      importance: critical
      text: "该 recurrent-depth 架构通过重复调用同一共享计算块增加计算深度，而不因循环次数增加自动新增块参数"
      source_refs: [geiping_2025]
      conditions: ["针对所引用的 recurrent-depth 架构，非所有循环模型统一实现"]
      verification_status: verified
  concepts:
    - { id: recurrent_block, requires: [transformer_block, hidden_state] }
  scenes:
    - id: S1
      goal: "建立固定深度基线与循环结构的对照"
      checkpoint: true
      beats:
        - id: B1
          cognitive_task: compare
          claim_ids: [C1]
          requires: [transformer_block, hidden_state]
          introduce: [recurrent_block]
          primary_focus: shared_block
          retain_entities: [input, hidden_state]
          state_delta: "同一共享 block 被连续调用第 1、2、3 次"
          pacing: { mode: auto_with_hold, density: medium }
          evidence_kind: illustrative_model
  losses:
    - item: "具体训练策略与 KV cache 工程细节"
      disposition: deferred
      reason: "非本章核心目标"
      impact: "不可据此推断真实延迟或显存开销"
      mainline_cue: "第 5 场景显式声明"
  validation:
    - claim_id: C1
      method: prediction # recognition | explanation | prediction | transfer
      prompt: "固定已训练 block，增加调用次数会自动新增其权重参数吗？"
      expected: "不会；但计算量和推理延迟仍可能增加。"
```

## 2. Quality Gates, 0/1/2 Rubric & Optional Comprehension Verification

### A. P0 Hard Release Gates (All 7 Must Pass; P1 Scores Never Offset P0 Failures)
1. **Zero critical factual errors or misleading visuals** (no fabricated curves, unverified claims stated as fact, or deceptive animations).
2. **Every critical claim's conditions, risks, and sources are covered or marked explicitly `unknown`** (block release if missing evidence breaks a core conclusion).
3. **Zero unrecoverable mainline prerequisite gaps** (skipping optional branches leaves the mainline intact).
4. **Key states and deltas are observable, paused-readable, and replayable** (formulas/errors remain readable after narration).
5. **Mock / simulated / illustrative models are visibly and verbally distinct from observed real execution**.
6. **Spoken narration, on-stage labels, and visual changes stay consistent in timing and meaning**.
7. **Existing playback, exploration, feedback, and export behavior remain intact**.

### B. Optional Comprehension Verification (Never Block Mainline)
Provide at least one low-cost observable verification prompt across four levels (`recognition → explanation → prediction → transfer`) with expected answer and source link:
1. **Explanation / Mechanism Recall**: Can a viewer state *what* changes vs *what* stays invariant, and *why*?
2. **Misconception Trap**: Can a viewer reject the primary misconception using visual evidence from the stage?
3. **Prediction / Transfer**: Given a new boundary condition or parameter change, can the viewer predict the outcome AND name what remains unverified?
Mark unverified audience mastery as `unknown`; never infer comprehension from dwell time or clicks.

### C. P1 Evidence Rubric (0 = Missing/Wrong · 1 = Partial · 2 = Met; Cite Scene/Beat)
- **Narrative Goal & Audience Fit** (`0/1/2`): Observable behavior goal, matched prior knowledge, no unmotivated jargon.
- **Single-Focus & Causal Continuity** (`0/1/2`): One visual locus per beat, conserved object identity across scenes.
- **Cognitive Pacing & Silence** (`0/1/2`): Density-adjusted holds, `narrate(false)` observation windows, zero unintended `CUT`/`STILL`.
- **Visual Semantics & Accessibility** (`0/1/2`): Muted `--sheet` legibility, persistent labels/units/scales, color never sole channel.
- **Epistemic Honesty & Source Traceability** (`0/1/2`): Simplifications fenced, cache upgrades explicit,回源路径可达.
- **Verification Usefulness** (`0/1/2`): Optional prompt tests real causal understanding rather than rote term memorization.
