/**
 * Recurrent-Depth 纯几何四视角舞台（彻底去 PPT 化）：
 * - 零三栏文字卡片、零 PERSPECTIVE 页眉、零底部 Alert 框；
 * - 每一层都运行在真实的 <Canvas w={1280} h={800} drift={false}> 运动表面上，motion / enter 真实生效；
 * - 1. MechanismLayer：输入 → Prelude → 共享块 R_θ（+ 右侧回流弧 + 稳定 e 支路）→ Coda + 空词带，同一胶囊真实绕弧飞回；
 * - 2. CompareLayer：同一基线上三条裸露物理轨道（1 块循环 vs 3 块堆高 vs 1 块+长草稿词带），零卡片边框；
 * - 3. LimitsLayer：三场真实视觉实验取代三张 PPT 卡（90° 旋转反例+论文表 4 孤立点 / 断开的硬件未测探针口 / 连续数值针与读出分家）；
 * - 4. VerifyLayer：单一固定 domain={[0, 3]} BarChart（权重条跨档位像素宽度纹丝不动）+ 同源派生结论 + 断开的实测探针口。
 */
import { Canvas } from '@joplo-app/plugin-content';
import { $, eq, oneOf, type JNode } from '@joplo-app/kit';
import { SegmentedControl } from '@joplo-app/plugin-ui';
import { BarChart } from '@joplo-app/plugin-viz';
import {
  COLORS as C,
  ITER_NOTES,
  LATENT_NEEDLES_PASS1,
  LATENT_NEEDLES_PASS2,
  PAPER_SHORT,
  ROT_STATES,
  TABLE4_OBS,
} from './data.ts';

const ui = $.ui;
const at = (x: number, y: number, w?: number, h?: number) => ({
  position: 'absolute' as const,
  left: x,
  top: y,
  ...(w !== undefined ? { width: w } : {}),
  ...(h !== undefined ? { height: h } : {}),
});

function Probe({
  x,
  y,
  label,
  tone,
}: {
  x: number;
  y: number;
  label: string;
  tone: 'sky' | 'coral' | 'emerald';
}): JNode {
  const color = tone === 'coral' ? C.coral : tone === 'emerald' ? C.emerald : C.sky;
  const bg = tone === 'coral' ? C.coralSoft : tone === 'emerald' ? C.emeraldSoft : C.skySoft;
  return (
    <div
      motion="state_probe"
      style={{
        ...at(x, y, 108, 42),
        borderRadius: 999,
        background: bg,
        border: `2.5px solid ${color}`,
        color: C.ink,
        fontSize: 17,
        fontWeight: 900,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        boxShadow: `0 0 22px ${bg}`,
        zIndex: 4,
      }}
    >
      {label}
    </div>
  );
}

/** 视角 1：共享块物理回流（纯黑留白 + 真实 FLIP 轨迹 + 固定权重锚点 + 空输出词带） */
export function MechanismLayer(): JNode {
  return (
    <Canvas w={1280} h={800} drift={false} style={{ background: C.bg, color: C.ink }}>
      {/* 极简顶部单行题目（无页眉编号、无 Badge 堆砌） */}
      <div style={{ ...at(64, 58, 920), fontSize: 28, fontWeight: 850, color: C.ink }}>
        {ui.mechHeadline}
      </div>
      <div style={{ ...at(960, 66, 260), textAlign: 'right', fontSize: 14, fontWeight: 700, color: C.muted }}>
        {ui.mechScope}
      </div>

      {/* 输入端 */}
      <div id="input_x" style={{ ...at(72, 336, 118, 72), display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', borderRadius: 12, background: '#151b27', border: `1.5px solid ${C.slateBright}` }}>
        <span style={{ fontSize: 12, color: C.muted, fontWeight: 700 }}>INPUT</span>
        <span style={{ fontSize: 18, fontWeight: 850 }}>输入 x</span>
      </div>

      {/* Prelude（单次前段编码） */}
      <div id="stage_prelude" style={{ ...at(246, 272, 92, 200), borderRadius: 12, background: '#1a2232', border: `1.5px solid ${C.slateBright}`, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 8 }}>
        <span style={{ fontSize: 12, color: C.muted, fontWeight: 800 }}>PRELUDE</span>
        <span style={{ fontSize: 17, fontWeight: 850 }}>前段</span>
        <span style={{ fontSize: 13, color: C.muted }}>1 次</span>
      </div>

      {/* Geiping 架构细节：稳定输入编码支路 e（细线直通共享块，仅在进入共享机制时浮现） */}
      <div
        when={ui.showShared}
        enter="fade"
        style={{
          ...at(338, 444, 108, 22),
          borderBottom: `2px dashed ${C.sky}`,
          display: 'flex',
          alignItems: 'flex-end',
          justifyContent: 'center',
          paddingBottom: 3,
          fontSize: 12,
          fontWeight: 800,
          color: C.sky,
        }}
      >
        输入参照 e →
      </div>

      {/* 核心块 / 共享块 R_θ：6 根纯粹水平层条，无大框卡片外壳 */}
      <div id="block_shared" style={{ ...at(446, 232, 310, 276), display: 'flex', flexDirection: 'column', justifyContent: 'center', gap: 14 }}>
        {/* 锁定权重锚点（仅在区分参数/状态后出现，此后纹丝不动） */}
        <div
          id="param_lock"
          when={ui.showShared}
          enter="fade"
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            paddingBottom: 8,
            borderBottom: `2px solid ${C.emerald}`,
            fontSize: 16,
            fontWeight: 900,
            color: C.emerald,
          }}
        >
          <span>权重 θ · 1× 锁定</span>
          <span style={{ color: C.ink }}>{ui.callLabel}</span>
        </div>

        {/* 6 根纯几何层条 */}
        {[0, 1, 2, 3, 4, 5].map((i) => (
          <div
            key={i}
            style={{
              height: 16,
              borderRadius: 8,
              background: C.slateBright,
            }}
            when={eq(ui.showShared, false)}
          />
        ))}
        {[0, 1, 2, 3, 4, 5].map((i) => (
          <div
            key={`s_${i}`}
            when={eq(ui.showShared, true)}
            style={{
              height: 16,
              borderRadius: 8,
              background: i % 2 === 0 ? C.coral : 'rgba(249, 115, 22, 0.62)',
              boxShadow: '0 0 14px rgba(249, 115, 22, 0.22)',
            }}
          />
        ))}

        <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 15, fontWeight: 800, color: C.muted, paddingTop: 4 }}>
          <span>{ui.blockCaption}</span>
          <span when={ui.showShared} style={{ color: C.coral }}>同一组参数</span>
        </div>
      </div>

      {/* 右侧真实半圆回流弧 + 逐轮累积的调用刻痕 ① ② ③ */}
      <div
        id="return_arc"
        when={ui.showArc}
        enter="fade"
        style={{
          ...at(520, 502, 236, 98),
          borderLeft: `3.5px dashed ${C.coral}`,
          borderBottom: `3.5px dashed ${C.coral}`,
          borderRight: `3.5px dashed ${C.coral}`,
          borderRadius: '0 0 96px 96px',
          boxSizing: 'border-box',
          pointerEvents: 'none',
        }}
      >
        <span style={{ position: 'absolute', left: -11, top: -8, fontSize: 20, fontWeight: 900, color: C.coral }}>▲</span>
      </div>

      {/* 调用刻痕（每真实穿过一次，原地多添一道刻痕） */}
      <div style={{ ...at(556, 616, 180), display: 'flex', justifyContent: 'center', gap: 12 }}>
        <span when={oneOf(ui.callCount, ['1', '2', '3'])} enter="zoom" enterEase="spring" style={{ padding: '4px 12px', borderRadius: 999, background: C.coralSoft, border: `1.5px solid ${C.coral}`, color: C.coral, fontSize: 15, fontWeight: 900 }}>①</span>
        <span when={oneOf(ui.callCount, ['2', '3'])} enter="zoom" enterEase="spring" style={{ padding: '4px 12px', borderRadius: 999, background: C.coralSoft, border: `1.5px solid ${C.coral}`, color: C.coral, fontSize: 15, fontWeight: 900 }}>②</span>
        <span when={eq(ui.callCount, '3')} enter="zoom" enterEase="spring" style={{ padding: '4px 12px', borderRadius: 999, background: C.emeraldSoft, border: `1.5px solid ${C.emerald}`, color: C.emerald, fontSize: 15, fontWeight: 900 }}>③</span>
      </div>

      {/* Coda（后段输出层） */}
      <div id="stage_coda" style={{ ...at(876, 272, 92, 200), borderRadius: 12, background: '#1a2232', border: `1.5px solid ${C.slateBright}`, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 8 }}>
        <span style={{ fontSize: 12, color: C.muted, fontWeight: 800 }}>CODA</span>
        <span style={{ fontSize: 17, fontWeight: 850 }}>后段</span>
        <span style={{ fontSize: 13, color: C.muted }}>读出</span>
      </div>

      {/* 出口词带：循环未结束前明确留空，证明内部循环 ≠ 吐词 */}
      <div id="output_strip" style={{ ...at(1022, 318, 190, 108), display: 'flex', flexDirection: 'column', justifyContent: 'center', gap: 10 }}>
        <span style={{ fontSize: 13, fontWeight: 800, color: C.muted }}>输出词带（单步）</span>
        <div when={eq(ui.outputReady, false)} style={{ height: 48, borderRadius: 10, border: `2px dashed ${C.slateBright}`, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 15, fontWeight: 750, color: C.muted }}>
          [ 尚未读出 ]
        </div>
        <div when={eq(ui.outputReady, true)} enter="zoom" enterEase="spring" style={{ height: 48, borderRadius: 10, background: C.emeraldSoft, border: `2px solid ${C.emerald}`, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 16, fontWeight: 900, color: C.emerald }}>
          输出 1 个 token ✓
        </div>
      </div>

      {/* 守恒运动胶囊（同一 motion="state_probe" 在真实空间位置间飞移！） */}
      <div when={eq(ui.probeAt, 'entry')}><Probe x={346} y={352} label="s₀" tone="sky" /></div>
      <div when={eq(ui.probeAt, 'pass1')}><Probe x={756} y={352} label="s₁ (t=1)" tone="coral" /></div>
      <div when={eq(ui.probeAt, 'arc')}><Probe x={584} y={554} label="↻ 回流" tone="coral" /></div>
      <div when={eq(ui.probeAt, 'pass2')}><Probe x={756} y={352} label="s₂ (t=2)" tone="coral" /></div>
      <div when={eq(ui.probeAt, 'exit')}><Probe x={756} y={352} label="s₃ → 出" tone="emerald" /></div>
      <div when={eq(ui.probeAt, 'baselineOut')}><Probe x={756} y={352} label="单次通过" tone="sky" /></div>

      {/* 底部极简纯排版问题句（仅第 2 拍后出现，无边框卡片） */}
      <div id="compute_tension" when={ui.showTension} enter="fade" style={{ ...at(64, 680, 1152), fontSize: 18, fontWeight: 750, color: C.slateText, textAlign: 'center' }}>
        {ui.mechFoot}
      </div>
    </Canvas>
  );
}

/** 视角 2：同一基线上的三条裸露物理轨道（彻底删除 3 列 PPT 卡片墙与表格行！） */
export function CompareLayer(): JNode {
  return (
    <Canvas w={1280} h={800} drift={false} style={{ background: C.bg, color: C.ink }}>
      <div style={{ ...at(64, 58, 920), fontSize: 28, fontWeight: 850, color: C.ink }}>
        同一输入 x 想多算 3 步：三种物理结构分别多付出了什么？
      </div>
      <div style={{ ...at(960, 66, 260), textAlign: 'right', fontSize: 14, fontWeight: 700, color: C.muted }}>
        结构对照 · 非实测耗时
      </div>

      {/* 共同基准水平线 */}
      <div style={{ ...at(64, 540, 1152, 2), background: C.slate }} />

      {/* 轨道 A（左）：1 块共享循环 ×3 */}
      <div id="path_recurrent" style={{ ...at(84, 150, 310, 520) }}>
        {/* 输出 1 词 */}
        <div style={{ ...at(98, 224, 114, 34), borderRadius: 8, background: C.emeraldSoft, border: `1.5px solid ${C.emerald}`, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 14, fontWeight: 850, color: C.emerald }}>
          输出 1 词
        </div>
        {/* 仅 1 块核心层 + 3 道回流刻痕 */}
        <div style={{ ...at(56, 286, 198, 86), borderRadius: 12, background: C.coralSoft, border: `2.5px solid ${C.coral}`, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 4 }}>
          <span style={{ fontSize: 18, fontWeight: 900, color: C.ink }}>R_θ（唯一权重）</span>
          <span style={{ fontSize: 14, fontWeight: 850, color: C.coral }}>↺ ① ② ③</span>
        </div>
        <div style={{ ...at(0, 412, 310), textAlign: 'center', fontSize: 22, fontWeight: 900, color: C.emerald }}>A · 共享循环</div>
        <div style={{ ...at(0, 448, 310), display: 'flex', justifyContent: 'center', gap: 16, fontSize: 15, fontWeight: 800 }}>
          <span style={{ color: C.emerald }}>权重 1×</span>
          <span style={{ color: C.coral }}>内部步 3×</span>
          <span style={{ color: C.muted }}>草稿词 0</span>
        </div>
      </div>

      {/* 轨道 B（中）：3 块物理堆叠的独立层（视觉高度直接是 A 的 3 倍！） */}
      <div id="path_stack" style={{ ...at(478, 150, 310, 520) }}>
        <div style={{ ...at(98, 36, 114, 34), borderRadius: 8, background: C.emeraldSoft, border: `1.5px solid ${C.emerald}`, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 14, fontWeight: 850, color: C.emerald }}>
          输出 1 词
        </div>
        <div style={{ ...at(56, 94, 198, 278), display: 'flex', flexDirection: 'column', justifyContent: 'space-between', gap: 10 }}>
          {['L3 · 独立权重 θ₃', 'L2 · 独立权重 θ₂', 'L1 · 独立权重 θ₁'].map((name) => (
            <div key={name} style={{ flex: 1, borderRadius: 12, background: '#1c2434', border: `2px solid ${C.amber}`, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 16, fontWeight: 850, color: C.ink }}>
              {name}
            </div>
          ))}
        </div>
        <div style={{ ...at(0, 412, 310), textAlign: 'center', fontSize: 22, fontWeight: 900, color: C.amber }}>B · 堆叠独立层</div>
        <div style={{ ...at(0, 448, 310), display: 'flex', justifyContent: 'center', gap: 16, fontSize: 15, fontWeight: 800 }}>
          <span style={{ color: C.amber }}>权重 3×</span>
          <span style={{ color: C.coral }}>内部步 3×</span>
          <span style={{ color: C.muted }}>草稿词 0</span>
        </div>
      </div>

      {/* 轨道 C（右，Step 1 安静留白，Step 2 浮现）：1 块单次 + 长长的显式草稿词带 */}
      <div id="path_cot" when={eq(ui.showCot, true)} enter="rise" style={{ ...at(864, 150, 360, 520) }}>
        {/* 拉长的可见草稿词序列 */}
        <div enterStagger={90} style={{ ...at(12, 166, 336, 92), display: 'flex', flexWrap: 'wrap', gap: 8, alignContent: 'flex-end', justifyContent: 'center' }}>
          {['草稿 1', '草稿 2', '草稿 3', '草稿 4', '→ 答案'].map((tok, i) => (
            <span
              key={tok}
              enter="rise"
              style={{
                padding: '6px 12px',
                borderRadius: 8,
                background: i === 4 ? C.emeraldSoft : C.skySoft,
                border: `1.5px solid ${i === 4 ? C.emerald : C.sky}`,
                color: i === 4 ? C.emerald : C.sky,
                fontSize: 14,
                fontWeight: 850,
              }}
            >
              {tok}
            </span>
          ))}
        </div>
        {/* 同样只有 1 块核心层，单步内部深度 1× */}
        <div style={{ ...at(81, 286, 198, 86), borderRadius: 12, background: '#1c2434', border: `2px solid ${C.sky}`, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 4 }}>
          <span style={{ fontSize: 18, fontWeight: 900, color: C.ink }}>1 块（单次通过）</span>
          <span style={{ fontSize: 14, fontWeight: 750, color: C.sky }}>每吐一词过 1 遍</span>
        </div>
        <div style={{ ...at(0, 412, 360), textAlign: 'center', fontSize: 22, fontWeight: 900, color: C.sky }}>C · 显式草稿词 (CoT)</div>
        <div style={{ ...at(0, 448, 360), display: 'flex', justifyContent: 'center', gap: 16, fontSize: 15, fontWeight: 800 }}>
          <span style={{ color: C.emerald }}>权重 1×</span>
          <span style={{ color: C.muted }}>内部步 1×</span>
          <span style={{ color: C.sky }}>草稿词 +N</span>
        </div>
      </div>

      {/* 底部一句纯排版收束 */}
      <div id="compare_takeaway" style={{ ...at(64, 676, 1152), textAlign: 'center', fontSize: 18, fontWeight: 750, color: C.slateText }}>
        <span when={eq(ui.showCot, false)}>同样 3× 内部深度：A 用 1 套权重，B 要存 3 套独立权重。</span>
        <span when={eq(ui.showCot, true)}>权重规模（B）、单步内部深度（A）、额外草稿词数（C）是三个独立旋钮，可各自组合。</span>
      </div>
    </Canvas>
  );
}

/**
 * 视角 3：三场真实视觉实验取代三栏 PPT 卡片墙！
 * - Beat 1-3（nonMono）：90° 旋转玩具反例（距离 2 → 1.41 → 0 → 又拉远回 1.41！）+ Geiping 表 4 两个不连线的孤立实测点；
 * - Beat 4（unmeasured）：断开的硬件测量探针口（明确标出哪些结构可数、哪些缺失测量）；
 * - Beat 5（latentReadout）：5 根带符号连续数值针 + 独立 Coda 读出头（空间分家，证明隐状态不是可读句子）。
 */
export function LimitsLayer(): JNode {
  return (
    <Canvas w={1280} h={800} drift={false} style={{ background: C.bg, color: C.ink }}>
      <div style={{ ...at(64, 58, 920), fontSize: 28, fontWeight: 850, color: C.ink }}>
        {ui.limitTitle}
      </div>
      <div style={{ ...at(960, 66, 260), textAlign: 'right', fontSize: 14, fontWeight: 700, color: C.amber }}>
        {ui.limitTag}
      </div>

      {/* 实验 1：非单调性（左：90° 旋转逻辑反例真实运行；右：Geiping 表 4 两孤立观测点，不连假曲线） */}
      <div id="limit_nonmono" when={eq(ui.limitMode, 'nonmono')} enter="fade" style={{ ...at(64, 150, 1152, 520) }}>
        {/* 左半：2D 旋转平面 */}
        <div style={{ ...at(20, 10, 500, 480) }}>
          <div style={{ fontSize: 18, fontWeight: 850, color: C.muted, marginBottom: 8 }}>
            逻辑反例：同一算子「每次顺时针转 90°」（玩具演示）
          </div>
          <div style={{ position: 'relative', width: 300, height: 300, margin: '24px 0 0 60px' }}>
            {/* 圆轨与十字轴（右端止于目标圆处，绝不穿过右侧「目标 (1,0)」文字） */}
            <div style={{ position: 'absolute', left: 70, top: 70, width: 160, height: 160, borderRadius: '50%', border: `2px dashed ${C.slateBright}` }} />
            <div style={{ position: 'absolute', left: 20, width: 224, top: 150, height: 1.5, background: C.slate }} />
            <div style={{ position: 'absolute', top: 20, bottom: 20, left: 150, width: 1.5, background: C.slate }} />
            {/* 固定目标点 (1, 0) */}
            <div style={{ position: 'absolute', left: 230, top: 150, transform: 'translate(-50%, -50%)', width: 28, height: 28, borderRadius: '50%', border: `3px solid ${C.emerald}`, background: C.emeraldSoft }} />
            <span style={{ position: 'absolute', left: 252, top: 140, fontSize: 14, fontWeight: 850, color: C.emerald, whiteSpace: 'nowrap' }}>目标 (1,0)</span>

            {/* 守恒旋转点（motion="rot_dot" 沿 4 象限真位移） */}
            {(['r0', 'r1', 'r2', 'r3'] as const).map((k) => {
              const st = ROT_STATES[k];
              const col = st.tone === 'emerald' ? C.emerald : st.tone === 'danger' ? C.danger : C.sky;
              return (
                <div
                  key={k}
                  when={eq(ui.rotStep, k)}
                  motion="rot_dot"
                  style={{
                    position: 'absolute',
                    left: st.x,
                    top: st.y,
                    transform: 'translate(-50%, -50%)',
                    width: 22,
                    height: 22,
                    borderRadius: '50%',
                    background: col,
                    boxShadow: `0 0 18px ${col}`,
                    zIndex: 3,
                  }}
                />
              );
            })}
          </div>
          {/* 当前读数（同源映射，零文字卡片） */}
          {(['r0', 'r1', 'r2', 'r3'] as const).map((k) => {
            const st = ROT_STATES[k];
            const col = st.tone === 'emerald' ? C.emerald : st.tone === 'danger' ? C.danger : C.sky;
            return (
              <div key={`read_${k}`} when={eq(ui.rotStep, k)} style={{ marginTop: 22, marginLeft: 60, display: 'flex', gap: 24, fontSize: 19, fontWeight: 900 }}>
                <span style={{ color: C.muted }}>调用：{st.calls}</span>
                <span style={{ color: C.ink }}>坐标 {st.coord}</span>
                <span style={{ color: col }}>距目标：{st.dist}</span>
              </div>
            );
          })}
        </div>

        {/* 右半：Geiping 表 4 真实孤立观测点（明确不画连线！） */}
        <div style={{ ...at(610, 10, 520, 480) }}>
          <div style={{ fontSize: 18, fontWeight: 850, color: C.muted }}>
            论文实测观测：Geiping 表 4（180B 早期检查点 · WinoGrande）
          </div>
          <div style={{ position: 'relative', height: 260, marginTop: 32, borderLeft: `2px solid ${C.slateBright}`, borderBottom: `2px solid ${C.slateBright}` }}>
            {/* 纵轴刻度 */}
            <span style={{ position: 'absolute', left: -52, top: 48, fontSize: 13, color: C.muted }}>54%</span>
            <span style={{ position: 'absolute', left: -52, top: 108, fontSize: 13, color: C.muted }}>53%</span>
            <span style={{ position: 'absolute', left: -52, top: 168, fontSize: 13, color: C.muted }}>52%</span>
            {/* 两个孤立观测点（绝不连假曲线！） */}
            {TABLE4_OBS.map((pt, i) => (
              <div
                key={pt.r}
                style={{
                  position: 'absolute',
                  left: i === 0 ? 120 : 350,
                  top: pt.yPx,
                  transform: 'translateX(-50%)',
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  gap: 8,
                }}
              >
                <span style={{ fontSize: 18, fontWeight: 900, color: i === 0 ? C.sky : C.amber }}>{pt.acc}%</span>
                <span style={{ width: 18, height: 18, borderRadius: '50%', background: i === 0 ? C.sky : C.amber }} />
              </div>
            ))}
            {/* X 轴标签紧贴底轴下方，绝不与底注碰撞 */}
            {TABLE4_OBS.map((pt, i) => (
              <span
                key={`x_${pt.r}`}
                style={{
                  position: 'absolute',
                  left: i === 0 ? 120 : 350,
                  bottom: -32,
                  transform: 'translateX(-50%)',
                  fontSize: 15,
                  fontWeight: 850,
                  color: C.ink,
                  whiteSpace: 'nowrap',
                }}
              >
                {pt.r}
              </span>
            ))}
            {/* 中间空白显式标明不插值 */}
            <div style={{ position: 'absolute', left: 155, top: 86, width: 170, textAlign: 'center', fontSize: 13, fontWeight: 750, color: C.muted, whiteSpace: 'pre-line' }}>
              {'中间轮次未在此表给出\n不画连线、不外推趋势'}
            </div>
          </div>
          <div style={{ marginTop: 58, fontSize: 17, fontWeight: 800, color: C.amber }}>
            多算一次 ≠ 必然更准（逻辑反例与论文观测均支持此边界）
          </div>
        </div>
      </div>

      {/* 实验 2：没实测不画假曲线（三条裸露观测轨：2 条结构已知 + 1 条物理断开的实测探针口） */}
      <div id="limit_unmeasured" when={eq(ui.limitMode, 'unmeasured')} enter="fade" style={{ ...at(120, 175, 1040, 440), display: 'flex', flexDirection: 'column', justifyContent: 'space-between' }}>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 21, fontWeight: 850 }}>
            <span style={{ color: C.ink }}>① 共享块权重参数 |θ|</span>
            <span style={{ color: C.emerald }}>结构确定：1× 不变</span>
          </div>
          <div style={{ height: 26, borderRadius: 13, background: C.slate, overflow: 'hidden' }}>
            <div style={{ width: '33.3%', height: '100%', background: C.emerald, borderRadius: 13 }} />
          </div>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 21, fontWeight: 850 }}>
            <span style={{ color: C.ink }}>② 单步循环调用次数 r</span>
            <span style={{ color: C.coral }}>结构计数：1 → 2 → 3 次</span>
          </div>
          <div style={{ height: 26, borderRadius: 13, background: C.slate, overflow: 'hidden' }}>
            <div enter="grow" enterMs={600} style={{ width: '100%', height: '100%', background: C.coral, borderRadius: 13 }} />
          </div>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 21, fontWeight: 850 }}>
            <span style={{ color: C.ink }}>③ 端到端延迟 (ms) · KV Cache 显存 · 吞吐曲线</span>
            <span style={{ color: C.amber }}>✕ 探针未接入（本机未测）</span>
          </div>
          {/* 断开的物理探针口：绝不画虚线假曲线！ */}
          <div style={{ display: 'flex', alignItems: 'center', gap: 18, height: 42 }}>
            <div style={{ flex: 1, height: 3, background: C.slateBright }} />
            <span style={{ padding: '6px 18px', borderRadius: 999, border: `2px dashed ${C.amber}`, color: C.amber, fontSize: 16, fontWeight: 900 }}>
              ✕ 未采集硬件实测，拒绝绘制曲线
            </span>
            <div style={{ flex: 1, height: 3, background: C.slateBright }} />
          </div>
        </div>
      </div>

      {/* 实验 3：隐状态 ≠ 可读草稿词（左：连续带符号数值针；中：Coda 读出头；右：单步符号输出） */}
      <div id="limit_latent" when={eq(ui.limitMode, 'latent')} enter="fade" style={{ ...at(80, 175, 1120, 440), display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 40 }}>
        {/* 左：5 根连续带符号数值针（无任何自然语言独白！） */}
        <div style={{ width: 470, display: 'flex', flexDirection: 'column', gap: 18 }}>
          <div style={{ fontSize: 19, fontWeight: 850, color: C.sky }}>
            共享块内部的隐状态 h（连续数值向量示意）
          </div>
          {(LATENT_NEEDLES_PASS1).map((n, idx) => {
            const p2 = LATENT_NEEDLES_PASS2[idx]!;
            return (
              <div key={n.label} style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
                <span style={{ width: 48, fontSize: 15, fontWeight: 800, color: C.muted }}>{n.label}</span>
                <div style={{ flex: 1, height: 18, borderRadius: 9, background: C.slate, position: 'relative', overflow: 'hidden' }}>
                  <div
                    when={eq(ui.latentTick, '1')}
                    style={{ width: `${n.pct}%`, height: '100%', background: n.sign === '+' ? C.sky : C.coral, borderRadius: 9 }}
                  />
                  <div
                    when={eq(ui.latentTick, '2')}
                    style={{ width: `${p2.pct}%`, height: '100%', background: p2.sign === '+' ? C.sky : C.coral, borderRadius: 9 }}
                  />
                </div>
                <span when={eq(ui.latentTick, '1')} style={{ width: 56, textAlign: 'right', fontSize: 15, fontWeight: 850, color: C.ink }}>
                  {n.sign}{Math.abs(n.val).toFixed(2)}
                </span>
                <span when={eq(ui.latentTick, '2')} style={{ width: 56, textAlign: 'right', fontSize: 15, fontWeight: 850, color: C.ink }}>
                  {p2.sign}{Math.abs(p2.val).toFixed(2)}
                </span>
              </div>
            );
          })}
          <div style={{ fontSize: 15, color: C.muted }}>
            每循环一圈改变的是连续数值，不是“模型在心里写了一句中文草稿”
          </div>
        </div>

        {/* 中：独立的 Coda 读出边界 */}
        <div style={{ width: 150, height: 220, borderRadius: 14, border: `2px solid ${C.slateBright}`, background: '#171f2e', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 10 }}>
          <span style={{ fontSize: 13, fontWeight: 800, color: C.muted }}>CODA</span>
          <span style={{ fontSize: 20, fontWeight: 900 }}>读出头</span>
          <span style={{ fontSize: 13, color: C.muted }}>循环结束后</span>
        </div>

        {/* 右：输出词带（循环中留空，读出后才出现符号） */}
        <div style={{ width: 320, display: 'flex', flexDirection: 'column', gap: 16 }}>
          <div style={{ fontSize: 19, fontWeight: 850, color: C.emerald }}>外部可读输出词带</div>
          <div when={eq(ui.latentTick, '1')} style={{ height: 68, borderRadius: 12, border: `2px dashed ${C.slateBright}`, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 17, fontWeight: 800, color: C.muted }}>
            循环中：[ 无可读文字 ]
          </div>
          <div when={eq(ui.latentTick, '2')} enter="zoom" enterEase="spring" style={{ height: 68, borderRadius: 12, background: C.emeraldSoft, border: `2px solid ${C.emerald}`, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 19, fontWeight: 900, color: C.emerald }}>
            读出 1 个词元 → 才可见文字
          </div>
          <div style={{ fontSize: 15, color: C.muted }}>
            不同内部向量也可经同一读出头映射到相同输出词
          </div>
        </div>
      </div>

      {/* 极简底部出处（纯文字，无黄框） */}
      <div style={{ ...at(64, 686, 1152), textAlign: 'center', fontSize: 14, color: C.muted }}>
        {PAPER_SHORT} · 完整范围与未覆盖项见底栏「来源与证据」
      </div>
    </Canvas>
  );
}

/** 视角 4：固定 domain={[0, 3]} 结构核对实验（权重条像素长度跨 r=1/2/3 纹丝不动！） */
export function VerifyLayer(): JNode {
  return (
    <Canvas w={1280} h={800} drift={false} style={{ background: C.bg, color: C.ink }}>
      <div style={{ ...at(64, 58, 840), fontSize: 28, fontWeight: 850, color: C.ink }}>
        把共享块调用从 r = 2 提到 r = 3，会多出权重吗？
      </div>
      <div style={{ ...at(910, 56, 306), display: 'flex', justifyContent: 'flex-end' }}>
        <SegmentedControl
          id="lab_r"
          value={ui.labRStr}
          data={[
            { value: '1', label: 'r = 1' },
            { value: '2', label: 'r = 2' },
            { value: '3', label: 'r = 3' },
          ]}
        />
      </div>

      {/* 同一固定尺度 domain={[0, 3]}：绿色权重条在 r=1/2/3 下始终严格占 33.3%，绝不缩水！ */}
      <div id="verify_bars" style={{ ...at(64, 152, 1152, 340) }}>
        {(['1', '2', '3'] as const).map((k) => {
          const r = Number(k);
          return (
            <div key={k} when={eq(ui.labRStr, k)}>
              <BarChart
                id={`lab_chart_${k}`}
                title={`固定共同尺度 [0, 3×]：当前 r = ${r}（结构计数示意）`}
                dataKey="axis"
                orientation="horizontal"
                domain={[0, 3]}
                unit="×"
                series={[{ name: 'scale', label: '相对基线倍数', color: 'orange' }]}
                data={[
                  { id: `lab_param_${k}`, axis: '共享块权重参数 |θ|', scale: 1, color: 'emerald', locked: true, lockedLabel: 'LOCKED · 1× 不变' },
                  { id: `lab_depth_${k}`, axis: '共享块计算调用次数 r', scale: r, color: 'orange' },
                ]}
              />
            </div>
          );
        })}
      </div>

      {/* 断开的硬件实测探针（紧挨图表下方，纯排版无 Alert 框） */}
      <div style={{ ...at(64, 504, 1152, 48), display: 'flex', alignItems: 'center', gap: 16 }}>
        <span style={{ fontSize: 16, fontWeight: 850, color: C.muted, whiteSpace: 'nowrap' }}>真实耗时与任务收益</span>
        <div style={{ flex: 1, height: 2, background: C.slateBright }} />
        <span style={{ fontSize: 15, fontWeight: 850, color: C.amber, whiteSpace: 'nowrap' }}>✕ 未接入实测（不保证单调上升）</span>
      </div>

      {/* 结论严格由当前 r 派生（暂停后点 r=1/2/3 全部实时一致，无过期文本！） */}
      <div id="verify_answer" style={{ ...at(64, 596, 1152), display: 'flex', flexDirection: 'column', gap: 8 }}>
        {(['1', '2', '3'] as const).map((k) => (
          <div key={`note_${k}`} when={eq(ui.labRStr, k)} style={{ fontSize: 20, fontWeight: 850, color: C.emerald }}>
            {ITER_NOTES[k]}
          </div>
        ))}
        <div style={{ fontSize: 15, color: C.muted }}>
          更多调用意味着更多计算；是否更准、慢了多少，仍要看具体任务的实测证据（{PAPER_SHORT}）。
        </div>
      </div>
    </Canvas>
  );
}
