/** @jsxImportSource @joplo-app/kit */
import { $, and, eq, patch } from '@joplo-app/kit';
import { Canvas } from '@joplo-app/plugin-content';
import { Button } from '@joplo-app/plugin-ui';
import { BarChart } from '@joplo-app/plugin-viz';
import {
  buildCh1ChartData,
  ch1Takeaway,
  COLOR,
  HUGINN_ARCH,
  STAGE,
  TYPE,
  type LoopStepChoice,
} from '../tokens.ts';

const ui = $.ui;

export function ch1StepPatch(r: LoopStepChoice) {
  return patch(ui, {
    ch1R: r,
    ch1LoopActive: r > 1,
    ch1DepthText: `${HUGINN_ARCH.effectiveDepth(r)} 层`,
    ch1LoopTag: r === 1 ? '单程直通，不回流' : `共享核心连转 ${r} 轮`,
    ch1Chart: buildCh1ChartData(r),
    ch1Takeaway: ch1Takeaway(r),
  });
}

/**
 * Layer 1: 共享核心与回流机（Huginn-3.5B：2 Prelude + 4 Shared Core + 2 Coda）
 * 整改要点：
 * - P0-4：状态丸严格走真实物理路径（Prelude -> Coda 传统基线；切入循环后在 Core 出口 -> 沿回流弧到 Core 入口 ->
 *   蓝线在 Core 入口汇合 -> 最终经 Core 送往 Coda 读出）；「等效 X 层」作为独立标尺读数，不复用 motion="specimen"。
 * - P0-5：r = 1 时回流弧与文字灰显收起（不再宣称回流）；第 5 拍文案三档通用不写死 36 层。
 * - P1-3：删除共享核心内 4 行重复 11px 小字，放大核心层标签至 14px。
 */
export function buildLoopCoreLayer() {
  const towerX = 760;
  const towerW = 280;

  return (
    <Canvas w={STAGE.w} h={STAGE.h} drift={false}>
      <div className="lt2-stage">
        {/* 顶部主标题 */}
        <div style={{ position: 'absolute', left: STAGE.padX, top: 102, right: STAGE.padX }}>
          <div style={{ ...TYPE.h1, color: COLOR.ink }}>{ui.ch1Headline}</div>
          <div style={{ ...TYPE.caption, color: COLOR.muted, marginTop: 6 }}>
            {ui.ch1Subline}
          </div>
        </div>

        {/* ================= 左侧区：开场提示 / 固定比例尺对比实验 ================= */}
        <div
          when={eq(ui.ch1ShowChart, false)}
          style={{ position: 'absolute', left: STAGE.padX, top: 236, width: 520 }}
        >
          <div style={{ ...TYPE.caption, color: COLOR.faint, marginBottom: 10 }}>
            当前推理题目（贯穿全片例题）
          </div>
          <div
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 12,
              padding: '14px 22px',
              borderRadius: 12,
              background: COLOR.surface,
              border: `1px solid ${COLOR.border}`,
            }}
          >
            <span
              style={{
                width: 10,
                height: 10,
                borderRadius: 999,
                background: COLOR.compute,
                display: 'inline-block',
                flexShrink: 0,
              }}
            />
            <span className="lt2-num" style={{ fontSize: 22, fontWeight: 700, color: COLOR.ink }}>
              如果 7 × 8 再加 19 等于 ？
            </span>
          </div>

          <div
            when={eq(ui.ch1ShowInjection, true)}
            enter="rise"
            enterMs={480}
            style={{
              marginTop: 36,
              paddingLeft: 16,
              borderLeft: `3px solid ${COLOR.anchor}`,
            }}
          >
            <div style={{ ...TYPE.label, color: COLOR.anchor }}>
              原题锚点注入（Input Injection）
            </div>
            <div style={{ ...TYPE.body, color: COLOR.muted, marginTop: 6 }}>
              每轮回到核心入口时，把入口编码重新注入并与上轮状态汇合，防止反复思考后偏离原题。
            </div>
          </div>
        </div>

        {/* 比例尺对比与可暂停试玩区（仅在 Beat 5 显现） */}
        <div
          id="ch1_scale_panel"
          when={eq(ui.ch1ShowChart, true)}
          enter="rise"
          enterMs={520}
          style={{ position: 'absolute', left: STAGE.padX, top: 194, width: 560 }}
        >
          <BarChart
            id="ch1_depth_chart"
            title="Huginn-3.5B：物理权重层数锁定 vs 等效计算深度"
            subtitle="统一单位（层）与固定标尺 0–36 层，权重始终保持 3.5B"
            data={ui.ch1Chart}
            dataKey="metric"
            orientation="horizontal"
            domain={[0, 36]}
            unit="层"
            itemIds={['bar_params', 'bar_depth']}
            series={[{ name: 'val', label: '层数', color: 'orange' }]}
            h={220}
          />

          {/* 真实可暂停交互控件：切换循环次数 r = 1 / 4 / 8 + 同步滑条指示器 */}
          <div style={{ marginTop: 20 }}>
            <div style={{ ...TYPE.caption, color: COLOR.muted, marginBottom: 10 }}>
              暂停后可点击切换循环轮数，观察物理权重条与右侧回流状态如何同步变化
            </div>
            <div style={{ display: 'flex', gap: 12, alignItems: 'flex-start' }}>
              <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
                <Button
                  id="btn_r1"
                  variant="outline"
                  color="gray"
                  size="sm"
                  onClick={ch1StepPatch(1)}
                >
                  r = 1 轮（8 层）
                </Button>
                <div
                  when={eq(ui.ch1R, 1)}
                  motion="ch1_r_bar"
                  style={{ width: 96, height: 3, borderRadius: 99, background: COLOR.compute, marginTop: 6 }}
                />
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
                <Button
                  id="btn_r4"
                  variant="outline"
                  color="gray"
                  size="sm"
                  onClick={ch1StepPatch(4)}
                >
                  r = 4 轮（20 层）
                </Button>
                <div
                  when={eq(ui.ch1R, 4)}
                  motion="ch1_r_bar"
                  style={{ width: 104, height: 3, borderRadius: 99, background: COLOR.compute, marginTop: 6 }}
                />
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
                <Button
                  id="btn_r8"
                  variant="outline"
                  color="gray"
                  size="sm"
                  onClick={ch1StepPatch(8)}
                >
                  r = 8 轮（36 层）
                </Button>
                <div
                  when={eq(ui.ch1R, 8)}
                  motion="ch1_r_bar"
                  style={{ width: 104, height: 3, borderRadius: 99, background: COLOR.compute, marginTop: 6 }}
                />
              </div>
            </div>
          </div>

          {/* 极简左侧竖线结论（无冗余外框，100% 同步派生） */}
          <div
            style={{
              marginTop: 22,
              paddingLeft: 14,
              borderLeft: `3px solid ${COLOR.compute}`,
              ...TYPE.body,
              fontWeight: 600,
              color: COLOR.ink,
            }}
          >
            {ui.ch1Takeaway}
          </div>
        </div>

        {/* ================= 右侧区：纯几何三段式网络与回流弧 ================= */}
        {/* 主轴竖向连接细线与箭头 */}
        <div
          style={{
            position: 'absolute',
            left: towerX + towerW / 2 - 1,
            top: 264,
            width: 2,
            height: 32,
            background: '#a1a1aa',
          }}
        />
        <div
          style={{
            position: 'absolute',
            left: towerX + towerW / 2 - 5,
            top: 294,
            width: 0,
            height: 0,
            borderLeft: '5px solid transparent',
            borderRight: '5px solid transparent',
            borderTop: '7px solid #a1a1aa',
          }}
        />
        <div
          style={{
            position: 'absolute',
            left: towerX + towerW / 2 - 1,
            top: 474,
            width: 2,
            height: 32,
            background: '#a1a1aa',
          }}
        />
        <div
          style={{
            position: 'absolute',
            left: towerX + towerW / 2 - 5,
            top: 504,
            width: 0,
            height: 0,
            borderLeft: '5px solid transparent',
            borderRight: '5px solid transparent',
            borderTop: '7px solid #a1a1aa',
          }}
        />

        {/* 右侧回流弧（活跃态：r > 1 时亮橙色虚线弧；r = 1 时灰显收起） */}
        <div
          when={and(eq(ui.ch1ShowLoopArc, true), eq(ui.ch1LoopActive, true))}
          enter="fade"
          enterMs={380}
          style={{
            position: 'absolute',
            left: towerX + towerW,
            top: 326,
            width: 54,
            height: 122,
            borderTop: `3px dashed ${COLOR.compute}`,
            borderRight: `3px dashed ${COLOR.compute}`,
            borderBottom: `3px dashed ${COLOR.compute}`,
            borderTopRightRadius: 46,
            borderBottomRightRadius: 46,
            boxSizing: 'border-box',
            pointerEvents: 'none',
          }}
        />
        <div
          when={and(eq(ui.ch1ShowLoopArc, true), eq(ui.ch1LoopActive, true))}
          enter="fade"
          enterMs={380}
          style={{
            position: 'absolute',
            left: towerX + towerW + 1,
            top: 321,
            width: 0,
            height: 0,
            borderTop: '6px solid transparent',
            borderBottom: '6px solid transparent',
            borderRight: `9px solid ${COLOR.compute}`,
          }}
        />

        {/* 右侧回流弧（停用态：暂停点选 r = 1 时呈淡灰无箭头轮廓，明确表示 1 轮不回流） */}
        <div
          when={and(eq(ui.ch1ShowLoopArc, true), eq(ui.ch1LoopActive, false))}
          style={{
            position: 'absolute',
            left: towerX + towerW,
            top: 326,
            width: 54,
            height: 122,
            borderTop: `2px dotted ${COLOR.borderStrong}`,
            borderRight: `2px dotted ${COLOR.borderStrong}`,
            borderBottom: `2px dotted ${COLOR.borderStrong}`,
            borderTopRightRadius: 46,
            borderBottomRightRadius: 46,
            boxSizing: 'border-box',
            opacity: 0.45,
            pointerEvents: 'none',
          }}
        />

        {/* 左侧原题输入注入折线（从 Prelude 左侧绕入 Core 入口左侧） */}
        <div
          when={eq(ui.ch1ShowInjection, true)}
          enter="fade"
          enterMs={420}
          style={{
            position: 'absolute',
            left: towerX - 58,
            top: 226,
            width: 58,
            height: 108,
            borderTop: `2.5px solid ${COLOR.anchor}`,
            borderLeft: `2.5px solid ${COLOR.anchor}`,
            borderBottom: `2.5px solid ${COLOR.anchor}`,
            borderTopLeftRadius: 16,
            borderBottomLeftRadius: 16,
            boxSizing: 'border-box',
            pointerEvents: 'none',
          }}
        />
        <div
          when={eq(ui.ch1ShowInjection, true)}
          enter="fade"
          enterMs={420}
          style={{
            position: 'absolute',
            left: towerX - 9,
            top: 328,
            width: 0,
            height: 0,
            borderTop: '5px solid transparent',
            borderBottom: '5px solid transparent',
            borderLeft: `8px solid ${COLOR.anchor}`,
          }}
        />

        {/* 1. 入口编码 Prelude（2 层） */}
        <div
          id="blk_prelude"
          style={{
            position: 'absolute',
            left: towerX,
            top: 192,
            width: towerW,
            height: 70,
            borderRadius: 12,
            background: COLOR.surface,
            border: `1.5px solid ${COLOR.borderStrong}`,
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'center',
            padding: '0 20px',
            boxSizing: 'border-box',
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span style={{ ...TYPE.label, color: COLOR.ink }}>入口编码 Prelude</span>
            <span className="lt2-num" style={{ ...TYPE.caption, color: COLOR.faint }}>2 层</span>
          </div>
          <div style={{ ...TYPE.caption, color: COLOR.muted, marginTop: 3 }}>
            把原题词元压缩进内部潜空间
          </div>
        </div>

        {/* 2. 中段共享核心 Recurrent Core（4 层，删去重复小字，放大层标签至 14px） */}
        <div
          id="blk_core"
          style={{
            position: 'absolute',
            left: towerX,
            top: 304,
            width: towerW,
            height: 168,
            borderRadius: 14,
            background: COLOR.invariantSoft,
            border: `2px solid ${COLOR.invariant}`,
            padding: '14px 20px',
            boxSizing: 'border-box',
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span style={{ ...TYPE.label, color: COLOR.invariant }}>共享核心 Core</span>
            <span className="lt2-num" style={{ fontSize: 13, color: COLOR.invariant, fontWeight: 700 }}>
              4 层固定权重
            </span>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 8, marginTop: 12 }}>
            {[1, 2, 3, 4].map((layerIdx) => (
              <div
                key={layerIdx}
                style={{
                  height: 22,
                  borderRadius: 6,
                  background: '#ffffff',
                  border: `1px solid ${COLOR.invariantBorder}`,
                  display: 'flex',
                  alignItems: 'center',
                  padding: '0 12px',
                }}
              >
                <span style={{ fontSize: 14, fontWeight: 600, color: COLOR.invariant }}>
                  共享层 L{layerIdx}
                </span>
              </div>
            ))}
          </div>
        </div>

        {/* 3. 出口解码 Coda（2 层） */}
        <div
          id="blk_coda"
          style={{
            position: 'absolute',
            left: towerX,
            top: 514,
            width: towerW,
            height: 70,
            borderRadius: 12,
            background: COLOR.surface,
            border: `1.5px solid ${COLOR.borderStrong}`,
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'center',
            padding: '0 20px',
            boxSizing: 'border-box',
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span style={{ ...TYPE.label, color: COLOR.ink }}>出口解码 Coda</span>
            <span className="lt2-num" style={{ ...TYPE.caption, color: COLOR.faint }}>2 层</span>
          </div>
          <div style={{ ...TYPE.caption, color: COLOR.muted, marginTop: 3 }}>
            最终把内部状态翻译为下一个词
          </div>
        </div>

        {/* 回流弧外侧直标群组（活跃态显示回流再算；r=1 停用态灰显直通不回流） */}
        <div
          when={and(eq(ui.ch1ShowLoopArc, true), eq(ui.ch1LoopActive, true))}
          enter="fade"
          enterMs={340}
          style={{ position: 'absolute', left: 1108, top: 350, width: 138 }}
        >
          <div style={{ ...TYPE.label, fontSize: 15, color: COLOR.compute }}>回流再算</div>
          <div className="lt2-num" style={{ ...TYPE.caption, color: COLOR.muted, marginTop: 4 }}>
            {ui.ch1LoopTag}
          </div>
        </div>

        <div
          when={and(eq(ui.ch1ShowLoopArc, true), eq(ui.ch1LoopActive, false))}
          style={{ position: 'absolute', left: 1108, top: 350, width: 138 }}
        >
          <div style={{ ...TYPE.label, fontSize: 15, color: COLOR.faint }}>未启用回流</div>
          <div className="lt2-num" style={{ ...TYPE.caption, color: COLOR.faint, marginTop: 4 }}>
            {ui.ch1LoopTag}
          </div>
        </div>

        {/* 独立等效深度读数（不复用状态丸 motion="specimen"，只在第 5 拍显示） */}
        <div
          when={eq(ui.ch1ShowChart, true)}
          enter="fade"
          enterMs={340}
          style={{
            position: 'absolute',
            left: 1108,
            top: 406,
            padding: '4px 12px',
            borderRadius: 8,
            background: COLOR.surface,
            border: `1.5px solid ${COLOR.borderStrong}`,
            fontSize: 13,
            fontWeight: 700,
            color: COLOR.ink,
            whiteSpace: 'nowrap',
          }}
        >
          等效 {ui.ch1DepthText}
        </div>

        {/* 输入注入线顶角直标 */}
        <div
          when={eq(ui.ch1ShowInjection, true)}
          enter="fade"
          enterMs={360}
          style={{
            position: 'absolute',
            left: 696,
            top: 204,
            width: 60,
          }}
        >
          <div style={{ fontSize: 12, fontWeight: 700, color: COLOR.anchor, lineHeight: 1.25 }}>
            原题注入
          </div>
        </div>

        {/* ================= 保守身份的状态丸（motion="specimen"）：严格沿真实路径运动 ================= */}
        {/* 位置 0：入口编码旁（开场初始） */}
        <div
          when={eq(ui.ch1ProbePos, 'prelude')}
          motion="specimen"
          style={{
            position: 'absolute',
            left: towerX + towerW + 18,
            top: 210,
            padding: '6px 12px',
            borderRadius: 999,
            background: COLOR.compute,
            color: '#ffffff',
            fontSize: 13,
            fontWeight: 700,
            whiteSpace: 'nowrap',
          }}
        >
          7×8+19=?
        </div>

        {/* 位置 1：传统直通基线落点（Beat 1：直通穿过 8 层直接到 Coda 旁作答） */}
        <div
          when={eq(ui.ch1ProbePos, 'coda_baseline')}
          motion="specimen"
          style={{
            position: 'absolute',
            left: towerX + towerW + 18,
            top: 532,
            padding: '6px 12px',
            borderRadius: 999,
            background: COLOR.compute,
            color: '#ffffff',
            fontSize: 13,
            fontWeight: 700,
            whiteSpace: 'nowrap',
          }}
        >
          7×8+19=?
        </div>

        {/* 位置 2：Core 出口（Beat 2：准备沿回流弧折返，绝不先去 Coda） */}
        <div
          when={eq(ui.ch1ProbePos, 'core_exit')}
          motion="specimen"
          style={{
            position: 'absolute',
            left: 1108,
            top: 432,
            padding: '6px 12px',
            borderRadius: 999,
            background: COLOR.compute,
            color: '#ffffff',
            fontSize: 13,
            fontWeight: 700,
            whiteSpace: 'nowrap',
          }}
        >
          上轮状态
        </div>

        {/* 位置 3：Core 入口（Beat 3 静默回流 & Beat 4 与原题编码在入口汇合） */}
        <div
          when={eq(ui.ch1ProbePos, 'core_entry')}
          motion="specimen"
          style={{
            position: 'absolute',
            left: 1108,
            top: 306,
            padding: '6px 12px',
            borderRadius: 999,
            background: COLOR.compute,
            color: '#ffffff',
            fontSize: 13,
            fontWeight: 700,
            whiteSpace: 'nowrap',
          }}
        >
          回流进 Core
        </div>

        {/* 位置 4：完成多轮后送往 Coda 读出最终答案（Beat 5） */}
        <div
          when={eq(ui.ch1ProbePos, 'coda_out')}
          motion="specimen"
          style={{
            position: 'absolute',
            left: towerX + towerW + 18,
            top: 532,
            padding: '6px 12px',
            borderRadius: 999,
            background: COLOR.compute,
            color: '#ffffff',
            fontSize: 13,
            fontWeight: 700,
            whiteSpace: 'nowrap',
          }}
        >
          读出 → 75
        </div>

        {/* 底部纯净文献出处 */}
        <div
          style={{
            position: 'absolute',
            left: STAGE.padX,
            top: 644,
            ...TYPE.caption,
            color: COLOR.faint,
          }}
        >
          架构来源：Huginn-3.5B（Geiping et al., 2025, arXiv:2502.05171）
        </div>
      </div>
    </Canvas>
  );
}
