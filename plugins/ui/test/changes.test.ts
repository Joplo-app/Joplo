import { expect, it } from 'vitest';
import { compile, displaySceneId, replay, stateAt } from '@joplo-app/core';
import { collectMessages, localizeProject } from '../../../packages/core/src/content-i18n.ts';
import { config, work } from '@joplo-app/kit';
import ui, { changes, ChangeSequence, type ChangesSpec } from '../src/plugin.ts';
import { changeFrame } from '../src/change-frame.ts';
import { build, h } from './fixture.ts';

const spec: ChangesSpec = {
  id: 'stock',
  question: 'How many are still available?',
  fields: { free: { label: 'Available', initial: 2 }, held: { label: 'Reserved', initial: 0 }, status: { label: 'State', initial: 'Open' } },
  steps: [
    { key: 'hold', action: 'Reserve two', set: { free: 0, held: 2, status: 'Full' }, code: '$data.stock' },
    { key: 'pay', action: 'Confirm one', set: { held: 1 }, reason: 'Payment confirms a reservation' },
    { key: 'release', action: 'Cancel one', set: { free: 1, held: 0, status: 'Open' } },
  ],
};

function compileWork(mode: 'dev' | 'publish', input = spec) {
  return compile({
    root: '/p', layouts: {}, routes: {}, features: {},
    config: { ...config({ name: 'Test', plugins: [ui] }), file: '/p/joplo.config.ts' },
    works: { shop: { ...work({ title: 'Stock', summary: 'Two items', ...changes(input) }), file: '/p/works/shop.tsx' } },
  }, mode);
}
const id = 'shop.stock';

it.each(['dev', 'publish'] as const)('reconstructs the previous scripted frame on every seek in %s', mode => {
  const result = compileWork(mode);
  expect(result.diagnostics.filter(d => d.severity === 'error')).toEqual([]);
  const p = result.project!;
  const props = p.scenes[displaySceneId(p, id, 0)]!.root.props!;
  expect(p.scenarios[id]!.steps.map(step => step.key)).toEqual(['hold', 'pay', 'release']);
  expect(p.scenarios[id]!.steps[1]).toMatchObject({ caption: 'Confirm one', narrate: spec.steps[1]!.reason });
  expect(replay(p, id)).toMatchObject({ reached: 3, diagnostics: [] });
  const frame = (position: number) => {
    const current = stateAt(p, id, position).inputs.stock;
    const selected = props.options.findIndex((o: {value: string}) => o.value === current);
    return changeFrame(props.fields, props.options, selected).map(row => [row.before, row.after]);
  };
  expect(frame(3)).toEqual([[0, 1], [1, 0], ['Full', 'Open']]);
  expect(frame(1)).toEqual([[2, 0], [0, 2], ['Open', 'Full']]);
  expect(frame(2)).toEqual([[0, 0], [2, 1], ['Full', 'Full']]);
  expect(frame(0)).toEqual([[2, 2], [0, 0], ['Open', 'Open']]);
});

it('localizes values and inputs together while keeping literal source and stable keys', () => {
  const p = compileWork('publish').project!;
  const messages = collectMessages(p).map(m => m.text);
  expect(messages).toEqual(expect.arrayContaining(['Open', 'Full', 'Reserve two', 'Available']));
  expect(messages).not.toContain('$data.stock');
  p.i18n = { default: 'en', locales: ['en', 'ja'], messages: { ja: {
    'Reserve two': '二点予約', hold: '予約', Full: '満了', '$data.stock': 'wrong',
  } } };
  const jp = localizeProject(p, 'ja');
  const props = jp.scenes[displaySceneId(jp, id, 1)]!.root.props!;
  expect(props.codeSamples).toEqual(['$data.stock', null, null]);
  expect(props.options[0]).toMatchObject({ label: '二点予約', value: '予約' });
  expect(changeFrame(props.fields, props.options, 0)[2]).toMatchObject({ after: '満了' });
  expect(jp.scenarios[id]!.steps[0]).toMatchObject({ key: 'hold', caption: '二点予約' });
  expect(stateAt(jp, id, 1).inputs.stock).toBe('予約');
  expect(replay(jp, id).diagnostics).toEqual([]);
});

it('projects author records down to sparse public updates', () => {
  const annotated = {
    ...spec, reviewer: 'private',
    fields: { ...spec.fields, free: { ...spec.fields.free!, note: 'private' } },
    steps: spec.steps.map(step => ({ ...step, note: 'private' })),
  };
  const p = compileWork('publish', annotated).project!;
  expect(JSON.stringify(p)).not.toContain('private');
  const props = p.scenes[displaySceneId(p, id, 1)]!.root.props!;
  expect(props.steps).toBeUndefined();
  expect(props.options[1].updates).toEqual([{ index: 1, next: 1 }]);
});

it('reports invalid input at the callsite, including non-TypeScript callers', () => {
  const errors = (overrides: Record<string, unknown>) =>
    compileWork('dev', { ...spec, ...overrides }).diagnostics.filter(d => d.severity === 'error');
  const codes = (steps: unknown) => errors({ steps }).map(d => d.code);
  const first = spec.steps[0]!;
  expect(errors({ id: '__proto__' })).toContainEqual(expect.objectContaining({ code: 'CHANGES_ID', at: expect.stringContaining('changes.test.ts') }));
  expect(errors({ fields: { test: { label: 'A', initial: Infinity } } }).map(d => d.code)).toContain('CHANGES_FIELD');
  expect(codes([])).toContain('CHANGES_STEPS');
  expect(codes([null])).toContain('CHANGES_STEP');
  expect(codes([first, first])).toContain('CHANGES_STEP');
  expect(codes([{ ...first, set: { typo: 3 } }])).toContain('CHANGES_UPDATE');
  expect(codes([{ ...first, set: { held: 0 } }])).toContain('CHANGES_UNCHANGED');
  expect(codes([{ ...first, reason: ' ' }])).toContain('CHANGES_TEXT');
  const direct = build(h(ChangeSequence, { ...spec, defaultValue: 'unknown' }));
  expect(direct.diagnostics.map(d => d.code)).toContain('CHANGES_SELECTION');
});
