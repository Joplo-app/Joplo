import { narrate, type Chapter } from '@joplo-app/kit';
import type { JNode } from '@joplo-app/kit/node';

export const text = (v: unknown): v is string => typeof v === 'string' && v.trim().length > 0;
export const key = (v: unknown): v is string => text(v) && /^[A-Za-z][\w-]{0,63}$/.test(v);
export const validId = (v: unknown): v is string => key(v) && v !== 'prototype' && !Object.hasOwn(Object.prototype, v);

type Selection = { value: string; caption: string; reason?: string };

/** Use the exact same chapter protocol for alternative paths and ordered
 * actions. Keep malformed input reachable by the plugin diagnostics, even
 * for an id like "__proto__" that a scenario dictionary would drop. */
export function choiceChapter(stage: JNode, play: Chapter, fallback: string, choices: readonly Selection[]) {
  const id = validId(stage.props.id) ? stage.props.id : fallback;
  const seen = new Set<string>();
  for (const { value, caption, reason } of choices) {
    if (!key(value) || !text(caption) || seen.has(value)) continue;
    seen.add(value);
    play.select(id, value, caption, narrate(text(reason) ? reason : false)).key(value);
    play.steps.at(-1)!.source = stage.source;
  }
  return { stage, scenarios: { [id]: play } };
}
