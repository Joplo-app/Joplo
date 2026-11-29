/**
 * Browser-safe, zero-Zod read-only selector for public viewer-facing provenance & evidence.
 * Imported by both @joplo-app/core/runtime and published site core-lite.ts without pulling schema/zod.
 */
import type { AudienceEvidence, AudienceSource, Project } from './schema.ts';

export type ResolvedContextEvidence = AudienceEvidence & { id: string; scope: 'step' | 'scenario' };
export type ResolvedContextSource = AudienceSource & { id: string };

export type ViewerContextSnapshot = {
  expected: string;
  /** Evidence claims linked to current step or scenario (step first, deduplicated). */
  evidence: ResolvedContextEvidence[];
  /** Sources referenced by the current step/scenario evidence. */
  sources: ResolvedContextSource[];
  /** All sources declared on this work for secondary provenance lookup. */
  allSources: ResolvedContextSource[];
  /** True only when there is actual evidence or source provenance to inspect (not merely scenario.expected). */
  hasAny: boolean;
};

/** Browser-safe read-only selector for PlayerPage / WatchView / ContextDrawer. */
export function contextFor(project: Project, scenarioId: string | null | undefined, shownPosition: number): ViewerContextSnapshot {
  const empty: ViewerContextSnapshot = { expected: '', evidence: [], sources: [], allSources: [], hasAny: false };
  if (!scenarioId) return empty;
  const sc = project.scenarios[scenarioId];
  if (!sc) return empty;
  const work = project.works[sc.workId];
  const ctx = work?.context;
  const step = shownPosition > 0 ? sc.steps[shownPosition - 1] : undefined;

  const seenEv = new Set<string>();
  const evidence: ResolvedContextEvidence[] = [];
  for (const id of step?.context?.evidence ?? []) {
    const item = ctx?.evidence?.[id];
    if (item && !seenEv.has(id)) {
      seenEv.add(id);
      evidence.push({ ...item, id, scope: 'step' });
    }
  }
  for (const id of sc.context?.evidence ?? []) {
    const item = ctx?.evidence?.[id];
    if (item && !seenEv.has(id)) {
      seenEv.add(id);
      evidence.push({ ...item, id, scope: 'scenario' });
    }
  }

  const refSrcIds = new Set<string>();
  for (const item of evidence) for (const s of item.sourceRefs ?? []) refSrcIds.add(s);

  const sources: ResolvedContextSource[] = [];
  for (const id of refSrcIds) {
    const item = ctx?.sources?.[id];
    if (item) sources.push({ ...item, id });
  }
  const allSources: ResolvedContextSource[] = Object.entries(ctx?.sources ?? {}).map(([id, item]) => ({ ...item, id }));
  const expected = sc.expected?.trim() ?? '';
  const hasAny = Boolean(evidence.length || sources.length || allSources.length);
  return { expected, evidence, sources, allSources, hasAny };
}
