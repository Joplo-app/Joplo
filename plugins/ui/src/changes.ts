import { choiceChapter, key, text, validId } from './choice-chapter.ts';
import { chapter, type Chapter } from '@joplo-app/kit';
import { callsite, createNode, isBind, type JNode } from '@joplo-app/kit/node';
import type { PluginReport } from '@joplo-app/kit/plugin';
import { ChangeSequence } from './components.ts';

type Cell = number | string;
export type ChangeField = { label: string; initial: Cell };
export type ChangeStep<K extends string = string> = {
  key: string;
  action: string;
  set: Partial<Record<K, Cell>>;
  reason?: string;
  code?: string;
};
export type ChangesSpec<K extends string = string> = {
  id: string;
  question: string;
  fields: Record<K, ChangeField>;
  steps: readonly ChangeStep<NoInfer<K>>[];
};

export type ChangeOption = {
  value: string;
  label: string;
  reason?: string;
  updates: { index: number; next: Cell }[];
};

const cell = (v: unknown): v is Cell => text(v) || Number.isFinite(v);
const record = (v: unknown): v is Record<string, unknown> => !!v && typeof v === 'object' && !Array.isArray(v);

/** Compile sparse author data to indexed changes. Never send field keys, extra
 * review notes, or repeated copies of the entire state to a viewer. */
export function checkChanges(node: Readonly<JNode>, report: PluginReport): JNode {
  const { source } = node;
  const { fields, steps, id, question, ...props } = node.props;
  if (!validId(id)) report('CHANGES_ID', 'Give ChangeSequence a non-reserved id starting with a letter, e.g. "stock".', source);
  if (!text(question)) report('CHANGES_QUESTION', 'Ask one question about what changes.', source);
  const entries = record(fields) ? Object.entries(fields) : [];
  if (!entries.length) report('CHANGES_FIELDS', 'Provide fields as {name: {label, initial}}.', source);
  const labels = new Set<string>();
  const indices = new Map<string, number>();
  const rows: ChangeField[] = [];
  for (const [name, field] of entries) {
    if (!validId(name) || !record(field) || !text(field.label) || !cell(field.initial) || labels.has(field.label.trim())) {
      report('CHANGES_FIELD', `fields.${name} needs a valid key, distinct label and finite number or nonempty text as initial.`, source);
      continue;
    }
    labels.add(field.label.trim());
    indices.set(name, rows.length);
    rows.push({ label: field.label, initial: field.initial });
  }
  if (!Array.isArray(steps) || !steps.length) report('CHANGES_STEPS', 'Add a step with key, action and set.', source);
  const values = rows.map(row => row.initial);
  const options: ChangeOption[] = [];
  const codeSamples: (string | null)[] = [];
  const keys = new Set<string>();
  for (const [i, step] of (Array.isArray(steps) ? steps : []).entries()) {
    if (!key(step?.key) || keys.has(step.key) || !text(step.action) || !record(step.set)) {
      report('CHANGES_STEP', `steps[${i}] needs a distinct stable key like "reserve", action and set object.`, source);
      continue;
    }
    keys.add(step.key);
    for (const field of ['reason', 'code']) {
      if (step[field] !== undefined && !text(step[field])) report('CHANGES_TEXT', `steps[${i}].${field} must be nonempty text or omitted.`, source);
    }
    const updates: ChangeOption['updates'] = [];
    for (const [name, next] of Object.entries(step.set)) {
      const index = indices.get(name);
      if (index === undefined || !cell(next)) {
        report('CHANGES_UPDATE', `steps[${i}].set.${name} needs a declared field and a finite number or nonempty text.`, source);
      } else if (String(values[index]) !== String(next)) {
        updates.push({ index, next });
        values[index] = next;
      }
    }
    if (!updates.length) report('CHANGES_UNCHANGED', `steps[${i}] has no visible change. Set a different value or merge this explanation into the preceding step.`, source);
    options.push({ value: step.key, label: step.action, updates, ...(text(step.reason) ? { reason: step.reason } : {}) });
    codeSamples.push(text(step.code) ? step.code : null);
  }
  for (const value of [props.value, props.defaultValue]) {
    if (value !== undefined && !isBind(value) && (!text(value) || !keys.has(value))) {
      report('CHANGES_SELECTION', 'Use a step key for value or defaultValue. Omit both to start at the initial state.', source);
    }
  }
  return { ...node, children: [], props: { ...props, id, question, fields: rows, options, codeSamples } };
}

export function changes<K extends string>(spec: ChangesSpec<K>): { stage: JNode; scenarios: Record<string, Chapter> } {
  const { id, question, fields, steps } = spec ?? {};
  const source = callsite(3);
  const stage = createNode(ChangeSequence, { id, question, fields, steps });
  stage.source = source;
  return choiceChapter(stage, chapter(question), 'changes', Array.isArray(steps)
    ? steps.map(step => ({ value: step?.key, caption: step?.action, reason: step?.reason })) : []);
}
