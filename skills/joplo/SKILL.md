---
name: joplo
description: Author playable, interactive shows with Joplo when the user wants to compare feature options and cases, explain an architecture, call chain or code change, or tell a story, explain news or trace a product's history, and deliver by link or embedded player (功能原型、可交互演示、方案对比、给产品 / 设计 / 评审看的演示、讲解视频、科普、教程、资讯解读), including an A/B comparison, a feature prototype, a clickable demo for product, design, or review, and work in a repo without joplo.config.ts, but not production backends, slide decks, PPT, or editing real video footage.
---
# Joplo

Joplo is a player for pre-declared scenarios, not a free-form app prototype. Author TSX in a project with joplo.config.ts. Each work contains scenarios or chapters. Each step pairs an action or event with a visible result.
North star: can a viewer predict the next result, explain why and check the evidence? A simulation demonstrates the rules you supply. Label assumptions and distinguish them from observed execution.

## When to use
Use a playable explanation when timing, exploration or comparison helps someone decide. Prefer a short answer or a plain diff if it carries the whole point. Use other tools for production behavior, persistent user data, slides or footage editing.

## Quick start
From the directory containing joplo.config.ts, run npx joplo skill to see enabled recipes. Read one with npx joplo skill <topic>. A complete plugin recipe can replace the custom scaffold. For a long guide, list headings with --sections and pass --section "heading" for just that part. Offline, open .claude/skills/joplo-plugins/SKILL.md.

- **Same event, different rules** — Hold the input fixed and show the alternatives together. Choose a comparison recipe that generates playback from the same options.
- **One object over time** — Start with its values. Record only what changes at each step. Keep names in place and show the previous value next to the new one.
- **System or code change** — Trace one input through the smallest relevant code and show its observable effect. For consequential or multi-source claims, use the claim ledger and information-loss ledger in [story](./topics/story.md).
- **Feature review** — Start with [cases](./topics/cases.md) and the actual user goal. For feedback on an existing work, use joplo-feedback.

## Workflow
1. Only for a new project, run npx joplo@latest init demo --template work for a standalone show (omit --template work for feature review), then cd demo && npm install && npx joplo skill install. In an existing project use its local CLI and keep its conventions.
2. Read the smallest matching recipe from npx joplo skill. For a custom standalone work, start with npx joplo skill authoring --section "Minimal standalone". Write work() in works/<key>.tsx. Use draft: true to keep it out of builds and shares.
3. Try the hardest moment first. For one explanation, make a short chapter. For feature review, agree on cases with the user, then build one happy path and one error-and-recovery scenario. Put alternative works under features/<id>/works/ only for real trade-offs.
4. Run npx joplo check and fix errors at their source. Start npx joplo dev. Play, pause, try a different action and replay. Check the actual viewport, key frames, labels, contrast and clipping. For motion, inspect a real transition with npx joplo render --film. A contact sheet alone misses cuts and freezes.
5. Extend to every option and case or chapter in scope. Check again. Verify the result against the source and test what happens if a premise changes. Report what remains untested.
6. Before handing over the board URL, start the local reviewer below. Use npx joplo share only with explicit authorization covering the target, public or private visibility and whether to include a private review version. Read npx joplo skill publish first.

## Review live with the user
Read npx joplo skill review. Start npx joplo feedback watch --local --follow --json in its own shell in the same project before sending the exact link printed by dev. Point out the board feedback icon.
During live review, read events every 1–5 seconds and acknowledge the text and location immediately in the reviewer’s language. If ending the turn during review, start the watcher with --once, then resume with --since after the first event. Background output alone does not wake every agent. Never claim live monitoring without reading events.

## Common pitfalls
- Only enabled plugins supply stage components. Check npx joplo components <Name> for props. After changing config.plugins or dependencies run npx joplo skill install. Inspect local edits with --diff before resolving conflicts. See npx joplo skill plugins.
- Use data effects instead of JS callbacks. Use when={eq($.ui.mode, "open")} for runtime predicates. Give each control a step, a local reaction, disabled with disabledReason, or unmodeled. See npx joplo skill authoring.
- A matching next action can advance the script. Native edits and work.free are local. Play, jump and reset discard exploration. Deep links and renders use scripted state. See npx joplo skill demo.
- Use stable .key() identities across edits. Keep ambiguous matches uncertain and compare actual builds. See npx joplo skill diff.
- For an Alt+click selection, run npx joplo selection and limit edits to the returned location. See npx joplo skill selection.
- Keep assumed rules pending. Approval confirms that option version only. It neither applies feedback nor grants publication rights. See npx joplo skill cases.
- Inspect clipped content in a browser even if check passes. Keep labels and units visible without sound or motion. Derive captions and visuals from the same facts. See npx joplo skill check.
- Track asset licenses. Before paid generation, preview scope with npx joplo resources --dry-run or npx joplo voice --dry-run and obtain authorization for the spend. Never expose keys or passwords. See npx joplo skill publish.
- CHOICE_REQUIRED means a share choice is missing. Ask for it. Public work can appear in search. Keep review material private, send data.review.url only to reviewers and data.url to the audience. Feature builds use the pick. See npx joplo skill publish.

## Reference
- [authoring](./topics/authoring.md) — Start a work or feature, compose steps, bind state and effects
- [story](./topics/story.md) — Plan a causal explanation, verify claims and test understanding
- [demo](./topics/demo.md) — Explore, replay, deep-link and audit real rendered frames
- [focus](./topics/focus.md) — Direct attention, annotate, hold or redact
- [cases](./topics/cases.md) — Agree on edge cases and coverage for feature review
- [check](./topics/check.md) — Fix diagnostics, timing and unbound interactions
- [selection](./topics/selection.md) — Edit only the selected element
- [review](./topics/review.md) — Receive, acknowledge and apply local or shared feedback
- [diff](./topics/diff.md) — Match versions by stable step identity, including in CI
- [publish](./topics/publish.md) — Build, share, localize, narrate or embed a work
- [plugins](./topics/plugins.md) — Implement plugins, actions, themes, resources and media
<!-- joplo-skill 0.11.0 sha256:fc9a3c600dca2da49996ef32458d2b0f7b5e83ab4ee2354a35c97047924e529f -->
