import { choiceChapter, key, text, validId } from './choice-chapter.ts';
import { chapter, type Chapter } from '@joplo-app/kit';
import { callsite, createNode, isBind, type JNode } from '@joplo-app/kit/node';
import type { PluginReport } from '@joplo-app/kit/plugin';
import { DecisionMap } from './components.ts';

export type DecisionOption = {
  value: string;
  label: string;
  result: string;
  reason?: string;
  /** Literal source or pseudocode. Display only, never evaluated or translated. */
  code?: string;
};
export type DecisionSpec = {
  id: string;
  question: string;
  condition: string;
  action: string;
  invariant?: string;
  options: readonly DecisionOption[];
};


// A structurally compatible record may carry private review notes. Neither the
// helper nor the JSX form should copy those into a publishable scene.
function publicOption(item: DecisionOption) {
  return { value: item?.value, label: item?.label, result: item?.result,
    ...(item?.reason === undefined ? {} : { reason: item.reason }) };
}

export function checkDecision(node: Readonly<JNode>, report: PluginReport): JNode {
  const { props, source } = node;
  if (!validId(props.id)) {
    report('DECISION_ID', 'Give DecisionMap a non-reserved id like "retry" (1–64 letters, digits, underscores or hyphens, starting with a letter). Avoid prototype and Object.prototype names.', source);
  }
  for (const key of ['question', 'condition', 'action']) {
    if (!text(props[key])) report('DECISION_TEXT', `DecisionMap needs nonempty ${key} text`, source);
  }
  if (props.invariant !== undefined && !text(props.invariant)) report('DECISION_TEXT', 'Omit invariant or give the shared fact as text', source);
  const options = props.options;
  if (!Array.isArray(options) || options.length < 2 || options.length > 4) {
    report('DECISION_OPTIONS', 'Give DecisionMap 2–4 options for the same action. Split larger comparisons into separate questions.', source);
    return { ...node, children: [], props: { ...props, options: [], codeSamples: [] } };
  }
  const values = new Set<string>();
  const labels = new Set<string>();
  for (const [i, item] of options.entries()) {
    if (!key(item?.value) || !text(item.label) || !text(item.result)) {
      report('DECISION_OPTION', `options[${i}] needs a stable value (e.g. "keep"), label and visible result`, source);
      continue;
    }
    if (values.has(item.value) || labels.has(item.label.trim()) || values.has(item.label.trim()) || labels.has(item.value)) {
      report('DECISION_DUPLICATE', `options[${i}] repeats a value or label. Give each path a distinct key and name.`, source);
    }
    for (const key of ['code', 'reason']) if (item[key] !== undefined && !text(item[key])) {
      report('DECISION_TEXT', `options[${i}].${key} must be nonempty text or omitted`, source);
    }
    values.add(item.value);
    labels.add(item.label.trim());
  }
  for (const key of ['value', 'defaultValue']) {
    const v = props[key];
    if (v !== undefined && !isBind(v) && (!text(v) || !values.has(v))) report('DECISION_SELECTION', `${key} must refer to an option value`, source);
  }
  // Choice values travel through the same translation path as select actions.
  // Literal source stays outside this text subtree, positionally paired even
  // if two locales use different values or some rows have no code.
  const codeSamples = options.map(item => text(item?.code) ? item.code : null);
  return { ...node, children: [], props: { ...props, options: options.map(publicOption), codeSamples } };
}

/** Expand at authoring time. The normal chapter, inputs, review anchors, and
 * public IR stay authoritative during playback and audience exploration. */
export function decision(spec: DecisionSpec): { stage: JNode; scenarios: Record<string, Chapter> } {
  const source = callsite(3);
  const { id, question, action, condition, invariant, options } = spec ?? {};
  const stage = createNode(DecisionMap, {
    id, question, action, condition, invariant,
    options: Array.isArray(options) ? options.map(item => ({
      ...publicOption(item), ...(item?.code === undefined ? {} : { code: item.code }),
    })) : options,
  });
  stage.source = source;
  return choiceChapter(stage, chapter(action, { description: condition }), 'decision', Array.isArray(options)
    ? options.map(option => ({ value: option?.value, caption: option?.result, reason: option?.reason })) : []);
}
