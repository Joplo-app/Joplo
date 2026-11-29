/**
 * Public viewer-facing provenance & evidence context (sources + evidence claims).
 * Keeps authoring-time checks strict while staying cleanly separable from browser runtime.
 */
import type { AudienceContext as KitAudienceContext, ContextRefs as KitContextRefs } from '@joplo-app/kit';
import {
  EVIDENCE_KINDS,
  Id,
  TEST_STATUSES,
  type AudienceContext,
  type AudienceEvidence,
  type AudienceSource,
  type ContextRefs,
  type Project,
  type Scenario,
  type Work,
} from './schema.ts';
import type { Diagnostic } from './result.ts';

type ReportErr = (code: string, message: string, at?: string) => void;

const validId = (value: unknown): value is string => typeof value === 'string' && Id.safeParse(value).success;
const validUrl = (value: string): boolean => /^https?:\/\/\S+$/.test(value);
const cleanText = (value: unknown): string | null => (typeof value === 'string' && value.trim() ? value.trim() : null);
const cleanList = (value: unknown): string[] | undefined => {
  if (!Array.isArray(value)) return undefined;
  const items = value.map(cleanText).filter((v): v is string => v !== null);
  return items.length ? [...new Set(items)] : undefined;
};

/** Compile & validate work.context once scenarios for that work are compiled. */
export function compileWorkContext(
  raw: KitAudienceContext | undefined,
  workId: string,
  _scenarios: Record<string, Scenario>,
  err: ReportErr,
  at?: string,
): AudienceContext | undefined {
  if (raw === undefined) return undefined;
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    err('CONTEXT_EVIDENCE_INVALID', `Work ${workId} context must be an object with optional sources and evidence maps`, at);
    return undefined;
  }

  const sources: Record<string, AudienceSource> = {};
  if (raw.sources !== undefined) {
    if (!raw.sources || typeof raw.sources !== 'object' || Array.isArray(raw.sources)) {
      err('CONTEXT_EVIDENCE_INVALID', `Work ${workId} context.sources must be a record of id -> { title, url?, citation? }`, at);
    } else {
      for (const [id, entry] of Object.entries(raw.sources)) {
        if (!validId(id)) {
          err('CONTEXT_EVIDENCE_INVALID', `Work ${workId} context.sources key "${id}" is not a valid ID`, at);
          continue;
        }
        if (!entry || typeof entry !== 'object' || Array.isArray(entry)) {
          err('CONTEXT_EVIDENCE_INVALID', `Work ${workId} context.sources.${id} must be an object`, at);
          continue;
        }
        const title = cleanText(entry.title);
        if (!title) {
          err('CONTEXT_EVIDENCE_INVALID', `Work ${workId} context.sources.${id}.title must be a non-empty string`, at);
          continue;
        }
        let url: string | undefined;
        if (entry.url !== undefined) {
          const u = cleanText(entry.url);
          if (!u || !validUrl(u)) {
            err('CONTEXT_EVIDENCE_INVALID', `Work ${workId} context.sources.${id}.url must start with http:// or https://`, at);
          } else {
            url = u;
          }
        }
        const citation = entry.citation !== undefined ? cleanText(entry.citation) ?? undefined : undefined;
        sources[id] = { title, ...(url ? { url } : {}), ...(citation ? { citation } : {}) };
      }
    }
  }

  const evidence: Record<string, AudienceEvidence> = {};
  if (raw.evidence !== undefined) {
    if (!raw.evidence || typeof raw.evidence !== 'object' || Array.isArray(raw.evidence)) {
      err('CONTEXT_EVIDENCE_INVALID', `Work ${workId} context.evidence must be a record of id -> evidence entry`, at);
    } else {
      for (const [id, entry] of Object.entries(raw.evidence)) {
        if (!validId(id)) {
          err('CONTEXT_EVIDENCE_INVALID', `Work ${workId} context.evidence key "${id}" is not a valid ID`, at);
          continue;
        }
        if (!entry || typeof entry !== 'object' || Array.isArray(entry)) {
          err('CONTEXT_EVIDENCE_INVALID', `Work ${workId} context.evidence.${id} must be an object`, at);
          continue;
        }
        const statement = cleanText(entry.statement);
        if (!statement) {
          err('CONTEXT_EVIDENCE_INVALID', `Work ${workId} context.evidence.${id}.statement must be a non-empty string`, at);
          continue;
        }
        if (!EVIDENCE_KINDS.includes(entry.kind)) {
          err('CONTEXT_EVIDENCE_INVALID', `Work ${workId} context.evidence.${id}.kind must be one of ${EVIDENCE_KINDS.join(', ')}`, at);
          continue;
        }
        let testStatus: AudienceEvidence['testStatus'];
        if (entry.testStatus !== undefined) {
          if (!TEST_STATUSES.includes(entry.testStatus)) {
            err('CONTEXT_EVIDENCE_INVALID', `Work ${workId} context.evidence.${id}.testStatus must be one of ${TEST_STATUSES.join(', ')}`, at);
          } else {
            testStatus = entry.testStatus;
          }
        }
        const sourceRefs = cleanList(entry.sourceRefs);
        if (sourceRefs) {
          for (const ref of sourceRefs) {
            if (!Object.hasOwn(sources, ref)) {
              err('CONTEXT_REFERENCE_UNKNOWN', `Work ${workId} context.evidence.${id} references unknown source "${ref}"`, at);
            }
          }
        }
        if (entry.kind === 'source_fact' && (!sourceRefs || !sourceRefs.length)) {
          err('CONTEXT_EVIDENCE_INVALID', `Work ${workId} context.evidence.${id} has kind "source_fact" without sourceRefs; add a source or downgrade kind`, at);
        }
        if (entry.kind === 'observed_execution' && testStatus === 'not_run') {
          err('CONTEXT_EVIDENCE_INVALID', `Work ${workId} context.evidence.${id} cannot be both "observed_execution" and testStatus "not_run"`, at);
        }
        const conditions = cleanList(entry.conditions);
        const unknowns = cleanList(entry.unknowns);
        evidence[id] = {
          statement,
          kind: entry.kind,
          ...(sourceRefs?.length ? { sourceRefs: sourceRefs.filter(r => Object.hasOwn(sources, r)) } : {}),
          ...(conditions ? { conditions } : {}),
          ...(testStatus ? { testStatus } : {}),
          ...(unknowns ? { unknowns } : {}),
        };
      }
    }
  }

  const out: AudienceContext = {
    ...(Object.keys(sources).length ? { sources } : {}),
    ...(Object.keys(evidence).length ? { evidence } : {}),
  };
  return Object.keys(out).length ? out : undefined;
}

/** Normalize & validate scenario/step context references against the owning work's compiled context. */
export function resolveContextRefs(
  raw: KitContextRefs | undefined,
  ownerLabel: string,
  workContext: AudienceContext | undefined,
  err: ReportErr,
  at?: string,
): ContextRefs | undefined {
  if (raw === undefined) return undefined;
  const ev = cleanList(raw.evidence);
  const validEv: string[] = [];
  for (const id of ev ?? []) {
    if (!workContext?.evidence || !Object.hasOwn(workContext.evidence, id)) {
      err('CONTEXT_REFERENCE_UNKNOWN', `${ownerLabel} references unknown context.evidence "${id}"`, at);
    } else validEv.push(id);
  }
  return validEv.length ? { evidence: validEv } : undefined;
}

/** Validate external/hand-authored IR context references in validate(). */
export function validateProjectContext(
  project: Project,
  included: (workId?: string | null) => boolean,
  emit: (severity: Diagnostic['severity'], code: string, message: string, at: string | undefined, ref?: Diagnostic['ref'], source?: Diagnostic['source']) => void,
): void {
  for (const work of Object.values(project.works)) {
    if (!included(work.id) || !work.context) continue;
    const ctx = work.context;
    const sources = ctx.sources ?? {};
    for (const [id, ev] of Object.entries(ctx.evidence ?? {})) {
      for (const sref of ev.sourceRefs ?? []) {
        if (!Object.hasOwn(sources, sref))
          emit('error', 'CONTEXT_REFERENCE_UNKNOWN', `Work ${work.id} context.evidence.${id} references unknown source "${sref}"`, work.source, { kind: 'work', id: work.id, workId: work.id }, 'reference');
      }
      if (ev.kind === 'source_fact' && !(ev.sourceRefs?.length))
        emit('error', 'CONTEXT_EVIDENCE_INVALID', `Work ${work.id} context.evidence.${id} has kind "source_fact" without sourceRefs`, work.source, { kind: 'work', id: work.id, workId: work.id });
      if (ev.kind === 'observed_execution' && ev.testStatus === 'not_run')
        emit('error', 'CONTEXT_EVIDENCE_INVALID', `Work ${work.id} context.evidence.${id} cannot be both "observed_execution" and "not_run"`, work.source, { kind: 'work', id: work.id, workId: work.id });
    }
  }
  for (const sc of Object.values(project.scenarios)) {
    if (!included(sc.workId)) continue;
    const ctx = project.works[sc.workId]?.context;
    const checkRefs = (refs: ContextRefs | undefined, label: string, at: string | undefined) => {
      if (!refs) return;
      for (const id of refs.evidence ?? [])
        if (!ctx?.evidence || !Object.hasOwn(ctx.evidence, id))
          emit('error', 'CONTEXT_REFERENCE_UNKNOWN', `${label} references unknown context.evidence "${id}"`, at, { kind: 'scenario', id: sc.id, workId: sc.workId }, 'reference');
    };
    checkRefs(sc.context, `Scenario ${sc.id}`, sc.source);
    for (const st of sc.steps) checkRefs(st.context, `Step ${st.id}`, st.source ?? sc.source);
  }
}

/** Prune work.context for scoped shares so unreferenced evidence and sources never leak. */
export function pruneWorkContext(work: Work, keptScenarioIds: ReadonlySet<string>, scenarios: Record<string, Scenario>): AudienceContext | undefined {
  const ctx = work.context;
  if (!ctx) return undefined;
  const usedEv = new Set<string>();
  for (const sid of keptScenarioIds) {
    const sc = scenarios[sid];
    if (!sc || sc.workId !== work.id) continue;
    for (const id of sc.context?.evidence ?? []) usedEv.add(id);
    for (const st of sc.steps) {
      for (const id of st.context?.evidence ?? []) usedEv.add(id);
    }
  }
  const usedSrc = new Set<string>();
  const evidence: Record<string, AudienceEvidence> = {};
  for (const id of usedEv) {
    const item = ctx.evidence?.[id];
    if (!item) continue;
    evidence[id] = item;
    for (const sr of item.sourceRefs ?? []) usedSrc.add(sr);
  }
  const sources: Record<string, AudienceSource> = {};
  for (const id of usedSrc) {
    const item = ctx.sources?.[id];
    if (item) sources[id] = item;
  }
  const out: AudienceContext = {
    ...(Object.keys(sources).length ? { sources } : {}),
    ...(Object.keys(evidence).length ? { evidence } : {}),
  };
  return Object.keys(out).length ? out : undefined;
}

export {
  contextFor,
  type ResolvedContextEvidence,
  type ResolvedContextSource,
  type ViewerContextSnapshot,
} from './context-view.ts';
