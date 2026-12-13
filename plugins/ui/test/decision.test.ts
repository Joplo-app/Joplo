import { expect, it } from 'vitest';
import { compile, displaySceneId, replay, stateAt, arbitrateAction, applyPlayground, playgroundState } from '@joplo-app/core';
import { collectMessages, localizeProject } from '../../../packages/core/src/content-i18n.ts';
import { config, work } from '@joplo-app/kit';
import ui, { decision, DecisionMap, type DecisionSpec } from '../src/plugin.ts';
import { codeContrast } from '../src/code-contrast.ts';
import { build, h } from './fixture.ts';

const spec: DecisionSpec = {
  id: 'retry',
  question: 'How many writes?',
  condition: 'First request committed',
  action: 'Retry the request',
  invariant: 'The server stores keys',
  options: [
    { value: 'fresh', label: 'New key', result: 'Two writes', code: 'write(newId())' },
    { value: 'reuse', label: 'Original key', result: 'One write', reason: 'Already committed' },
  ],
};

function compileDecision(mode: 'dev' | 'publish', input: DecisionSpec) {
  return compile({
    root: '/p', layouts: {}, routes: {}, features: {},
    config: { ...config({ name: 'Test', plugins: [ui] }), file: '/p/joplo.config.ts' },
    works: { example: { ...work({ title: 'Writes', summary: 'Retry behavior', ...decision(input) }), file: '/p/works/example.tsx' } },
  }, mode);
}
function projectFor(mode: 'dev' | 'publish', input = spec) {
  const r = compileDecision(mode, input);
  expect(r.diagnostics.filter(d => d.severity === 'error')).toEqual([]);
  return r.project!;
}

it.each(['dev', 'publish'] as const)('uses a single definition for both paths and deterministic replay in %s', mode => {
  const p = projectFor(mode);
  const id = 'example.retry';
  const steps = p.scenarios[id]!.steps;
  expect(steps.map(s => s.caption)).toEqual(spec.options.map(x => x.result));
  expect(steps[1]!.narrate).toBe('Already committed');
  expect(steps.map(s => s.key)).toEqual(['fresh', 'reuse']);
  expect(stateAt(p, id, 0).inputs.retry).toBeUndefined();
  expect(stateAt(p, id, 1).inputs.retry).toBe('fresh');
  const end = stateAt(p, id, 2);
  expect(end.inputs.retry).toBe('reuse');
  const change = arbitrateAction(p, end, { type: 'select', target: 'retry', value: 'fresh' }, { sceneId: displaySceneId(p, id, 2) });
  expect(change.kind).toBe('free');
  if (change.kind !== 'free') throw new Error('Expected a local selection');
  expect(playgroundState(end, applyPlayground(null, change.effects)).inputs.retry).toBe('fresh');
  expect(end.inputs.retry).toBe('reuse');
});

it('keeps outcome and caption in sync after editing, ordering and translation, without translating code', () => {
  const p = projectFor('dev', { ...spec, options: [{ ...spec.options[1]!, result: 'Only one write' }, spec.options[0]!] });
  const messages = collectMessages(p).map(m => m.text);
  expect(messages).toEqual(expect.arrayContaining([spec.action, spec.condition, spec.question, spec.invariant, 'Already committed', 'New key', 'Only one write']));
  expect(messages).not.toContain('write(newId())');
  p.i18n = { default: 'en', locales: ['en', 'ja'], messages: { ja: {
    'Only one write': '一度だけ書く', 'write(newId())': 'bad', fresh: '新規', reuse: '再利用', 'New key': '新しいキー',
  } } };
  const translated = localizeProject(p, 'ja');
  const first = translated.scenarios['example.retry']!.steps[0]!;
  expect(first).toMatchObject({ key: 'reuse', action: { value: '再利用' }, caption: '一度だけ書く' });
  const props = translated.scenes[displaySceneId(translated, 'example.retry', 1)]!.root.props!;
  expect(props.options).toEqual([
    { ...spec.options[1], value: '再利用', result: first.caption },
    { value: '新規', label: '新しいキー', result: 'Two writes' },
  ]);
  expect(props.codeSamples).toEqual([null, 'write(newId())']);
  expect(replay(translated, 'example.retry')).toMatchObject({ diagnostics: [], reached: 2, finalState: { inputs: { retry: '新規' } } });
  expect(stateAt(translated, 'example.retry', 1).inputs.retry).toBe('再利用');
});

it('projects public fields before generating steps and when compiling direct JSX', () => {
  const options = spec.options.map(option => ({ ...option, notes: 'private option', items: ['private child'] }));
  const input = { ...spec, options, reviewer: 'private review', children: 'private child', defaultValue: 'reuse' };
  const { stage } = decision(input);
  expect(stage.props).toEqual(spec);
  expect(stage.children).toEqual([]);
  const published = projectFor('publish', input);
  expect(JSON.stringify(published)).not.toMatch(/private (?:option|child|review|override)/);
  expect(replay(published, 'example.retry').diagnostics).toEqual([]);
  const direct = build(h(DecisionMap, { ...spec, options, codeSamples: ['private override'], defaultValue: 'reuse' }));
  expect(direct.diagnostics.filter(d => d.severity === 'error')).toEqual([]);
  expect(JSON.stringify(direct.project)).not.toMatch(/private (?:option|child|review|override)/);
  const props = Object.values(direct.project!.scenes)[0]!.root.props!;
  expect(props).toMatchObject({ defaultValue: 'reuse', codeSamples: ['write(newId())', null] });
});

it.each(['__proto__', 'constructor', 'prototype', 'toString', 'invalid.path', ''])('reports invalid decision id %j at its authoring site', id => {
  const diagnostics = compileDecision('publish', { ...spec, id }).diagnostics;
  expect(diagnostics).toContainEqual(expect.objectContaining({ code: 'DECISION_ID', at: expect.stringContaining('decision.test.ts') }));
});

it('routes malformed untyped helper inputs to diagnostics', () => {
  expect(compileDecision('dev', null as unknown as DecisionSpec).diagnostics.map(d => d.code)).toContain('DECISION_OPTIONS');
  const malformed = { ...spec, options: [null, spec.options[0]] } as unknown as DecisionSpec;
  expect(compileDecision('dev', malformed).diagnostics.map(d => d.code)).toContain('DECISION_OPTION');
});

it('reports missing results, duplicate or ambiguous keys and invalid selection at compile time', () => {
  const errors = (props: Record<string, unknown>) =>
    build(h(DecisionMap, { ...spec, ...props })).diagnostics.map(d => d.code);
  expect(errors({ options: [] })).toContain('DECISION_OPTIONS');
  expect(errors({ question: ' ' })).toContain('DECISION_TEXT');
  expect(errors({ options: [spec.options[0], { value: 'b', label: 'B' }] })).toContain('DECISION_OPTION');
  expect(errors({ options: [spec.options[0], spec.options[0]] })).toContain('DECISION_DUPLICATE');
  expect(errors({ defaultValue: 'other' })).toContain('DECISION_SELECTION');
  expect(decision(spec).stage?.source).toContain('decision.test.ts');
});

it('emphasizes changed tokens without altering literal code or marking identical snippets', () => {
  const lines = ['send({ key: newId() })', 'send({ key: invite.id })', 'send({ key: 记录.id })'];
  const ranges = codeContrast(lines)!;
  expect(ranges.map(r => r.change)).toEqual(['newId()', 'invite.id', '记录.id']);
  expect(ranges.map(r => r.before + r.change + r.after)).toEqual(lines);
  expect(codeContrast(['return id', 'return id'])).toBeNull();
  expect(codeContrast(['return id', undefined])).toBeNull();
  expect(codeContrast(['return item', 'return items'])?.[0]?.change).toBe('item');
});
