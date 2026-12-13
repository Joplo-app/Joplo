import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { Project } from '@joplo-app/core';
import { controlTarget, revealControlChoice } from '../src/renderer/control-target';
import { scrollPoint } from '../src/renderer/scroll-state';
import { DemoController } from '../src/runtime/demo';

beforeEach(() => {
  vi.stubGlobal('CSS', { escape: (s: string) => s });
  vi.stubGlobal('getComputedStyle', (el: { visibility?: string }) => ({ visibility: el.visibility ?? 'visible' }));
});
afterEach(() => { vi.unstubAllGlobals(); vi.useRealTimers(); });

function fixture(rotated = false) {
  // Same 720×480 stage at half scale, inside the 844×390 WatchView. On a
  // portrait-locked phone CSS maps each layout point (x, y) to (390-y, x).
  const host = { getBoundingClientRect: () => ({ left: 0, top: 0, width: 390, height: 844, right: 390, bottom: 844 }) };
  const rotation = (selector: string) => rotated && selector === '[data-jrotated]' ? host : null;
  const stageBox = rotated
    ? { left: 96, top: 124, width: 240, height: 360, right: 336, bottom: 484 }
    : { left: 124, top: 54, width: 360, height: 240, right: 484, bottom: 294 };
  // The same choice at x=12, y=90, w=220, h=80 in unscaled stage units.
  const rowBox = rotated
    ? { left: 251, top: 130, width: 40, height: 110, right: 291, bottom: 240 }
    : { left: 130, top: 99, width: 110, height: 40, right: 240, bottom: 139 };
  const rows: unknown[] = [];
  const control = { querySelectorAll: (selector: string) => selector === '[data-jchoice="second"]' ? rows : [], hasAttribute: () => false };
  const item = (owner = control, hidden = false) => ({
    closest: (selector: string) => selector === '[data-jcontrol]' ? owner : hidden ? {} : rotation(selector),
    getBoundingClientRect: () => rowBox,
    getClientRects: () => [{}],
    hasAttribute: (name: string) => name === 'data-jchoice',
    dispatchEvent: vi.fn(),
  });
  const stage = {
    dataset: {},
    closest: rotation,
    offsetWidth: 720,
    getBoundingClientRect: () => stageBox,
    querySelector: (selector: string) => selector === '[data-jcontrol="rule"]' ? control : null,
    contains: () => true,
  } as unknown as HTMLElement;
  return { stage, control, item, rows };
}

it('ignores nested, collapsed and hidden copies and leaves passive measurements side-effect free', () => {
  const { stage, control, item, rows } = fixture();
  const visible = item();
  rows.push(item({ ...control }), item(control, true), { ...item(), getClientRects: () => [] }, { ...item(), visibility: 'hidden' });
  expect(controlTarget(stage, 'rule', 'second')).toBe(control);
  rows.push(visible);
  expect(controlTarget(stage, 'rule', 'second')).toBe(visible);
  expect(visible.dispatchEvent).not.toHaveBeenCalled();
  expect(controlTarget(stage, 'rule')).toBe(control);
  expect(controlTarget(stage, 'absent', 'second')).toBeNull();
  revealControlChoice(controlTarget(stage, 'rule', 'unavailable')!);
  expect(visible.dispatchEvent).not.toHaveBeenCalled();
});

it.each([false, true])('reveals the row before aiming the cursor and ripple at its center (rotated=%s)', async rotated => {
  vi.useFakeTimers();
  const { stage, item, rows } = fixture(rotated);
  const events: string[] = [];
  const row = item();
  rows.push({
    ...row,
    dispatchEvent(event: Event) { if (event.bubbles) events.push(event.type); },
    getBoundingClientRect() {
      events.push('measure');
      return row.getBoundingClientRect();
    },
  });
  const project = Project.parse({
    entryIds: ['example'], schemaVersion: 3, name: 'Choice', mode: 'dev',
    works: { example: { id: 'example', key: 'example', title: 'Choice', summary: 'Select a row', roles: [] } },
    plugins: { ui: { id: 'ui', title: 'UI', components: { Group: { interactive: true } } } },
    scenes: { s: { id: 's', workId: 'example', route: '/', name: 'Home', root: {
      id: 'rule', type: 'ui:Group', props: { options: ['first', 'second'] },
      traits: { input: 'single', native: { action: 'select', prop: 'value' }, choices: { prop: 'options' } },
    } } },
    scenarios: { show: { id: 'show', workId: 'example', name: 'Retry', mock: { label: 'Retry', outcome: 'success' },
      initial: { sceneId: 's' }, steps: [{ id: 'show#1', kind: 'user', caption: 'Reuse', action: { type: 'select', target: 'rule', value: 'second' } }] } },
  });
  const controller = new DemoController();
  controller.setProject(project, 1);
  controller.setScenario('show');
  controller.setStageEl(stage);
  const cursor = { style: { transform: '' } };
  controller.setCursorEl(cursor as HTMLElement);
  let ripple: { x: number; y: number } | null = null;
  const unsubscribe = controller.subscribe(() => { ripple ??= controller.getSnapshot().ripple; });
  const step = controller.next();
  await vi.runAllTimersAsync();
  await step;
  unsubscribe();
  expect(events.slice(0, 3)).toEqual(['joplo:reveal-choice', 'measure', 'measure']);
  expect(cursor.style.transform).toBe('translate(122px, 130px)');
  expect(ripple).toMatchObject({ x: 122, y: 130 });
  expect(controller.getSnapshot().state?.inputs.rule).toBe('second');
  controller.stop();
});

it.each([false, true])('keeps scripted scroll destinations in local stage coordinates (rotated=%s)', rotated => {
  const { stage, item } = fixture(rotated);
  const scroller = Object.assign(stage, { scrollLeft: 3, scrollTop: 7, querySelector: () => item() });
  expect(scrollPoint(scroller, 'destination')).toEqual({ x: 15, y: 97 });
  expect(scrollPoint(scroller, { x: 30, y: 50 })).toEqual({ x: 30, y: 50 });
});
