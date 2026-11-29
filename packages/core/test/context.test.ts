import { describe, expect, test } from 'vitest';
import { chapter, config, narrate, set, work, $ } from '@joplo-app/kit';
import { createNode } from '@joplo-app/kit/node';
import ui from '../../../plugins/ui/src/plugin.ts';
import { compile, type AuthoringProject } from '../src/compile.ts';
import { validate } from '../src/validate.ts';
import { contextFor } from '../src/context.ts';
import { scopeProject } from '../src/scope.ts';
import { collectMessages, localizeProject } from '../src/content-i18n.ts';
import { publishPayload } from '../../server/src/build.ts';

function makeProject(w: ReturnType<typeof work>, extraScenarios?: Record<string, ReturnType<typeof chapter>>): AuthoringProject {
  const fullWork = extraScenarios ? { ...w, scenarios: { ...w.scenarios, ...extraScenarios } } : w;
  return {
    root: '/tmp/test',
    config: { ...config({ name: 'Context Demo', plugins: [ui] }), file: 'joplo.config.ts' },
    layouts: {},
    routes: {},
    features: {},
    works: { demo: { ...fullWork, file: 'works/demo.tsx' } },
    themes: {},
  };
}

describe('audience context (sources and evidence provenance)', () => {
  test('compiles, preserves in publishPayload, prunes in scope, translates cleanly, and hides empty drawer when only expected exists', () => {
    const main = chapter('Main pass', {
      expected: 'Viewer can predict the gated update result',
      context: { evidence: ['scalar_model'] },
    })
      .system('Start', set($.ui.v, -2), narrate('Start at minus two.')).key('start')
      .system('Apply gate', set($.ui.v, -3), narrate('Accept one quarter.')).key('apply')
      .context({ evidence: ['stability_not_run'] });

    const plainOnly = chapter('No provenance', {
      expected: 'Just expected text',
    })
      .system('Plain', set($.ui.v, 0), narrate('Plain step.'));

    const w = work({
      title: 'Gate demo',
      summary: 'Teaching model for gated updates',
      stage: createNode('div', { children: 'ok' }),
      state: { ui: { v: -2 } },
      context: {
        sources: {
          paper: { title: 'Geiping et al. (2025)', url: 'https://arxiv.org/abs/2502.05171', citation: 'Section 2' },
          unused_src: { title: 'Unused source' },
        },
        evidence: {
          scalar_model: { statement: 'Self-defined scalar update rule', kind: 'illustrative_model', sourceRefs: ['paper'] },
          stability_not_run: { statement: 'Real training stability check', kind: 'unknown', testStatus: 'not_run', unknowns: ['Hardware variance'] },
        },
      },
      scenarios: { main, plainOnly },
    });

    const compiled = compile(makeProject(w), 'dev');
    expect(compiled.diagnostics.filter(d => d.severity === 'error')).toEqual([]);
    const project = compiled.project!;
    expect(validate(project).summary.error).toBe(0);

    // contextFor prioritizes step-level evidence before scenario-level evidence
    const snap = contextFor(project, 'demo.main', 2);
    expect(snap.hasAny).toBe(true);
    expect(snap.expected).toBe('Viewer can predict the gated update result');
    expect(snap.evidence.map(e => `${e.scope}:${e.id}`)).toEqual(['step:stability_not_run', 'scenario:scalar_model']);
    expect(snap.sources.map(s => s.id)).toEqual(['paper']);

    // publishPayload retains context while stripping private authoring fields & step keys
    const pub = publishPayload(compile(makeProject(w), 'publish').project!, null).project as any;
    expect(pub.scenarios['demo.main'].steps[1].key).toBeUndefined();
    expect(pub.scenarios['demo.main'].steps[1].context).toEqual({ evidence: ['stability_not_run'] });

    // scopeProject excluding unreferenced sources drops unused_src cleanly
    const scoped = scopeProject(project, ['demo.main'], 'publish').project;
    expect(scoped.works.demo?.context?.sources?.unused_src).toBeUndefined();
    expect(scoped.works.demo?.context?.sources?.paper?.title).toBe('Geiping et al. (2025)');

    // A work with only scenario.expected and no context has hasAny === false
    const noCtxWork = work({
      title: 'No ctx',
      summary: 'No provenance',
      stage: createNode('div', { children: 'ok' }),
      state: { ui: { v: 0 } },
      scenarios: { plainOnly },
    });
    const noCtxProj = compile(makeProject(noCtxWork), 'dev').project!;
    expect(contextFor(noCtxProj, 'demo.plainOnly', 1).hasAny).toBe(false);

    // content-i18n collects and localizes visible evidence strings without touching IDs/URLs
    const msgs = collectMessages(project);
    expect(msgs.some(m => m.text === 'Self-defined scalar update rule')).toBe(true);
    const localized = localizeProject(
      { ...project, i18n: { default: 'en', locales: ['en', 'zh'], messages: { zh: { 'Self-defined scalar update rule': '自定义标量更新规则' } } } },
      'zh',
    );
    expect(localized.works.demo?.context?.evidence?.scalar_model?.statement).toBe('自定义标量更新规则');
    expect(localized.works.demo?.context?.sources?.paper?.url).toBe('https://arxiv.org/abs/2502.05171');
  });

  test('reports invalid context references and contradictory evidence kinds', () => {
    const main = chapter('Main')
      .system('Step 1', set($.ui.v, 1), narrate('Step one.'))
      .context({ evidence: ['missing_ev'] });

    const w = work({
      title: 'Broken context',
      summary: 'Test diagnostics',
      stage: createNode('div', { children: 'ok' }),
      state: { ui: { v: 0 } },
      context: {
        evidence: {
          unsourced_fact: { statement: 'Claim without source', kind: 'source_fact' },
          fake_obs: { statement: 'Unrun test', kind: 'observed_execution', testStatus: 'not_run' },
        },
      },
      scenarios: { main },
    });

    const compiled = compile(makeProject(w), 'dev');
    const codes = new Set(compiled.diagnostics.map(d => d.code));
    expect(codes.has('CONTEXT_REFERENCE_UNKNOWN')).toBe(true);
    expect(codes.has('CONTEXT_EVIDENCE_INVALID')).toBe(true);
  });
});
