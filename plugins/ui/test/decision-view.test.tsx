import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, expect, it, vi } from 'vitest';
import { flow } from '@joplo-app/kit';
import { stateAt } from '@joplo-app/core';
import { localizeProject } from '../../../packages/core/src/content-i18n.ts';
import { I18nProvider } from '../../../packages/web/src/i18n/context';
import { Stage } from '../../../packages/web/src/renderer/Stage';
import { registerPluginRuntime } from '../../../packages/web/src/renderer/plugins';
import { revealChoice } from '../src/reveal-choice.ts';
import { DecisionMap } from '../src/plugin.ts';
import runtime from '../src/runtime.tsx';
import { build, h, scenario } from './fixture.ts';

registerPluginRuntime(runtime);
afterEach(() => { vi.unstubAllGlobals(); });

it('renders literal code, including binding-shaped examples, beside the localized active choice', () => {
  const tree = h(DecisionMap, {
    id: 'lookup', question: 'Which result?', condition: 'Signed in', action: 'Look up', defaultValue: 'latest',
    options: [
      { value: 'latest', label: 'Latest', result: 'Fetch again', code: '$data.user' },
      { value: 'cached', label: 'Cached', result: 'Use copy', code: '$data.cache' },
    ],
  });
  const { project } = build(tree, flow('Show', { start: '/' }).select('lookup', 'cached'), {
    data: { user: { name: 'private name' }, cache: 'private value' },
  });
  project!.i18n = { default: 'en', locales: ['en', 'ja'], messages: { ja: {
    latest: '最新', cached: '保存済み', '$data.user': 'bad translation',
  } } };
  const p = localizeProject(project!, 'ja');
  const html = (step: number) => renderToStaticMarkup(<I18nProvider explicit="en">
    <Stage project={p} state={stateAt(p, scenario, step)} mode="render" theme="sketch"
      viewportOverride={{ width: 360, height: 540 }} animate={false} />
  </I18nProvider>);
  const initial = html(0);
  const selected = (markup: string) => markup.match(/<button\b[^>]*>/g)?.find(tag => tag.includes('aria-pressed="true"'));
  expect(selected(initial)).toContain('data-jchoice="最新"');
  expect(selected(html(1))).toContain('data-jchoice="保存済み"');
  expect(initial).not.toMatch(/private|bad translation/);
  expect([...initial.matchAll(/<code[^>]*>(.*?)<\/code>/g)].map(m => m[1]!.replace(/<[^>]*>/g, '')))
    .toEqual(['$data.user', '$data.cache']);
});

it('reveals clipped choices inside a scaled stage without moving a visible row or an outer scroller', () => {
  vi.stubGlobal('getComputedStyle', () => ({ paddingTop: '40px', paddingBottom: '50px' }));
  const rect = (top: number, height: number) => ({ left: 0, top, width: 180, height });
  const section = {
    offsetHeight: 360, clientHeight: 360, clientTop: 0, scrollHeight: 1200, scrollTop: 0,
    getBoundingClientRect: () => rect(70, 180),
  };
  const show = (top: number, height = 120) => {
    const row = { getBoundingClientRect: () => rect(70 + (top - section.scrollTop) * 0.5, height * 0.5) };
    revealChoice(section as unknown as HTMLElement, row as unknown as HTMLElement);
    return section.scrollTop;
  };
  expect(show(90)).toBe(0);
  expect(show(560)).toBe(370);
  expect(show(560)).toBe(370);
  expect(show(160)).toBe(120);
  expect(show(660, 420)).toBe(660);
});
