---
name: code-review-director
description: >-
  Plan and direct system or Agent code-change reviews in Joplo around change
  intent, old failure windows, minimal diffs, causal crash/retry traces, real
  test evidence (passed/failed/not_run), and remaining risks rather than
  line-by-line code recitals (代码变更审查导演、PR评审演示、系统重构讲解).
  Use when turning a real or proposed code diff, refactor, or reliability fix
  into a reviewable Joplo show.
---

# Code Review Director (Agent Code-Change & System Review)

Turn a non-trivial code change, concurrency/reliability fix, or architectural refactor into an **evidence-backed, skeptical-reviewer-friendly walkthrough** in Joplo. A code-review show succeeds when a reviewer can explain *why the change exists, which failure window it closes, what risks remain, and where the raw evidence lives* — never when it acts as confidence theater to persuade the reviewer to rubber-stamp a PR.

Visuals supplement and locate causality; **they never replace reading the real diff, source files, and test output**. Pair with `visual-explanation` (and its progressive budget few-shot [gate-progressive-fewshot.md](../visual-explanation/references/gate-progressive-fewshot.md)) for coupled code + topology/sequence stages. Read `npx joplo skill story`, then inspect `.claude/skills/joplo-plugins/SKILL.md` / `npx joplo skill` to load only the plugins actually enabled in `joplo.config.ts` (such as `diagram` or `code`).

## 1. Medium Intake, Grounding & First-Frame Cut

Follow the canonical Claim/Information-Loss Ledgers, Delete-Premise Test, and 7 P0 Hard Gates in `npx joplo skill story`:

1. **Medium Intake Gate**: If a change is a 10-line local bug fix whose diff speaks for itself, review it as a plain Git diff — do not force a Joplo show. Use Joplo when the change alters state boundaries, transaction/retry semantics, distributed failure windows, or multi-file control flow.
2. **Evidence Grounding (Zero Fabrication)**:
   - Real PRs/commits: pin commit SHA, file paths, symbol names, test command, and actual outcome (`passed` / `failed` / `not_run`). Never mark unexecuted tests as passing.
   - Fictional or design-stage proposals: label the work and traces visibly as **simulated (`模拟演示 · 非真实执行`)**.
3. **First-Frame Cut (Never Spoil the New Architecture on the Old-Path Frame)**:
   - On the old-behavior failure beat, show **only** the old components and broken edge (`Order Service → orders` + crashed `publish` path). Keep the new transaction boundary, outbox table, relay worker, and full test matrix hidden via `when` or dedicated layers/context until the diff introduces them.
   - Keep a concise reliability marker (`模拟轨迹 · 实测未跑`) right beside key claims; offload full test-case lists and migration notes to the evidence layer or read-only context drawer instead of crowding every trace frame.

## 2. Six-Beat Code Review Narrative Grammar

Never walk a PR in alphabetical file order. Follow causal review order:

1. **Change Intent (变更意图)**: State in one concrete sentence what user/system failure motivated the change and what invariant it tries to restore.
2. **Old Behavior & Failure Window (旧行为与故障窗口)**: Run one concrete input through ONLY the old components and freeze on the exact crash/race window (e.g. DB commit succeeded, message broker publish crashed → lost event).
3. **Minimal Diff & New Boundary (最小 Diff 与新边界)**: Show only the load-bearing diff lines beside the updated atomic boundary (e.g. single DB transaction writing both state and outbox row together — never split an atomic commit across two beats in a way that suggests an intermediate commit window).
4. **Same-Input Crash/Retry Simulation (同输入故障重放)**: Feed the **exact same input and crash point** into the new path. Reveal the relay recovery step by step, then explicitly expose residual risks (e.g. relay crash after publish → duplicate delivery → **consumer idempotency is still required**).
5. **Test Evidence & `not_run` Gaps (真实测试证据与未验证项)**: Separate executed tests (`passed` / `failed`), simulated demo traces (`illustrative_model`), and unverified `not_run` checks (load/crash/migration/consumer-idempotency tests).
6. **Remaining Risks & Reviewer Action (剩余风险与审查检查项)**: Land on concrete open questions and residual risks so the reviewer can approve, challenge, or request revisions with full control.

## 3. Code-Review Guardrails & 4 Reviewer Verification Questions

- **Never overstate delivery or consistency guarantees**: e.g., Transactional Outbox does not provide exactly-once delivery, and even at-least-once delivery holds only under explicit conditions (durable atomic storage, operational relay/CDC progress, and bounded retention); consumer deduplication remains mandatory.
- **Never hide residual risks or untested paths** for a clean ending, and keep every diff/failure frame readable paused, muted, and without color.
- **Pass all 7 P0 Hard Gates** in `npx joplo skill story`, and verify reviewers can answer all 4 questions:
  1. Why was this change introduced?
  2. Which exact failure window does it close?
  3. What risk or failure mode still remains after this change?
  4. Which claims have executed test evidence vs remain simulated or `not_run`?
