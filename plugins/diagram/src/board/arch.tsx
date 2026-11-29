import { useId, useLayoutEffect, useRef, useState } from 'react';
import type { ComponentCtx } from '@joplo-app/kit/plugin';
import { useEngineFrame, useRoot } from '@joplo-app/kit/renderer';
import { RoughPath, useStroke } from '@joplo-app/kit/renderer-internal';
import type { z } from 'zod';
import type { FrameData, PulseSnapshot } from '../schema.ts';
import {
  BT,
  TABULAR,
  bool,
  clamp01,
  num,
  pulseLapDurationMs,
  statusTone,
  str,
  tonalWash,
  toneColor,
  type AnchorSide,
} from './tokens.ts';
import { BBadge, BDot, BHeader, BKbd, Glyph, SLAB_STYLE, SURFACE_STYLE, type GlyphName } from './ui.tsx';
import { resolveTechIcon } from './icons.tsx';
import {
  routeBoardEdges,
  sampleArcTable,
  type BoardNode,
  type EdgeSpec,
  type Rect,
  type RouteKind,
  type RoutedEdge,
  type SoftObstacle,
} from './edge-routing.ts';

type DiagramFrame = z.infer<typeof FrameData>;

function getSceneData(ctx: ComponentCtx) {
  const snap = ctx.ext.diagram as DiagramFrame | undefined;
  return snap?.scenes?.[ctx.frame.sceneId];
}

/** Negative-space camera island anchor inside Canvas. */
export function BoardZone({ ctx }: { ctx: ComponentCtx }) {
  const p = ctx.node.props;
  const x = typeof p.x === 'number' ? p.x : undefined;
  const y = typeof p.y === 'number' ? p.y : undefined;
  const w = typeof p.w === 'number' ? p.w : undefined;
  const h = typeof p.h === 'number' ? p.h : undefined;
  const eyebrow = str(p.eyebrow);
  const title = str(p.title);
  const { x: _x, y: _y, w: _w, h: _h, eyebrow: _e, title: _t, ...rest } = p;

  const root = useRoot(ctx.model, rest, {
    style: {
      position: x !== undefined || y !== undefined ? 'absolute' : 'relative',
      ...(x !== undefined ? { left: x } : {}),
      ...(y !== undefined ? { top: y } : {}),
      ...(w !== undefined ? { width: w } : {}),
      ...(h !== undefined ? { minHeight: h } : {}),
      display: 'flex',
      flexDirection: 'column',
      gap: 20,
      padding: '10px 6px',
    },
  });

  return (
    <div {...root} data-bd-root="">
      {(eyebrow || title) ? (
        <div style={{ display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
          {eyebrow ? (
            <span
              style={{
                ...TABULAR,
                fontSize: 10.5,
                fontWeight: 700,
                letterSpacing: '0.08em',
                textTransform: 'uppercase',
                padding: '4px 10px',
                borderRadius: 999,
                background: tonalWash(BT.signal, 14),
                color: BT.signal,
              }}
            >
              {eyebrow}
            </span>
          ) : null}
          {title ? (
            <span style={{ fontSize: 18, fontWeight: 700, letterSpacing: '-0.025em', color: BT.on }}>
              {title}
            </span>
          ) : null}
        </div>
      ) : null}
      <div style={{ position: 'relative', flex: 1 }}>{ctx.renderChildren()}</div>
    </div>
  );
}

const KIND_GLYPHS: Record<string, GlyphName> = {
  lb: 'network',
  gateway: 'shield',
  cdn: 'globe',
  firewall: 'shield',
  service: 'server',
  worker: 'cpu',
  cron: 'clock',
  cache: 'zap',
  queue: 'layers',
  pubsub: 'radio',
  db: 'database',
  storage: 'hardDrive',
  search: 'search',
  dns: 'globe',
  client: 'box',
  external: 'cloud',
};

/** System-design architecture node with automatic authentic TechIcon binding, health LED, replicas & telemetry badges. */
export function ArchNode({ ctx }: { ctx: ComponentCtx }) {
  const p = ctx.node.props;
  const label = str(p.label, 'Service');
  const sub = str(p.sub);
  const kind = str(p.kind, 'service');
  const iconMeta = resolveTechIcon(p.icon ?? p.tech);
  const sceneStatus = getSceneData(ctx)?.nodeStates?.[ctx.model.id];
  const status = sceneStatus ?? str(p.status, 'healthy');
  const replicas = typeof p.replicas === 'number' ? p.replicas : undefined;
  const metric = str(p.metric);
  const fill = str(p.fill);
  const sTone = statusTone(status);
  const glyph = KIND_GLYPHS[kind] ?? 'server';

  const { label: _l, sub: _sb, kind: _k, icon: _ic, tech: _tc, status: _st, replicas: _rp, metric: _mt, fill: _fl, ...rest } = p;
  const statusRing =
    status === 'down'
      ? `0 0 0 2px ${BT.danger}`
      : status === 'hot' || status === 'degraded'
        ? `0 0 0 2px ${BT.warn}`
        : undefined;
  const root = useRoot(ctx.model, rest, {
    style: {
      ...SLAB_STYLE,
      minWidth: 182,
      gap: 8,
      padding: '11px 13px',
      ...(statusRing ? ({ '--bd-status-ring': statusRing } as Record<string, string>) : {}),
    },
  });

  const Mark = iconMeta?.Mark;
  return (
    <div {...root} data-bd-root="" data-bd-slab="" data-bd-fill={fill === 'solid' ? 'solid' : undefined} data-bd-status={status}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 9, minWidth: 0, flex: 1 }}>
          <div
            style={{
              width: 34,
              height: 34,
              borderRadius: 10,
              background: iconMeta ? tonalWash(iconMeta.brand, 14) : tonalWash(toneColor(sTone), 14),
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              color: iconMeta ? BT.on : toneColor(sTone),
              flexShrink: 0,
            }}
          >
            {Mark ? <Mark size={20} /> : <Glyph name={glyph} size={17} />}
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 2, minWidth: 0, flex: 1 }}>
            <span
              title={label}
              style={{
                fontSize: 13.5,
                fontWeight: 700,
                letterSpacing: '-0.015em',
                color: BT.on,
                whiteSpace: 'nowrap',
                overflow: 'hidden',
                textOverflow: 'ellipsis',
              }}
            >
              {label}
            </span>
            {sub ? (
              <span
                style={{
                  fontSize: 11,
                  lineHeight: 1.35,
                  color: BT.mute,
                  overflowWrap: 'anywhere',
                }}
              >
                {sub}
              </span>
            ) : null}
          </div>
        </div>
        <BDot tone={sTone} pulse={status === 'active' || status === 'hot'} />
      </div>

      {(replicas !== undefined || metric || status === 'down' || status === 'degraded') ? (
        <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
          {replicas !== undefined ? <BKbd>×{replicas} pods</BKbd> : null}
          {metric ? <BBadge tone={sTone === 'muted' ? 'neutral' : sTone} size="xs">{metric}</BBadge> : null}
          {(status === 'down' || status === 'degraded') ? <BBadge tone={sTone} solid size="xs">{status.toUpperCase()}</BBadge> : null}
        </div>
      ) : null}
      {ctx.renderChildren()}
    </div>
  );
}

/** Stylized physical 3D-cylinder Database primitive with authentic DB engine logo, role, and storage spec. */
export function Database({ ctx }: { ctx: ComponentCtx }) {
  const p = ctx.node.props;
  const label = str(p.label, 'Primary DB');
  const engine = str(p.engine, 'postgres');
  const role = str(p.role, 'primary');
  const storage = str(p.storage);
  const fill = str(p.fill);
  const iconMeta = resolveTechIcon(engine);
  const col = iconMeta?.brand ?? BT.info;
  const { label: _l, engine: _e, role: _r, storage: _st, fill: _fl, ...rest } = p;

  const root = useRoot(ctx.model, rest, { style: { ...SLAB_STYLE, minWidth: 186, gap: 8, padding: '12px 14px' } });
  const Mark = iconMeta?.Mark;
  return (
    <div {...root} data-bd-root="" data-bd-slab="" data-bd-fill={fill === 'solid' ? 'solid' : undefined}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
        <div style={{ position: 'relative', width: 42, height: 46, display: 'inline-flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
          <svg width="42" height="46" viewBox="0 0 42 46" style={{ position: 'absolute', inset: 0 }}>
            <path d="M5 10 V36 C5 40.5 12.2 44 21 44 C29.8 44 37 40.5 37 36 V10" fill={tonalWash(col, 14)} stroke={col} strokeWidth="1.8" />
            <ellipse cx="21" cy="10" rx="16" ry="5.5" fill={tonalWash(col, 26)} stroke={col} strokeWidth="1.8" />
            <path d="M5 23 C5 27.5 12.2 31 21 31 C29.8 31 37 27.5 37 23" fill="none" stroke={col} strokeWidth="1.4" opacity="0.5" />
          </svg>
          {Mark ? (
            <span style={{ position: 'relative', marginTop: 8, width: 20, height: 20, borderRadius: 6, background: BT.slab, display: 'inline-flex', alignItems: 'center', justifyContent: 'center', boxShadow: '0 2px 5px rgba(0,0,0,0.14)' }}>
              <Mark size={14} />
            </span>
          ) : null}
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 3, minWidth: 0, flex: 1 }}>
          <span title={label} style={{ fontSize: 13.5, fontWeight: 700, color: BT.on, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{label}</span>
          <div style={{ display: 'flex', alignItems: 'center', gap: 5, flexWrap: 'wrap' }}>
            <BBadge tone={role === 'primary' ? 'accent' : role === 'sharded' ? 'violet' : 'ok'} size="xs">{role}</BBadge>
            {storage ? <BKbd>{storage}</BKbd> : null}
          </div>
        </div>
      </div>
    </div>
  );
}

/** Partitioned Message Queue / Kafka Topic conveyor pipe with visible message slots & lag badge. */
export function QueuePipe({ ctx }: { ctx: ComponentCtx }) {
  const p = ctx.node.props;
  const label = str(p.label, 'orders.events');
  const engine = str(p.engine, 'kafka');
  const partitions = Math.max(1, num(p.partitions, 4));
  const lag = str(p.lag);
  const messages = Array.isArray(p.messages) ? (p.messages as string[]) : ['e101', 'e102', 'e103', 'e104'];
  const iconMeta = resolveTechIcon(engine);
  const Mark = iconMeta?.Mark;
  const { label: _l, engine: _e, partitions: _pt, lag: _lg, messages: _ms, ...rest } = p;

  const root = useRoot(ctx.model, rest, { style: { ...SLAB_STYLE, minWidth: 260, gap: 8 } });
  return (
    <div {...root} data-bd-root="" data-bd-slab="">
      <BHeader
        icon={Mark ? <Mark size={16} /> : <Glyph name="layers" size={15} />}
        title={label}
        right={<><BKbd>{partitions}P</BKbd>{lag ? <BBadge tone="warn" size="xs">lag {lag}</BBadge> : null}</>}
      />
      <div style={{ ...SURFACE_STYLE, flexDirection: 'row', alignItems: 'center', gap: 5, padding: '7px 8px' }}>
        {messages.map((m, idx) => {
          const isHead = idx === messages.length - 1;
          return (
            <div key={idx} style={{ flex: 1, padding: '6px 8px', borderRadius: 8, background: isHead ? BT.signal : BT.slab, color: isHead ? BT.onSignal : BT.on, fontSize: 11, fontWeight: 700, textAlign: 'center', boxShadow: `0 0 0 1px ${isHead ? BT.signal : BT.edge}`, ...TABULAR }}>
              {m}
            </div>
          );
        })}
      </div>
    </div>
  );
}

/** CacheNode showing hit ratio bar and TTL. */
export function CacheNode({ ctx }: { ctx: ComponentCtx }) {
  const p = ctx.node.props;
  const label = str(p.label, 'Redis Cache');
  const engine = str(p.engine, 'redis');
  const hitRate = Math.max(0, Math.min(100, num(p.hitRate, 94)));
  const ttl = str(p.ttl, 'TTL 5m');
  const iconMeta = resolveTechIcon(engine);
  const Mark = iconMeta?.Mark;
  const { label: _l, engine: _e, hitRate: _hr, ttl: _t, ...rest } = p;

  const root = useRoot(ctx.model, rest, { style: { ...SLAB_STYLE, width: 242, gap: 7 } });
  return (
    <div {...root} data-bd-root="" data-bd-slab="">
      <BHeader
        icon={Mark ? <Mark size={16} /> : <Glyph name="zap" size={15} color={BT.warn} />}
        title={label}
        right={<BBadge tone={hitRate >= 85 ? 'ok' : 'warn'} size="xs">{hitRate}% hit</BBadge>}
      />
      <div style={{ height: 7, borderRadius: 999, background: BT.w12, overflow: 'hidden', padding: 1.5 }}>
        <div style={{ width: `${hitRate}%`, height: '100%', borderRadius: 999, background: hitRate >= 85 ? BT.ok : BT.warn }} />
      </div>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: 11, color: BT.mute, ...TABULAR }}>
        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}><Glyph name="activity" size={11} /> In-Memory</span>
        <BKbd>{ttl}</BKbd>
      </div>
    </div>
  );
}

/** Dashed VPC / Region / K8s Namespace boundary container with cloud icon badge. */
export function ClusterBox({ ctx }: { ctx: ComponentCtx }) {
  const p = ctx.node.props;
  const label = str(p.label, 'VPC · us-east-1');
  const cloud = str(p.cloud);
  const badge = str(p.badge);
  const tone = str(p.tone, 'info');
  const col = toneColor(tone);
  const iconMeta = cloud ? resolveTechIcon(cloud) : null;
  const Mark = iconMeta?.Mark;
  const { label: _l, cloud: _cl, badge: _b, tone: _t, ...rest } = p;

  const root = useRoot(ctx.model, rest, {
    style: {
      position: 'relative',
      display: 'flex',
      flexDirection: 'column',
      gap: 14,
      padding: '16px 18px 18px',
      borderRadius: 'var(--bd-r-outer, 18px)',
      background: tonalWash(col, 5),
      border: `1.75px dashed color-mix(in srgb, ${col} 52%, transparent)`,
    },
  });

  return (
    <div {...root} data-bd-root="" data-bd-cluster="">
      <div data-bd-cluster-header="" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10, flexWrap: 'wrap' }}>
        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 7, fontSize: 12, fontWeight: 700, color: col, minWidth: 0 }}>
          <span style={{ display: 'inline-flex', flexShrink: 0 }}>{Mark ? <Mark size={16} /> : <Glyph name="cloud" size={15} />}</span>
          <span>{label}</span>
        </span>
        {badge ? <BBadge tone={tone} size="xs">{badge}</BBadge> : null}
      </div>
      <div style={{ position: 'relative', display: 'flex', gap: 22, alignItems: 'center', flexWrap: 'wrap' }}>
        {ctx.renderChildren()}
      </div>
    </div>
  );
}

/* ---- DOM-Anchored FlowEdge Vector Connector (Board-Wide Programmatic Router + Manual Override + Rough.js + Arc-Length Pulse) ---- */
function rectInSvgCoords(el: Element, svg: SVGSVGElement, host: HTMLElement): Rect | null {
  const er = el.getBoundingClientRect();
  if (er.width <= 0 || er.height <= 0) return null;
  const ctm = typeof svg.getScreenCTM === 'function' ? svg.getScreenCTM() : null;
  if (ctm) {
    try {
      const inv = ctm.inverse();
      const mapPt = (x: number, y: number) => ({
        x: inv.a * x + inv.c * y + inv.e,
        y: inv.b * x + inv.d * y + inv.f,
      });
      const p1 = mapPt(er.left, er.top);
      const p2 = mapPt(er.right, er.top);
      const p3 = mapPt(er.right, er.bottom);
      const p4 = mapPt(er.left, er.bottom);
      const minX = Math.min(p1.x, p2.x, p3.x, p4.x);
      const maxX = Math.max(p1.x, p2.x, p3.x, p4.x);
      const minY = Math.min(p1.y, p2.y, p3.y, p4.y);
      const maxY = Math.max(p1.y, p2.y, p3.y, p4.y);
      if (Number.isFinite(minX) && Number.isFinite(minY) && maxX > minX && maxY > minY) {
        return { x: minX, y: minY, w: maxX - minX, h: maxY - minY };
      }
    } catch {
      // Singular matrix — fall through to independent-axis ratio fallback
    }
  }
  const hr = svg.getBoundingClientRect();
  const baseW = svg.clientWidth || host.clientWidth || host.offsetWidth || hr.width;
  const baseH = svg.clientHeight || host.clientHeight || host.offsetHeight || hr.height;
  const sx = baseW > 0 ? hr.width / baseW : 1;
  const sy = baseH > 0 ? hr.height / baseH : 1;
  if (sx <= 0 || sy <= 0) return null;
  return {
    x: (er.left - hr.left) / sx,
    y: (er.top - hr.top) / sy,
    w: er.width / sx,
    h: er.height / sy,
  };
}

function parseJsonAttr(raw: string | undefined): unknown {
  if (!raw) return undefined;
  try {
    return JSON.parse(raw);
  } catch {
    return undefined;
  }
}

const VALID_ROUTES = new Set<RouteKind>(['curve', 'straight', 'elbow', 'ortho', 'arc', 'auto']);

type BoardHub = {
  subscribers: Set<(routes: Map<string, RoutedEdge>) => void>;
  sig: string;
  routes: Map<string, RoutedEdge>;
  ro: ResizeObserver;
  mo: MutationObserver;
  observed: Set<Element>;
  scheduled: boolean;
  disposed: boolean;
};

const boardHubs = new WeakMap<HTMLElement, BoardHub>();

function solveBoardEdges(host: HTMLElement): Map<string, RoutedEdge> {
  const edgeEls = [...host.querySelectorAll<SVGSVGElement>('svg[data-fe-edge]')].filter(
    (el) => el.parentElement === host,
  );
  if (edgeEls.length === 0) return new Map();
  const refSvg = edgeEls[0]!;
  const specs: EdgeSpec[] = [];
  const referencedIds = new Set<string>();
  for (const el of edgeEls) {
    const id = el.dataset.feId ?? '';
    const from = el.dataset.feFrom ?? '';
    const to = el.dataset.feTo ?? '';
    if (!id || !from || !to) continue;
    const rawRoute = (el.dataset.feRoute ?? 'curve') as RouteKind;
    const route: RouteKind = VALID_ROUTES.has(rawRoute) ? rawRoute : 'curve';
    const fromSide = (el.dataset.feFromSide ?? 'auto') as AnchorSide;
    const toSide = (el.dataset.feToSide ?? 'auto') as AnchorSide;
    const bendStr = el.dataset.feBend;
    const bend = bendStr !== undefined && bendStr !== '' && Number.isFinite(Number(bendStr)) ? Number(bendStr) : undefined;
    const label = el.dataset.feLabel ?? '';
    const waypoints = parseJsonAttr(el.dataset.feWaypoints) as readonly unknown[] | undefined;
    const fromOffset = parseJsonAttr(el.dataset.feFromOffset);
    const toOffset = parseJsonAttr(el.dataset.feToOffset);
    const labelOffset = parseJsonAttr(el.dataset.feLabelOffset);
    specs.push({ id, from, to, route, fromSide, toSide, bend, bendMode: 'px', label, waypoints, fromOffset, toOffset, labelOffset });
    referencedIds.add(from);
    referencedIds.add(to);
  }
  if (specs.length === 0) return new Map();

  const endpointEls = new Set<HTMLElement>();
  for (const id of referencedIds) {
    const el = host.querySelector<HTMLElement>(`[data-jid="${CSS.escape(id)}"]`);
    if (el) endpointEls.add(el);
  }
  const enclosesEndpoint = (candidate: Element): boolean => {
    for (const ep of endpointEls) {
      if (ep !== candidate && candidate.contains(ep)) return true;
    }
    return false;
  };

  const nodes: BoardNode[] = [];
  const seenNodeEl = new Set<Element>();
  const seenNodeId = new Set<string>();
  const addNode = (id: string, el: HTMLElement) => {
    if (seenNodeEl.has(el) || seenNodeId.has(id)) return;
    const rect = rectInSvgCoords(el, refSvg, host);
    if (!rect || rect.w <= 0 || rect.h <= 0) return;
    seenNodeEl.add(el);
    seenNodeId.add(id);
    const shape = el.dataset.bdShape === 'decision' ? 'decision' : 'box';
    nodes.push({ id, rect, shape });
  };

  for (const id of referencedIds) {
    const el = host.querySelector<HTMLElement>(`[data-jid="${CSS.escape(id)}"]`);
    if (el) addNode(id, el);
  }
  let anonIdx = 0;
  for (const el of host.querySelectorAll<HTMLElement>('[data-bd-slab], [data-bd-node], [data-ai-slab]')) {
    if (seenNodeEl.has(el) || enclosesEndpoint(el)) continue;
    const id = el.getAttribute('data-jid') ?? `__obs_${anonIdx++}`;
    addNode(id, el);
  }

  const softObstacles: SoftObstacle[] = [];
  for (const hdr of host.querySelectorAll<HTMLElement>('[data-bd-cluster-header]')) {
    const rect = rectInSvgCoords(hdr, refSvg, host);
    if (rect && rect.w > 0 && rect.h > 0) softObstacles.push({ rect, kind: 'header' });
  }
  for (const cl of host.querySelectorAll<HTMLElement>('[data-bd-cluster]')) {
    const rect = rectInSvgCoords(cl, refSvg, host);
    if (rect && rect.w > 0 && rect.h > 0) softObstacles.push({ rect, kind: 'border' });
  }
  for (const co of host.querySelectorAll<HTMLElement>('[data-bd-callout]')) {
    const rect = rectInSvgCoords(co, refSvg, host);
    if (rect && rect.w > 0 && rect.h > 0) softObstacles.push({ rect, kind: 'callout' });
  }
  const boardRect = rectInSvgCoords(host, refSvg, host) ?? { x: 0, y: 0, w: host.clientWidth || 1, h: host.clientHeight || 1 };
  if (typeof document !== 'undefined') {
    for (const focusEl of document.querySelectorAll<HTMLElement>('[data-joverlay="focus"]')) {
      const rect = rectInSvgCoords(focusEl, refSvg, host);
      if (
        rect &&
        rect.w > 0 &&
        rect.h > 0 &&
        rect.x < boardRect.x + boardRect.w &&
        rect.x + rect.w > boardRect.x &&
        rect.y < boardRect.y + boardRect.h &&
        rect.y + rect.h > boardRect.y
      ) {
        softObstacles.push({ rect, kind: 'focus' });
      }
    }
  }

  const hub = boardHubs.get(host);
  const sig = JSON.stringify([
    Math.round(boardRect.w * 2),
    Math.round(boardRect.h * 2),
    nodes.map((n) => [n.id, Math.round(n.rect.x * 2), Math.round(n.rect.y * 2), Math.round(n.rect.w * 2), Math.round(n.rect.h * 2), n.shape]),
    softObstacles.map((o) => [o.kind, Math.round(o.rect.x * 2), Math.round(o.rect.y * 2), Math.round(o.rect.w * 2), Math.round(o.rect.h * 2)]),
    specs.map((s) => [s.id, s.from, s.to, s.route, s.fromSide, s.toSide, s.bend ?? null, s.label, s.waypoints ?? null, s.fromOffset ?? null, s.toOffset ?? null, s.labelOffset ?? null]),
  ]);

  if (hub && hub.sig === sig) return hub.routes;
  const routes = routeBoardEdges({ nodes, edges: specs, softObstacles, boardSize: { w: boardRect.w, h: boardRect.h } });
  if (hub) {
    hub.sig = sig;
    hub.routes = routes;
  }
  return routes;
}

function syncHubObservers(host: HTMLElement, hub: BoardHub): void {
  const targets = new Set<Element>([host]);
  for (const el of host.querySelectorAll('[data-jid], [data-bd-slab], [data-bd-node], [data-bd-cluster-header], [data-bd-callout]')) {
    targets.add(el);
  }
  for (const el of hub.observed) {
    if (!targets.has(el)) {
      hub.ro.unobserve(el);
      hub.observed.delete(el);
    }
  }
  for (const el of targets) {
    if (!hub.observed.has(el)) {
      hub.ro.observe(el);
      hub.observed.add(el);
    }
  }
}

function flushBoardHub(host: HTMLElement, hub: BoardHub): void {
  if (hub.disposed) return;
  hub.scheduled = false;
  syncHubObservers(host, hub);
  const routes = solveBoardEdges(host);
  for (const fn of hub.subscribers) fn(routes);
}

function scheduleBoardHub(host: HTMLElement, hub: BoardHub): void {
  if (hub.disposed || hub.scheduled) return;
  hub.scheduled = true;
  queueMicrotask(() => flushBoardHub(host, hub));
}

function subscribeBoardHub(host: HTMLElement, onRoutes: (routes: Map<string, RoutedEdge>) => void): () => void {
  let hub = boardHubs.get(host);
  if (!hub) {
    const newHub: BoardHub = {
      subscribers: new Set(),
      sig: '',
      routes: new Map(),
      observed: new Set(),
      scheduled: false,
      disposed: false,
      ro: new ResizeObserver(() => scheduleBoardHub(host, newHub)),
      mo: new MutationObserver(() => scheduleBoardHub(host, newHub)),
    };
    newHub.mo.observe(host, {
      childList: true,
      subtree: true,
      attributes: true,
      attributeFilter: [
        'style', 'class', 'data-jid', 'data-fe-from', 'data-fe-to', 'data-fe-route',
        'data-fe-from-side', 'data-fe-to-side', 'data-fe-bend', 'data-fe-label',
        'data-fe-waypoints', 'data-fe-from-offset', 'data-fe-to-offset', 'data-fe-label-offset',
      ],
    });
    void document.fonts?.ready?.then(() => scheduleBoardHub(host, newHub));
    boardHubs.set(host, newHub);
    hub = newHub;
  }
  hub.subscribers.add(onRoutes);
  flushBoardHub(host, hub);
  return () => {
    const cur = boardHubs.get(host);
    if (!cur) return;
    cur.subscribers.delete(onRoutes);
    if (cur.subscribers.size === 0) {
      cur.disposed = true;
      cur.ro.disconnect();
      cur.mo.disconnect();
      cur.observed.clear();
      boardHubs.delete(host);
    }
  };
}

function arrowHeadTriangle(from: { x: number; y: number }, to: { x: number; y: number }, ah = 9): string {
  const ang = Math.atan2(to.y - from.y, to.x - from.x);
  return `M ${to.x} ${to.y} L ${to.x - ah * Math.cos(ang - 0.45)} ${to.y - ah * Math.sin(ang - 0.45)} L ${to.x - ah * Math.cos(ang + 0.45)} ${to.y - ah * Math.sin(ang + 0.45)} Z`;
}

export function FlowEdge({ ctx }: { ctx: ComponentCtx }) {
  const p = ctx.node.props;
  const from = str(p.from);
  const to = str(p.to);
  const route = str(p.route, 'curve');
  const fromSide = str(p.fromSide, 'auto') as AnchorSide;
  const toSide = str(p.toSide, 'auto') as AnchorSide;
  const explicitBend = p.bend !== undefined ? num(p.bend, 0) : undefined;
  const waypointsJson = p.waypoints !== undefined ? JSON.stringify(p.waypoints) : '';
  const fromOffsetJson = p.fromOffset !== undefined ? JSON.stringify(p.fromOffset) : '';
  const toOffsetJson = p.toOffset !== undefined ? JSON.stringify(p.toOffset) : '';
  const labelOffsetJson = p.labelOffset !== undefined ? JSON.stringify(p.labelOffset) : '';
  const state = str(p.state, 'idle');
  const dashed = bool(p.dashed, state === 'blocked' || p.protocol === 'async');
  const bidirectional = bool(p.bidirectional, false);
  const baseLabel = str(p.label, str(p.protocol));
  const toneProp = str(p.tone);
  const strokeMode = useStroke();

  const pulse: PulseSnapshot | undefined = getSceneData(ctx)?.pulses?.[ctx.model.id];
  const label = pulse?.label ?? baseLabel;
  const live = ctx.frame.animate && !!ctx.frame.clock && (ctx.frame.clock.running || !!ctx.frame.clock.paused);
  useEngineFrame(live && !!pulse?.active);
  const uid = useId().replace(/[^a-zA-Z0-9_-]/g, '');
  const markerId = `bd-arr-${uid}`;

  const svgRef = useRef<SVGSVGElement | null>(null);
  const [routed, setRouted] = useState<RoutedEdge | null>(null);

  useLayoutEffect(() => {
    const svg = svgRef.current;
    const host = svg?.parentElement;
    if (!host || !from || !to) {
      setRouted(null);
      return;
    }
    return subscribeBoardHub(host, (routes) => {
      const next = routes.get(ctx.model.id) ?? null;
      setRouted((prev) => {
        if (!prev && !next) return prev;
        if (
          prev &&
          next &&
          prev.d === next.d &&
          prev.pillW === next.pillW &&
          prev.pillH === next.pillH &&
          prev.hasCrossing === next.hasCrossing &&
          prev.manual === next.manual &&
          prev.diagnostics.length === next.diagnostics.length &&
          prev.labelLines.join('\n') === next.labelLines.join('\n') &&
          Math.abs(prev.labelPos.x - next.labelPos.x) < 0.25 &&
          Math.abs(prev.labelPos.y - next.labelPos.y) < 0.25 &&
          JSON.stringify(prev.labelTick ?? null) === JSON.stringify(next.labelTick ?? null)
        ) {
          return prev;
        }
        return next;
      });
    });
  }, [ctx.model.id, from, to, route, fromSide, toSide, explicitBend, label, waypointsJson, fromOffsetJson, toOffsetJson, labelOffsetJson, ctx.frame.position]);

  const stroke = pulse?.tone
    ? toneColor(pulse.tone)
    : toneProp
      ? toneColor(toneProp)
      : state === 'active' || pulse?.active
        ? BT.signal
        : state === 'blocked' || state === 'error'
          ? BT.danger
          : state === 'cached'
            ? BT.ok
            : BT.faint;

  const isHot = state === 'active' || Boolean(pulse?.active);
  const {
    from: _f, to: _t, route: _r, fromSide: _fs, toSide: _ts,
    bend: _bn, waypoints: _wp, fromOffset: _fo, toOffset: _to, labelOffset: _lo,
    state: _s, dashed: _d, bidirectional: _b, label: _l, protocol: _pr, tone: _tn, ...rest
  } = p;
  const root = useRoot(ctx.model, rest, {
    style: { position: 'absolute', inset: 0, width: '100%', height: '100%', overflow: 'visible', pointerEvents: 'none', zIndex: isHot ? 6 : 4 },
  });

  const dataAttrs = {
    'data-bd-root': '',
    'data-fe-edge': '',
    'data-fe-id': ctx.model.id,
    'data-fe-from': from,
    'data-fe-to': to,
    'data-fe-route': route,
    'data-fe-from-side': fromSide,
    'data-fe-to-side': toSide,
    'data-fe-bend': explicitBend !== undefined ? String(explicitBend) : '',
    'data-fe-label': label,
    ...(waypointsJson ? { 'data-fe-waypoints': waypointsJson } : {}),
    ...(fromOffsetJson ? { 'data-fe-from-offset': fromOffsetJson } : {}),
    ...(toOffsetJson ? { 'data-fe-to-offset': toOffsetJson } : {}),
    ...(labelOffsetJson ? { 'data-fe-label-offset': labelOffsetJson } : {}),
    ...(routed?.manual ? { 'data-fe-manual': 'true' } : {}),
    ...(routed?.diagnostics.length ? { 'data-fe-diag': routed.diagnostics.map((d) => d.code).join(',') } : {}),
  };

  if (!routed) return <svg {...root} {...dataAttrs} ref={svgRef} />;

  const lapMs = pulse?.active
    ? pulseLapDurationMs(routed.totalLength, pulse.explicitDuration ? pulse.durationMs : undefined)
    : 0;
  const pulseT = pulse?.active && routed.totalLength > 0.5
    ? live && ctx.frame.clock && lapMs > 0
      ? clamp01((ctx.frame.clock.elapsedMs % lapMs) / lapMs)
      : 0.54
    : -1;

  const tEff = pulse?.reverse ? 1 - pulseT : pulseT;
  const pulsePt = pulseT >= 0 ? sampleArcTable(routed.arcTable, tEff) : null;
  const { x: mx, y: my } = routed.labelPos;
  const pillW = routed.pillW;

  const headD = arrowHeadTriangle(routed.headFrom, routed.headTo, 9);
  const startD = bidirectional ? arrowHeadTriangle(routed.startFrom, routed.startTo, 9) : '';

  return (
    <svg {...root} {...dataAttrs} ref={svgRef}>
      <defs>
        <marker id={markerId} viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6.5" markerHeight="6.5" orient="auto-start-reverse">
          <path d="M 1 1.5 L 8.5 5 L 1 8.5 z" fill={stroke} />
        </marker>
      </defs>
      {strokeMode === 'rough' ? (
        <>
          <RoughPath seedKey={`${ctx.model.id}:edge`} d={routed.d} stroke={stroke} strokeWidth={isHot ? 2.4 : 1.75} dashed={dashed} roughness={0.85} />
          <RoughPath seedKey={`${ctx.model.id}:head`} d={headD} stroke={stroke} fill={stroke} strokeWidth={1.2} roughness={0.4} />
          {bidirectional ? (
            <RoughPath seedKey={`${ctx.model.id}:start`} d={startD} stroke={stroke} fill={stroke} strokeWidth={1.2} roughness={0.4} />
          ) : null}
        </>
      ) : (
        <>
          {routed.hasCrossing ? (
            <path
              d={routed.d}
              fill="none"
              stroke={BT.bg}
              strokeWidth={isHot ? 6.5 : 5.5}
              strokeLinecap="round"
              strokeLinejoin="round"
              opacity={0.86}
            />
          ) : null}
          <path
            d={routed.d}
            fill="none"
            stroke={stroke}
            strokeWidth={isHot ? 2.4 : 1.75}
            strokeDasharray={dashed ? '5 4' : undefined}
            strokeLinecap="round"
            strokeLinejoin="round"
            markerEnd={`url(#${markerId})`}
            markerStart={bidirectional ? `url(#${markerId})` : undefined}
          />
        </>
      )}
      {pulsePt ? (
        <circle cx={pulsePt.x} cy={pulsePt.y} r={5.5} fill={stroke} stroke={BT.slab} strokeWidth={2} />
      ) : null}
      {routed.labelTick ? (
        <line
          x1={routed.labelTick.x1}
          y1={routed.labelTick.y1}
          x2={routed.labelTick.x2}
          y2={routed.labelTick.y2}
          stroke={stroke}
          strokeWidth={1.1}
          strokeDasharray="2 2"
          opacity={0.75}
        />
      ) : null}
      {label && routed.labelLines.length > 0 ? (
        <g transform={`translate(${mx}, ${my})`}>
          <rect
            x={-pillW / 2}
            y={-routed.pillH / 2}
            width={pillW}
            height={routed.pillH}
            rx={routed.labelLines.length > 1 ? 11 : 999}
            fill={BT.slab}
            stroke={BT.edge}
            strokeWidth={1}
          />
          {routed.labelLines.length === 1 ? (
            <text
              x={0}
              y={3.8}
              textAnchor="middle"
              style={{ fontSize: 10.5, fontFamily: BT.fontMono, fontWeight: 700, fill: stroke }}
            >
              {routed.labelLines[0]}
            </text>
          ) : (
            <text
              x={0}
              textAnchor="middle"
              style={{ fontSize: 10.5, fontFamily: BT.fontMono, fontWeight: 700, fill: stroke }}
            >
              <tspan x={0} y={-3}>{routed.labelLines[0]}</tspan>
              <tspan x={0} y={11}>{routed.labelLines[1]}</tspan>
            </text>
          )}
        </g>
      ) : null}
    </svg>
  );
}
