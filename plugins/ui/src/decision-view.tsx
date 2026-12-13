import { Button, Surface } from './juice.ts';
import { motion, type NodeProps } from '@joplo-app/kit/renderer';
import { INK, INK2, LINE_STRONG, MONO, SURFACE, SUBTLE } from '@joplo-app/kit/renderer-style';
import { codeContrast } from './code-contrast.ts';
import type { DecisionOption } from './decision.ts';
import { useChoiceStage } from './choice-stage.tsx';

// Each connector occupies exactly its own row. Label wrapping and a change in
// translation length can move an endpoint, but never detach it from the result.
function Branch({ first, last, active, animate }: { first: boolean; last: boolean; active: boolean; animate: boolean }) {
  return <svg viewBox="0 0 64 100" preserveAspectRatio="none" aria-hidden="true"
    style={{ position: 'absolute', left: -64, top: -6, width: 64, height: 'calc(100% + 12px)', overflow: 'visible' }}>
    <path d={`M 0 ${first ? 50 : 0} V ${last ? 50 : 100} M 0 50 H 54`} stroke={LINE_STRONG} strokeWidth={2} fill="none" />
    {active && <motion.path d="M 0 50 H 54" stroke={INK} strokeWidth={3} fill="none"
      initial={animate ? { pathLength: 0 } : false} animate={{ pathLength: 1 }} transition={{ duration: 0.22 }} />}
    <path d="m 49 46 6 4 -6 4" stroke={active ? INK : LINE_STRONG} strokeWidth={2} fill="none" />
  </svg>;
}

export function DecisionView(props: NodeProps) {
  const { node, p } = props;
  const { root, section, narrow, selected, choice, codeAt, heading, animate } = useChoiceStage(props);
  const options = p.options as Omit<DecisionOption, 'code'>[];
  const code = options.map((_, i) => codeAt(i));
  const contrast = codeContrast(code);
  return <section {...root} ref={section}>
    {heading}
    <div style={{ display: 'grid', flex: 'none', gridTemplateColumns: narrow ? '1fr' : 'minmax(0, 29fr) minmax(0, 71fr)', alignItems: 'center', gap: narrow ? 12 : 0 }}>
      <div style={{ position: 'relative', paddingRight: narrow ? 0 : 36 }}>
        <Surface variant="recessed" padding="none" style={{ padding: narrow ? 16 : 22, background: SUBTLE, borderRadius: 18 }}>
          <div style={{ color: INK2, fontSize: narrow ? 14 : 16 }}>{String(p.condition)}</div>
          <div style={{ fontWeight: 660, fontSize: narrow ? 19 : 23, lineHeight: 1.35, marginTop: 6 }}>{String(p.action)}</div>
        </Surface>
        {!narrow && <span aria-hidden style={{ position: 'absolute', top: '50%', right: 0, width: 36, height: 2, background: LINE_STRONG }} />}
      </div>
      <div role="group" aria-label={String(p.action)} data-jcontrol={node.id}
        style={{ display: 'grid', gridAutoRows: narrow ? 'auto' : '1fr', gap: 12, paddingLeft: narrow ? 0 : 64 }}>
        {options.map((option, i) => {
          const range = contrast?.[i];
          const active = option.value === selected;
          return <div key={option.value} style={{ position: 'relative', minWidth: 0 }}>
            {!narrow && <Branch first={i === 0} last={i === options.length - 1} active={active} animate={animate} />}
            <Button variant={active ? 'secondary' : 'outline'} {...choice(option.value)}
              aria-label={`${option.label} · ${option.result}`}
              style={{ width: '100%', height: '100%', padding: narrow ? 14 : 22, textAlign: 'left', color: INK,
                borderRadius: 16, background: active ? SUBTLE : SURFACE,
                boxShadow: `inset 0 0 0 ${active ? 2 : 1}px ${active ? INK : LINE_STRONG}` }}>
              <span style={{ display: 'grid', width: '100%', alignItems: 'center', gridTemplateColumns: narrow ? '1fr' : 'minmax(0, 35fr) minmax(0, 65fr)', gap: narrow ? 8 : 20 }}>
                <span style={{ display: 'flex', alignItems: 'center', gap: 10, fontSize: narrow ? 14 : 16, fontWeight: 620 }}>
                  <span aria-hidden style={{ borderRadius: '50%', background: active ? INK : SUBTLE, color: active ? SURFACE : INK2,
                    flex: 'none', textAlign: 'center', width: 28, lineHeight: '28px', fontFamily: MONO, fontSize: 14 }}>
                    {String.fromCharCode(65 + i)}
                  </span>
                  {option.label}
                </span>
                <span style={{ display: 'grid', gap: 6, minWidth: 0, lineHeight: 1.45 }}>
                  <span style={{ fontSize: narrow ? 19 : 22, fontWeight: 670 }}>{option.result}</span>
                  {option.reason && <span style={{ color: INK2, fontSize: narrow ? 14 : 16, fontWeight: 420 }}>{option.reason}</span>}
                  {code[i] && <code dir="ltr" style={{ fontFamily: MONO, fontSize: 15, whiteSpace: 'pre-wrap', fontWeight: 400, color: INK2 }}>
                    {range ? <>{range.before}<mark style={{ background: 'var(--juice-w12)', color: INK, fontWeight: 700, borderRadius: 4 }}>{range.change}</mark>{range.after}</> : code[i]}
                  </code>}
                </span>
              </span>
            </Button>
          </div>;
        })}
      </div>
    </div>
    {p.invariant != null && <div style={{ borderTop: `1px solid ${LINE_STRONG}`, marginTop: narrow ? 20 : 32,
      paddingTop: 16, fontSize: narrow ? 14 : 17, color: INK2 }}>{String(p.invariant)}</div>}
  </section>;
}
