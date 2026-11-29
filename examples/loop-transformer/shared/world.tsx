import { Canvas } from '@joplo-app/plugin-content';
import { $, eq, neq, oneOf, patch } from '@joplo-app/kit';
import { Button } from '@joplo-app/plugin-ui';
import {
  GATE_FULL,
  GATE_QUARTER,
  GATE_START,
  GATE_TICKS,
  gatePct,
  gateSpanPct,
  isCoreLayer,
  LAYER_INDICES,
  LOOP_SPECS,
  MATH_WORDS,
  PALETTE as P,
  RIDDLE,
  type LoopChoice,
} from './data.ts';

const ui = $.ui;
const at = (x: number, y: number, w?: number, h?: number) => ({
  position: 'absolute' as const,
  left: x,
  top: y,
  ...(w !== undefined ? { width: w } : {}),
  ...(h !== undefined ? { height: h } : {}),
});

/** 数轴上的守恒动点（同一 motion="gate_dot" 在 -2 → -6 → -2 → -3 之间真实滑行）。 */
function ScalarDot({ value, tone }: { value: number; tone: 'sky' | 'coral' | 'emerald' }) {
  const color = tone === 'coral' ? P.coral : tone === 'emerald' ? P.emerald : P.sky;
  return (
    <div
      motion="gate_dot"
      style={{
        position: 'absolute',
        left: gatePct(value),
        top: '50%',
        transform: 'translate(-50%, -50%)',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        gap: 6,
        zIndex: 4,
      }}
    >
      <span
        style={{
          padding: '3px 10px',
          borderRadius: 999,
          background: color,
          color: P.void,
          fontWeight: 900,
          fontSize: 18,
          whiteSpace: 'nowrap',
        }}
      >
        {value}
      </span>
      <span
        style={{
          width: 20,
          height: 20,
          borderRadius: '50%',
          background: color,
          border: `3px solid ${P.void}`,
          boxShadow: `0 0 0 3px ${color}`,
        }}
      />
    </div>
  );
}

/**
 * 纯几何舞台（3400 × 2100，4 个相距 >420px 的独立视觉岛）：
 * - 零卡片外框：75%+ 纯黑留白，单镜头聚焦一个几何主体；
 * - 零点击内嵌门控数轴：就在回流弧口原地展开 -2 符号数轴，先量距零距离（数值幅度），
 *   再静默对照全额 -4（→ -6）与采纳 ¼（→ -3），最后才贴上「Gate 门控」名字；
 * - 事实边界诚实标注：线性等比层尺 + 断开的「未接入实测」探针口，不伪造准确率或训练崩溃红线。
 */
export function LoopWorld() {
  const pickLoop = (k: LoopChoice) => patch($.ui, { labLoops: k });
  const barY = (idx: number) => 540 - idx * 22;

  return (
    <Canvas
      w={3400}
      h={2100}
      view={[1600, 1000]}
      safe={[72, 48, 96, 48]}
      drift={false}
      style={{ background: P.void, color: P.ink }}
    >
      {/* =====================================================================
          岛 1（左上）：层条堆栈 + 回流圆弧 + 零点击原地门控数轴（无外框，浮于黑底）
         ===================================================================== */}
      <div id="zone_stack" style={at(140, 110, 1300, 760)}>
        {/* 顶部模型形态极简标题 */}
        <div style={{ ...at(60, -36, 620), textAlign: 'center', fontSize: 26, fontWeight: 850, color: P.muted, letterSpacing: 1, whiteSpace: 'nowrap' }}>
          {ui.stackTitle}
        </div>

        {/* 左侧极简段落标注 */}
        <div when={oneOf(ui.stackMode, ['loop1', 'loopArc', 'loop2', 'gateAnchor', 'gatePropose', 'gateFull', 'gateScale', 'gateLand', 'gateGood'])} enter="fade">
          <div style={{ ...at(0, 172, 164), textAlign: 'right', fontSize: 20, fontWeight: 750, color: P.muted, whiteSpace: 'nowrap' }}>
            后段输出层
          </div>
          <div style={{ ...at(0, 316, 164), textAlign: 'right', fontSize: 22, fontWeight: 900, color: P.coral, whiteSpace: 'nowrap' }}>
            共享循环层 ×2
          </div>
          <div style={{ ...at(0, 492, 164), textAlign: 'right', fontSize: 20, fontWeight: 750, color: P.muted, whiteSpace: 'nowrap' }}>
            前段编码层
          </div>
        </div>
        <div when={oneOf(ui.stackMode, ['normalStart', 'normalTop', 'bigger'])} style={{ ...at(0, 350, 164), textAlign: 'right', fontSize: 20, fontWeight: 750, color: P.muted, whiteSpace: 'nowrap' }}>
          逐层只过 1 遍 —
        </div>

        {/* 18 根基础层条（自底 0 到顶 17） */}
        {LAYER_INDICES.map((idx) => {
          const core = isCoreLayer(idx);
          const y = barY(idx);
          return (
            <div key={idx}>
              <div
                when={oneOf(ui.stackMode, ['normalStart', 'normalTop', 'bigger'])}
                style={{
                  ...at(180, y, 360, 13),
                  borderRadius: 6,
                  background: P.slateBright,
                }}
              />
              <div
                when={oneOf(ui.stackMode, ['loop1', 'loopArc', 'loop2', 'gateAnchor', 'gatePropose', 'gateFull', 'gateScale', 'gateLand', 'gateGood'])}
                style={{
                  ...at(180, y, 360, 13),
                  borderRadius: 6,
                  background: core ? P.coral : P.slate,
                  boxShadow: core ? '0 0 18px rgba(232,106,74,0.22)' : 'none',
                }}
              />
            </div>
          );
        })}

        {/* 巨无霸堆层模式（bigger）：往上额外再叠 8 根独立灰条 */}
        <div when={eq(ui.stackMode, 'bigger')} enter="rise" enterStagger={35}>
          {Array.from({ length: 8 }, (_, k) => (
            <div
              key={k}
              style={{
                ...at(160, 142 - k * 15, 400, 10),
                borderRadius: 5,
                background: P.slateBright,
                opacity: 0.85,
              }}
            />
          ))}
        </div>

        {/* 守恒运动胶囊（motion="probe"）：底 → 误判顶 → 中段 → 回流弧 → 修正顶 → 停驻弧口展开数轴 */}
        <div
          when={eq(ui.probePos, 'bottom')}
          motion="probe"
          style={{
            ...at(316, 578, 88, 44),
            borderRadius: 10,
            background: P.ink,
            color: P.void,
            fontSize: 26,
            fontWeight: 900,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            boxShadow: '0 8px 28px rgba(255,255,255,0.28)',
          }}
        >
          ?
        </div>
        <div
          when={eq(ui.probePos, 'topWrong')}
          motion="probe"
          style={{
            ...at(306, 98, 108, 48),
            borderRadius: 10,
            background: P.danger,
            color: P.void,
            fontSize: 26,
            fontWeight: 900,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          6 件 ✕
        </div>
        <div
          when={eq(ui.probePos, 'midPass1')}
          motion="probe"
          style={{
            ...at(302, 238, 116, 44),
            borderRadius: 10,
            background: P.amber,
            color: P.void,
            fontSize: 23,
            fontWeight: 900,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          第 1 遍 h₁
        </div>
        <div
          when={eq(ui.probePos, 'arcReturn')}
          motion="probe"
          style={{
            ...at(614, 336, 124, 44),
            borderRadius: 22,
            background: P.coral,
            color: P.ink,
            fontSize: 22,
            fontWeight: 900,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            boxShadow: '0 0 30px rgba(232,106,74,0.55)',
          }}
        >
          ↻ 回流重算
        </div>
        <div
          when={eq(ui.probePos, 'topRight')}
          motion="probe"
          style={{
            ...at(302, 96, 116, 48),
            borderRadius: 10,
            background: P.emerald,
            color: P.void,
            fontSize: 26,
            fontWeight: 900,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            boxShadow: '0 0 32px rgba(52,211,153,0.45)',
          }}
        >
          12 件 ✓
        </div>
        {/* 展开标量数轴时，胶囊留在回流口作为空间锚点，不断裂上下文 */}
        <div
          when={eq(ui.probePos, 'arcAnchor')}
          motion="probe"
          style={{
            ...at(626, 336, 98, 44),
            borderRadius: 22,
            background: P.skySoft,
            border: `2.5px solid ${P.sky}`,
            color: P.sky,
            fontSize: 20,
            fontWeight: 900,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          h 回流口
        </div>

        {/* 右侧半圆弧回流轨道 */}
        <div
          when={oneOf(ui.stackMode, ['loop1', 'loopArc', 'loop2', 'gateAnchor', 'gatePropose', 'gateFull', 'gateScale', 'gateLand', 'gateGood'])}
          enter="fade"
          style={{
            ...at(546, 254, 134, 208),
            borderTop: `4px dashed ${P.coral}`,
            borderRight: `4px dashed ${P.coral}`,
            borderBottom: `4px dashed ${P.coral}`,
            borderRadius: '0 104px 104px 0',
            boxSizing: 'border-box',
            pointerEvents: 'none',
          }}
        >
          <span style={{ position: 'absolute', left: -6, bottom: -16, fontSize: 24, fontWeight: 900, color: P.coral, lineHeight: 1 }}>
            ◀
          </span>
        </div>

        {/* 回流弧上的 Gate 门控阀门（只在操作看懂之后，最后一拍点亮命名！） */}
        <div
          when={eq(ui.stackMode, 'gateGood')}
          enter="zoom"
          enterEase="spring"
          style={{
            ...at(614, 334, 128, 48),
            borderRadius: 24,
            background: P.void,
            border: `3px solid ${P.emerald}`,
            color: P.emerald,
            fontSize: 21,
            fontWeight: 900,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            boxShadow: '0 0 24px rgba(52,211,153,0.35)',
          }}
        >
          Gate · ¼
        </div>

        {/* 底部具体推理题横条 */}
        <div
          style={{
            ...at(90, 646, 540, 56),
            borderRadius: 12,
            background: '#151923',
            border: `1.5px solid ${P.slate}`,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            fontSize: 23,
            fontWeight: 800,
            color: P.ink,
          }}
        >
          {RIDDLE}
        </div>

        {/* 右侧情境区 A：bigger 模式的显存爆表极简双横条 */}
        <div
          when={eq(ui.stackMode, 'bigger')}
          enter="rise"
          style={{ ...at(650, 210, 520, 260), display: 'flex', flexDirection: 'column', gap: 34 }}
        >
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 23, fontWeight: 850 }}>
              <span style={{ color: P.muted }}>模型权重体积</span>
              <span style={{ color: P.danger }}>✕ 随独立层数倍增</span>
            </div>
            <div style={{ height: 18, borderRadius: 9, background: P.slate, overflow: 'hidden' }}>
              <div enter="grow" enterMs={700} style={{ width: '96%', height: '100%', background: P.danger }} />
            </div>
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 23, fontWeight: 850 }}>
              <span style={{ color: P.muted }}>部署显存门槛</span>
              <span style={{ color: P.danger }}>单卡装不下</span>
            </div>
            <div style={{ height: 18, borderRadius: 9, background: P.slate, overflow: 'hidden' }}>
              <div enter="grow" enterMs={700} style={{ width: '88%', height: '100%', background: P.amber }} />
            </div>
          </div>
        </div>

        {/* 右侧情境区 B：教学输出倾向对照（标明教学路径，非真实模型单题实跑） */}
        <div
          when={oneOf(ui.stackMode, ['normalTop', 'loop1', 'loopArc', 'loop2'])}
          enter="fade"
          style={{ ...at(780, 224, 440, 260), display: 'flex', flexDirection: 'column', gap: 24 }}
        >
          <div style={{ fontSize: 20, fontWeight: 800, color: P.muted }}>
            输出读出倾向（教学示意 · 非实跑日志）
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
            <span style={{ width: 76, fontSize: 26, fontWeight: 900, color: P.muted }}>6 件</span>
            <div style={{ flex: 1, height: 22, borderRadius: 11, background: P.slate, overflow: 'hidden' }}>
              <div
                style={{
                  width: ui.p6Width,
                  height: '100%',
                  background: P.danger,
                  transition: 'width 650ms cubic-bezier(.22,1,.36,1)',
                }}
              />
            </div>
            <span style={{ width: 64, fontSize: 22, fontWeight: 850, color: P.muted, textAlign: 'right' }}>{ui.p6Text}</span>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
            <span style={{ width: 76, fontSize: 26, fontWeight: 900, color: P.emerald }}>12 件</span>
            <div style={{ flex: 1, height: 22, borderRadius: 11, background: P.slate, overflow: 'hidden' }}>
              <div
                style={{
                  width: ui.p12Width,
                  height: '100%',
                  background: P.emerald,
                  transition: 'width 650ms cubic-bezier(.22,1,.36,1)',
                }}
              />
            </div>
            <span style={{ width: 64, fontSize: 22, fontWeight: 850, color: P.emerald, textAlign: 'right' }}>{ui.p12Text}</span>
          </div>
          <div when={oneOf(ui.stackMode, ['loop1', 'loopArc', 'loop2'])} style={{ fontSize: 20, fontWeight: 800, color: P.coral }}>
            共享中段权重：始终 1.0× 不增
          </div>
        </div>

        {/* 右侧情境区 C（零点击原地展开）：−2 符号数轴把「数值幅度」和「Gate（门控）」演透！ */}
        <div
          id="gate_lens"
          when={oneOf(ui.stackMode, ['gateAnchor', 'gatePropose', 'gateFull', 'gateScale', 'gateLand', 'gateGood'])}
          enter="fade"
          style={{ ...at(758, 128, 530, 470), display: 'flex', flexDirection: 'column', justifyContent: 'space-between' }}
        >
          {/* 顶部读数：明确标量示意，直接报出当前距零距离（数值幅度） */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            <div style={{ fontSize: 16, fontWeight: 800, color: P.muted, letterSpacing: 0.6 }}>
              回流口展开 1 个示意数值（1 维标量教学示意）
            </div>
            <div style={{ fontSize: 26, fontWeight: 900, color: P.ink, lineHeight: 1.35 }}>
              {ui.gateHeading}
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 16, marginTop: 4 }}>
              <span style={{ fontSize: 20, fontWeight: 850, color: ui.gateMagTone }}>{ui.gateMagLabel}</span>
              <span when={neq(ui.gateDeltaLabel, '')} style={{ fontSize: 19, fontWeight: 800, color: P.coral }}>
                {ui.gateDeltaLabel}
              </span>
            </div>
          </div>

          {/* 纯几何符号数轴（-7 .. +2）：无外框，直接浮于黑底 */}
          <div style={{ position: 'relative', height: 170, width: '100%' }}>
            {/* 主横轴 */}
            <div style={{ position: 'absolute', left: 0, right: 0, top: '50%', height: 3, background: P.slateBright, borderRadius: 2 }} />
            {/* 零点锚线（止于横轴，绝不压住下方 0 字） */}
            <div style={{ position: 'absolute', left: gatePct(0), top: '20%', bottom: '44%', width: 2.5, background: P.ink, opacity: 0.7 }} />

            {/* 距零距离括尺（数值幅度 = 离 0 有几格） */}
            <div
              when={oneOf(ui.stackMode, ['gateAnchor', 'gatePropose', 'gateScale'])}
              style={{
                position: 'absolute',
                left: gatePct(GATE_START),
                width: gateSpanPct(GATE_START, 0),
                top: '18%',
                height: 16,
                borderTop: `2.5px solid ${P.sky}`,
                borderLeft: `2.5px solid ${P.sky}`,
                borderRight: `2.5px solid ${P.sky}`,
                display: 'flex',
                justifyContent: 'center',
              }}
            >
              <span style={{ fontSize: 15, fontWeight: 850, color: P.sky, marginTop: -24, whiteSpace: 'nowrap' }}>
                距零 2 格
              </span>
            </div>
            <div
              when={eq(ui.stackMode, 'gateFull')}
              style={{
                position: 'absolute',
                left: gatePct(GATE_FULL.next),
                width: gateSpanPct(GATE_FULL.next, 0),
                top: '18%',
                height: 16,
                borderTop: `2.5px solid ${P.coral}`,
                borderLeft: `2.5px solid ${P.coral}`,
                borderRight: `2.5px solid ${P.coral}`,
                display: 'flex',
                justifyContent: 'center',
              }}
            >
              <span style={{ fontSize: 15, fontWeight: 850, color: P.coral, marginTop: -24, whiteSpace: 'nowrap' }}>
                距零 6 格（3 倍！）
              </span>
            </div>
            <div
              when={oneOf(ui.stackMode, ['gateLand', 'gateGood'])}
              style={{
                position: 'absolute',
                left: gatePct(GATE_QUARTER.next),
                width: gateSpanPct(GATE_QUARTER.next, 0),
                top: '18%',
                height: 16,
                borderTop: `2.5px solid ${P.emerald}`,
                borderLeft: `2.5px solid ${P.emerald}`,
                borderRight: `2.5px solid ${P.emerald}`,
                display: 'flex',
                justifyContent: 'center',
              }}
            >
              <span style={{ fontSize: 15, fontWeight: 850, color: P.emerald, marginTop: -24, whiteSpace: 'nowrap' }}>
                距零 3 格（幅度 3）
              </span>
            </div>

            {/* 建议变化虚线：从 -2 向左伸出 4 格到 -6 */}
            <div
              when={oneOf(ui.stackMode, ['gatePropose', 'gateFull', 'gateScale', 'gateLand', 'gateGood'])}
              enter="wipe"
              style={{
                position: 'absolute',
                left: gatePct(GATE_FULL.next),
                width: gateSpanPct(GATE_FULL.next, GATE_START),
                top: 'calc(50% - 2px)',
                height: 0,
                borderTop: `4px dashed ${P.coral}`,
                zIndex: 2,
              }}
            />

            {/* 实际采纳实线段：只取 -4 的 1/4（-2 → -3，长度 1 格），贴上 Gate 标签 */}
            <div
              when={oneOf(ui.stackMode, ['gateScale', 'gateLand', 'gateGood'])}
              enter="grow"
              style={{
                position: 'absolute',
                left: gatePct(GATE_QUARTER.next),
                width: gateSpanPct(GATE_QUARTER.next, GATE_START),
                top: 'calc(50% - 3px)',
                height: 6,
                borderRadius: 3,
                background: P.emerald,
                zIndex: 3,
              }}
            >
              <span
                when={eq(ui.stackMode, 'gateGood')}
                enter="fade"
                style={{
                  position: 'absolute',
                  left: '50%',
                  top: 56,
                  transform: 'translateX(-50%)',
                  fontSize: 15,
                  fontWeight: 900,
                  color: P.emerald,
                  whiteSpace: 'nowrap',
                }}
              >
                ▲ Gate = ¼
              </span>
            </div>

            {/* 全额落点 -6 虚线轮廓（保留参照） */}
            <div
              when={oneOf(ui.stackMode, ['gateScale', 'gateLand', 'gateGood'])}
              style={{
                position: 'absolute',
                left: gatePct(GATE_FULL.next),
                top: '50%',
                transform: 'translate(-50%, -50%)',
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                gap: 6,
                zIndex: 2,
              }}
            >
              <span style={{ fontSize: 13, fontWeight: 750, color: P.muted, whiteSpace: 'nowrap' }}>全额 −6</span>
              <span style={{ width: 20, height: 20, borderRadius: '50%', border: `2.5px dashed ${P.coral}`, background: 'rgba(232,106,74,0.12)' }} />
            </div>

            {/* 刻度与数字 */}
            {GATE_TICKS.map((n) => (
              <div
                key={n}
                style={{
                  position: 'absolute',
                  left: gatePct(n),
                  top: '50%',
                  transform: 'translateX(-50%)',
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                }}
              >
                <div style={{ width: 2, height: n === 0 ? 18 : 10, background: n === 0 ? P.ink : P.muted, marginTop: n === 0 ? -9 : -5 }} />
                <span style={{ marginTop: 18, fontSize: 15, fontWeight: n === 0 ? 850 : 600, color: n === 0 ? P.ink : P.muted }}>
                  {n > 0 ? `+${n}` : String(n)}
                </span>
              </div>
            ))}

            {/* 同一动点在 -2 / -6 / -3 之间滑行 */}
            <div when={oneOf(ui.stackMode, ['gateAnchor', 'gatePropose', 'gateScale'])}>
              <ScalarDot value={GATE_START} tone="sky" />
            </div>
            <div when={eq(ui.stackMode, 'gateFull')}>
              <ScalarDot value={GATE_FULL.next} tone="coral" />
            </div>
            <div when={oneOf(ui.stackMode, ['gateLand', 'gateGood'])}>
              <ScalarDot value={GATE_QUARTER.next} tone="emerald" />
            </div>
          </div>

          {/* 底部极简纯排版收束（无卡片边框，无 Alert 外壳） */}
          <div style={{ minHeight: 74, display: 'flex', flexDirection: 'column', gap: 6 }}>
            <div when={eq(ui.stackMode, 'gateGood')} enter="fade" style={{ fontSize: 20, fontWeight: 900, color: P.emerald, lineHeight: 1.45 }}>
              Gate 只缩放「新建议变化 −4」，不去砍旧值 −2
            </div>
            <div when={eq(ui.stackMode, 'gateGood')} enter="fade" style={{ fontSize: 16, fontWeight: 700, color: P.muted, lineHeight: 1.45 }}>
              注：连门控后幅度也从 2 升到 3；标量步幅变小 ≠ 单独证明真实训练必稳
            </div>
          </div>
        </div>
      </div>

      {/* =====================================================================
          岛 2（右上）：消融位置剪影 + 显式长思维链 vs 潜空间循环
         ===================================================================== */}
      <div id="zone_latent" style={at(1940, 110, 1300, 760)}>
        <div style={{ ...at(0, 10, 1280, 320), display: 'flex', flexDirection: 'column', gap: 28 }}>
          <div style={{ fontSize: 26, fontWeight: 850, color: P.muted }}>
            消融结构：把循环放在哪一段？
          </div>
          <div style={{ display: 'flex', gap: 56, alignItems: 'flex-end' }}>
            {[
              { label: '循环前段', sub: '特征尚未成型', bands: [true, false, false], win: false },
              { label: '循环中段（主流采用）', sub: '前编码 → 中循环 → 后解码', bands: [false, true, false], win: true },
              { label: '全网从头循环', sub: '首尾耦合更难调稳', bands: [true, true, true], win: false },
            ].map((item, k) => (
              <div
                key={k}
                style={{
                  width: 340,
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  gap: 12,
                  opacity: item.win ? 1 : 0.52,
                }}
              >
                <div style={{ display: 'flex', flexDirection: 'column', gap: 6, width: 200 }}>
                  {[2, 1, 0].map((seg) => (
                    <div
                      key={seg}
                      style={{
                        height: seg === 1 ? 56 : 26,
                        borderRadius: 7,
                        background: item.bands[seg] ? P.coral : P.slateBright,
                        border: item.win && seg === 1 ? `2px solid ${P.amber}` : 'none',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        fontSize: 18,
                        fontWeight: 900,
                        color: P.ink,
                      }}
                    >
                      {item.bands[seg] ? '↻ 循环' : ''}
                    </div>
                  ))}
                </div>
                <span style={{ fontSize: 24, fontWeight: 900, color: item.win ? P.amber : P.ink }}>{item.label}</span>
                <span style={{ fontSize: 19, fontWeight: 700, color: item.win ? P.emerald : P.muted }}>{item.sub}</span>
              </div>
            ))}
          </div>
        </div>

        <div when={ui.showLatentCompare} enter="rise" style={{ ...at(0, 390, 1280, 340), display: 'flex', gap: 72 }}>
          <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: 16 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline' }}>
              <span style={{ fontSize: 25, fontWeight: 900, color: P.muted }}>显式思维链（吐字打草稿）</span>
              <span style={{ fontSize: 20, fontWeight: 800, color: P.danger }}>拉长输出序列</span>
            </div>
            <div enterStagger={110} style={{ display: 'flex', flexWrap: 'wrap', gap: 10 }}>
              {['step 1…', '3÷3=1…', '再算 1h…', '6×6…', '核对…', '→ 12'].map((t, i) => (
                <span
                  key={i}
                  enter="rise"
                  style={{
                    padding: '10px 16px',
                    borderRadius: 9,
                    background: i === 5 ? P.emeraldSoft : '#181d29',
                    border: `1.5px solid ${i === 5 ? P.emerald : P.slate}`,
                    fontSize: 21,
                    fontWeight: 800,
                    color: i === 5 ? P.emerald : P.muted,
                  }}
                >
                  {t}
                </span>
              ))}
            </div>
          </div>

          <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: 16 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline' }}>
              <span style={{ fontSize: 25, fontWeight: 900, color: P.coral }}>潜空间循环（单步多轮）</span>
              <span style={{ fontSize: 20, fontWeight: 800, color: P.emerald }}>连续向量更新 · 不额外吐草稿词</span>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 22, paddingTop: 12 }}>
              <div
                style={{
                  padding: '18px 26px',
                  borderRadius: 14,
                  background: P.coralSoft,
                  border: `2.5px solid ${P.coral}`,
                  fontSize: 23,
                  fontWeight: 900,
                  color: P.coral,
                  whiteSpace: 'nowrap',
                }}
              >
                隐向量 h 循环 ×2 ↻
              </div>
              <span style={{ fontSize: 30, color: P.muted }}>→</span>
              <div
                style={{
                  padding: '18px 26px',
                  borderRadius: 14,
                  background: P.emeraldSoft,
                  border: `2.5px solid ${P.emerald}`,
                  fontSize: 25,
                  fontWeight: 900,
                  color: P.emerald,
                  whiteSpace: 'nowrap',
                }}
              >
                经输出层解码
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* =====================================================================
          岛 3（左下）：一排 6 个词 + 词下圆点（固定 2 遍 vs 按词难度自适应遍数）
         ===================================================================== */}
      <div id="zone_adaptive" style={at(140, 1220, 1240, 720)}>
        <div style={{ ...at(0, 20, 1200), textAlign: 'center', fontSize: 28, fontWeight: 900, color: P.ink }}>
          <span when={eq(ui.dotMode, 'fixed')}>固定循环方案：每个词统一跑 2 遍（整齐并行）</span>
          <span when={eq(ui.dotMode, 'adaptive')}>自适应方向：简单词跑 1 遍，难词多跑几遍</span>
        </div>

        <div style={{ ...at(40, 150, 1140, 280), display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
          {MATH_WORDS.map((w, idx) => (
            <div key={idx} style={{ width: 164, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 22 }}>
              <div
                style={{
                  width: 152,
                  height: 108,
                  borderRadius: 16,
                  background: '#161b26',
                  border: `2.5px solid ${w.hard ? P.coral : P.slateBright}`,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  fontSize: 40,
                  fontWeight: 900,
                  color: P.ink,
                }}
              >
                {w.text}
              </div>

              <div when={eq(ui.dotMode, 'fixed')} style={{ display: 'flex', gap: 12, height: 32, alignItems: 'center' }}>
                {[0, 1].map((d) => (
                  <span key={d} style={{ width: 20, height: 20, borderRadius: '50%', background: P.coral }} />
                ))}
              </div>

              <div when={eq(ui.dotMode, 'adaptive')} enterStagger={60} style={{ display: 'flex', gap: 10, height: 32, alignItems: 'center' }}>
                {Array.from({ length: w.adaptive }, (_, d) => (
                  <span
                    key={d}
                    enter="zoom"
                    enterEase="spring"
                    style={{
                      width: 20,
                      height: 20,
                      borderRadius: '50%',
                      background: w.hard ? P.coral : P.emerald,
                    }}
                  />
                ))}
              </div>

              <span style={{ fontSize: 20, fontWeight: 800, color: w.hard ? P.coral : P.muted }}>
                <span when={eq(ui.dotMode, 'fixed')}>固定 2 遍</span>
                <span when={eq(ui.dotMode, 'adaptive')}>{w.hard ? `难词 · ${w.adaptive} 遍` : `简单 · ${w.adaptive} 遍`}</span>
              </span>
            </div>
          ))}
        </div>

        <div style={{ ...at(10, 490, 1220), textAlign: 'center', fontSize: 23, fontWeight: 800 }}>
          <span when={eq(ui.dotMode, 'fixed')} style={{ color: P.muted }}>
            代价：连「=」也陪跑两遍，但整批词步调一致，更容易吃满 GPU 并行
          </span>
          <span when={eq(ui.dotMode, 'adaptive')} style={{ color: P.amber }}>
            难点：不同词停机时间不一，快词要等慢词（批处理空泡），工程调度更复杂
          </span>
        </div>
      </div>

      {/* =====================================================================
          岛 4（右下）：严格线性同尺结构对比 + 断开的实测探针口
         ===================================================================== */}
      <div id="zone_lab" style={at(1940, 1220, 1300, 720)}>
        {/* 左半：结构层高对照（同一套权重循环 vs 独立堆高） */}
        <div style={{ ...at(0, 60, 520, 560), display: 'flex', alignItems: 'flex-end', justifyContent: 'space-around' }}>
          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 14 }}>
            <span style={{ fontSize: 19, fontWeight: 850, color: P.coral }}>共用 1 套中段权重</span>
            <div style={{ width: 128, display: 'flex', flexDirection: 'column', gap: 5 }}>
              <div style={{ height: 34, borderRadius: 6, background: P.slateBright }} />
              <div style={{ height: 76, borderRadius: 6, background: P.coral }} />
              <div style={{ height: 34, borderRadius: 6, background: P.slateBright }} />
            </div>
            <span style={{ fontSize: 23, fontWeight: 900, color: P.coral }}>共享循环块</span>
            <span style={{ fontSize: 18, color: P.emerald, fontWeight: 800 }}>权重 1×</span>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 14, opacity: 0.65 }}>
            <div style={{ width: 128, height: 240, borderRadius: 8, background: P.slate, border: `2px solid ${P.slateBright}` }} />
            <span style={{ fontSize: 22, fontWeight: 850, color: P.muted }}>独立堆层 2×</span>
            <span style={{ fontSize: 18, color: P.muted }}>多存一套权重</span>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 14, opacity: 0.5 }}>
            <div style={{ width: 128, height: 360, borderRadius: 8, background: P.slate, border: `2px solid ${P.slateBright}` }} />
            <span style={{ fontSize: 22, fontWeight: 850, color: P.muted }}>独立堆层 3×</span>
            <span style={{ fontSize: 18, color: P.danger }}>权重同步膨胀</span>
          </div>
        </div>

        {/* 右半：同一 48 层满格尺下的动静对比（绿色权重条纹丝不动 + 断开的硬件实测口） */}
        <div style={{ ...at(580, 60, 700, 570), display: 'flex', flexDirection: 'column', justifyContent: 'space-between' }}>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            <span style={{ fontSize: 28, fontWeight: 900, color: P.ink }}>切换循环圈数：谁变、谁不变？（同一 48 层尺）</span>
            <span style={{ fontSize: 19, color: P.muted }}>暂停也可点选下方档位，核对结构不变量与未测边界</span>
          </div>

          <div style={{ display: 'flex', gap: 16 }}>
            {(['1', '2', '4'] as const).map((k) => (
              <Button
                key={k}
                id={`loop_${k}`}
                color={k === '2' ? P.coral : P.amber}
                onClick={pickLoop(k)}
              >
                {LOOP_SPECS[k].label}
              </Button>
            ))}
          </div>

          {(['1', '2', '4'] as const).map((k) => {
            const spec = LOOP_SPECS[k];
            return (
              <div key={k} when={eq(ui.labLoops, k)} style={{ display: 'flex', flexDirection: 'column', gap: 24 }}>
                {/* 不变量：始终占 37.5%（18/48）纹丝不动 */}
                <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 21, fontWeight: 850 }}>
                    <span style={{ color: P.muted }}>模型基础权重（共享中段）</span>
                    <span style={{ color: P.emerald }}>{spec.weightsLabel}</span>
                  </div>
                  <div style={{ height: 24, borderRadius: 12, background: P.slate, overflow: 'hidden' }}>
                    <div motion="const_vram_bar" style={{ width: `${spec.weightsPct}%`, height: '100%', borderRadius: 12, background: P.emerald }} />
                  </div>
                </div>

                {/* 变量：严格按 (4 + r×10 + 4) / 48 线性伸长 */}
                <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 21, fontWeight: 850 }}>
                    <span style={{ color: P.muted }}>单步前向等效深度（{spec.callsLabel}）</span>
                    <span style={{ color: P.coral }}>{spec.depthLabel}</span>
                  </div>
                  <div style={{ height: 24, borderRadius: 12, background: P.slate, overflow: 'hidden' }}>
                    <div enter="grow" enterMs={550} style={{ width: `${spec.effectiveDepthPct}%`, height: '100%', borderRadius: 12, background: P.coral }} />
                  </div>
                </div>

                {/* 诚实边界：断开的实测探针口（绝不伪造准确率或延迟数字） */}
                <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 20, fontWeight: 850 }}>
                    <span style={{ color: P.muted }}>真实耗时与任务准确率</span>
                    <span style={{ color: P.amber }}>✕ 未接入实测（不保证单调上升）</span>
                  </div>
                  <div
                    style={{
                      height: 24,
                      borderRadius: 12,
                      border: `2px dashed ${P.faint}`,
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      fontSize: 13,
                      fontWeight: 750,
                      color: P.muted,
                    }}
                  >
                    — 硬件耗时 / KV 显存 / 基准得分取决于具体实现与实测 —
                  </div>
                </div>

                <div style={{ fontSize: 19, fontWeight: 750, color: P.ink, lineHeight: 1.45 }}>{spec.note}</div>
              </div>
            );
          })}
        </div>
      </div>

      {/* 极简右上角来源脚标 */}
      <div
        screen
        when={neq(ui.hudSource, '')}
        style={{
          position: 'absolute',
          right: 44,
          top: 24,
          fontSize: 16,
          fontWeight: 700,
          color: P.faint,
          pointerEvents: 'none',
        }}
      >
        {ui.hudSource}
      </div>
    </Canvas>
  );
}
