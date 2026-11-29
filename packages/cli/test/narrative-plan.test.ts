import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Project } from '@joplo-app/core';
import { afterEach, describe, expect, it } from 'vitest';
import { parseSimpleYaml, validateNarrativePlan } from '../src/narrative-plan.ts';

const dirs: string[] = [];
function makeRoot(yaml?: string): string {
  const dir = mkdtempSync(join(tmpdir(), 'joplo-narrative-plan-'));
  dirs.push(dir);
  if (yaml !== undefined) writeFileSync(join(dir, 'narrative-plan.yaml'), yaml, 'utf8');
  return dir;
}
afterEach(() => {
  while (dirs.length) rmSync(dirs.pop()!, { recursive: true, force: true });
});

function sampleProject(opts?: { optAutoplay?: boolean; secondFrom?: string }) {
  return Project.parse({
    schemaVersion: 3,
    mode: 'dev',
    name: 'PlanCheck',
    entryIds: ['demo'],
    features: {},
    works: { demo: { id: 'demo', key: 'demo', title: 'Demo', summary: 'Summary', roles: [] } },
    scenes: { 'demo@/': { id: 'demo@/', workId: 'demo', route: '/', name: 'Main', root: { id: 'root', type: 'ui:div' } } },
    plugins: { ui: { id: 'ui', title: 'UI', components: { div: {} } } },
    scenarios: {
      'demo.s1': {
        id: 'demo.s1', workId: 'demo', name: 'S1', mock: { label: 'M', outcome: 'success' },
        initial: { sceneId: 'demo@/' },
        steps: [{ id: 's1:1', key: 'intro', kind: 'system', caption: 'Intro', action: { type: 'event', name: 'Intro' } }],
      },
      'demo.s2': {
        id: 'demo.s2', workId: 'demo', name: 'S2', mock: { label: 'M', outcome: 'success' },
        ...(opts?.secondFrom ? { from: opts.secondFrom } : {}),
        initial: { sceneId: 'demo@/' },
        steps: [{ id: 's2:1', key: 'apply', kind: 'system', caption: 'Apply', action: { type: 'event', name: 'Apply' } }],
      },
      'demo.bonus': {
        id: 'demo.bonus', workId: 'demo', name: 'Bonus', autoplay: opts?.optAutoplay ?? false,
        mock: { label: 'M', outcome: 'success' },
        initial: { sceneId: 'demo@/' },
        steps: [{ id: 'b:1', key: 'eq', kind: 'system', caption: 'Eq', action: { type: 'event', name: 'Eq' } }],
      },
    },
  });
}

describe('parseSimpleYaml', () => {
  it('parses nested mappings, sequences, flow collections, comments, and quoted colons', () => {
    const parsed = parseSimpleYaml(`
# leading comment
narrative:
  version: "0.1"
  audience:
    assumed_known: [a, b]
  scenes:
    - id: S1
      slice_key: s1
      beats:
        - id: B1
          pacing: { mode: auto_with_hold, hold_sec: 2.2, silent: false }
          note: "url: https://example.com/#frag"
`);
    expect(parsed).toEqual({
      narrative: {
        version: '0.1',
        audience: { assumed_known: ['a', 'b'] },
        scenes: [{
          id: 'S1',
          slice_key: 's1',
          beats: [{
            id: 'B1',
            pacing: { mode: 'auto_with_hold', hold_sec: 2.2, silent: false },
            note: 'url: https://example.com/#frag',
          }],
        }],
      },
    });
  });
});

describe('validateNarrativePlan', () => {
  it('silently skips projects without narrative-plan.yaml', () => {
    const dir = makeRoot();
    expect(validateNarrativePlan(dir, sampleProject())).toEqual([]);
  });

  it('passes a valid plan aligned with playSequence and step keys', () => {
    const dir = makeRoot(`
narrative:
  version: "0.1"
  audience:
    assumed_known: [base]
  source_refs:
    - id: ref1
      title: "Paper"
  claims:
    - id: C1
      importance: critical
      source_refs: [ref1]
      covered_by: [S1]
    - id: C2
      importance: critical
      source_refs: [ref1]
      covered_by: [S2]
  concepts:
    - id: mid
      requires: [base]
    - id: final
      requires: [mid]
  scenes:
    - id: S1
      slice_key: s1
      beats:
        - id: B1
          claim_ids: [C1]
          requires: [base]
          introduce: [mid]
          step_keys: [intro]
    - id: S2
      slice_key: s2
      beats:
        - id: B2
          claim_ids: [C2]
          requires: [mid]
          introduce: [final]
          step_keys: [apply]
  validation:
    - claim_id: C1
`);
    expect(validateNarrativePlan(dir, sampleProject())).toEqual([]);
  });

  it('reports NARRATIVE_PLAN_INVALID with line numbers on malformed YAML', () => {
    const dir = makeRoot('narrative:\n  bad: "unterminated\n');
    const diags = validateNarrativePlan(dir, sampleProject());
    expect(diags).toMatchObject([{ code: 'NARRATIVE_PLAN_INVALID', at: 'narrative-plan.yaml:2:1', severity: 'error' }]);
  });

  it('reports unknown slices, claims, sources, concepts, and step_keys', () => {
    const dir = makeRoot(`
narrative:
  audience:
    assumed_known: [base]
  source_refs:
    - id: ref1
      title: "Paper"
  claims:
    - id: C1
      importance: medium
      source_refs: [missing_ref]
      covered_by: [S_MISSING]
  concepts:
    - id: mid
      requires: [unknown_prereq]
  scenes:
    - id: S1
      slice_key: s1
      beats:
        - id: B1
          claim_ids: [C_MISSING]
          requires: [base]
          introduce: [mid]
          step_keys: [bad_step]
    - id: S2
      slice_key: missing_slice
      beats: []
`);
    const codes = validateNarrativePlan(dir, sampleProject()).map(d => d.code);
    expect(codes.filter(c => c === 'NARRATIVE_REFERENCE_UNKNOWN').length).toBeGreaterThanOrEqual(5);
  });

  it('detects prerequisite cycles, mainline prerequisite gaps, and optional-only critical claims', () => {
    const dir = makeRoot(`
narrative:
  audience:
    assumed_known: [base]
  claims:
    - id: C_OPT
      importance: critical
      covered_by: [S_BONUS]
  concepts:
    - id: c_opt
      requires: [base]
    - id: c_a
      requires: [c_b]
    - id: c_b
      requires: [c_a]
  scenes:
    - id: S_BONUS
      slice_key: bonus
      beats:
        - id: B_OPT
          claim_ids: [C_OPT]
          requires: [base]
          introduce: [c_opt]
    - id: S1
      slice_key: s1
      beats:
        - id: B1
          claim_ids: []
          requires: [c_opt]
          introduce: []
`);
    const codes = validateNarrativePlan(dir, sampleProject()).map(d => d.code);
    expect(codes).toContain('NARRATIVE_PREREQUISITE_CYCLE');
    expect(codes).toContain('NARRATIVE_PREREQUISITE_GAP');
    expect(codes).toContain('NARRATIVE_CLAIM_UNCOVERED');
  });

  it('orders beats by compiled step index, rejects phantom empty-step coverage, duplicate IDs, and unsourced source_fact claims', () => {
    const proj = Project.parse({
      schemaVersion: 3,
      mode: 'dev',
      name: 'OrderCheck',
      entryIds: ['demo'],
      features: {},
      works: { demo: { id: 'demo', key: 'demo', title: 'Demo', summary: 'Summary', roles: [] } },
      scenes: { 'demo@/': { id: 'demo@/', workId: 'demo', route: '/', name: 'Main', root: { id: 'root', type: 'ui:div' } } },
      plugins: { ui: { id: 'ui', title: 'UI', components: { div: {} } } },
      scenarios: {
        'demo.s1': {
          id: 'demo.s1', workId: 'demo', name: 'S1', mock: { label: 'M', outcome: 'success' },
          initial: { sceneId: 'demo@/' },
          steps: [
            { id: 's1:1', key: 'early', kind: 'system', caption: 'Early', action: { type: 'event', name: 'Early' } },
            { id: 's1:2', key: 'later', kind: 'system', caption: 'Later', action: { type: 'event', name: 'Later' } },
          ],
        },
      },
    });
    const dir = makeRoot(`
narrative:
  version: "0.1"
  audience:
    assumed_known: []
  claims:
    - id: C_FACT
      kind: source_fact
      importance: critical
      source_refs: []
      covered_by: [S1]
    - id: C_FACT
      kind: inference
      importance: bogus
      covered_by: [S1]
  concepts:
    - id: x
      requires: []
    - id: x
      requires: []
  scenes:
    - id: S1
      slice_key: s1
      beats:
        - id: B_LATE_TEACH
          claim_ids: []
          requires: []
          introduce: [x]
          step_keys: [later]
        - id: B_EARLY_USE
          claim_ids: []
          requires: [x]
          introduce: []
          step_keys: [early]
        - id: B_PHANTOM
          claim_ids: [C_FACT]
          requires: []
          introduce: []
          step_keys: []
`);
    const diags = validateNarrativePlan(dir, proj);
    const codes = diags.map(d => d.code);
    expect(codes).toContain('NARRATIVE_PREREQUISITE_GAP');
    expect(codes).toContain('NARRATIVE_CLAIM_UNCOVERED');
    expect(codes.filter(c => c === 'NARRATIVE_PLAN_INVALID').length).toBeGreaterThanOrEqual(3);
  });
});
