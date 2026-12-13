import { beforeAll, describe, expect, it } from 'vitest';
import { readFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { tsImport } from 'tsx/esm/api';
import { compile, replay, type Project } from '../src/index.ts';

import { loadAuthoring } from '../src/load.ts';

const dir = resolve(import.meta.dirname, '../../../examples/joplo');
const original = JSON.parse(await readFile(new URL('./fixtures/self-design-original-ids.json', import.meta.url), 'utf8')) as { entryIds: string[]; works: string[]; scenarios: string[] };
const order = ['workbench_origin', 'authoring_model', 'home', 'player', 'views', 'frames', 'npm', 'skill', 'voice', 'review', 'share_scope', 'feature_diff', 'mobile_watch', 'content_i18n', 'storage_quota', 'cloud_usage', 'share_visibility', 'model_assets', 'music'];
let dev: Project, published: Project;
beforeAll(async () => {
  const source = await loadAuthoring(dir, file => tsImport(file, { parentURL: import.meta.url, tsconfig: join(dir, 'tsconfig.json') }));
  expect(source.diagnostics).toEqual([]);
  for (const mode of ['dev', 'publish'] as const) {
    const result = compile(source.authoring!, mode);
    expect(result.diagnostics.filter(d => d.severity === 'error')).toEqual([]);
    if (mode === 'dev') dev = result.project!;
    else published = result.project!;
  }
}, 60_000);

describe('one real Joplo design workspace', () => {
  it('preserves every original feature, alternative and scenario ID through migration', () => {
    for (const id of original.entryIds) expect(dev.features[id], id).toBeDefined();
    for (const id of original.works) expect(dev.works[id], id).toBeDefined();
    for (const id of original.scenarios) expect(dev.scenarios[id], id).toBeDefined();
    // film_form 与 viz_plugin 保留稳定 ID，均已拍板并进入公开设计记录。
    // 本地可增加未选定的功能或草稿。验证稳定条目的次序，并逐个确认额外条目均未公开。
    const stable = [...order, 'film_form', 'viz_plugin', 'decision-review', 'retry-decision', 'sampling-proof', 'stock-changes'];
    expect(dev.entryIds.filter(id => stable.includes(id))).toEqual(stable);
    for (const id of dev.entryIds.filter(id => !stable.includes(id))) {
      if (dev.features[id]) expect(dev.features[id]!.pick, id).toBeNull();
      else expect(dev.works[id]?.draft, id).toBe(true);
      expect(published.entryIds).not.toContain(id);
    }
    for (const id of ['retry-decision', 'stock-changes']) {
      expect(dev.works[id]?.draft).toBe(true);
      expect(published.works[id]).toBeUndefined();
    }
    expect(dev.scenarios['stock-changes.stock']?.steps.map(s => s.key)).toEqual(['reserve', 'pay', 'cancel']);
    expect(dev.scenarios['retry-decision.retry']?.steps.map(s => s.key)).toEqual(['fresh', 'reuse']);
  });
  it('publishes every feature with a visible design journey while keeping unpicked alternatives private', () => {
    expect(published.entryIds).toEqual([...order, 'film_form', 'viz_plugin', 'sampling-proof']);
    expect(published.features.film_form!.pick).toBe('film_form.a-chapters');
    expect(published.works['film_form.b-timeline']).toBeUndefined();
    expect(published.features.viz_plugin!.pick).toBe('viz_plugin.a-narrative-viz');
    // 采样证据是同项目独立作品；不会伪装成新的产品 Feature 或替换历史方案。
    expect(published.features['sampling-proof']).toBeUndefined();
    expect(published.works['sampling-proof']).toMatchObject({ id: 'sampling-proof' });
    expect(published.works['sampling-proof']).not.toHaveProperty('featureId');
    expect(Object.values(published.scenarios).filter(s => s.workId === 'sampling-proof').map(s => s.id)).toEqual(['sampling-proof.decode', 'sampling-proof.relay']);
    expect(Object.keys(published.works)).toHaveLength(order.length + 3);
    expect(published.works['workbench_origin.a-fold']).toBeUndefined();
    expect(published.works['authoring_model.a-data']).toBeUndefined();
    for (const feature of [...original.entryIds, 'mobile_watch', 'content_i18n', 'storage_quota', 'cloud_usage', 'share_visibility']) {
      const picked = Object.values(published.works).find(o => o.featureId === feature)!;
      const story = published.scenarios[`${picked.id}.design_journey`];
      expect(story, feature).toBeDefined();
      expect(story!.steps[0]!.action.type).toBe('card');
      expect(story!.steps.at(-1)!.key).toBe('design-current-boundary');
      expect(story!.steps.some(s => s.kind === 'user')).toBe(true);
      const result = replay(published, story!.id);
      expect(result.diagnostics, feature).toEqual([]);
      expect(result.reached).toBe(story!.steps.length);
    }
    for (const id of ['workbench_origin.b-mode.history', 'authoring_model.b-tsx.evolution', 'feature_diff.a-immutable.rationale'])
      expect(published.scenarios[id], id).toBeDefined();
  });
  it('replays every scenario to completion after route and layout namespacing', () => {
    for (const project of [dev, published]) for (const scenario of Object.values(project.scenarios)) {
      const result = replay(project, scenario.id);
      expect(result.diagnostics, `${project.mode}:${scenario.id}`).toEqual([]);
      expect(result.reached, scenario.id).toBe(scenario.steps.length);
    }
  });
});
