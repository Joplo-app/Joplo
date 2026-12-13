import { useLayoutEffect, useRef, useState, type MouseEvent } from 'react';
import { useStageContext } from '@joplo-app/kit/renderer-internal';
import { useRoot, type NodeProps } from '@joplo-app/kit/renderer';
import { INK } from '@joplo-app/kit/renderer-style';
import { useRevealChoice } from './reveal-choice.ts';

// The same player owns scripted choices, paused exploration and inspection.
// Preserve the authored code even when it resembles a state binding.
export function useChoiceStage({ node, p, disabled }: NodeProps) {
  const host = useStageContext();
  const samples = node.props?.codeSamples;
  const codeAt = (i: number): string | undefined =>
    Array.isArray(samples) && typeof samples[i] === 'string' ? samples[i] : undefined;
  const selected = host.state.inputs[node.id] ?? p.value ?? p.defaultValue;
  const section = useRef<HTMLElement>(null);
  useRevealChoice(section, typeof selected === 'string' ? selected : undefined);
  const [narrow, setNarrow] = useState(host.width < 760);
  useLayoutEffect(() => {
    const el = section.current;
    if (!el) return;
    const observe = new ResizeObserver(() => setNarrow(el.clientWidth < 760));
    setNarrow(el.clientWidth < 760);
    observe.observe(el);
    return () => observe.disconnect();
  }, []);
  // Reserve real space outside the scrollport. Padding alone scrolls off
  // screen, leaving earlier rows under the title and the last row under CC.
  const top = narrow ? 'min(12%, 64px)' : 'min(14%, 88px)';
  const bottom = narrow ? 'min(21%, 110px)' : 'min(16%, 90px)';
  const root = useRoot(node, p, { disabled, style: {
    width: '100%', maxWidth: 1160, margin: '0 auto', padding: narrow ? '6px 16px' : '6px 48px',
    position: 'relative', top, height: `calc(100% - ${top} - ${bottom})`, containerType: 'size',
    overflowY: 'auto', display: 'flex', flexDirection: 'column',
    justifyContent: 'safe center',
    zoom: 'var(--jp-reading-zoom, 1)',
    color: INK, overflowWrap: 'anywhere', fontFamily: 'system-ui, sans-serif',
  } });
  const choice = (value: string) => ({
    'data-jchoice': value,
    disabled,
    pressed: value === selected,
    tabIndex: host.interactive ? 0 : -1,
    onClick: host.interactive ? (event: MouseEvent) => {
      if (disabled || event.altKey) return;
      event.stopPropagation();
      host.act?.(node.id, { type: 'select', value });
    } : undefined,
  });
  const heading = (
    <h2 style={{ flex: 'none', fontSize: narrow ? 24 : 34, lineHeight: 1.25, fontWeight: 680, textWrap: 'balance', letterSpacing: '-0.025em', marginBottom: narrow ? 22 : 36 }}>
      {String(p.question)}
    </h2>
  );
  return { root, section, visibleSubtitle: host.visibleSubtitle, narrow, selected, choice, codeAt, heading, animate: host.animate && !host.playground };
}
