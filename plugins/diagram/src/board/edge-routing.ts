/**
 * Programmatic board-wide edge router shared by FlowEdge (@joplo-app/plugin-diagram)
 * and FlowLink (@joplo-app/plugin-ai):
 * 1. First-class manual routing (`waypoints`, `fromOffset`, `toOffset`, `labelOffset`)
 *    registered first so automatic edges route cleanly around author-locked wires.
 * 2. Multi-port spreading along shared rectangular node sides (preserving diamond tips
 *    and author-locked offsets; safe for arbitrary node IDs).
 * 3. Hard-obstacle-aware 4-direction visibility-grid A* orthogonal routing with validated
 *    normal port stubs, ClusterBox header/border & focus-ring awareness, safe parallel
 *    lane nudging, and self-loop support.
 * 4. Single-source-of-truth final path geometry (straight / adaptive-radius rounded
 *    polyline / quadratic / cubic) driving SVG `d`, collision verification, exact end
 *    tangents, final all-edge crossing detection, and constant-speed arc-length pulse
 *    sampling.
 * 5. CJK-aware text measurement and collision-free label & leader-tick placement that
 *    never mutates explicit author sides or pierces already-placed labels.
 */

export type AnchorSide = 'auto' | 'left' | 'right' | 'top' | 'bottom' | 'center';
export type ResolvedSide = 'left' | 'right' | 'top' | 'bottom';
export type RouteKind = 'curve' | 'straight' | 'elbow' | 'ortho' | 'arc' | 'auto';

export type Rect = { x: number; y: number; w: number; h: number };
export type Point = { x: number; y: number };

export type CoordExpr = number | `${number}%` | 'from' | 'to';
export type WaypointSpec = { x: CoordExpr; y: CoordExpr };
export type OffsetSpec = number | `${number}%`;
export type LabelOffsetSpec = {
  /** Normalized arc-length position along the final path in [0, 1] (default 0.5). */
  at?: number;
  /** Local SVG px X offset from the path anchor point (default 0). */
  x?: number;
  /** Local SVG px Y offset from the path anchor point (default 0). */
  y?: number;
  /** Alias for x. */
  dx?: number;
  /** Alias for y. */
  dy?: number;
};

export type RouteDiagnosticCode =
  | 'invalid_waypoint'
  | 'invalid_offset'
  | 'invalid_label_offset'
  | 'invalid_side'
  | 'port_blocked'
  | 'path_blocked'
  | 'manual_collision'
  | 'label_crowded'
  | 'port_capacity';

export type RouteDiagnostic = {
  edgeId: string;
  code: RouteDiagnosticCode;
  message: string;
  index?: number;
  obstacleId?: string;
};

export type BoardNode = {
  id: string;
  rect: Rect;
  shape?: 'box' | 'decision';
};

export type SoftObstacle = {
  id?: string;
  rect: Rect;
  /** 'header' = ClusterBox title/badge bar; 'border' = ClusterBox perimeter; 'callout' = stamp/callout; 'focus' = active focus ring */
  kind: 'header' | 'border' | 'callout' | 'focus';
};

export type EdgeSpec = {
  id: string;
  from: string;
  to: string;
  route: RouteKind;
  fromSide: AnchorSide | string;
  toSide: AnchorSide | string;
  /** Explicit author bend; undefined enables automatic bend/separation. */
  bend?: number;
  /** Interpretation of `bend`: 'px' (FlowEdge default) or 'ratio' of chord length (FlowLink arc default). */
  bendMode?: 'px' | 'ratio';
  label: string;
  /** Author-locked intermediate waypoints (passing `waypoints` takes over the path geometry). */
  waypoints?: readonly unknown[];
  /** Explicit offset along `fromSide` from side center (px or '%'); 0 locks center, undefined auto-spreads. */
  fromOffset?: unknown;
  /** Explicit offset along `toSide` from side center (px or '%'); 0 locks center, undefined auto-spreads. */
  toOffset?: unknown;
  /** Explicit label placement anchored to final path arc length + local px offset. */
  labelOffset?: unknown;
};

export type PathSegment =
  | { kind: 'line'; a: Point; b: Point }
  | { kind: 'quad'; a: Point; c: Point; b: Point }
  | { kind: 'cubic'; a: Point; c1: Point; c2: Point; b: Point };

export type ArcSample = { s: number; p: Point };

export type RoutedEdge = {
  id: string;
  fromSide: ResolvedSide;
  toSide: ResolvedSide;
  d: string;
  /** Final collision & visual polyline sampled directly from the exact rendered segments (including rounded corners & curves). */
  points: Point[];
  /** Underlying sharp vertices (for polylines) or endpoints (for curves). */
  rawPoints: Point[];
  /** Exact SVG segments matching `d`. */
  segments: PathSegment[];
  /** True arc length along `segments` in SVG local px. */
  totalLength: number;
  /** Cumulative arc-length lookup table for constant-speed pulse sampling. */
  arcTable: ArcSample[];
  kind: 'polyline' | 'quad' | 'cubic';
  quad?: { x1: number; y1: number; cx: number; cy: number; x2: number; y2: number };
  cubic?: { x1: number; y1: number; c1x: number; c1y: number; c2x: number; c2y: number; x2: number; y2: number };
  labelPos: Point;
  labelLines: string[];
  pillW: number;
  pillH: number;
  /** Optional short hairline tick when a side-offset or manually offset label sits beside the wire. */
  labelTick?: { x1: number; y1: number; x2: number; y2: number };
  headFrom: Point;
  headTo: Point;
  startFrom: Point;
  startTo: Point;
  /** True when this edge's final rendered path crosses at least one earlier edge. */
  hasCrossing: boolean;
  /** True when the author supplied `waypoints` to take over the centerline. */
  manual: boolean;
  /** Structured warnings / conflict diagnostics (empty when completely clean). */
  diagnostics: RouteDiagnostic[];
};

const VALID_SIDES = new Set<ResolvedSide>(['left', 'right', 'top', 'bottom']);
const KNOWN_ANCHOR_SIDES = new Set<string>(['auto', 'left', 'right', 'top', 'bottom', 'center']);
const PILL_PAD_X = 20;
const PILL_H_SINGLE = 22;
const PILL_H_DOUBLE = 36;
const MIN_TAIL = 12;
const MAX_WAYPOINTS = 64;
const MAX_ASTAR_EXPANSIONS = 28_000;
const PERCENT_RE = /^-?\d+(?:\.\d+)?%$/;

/** Estimate raw rendered text width in px at fontSize 10.5px mono/UI (CJK + arrows + Latin). */
export function measureTextWidth(text: string): number {
  if (!text) return 0;
  let px = 0;
  for (const ch of text) {
    const cp = ch.codePointAt(0) ?? 0;
    if (
      cp >= 0x2e80 ||
      (cp >= 0x2190 && cp <= 0x21ff) ||
      (cp >= 0x2500 && cp <= 0x27bf)
    ) {
      px += 11.4;
    } else if (ch === ' ') {
      px += 4.5;
    } else {
      px += 6.8;
    }
  }
  return px;
}

/** Estimate single-line SVG label pill width accurately for both Latin and wide CJK / emoji characters. */
export function measureLabelWidth(label: string): number {
  if (!label) return 0;
  return Math.max(46, Math.ceil(measureTextWidth(label) + PILL_PAD_X));
}

export type LabelLayout = { lines: string[]; w: number; h: number };

function singleLineLayout(label: string): LabelLayout {
  if (!label) return { lines: [], w: 0, h: 0 };
  return { lines: [label], w: measureLabelWidth(label), h: PILL_H_SINGLE };
}

/** Split a long label into 2 balanced lines at natural breakpoints without breaking CLI flags (--foo) or Latin words. */
export function wrapLabelTwoLines(label: string): LabelLayout | null {
  const trimmed = label.trim();
  if (trimmed.length < 6) return null;
  const chars = [...trimmed];
  const breakIndices: number[] = [];
  for (let i = 2; i < chars.length - 1; i++) {
    const prev = chars[i - 1]!;
    const cur = chars[i]!;
    const prevCp = prev.codePointAt(0) ?? 0;
    const curCp = cur.codePointAt(0) ?? 0;
    const isBreakPunct = prev === ' ' || prev === '/' || prev === '·' || prev === '→' || prev === '、' || prev === '+' || prev === '|';
    const isCjkBoundary = (prevCp >= 0x2e80 || curCp >= 0x2e80) && prev !== '-' && cur !== '-';
    if (isBreakPunct || isCjkBoundary) {
      if (prev === '-' || cur === '-') continue;
      breakIndices.push(i);
    }
  }
  if (breakIndices.length === 0) return null;

  const singleW = measureLabelWidth(trimmed);
  let best: { lines: string[]; w: number } | null = null;
  for (const idx of breakIndices) {
    const a = chars.slice(0, idx).join('').trim();
    const b = chars.slice(idx).join('').trim();
    if (!a || !b) continue;
    const w = Math.max(46, Math.ceil(Math.max(measureTextWidth(a), measureTextWidth(b)) + PILL_PAD_X));
    if (!best || w < best.w) best = { lines: [a, b], w };
  }
  if (!best || best.w >= singleW - 14) return null;
  return { lines: best.lines, w: best.w, h: PILL_H_DOUBLE };
}

function round1(n: number): number {
  return Math.round(n * 10) / 10;
}

function centerOf(r: Rect): Point {
  return { x: r.x + r.w / 2, y: r.y + r.h / 2 };
}

function inflate(r: Rect, pad: number): Rect {
  return { x: r.x - pad, y: r.y - pad, w: r.w + 2 * pad, h: r.h + 2 * pad };
}

function rectsOverlap(a: Rect, b: Rect): boolean {
  return a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;
}

function pointInRect(p: Point, r: Rect): boolean {
  return p.x > r.x && p.x < r.x + r.w && p.y > r.y && p.y < r.y + r.h;
}

function normalOf(side: ResolvedSide): Point {
  switch (side) {
    case 'left': return { x: -1, y: 0 };
    case 'right': return { x: 1, y: 0 };
    case 'top': return { x: 0, y: -1 };
    case 'bottom': return { x: 0, y: 1 };
  }
}

/** True if axis-aligned or general segment AB intersects interior of rect R. */
export function segmentIntersectsRect(a: Point, b: Point, r: Rect): boolean {
  const minX = Math.min(a.x, b.x);
  const maxX = Math.max(a.x, b.x);
  const minY = Math.min(a.y, b.y);
  const maxY = Math.max(a.y, b.y);
  if (maxX <= r.x || minX >= r.x + r.w || maxY <= r.y || minY >= r.y + r.h) return false;
  if (Math.abs(a.x - b.x) < 0.01) {
    return a.x > r.x && a.x < r.x + r.w && maxY > r.y && minY < r.y + r.h;
  }
  if (Math.abs(a.y - b.y) < 0.01) {
    return a.y > r.y && a.y < r.y + r.h && maxX > r.x && minX < r.x + r.w;
  }
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  let t0 = 0;
  let t1 = 1;
  const checks: [number, number][] = [
    [-dx, a.x - r.x],
    [dx, r.x + r.w - a.x],
    [-dy, a.y - r.y],
    [dy, r.y + r.h - a.y],
  ];
  for (const [p, q] of checks) {
    if (Math.abs(p) < 1e-9) {
      if (q <= 0) return false;
    } else {
      const t = q / p;
      if (p < 0) {
        if (t > t1) return false;
        if (t > t0) t0 = t;
      } else {
        if (t < t0) return false;
        if (t < t1) t1 = t;
      }
    }
  }
  return t1 > t0 + 1e-4;
}

function cross2(o: Point, a: Point, b: Point): number {
  return (a.x - o.x) * (b.y - o.y) - (a.y - o.y) * (b.x - o.x);
}

function distSq(a: Point, b: Point): number {
  const dx = a.x - b.x;
  const dy = a.y - b.y;
  return dx * dx + dy * dy;
}

function onSegmentInterior(p: Point, a: Point, b: Point, eps = 0.5): boolean {
  if (distSq(p, a) < 1 || distSq(p, b) < 1) return false;
  return (
    p.x >= Math.min(a.x, b.x) - eps &&
    p.x <= Math.max(a.x, b.x) + eps &&
    p.y >= Math.min(a.y, b.y) - eps &&
    p.y <= Math.max(a.y, b.y) + eps
  );
}

/** Proper intersection between segments AB and CD (including vertex-on-interior-segment crossings; ignoring shared endpoints). */
export function segmentsCross(a: Point, b: Point, c: Point, d: Point): boolean {
  if (
    Math.max(a.x, b.x) < Math.min(c.x, d.x) - 0.5 ||
    Math.max(c.x, d.x) < Math.min(a.x, b.x) - 0.5 ||
    Math.max(a.y, b.y) < Math.min(c.y, d.y) - 0.5 ||
    Math.max(c.y, d.y) < Math.min(a.y, b.y) - 0.5
  ) {
    return false;
  }
  if (distSq(a, c) < 1 || distSq(a, d) < 1 || distSq(b, c) < 1 || distSq(b, d) < 1) return false;
  const d1 = cross2(c, d, a);
  const d2 = cross2(c, d, b);
  const d3 = cross2(a, b, c);
  const d4 = cross2(a, b, d);
  if (
    ((d1 > 1e-3 && d2 < -1e-3) || (d1 < -1e-3 && d2 > 1e-3)) &&
    ((d3 > 1e-3 && d4 < -1e-3) || (d3 < -1e-3 && d4 > 1e-3))
  ) {
    return true;
  }
  if (Math.abs(d1) <= 1e-2 && onSegmentInterior(a, c, d)) return true;
  if (Math.abs(d2) <= 1e-2 && onSegmentInterior(b, c, d)) return true;
  if (Math.abs(d3) <= 1e-2 && onSegmentInterior(c, a, b)) return true;
  if (Math.abs(d4) <= 1e-2 && onSegmentInterior(d, a, b)) return true;
  return false;
}

function segmentCrossesRectBorder(a: Point, b: Point, r: Rect): boolean {
  const tl = { x: r.x, y: r.y };
  const tr = { x: r.x + r.w, y: r.y };
  const br = { x: r.x + r.w, y: r.y + r.h };
  const bl = { x: r.x, y: r.y + r.h };
  return (
    segmentsCross(a, b, tl, tr) ||
    segmentsCross(a, b, tr, br) ||
    segmentsCross(a, b, br, bl) ||
    segmentsCross(a, b, bl, tl)
  );
}

/** Length of collinear overlap (within `tol` perpendicular px) between two axis-aligned segments. */
function collinearOverlapLen(a: Point, b: Point, c: Point, d: Point, tol = 5): number {
  const aH = Math.abs(a.y - b.y) < 0.5;
  const cH = Math.abs(c.y - d.y) < 0.5;
  if (aH && cH && Math.abs(a.y - c.y) <= tol) {
    const lo = Math.max(Math.min(a.x, b.x), Math.min(c.x, d.x));
    const hi = Math.min(Math.max(a.x, b.x), Math.max(c.x, d.x));
    return Math.max(0, hi - lo);
  }
  const aV = Math.abs(a.x - b.x) < 0.5;
  const cV = Math.abs(c.x - d.x) < 0.5;
  if (aV && cV && Math.abs(a.x - c.x) <= tol) {
    const lo = Math.max(Math.min(a.y, b.y), Math.min(c.y, d.y));
    const hi = Math.min(Math.max(a.y, b.y), Math.max(c.y, d.y));
    return Math.max(0, hi - lo);
  }
  return 0;
}

/** True if axis-aligned segment AB lies collinearly on (or within `tol` px of) any edge of rect R with positive overlap. */
function segmentHugsRectBorderCollinearly(a: Point, b: Point, r: Rect, tol = 2.5): boolean {
  const isH = Math.abs(a.y - b.y) < 0.5;
  if (isH) {
    const ov = Math.min(Math.max(a.x, b.x), r.x + r.w) - Math.max(Math.min(a.x, b.x), r.x);
    if (ov > 0.5 && (Math.abs(a.y - r.y) <= tol || Math.abs(a.y - (r.y + r.h)) <= tol)) return true;
  }
  const isV = Math.abs(a.x - b.x) < 0.5;
  if (isV) {
    const ov = Math.min(Math.max(a.y, b.y), r.y + r.h) - Math.max(Math.min(a.y, b.y), r.y);
    if (ov > 0.5 && (Math.abs(a.x - r.x) <= tol || Math.abs(a.x - (r.x + r.w)) <= tol)) return true;
  }
  return false;
}

function parallelHugPenalty(a: Point, b: Point, r: Rect, threshold: number): number {
  const isH = Math.abs(a.y - b.y) < 0.5;
  const isV = Math.abs(a.x - b.x) < 0.5;
  if (isH) {
    const lo = Math.min(a.x, b.x);
    const hi = Math.max(a.x, b.x);
    const ov = Math.min(hi, r.x + r.w + 8) - Math.max(lo, r.x - 8);
    if (ov <= 0.5) return 0;
    const d = Math.min(Math.abs(a.y - r.y), Math.abs(a.y - (r.y + r.h)));
    return d < threshold ? (threshold - d) * ov : 0;
  }
  if (isV) {
    const lo = Math.min(a.y, b.y);
    const hi = Math.max(a.y, b.y);
    const ov = Math.min(hi, r.y + r.h + 8) - Math.max(lo, r.y - 8);
    if (ov <= 0.5) return 0;
    const d = Math.min(Math.abs(a.x - r.x), Math.abs(a.x - (r.x + r.w)));
    return d < threshold ? (threshold - d) * ov : 0;
  }
  return 0;
}

function resolveSide(r: Rect, side: AnchorSide | string, other: Rect): ResolvedSide {
  if (VALID_SIDES.has(side as ResolvedSide)) return side as ResolvedSide;
  const dx = other.x + other.w / 2 - (r.x + r.w / 2);
  const dy = other.y + other.h / 2 - (r.y + r.h / 2);
  return Math.abs(dx) >= Math.abs(dy) ? (dx >= 0 ? 'right' : 'left') : (dy >= 0 ? 'bottom' : 'top');
}

function anchorPoint(r: Rect, side: ResolvedSide, offset = 0): Point {
  switch (side) {
    case 'left': return { x: r.x, y: r.y + r.h / 2 + offset };
    case 'right': return { x: r.x + r.w, y: r.y + r.h / 2 + offset };
    case 'top': return { x: r.x + r.w / 2 + offset, y: r.y };
    case 'bottom': return { x: r.x + r.w / 2 + offset, y: r.y + r.h };
  }
}

function stepOut(p: Point, side: ResolvedSide, dist: number): Point {
  const n = normalOf(side);
  return { x: p.x + n.x * dist, y: p.y + n.y * dist };
}

/** Validate raw manual routing props (usable both at compile-time and runtime). */
export function validateManualEdgeProps(
  edgeId: string,
  props: {
    fromSide?: unknown;
    toSide?: unknown;
    waypoints?: unknown;
    fromOffset?: unknown;
    toOffset?: unknown;
    labelOffset?: unknown;
  },
): RouteDiagnostic[] {
  const diags: RouteDiagnostic[] = [];
  if (props.fromSide !== undefined && (typeof props.fromSide !== 'string' || !KNOWN_ANCHOR_SIDES.has(props.fromSide))) {
    diags.push({ edgeId, code: 'invalid_side', message: `Invalid fromSide "${String(props.fromSide)}"; falling back to auto.` });
  }
  if (props.toSide !== undefined && (typeof props.toSide !== 'string' || !KNOWN_ANCHOR_SIDES.has(props.toSide))) {
    diags.push({ edgeId, code: 'invalid_side', message: `Invalid toSide "${String(props.toSide)}"; falling back to auto.` });
  }
  const checkOffset = (name: 'fromOffset' | 'toOffset', val: unknown) => {
    if (val === undefined) return;
    if (typeof val === 'number') {
      if (!Number.isFinite(val)) diags.push({ edgeId, code: 'invalid_offset', message: `${name} must be a finite number or "%" string.` });
      return;
    }
    if (typeof val === 'string' && PERCENT_RE.test(val.trim())) return;
    diags.push({ edgeId, code: 'invalid_offset', message: `${name}="${String(val)}" must be a finite number or percentage string like "20%".` });
  };
  checkOffset('fromOffset', props.fromOffset);
  checkOffset('toOffset', props.toOffset);

  if (props.waypoints !== undefined) {
    if (!Array.isArray(props.waypoints)) {
      diags.push({ edgeId, code: 'invalid_waypoint', message: 'waypoints must be an array of { x, y } points.' });
    } else {
      if (props.waypoints.length > MAX_WAYPOINTS) {
        diags.push({ edgeId, code: 'invalid_waypoint', message: `waypoints length ${props.waypoints.length} exceeds limit ${MAX_WAYPOINTS}.` });
      }
      const isCoord = (v: unknown) =>
        (typeof v === 'number' && Number.isFinite(v)) ||
        v === 'from' ||
        v === 'to' ||
        (typeof v === 'string' && PERCENT_RE.test(v.trim()));
      for (let i = 0; i < Math.min(props.waypoints.length, MAX_WAYPOINTS); i++) {
        const wp = props.waypoints[i] as Record<string, unknown> | null | undefined;
        if (!wp || typeof wp !== 'object' || !isCoord(wp.x) || !isCoord(wp.y)) {
          diags.push({
            edgeId,
            code: 'invalid_waypoint',
            index: i,
            message: `waypoints[${i}] must have valid x and y (finite number, "%" string, "from", or "to").`,
          });
        }
      }
    }
  }

  if (props.labelOffset !== undefined) {
    const lo = props.labelOffset as Record<string, unknown> | null;
    if (!lo || typeof lo !== 'object' || Array.isArray(lo)) {
      diags.push({ edgeId, code: 'invalid_label_offset', message: 'labelOffset must be an object { at?, x?, y?, dx?, dy? }.' });
    } else {
      if (lo.at !== undefined && (typeof lo.at !== 'number' || !Number.isFinite(lo.at) || lo.at < 0 || lo.at > 1)) {
        diags.push({ edgeId, code: 'invalid_label_offset', message: 'labelOffset.at must be a number in [0, 1].' });
      }
      for (const k of ['x', 'y', 'dx', 'dy'] as const) {
        if (lo[k] !== undefined && (typeof lo[k] !== 'number' || !Number.isFinite(lo[k] as number))) {
          diags.push({ edgeId, code: 'invalid_label_offset', message: `labelOffset.${k} must be a finite number.` });
        }
      }
    }
  }
  return diags;
}

function resolveOffsetPx(
  raw: unknown,
  node: BoardNode,
  side: ResolvedSide,
  edgeId: string,
  field: 'fromOffset' | 'toOffset',
  diags: RouteDiagnostic[],
): { locked: boolean; px: number } {
  if (raw === undefined) return { locked: false, px: 0 };
  const sideLen = side === 'top' || side === 'bottom' ? node.rect.w : node.rect.h;
  let val: number | null = null;
  if (typeof raw === 'number' && Number.isFinite(raw)) {
    val = raw;
  } else if (typeof raw === 'string' && PERCENT_RE.test(raw.trim())) {
    val = (parseFloat(raw.trim()) / 100) * sideLen;
  }
  if (val === null) {
    diags.push({ edgeId, code: 'invalid_offset', message: `${field} is invalid; using side center.` });
    return { locked: true, px: 0 };
  }
  if (node.shape === 'decision' && Math.abs(val) > 0.5) {
    diags.push({ edgeId, code: 'invalid_offset', message: `${field} on diamond node "${node.id}" must be 0 (fixed tip).` });
    return { locked: true, px: 0 };
  }
  const maxAllowed = Math.max(0, sideLen / 2 - 4);
  if (Math.abs(val) > maxAllowed + 0.5) {
    diags.push({
      edgeId,
      code: 'invalid_offset',
      message: `${field}=${round1(val)} exceeds usable side half-span ±${round1(maxAllowed)}; clamped.`,
    });
    val = Math.max(-maxAllowed, Math.min(maxAllowed, val));
  }
  return { locked: true, px: val };
}

function resolveManualWaypoints(
  raw: readonly unknown[],
  p1: Point,
  p2: Point,
  boardSize: { w: number; h: number },
  edgeId: string,
  diags: RouteDiagnostic[],
): { valid: boolean; pts: Point[] } {
  const out: Point[] = [p1];
  let valid = true;
  const resolveAxis = (v: unknown, axis: 'x' | 'y'): number | null => {
    if (typeof v === 'number' && Number.isFinite(v)) return v;
    if (v === 'from') return axis === 'x' ? p1.x : p1.y;
    if (v === 'to') return axis === 'x' ? p2.x : p2.y;
    if (typeof v === 'string' && PERCENT_RE.test(v.trim())) {
      const pct = parseFloat(v.trim()) / 100;
      const span = axis === 'x' ? boardSize.w : boardSize.h;
      return span > 0 ? pct * span : null;
    }
    return null;
  };
  const limit = Math.min(raw.length, MAX_WAYPOINTS);
  if (raw.length > MAX_WAYPOINTS) {
    valid = false;
    diags.push({ edgeId, code: 'invalid_waypoint', message: `waypoints length ${raw.length} exceeds ${MAX_WAYPOINTS}.` });
  }
  for (let i = 0; i < limit; i++) {
    const item = raw[i] as Record<string, unknown> | null | undefined;
    if (!item || typeof item !== 'object') {
      valid = false;
      diags.push({ edgeId, code: 'invalid_waypoint', index: i, message: `waypoints[${i}] is not an object.` });
      continue;
    }
    const rx = resolveAxis(item.x, 'x');
    const ry = resolveAxis(item.y, 'y');
    if (rx === null || ry === null || !Number.isFinite(rx) || !Number.isFinite(ry)) {
      valid = false;
      diags.push({ edgeId, code: 'invalid_waypoint', index: i, message: `waypoints[${i}] has invalid coordinates.` });
      continue;
    }
    const pt = { x: rx, y: ry };
    const prev = out[out.length - 1]!;
    if (Math.hypot(pt.x - prev.x, pt.y - prev.y) > 0.25) out.push(pt);
  }
  const prev = out[out.length - 1]!;
  if (Math.hypot(p2.x - prev.x, p2.y - prev.y) > 0.25 || out.length === 1) out.push(p2);
  return { valid, pts: out };
}

/* =====================================================================
 * Unified Path Geometry: Single Source of Truth for SVG `d`, Collisions,
 * Tangents, Crossings, and Constant-Speed Arc-Length Sampling
 * ===================================================================== */

export function sampleQuad(q: { x1: number; y1: number; cx: number; cy: number; x2: number; y2: number }, t: number): Point {
  const mt = 1 - t;
  return {
    x: mt * mt * q.x1 + 2 * mt * t * q.cx + t * t * q.x2,
    y: mt * mt * q.y1 + 2 * mt * t * q.cy + t * t * q.y2,
  };
}

export function sampleCubic(
  c: { x1: number; y1: number; c1x: number; c1y: number; c2x: number; c2y: number; x2: number; y2: number },
  t: number,
): Point {
  const mt = 1 - t;
  return {
    x: mt * mt * mt * c.x1 + 3 * mt * mt * t * c.c1x + 3 * mt * t * t * c.c2x + t * t * t * c.x2,
    y: mt * mt * mt * c.y1 + 3 * mt * mt * t * c.c1y + 3 * mt * t * t * c.c2y + t * t * t * c.y2,
  };
}

function sampleQuadSeg(a: Point, c: Point, b: Point, steps: number): Point[] {
  const pts: Point[] = [];
  for (let i = 0; i <= steps; i++) {
    pts.push(sampleQuad({ x1: a.x, y1: a.y, cx: c.x, cy: c.y, x2: b.x, y2: b.y }, i / steps));
  }
  return pts;
}

function sampleCubicSeg(a: Point, c1: Point, c2: Point, b: Point, steps: number): Point[] {
  const pts: Point[] = [];
  for (let i = 0; i <= steps; i++) {
    pts.push(sampleCubic({ x1: a.x, y1: a.y, c1x: c1.x, c1y: c1.y, c2x: c2.x, c2y: c2.y, x2: b.x, y2: b.y }, i / steps));
  }
  return pts;
}

/** Build PathSegments from a polyline with adaptive safe corner fillets (shrinking radius to 0 if a fillet would hit an obstacle). */
export function buildPathSegmentsFromPolyline(
  pts: Point[],
  maxRadius = 14,
  avoidRects: Rect[] = [],
): PathSegment[] {
  if (pts.length < 2) return [];
  if (pts.length === 2 || maxRadius <= 0) {
    const out: PathSegment[] = [];
    for (let i = 1; i < pts.length; i++) out.push({ kind: 'line', a: pts[i - 1]!, b: pts[i]! });
    return out;
  }

  const segs: PathSegment[] = [];
  let cursor = pts[0]!;

  for (let i = 1; i < pts.length - 1; i++) {
    const prev = pts[i - 1]!;
    const cur = pts[i]!;
    const next = pts[i + 1]!;
    const d1 = Math.hypot(cur.x - prev.x, cur.y - prev.y);
    const d2 = Math.hypot(next.x - cur.x, next.y - cur.y);
    if (d1 < 1 || d2 < 1) {
      if (Math.hypot(cur.x - cursor.x, cur.y - cursor.y) > 0.1) segs.push({ kind: 'line', a: cursor, b: cur });
      cursor = cur;
      continue;
    }
    const maxCornerR = Math.min(maxRadius, d1 * 0.45, d2 * 0.45);
    const candidateRadii = maxCornerR > 0.5 ? [maxCornerR, maxCornerR * 0.5, Math.min(4, maxCornerR * 0.25), 0] : [0];
    let chosenR = 0;
    for (const r of candidateRadii) {
      if (r <= 0.5) {
        chosenR = 0;
        break;
      }
      const pIn = { x: cur.x - ((cur.x - prev.x) / d1) * r, y: cur.y - ((cur.y - prev.y) / d1) * r };
      const pOut = { x: cur.x + ((next.x - cur.x) / d2) * r, y: cur.y + ((next.y - cur.y) / d2) * r };
      if (avoidRects.length === 0) {
        chosenR = r;
        break;
      }
      const arcPts = sampleQuadSeg(pIn, cur, pOut, 6);
      let hits = false;
      for (let k = 1; k < arcPts.length && !hits; k++) {
        for (const rect of avoidRects) {
          if (segmentIntersectsRect(arcPts[k - 1]!, arcPts[k]!, rect)) {
            hits = true;
            break;
          }
        }
      }
      if (!hits) {
        chosenR = r;
        break;
      }
    }

    if (chosenR <= 0.5) {
      if (Math.hypot(cur.x - cursor.x, cur.y - cursor.y) > 0.1) segs.push({ kind: 'line', a: cursor, b: cur });
      cursor = cur;
    } else {
      const pIn = { x: cur.x - ((cur.x - prev.x) / d1) * chosenR, y: cur.y - ((cur.y - prev.y) / d1) * chosenR };
      const pOut = { x: cur.x + ((next.x - cur.x) / d2) * chosenR, y: cur.y + ((next.y - cur.y) / d2) * chosenR };
      if (Math.hypot(pIn.x - cursor.x, pIn.y - cursor.y) > 0.1) segs.push({ kind: 'line', a: cursor, b: pIn });
      segs.push({ kind: 'quad', a: pIn, c: cur, b: pOut });
      cursor = pOut;
    }
  }

  const last = pts[pts.length - 1]!;
  if (Math.hypot(last.x - cursor.x, last.y - cursor.y) > 0.1 || segs.length === 0) {
    segs.push({ kind: 'line', a: cursor, b: last });
  }
  return segs;
}

/** Serialize PathSegments into an exact SVG `d` string. */
export function segmentsToSvgPath(segs: readonly PathSegment[]): string {
  if (segs.length === 0) return '';
  const first = segs[0]!.a;
  const parts: string[] = [`M ${round1(first.x)} ${round1(first.y)}`];
  for (const s of segs) {
    if (s.kind === 'line') {
      parts.push(`L ${round1(s.b.x)} ${round1(s.b.y)}`);
    } else if (s.kind === 'quad') {
      parts.push(`Q ${round1(s.c.x)} ${round1(s.c.y)} ${round1(s.b.x)} ${round1(s.b.y)}`);
    } else {
      parts.push(`C ${round1(s.c1.x)} ${round1(s.c1.y)} ${round1(s.c2.x)} ${round1(s.c2.y)} ${round1(s.b.x)} ${round1(s.b.y)}`);
    }
  }
  return parts.join(' ');
}

/** Build a clean SVG path with rounded quadratic corners for an orthogonal polyline. */
export function buildRoundedPolylinePath(pts: Point[], maxRadius = 14): string {
  if (pts.length === 0) return '';
  if (pts.length === 1) return `M ${round1(pts[0]!.x)} ${round1(pts[0]!.y)}`;
  return segmentsToSvgPath(buildPathSegmentsFromPolyline(pts, maxRadius));
}

/** Flatten PathSegments into a dense polyline + cumulative arc-length table (subdividing curves to <= 0.25px sagitta error). */
export function buildArcLengthTable(segs: readonly PathSegment[]): { points: Point[]; arcTable: ArcSample[]; totalLength: number } {
  if (segs.length === 0) return { points: [], arcTable: [], totalLength: 0 };
  const dense: Point[] = [segs[0]!.a];
  for (const s of segs) {
    if (s.kind === 'line') {
      dense.push(s.b);
    } else if (s.kind === 'quad') {
      const chord = Math.hypot(s.b.x - s.a.x, s.b.y - s.a.y);
      const hull = Math.hypot(s.c.x - s.a.x, s.c.y - s.a.y) + Math.hypot(s.b.x - s.c.x, s.b.y - s.c.y);
      const steps = Math.max(6, Math.min(28, Math.ceil((hull - chord + 8) * 0.45) + 4));
      const sub = sampleQuadSeg(s.a, s.c, s.b, steps);
      for (let i = 1; i < sub.length; i++) dense.push(sub[i]!);
    } else {
      const hull =
        Math.hypot(s.c1.x - s.a.x, s.c1.y - s.a.y) +
        Math.hypot(s.c2.x - s.c1.x, s.c2.y - s.c1.y) +
        Math.hypot(s.b.x - s.c2.x, s.b.y - s.c2.y);
      const steps = Math.max(10, Math.min(36, Math.ceil(hull / 14)));
      const sub = sampleCubicSeg(s.a, s.c1, s.c2, s.b, steps);
      for (let i = 1; i < sub.length; i++) dense.push(sub[i]!);
    }
  }
  const arcTable: ArcSample[] = [{ s: 0, p: dense[0]! }];
  let total = 0;
  for (let i = 1; i < dense.length; i++) {
    const prev = dense[i - 1]!;
    const cur = dense[i]!;
    const d = Math.hypot(cur.x - prev.x, cur.y - prev.y);
    if (d > 1e-6) {
      total += d;
      arcTable.push({ s: total, p: cur });
    }
  }
  if (arcTable.length === 1 && dense.length > 1) {
    arcTable.push({ s: 0, p: dense[dense.length - 1]! });
  }
  return { points: dense, arcTable, totalLength: total };
}

/** True constant-speed arc-length sampling along a precomputed ArcSample table (t in [0, 1]). */
export function sampleArcTable(table: readonly ArcSample[], t: number): Point {
  if (table.length === 0) return { x: 0, y: 0 };
  if (table.length === 1) return table[0]!.p;
  const clamped = Math.max(0, Math.min(1, t));
  const total = table[table.length - 1]!.s;
  if (total <= 1e-6) return clamped < 0.5 ? table[0]!.p : table[table.length - 1]!.p;
  if (clamped === 0) return table[0]!.p;
  if (clamped === 1) return table[table.length - 1]!.p;
  const target = clamped * total;
  let lo = 0;
  let hi = table.length - 1;
  while (lo + 1 < hi) {
    const mid = (lo + hi) >> 1;
    if (table[mid]!.s <= target) lo = mid;
    else hi = mid;
  }
  const a = table[lo]!;
  const b = table[hi]!;
  const span = b.s - a.s;
  const f = span > 1e-6 ? (target - a.s) / span : 0;
  return { x: a.p.x + (b.p.x - a.p.x) * f, y: a.p.y + (b.p.y - a.p.y) * f };
}

function segmentTangents(segs: readonly PathSegment[]): { startFrom: Point; startTo: Point; headFrom: Point; headTo: Point } {
  if (segs.length === 0) {
    const z = { x: 0, y: 0 };
    return { startFrom: z, startTo: z, headFrom: z, headTo: z };
  }
  const first = segs[0]!;
  const last = segs[segs.length - 1]!;
  const startTo = first.a;
  let startFrom: Point;
  if (first.kind === 'line') startFrom = first.b;
  else if (first.kind === 'quad') startFrom = Math.hypot(first.c.x - first.a.x, first.c.y - first.a.y) > 0.5 ? first.c : first.b;
  else startFrom = Math.hypot(first.c1.x - first.a.x, first.c1.y - first.a.y) > 0.5 ? first.c1 : first.c2;

  const headTo = last.b;
  let headFrom: Point;
  if (last.kind === 'line') headFrom = last.a;
  else if (last.kind === 'quad') headFrom = Math.hypot(last.b.x - last.c.x, last.b.y - last.c.y) > 0.5 ? last.c : last.a;
  else headFrom = Math.hypot(last.b.x - last.c2.x, last.b.y - last.c2.y) > 0.5 ? last.c2 : last.c1;

  return { startFrom, startTo, headFrom, headTo };
}

/** Total Euclidean length along a polyline (in px). */
export function polylineLength(pts: readonly Point[]): number {
  let total = 0;
  for (let i = 1; i < pts.length; i++) {
    total += Math.hypot(pts[i]!.x - pts[i - 1]!.x, pts[i]!.y - pts[i - 1]!.y);
  }
  return total;
}

/** Arc-length parameterized sampling along a polyline (for constant-speed pulse packets). */
export function samplePolyline(pts: readonly Point[], t: number): Point {
  if (pts.length === 0) return { x: 0, y: 0 };
  if (pts.length === 1) return pts[0]!;
  const clamped = Math.max(0, Math.min(1, t));
  const lens: number[] = [];
  let total = 0;
  for (let i = 1; i < pts.length; i++) {
    const l = Math.hypot(pts[i]!.x - pts[i - 1]!.x, pts[i]!.y - pts[i - 1]!.y);
    lens.push(l);
    total += l;
  }
  if (total < 1e-6) return pts[0]!;
  let target = clamped * total;
  for (let i = 0; i < lens.length; i++) {
    const l = lens[i]!;
    if (target <= l || i === lens.length - 1) {
      const f = l > 1e-6 ? target / l : 0;
      const a = pts[i]!;
      const b = pts[i + 1]!;
      return { x: a.x + (b.x - a.x) * f, y: a.y + (b.y - a.y) * f };
    }
    target -= l;
  }
  return pts[pts.length - 1]!;
}

/** Simplify consecutive zero-length points & SAME-DIRECTION collinear segments (never collapsing genuine hairpins). */
function simplifyPolyline(pts: Point[]): Point[] {
  if (pts.length <= 2) return pts;
  const dedup: Point[] = [pts[0]!];
  for (let i = 1; i < pts.length; i++) {
    const prev = dedup[dedup.length - 1]!;
    if (Math.hypot(pts[i]!.x - prev.x, pts[i]!.y - prev.y) > 0.25) dedup.push(pts[i]!);
  }
  if (dedup.length <= 2) return dedup;
  const out: Point[] = [dedup[0]!];
  for (let i = 1; i < dedup.length - 1; i++) {
    const a = out[out.length - 1]!;
    const b = dedup[i]!;
    const c = dedup[i + 1]!;
    const v1x = b.x - a.x;
    const v1y = b.y - a.y;
    const v2x = c.x - b.x;
    const v2y = c.y - b.y;
    const sameX = Math.abs(v1x) < 0.15 && Math.abs(v2x) < 0.15 && v1y * v2y > 0;
    const sameY = Math.abs(v1y) < 0.15 && Math.abs(v2y) < 0.15 && v1x * v2x > 0;
    if (!sameX && !sameY) out.push(b);
  }
  out.push(dedup[dedup.length - 1]!);
  return out;
}

/** Deduplicate coordinate lines while strictly keeping every exact port/stub axis intact. */
function dedupeCoords(values: number[], keepExact: number[], tol = 6): number[] {
  const exactSet: number[] = [];
  for (const k of keepExact) {
    if (!exactSet.some((e) => Math.abs(e - k) < 0.05)) exactSet.push(k);
  }
  const sorted = [...values].sort((a, b) => a - b);
  const out: number[] = [...exactSet];
  for (const v of sorted) {
    if (out.some((o) => Math.abs(o - v) <= tol)) continue;
    out.push(v);
  }
  out.sort((a, b) => a - b);
  return out;
}

type ExistingSeg = { a: Point; b: Point; edgeId: string };

/** Validate that a port stub segment p→s does not slice through any obstacle or opposite endpoint. */
function isStubClear(
  p: Point,
  s: Point,
  ownRect: Rect,
  otherRect: Rect,
  hardObstacles: Rect[],
  callouts: Rect[],
  headers: Rect[],
  includeHeaders: boolean,
  obsPad = 2,
): boolean {
  if (segmentIntersectsRect(p, s, inflate(otherRect, Math.min(1, obsPad)))) return false;
  const len = Math.hypot(s.x - p.x, s.y - p.y);
  if (len > 0.25) {
    const probe = { x: p.x + ((s.x - p.x) / len) * Math.min(1, len * 0.5), y: p.y + ((s.y - p.y) / len) * Math.min(1, len * 0.5) };
    if (pointInRect(probe, ownRect)) return false;
  }
  for (const r of hardObstacles) if (segmentIntersectsRect(p, s, inflate(r, obsPad))) return false;
  for (const c of callouts) if (segmentIntersectsRect(p, s, inflate(c, obsPad))) return false;
  if (includeHeaders) {
    for (const h of headers) if (segmentIntersectsRect(p, s, inflate(h, obsPad))) return false;
  }
  return true;
}

function chooseSafeStub(
  p: Point,
  side: ResolvedSide,
  ownRect: Rect,
  otherRect: Rect,
  hardObstacles: Rect[],
  callouts: Rect[],
  headers: Rect[],
  preferredStub: number,
  includeHeaders: boolean,
  obsPad = 2,
): { s: Point; clear: boolean } {
  const candidates = [preferredStub, 14, 10, 6, 3, 1.5].filter((v, i, arr) => v > 0 && arr.indexOf(v) === i);
  for (const dist of candidates) {
    const pad = dist < 3 ? Math.min(obsPad, 0.25) : obsPad;
    const s = stepOut(p, side, dist);
    if (isStubClear(p, s, ownRect, otherRect, hardObstacles, callouts, headers, includeHeaders, pad)) {
      return { s, clear: true };
    }
  }
  return { s: stepOut(p, side, 1.5), clear: false };
}

/** Check if a direct straight segment between opposing facing ports is clean (handles tight 4-14px gaps). */
function canDirectFaceConnect(
  p1: Point,
  fromSide: ResolvedSide,
  p2: Point,
  toSide: ResolvedSide,
  fromRect: Rect,
  toRect: Rect,
  hardObstacles: Rect[],
  callouts: Rect[],
  headers: Rect[],
  borders: Rect[],
): boolean {
  const opposite =
    (fromSide === 'right' && toSide === 'left' && p2.x > p1.x && Math.abs(p1.y - p2.y) < 0.05) ||
    (fromSide === 'left' && toSide === 'right' && p2.x < p1.x && Math.abs(p1.y - p2.y) < 0.05) ||
    (fromSide === 'bottom' && toSide === 'top' && p2.y > p1.y && Math.abs(p1.x - p2.x) < 0.05) ||
    (fromSide === 'top' && toSide === 'bottom' && p2.y < p1.y && Math.abs(p1.x - p2.x) < 0.05);
  if (!opposite) return false;
  if (hardObstacles.some((r) => segmentIntersectsRect(p1, p2, inflate(r, 2)))) return false;
  if (callouts.some((r) => segmentIntersectsRect(p1, p2, inflate(r, 2)))) return false;
  if (headers.some((r) => segmentIntersectsRect(p1, p2, inflate(r, 2)))) return false;
  if (borders.some((b) => segmentHugsRectBorderCollinearly(p1, p2, b, 2.5))) return false;
  if (segmentIntersectsRect(p1, p2, fromRect) || segmentIntersectsRect(p1, p2, toRect)) return false;
  return true;
}

/** Route a self-loop cleanly outside the node perimeter with nonzero area. */
function routeSelfLoop(
  p1: Point,
  fromSide: ResolvedSide,
  p2: Point,
  toSide: ResolvedSide,
  nodeRect: Rect,
): Point[] {
  const pad = 28;
  const s1 = stepOut(p1, fromSide, pad);
  if (fromSide === toSide) {
    const isH = fromSide === 'top' || fromSide === 'bottom';
    const spread = Math.min(24, Math.max(10, (isH ? nodeRect.w : nodeRect.h) * 0.25));
    const a1 = isH ? { x: p1.x - spread, y: p1.y } : { x: p1.x, y: p1.y - spread };
    const a2 = isH ? { x: p2.x + spread, y: p2.y } : { x: p2.x, y: p2.y + spread };
    return simplifyPolyline([a1, stepOut(a1, fromSide, pad), stepOut(a2, toSide, pad), a2]);
  }
  const s2 = stepOut(p2, toSide, pad);
  const corner: Point =
    fromSide === 'left' || fromSide === 'right'
      ? { x: s1.x, y: s2.y }
      : { x: s2.x, y: s1.y };
  return simplifyPolyline([p1, s1, corner, s2, p2]);
}

/**
 * Hard-obstacle-aware 4-direction visibility-grid A* orthogonal router:
 * - Validates port stubs so首尾段 never pierce nodes/headers.
 * - Uses 4 signed directions (+x, -x, +y, -y) forbidding 180° hairpin reversals.
 * - Hard-rejects node bodies, callouts, and headers in strict pass; falls back through
 *   controlled clearance relaxation before ever reporting `blocked`.
 */
function routeOrthogonalAStar(
  p1: Point,
  fromSide: ResolvedSide,
  p2: Point,
  toSide: ResolvedSide,
  fromRect: Rect,
  toRect: Rect,
  hardObstacles: Rect[],
  softObstacles: SoftObstacle[],
  existingSegments: ExistingSeg[],
): { pts: Point[]; clean: boolean } {
  const calloutsRaw = softObstacles.filter((o) => o.kind === 'callout').map((o) => o.rect);
  const headersRaw = softObstacles.filter((o) => o.kind === 'header').map((o) => o.rect);
  const focusRaw = softObstacles.filter((o) => o.kind === 'focus').map((o) => o.rect);
  const borders = softObstacles.filter((o) => o.kind === 'border').map((o) => o.rect);

  if (canDirectFaceConnect(p1, fromSide, p2, toSide, fromRect, toRect, hardObstacles, calloutsRaw, headersRaw, borders)) {
    const directHitsExisting = existingSegments.some((ex) => collinearOverlapLen(p1, p2, ex.a, ex.b, 5) > 2);
    if (!directHitsExisting) return { pts: [p1, p2], clean: true };
  }

  const gapHint = Math.max(Math.abs(p2.x - p1.x), Math.abs(p2.y - p1.y));
  const preferredStub = Math.min(22, Math.max(12, gapHint * 0.22));

  const dirIndex = (side: ResolvedSide, outward: boolean): number => {
    // 0: +x, 1: -x, 2: +y, 3: -y
    if (side === 'right') return outward ? 0 : 1;
    if (side === 'left') return outward ? 1 : 0;
    if (side === 'bottom') return outward ? 2 : 3;
    return outward ? 3 : 2;
  };
  const startDir = dirIndex(fromSide, true);
  const goalDir = dirIndex(toSide, false); // direction moving INTO toNode

  const runPass = (
    hardPad: number,
    softPad: number,
    rejectHeaders: boolean,
    rejectFocus: boolean,
  ): { pts: Point[]; clean: boolean } | null => {
    const stubPad = Math.min(2, hardPad);
    const st1 = chooseSafeStub(p1, fromSide, fromRect, toRect, hardObstacles, calloutsRaw, headersRaw, preferredStub, rejectHeaders, stubPad);
    const st2 = chooseSafeStub(p2, toSide, toRect, fromRect, hardObstacles, calloutsRaw, headersRaw, preferredStub, rejectHeaders, stubPad);
    if (rejectHeaders && (!st1.clear || !st2.clear)) return null;
    const s1 = st1.s;
    const s2 = st2.s;

    const paddedHard = hardObstacles.map((r) => inflate(r, hardPad));
    const callouts = calloutsRaw.map((r) => inflate(r, softPad));
    const headers = headersRaw.map((r) => inflate(r, softPad));
    const focuses = focusRaw
      .filter((f) => !rectsOverlap(f, fromRect) && !rectsOverlap(f, toRect))
      .map((r) => inflate(r, softPad));
    const selfBodies = [inflate(fromRect, Math.min(1, hardPad)), inflate(toRect, Math.min(1, hardPad))];

    const rawX: number[] = [p1.x, p2.x, s1.x, s2.x, (s1.x + s2.x) / 2];
    const rawY: number[] = [p1.y, p2.y, s1.y, s2.y, (s1.y + s2.y) / 2];

    const allBoxes = [fromRect, toRect, ...hardObstacles, ...headersRaw, ...calloutsRaw];
    const corridorBoxes = [...allBoxes, ...borders];
    let minX = Math.min(p1.x, p2.x, s1.x, s2.x);
    let maxX = Math.max(p1.x, p2.x, s1.x, s2.x);
    let minY = Math.min(p1.y, p2.y, s1.y, s2.y);
    let maxY = Math.max(p1.y, p2.y, s1.y, s2.y);

    const margin = Math.max(10, hardPad + 8);
    for (const b of corridorBoxes) {
      minX = Math.min(minX, b.x);
      maxX = Math.max(maxX, b.x + b.w);
      minY = Math.min(minY, b.y);
      maxY = Math.max(maxY, b.y + b.h);
      rawX.push(b.x - margin, b.x + b.w + margin);
      rawY.push(b.y - margin, b.y + b.h + margin);
    }
    rawX.push(minX - 36, maxX + 36);
    rawY.push(minY - 36, maxY + 36);

    // Add spacious corridor centerlines between nearby spans (bounded O(N) window so large 144-node grids stay fast)
    const addCorridorMids = (boxes: Rect[], axis: 'x' | 'y', target: number[]) => {
      const spans = boxes
        .map((b) => (axis === 'x' ? ([b.x, b.x + b.w] as const) : ([b.y, b.y + b.h] as const)))
        .sort((a, b) => a[0] - b[0]);
      let curHi = spans[0]?.[1] ?? 0;
      for (const [lo, hi] of spans) {
        if (lo > curHi + 10) target.push((curHi + lo) / 2);
        curHi = Math.max(curHi, hi);
      }
      const win = Math.min(spans.length, 6);
      for (let i = 0; i < spans.length; i++) {
        for (let j = i + 1; j < Math.min(spans.length, i + win); j++) {
          const gap = spans[j]![0] - spans[i]![1];
          if (gap >= 12 && gap <= 260) target.push((spans[i]![1] + spans[j]![0]) / 2);
        }
      }
    };
    addCorridorMids(allBoxes, 'x', rawX);
    addCorridorMids(allBoxes, 'y', rawY);
    if (borders.length > 0) {
      addCorridorMids([...borders, fromRect, toRect], 'x', rawX);
      addCorridorMids([...borders, fromRect, toRect], 'y', rawY);
    }

    const xs = dedupeCoords(rawX, [s1.x, s2.x], 6);
    const ys = dedupeCoords(rawY, [s1.y, s2.y], 6);
    const nx = xs.length;
    const ny = ys.length;

    const findIdx = (arr: number[], v: number) => {
      let best = 0;
      let bestD = Infinity;
      for (let i = 0; i < arr.length; i++) {
        const d = Math.abs(arr[i]! - v);
        if (d < bestD) { bestD = d; best = i; }
      }
      return best;
    };

    const sx = findIdx(xs, s1.x);
    const sy = findIdx(ys, s1.y);
    const gx = findIdx(xs, s2.x);
    const gy = findIdx(ys, s2.y);

    const totalStates = nx * ny * 4;
    const gScore = new Float64Array(totalStates).fill(Infinity);
    const parent = new Int32Array(totalStates).fill(-1);
    const closed = new Uint8Array(totalStates);

    const heapState: number[] = [];
    const heapF: number[] = [];
    const push = (st: number, f: number) => {
      let i = heapState.length;
      heapState.push(st);
      heapF.push(f);
      while (i > 0) {
        const p = (i - 1) >> 1;
        if (heapF[p]! <= heapF[i]!) break;
        [heapState[p], heapState[i]] = [heapState[i]!, heapState[p]!];
        [heapF[p], heapF[i]] = [heapF[i]!, heapF[p]!];
        i = p;
      }
    };
    const pop = (): number => {
      const top = heapState[0]!;
      const lastS = heapState.pop()!;
      const lastF = heapF.pop()!;
      if (heapState.length > 0) {
        heapState[0] = lastS;
        heapF[0] = lastF;
        let i = 0;
        const n = heapState.length;
        while (true) {
          let best = i;
          const l = i * 2 + 1;
          const r = l + 1;
          if (l < n && heapF[l]! < heapF[best]!) best = l;
          if (r < n && heapF[r]! < heapF[best]!) best = r;
          if (best === i) break;
          [heapState[i], heapState[best]] = [heapState[best]!, heapState[i]!];
          [heapF[i], heapF[best]] = [heapF[best]!, heapF[i]!];
          i = best;
        }
      }
      return top;
    };

    const stateId = (ix: number, iy: number, dir: number) => ((iy * nx + ix) << 2) | dir;
    const hCost = (ix: number, iy: number) => Math.abs(xs[ix]! - xs[gx]!) + Math.abs(ys[iy]! - ys[gy]!);

    const startSt = stateId(sx, sy, startDir);
    gScore[startSt] = 0;
    push(startSt, hCost(sx, sy));

    const segCost = (a: Point, b: Point): number => {
      for (const r of paddedHard) if (segmentIntersectsRect(a, b, r)) return Infinity;
      for (const r of callouts) if (segmentIntersectsRect(a, b, r)) return Infinity;
      for (const r of selfBodies) if (segmentIntersectsRect(a, b, r)) return Infinity;
      if (rejectHeaders) {
        for (const h of headers) if (segmentIntersectsRect(a, b, h)) return Infinity;
      }
      if (rejectFocus) {
        for (const f of focuses) if (segmentIntersectsRect(a, b, f)) return Infinity;
      }
      let cost = Math.hypot(b.x - a.x, b.y - a.y);
      if (!rejectHeaders) {
        for (const h of headers) if (segmentIntersectsRect(a, b, h)) cost += 8_000;
      }
      if (!rejectFocus) {
        for (const f of focuses) if (segmentIntersectsRect(a, b, f)) cost += 2_400;
      }
      for (const r of allBoxes) {
        const hug = parallelHugPenalty(a, b, r, 26);
        if (hug > 0) cost += hug * 0.08;
      }
      for (const bd of borders) {
        if (segmentHugsRectBorderCollinearly(a, b, bd, 3)) {
          cost += 4_500;
        } else if (segmentCrossesRectBorder(a, b, bd)) {
          cost += 120;
        }
        const borderHug = parallelHugPenalty(a, b, bd, 20);
        if (borderHug > 0) cost += borderHug * 0.22;
      }
      for (const ex of existingSegments) {
        const ov = collinearOverlapLen(a, b, ex.a, ex.b, 8);
        if (ov > 2) cost += 950 + ov * 5;
        else if (segmentsCross(a, b, ex.a, ex.b)) cost += 300;
      }
      return cost;
    };

    const dirs: [number, number, number][] = [
      [1, 0, 0],  // +x
      [-1, 0, 1], // -x
      [0, 1, 2],  // +y
      [0, -1, 3], // -y
    ];

    let bestGoalSt = -1;
    let bestGoalCost = Infinity;
    let expansions = 0;

    while (heapState.length > 0 && expansions < MAX_ASTAR_EXPANSIONS) {
      const cur = pop();
      if (closed[cur]) continue;
      closed[cur] = 1;
      expansions++;
      const curG = gScore[cur]!;
      if (curG >= bestGoalCost) break;

      const dir = cur & 3;
      const cell = cur >> 2;
      const iy = Math.floor(cell / nx);
      const ix = cell - iy * nx;

      if (ix === gx && iy === gy) {
        // Reaching s2 must not require an immediate 180° reversal into p2
        if (dir === (goalDir ^ 1)) continue;
        const finalTurn = dir !== goalDir ? 48 : 0;
        if (curG + finalTurn < bestGoalCost) {
          bestGoalCost = curG + finalTurn;
          bestGoalSt = cur;
        }
        continue;
      }

      const a = { x: xs[ix]!, y: ys[iy]! };
      for (const [dx, dy, nextDir] of dirs) {
        // Forbid immediate 180° hairpin reversal
        if (nextDir === (dir ^ 1)) continue;
        const nix = ix + dx;
        const niy = iy + dy;
        if (nix < 0 || nix >= nx || niy < 0 || niy >= ny) continue;
        const nst = stateId(nix, niy, nextDir);
        if (closed[nst]) continue;
        const b = { x: xs[nix]!, y: ys[niy]! };
        const sc = segCost(a, b);
        if (!Number.isFinite(sc)) continue;
        const turnPenalty = nextDir !== dir ? 54 : 0;
        const ng = curG + sc + turnPenalty;
        if (ng < gScore[nst]!) {
          gScore[nst] = ng;
          parent[nst] = cur;
          push(nst, ng + hCost(nix, niy));
        }
      }
    }

    if (bestGoalSt === -1) return null;

    const rev: Point[] = [];
    for (let st = bestGoalSt; st !== -1; st = parent[st]!) {
      const cell = st >> 2;
      const iy = Math.floor(cell / nx);
      const ix = cell - iy * nx;
      rev.push({ x: xs[ix]!, y: ys[iy]! });
    }
    rev.reverse();
    const pts = simplifyPolyline([p1, ...rev, p2]);
    return { pts, clean: st1.clear && st2.clear && rejectHeaders };
  };

  // Tier 1: Strict clearance (hard-rejects nodes, callouts, headers, focus rings)
  const strict = runPass(10, 6, true, true);
  if (strict) return strict;

  // Tier 2: Tighter clearance (4px) while still hard-rejecting nodes, callouts, headers
  const tight = runPass(4, 3, true, false);
  if (tight) return tight;

  // Tier 3: Ultra-tight clearance (0.4px) still hard-rejecting nodes, callouts, headers (handles 3px corridors!)
  const ultraTight = runPass(0.4, 0.4, true, false);
  if (ultraTight) return ultraTight;

  // Tier 4: Minimal clearance (0.2px) hard-rejecting nodes & callouts, allowing header crossing only if no corridor exists
  const minimal = runPass(0.2, 0.2, false, false);
  if (minimal) return { pts: minimal.pts, clean: false };

  // Physically boxed-in fallback (marked clean=false so caller emits diagnostic)
  const s1 = stepOut(p1, fromSide, 12);
  const s2 = stepOut(p2, toSide, 12);
  const isHorizStart = fromSide === 'left' || fromSide === 'right';
  const mid1: Point = isHorizStart ? { x: (s1.x + s2.x) / 2, y: s1.y } : { x: s1.x, y: (s1.y + s2.y) / 2 };
  const mid2: Point = isHorizStart ? { x: mid1.x, y: s2.y } : { x: s2.x, y: mid1.y };
  return { pts: simplifyPolyline([p1, s1, mid1, mid2, s2, p2]), clean: false };
}

/**
 * Safely separate overlapping collinear internal orthogonal segments into parallel bus lanes.
 * Validates ALL THREE modified segments (prev, shifted, next) against all nodes, headers,
 * callouts, borders, and manual edges before committing any lane move.
 */
function nudgeParallelLanes(
  polylines: Map<string, Point[]>,
  manualIds: Set<string>,
  allNodeRects: Rect[],
  softObstacles: SoftObstacle[],
  spacing = 22,
): void {
  const avoidRects = [
    ...allNodeRects.map((r) => inflate(r, 4)),
    ...softObstacles.filter((o) => o.kind === 'header' || o.kind === 'callout').map((o) => inflate(o.rect, 3)),
  ];
  const borders = softObstacles.filter((o) => o.kind === 'border').map((o) => o.rect);

  type SegRef = { edgeId: string; idx: number; orient: 'H' | 'V'; coord: number; lo: number; hi: number };
  const segs: SegRef[] = [];
  for (const [edgeId, pts] of polylines) {
    if (manualIds.has(edgeId)) continue;
    for (let i = 1; i < pts.length - 2; i++) {
      const a = pts[i]!;
      const b = pts[i + 1]!;
      if (Math.abs(a.y - b.y) < 0.6 && Math.abs(b.x - a.x) > 16) {
        segs.push({ edgeId, idx: i, orient: 'H', coord: a.y, lo: Math.min(a.x, b.x), hi: Math.max(a.x, b.x) });
      } else if (Math.abs(a.x - b.x) < 0.6 && Math.abs(b.y - a.y) > 16) {
        segs.push({ edgeId, idx: i, orient: 'V', coord: a.x, lo: Math.min(a.y, b.y), hi: Math.max(a.y, b.y) });
      }
    }
  }

  const visited = new Set<number>();
  for (let i = 0; i < segs.length; i++) {
    if (visited.has(i)) continue;
    const base = segs[i]!;
    const group: SegRef[] = [base];
    visited.add(i);
    for (let j = i + 1; j < segs.length; j++) {
      if (visited.has(j)) continue;
      const other = segs[j]!;
      if (other.orient !== base.orient || other.edgeId === base.edgeId) continue;
      if (Math.abs(other.coord - base.coord) <= 10 && Math.min(other.hi, base.hi) - Math.max(other.lo, base.lo) > 8) {
        group.push(other);
        visited.add(j);
      }
    }
    if (group.length < 2) continue;
    group.sort((a, b) => a.lo - b.lo || a.edgeId.localeCompare(b.edgeId));
    const mid = (group.length - 1) / 2;

    for (let k = 0; k < group.length; k++) {
      const s = group[k]!;
      const pts = polylines.get(s.edgeId)!;
      if (s.idx < 1 || s.idx + 1 >= pts.length - 1) continue;
      const baseDelta = (k - mid) * spacing;
      if (Math.abs(baseDelta) < 0.5) continue;

      for (const delta of [baseDelta, baseDelta * 0.5]) {
        const pPrev = pts[s.idx - 1]!;
        const pA = pts[s.idx]!;
        const pB = pts[s.idx + 1]!;
        const pNext = pts[s.idx + 2]!;
        const candA = s.orient === 'H' ? { x: pA.x, y: pA.y + delta } : { x: pA.x + delta, y: pA.y };
        const candB = s.orient === 'H' ? { x: pB.x, y: pB.y + delta } : { x: pB.x + delta, y: pB.y };

        // Preserve direction of adjacent segments (never invert port stubs!)
        const prevDot = (pA.x - pPrev.x) * (candA.x - pPrev.x) + (pA.y - pPrev.y) * (candA.y - pPrev.y);
        const nextDot = (pNext.x - pB.x) * (pNext.x - candB.x) + (pNext.y - pB.y) * (pNext.y - candB.y);
        if (prevDot <= 0 || nextDot <= 0) continue;

        const tri: [Point, Point][] = [
          [pPrev, candA],
          [candA, candB],
          [candB, pNext],
        ];
        let unsafe = false;
        for (const [u, v] of tri) {
          if (avoidRects.some((r) => segmentIntersectsRect(u, v, r))) { unsafe = true; break; }
          if (borders.some((b) => segmentHugsRectBorderCollinearly(u, v, b, 2.5))) { unsafe = true; break; }
        }
        if (!unsafe) {
          pts[s.idx] = candA;
          pts[s.idx + 1] = candB;
          break;
        }
      }
    }
  }
}

/* =====================================================================
 * Label Placement & Verification
 * ===================================================================== */

type LabelEval = {
  pos: Point;
  score: number;
  clean: boolean;
  tick?: { x1: number; y1: number; x2: number; y2: number };
};

function scorePillRect(
  pillRect: Rect,
  edgeId: string,
  carrierSegIdx: number,
  ownPts: readonly Point[],
  nodeRects: Rect[],
  headerRects: Rect[],
  calloutRects: Rect[],
  focusRects: Rect[],
  otherEdgePolylines: Map<string, Point[]>,
  placedPills: Rect[],
): { penalty: number; hardHit: boolean } {
  let penalty = 0;
  let hardHit = false;
  for (const nr of nodeRects) {
    if (rectsOverlap(pillRect, inflate(nr, 3))) { penalty += 50_000; hardHit = true; }
  }
  for (const cr of calloutRects) {
    if (rectsOverlap(pillRect, inflate(cr, 3))) { penalty += 40_000; hardHit = true; }
  }
  for (const hr of headerRects) {
    if (rectsOverlap(pillRect, inflate(hr, 3))) { penalty += 18_000; hardHit = true; }
  }
  for (const fr of focusRects) {
    if (rectsOverlap(pillRect, inflate(fr, 3))) { penalty += 14_000; hardHit = true; }
  }
  for (const pp of placedPills) {
    if (rectsOverlap(pillRect, inflate(pp, 4))) { penalty += 24_000; hardHit = true; }
  }
  // Check non-carrier segments of our OWN edge (prevents U-turn / hairpin self-overlap)
  if (carrierSegIdx >= 0) {
    for (let i = 1; i < ownPts.length; i++) {
      const segIdx = i - 1;
      if (Math.abs(segIdx - carrierSegIdx) <= 1) continue;
      if (segmentIntersectsRect(ownPts[i - 1]!, ownPts[i]!, pillRect)) {
        penalty += 6_000;
        hardHit = true;
      }
    }
  }
  for (const [otherId, opts] of otherEdgePolylines) {
    if (otherId === edgeId) continue;
    for (let i = 1; i < opts.length; i++) {
      if (segmentIntersectsRect(opts[i - 1]!, opts[i]!, pillRect)) {
        penalty += 5_000;
      }
    }
  }
  return { penalty, hardHit };
}

function evaluateLabelOnPath(
  edgeId: string,
  layout: LabelLayout,
  rawPts: Point[],
  finalPts: Point[],
  arcTable: ArcSample[],
  totalLength: number,
  isPolyline: boolean,
  nodeRects: Rect[],
  headerRects: Rect[],
  calloutRects: Rect[],
  focusRects: Rect[],
  otherEdgePolylines: Map<string, Point[]>,
  placedPills: Rect[],
): LabelEval {
  type Cand = { pos: Point; distFromMid: number; vertical: boolean; hasTailRoom: boolean; segIdx: number };
  const cands: Cand[] = [];
  const pStart = finalPts[0] ?? { x: 0, y: 0 };
  const pEnd = finalPts[finalPts.length - 1] ?? pStart;

  if (isPolyline && rawPts.length >= 2) {
    let total = 0;
    const segLens: number[] = [];
    for (let i = 1; i < rawPts.length; i++) {
      const l = Math.hypot(rawPts[i]!.x - rawPts[i - 1]!.x, rawPts[i]!.y - rawPts[i - 1]!.y);
      segLens.push(l);
      total += l;
    }
    let acc = 0;
    for (let i = 0; i < segLens.length; i++) {
      const a = rawPts[i]!;
      const b = rawPts[i + 1]!;
      const l = segLens[i]!;
      const vertical = Math.abs(a.x - b.x) < Math.abs(a.y - b.y);
      const isHoriz = Math.abs(a.y - b.y) < 1;
      const isVert = Math.abs(a.x - b.x) < 1;
      const minX = Math.min(a.x, b.x);
      const maxX = Math.max(a.x, b.x);
      const minY = Math.min(a.y, b.y);
      const maxY = Math.max(a.y, b.y);
      if (l >= 22) {
        for (const f of [0.5, 0.36, 0.64, 0.25, 0.75]) {
          const fromStart = acc + l * f;
          const fromEnd = total - fromStart;
          const pos = { x: a.x + (b.x - a.x) * f, y: a.y + (b.y - a.y) * f };
          const tailOk = isHoriz
            ? pos.x - layout.w / 2 >= minX + MIN_TAIL && pos.x + layout.w / 2 <= maxX - MIN_TAIL
            : isVert
              ? pos.y - layout.h / 2 >= minY + MIN_TAIL && pos.y + layout.h / 2 <= maxY - (MIN_TAIL + 2)
              : fromStart >= layout.w / 2 + MIN_TAIL && fromEnd >= layout.w / 2 + MIN_TAIL + 2;
          const globalT = total > 1 ? fromStart / total : 0.5;
          cands.push({ pos, distFromMid: Math.abs(globalT - 0.5), vertical, hasTailRoom: tailOk, segIdx: i });
        }

        if (isVert) {
          for (const hr of headerRects) {
            const hitsHoriz = a.x + layout.w / 2 + 3 > hr.x && a.x - layout.w / 2 - 3 < hr.x + hr.w;
            const hitsVert = hr.y + hr.h > minY && hr.y < maxY;
            if (!hitsHoriz || !hitsVert) continue;
            const aboveHi = Math.min(maxY, hr.y);
            if (aboveHi - minY >= layout.h + 12) {
              const py = (minY + aboveHi) / 2;
              const fromStart = acc + Math.abs(py - a.y);
              const globalT = total > 1 ? fromStart / total : 0.5;
              const tailOk = py - layout.h / 2 >= minY + 6 && py + layout.h / 2 <= aboveHi - 4;
              cands.push({ pos: { x: a.x, y: py }, distFromMid: Math.abs(globalT - 0.5), vertical, hasTailRoom: tailOk, segIdx: i });
            }
            const belowLo = Math.max(minY, hr.y + hr.h);
            if (maxY - belowLo >= layout.h + 12) {
              const py = (belowLo + maxY) / 2;
              const fromStart = acc + Math.abs(py - a.y);
              const globalT = total > 1 ? fromStart / total : 0.5;
              const tailOk = py - layout.h / 2 >= belowLo + 4 && py + layout.h / 2 <= maxY - 8;
              cands.push({ pos: { x: a.x, y: py }, distFromMid: Math.abs(globalT - 0.5), vertical, hasTailRoom: tailOk, segIdx: i });
            }
          }
        }
      }
      acc += l;
    }
    if (cands.length === 0) {
      cands.push({ pos: sampleArcTable(arcTable, 0.5), distFromMid: 0, vertical: false, hasTailRoom: false, segIdx: 0 });
    }
  } else {
    for (const t of [0.5, 0.42, 0.58, 0.34, 0.66, 0.26, 0.74]) {
      const pos = sampleArcTable(arcTable, t);
      const pillBox = {
        x: pos.x - layout.w / 2 - MIN_TAIL,
        y: pos.y - layout.h / 2 - MIN_TAIL,
        w: layout.w + 2 * MIN_TAIL,
        h: layout.h + 2 * MIN_TAIL,
      };
      const tailOk = totalLength >= layout.w + 2 * MIN_TAIL && !pointInRect(pStart, pillBox) && !pointInRect(pEnd, inflate(pillBox, 4));
      cands.push({ pos, distFromMid: Math.abs(t - 0.5), vertical: false, hasTailRoom: tailOk, segIdx: -1 });
    }
  }

  let best: LabelEval = { pos: cands[0]!.pos, score: Infinity, clean: false };
  for (const c of cands) {
    const pillRect: Rect = { x: c.pos.x - layout.w / 2 - 3, y: c.pos.y - layout.h / 2 - 3, w: layout.w + 6, h: layout.h + 6 };
    const { penalty, hardHit } = scorePillRect(
      pillRect, edgeId, c.segIdx, rawPts, nodeRects, headerRects, calloutRects, focusRects, otherEdgePolylines, placedPills,
    );
    const tailPenalty = c.hasTailRoom ? 0 : 12_000;
    const score = penalty + tailPenalty + c.distFromMid * 110 + (c.vertical ? 95 : 0);
    const clean = !hardHit && c.hasTailRoom && penalty < 4_000;
    if (score < best.score) best = { pos: c.pos, score, clean };
  }
  return best;
}

/** Place a pill neatly beside a cramped edge, sampling anchors strictly ON the final rendered path and validating ALL ticks. */
function trySideOffsetLabel(
  edgeId: string,
  layouts: LabelLayout[],
  arcTable: ArcSample[],
  totalLength: number,
  nodeRects: Rect[],
  headerRects: Rect[],
  calloutRects: Rect[],
  focusRects: Rect[],
  otherEdgePolylines: Map<string, Point[]>,
  placedPills: Rect[],
): { evalRes: LabelEval; layout: LabelLayout } | null {
  if (arcTable.length < 2) return null;
  const gap = 12;

  const anchors: Array<{ pt: Point; tangent: Point; distFromMid: number }> = [];
  const sampleTs = [0.5, 0.32, 0.68, 0.2, 0.8, 0.12, 0.88];
  const epsT = totalLength > 4 ? Math.min(0.03, 2 / totalLength) : 0.02;
  for (const t of sampleTs) {
    const pt = sampleArcTable(arcTable, t);
    const pBefore = sampleArcTable(arcTable, Math.max(0, t - epsT));
    const pAfter = sampleArcTable(arcTable, Math.min(1, t + epsT));
    const tx = pAfter.x - pBefore.x;
    const ty = pAfter.y - pBefore.y;
    const len = Math.hypot(tx, ty) || 1;
    anchors.push({ pt, tangent: { x: tx / len, y: ty / len }, distFromMid: Math.abs(t - 0.5) });
  }

  let best: { evalRes: LabelEval; layout: LabelLayout } | null = null;
  for (let li = 0; li < layouts.length; li++) {
    const layout = layouts[li]!;
    for (const { pt: mid, tangent, distFromMid } of anchors) {
      const isVertical = Math.abs(tangent.y) >= Math.abs(tangent.x);
      const candidates: Array<{ pos: Point; tick: { x1: number; y1: number; x2: number; y2: number }; sideBias: number }> = [];
      if (isVertical) {
        candidates.push(
          { pos: { x: mid.x + gap + layout.w / 2, y: mid.y }, tick: { x1: mid.x, y1: mid.y, x2: mid.x + gap, y2: mid.y }, sideBias: 0 },
          { pos: { x: mid.x - gap - layout.w / 2, y: mid.y }, tick: { x1: mid.x, y1: mid.y, x2: mid.x - gap, y2: mid.y }, sideBias: 20 },
        );
      } else {
        candidates.push(
          { pos: { x: mid.x, y: mid.y - gap - layout.h / 2 }, tick: { x1: mid.x, y1: mid.y, x2: mid.x, y2: mid.y - gap }, sideBias: 0 },
          { pos: { x: mid.x, y: mid.y + gap + layout.h / 2 }, tick: { x1: mid.x, y1: mid.y, x2: mid.x, y2: mid.y + gap }, sideBias: 20 },
        );
      }

      for (const o of candidates) {
        const pillRect: Rect = { x: o.pos.x - layout.w / 2 - 3, y: o.pos.y - layout.h / 2 - 3, w: layout.w + 6, h: layout.h + 6 };
        const { penalty, hardHit } = scorePillRect(
          pillRect, edgeId, -1, [], nodeRects, headerRects, calloutRects, focusRects, otherEdgePolylines, placedPills,
        );
        if (hardHit || penalty >= 4_000) continue;

        // Validate EVERY tick segment (short or long) against ALL nodes, headers, callouts, focus rings, and placed pills!
        const tA = { x: o.tick.x1, y: o.tick.y1 };
        const tB = { x: o.tick.x2, y: o.tick.y2 };
        const tickHitsObstacle =
          nodeRects.some((r) => segmentIntersectsRect(tA, tB, inflate(r, 1))) ||
          headerRects.some((r) => segmentIntersectsRect(tA, tB, inflate(r, 1))) ||
          calloutRects.some((r) => segmentIntersectsRect(tA, tB, inflate(r, 1))) ||
          focusRects.some((r) => segmentIntersectsRect(tA, tB, inflate(r, 1))) ||
          placedPills.some((r) => segmentIntersectsRect(tA, tB, inflate(r, 1)));
        if (tickHitsObstacle) continue;

        const tickLen = Math.hypot(tB.x - tA.x, tB.y - tA.y);
        const score = penalty + o.sideBias + li * 65 + distFromMid * 120 + tickLen * 1.4;
        if (!best || score < best.evalRes.score) {
          best = { evalRes: { pos: o.pos, score, clean: true, tick: o.tick }, layout };
        }
      }
    }
  }
  return best;
}

/**
 * Automatically lengthen a cramped horizontal/cross-column wire into open corridor whitespace
 * WITHOUT EVER mutating explicit author `fromSide`/`toSide` ports and WITHOUT piercing any
 * already-placed label pills or obstacles.
 */
function tryLengthenBridgeForLabel(params: {
  edgeId: string;
  spec: EdgeSpec;
  fromNode: BoardNode;
  toNode: BoardNode;
  fromSide: ResolvedSide;
  toSide: ResolvedSide;
  fromSideExplicit: boolean;
  toSideExplicit: boolean;
  p1: Point;
  p2: Point;
  layouts: LabelLayout[];
  allNodes: BoardNode[];
  softObstacles: SoftObstacle[];
  otherEdgePolylines: Map<string, Point[]>;
  placedPills: Rect[];
}): { pts: Point[]; layout: LabelLayout; labelPos: Point; fromSide: ResolvedSide; toSide: ResolvedSide } | null {
  const {
    edgeId, spec, fromNode, toNode, fromSide, toSide,
    fromSideExplicit, toSideExplicit, p1, p2, layouts,
    allNodes, softObstacles, otherEdgePolylines, placedPills,
  } = params;
  const nodeRects = allNodes.map((n) => n.rect);
  const hardOthers = allNodes.filter((n) => n.id !== spec.from && n.id !== spec.to).map((n) => n.rect);
  const headerRects = softObstacles.filter((o) => o.kind === 'header').map((o) => o.rect);
  const calloutRects = softObstacles.filter((o) => o.kind === 'callout').map((o) => o.rect);
  const focusRects = softObstacles.filter((o) => o.kind === 'focus').map((o) => o.rect);
  const borders = softObstacles.filter((o) => o.kind === 'border').map((o) => o.rect);

  let topEnv = Math.min(fromNode.rect.y, toNode.rect.y);
  let botEnv = Math.max(fromNode.rect.y + fromNode.rect.h, toNode.rect.y + toNode.rect.h);
  for (const bd of borders) {
    if (rectsOverlap(fromNode.rect, bd) || rectsOverlap(toNode.rect, bd)) {
      topEnv = Math.min(topEnv, bd.y);
      botEnv = Math.max(botEnv, bd.y + bd.h);
    }
  }

  const preferAbove = spec.bend !== undefined ? spec.bend <= 0 : fromNode.rect.y <= toNode.rect.y;
  const aboveYs = [topEnv - 24, topEnv - 48, topEnv - 74];
  const belowYs = [botEnv + 24, botEnv + 48, botEnv + 74];
  const localTop = Math.min(fromNode.rect.y, toNode.rect.y) - 28;
  const localBot = Math.max(fromNode.rect.y + fromNode.rect.h, toNode.rect.y + toNode.rect.h) + 28;
  const candYs = preferAbove ? [localTop, ...aboveYs, localBot, ...belowYs] : [localBot, ...belowYs, localTop, ...aboveYs];

  const goingRight = toNode.rect.x + toNode.rect.w / 2 >= fromNode.rect.x + fromNode.rect.w / 2;
  const stackedVertically =
    Math.abs(centerOf(fromNode.rect).x - centerOf(toNode.rect).x) < Math.min(fromNode.rect.w, toNode.rect.w) * 0.6;

  type BridgeCand = {
    pts: Point[];
    layout: LabelLayout;
    labelPos: Point;
    fromSide: ResolvedSide;
    toSide: ResolvedSide;
    score: number;
  };
  let best: BridgeCand | null = null;

  for (let li = 0; li < layouts.length; li++) {
    const layout = layouts[li]!;
    const needSpan = layout.w + 2 * MIN_TAIL + 12;

    for (const cy of candYs) {
      const isAbove = cy < Math.min(fromNode.rect.y, toNode.rect.y);
      const isBelow = cy > Math.max(fromNode.rect.y + fromNode.rect.h, toNode.rect.y + toNode.rect.h);
      if (!isAbove && !isBelow) continue;

      const exitSide: ResolvedSide = isAbove ? 'top' : 'bottom';
      const enterSide: ResolvedSide = isAbove ? 'top' : 'bottom';
      const canUseFromExit = !fromSideExplicit || fromSide === exitSide;
      const canUseToEnter = !toSideExplicit || toSide === enterSide;

      const bridgeVariants: Array<{ pts: Point[]; fSide: ResolvedSide; tSide: ResolvedSide; extraCost: number }> = [];

      // Variant 1A: top->top / bottom->bottom shoulder bridge ONLY if it respects explicit author sides
      if (canUseFromExit && canUseToEnter && !stackedVertically && fromNode.shape !== 'decision' && toNode.shape !== 'decision') {
        const fAnchorX = goingRight
          ? Math.max(fromNode.rect.x + 28, Math.min(fromNode.rect.x + fromNode.rect.w - 28, fromNode.rect.x + fromNode.rect.w * 0.65))
          : Math.max(fromNode.rect.x + 28, Math.min(fromNode.rect.x + fromNode.rect.w - 28, fromNode.rect.x + fromNode.rect.w * 0.35));
        const tAnchorX = goingRight
          ? Math.max(toNode.rect.x + 28, Math.min(toNode.rect.x + toNode.rect.w - 28, toNode.rect.x + toNode.rect.w * 0.35))
          : Math.max(toNode.rect.x + 28, Math.min(toNode.rect.x + toNode.rect.w - 28, toNode.rect.x + toNode.rect.w * 0.65));

        let ax = fAnchorX;
        let bx = tAnchorX;
        if (Math.abs(bx - ax) < needSpan) {
          const midX = (ax + bx) / 2;
          if (goingRight) {
            ax = Math.max(fromNode.rect.x + 18, midX - needSpan / 2);
            bx = Math.min(toNode.rect.x + toNode.rect.w - 18, ax + needSpan);
            if (bx - ax < needSpan) ax = Math.max(fromNode.rect.x + 18, bx - needSpan);
          } else {
            ax = Math.min(fromNode.rect.x + fromNode.rect.w - 18, midX + needSpan / 2);
            bx = Math.max(toNode.rect.x + 18, ax - needSpan);
            if (ax - bx < needSpan) ax = Math.min(fromNode.rect.x + fromNode.rect.w - 18, bx + needSpan);
          }
        }
        if (Math.abs(bx - ax) >= needSpan - 2) {
          const fy = isAbove ? fromNode.rect.y : fromNode.rect.y + fromNode.rect.h;
          const ty = isAbove ? toNode.rect.y : toNode.rect.y + toNode.rect.h;
          bridgeVariants.push({
            pts: simplifyPolyline([{ x: ax, y: fy }, { x: ax, y: cy }, { x: bx, y: cy }, { x: bx, y: ty }]),
            fSide: exitSide,
            tSide: enterSide,
            extraCost: 0,
          });
        }
      }

      // Variant 1C: ALWAYS preserves exact author `fromSide`, `toSide`, `p1`, and `p2`!
      // Steps out along fromSide, routes across open corridor at y=cy (extending outward if needed to span >= needSpan), enters along toSide.
      const s1 = stepOut(p1, fromSide, 16);
      const s2 = stepOut(p2, toSide, 16);
      let spanX1 = s1.x;
      let spanX2 = s2.x;
      if (Math.abs(spanX2 - spanX1) < needSpan) {
        // Extend carrier symmetrically across the outer envelope of both nodes
        const minOuter = Math.min(fromNode.rect.x + 20, toNode.rect.x + 20);
        const maxOuter = Math.max(fromNode.rect.x + fromNode.rect.w - 20, toNode.rect.x + toNode.rect.w - 20);
        const midX = (s1.x + s2.x) / 2;
        if (goingRight) {
          spanX1 = Math.max(minOuter, midX - needSpan / 2);
          spanX2 = Math.min(maxOuter, spanX1 + needSpan);
          if (spanX2 - spanX1 < needSpan) spanX1 = Math.max(minOuter, spanX2 - needSpan);
        } else {
          spanX1 = Math.min(maxOuter, midX + needSpan / 2);
          spanX2 = Math.max(minOuter, spanX1 - needSpan);
          if (spanX1 - spanX2 < needSpan) spanX1 = Math.min(maxOuter, spanX2 + needSpan);
        }
      }
      if (Math.abs(spanX2 - spanX1) >= needSpan - 2) {
        const rawBridge =
          Math.abs(spanX1 - s1.x) < 1 && Math.abs(spanX2 - s2.x) < 1
            ? [p1, s1, { x: s1.x, y: cy }, { x: s2.x, y: cy }, s2, p2]
            : [p1, s1, { x: s1.x, y: cy }, { x: spanX1, y: cy }, { x: spanX2, y: cy }, { x: s2.x, y: cy }, s2, p2];
        // Clean straight carrier if s1/s2 lie inside [spanX1, spanX2]
        const carrierPts =
          Math.abs(s2.x - s1.x) >= needSpan - 2
            ? [p1, s1, { x: s1.x, y: cy }, { x: s2.x, y: cy }, s2, p2]
            : rawBridge;
        if (Math.abs(s2.x - s1.x) >= needSpan - 2) {
          bridgeVariants.push({
            pts: simplifyPolyline(carrierPts),
            fSide: fromSide,
            tSide: toSide,
            extraCost: 16,
          });
        } else if (fromSide === 'right' && toSide === 'left' && goingRight && !stackedVertically) {
          // Wide-shoulder U-detour while preserving exact right->left ports
          const midY1 = isAbove ? fromNode.rect.y - 16 : fromNode.rect.y + fromNode.rect.h + 16;
          const midY2 = isAbove ? toNode.rect.y - 16 : toNode.rect.y + toNode.rect.h + 16;
          const leftCorner = Math.min(fromNode.rect.x - 22, midXOf(fromNode.rect, toNode.rect) - needSpan / 2);
          const rightCorner = Math.max(toNode.rect.x + toNode.rect.w + 22, leftCorner + needSpan);
          // Only keep compact outer detour if it stays reasonable
          if (rightCorner - leftCorner <= fromNode.rect.w + toNode.rect.w + 220) {
            bridgeVariants.push({
              pts: simplifyPolyline([
                p1, s1, { x: s1.x, y: midY1 }, { x: spanX1, y: midY1 },
                { x: spanX1, y: cy }, { x: spanX2, y: cy },
                { x: spanX2, y: midY2 }, { x: s2.x, y: midY2 }, s2, p2,
              ]),
              fSide: fromSide,
              tSide: toSide,
              extraCost: 34,
            });
          }
        }
      }

      for (const v of bridgeVariants) {
        const avoidForFillet = [...hardOthers, ...calloutRects, ...headerRects, ...placedPills].map((r) => inflate(r, 3));
        const segs = buildPathSegmentsFromPolyline(v.pts, 12, avoidForFillet);
        const { points: densePts, arcTable, totalLength } = buildArcLengthTable(segs);

        let pathPenalty = v.extraCost + li * 85;
        let blocked = false;
        for (let i = 1; i < densePts.length; i++) {
          const a = densePts[i - 1]!;
          const b = densePts[i]!;
          for (const obs of hardOthers) if (segmentIntersectsRect(a, b, inflate(obs, 5))) blocked = true;
          for (const cr of calloutRects) if (segmentIntersectsRect(a, b, inflate(cr, 5))) blocked = true;
          for (const hr of headerRects) if (segmentIntersectsRect(a, b, inflate(hr, 3))) blocked = true;
          // CRITICAL: Never allow a later bridge to slice through an earlier edge's already-placed pill!
          for (const pp of placedPills) if (segmentIntersectsRect(a, b, inflate(pp, 4))) blocked = true;
          if (blocked) break;

          // Never re-enter endpoint interiors
          const segStartDist = Math.hypot(a.x - p1.x, a.y - p1.y);
          const segEndDist = Math.hypot(b.x - p2.x, b.y - p2.y);
          if (segStartDist > 4 && segmentIntersectsRect(a, b, inflate(fromNode.rect, 2))) blocked = true;
          if (segEndDist > 4 && segmentIntersectsRect(a, b, inflate(toNode.rect, 2))) blocked = true;
          if (blocked) break;

          for (const [, opts] of otherEdgePolylines) {
            for (let j = 1; j < opts.length; j++) {
              if (segmentsCross(a, b, opts[j - 1]!, opts[j]!)) pathPenalty += 260;
            }
          }
        }
        if (blocked) continue;

        const evalRes = evaluateLabelOnPath(
          edgeId, layout, v.pts, densePts, arcTable, totalLength, true,
          nodeRects, headerRects, calloutRects, focusRects, otherEdgePolylines, placedPills,
        );
        if (!evalRes.clean) continue;

        const dirBonus = (preferAbove && isAbove) || (!preferAbove && isBelow) ? 0 : 75;
        const score = totalLength + pathPenalty + dirBonus + evalRes.score * 0.25;
        if (!best || score < best.score) {
          best = { pts: v.pts, layout, labelPos: evalRes.pos, fromSide: v.fSide, toSide: v.tSide, score };
        }
      }
    }
  }

  return best
    ? { pts: best.pts, layout: best.layout, labelPos: best.labelPos, fromSide: best.fromSide, toSide: best.toSide }
    : null;
}

function midXOf(a: Rect, b: Rect): number {
  return (a.x + a.w / 2 + b.x + b.w / 2) / 2;
}

/** Check if a sampled curve violates either endpoint's outward normal or cuts through an obstacle/endpoint interior. */
function scoreCurveGeometry(
  pts: Point[],
  fromSide: ResolvedSide,
  toSide: ResolvedSide,
  fromRect: Rect,
  toRect: Rect,
  hardObstacles: Rect[],
  callouts: Rect[],
  headers: Rect[],
  focuses: Rect[],
  existingSegs: ExistingSeg[],
): { hardHit: boolean; penalty: number } {
  if (pts.length < 2) return { hardHit: true, penalty: Infinity };
  const n1 = normalOf(fromSide);
  const n2 = normalOf(toSide);
  const startVec = { x: pts[1]!.x - pts[0]!.x, y: pts[1]!.y - pts[0]!.y };
  const endVec = { x: pts[pts.length - 1]!.x - pts[pts.length - 2]!.x, y: pts[pts.length - 1]!.y - pts[pts.length - 2]!.y };
  // Start tangent must leave outward (dot with n1 > 0); end tangent must enter inward (dot with n2 < 0)
  if (startVec.x * n1.x + startVec.y * n1.y <= 0.05) return { hardHit: true, penalty: Infinity };
  if (endVec.x * n2.x + endVec.y * n2.y >= -0.05) return { hardHit: true, penalty: Infinity };

  let hardHit = false;
  let penalty = 0;
  for (let i = 1; i < pts.length; i++) {
    const a = pts[i - 1]!;
    const b = pts[i]!;
    for (const obs of hardObstacles) if (segmentIntersectsRect(a, b, inflate(obs, 5))) { hardHit = true; penalty += 30_000; }
    for (const cr of callouts) if (segmentIntersectsRect(a, b, inflate(cr, 4))) { hardHit = true; penalty += 25_000; }
    for (const h of headers) if (segmentIntersectsRect(a, b, inflate(h, 3))) { hardHit = true; penalty += 8_000; }
    for (const f of focuses) if (segmentIntersectsRect(a, b, inflate(f, 3))) { penalty += 2_000; }
    // Interior segments must NEVER pass through fromRect or toRect!
    if (i > 1 && segmentIntersectsRect(a, b, inflate(fromRect, 1))) { hardHit = true; penalty += 30_000; }
    if (i < pts.length - 1 && segmentIntersectsRect(a, b, inflate(toRect, 1))) { hardHit = true; penalty += 30_000; }
    for (const ex of existingSegs) if (segmentsCross(a, b, ex.a, ex.b)) penalty += 300;
  }
  return { hardHit, penalty };
}

/**
 * Route all edges inside a board container together:
 * 1. Validate & lock manual offsets and manual waypoints first.
 * 2. Spread remaining shared ports along rectangular sides without moving locked ports.
 * 3. Solve automatic edges with hard-obstacle A* / normal-verified curves, respecting manual lanes.
 * 4. Safely separate parallel corridors without introducing collisions.
 * 5. Place labels (manual `labelOffset` locked verbatim; auto labels avoid nodes/headers/focus/other pills
 *    and never mutate explicit ports or pierce earlier pills).
 * 6. Build single-source-of-truth final PathSegments + arc-length tables + recompute all crossings.
 */
export function routeBoardEdges(input: {
  nodes: BoardNode[];
  edges: EdgeSpec[];
  softObstacles?: SoftObstacle[];
  boardSize?: { w: number; h: number };
}): Map<string, RoutedEdge> {
  const nodeMap = new Map<string, BoardNode>(input.nodes.map((n) => [n.id, n]));
  const softObstacles = input.softObstacles ?? [];
  const validEdges = input.edges.filter((e) => nodeMap.has(e.from) && nodeMap.has(e.to));

  // Derive board size fallback from node extents when caller omits explicit boardSize
  let boardW = input.boardSize?.w ?? 0;
  let boardH = input.boardSize?.h ?? 0;
  if (boardW <= 0 || boardH <= 0) {
    for (const n of input.nodes) {
      boardW = Math.max(boardW, n.rect.x + n.rect.w);
      boardH = Math.max(boardH, n.rect.y + n.rect.h);
    }
  }
  const boardSize = { w: boardW, h: boardH };

  // 1. Resolve sides & validate manual props for every edge
  const diagMap = new Map<string, RouteDiagnostic[]>();
  const resolved = validEdges.map((e) => {
    const diags = validateManualEdgeProps(e.id, e);
    diagMap.set(e.id, diags);
    const a = nodeMap.get(e.from)!;
    const b = nodeMap.get(e.to)!;
    const fromSideExplicit = VALID_SIDES.has(e.fromSide as ResolvedSide);
    const toSideExplicit = VALID_SIDES.has(e.toSide as ResolvedSide);
    const fromSide = resolveSide(a.rect, e.fromSide, b.rect);
    const toSide = resolveSide(b.rect, e.toSide, a.rect);
    const fromOff = resolveOffsetPx(e.fromOffset, a, fromSide, e.id, 'fromOffset', diags);
    const toOff = resolveOffsetPx(e.toOffset, b, toSide, e.id, 'toOffset', diags);
    const isManual = Array.isArray(e.waypoints);
    return {
      spec: e,
      fromNode: a,
      toNode: b,
      fromSide,
      toSide,
      fromSideExplicit,
      toSideExplicit,
      fromLocked: fromOff.locked,
      toLocked: toOff.locked,
      fromOffsetPx: fromOff.px,
      toOffsetPx: toOff.px,
      isManual,
    };
  });

  // 2. Spread unlocked ports sharing the same (nodeId, side) while preserving author-locked offsets
  type PortRef = { edgeIdx: number; end: 'from' | 'to'; otherCenter: Point; locked: boolean; lockedPx: number; edgeId: string };
  const portGroups = new Map<string, { nodeId: string; side: ResolvedSide; refs: PortRef[] }>();
  const addPort = (nodeId: string, side: ResolvedSide, ref: PortRef) => {
    const key = `${JSON.stringify(nodeId)}:${side}`;
    let group = portGroups.get(key);
    if (!group) {
      group = { nodeId, side, refs: [] };
      portGroups.set(key, group);
    }
    group.refs.push(ref);
  };
  resolved.forEach((r, idx) => {
    addPort(r.spec.from, r.fromSide, {
      edgeIdx: idx, end: 'from', otherCenter: centerOf(r.toNode.rect),
      locked: r.fromLocked, lockedPx: r.fromOffsetPx, edgeId: r.spec.id,
    });
    addPort(r.spec.to, r.toSide, {
      edgeIdx: idx, end: 'to', otherCenter: centerOf(r.fromNode.rect),
      locked: r.toLocked, lockedPx: r.toOffsetPx, edgeId: r.spec.id,
    });
  });

  const fromOffsets = resolved.map((r) => r.fromOffsetPx);
  const toOffsets = resolved.map((r) => r.toOffsetPx);

  for (const { nodeId, side, refs } of portGroups.values()) {
    if (refs.length < 2) continue;
    const node = nodeMap.get(nodeId)!;
    if (node.shape === 'decision') continue;
    const unlocked = refs.filter((ref) => !ref.locked);
    if (unlocked.length === 0) continue;
    const lockedVals = refs.filter((ref) => ref.locked).map((ref) => ref.lockedPx);
    const horizontalSide = side === 'top' || side === 'bottom';
    unlocked.sort((a, b) =>
      (horizontalSide ? a.otherCenter.x - b.otherCenter.x : a.otherCenter.y - b.otherCenter.y) ||
      a.edgeId.localeCompare(b.edgeId),
    );
    const sideLen = horizontalSide ? node.rect.w : node.rect.h;
    const usableHalf = Math.max(0, sideLen / 2 - 10);
    const totalSlots = refs.length;
    const maxSpan = Math.min(usableHalf * 2, (totalSlots - 1) * 28);
    if (maxSpan <= 0.5) {
      for (const ref of unlocked) {
        diagMap.get(ref.edgeId)!.push({
          edgeId: ref.edgeId,
          code: 'port_capacity',
          message: `Node "${nodeId}" side "${side}" (${round1(sideLen)}px) is too narrow to separate ${totalSlots} ports.`,
        });
      }
      continue;
    }
    // Generate candidate evenly spaced slots and skip slots too close to locked ports
    const step = totalSlots > 1 ? maxSpan / (totalSlots - 1) : 0;
    const slots: number[] = [];
    for (let i = 0; i < totalSlots; i++) slots.push(-maxSpan / 2 + i * step);
    const freeSlots = slots.filter((s) => lockedVals.every((lv) => Math.abs(lv - s) >= 8));
    const assignFrom = freeSlots.length >= unlocked.length ? freeSlots : slots;
    unlocked.forEach((ref, i) => {
      const slotIdx = unlocked.length === 1
        ? Math.floor(assignFrom.length / 2)
        : Math.round((i * (assignFrom.length - 1)) / (unlocked.length - 1));
      const off = assignFrom[slotIdx] ?? 0;
      if (ref.end === 'from') fromOffsets[ref.edgeIdx] = off;
      else toOffsets[ref.edgeIdx] = off;
    });
  }

  // 3. Group parallel / opposing pairs sharing the same two endpoints
  const pairGroups = new Map<string, number[]>();
  resolved.forEach((r, idx) => {
    const pairKey = r.spec.from < r.spec.to
      ? `${JSON.stringify(r.spec.from)}|${JSON.stringify(r.spec.to)}`
      : `${JSON.stringify(r.spec.to)}|${JSON.stringify(r.spec.from)}`;
    const list = pairGroups.get(pairKey) ?? [];
    list.push(idx);
    pairGroups.set(pairKey, list);
  });

  // 4. Route order: manual edges FIRST (so they reserve lanes), then shortest automatic edges first (deterministic tie-break by id)
  const order = resolved
    .map((r, idx) => {
      const ca = centerOf(r.fromNode.rect);
      const cb = centerOf(r.toNode.rect);
      return { idx, isManual: r.isManual, dist: Math.hypot(cb.x - ca.x, cb.y - ca.y), id: r.spec.id };
    })
    .sort((a, b) => Number(b.isManual) - Number(a.isManual) || a.dist - b.dist || a.id.localeCompare(b.id))
    .map((x) => x.idx);

  const existingSegs: ExistingSeg[] = [];
  const orthoPolylines = new Map<string, Point[]>();
  const rawPolyMap = new Map<string, Point[]>();
  const sampledPolyMap = new Map<string, Point[]>();
  const quadMap = new Map<string, { x1: number; y1: number; cx: number; cy: number; x2: number; y2: number }>();
  const cubicMap = new Map<string, { x1: number; y1: number; c1x: number; c1y: number; c2x: number; c2y: number; x2: number; y2: number }>();
  const kindMap = new Map<string, 'polyline' | 'quad' | 'cubic'>();
  const manualIds = new Set<string>();
  const anchorMap = new Map<string, { p1: Point; p2: Point }>();

  const allNodeRects = input.nodes.map((n) => n.rect);
  const headerRects = softObstacles.filter((o) => o.kind === 'header').map((o) => o.rect);
  const calloutRects = softObstacles.filter((o) => o.kind === 'callout').map((o) => o.rect);
  const focusRects = softObstacles.filter((o) => o.kind === 'focus').map((o) => o.rect);

  for (const idx of order) {
    const r = resolved[idx]!;
    const { spec, fromNode, toNode, fromSide, toSide } = r;
    const diags = diagMap.get(spec.id)!;
    const p1 = anchorPoint(fromNode.rect, fromSide, fromOffsets[idx]!);
    const p2 = anchorPoint(toNode.rect, toSide, toOffsets[idx]!);
    anchorMap.set(spec.id, { p1, p2 });
    const dx = p2.x - p1.x;
    const dy = p2.y - p1.y;
    const dist = Math.hypot(dx, dy) || 1;

    const hardObstacles = input.nodes
      .filter((n) => n.id !== spec.from && n.id !== spec.to)
      .map((n) => n.rect);
    const relevantFocuses = focusRects.filter((f) => !rectsOverlap(f, fromNode.rect) && !rectsOverlap(f, toNode.rect));

    // Manual waypoints path: exact vertices preserved verbatim, never mutated by lane/bridge passes
    if (r.isManual && Array.isArray(spec.waypoints)) {
      manualIds.add(spec.id);
      const { pts } = resolveManualWaypoints(spec.waypoints, p1, p2, boardSize, spec.id, diags);
      kindMap.set(spec.id, 'polyline');
      rawPolyMap.set(spec.id, pts);
      sampledPolyMap.set(spec.id, pts);
      // Report collisions on manual path without replacing author's exact vertices
      for (let i = 1; i < pts.length; i++) {
        const a = pts[i - 1]!;
        const b = pts[i]!;
        existingSegs.push({ a, b, edgeId: spec.id });
        const hitNode = input.nodes.find((n) => n.id !== spec.from && n.id !== spec.to && segmentIntersectsRect(a, b, n.rect));
        if (hitNode) {
          diags.push({
            edgeId: spec.id,
            code: 'manual_collision',
            index: i - 1,
            obstacleId: hitNode.id,
            message: `Manual segment ${i - 1} intersects node "${hitNode.id}".`,
          });
        }
      }
      continue;
    }

    // Self-loop support
    if (spec.from === spec.to) {
      const pts = routeSelfLoop(p1, fromSide, p2, toSide, fromNode.rect);
      kindMap.set(spec.id, 'polyline');
      rawPolyMap.set(spec.id, pts);
      orthoPolylines.set(spec.id, pts);
      sampledPolyMap.set(spec.id, pts);
      for (let i = 1; i < pts.length; i++) existingSegs.push({ a: pts[i - 1]!, b: pts[i]!, edgeId: spec.id });
      continue;
    }

    const pairKey = spec.from < spec.to
      ? `${JSON.stringify(spec.from)}|${JSON.stringify(spec.to)}`
      : `${JSON.stringify(spec.to)}|${JSON.stringify(spec.from)}`;
    const siblings = pairGroups.get(pairKey) ?? [idx];
    const hasSiblings = siblings.length >= 2;

    const directBlocked =
      hardObstacles.some((obs) => segmentIntersectsRect(p1, p2, inflate(obs, 6))) ||
      headerRects.some((h) => segmentIntersectsRect(p1, p2, inflate(h, 4))) ||
      calloutRects.some((c) => segmentIntersectsRect(p1, p2, inflate(c, 4))) ||
      segmentIntersectsRect(p1, p2, fromNode.rect) ||
      segmentIntersectsRect(p1, p2, toNode.rect);
    const n1 = normalOf(fromSide);
    const n2 = normalOf(toSide);
    const directNormalOk = dx * n1.x + dy * n1.y > 0.5 && dx * n2.x + dy * n2.y < -0.5;
    const isLongDiagonal = Math.abs(dx) > 190 && Math.abs(dy) > 95;

    const wantOrtho =
      spec.route === 'ortho' ||
      spec.route === 'elbow' ||
      (spec.route === 'auto' && (directBlocked || !directNormalOk || (!hasSiblings && isLongDiagonal)));

    if (spec.route === 'straight') {
      const pts = [p1, p2];
      kindMap.set(spec.id, 'polyline');
      rawPolyMap.set(spec.id, pts);
      sampledPolyMap.set(spec.id, pts);
      existingSegs.push({ a: p1, b: p2, edgeId: spec.id });
      if (directBlocked) {
        diags.push({ edgeId: spec.id, code: 'path_blocked', message: 'Straight edge intersects an obstacle; consider route="ortho" or waypoints.' });
      }
    } else if (wantOrtho) {
      const resA = routeOrthogonalAStar(
        p1, fromSide, p2, toSide,
        fromNode.rect, toNode.rect,
        hardObstacles, softObstacles, existingSegs,
      );
      if (!resA.clean) {
        diags.push({ edgeId: spec.id, code: 'path_blocked', message: 'No collision-free orthogonal corridor found; consider waypoints.' });
      }
      kindMap.set(spec.id, 'polyline');
      rawPolyMap.set(spec.id, resA.pts);
      orthoPolylines.set(spec.id, resA.pts);
      sampledPolyMap.set(spec.id, resA.pts);
      for (let i = 1; i < resA.pts.length; i++) existingSegs.push({ a: resA.pts[i - 1]!, b: resA.pts[i]!, edgeId: spec.id });
    } else {
      // Curve / Arc / Auto-curve: evaluate candidates with full obstacle + endpoint-normal verification
      const bendInPx = (rawBend: number): number => (spec.bendMode === 'ratio' ? rawBend * dist : rawBend);
      const baseMag = spec.route === 'arc'
        ? (spec.bendMode === 'ratio' ? dist * 0.4 : Math.min(72, dist * 0.34))
        : Math.min(34, dist * 0.2);

      let chosenBend: number | null = null;
      if (spec.bend !== undefined) {
        chosenBend = bendInPx(spec.bend);
      } else if (hasSiblings) {
        // Distinct bend per sibling (handles both opposing pairs AND 3+ same-direction/mixed bundles cleanly!)
        const sameDirSiblings = siblings.filter((si) => resolved[si]!.spec.from === spec.from && resolved[si]!.spec.to === spec.to);
        const oppDirSiblings = siblings.filter((si) => resolved[si]!.spec.from === spec.to && resolved[si]!.spec.to === spec.from);
        const posInSame = sameDirSiblings.indexOf(idx);
        if (oppDirSiblings.length > 0) {
          // Each direction bows consistently to its own side, fanning out generously (quad midpoint shift = 0.5 * bend)
          chosenBend = -(Math.max(30, baseMag) + posInSame * 56);
        } else {
          const mid = (sameDirSiblings.length - 1) / 2;
          chosenBend = (posInSame - mid) * 56;
        }
      } else {
        const candidates = spec.route === 'arc'
          ? [baseMag, -baseMag, baseMag * 1.4, -baseMag * 1.4]
          : [baseMag, -baseMag, 0, baseMag * 1.75, -baseMag * 1.75];
        let bestB = candidates[0]!;
        let bestPen = Infinity;
        let foundClean = false;
        for (const cand of candidates) {
          const cx = (p1.x + p2.x) / 2 - (dy / dist) * cand;
          const cy = (p1.y + p2.y) / 2 + (dx / dist) * cand;
          const qPts = sampleQuadSeg(p1, { x: cx, y: cy }, p2, 16);
          const ev = scoreCurveGeometry(qPts, fromSide, toSide, fromNode.rect, toNode.rect, hardObstacles, calloutRects, headerRects, relevantFocuses, existingSegs);
          const pen = ev.penalty + Math.abs(cand - baseMag) * 0.1;
          if (!ev.hardHit) foundClean = true;
          if (pen < bestPen) {
            bestPen = pen;
            bestB = cand;
          }
        }
        chosenBend = bestB;
        // If `auto` found NO clean curve, automatically promote to obstacle-free orthogonal A*!
        if (!foundClean && spec.route === 'auto') {
          const resA = routeOrthogonalAStar(
            p1, fromSide, p2, toSide,
            fromNode.rect, toNode.rect,
            hardObstacles, softObstacles, existingSegs,
          );
          if (!resA.clean) {
            diags.push({ edgeId: spec.id, code: 'path_blocked', message: 'No clean curve or orthogonal path found; consider waypoints.' });
          }
          kindMap.set(spec.id, 'polyline');
          rawPolyMap.set(spec.id, resA.pts);
          orthoPolylines.set(spec.id, resA.pts);
          sampledPolyMap.set(spec.id, resA.pts);
          for (let i = 1; i < resA.pts.length; i++) existingSegs.push({ a: resA.pts[i - 1]!, b: resA.pts[i]!, edgeId: spec.id });
          continue;
        }
      }

      const cx = (p1.x + p2.x) / 2 - (dy / dist) * chosenBend!;
      const cy = (p1.y + p2.y) / 2 + (dx / dist) * chosenBend!;
      const quad = { x1: p1.x, y1: p1.y, cx, cy, x2: p2.x, y2: p2.y };
      const qPts = sampleQuadSeg(p1, { x: cx, y: cy }, p2, 16);
      const ev = scoreCurveGeometry(qPts, fromSide, toSide, fromNode.rect, toNode.rect, hardObstacles, calloutRects, headerRects, relevantFocuses, existingSegs);
      if (ev.hardHit && spec.route === 'auto') {
        const resA = routeOrthogonalAStar(
          p1, fromSide, p2, toSide,
          fromNode.rect, toNode.rect,
          hardObstacles, softObstacles, existingSegs,
        );
        kindMap.set(spec.id, 'polyline');
        rawPolyMap.set(spec.id, resA.pts);
        orthoPolylines.set(spec.id, resA.pts);
        sampledPolyMap.set(spec.id, resA.pts);
        for (let i = 1; i < resA.pts.length; i++) existingSegs.push({ a: resA.pts[i - 1]!, b: resA.pts[i]!, edgeId: spec.id });
      } else {
        if (ev.hardHit) {
          diags.push({ edgeId: spec.id, code: 'path_blocked', message: 'Curved edge intersects an obstacle or violates port normal; consider route="ortho" or waypoints.' });
        }
        kindMap.set(spec.id, 'quad');
        quadMap.set(spec.id, quad);
        rawPolyMap.set(spec.id, [p1, p2]);
        sampledPolyMap.set(spec.id, qPts);
        for (let i = 1; i < qPts.length; i++) existingSegs.push({ a: qPts[i - 1]!, b: qPts[i]!, edgeId: spec.id });
      }
    }
  }

  // 5. Safely separate parallel automatic orthogonal tracks into schematic lanes
  if (orthoPolylines.size >= 2) {
    nudgeParallelLanes(orthoPolylines, manualIds, allNodeRects, softObstacles, 22);
    for (const [id, pts] of orthoPolylines) {
      rawPolyMap.set(id, pts);
      sampledPolyMap.set(id, pts);
    }
  }

  // 6. Final segment assembly + label placement + bridge validation (preserving explicit ports & placed pills)
  const placedPills: Rect[] = [];
  const results = new Map<string, RoutedEdge>();

  // Helper to materialize single-source-of-truth segments, arcTable, dense points, and SVG `d`
  const materializeGeom = (
    edgeId: string,
    kind: 'polyline' | 'quad' | 'cubic',
    rawPts: Point[],
    quad: { x1: number; y1: number; cx: number; cy: number; x2: number; y2: number } | undefined,
    cubic: { x1: number; y1: number; c1x: number; c1y: number; c2x: number; c2y: number; x2: number; y2: number } | undefined,
    isManual: boolean,
    isStraight: boolean,
    fromId: string,
    toId: string,
  ) => {
    let segments: PathSegment[];
    if (kind === 'quad' && quad) {
      segments = [{ kind: 'quad', a: { x: quad.x1, y: quad.y1 }, c: { x: quad.cx, y: quad.cy }, b: { x: quad.x2, y: quad.y2 } }];
    } else if (kind === 'cubic' && cubic) {
      segments = [{
        kind: 'cubic',
        a: { x: cubic.x1, y: cubic.y1 },
        c1: { x: cubic.c1x, y: cubic.c1y },
        c2: { x: cubic.c2x, y: cubic.c2y },
        b: { x: cubic.x2, y: cubic.y2 },
      }];
    } else if (isManual || isStraight) {
      segments = buildPathSegmentsFromPolyline(rawPts, 0);
    } else {
      const avoidRects = [
        ...input.nodes.filter((n) => n.id !== fromId && n.id !== toId).map((n) => inflate(n.rect, 2)),
        ...headerRects.map((r) => inflate(r, 2)),
        ...calloutRects.map((r) => inflate(r, 2)),
      ];
      segments = buildPathSegmentsFromPolyline(rawPts, 14, avoidRects);
    }
    const { points, arcTable, totalLength } = buildArcLengthTable(segments);
    const d = segmentsToSvgPath(segments);
    sampledPolyMap.set(edgeId, points);
    return { segments, points, arcTable, totalLength, d };
  };

  for (const idx of order) {
    const r = resolved[idx]!;
    const { spec, fromNode, toNode, isManual } = r;
    const diags = diagMap.get(spec.id)!;
    let fromSide = r.fromSide;
    let toSide = r.toSide;
    let kind = kindMap.get(spec.id)!;
    let rawPts = rawPolyMap.get(spec.id)!;
    let quad = quadMap.get(spec.id);
    const cubic = cubicMap.get(spec.id);
    const anchors = anchorMap.get(spec.id)!;

    let geom = materializeGeom(spec.id, kind, rawPts, quad, cubic, isManual, spec.route === 'straight', spec.from, spec.to);
    const relevantFocuses = focusRects.filter((f) => !rectsOverlap(f, fromNode.rect) && !rectsOverlap(f, toNode.rect));

    let labelLayout = singleLineLayout(spec.label);
    let labelPos: Point;
    let labelTick: { x1: number; y1: number; x2: number; y2: number } | undefined;

    if (!spec.label) {
      labelPos = sampleArcTable(geom.arcTable, 0.5);
    } else if (spec.labelOffset && typeof spec.labelOffset === 'object' && !Array.isArray(spec.labelOffset)) {
      // Explicit author `labelOffset` locks label position directly relative to final path arc-length anchor
      const lo = spec.labelOffset as LabelOffsetSpec;
      const at = typeof lo.at === 'number' && Number.isFinite(lo.at) ? Math.max(0, Math.min(1, lo.at)) : 0.5;
      const ox = typeof lo.x === 'number' && Number.isFinite(lo.x) ? lo.x : typeof lo.dx === 'number' && Number.isFinite(lo.dx) ? lo.dx : 0;
      const oy = typeof lo.y === 'number' && Number.isFinite(lo.y) ? lo.y : typeof lo.dy === 'number' && Number.isFinite(lo.dy) ? lo.dy : 0;
      const anchor = sampleArcTable(geom.arcTable, at);
      labelPos = { x: anchor.x + ox, y: anchor.y + oy };
      if (Math.hypot(ox, oy) > 10) {
        labelTick = { x1: anchor.x, y1: anchor.y, x2: labelPos.x, y2: labelPos.y };
      }
      placedPills.push({
        x: labelPos.x - labelLayout.w / 2,
        y: labelPos.y - labelLayout.h / 2,
        w: labelLayout.w,
        h: labelLayout.h,
      });
    } else {
      const baseEval = evaluateLabelOnPath(
        spec.id, labelLayout, rawPts, geom.points, geom.arcTable, geom.totalLength, kind === 'polyline',
        allNodeRects, headerRects, calloutRects, relevantFocuses, sampledPolyMap, placedPills,
      );
      if (baseEval.clean) {
        labelPos = baseEval.pos;
      } else {
        const wrapped = wrapLabelTwoLines(spec.label);
        const layoutsToTry = wrapped ? [labelLayout, wrapped] : [labelLayout];
        const dx = Math.abs(anchors.p2.x - anchors.p1.x);
        const dy = Math.abs(anchors.p2.y - anchors.p1.y);
        const isShortVertical = dx < 28 && dy < labelLayout.h + 28;
        let resolvedLabel: Point | null = null;

        // Tier A: Short vertical arrows, straight wires, or manual edges -> neat side offset without modifying the wire
        if (isShortVertical || spec.route === 'straight' || isManual) {
          const sideTry = trySideOffsetLabel(
            spec.id, layoutsToTry, geom.arcTable, geom.totalLength,
            allNodeRects, headerRects, calloutRects, relevantFocuses, sampledPolyMap, placedPills,
          );
          if (sideTry) {
            labelLayout = sideTry.layout;
            resolvedLabel = sideTry.evalRes.pos;
            labelTick = sideTry.evalRes.tick;
          }
        }

        // Tier B: Automatically lengthen cramped horizontal/cross-column auto edge while respecting explicit ports & placed pills
        // Preserve multi-edge curved bundles when their own span already accommodates the label
        const isCurvedBundleWithRoom =
          kind === 'quad' &&
          (pairGroups.get(
            spec.from < spec.to
              ? `${JSON.stringify(spec.from)}|${JSON.stringify(spec.to)}`
              : `${JSON.stringify(spec.to)}|${JSON.stringify(spec.from)}`,
          )?.length ?? 0) >= 2 &&
          geom.totalLength >= labelLayout.w + 2 * MIN_TAIL;
        if (!resolvedLabel && !isManual && spec.route !== 'straight' && !isCurvedBundleWithRoom) {
          const bridge = tryLengthenBridgeForLabel({
            edgeId: spec.id,
            spec,
            fromNode,
            toNode,
            fromSide,
            toSide,
            fromSideExplicit: r.fromSideExplicit,
            toSideExplicit: r.toSideExplicit,
            p1: anchors.p1,
            p2: anchors.p2,
            layouts: layoutsToTry,
            allNodes: input.nodes,
            softObstacles,
            otherEdgePolylines: sampledPolyMap,
            placedPills,
          });
          if (bridge) {
            kind = 'polyline';
            rawPts = bridge.pts;
            quad = undefined;
            fromSide = bridge.fromSide;
            toSide = bridge.toSide;
            labelLayout = bridge.layout;
            resolvedLabel = bridge.labelPos;
            geom = materializeGeom(spec.id, kind, rawPts, quad, cubic, false, false, spec.from, spec.to);
          }
        }

        // Tier C: Balanced 2-line wrap on original path if completely collision-free
        let wrapEval: LabelEval | null = null;
        if (!resolvedLabel && wrapped) {
          wrapEval = evaluateLabelOnPath(
            spec.id, wrapped, rawPts, geom.points, geom.arcTable, geom.totalLength, kind === 'polyline',
            allNodeRects, headerRects, calloutRects, relevantFocuses, sampledPolyMap, placedPills,
          );
          if (wrapEval.clean) {
            labelLayout = wrapped;
            resolvedLabel = wrapEval.pos;
          }
        }

        // Tier D: Side-offset fallback along final path
        if (!resolvedLabel) {
          const sideFallback = trySideOffsetLabel(
            spec.id, layoutsToTry, geom.arcTable, geom.totalLength,
            allNodeRects, headerRects, calloutRects, relevantFocuses, sampledPolyMap, placedPills,
          );
          if (sideFallback) {
            labelLayout = sideFallback.layout;
            resolvedLabel = sideFallback.evalRes.pos;
            labelTick = sideFallback.evalRes.tick;
          }
        }

        // Final fallback: pick lowest-penalty candidate AND explicitly report `label_crowded` diagnostic
        if (!resolvedLabel) {
          diags.push({
            edgeId: spec.id,
            code: 'label_crowded',
            message: `Label "${spec.label}" has insufficient unobstructed space; pass labelOffset={{ x, y }} or waypoints to place it manually.`,
          });
          if (wrapped && wrapEval && wrapEval.score + 2_000 < baseEval.score) {
            labelLayout = wrapped;
            resolvedLabel = wrapEval.pos;
          } else {
            resolvedLabel = baseEval.pos;
          }
        }
        labelPos = resolvedLabel;
      }

      placedPills.push({
        x: labelPos.x - labelLayout.w / 2,
        y: labelPos.y - labelLayout.h / 2,
        w: labelLayout.w,
        h: labelLayout.h,
      });
    }

    const { startFrom, startTo, headFrom, headTo } = segmentTangents(geom.segments);

    results.set(spec.id, {
      id: spec.id,
      fromSide,
      toSide,
      d: geom.d,
      points: geom.points,
      rawPoints: rawPts,
      segments: geom.segments,
      totalLength: geom.totalLength,
      arcTable: geom.arcTable,
      kind,
      quad,
      cubic,
      labelPos,
      labelLines: labelLayout.lines,
      pillW: labelLayout.w,
      pillH: labelLayout.h,
      labelTick,
      headFrom,
      headTo,
      startFrom,
      startTo,
      hasCrossing: false,
      manual: isManual,
      diagnostics: diags,
    });
  }

  // 7. Post-all-edges unified crossing recomputation (covers curves, polylines, bridges, and manual wires in draw order)
  const finalDrawOrder = validEdges.map((e) => e.id).filter((id) => results.has(id));
  for (let i = 0; i < finalDrawOrder.length; i++) {
    const cur = results.get(finalDrawOrder[i]!)!;
    let crossed = false;
    for (let j = 0; j < i && !crossed; j++) {
      const prev = results.get(finalDrawOrder[j]!)!;
      for (let a = 1; a < cur.points.length && !crossed; a++) {
        for (let b = 1; b < prev.points.length && !crossed; b++) {
          if (segmentsCross(cur.points[a - 1]!, cur.points[a]!, prev.points[b - 1]!, prev.points[b]!)) {
            crossed = true;
          }
        }
      }
    }
    cur.hasCrossing = crossed;
  }

  return results;
}
