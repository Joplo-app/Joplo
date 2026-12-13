import type { ChangeField, ChangeOption } from './changes.ts';

/** Recompute from initial values, independent of seek direction and exploration. */
export function changeFrame(fields: ChangeField[], options: ChangeOption[], selected: number) {
  const before = fields.map(field => field.initial);
  for (let i = 0; i < selected; i++) {
    for (const { index, next } of options[i]!.updates) before[index] = next;
  }
  const after = before.slice();
  for (const { index, next } of options[selected]?.updates ?? []) after[index] = next;
  return fields.map(({ label }, i) => ({ label, before: before[i]!, after: after[i]! }));
}
