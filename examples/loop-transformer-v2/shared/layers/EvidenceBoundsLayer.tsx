/** @jsxImportSource @joplo-app/kit */
import { $, eq } from '@joplo-app/kit';
import { Canvas } from '@joplo-app/plugin-content';
import { LineChart } from '@joplo-app/plugin-viz';
import { COLOR, HUGINN_BENCHMARK, ORBIT_POINTS, OURO_ISOLATED, STAGE, TYPE } from '../tokens.ts';

const ui = $.ui;

/**
 * Layer 4: 真实论文实测曲线 × 2D 轨道越界逻辑反例 × 无数值暗示的结构对照 + 物理断开未测探针
 * 整改要点：
 * - P0-2：全部“不足 0.6%”修正为“增益均不足 0.6 个百分点”；补充同表 SciQ 由 93.90% 微降至 93.50% 的真实非单调观测。
 * - P0-3：① 彻底删除虚构的 84% / 32% 硬编码比例条，改用等宽无数值暗示的结构对照块，明确 Ouro §6（1M–40M 模型）合成控制实验来源；
 *        ② 绝不用“因为潜空间像轨道旋转”去解释左侧实测平台，分别说清实测收窄与 2D 逻辑反例；
 *        ③ 修正串行误述为「用同一套权重的串行测试时循环，换取免堆额外参数的计算深度」。
 * - P1-3：主舞台 Ouro 孤立实测精简为放大后（14px）最关键的一行 MATH-500 对比，细分指标收进 work.context。
 */
export function buildEvidenceBoundsLayer() {
  const p3 = ORBIT_POINTS[2];
  const p4 = ORBIT_POINTS[3];

  return (
    <Canvas w={STAGE.w} h={STAGE.h} drift={false}>
      <div className="lt2-stage">
        {/* 顶部主标题 */}
        <div style={{ position: 'absolute', left: STAGE.padX, top: 102, right: STAGE.padX }}>
          <div style={{ ...TYPE.h1, color: COLOR.ink }}>{ui.ch4Headline}</div>
          <div style={{ ...TYPE.caption, color: COLOR.muted, marginTop: 6 }}>
            {ui.ch4Subline}
          </div>
        </div>

        {/* ================= 左侧区：Huginn-3.5B 真实实测曲线 + Ouro 关键孤立对比 ================= */}
        <div style={{ position: 'absolute', left: STAGE.padX, top: 192, width: 620 }}>
          <LineChart
            id="ch4_huginn_line"
            title="Huginn-3.5B 论文实测准确率（r = 1 到 32 轮）"
            subtitle="核实自 arXiv:2502.05171 800B 评估表，r=16 到 r=32 增益均不足 0.6 个百分点"
            data={HUGINN_BENCHMARK}
            dataKey="step"
            unit="%"
            yDomain={[20, 75]}
            withLegend
            pointIds={['pt_r1', 'pt_r8', 'pt_r16', 'pt_r32']}
            series={[
              { name: 'arcEasy', label: 'ARC-Easy', color: 'indigo' },
              { name: 'hellaswag', label: 'HellaSwag', color: 'orange' },
              { name: 'mmlu', label: 'MMLU', color: 'emerald' },
            ]}
            h={236}
          />

          {/* Ouro 孤立实测关键对比（放大至 14px 一眼读清；GSM8K / MMLU 细分指标已收录进证据抽屉） */}
          <div
            when={eq(ui.ch4ShowOuro, true)}
            enter="rise"
            enterMs={460}
            style={{
              marginTop: 14,
              paddingTop: 14,
              borderTop: `1px solid ${COLOR.border}`,
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
              <span style={{ fontSize: 14, fontWeight: 700, color: COLOR.ink }}>
                另一组独立实测：Ouro（R = 4 步，7.7T 预训练，绝不与上图混连）
              </span>
              <span style={{ fontSize: 12, color: COLOR.faint }}>arXiv:2510.25741</span>
            </div>
            <div style={{ display: 'flex', gap: 28 }}>
              {OURO_ISOLATED.map((row) => (
                <div key={row.model} style={{ display: 'flex', alignItems: 'baseline', gap: 10 }}>
                  <span style={{ fontSize: 14, fontWeight: 700, color: COLOR.anchor }}>{row.model}</span>
                  <span className="lt2-num" style={{ fontSize: 15, fontWeight: 700, color: COLOR.ink }}>
                    MATH-500 {row.math500}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* ================= 右侧阶段 A：2D 旋转轨道逻辑反例（Beat 3–4） ================= */}
        <div
          id="ch4_orbit_zone"
          when={eq(ui.ch4RightMode, 'orbit')}
          enter="fade"
          enterMs={420}
          style={{
            position: 'absolute',
            left: 748,
            top: 196,
            width: 460,
            height: 410,
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <span style={{ ...TYPE.h2, fontSize: 19, color: COLOR.ink }}>
              为何多算一轮没有单调保证？
            </span>
            <span
              style={{
                fontSize: 12,
                fontWeight: 600,
                color: COLOR.caution,
                background: COLOR.cautionSoft,
                border: `1px solid ${COLOR.cautionBorder}`,
                padding: '2px 8px',
                borderRadius: 999,
              }}
            >
              2D 逻辑反例（教学示意）
            </span>
          </div>
          <div style={{ ...TYPE.caption, color: COLOR.muted, marginTop: 6 }}>
            示意反例：若每轮状态沿圆周旋转，多推一步会反而远离目标
          </div>

          {/* 纯几何 2D 圆形轨道（圆心 (142, 144)，半径 98px，4 点严丝合缝在圆周上） */}
          <div
            style={{
              position: 'relative',
              marginTop: 22,
              width: 350,
              height: 244,
            }}
          >
            <div
              style={{
                position: 'absolute',
                left: 44,
                top: 46,
                width: 196,
                height: 196,
                borderRadius: 999,
                border: `2px dashed ${COLOR.borderStrong}`,
                boxSizing: 'border-box',
              }}
            />

            {/* 目标解星标 ★ */}
            <div
              style={{
                position: 'absolute',
                left: 164,
                top: 14,
                display: 'flex',
                alignItems: 'center',
                gap: 6,
              }}
            >
              <span style={{ fontSize: 18, color: COLOR.invariant, fontWeight: 800 }}>★</span>
              <span style={{ fontSize: 13, fontWeight: 700, color: COLOR.invariant, whiteSpace: 'nowrap' }}>
                目标解区域
              </span>
            </div>

            {/* 历史参照点：第 1 / 2 轮 */}
            <div
              style={{
                position: 'absolute',
                left: ORBIT_POINTS[0].x - 5,
                top: ORBIT_POINTS[0].y - 5,
                width: 10,
                height: 10,
                borderRadius: 999,
                background: '#d4d4d8',
              }}
            />
            <div style={{ position: 'absolute', left: 0, top: 161, fontSize: 12, color: COLOR.faint }}>
              第 1 轮
            </div>

            <div
              style={{
                position: 'absolute',
                left: ORBIT_POINTS[1].x - 5,
                top: ORBIT_POINTS[1].y - 5,
                width: 10,
                height: 10,
                borderRadius: 999,
                background: '#a1a1aa',
              }}
            />
            <div style={{ position: 'absolute', left: 16, top: 73, fontSize: 12, color: COLOR.faint }}>
              第 2 轮
            </div>

            {/* 第 3 轮空心参照 */}
            <div
              when={eq(ui.ch4OrbitOvershoot, true)}
              style={{
                position: 'absolute',
                left: p3.x - 8,
                top: p3.y - 8,
                width: 16,
                height: 16,
                borderRadius: 999,
                background: COLOR.bg,
                border: `2px dashed ${COLOR.invariant}`,
                boxSizing: 'border-box',
              }}
            />

            {/* 保守身份的旋转探针点 */}
            <div
              when={eq(ui.ch4OrbitOvershoot, false)}
              motion="orbit_probe"
              style={{
                position: 'absolute',
                left: p3.x - 10,
                top: p3.y - 10,
                width: 20,
                height: 20,
                borderRadius: 999,
                background: COLOR.invariant,
                border: '3px solid #ffffff',
                boxShadow: '0 2px 10px rgba(5,150,105,0.35)',
                boxSizing: 'border-box',
              }}
            />
            <div
              when={eq(ui.ch4OrbitOvershoot, false)}
              style={{
                position: 'absolute',
                left: 194,
                top: 44,
                fontSize: 13,
                fontWeight: 700,
                color: COLOR.invariant,
                whiteSpace: 'nowrap',
              }}
            >
              第 3 轮：最接近目标
            </div>

            <div
              when={eq(ui.ch4OrbitOvershoot, true)}
              motion="orbit_probe"
              style={{
                position: 'absolute',
                left: p4.x - 10,
                top: p4.y - 10,
                width: 20,
                height: 20,
                borderRadius: 999,
                background: COLOR.danger,
                border: '3px solid #ffffff',
                boxShadow: '0 2px 10px rgba(220,38,38,0.35)',
                boxSizing: 'border-box',
              }}
            />
            <div
              when={eq(ui.ch4OrbitOvershoot, true)}
              enter="fade"
              enterMs={320}
              style={{
                position: 'absolute',
                left: 258,
                top: 118,
                fontSize: 13,
                fontWeight: 700,
                color: COLOR.danger,
                whiteSpace: 'nowrap',
              }}
            >
              第 4 轮：走过头了
            </div>
          </div>

          <div
            style={{
              marginTop: 18,
              paddingLeft: 14,
              borderLeft: `3px solid ${COLOR.caution}`,
              ...TYPE.body,
              color: COLOR.ink,
              fontWeight: 600,
            }}
          >
            {ui.ch4RightNote}
          </div>
        </div>

        {/* ================= 右侧阶段 B：等宽无数值暗示结构对照 + 物理断开未测探针（Beat 5） ================= */}
        <div
          id="ch4_bounds_zone"
          when={eq(ui.ch4RightMode, 'bounds')}
          enter="rise"
          enterMs={480}
          style={{
            position: 'absolute',
            left: 748,
            top: 196,
            width: 460,
          }}
        >
          <div style={{ ...TYPE.h2, fontSize: 19, color: COLOR.ink }}>
            循环真正放大了什么，没放大什么？
          </div>
          <div style={{ fontSize: 12, color: COLOR.faint, marginTop: 4 }}>
            依据 Ouro 论文 §6（1M–40M 模型）合成知识操纵与人物记忆控制实验
          </div>

          {/* 彻底删除虚构 84%/32% 比例条：改用等宽、无数值暗示的定性结构对照块 */}
          <div style={{ marginTop: 18, display: 'flex', flexDirection: 'column', gap: 14 }}>
            <div
              style={{
                paddingLeft: 14,
                borderLeft: `3px solid ${COLOR.compute}`,
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span style={{ fontSize: 15, fontWeight: 700, color: COLOR.ink }}>多步知识操纵与推理</span>
                <span
                  style={{
                    fontSize: 12,
                    fontWeight: 700,
                    color: COLOR.compute,
                    background: COLOR.computeSoft,
                    padding: '2px 9px',
                    borderRadius: 999,
                  }}
                >
                  随循环显著增强
                </span>
              </div>
              <div style={{ fontSize: 13, color: COLOR.muted, marginTop: 5, lineHeight: 1.45 }}>
                反复在潜空间串联已有线索，提升多跳组合推理能力。
              </div>
            </div>

            <div
              style={{
                paddingLeft: 14,
                borderLeft: `3px solid ${COLOR.invariant}`,
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span style={{ fontSize: 15, fontWeight: 700, color: COLOR.ink }}>静态百科记忆容量</span>
                <span
                  style={{
                    fontSize: 12,
                    fontWeight: 700,
                    color: COLOR.invariant,
                    background: COLOR.invariantSoft,
                    padding: '2px 9px',
                    borderRadius: 999,
                  }}
                >
                  未见容量随循环增长
                </span>
              </div>
              <div style={{ fontSize: 13, color: COLOR.muted, marginTop: 5, lineHeight: 1.45 }}>
                物理参数量没有扩大，多转几轮无法凭空记住未存下的冷门事实。
              </div>
            </div>
          </div>

          {/* 物理断开的未测探针（修正串行误述，明确本机未实测 not_run） */}
          <div style={{ marginTop: 30 }}>
            <div style={{ fontSize: 15, fontWeight: 700, color: COLOR.ink }}>
              串行测试时循环与跨步 KV 缓存开销
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginTop: 12 }}>
              <div style={{ width: 56, height: 2, background: COLOR.borderStrong }} />
              <div
                style={{
                  padding: '5px 12px',
                  borderRadius: 999,
                  border: `1.5px dashed ${COLOR.caution}`,
                  background: COLOR.cautionSoft,
                  fontSize: 13,
                  fontWeight: 700,
                  color: COLOR.caution,
                  whiteSpace: 'nowrap',
                }}
              >
                ✕ 本机硬件延迟与显存未实测（not_run）
              </div>
              <div style={{ flex: 1, height: 0, borderTop: `2px dashed ${COLOR.borderStrong}` }} />
            </div>

            <div style={{ fontSize: 13, color: COLOR.muted, marginTop: 10, lineHeight: 1.55 }}>
              用同一套权重的串行测试时循环，换取免堆额外参数的计算深度；每多转一轮都增加顺序计算时间与 KV 缓存调度压力，实际耗时取决于显卡带宽与批大小。
            </div>
          </div>
        </div>

        {/* 底部纯净出处 */}
        <div
          style={{
            position: 'absolute',
            left: STAGE.padX,
            top: 658,
            ...TYPE.caption,
            color: COLOR.faint,
          }}
        >
          数据来源：Huginn-3.5B (arXiv:2502.05171) 与 Ouro (arXiv:2510.25741)；未实测项已显式标出
        </div>
      </div>
    </Canvas>
  );
}
