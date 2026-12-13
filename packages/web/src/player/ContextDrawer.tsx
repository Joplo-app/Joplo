import { JAction } from '@/lib/juice';
import { useEffect } from 'react';
import { BookOpen, ExternalLink, X } from 'lucide-react';
import type { EvidenceKind, ResolvedContextEvidence, TestStatus, ViewerContextSnapshot } from '@joplo-app/core/runtime';
import { useI18n } from '../i18n/context';
import { cn } from '@/lib/utils';

type Labels = {
  drawerTitle: string;
  drawerButton: string;
  close: string;
  ccOn: string;
  ccOff: string;
  evidenceSection: string;
  sourcesSection: string;
  conditions: string;
  unknowns: string;
  thisStep: string;
  thisScenario: string;
  kind: Record<EvidenceKind, string>;
  testStatus: Record<TestStatus, string>;
};

export function useContextLabels(): Labels {
  const { t } = useI18n();
  const p = t.player;
  return {
    drawerTitle: p.contextDrawerTitle,
    drawerButton: p.contextDrawerButton,
    close: p.contextClose,
    ccOn: p.contextCcOn,
    ccOff: p.contextCcOff,
    evidenceSection: p.contextEvidenceSection,
    sourcesSection: p.contextSourcesSection,
    conditions: p.contextConditions,
    unknowns: p.contextUnknowns,
    thisStep: p.contextThisStep,
    thisScenario: p.contextThisScenario,
    kind: {
      source_fact: p.contextKindSourceFact,
      observed_execution: p.contextKindObserved,
      inference: p.contextKindInference,
      proposal: p.contextKindProposal,
      illustrative_model: p.contextKindIllustrative,
      unknown: p.contextKindUnknown,
    },
    testStatus: {
      passed: p.contextStatusPassed,
      failed: p.contextStatusFailed,
      not_run: p.contextStatusNotRun,
    },
  };
}

function kindTone(kind: EvidenceKind): string {
  switch (kind) {
    case 'source_fact':
    case 'observed_execution':
      return 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/30';
    case 'illustrative_model':
    case 'proposal':
      return 'bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/30';
    case 'unknown':
      return 'bg-rose-500/15 text-rose-700 dark:text-rose-300 border-rose-500/30';
    default:
      return 'bg-sky-500/15 text-sky-700 dark:text-sky-300 border-sky-500/30';
  }
}

function statusTone(status: TestStatus): string {
  if (status === 'passed') return 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/30';
  return 'bg-rose-500/15 text-rose-700 dark:text-rose-300 border-rose-500/30';
}

export function ContextDrawer({
  open,
  ctx,
  dark,
  onClose,
}: {
  open: boolean;
  ctx: ViewerContextSnapshot;
  dark?: boolean;
  onClose: () => void;
}) {
  const L = useContextLabels();
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        onClose();
      }
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [open, onClose]);

  if (!open) return null;

  const shownSources = ctx.sources.length ? ctx.sources : ctx.allSources;

  const renderEvidence = (ev: ResolvedContextEvidence) => (
    <li key={ev.id} className="flex flex-col gap-1.5 rounded-[12px] bg-[var(--juice-w6)] p-3 text-[12.5px] leading-[1.5]">
      <div className="flex flex-wrap items-center gap-1.5">
        <span className={cn('rounded-full border px-2 py-0.5 text-[11px] font-semibold', kindTone(ev.kind))}>
          {L.kind[ev.kind]}
        </span>
        {ev.testStatus ? (
          <span className={cn('rounded-full border px-2 py-0.5 font-jb-mono text-[11px] font-semibold', statusTone(ev.testStatus))}>
            {L.testStatus[ev.testStatus]}
          </span>
        ) : null}
        <span className="ml-auto text-[11px] text-jb-faint">{ev.scope === 'step' ? L.thisStep : L.thisScenario}</span>
      </div>
      <p className="font-medium">{ev.statement}</p>
      {ev.conditions?.length ? (
        <div className="text-[12px] text-jb-muted">
          <span className="font-semibold">{L.conditions}</span>
          {ev.conditions.join(' · ')}
        </div>
      ) : null}
      {ev.unknowns?.length ? (
        <div className="text-[12px] text-rose-600 dark:text-rose-300">
          <span className="font-semibold">{L.unknowns}</span>
          {ev.unknowns.join(' · ')}
        </div>
      ) : null}
    </li>
  );

  return (
    <aside
      role="dialog"
      aria-label={L.drawerTitle}
      data-testid="context-drawer"
      className={cn(
        'j-floating-pop jb-pop absolute bottom-3 right-3 top-3 z-40 flex w-[min(368px,calc(100%-24px))] flex-col overflow-hidden rounded-[18px] font-jb shadow-2xl',
        dark ? 'jb-dark bg-[#141720]/96 text-white border border-white/15' : 'bg-jb-surface text-jb-fg border border-[var(--juice-edge)]',
      )}
    >
      <div className="flex shrink-0 items-center justify-between gap-2 border-b border-[var(--juice-edge)] px-4 py-3">
        <div className="flex items-center gap-2">
          <BookOpen className="size-4 text-jb-muted" aria-hidden />
          <h2 className="text-[14.5px] font-bold">{L.drawerTitle}</h2>
        </div>
        <JAction
          type="button"
          onClick={onClose}
          aria-label={L.close}
          data-testid="context-drawer-close"
          className="jb-focus rounded-[8px] p-1 text-jb-muted hover:bg-[var(--juice-w10)] hover:text-jb-fg"
        >
          <X className="size-4" />
        </JAction>
      </div>

      <div className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto px-4 py-3.5">
        {ctx.evidence.length ? (
          <section className="flex flex-col gap-2">
            <h3 className="text-[11.5px] font-semibold uppercase tracking-[0.6px] text-jb-muted">{L.evidenceSection}</h3>
            <ul className="flex flex-col gap-2">{ctx.evidence.map(renderEvidence)}</ul>
          </section>
        ) : null}

        {shownSources.length ? (
          <section className="flex flex-col gap-1.5">
            <h3 className="text-[11.5px] font-semibold uppercase tracking-[0.6px] text-jb-muted">{L.sourcesSection}</h3>
            <ul className="flex flex-col gap-1.5 text-[12.5px]">
              {shownSources.map((s) => (
                <li key={s.id} className="rounded-[10px] bg-[var(--juice-w4)] px-3 py-2">
                  {s.url ? (
                    <a href={s.url} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 font-medium underline hover:opacity-80">
                      {s.title}
                      <ExternalLink className="size-3 shrink-0" />
                    </a>
                  ) : (
                    <span className="font-medium">{s.title}</span>
                  )}
                  {s.citation ? <div className="mt-0.5 text-[11.5px] text-jb-muted">{s.citation}</div> : null}
                </li>
              ))}
            </ul>
          </section>
        ) : null}
      </div>
    </aside>
  );
}
