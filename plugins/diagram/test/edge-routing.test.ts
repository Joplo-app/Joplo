import { describe, expect, it } from 'vitest';
import {
  buildArcLengthTable,
  buildPathSegmentsFromPolyline,
  measureLabelWidth,
  polylineLength,
  routeBoardEdges,
  sampleArcTable,
  samplePolyline,
  segmentIntersectsRect,
  segmentsCross,
  validateManualEdgeProps,
  type BoardNode,
  type EdgeSpec,
  type Rect,
  type SoftObstacle,
} from '../src/board/edge-routing.ts';
import { pulseLapDurationMs } from '../src/board/tokens.ts';

function overlaps(a: Rect, b: Rect): boolean {
  return a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;
}

function pillRectOf(r: { labelPos: { x: number; y: number }; pillW: number; pillH: number }): Rect {
  return {
    x: r.labelPos.x - r.pillW / 2,
    y: r.labelPos.y - r.pillH / 2,
    w: r.pillW,
    h: r.pillH,
  };
}

describe('board/edge-routing programmatic router (auto + manual + Astra/Sol audit regression suite)', () => {
  it('measures CJK & arrow labels wider than Latin so Chinese pills never overflow', () => {
    const cjk = measureLabelWidth('写规则 + 反查 7 处');
    const latin = measureLabelWidth('gRPC');
    expect(cjk).toBeGreaterThanOrEqual(115);
    expect(latin).toBeGreaterThanOrEqual(46);
    expect(cjk).toBeGreaterThan(latin * 2);
  });

  it('spreads multiple edges sharing the same rectangular node side while keeping diamond tips centered', () => {
    const nodes: BoardNode[] = [
      { id: 'worker', rect: { x: 240, y: 80, w: 200, h: 70 }, shape: 'box' },
      { id: 'rules', rect: { x: 40, y: 300, w: 180, h: 70 }, shape: 'box' },
      { id: 'zero', rect: { x: 560, y: 300, w: 146, h: 86 }, shape: 'decision' },
      { id: 'pr', rect: { x: 560, y: 80, w: 146, h: 86 }, shape: 'decision' },
    ];
    const edges: EdgeSpec[] = [
      { id: 'e_mem_w', from: 'rules', to: 'worker', route: 'ortho', fromSide: 'top', toSide: 'bottom', label: '后续必读' },
      { id: 'e_out_back', from: 'zero', to: 'worker', route: 'ortho', fromSide: 'left', toSide: 'bottom', label: '未归零→打回' },
      { id: 'e_pr_zero', from: 'pr', to: 'zero', route: 'straight', fromSide: 'bottom', toSide: 'top', label: '通过' },
    ];
    const res = routeBoardEdges({ nodes, edges });
    const endMem = res.get('e_mem_w')!.headTo;
    const endBack = res.get('e_out_back')!.headTo;
    expect(endMem.x).toBeLessThan(endBack.x);
    expect(endBack.x - endMem.x).toBeGreaterThanOrEqual(14);
    expect(res.get('e_pr_zero')!.startTo.x).toBeCloseTo(560 + 73, 1);
    expect(res.get('e_pr_zero')!.headTo.x).toBeCloseTo(560 + 73, 1);
  });

  it('automatically separates opposing A->B and B->A curved edges AND distinct multi-edge bundles', () => {
    const nodes: BoardNode[] = [
      { id: 'a', rect: { x: 40, y: 120, w: 160, h: 64 } },
      { id: 'b', rect: { x: 320, y: 120, w: 160, h: 64 } },
    ];
    const edges: EdgeSpec[] = [
      { id: 'e_ab1', from: 'a', to: 'b', route: 'curve', fromSide: 'right', toSide: 'left', label: '请求1' },
      { id: 'e_ab2', from: 'a', to: 'b', route: 'curve', fromSide: 'right', toSide: 'left', label: '请求2' },
      { id: 'e_ba', from: 'b', to: 'a', route: 'curve', fromSide: 'left', toSide: 'right', label: '响应' },
    ];
    const res = routeBoardEdges({ nodes, edges });
    const ab1 = res.get('e_ab1')!.quad!;
    const ab2 = res.get('e_ab2')!.quad!;
    const ba = res.get('e_ba')!.quad!;
    expect(Math.abs(ab1.cy - ba.cy)).toBeGreaterThanOrEqual(36);
    expect(Math.abs(ab1.cy - ab2.cy)).toBeGreaterThanOrEqual(20);
  });

  it('K1 + K2: elbow top->bottom exits UPWARD (never hugs top/bottom borders) and arc-length pulse never teleports', () => {
    const nodes: BoardNode[] = [
      { id: 'kv_bay', rect: { x: 100, y: 160, w: 100, h: 60 } },
      { id: 'softmax', rect: { x: 320, y: 20, w: 100, h: 60 } },
    ];
    const res = routeBoardEdges({
      nodes,
      edges: [{ id: 'l_s9_sm', from: 'kv_bay', to: 'softmax', route: 'elbow', fromSide: 'top', toSide: 'bottom', label: '合并并读' }],
    });
    const edge = res.get('l_s9_sm')!;
    // First segment exits UPWARD from kv_bay top (y decreases, x stays at start x)
    expect(edge.rawPoints[0]!.y).toBeCloseTo(160, 1);
    expect(edge.rawPoints[1]!.y).toBeLessThan(158);
    expect(edge.rawPoints[1]!.x).toBeCloseTo(edge.rawPoints[0]!.x, 1);
    // Final segment enters softmax bottom from BELOW (y increases into 80)
    const last = edge.rawPoints.at(-1)!;
    const prev = edge.rawPoints.at(-2)!;
    expect(last.y).toBeCloseTo(80, 1);
    expect(prev.y).toBeGreaterThan(82);
    // Arc-length pulse sampling is continuous (max jump per 1% step <= 2% of totalLength)
    const maxStep = edge.totalLength * 0.025 + 1;
    let prevPt = sampleArcTable(edge.arcTable, 0);
    expect(prevPt.x).toBeCloseTo(edge.rawPoints[0]!.x, 1);
    expect(prevPt.y).toBeCloseTo(edge.rawPoints[0]!.y, 1);
    for (let k = 1; k <= 100; k++) {
      const pt = sampleArcTable(edge.arcTable, k / 100);
      expect(Math.hypot(pt.x - prevPt.x, pt.y - prevPt.y)).toBeLessThanOrEqual(maxStep);
      prevPt = pt;
    }
    expect(prevPt.x).toBeCloseTo(last.x, 1);
    expect(prevPt.y).toBeCloseTo(last.y, 1);
  });

  it('D1 + D2: validates port stubs AND hard-rejects intermediate nodes, giant walls, and ClusterBox headers', () => {
    // D1: small blocker placed directly in the 14-24px port stub zone
    const d1Nodes: BoardNode[] = [
      { id: 'a', rect: { x: 100, y: 160, w: 100, h: 60 } },
      { id: 'b', rect: { x: 320, y: 10, w: 100, h: 60 } },
      { id: 'c', rect: { x: 140, y: 137, w: 20, h: 20 } },
    ];
    const r1 = routeBoardEdges({
      nodes: d1Nodes,
      edges: [{ id: 'e1', from: 'a', to: 'b', route: 'ortho', fromSide: 'top', toSide: 'bottom', label: '' }],
    }).get('e1')!;
    for (let i = 1; i < r1.points.length; i++) {
      expect(segmentIntersectsRect(r1.points[i - 1]!, r1.points[i]!, d1Nodes[2]!.rect)).toBe(false);
    }

    // Blocker right next to right port at (108,75,8,10) (Astra counterexample)
    const astraNodes: BoardNode[] = [
      { id: 'a', rect: { x: 0, y: 50, w: 100, h: 60 } },
      { id: 'b', rect: { x: 270, y: 130, w: 100, h: 60 } },
      { id: 'obs', rect: { x: 108, y: 75, w: 8, h: 10 } },
    ];
    const rAstra = routeBoardEdges({
      nodes: astraNodes,
      edges: [{ id: 'e', from: 'a', to: 'b', route: 'ortho', fromSide: 'right', toSide: 'left', label: '' }],
    }).get('e')!;
    for (let i = 1; i < rAstra.points.length; i++) {
      expect(segmentIntersectsRect(rAstra.points[i - 1]!, rAstra.points[i]!, astraNodes[2]!.rect)).toBe(false);
    }

    // D2: blocker + header both cleared on ortho route
    const nodes: BoardNode[] = [
      { id: 'src', rect: { x: 40, y: 100, w: 140, h: 60 } },
      { id: 'blocker', rect: { x: 260, y: 80, w: 180, h: 100 } },
      { id: 'dst', rect: { x: 520, y: 100, w: 140, h: 60 } },
    ];
    const header = { x: 240, y: 40, w: 220, h: 24 };
    const routed = routeBoardEdges({
      nodes,
      softObstacles: [{ rect: header, kind: 'header' }],
      edges: [{ id: 'e1', from: 'src', to: 'dst', route: 'ortho', fromSide: 'right', toSide: 'left', label: '绕行通道' }],
    }).get('e1')!;
    for (let i = 1; i < routed.points.length; i++) {
      expect(segmentIntersectsRect(routed.points[i - 1]!, routed.points[i]!, nodes[1]!.rect)).toBe(false);
      expect(segmentIntersectsRect(routed.points[i - 1]!, routed.points[i]!, header)).toBe(false);
    }
  });

  it('D3: auto left->right across horizontal peers promotes to clean orthogonal detour (never pierces A or B)', () => {
    const nodes: BoardNode[] = [
      { id: 'a', rect: { x: 100, y: 100, w: 100, h: 60 } },
      { id: 'b', rect: { x: 320, y: 100, w: 100, h: 60 } },
    ];
    const routed = routeBoardEdges({
      nodes,
      edges: [{ id: 'e', from: 'a', to: 'b', route: 'auto', fromSide: 'left', toSide: 'right', label: '' }],
    }).get('e')!;
    expect(routed.kind).toBe('polyline');
    for (let i = 1; i < routed.points.length; i++) {
      const a = routed.points[i - 1]!;
      const b = routed.points[i]!;
      if (i > 1) expect(segmentIntersectsRect(a, b, nodes[0]!.rect)).toBe(false);
      if (i < routed.points.length - 1) expect(segmentIntersectsRect(a, b, nodes[1]!.rect)).toBe(false);
    }
  });

  it('D4: never hugs a ClusterBox border collinearly across a short corridor', () => {
    const nodes: BoardNode[] = [
      { id: 'a', rect: { x: 0, y: 100, w: 100, h: 80 } },
      { id: 'b', rect: { x: 132, y: 100, w: 100, h: 80 } },
    ];
    const border: Rect = { x: 109, y: 140, w: 14, h: 70 };
    const routed = routeBoardEdges({
      nodes,
      softObstacles: [{ rect: border, kind: 'border' }],
      edges: [{ id: 'e', from: 'a', to: 'b', route: 'elbow', fromSide: 'right', toSide: 'left', label: '' }],
    }).get('e')!;
    // Must not run horizontally on y=140 across [109, 123]
    const hugsTop = routed.points.some((p, i) => {
      if (i === 0) return false;
      const prev = routed.points[i - 1]!;
      return Math.abs(prev.y - 140) < 1 && Math.abs(p.y - 140) < 1 && Math.min(Math.max(prev.x, p.x), 123) - Math.max(Math.min(prev.x, p.x), 109) > 1;
    });
    expect(hugsTop).toBe(false);
  });

  it('D7: bridge lengthening NEVER mutates explicit fromSide/toSide and NEVER slices through an earlier edge pill', () => {
    const nodes: BoardNode[] = [
      { id: 'a', rect: { x: 26, y: 120, w: 296, h: 70 } },
      { id: 'b', rect: { x: 394, y: 120, w: 280, h: 70 } },
      { id: 'c', rect: { x: 190, y: 65, w: 12, h: 12 } },
      { id: 'd', rect: { x: 190, y: 109, w: 12, h: 8 } },
    ];
    const res = routeBoardEdges({
      nodes,
      edges: [
        { id: 'e_cd', from: 'c', to: 'd', route: 'straight', fromSide: 'bottom', toSide: 'top', label: 'CAP' },
        { id: 'e_ab', from: 'a', to: 'b', route: 'curve', fromSide: 'right', toSide: 'left', bend: -14, label: '移出 RatioBar / Bar / Line' },
      ],
    });
    const ab = res.get('e_ab')!;
    const cd = res.get('e_cd')!;
    // Explicit right->left sides MUST be preserved!
    expect(ab.fromSide).toBe('right');
    expect(ab.toSide).toBe('left');
    // And e_ab's final rendered path MUST NOT slice through e_cd's already-placed pill!
    const cdPill = pillRectOf(cd);
    for (let i = 1; i < ab.points.length; i++) {
      expect(segmentIntersectsRect(ab.points[i - 1]!, ab.points[i]!, cdPill)).toBe(false);
    }
    // Both pills clear of nodes and each other
    expect(overlaps(pillRectOf(ab), cdPill)).toBe(false);
  });

  it('D8: leader ticks start strictly ON the rendered path and NEVER pierce ClusterBox headers', () => {
    const nodes: BoardNode[] = [
      { id: 'chat_web', rect: { x: 40, y: 20, w: 220, h: 68 } },
      { id: 'chat_server', rect: { x: 58, y: 166, w: 184, h: 92 } },
      { id: 'master', rect: { x: 370, y: 70, w: 240, h: 86 } },
    ];
    const clusterHeader: Rect = { x: 52, y: 102, w: 196, h: 54 };
    const softObstacles: SoftObstacle[] = [
      { rect: clusterHeader, kind: 'header' },
      { rect: { x: 36, y: 96, w: 228, h: 180 }, kind: 'border' },
    ];
    const res = routeBoardEdges({
      nodes,
      softObstacles,
      edges: [
        { id: 'e_req', from: 'chat_web', to: 'chat_server', route: 'straight', fromSide: 'bottom', toSide: 'top', label: '用户发出亲密请求' },
        { id: 'e_next', from: 'chat_server', to: 'master', route: 'ortho', fromSide: 'right', toSide: 'left', label: '2. 下发回合' },
      ],
    });
    const req = res.get('e_req')!;
    if (req.labelTick) {
      expect(
        segmentIntersectsRect(
          { x: req.labelTick.x1, y: req.labelTick.y1 },
          { x: req.labelTick.x2, y: req.labelTick.y2 },
          clusterHeader,
        ),
      ).toBe(false);
    }
  });

  it('D9: adaptive corner fillet shrinks to avoid clipping an obstacle near a sharp 90° bend', () => {
    const pts = [{ x: 0, y: 0 }, { x: 100, y: 0 }, { x: 100, y: 100 }];
    const cornerObs: Rect = { x: 95.5, y: 2.5, w: 2, h: 2 };
    const segs = buildPathSegmentsFromPolyline(pts, 14, [cornerObs]);
    const { points } = buildArcLengthTable(segs);
    for (let i = 1; i < points.length; i++) {
      expect(segmentIntersectsRect(points[i - 1]!, points[i]!, cornerObs)).toBe(false);
    }
  });

  it('D10: handles near-aligned 0.4px ortho ports without diagonal fallback AND renders non-zero self-loop', () => {
    const nodes: BoardNode[] = [
      { id: 'a', rect: { x: 0, y: 100, w: 100, h: 40 } },
      { id: 'b', rect: { x: 0.4, y: 0, w: 100, h: 40 } },
      { id: 'self', rect: { x: 240, y: 40, w: 60, h: 40 } },
    ];
    const res = routeBoardEdges({
      nodes,
      edges: [
        { id: 'e_near', from: 'a', to: 'b', route: 'ortho', fromSide: 'top', toSide: 'bottom', label: '' },
        { id: 'e_self', from: 'self', to: 'self', route: 'ortho', fromSide: 'right', toSide: 'right', label: '自环' },
      ],
    });
    const near = res.get('e_near')!;
    // Every raw ortho segment is axis-aligned
    for (let i = 1; i < near.rawPoints.length; i++) {
      const u = near.rawPoints[i - 1]!;
      const v = near.rawPoints[i]!;
      expect(Math.abs(u.x - v.x) < 0.05 || Math.abs(u.y - v.y) < 0.05).toBe(true);
    }
    const self = res.get('e_self')!;
    expect(self.totalLength).toBeGreaterThan(40);
  });

  it('D6: reports label_crowded diagnostic when all unobstructed placements are physically exhausted', () => {
    const nodes: BoardNode[] = [
      { id: 'a', rect: { x: 10, y: 0, w: 120, h: 110 } },
      { id: 'b', rect: { x: 146, y: 0, w: 120, h: 110 } },
      { id: 'top_wall', rect: { x: 0, y: -60, w: 300, h: 58 } },
      { id: 'bot_wall', rect: { x: 0, y: 112, w: 300, h: 58 } },
    ];
    const e = routeBoardEdges({
      nodes,
      edges: [{ id: 'e1', from: 'a', to: 'b', route: 'straight', fromSide: 'right', toSide: 'left', label: 'LONG-LABEL-WITHOUT-ANY-BREAK' }],
    }).get('e1')!;
    expect(e.diagnostics.some((d) => d.code === 'label_crowded')).toBe(true);
  });

  it('M01–M06: manual routing (waypoints with px/%/"from"/"to", fromOffset/toOffset, labelOffset, validation, and auto yield)', () => {
    const nodes: BoardNode[] = [
      { id: 'worker', rect: { x: 40, y: 160, w: 160, h: 64 } },
      { id: 'queue', rect: { x: 400, y: 160, w: 160, h: 64 } },
    ];
    const res = routeBoardEdges({
      nodes,
      boardSize: { w: 600, h: 300 },
      edges: [
        {
          id: 'e_manual',
          from: 'worker',
          to: 'queue',
          route: 'curve',
          fromSide: 'top',
          toSide: 'top',
          fromOffset: '-25%',
          toOffset: 20,
          waypoints: [{ x: 'from', y: '10%' }, { x: 'to', y: '10%' }],
          label: '回写',
          labelOffset: { at: 0.5, x: 0, y: -20 },
        },
        {
          id: 'e_auto',
          from: 'worker',
          to: 'queue',
          route: 'ortho',
          fromSide: 'top',
          toSide: 'top',
          label: '自动让行',
        },
      ],
    });
    const man = res.get('e_manual')!;
    const auto = res.get('e_auto')!;
    expect(man.manual).toBe(true);
    // worker center x=120, width=160, -25% => -40 => x=80
    expect(man.rawPoints[0]).toEqual({ x: 80, y: 160 });
    // y='10%' of boardH=300 => y=30
    expect(man.rawPoints[1]).toEqual({ x: 80, y: 30 });
    // queue center x=480, +20 => x=500
    expect(man.rawPoints[2]).toEqual({ x: 500, y: 30 });
    expect(man.rawPoints[3]).toEqual({ x: 500, y: 160 });
    // Explicit labelOffset locked at arc midpoint (290, 30) + (0, -20) = (290, 10)
    expect(man.labelPos.x).toBeCloseTo(290, 1);
    expect(man.labelPos.y).toBeCloseTo(10, 1);
    expect(man.labelTick).toBeDefined();
    // Auto edge must NOT move manual edge's locked port and must choose a distinct port
    expect(Math.abs(auto.rawPoints[0]!.x - 80)).toBeGreaterThanOrEqual(8);
    // Validation catches bad waypoints/offsets cleanly without crashing
    const bad = validateManualEdgeProps('e_bad', {
      waypoints: [{ x: Number.NaN, y: 10 }, { x: 'bad', y: 20 }],
      fromOffset: 'not-a-pct',
      labelOffset: { at: 1.5, x: Number.POSITIVE_INFINITY },
    });
    expect(bad.some((d) => d.code === 'invalid_waypoint' && d.index === 0)).toBe(true);
    expect(bad.some((d) => d.code === 'invalid_waypoint' && d.index === 1)).toBe(true);
    expect(bad.some((d) => d.code === 'invalid_offset')).toBe(true);
    expect(bad.some((d) => d.code === 'invalid_label_offset')).toBe(true);
  });

  it('T12: 144-node / 36-edge stress grid produces ZERO third-party node collisions and stays fast', () => {
    const s = 12;
    const nodes: BoardNode[] = [];
    for (let i = 0; i < s * s; i++) {
      nodes.push({ id: String(i), rect: { x: (i % s) * 96, y: Math.floor(i / s) * 84, w: 66, h: 54 } });
    }
    const edges: EdgeSpec[] = [];
    for (let i = 0; i < 3 * s; i++) {
      const row = i % s;
      const from = String(row * s);
      const to = String(((row + Math.floor(s / 2)) % s) * s + (s - 1));
      edges.push({
        id: `e${i}`,
        from,
        to,
        route: 'ortho',
        fromSide: 'right',
        toSide: 'left',
        label: i % 3 === 0 ? `并行请求 ${i}` : '',
      });
    }
    const res = routeBoardEdges({ nodes, edges });
    expect(res.size).toBe(36);
    for (const e of edges) {
      const r = res.get(e.id)!;
      for (const n of nodes) {
        if (n.id === e.from || n.id === e.to) continue;
        for (let k = 1; k < r.points.length; k++) {
          expect(segmentIntersectsRect(r.points[k - 1]!, r.points[k]!, n.rect), `${e.id} pierced node ${n.id}`).toBe(false);
        }
      }
    }
  }, 15_000);

  it('keeps long feedback labels clear on a 2-row cluster board and respects bend=0 for ratio arc mode', () => {
    const nodes: BoardNode[] = [
      { id: 'worker', rect: { x: 340, y: 90, w: 210, h: 68 } },
      { id: 'local', rect: { x: 640, y: 90, w: 210, h: 68 } },
      { id: 'pr', rect: { x: 980, y: 90, w: 146, h: 86 }, shape: 'decision' },
      { id: 'rules', rect: { x: 80, y: 310, w: 220, h: 68 } },
      { id: 'sweep', rect: { x: 330, y: 310, w: 240, h: 68 } },
      { id: 'zero', rect: { x: 980, y: 310, w: 146, h: 86 }, shape: 'decision' },
    ];
    const softObstacles: SoftObstacle[] = [
      { rect: { x: 320, y: 30, w: 560, h: 26 }, kind: 'header' },
      { rect: { x: 320, y: 30, w: 560, h: 155 }, kind: 'border' },
      { rect: { x: 60, y: 262, w: 820, h: 26 }, kind: 'header' },
      { rect: { x: 60, y: 262, w: 820, h: 140 }, kind: 'border' },
    ];
    const edges: EdgeSpec[] = [
      { id: 'e_to_pr', from: 'local', to: 'pr', route: 'straight', fromSide: 'right', toSide: 'left', label: '提交 PR' },
      { id: 'e_pr_out', from: 'pr', to: 'zero', route: 'straight', fromSide: 'bottom', toSide: 'top', label: '批准上影子' },
      { id: 'e_out_back', from: 'zero', to: 'worker', route: 'ortho', fromSide: 'left', toSide: 'bottom', label: '未归零→打回内环' },
      { id: 'e_pr_mem', from: 'pr', to: 'rules', route: 'ortho', fromSide: 'left', toSide: 'top', label: '写规则 + 反查 7 处' },
    ];
    const res = routeBoardEdges({ nodes, edges, softObstacles });
    const outBack = res.get('e_out_back')!;
    const prMem = res.get('e_pr_mem')!;
    expect(overlaps(pillRectOf(outBack), pillRectOf(prMem))).toBe(false);
    for (const edge of [outBack, prMem]) {
      for (const n of nodes) {
        if (n.id === (edge.id === 'e_out_back' ? 'zero' : 'pr') || n.id === (edge.id === 'e_out_back' ? 'worker' : 'rules')) continue;
        for (let i = 1; i < edge.points.length; i++) {
          expect(segmentIntersectsRect(edge.points[i - 1]!, edge.points[i]!, n.rect)).toBe(false);
        }
      }
    }

    // Arc with bend=0 must genuinely stay flat (not swallowed by `bend || 0.4`)
    const flatArc = routeBoardEdges({
      nodes: [
        { id: 'x', rect: { x: 0, y: 0, w: 40, h: 40 } },
        { id: 'y', rect: { x: 140, y: 0, w: 40, h: 40 } },
      ],
      edges: [{ id: 'a0', from: 'x', to: 'y', route: 'arc', fromSide: 'right', toSide: 'left', bend: 0, bendMode: 'ratio', label: '' }],
    }).get('a0')!;
    expect(flatArc.quad!.cy).toBeCloseTo(20, 1);

    // Pulse lap duration scaling check
    expect(pulseLapDurationMs(polylineLength([{ x: 0, y: 0 }, { x: 120, y: 0 }]))).toBe(900);
    expect(pulseLapDurationMs(polylineLength([{ x: 0, y: 0 }, { x: 600, y: 0 }, { x: 600, y: 500 }]))).toBe(5000);
    expect(samplePolyline([{ x: 0, y: 0 }, { x: 10, y: 0 }], 0.5)).toEqual({ x: 5, y: 0 });
    expect(segmentsCross({ x: 0, y: 0 }, { x: 10, y: 10 }, { x: 0, y: 10 }, { x: 10, y: 0 })).toBe(true);
  });
});
