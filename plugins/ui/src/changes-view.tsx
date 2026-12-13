import { motion, type NodeProps } from '@joplo-app/kit/renderer';
import { ACCENT, INK, INK2, LINE, MONO, SUBTLE, SURFACE, tint } from '@joplo-app/kit/renderer-style';
import { Button, Surface } from './juice.ts';
import { useChoiceStage } from './choice-stage.tsx';
import { changeFrame } from './change-frame.ts';
import type { ChangeField, ChangeOption } from './changes.ts';

export function ChangesView(props: NodeProps) {
  const { node, p } = props;
  const { root, section, visibleSubtitle, narrow, selected, choice, codeAt, heading, animate } = useChoiceStage(props);
  const fields = p.fields as ChangeField[];
  const options = p.options as ChangeOption[];
  const current = options.findIndex(option => option.value === selected);
  const rows = changeFrame(fields, options, current);
  const reason = options[current]?.reason;
  const code = codeAt(current);
  return <section {...root} ref={section}>
    {heading}
    <div style={{ display: 'grid', flex: 'none', gridTemplateColumns: narrow ? '1fr' : 'minmax(0, 2fr) minmax(0, 3fr)', gap: narrow ? 16 : 52, alignItems: 'start' }}>
      <div role="group" aria-label={String(p.question)} data-jcontrol={node.id}
        style={{ display: 'grid', gap: narrow ? 4 : 10, margin: -6, padding: 6,
          overflowY: 'auto', maxHeight: narrow ? 'clamp(108px, 39cqh, 208px)' : 'clamp(168px, 76cqh, 406px)' }}>
        {options.map(({ value, label }, i) => {
          const active = current === i;
          return <Button key={value} {...choice(value)} variant={active ? 'secondary' : 'ghost'}
            aria-label={label} style={{ width: '100%', height: 'auto', padding: narrow ? '8px 10px' : '16px 18px',
              color: INK, textAlign: 'left', borderRadius: 12, background: active ? SUBTLE : 'transparent',
              boxShadow: active ? `inset 0 0 0 2px ${INK}` : 'none' }}>
            <span style={{ display: 'flex', width: '100%', minWidth: 0, alignItems: 'center', gap: narrow ? 10 : 16, whiteSpace: 'normal' }}>
              <span aria-hidden style={{ borderRadius: '50%', background: active ? INK : SUBTLE, color: active ? SURFACE : INK2, flex: 'none',
                fontSize: narrow ? 13 : 16, fontFamily: MONO, width: narrow ? 24 : 32, lineHeight: narrow ? '24px' : '32px', textAlign: 'center' }}>{i + 1}</span>
              <span style={{ fontSize: narrow ? 16 : 21, fontWeight: active ? 650 : 450, lineHeight: 1.35 }}>{label}</span>
              {active && <span aria-hidden style={{ marginLeft: 'auto', fontSize: 20 }}>{narrow ? '↓' : '→'}</span>}
            </span>
          </Button>;
        })}
      </div>
      <div aria-live="polite" aria-atomic="true" style={{ minWidth: 0 }}>
        <Surface variant="recessed" padding="none" style={{ background: SURFACE, borderRadius: 16, overflow: 'hidden' }}>
          {rows.map(({ label, before, after }, i) => {
            const changed = before !== after;
            return <div key={i} style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1.6fr) minmax(0, 1fr) auto minmax(0, 1fr)',
              alignItems: 'center', gap: narrow ? 8 : 16, padding: narrow ? '12px 14px' : '18px 24px',
              borderTop: i ? `1px solid ${LINE}` : undefined, boxShadow: changed ? `inset 4px 0 ${ACCENT}` : undefined,
              background: changed ? tint(ACCENT, 10) : undefined, fontSize: narrow ? 18 : 26, fontVariantNumeric: 'tabular-nums', lineHeight: 1.3 }}>
              <span style={{ fontSize: narrow ? 15 : 18, fontWeight: changed ? 650 : 450 }}>{label}</span>
              <span style={{ color: INK2, textAlign: 'center' }}>{changed && before}</span>
              <span style={{ visibility: changed ? 'visible' : 'hidden', color: INK2 }}>→</span>
              <motion.span key={current} initial={animate && changed ? { y: 5, opacity: 0.65 } : false}
                animate={{ y: 0, opacity: 1 }} transition={{ duration: 0.2 }}
                style={{ fontWeight: changed ? 720 : 450, textAlign: 'center' }}>{after}</motion.span>
            </div>;
          })}
        </Surface>
        <div style={{ display: 'grid', gap: 8, marginTop: narrow ? 12 : 22,
          minHeight: narrow ? 72 : 92, alignContent: 'start', lineHeight: 1.45 }}>
          {code && <code dir="ltr" style={{ fontFamily: MONO, fontSize: narrow ? 14 : 17, whiteSpace: 'pre-wrap', color: INK2 }}>{code}</code>}
          {reason && reason !== visibleSubtitle && <div style={{ fontSize: narrow ? 16 : 20 }}>{reason}</div>}
        </div>
      </div>
    </div>
  </section>;
}
