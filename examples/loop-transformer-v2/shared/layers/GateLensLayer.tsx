/** @jsxImportSource @joplo-app/kit */
import { $, eq, patch } from '@joplo-app/kit';
import { Canvas } from '@joplo-app/plugin-content';
import { Button } from '@joplo-app/plugin-ui';
import { COLOR, GATE_MODEL, gateReading, STAGE, TYPE, type GateMode } from '../tokens.ts';

const ui = $.ui;

export function gateStepPatch(mode: GateMode) {
  const r = gateReading(mode);
  return patch(ui, {
    ch2Mode: mode,
    ch2SegKind: mode,
    ch2PointLeft: r.xPct,
    ch2PointText: r.valText,
    ch2MagText: r.magText,
    ch2Note: r.summary,
  });
}

/**
 * Layer 2: 单标量零点击桥接数轴（更新门 Gate 与数值幅度）
 * 整改要点：
 * - P0-5：第 8 拍预测时设 ch2Mode='pending' 隐藏滑条，避免下划线错停在 ¼ 上误导用户。
 * - P1-1：① 第 0–6 拍隐藏底部「新值 = 旧值 + Gate × 建议改变量」算式防止提前剧透，第 7 拍正式命名后再显出；
 *        ② 在数轴上方直接画出「建议改变量 −4 虚线段」与「实际采纳实线段（−4 / −1 / −2）」，直观呈现哪一段被缩放；
 *        ③ 顶部贴轻量上下文锚签，明确本更新门示意区别于下章的早停退出门。
 */
export function buildGateLensLayer() {
  const ticks = [-7, -6, -5, -4, -3, -2, -1, 0, 1];
  const xFull = GATE_MODEL.xPercent(GATE_MODEL.landing(1));    // -6 -> 12.5%
  const xHalf = GATE_MODEL.xPercent(GATE_MODEL.landing(0.5));  // -4 -> 37.5%
  const xQuarter = GATE_MODEL.xPercent(GATE_MODEL.landing(0.25)); // -3 -> 50%
  const xStart = GATE_MODEL.xPercent(GATE_MODEL.start);        // -2 -> 62.5%
  const xZero = GATE_MODEL.xPercent(0);                        // 0  -> 87.5%

  return (
    <Canvas w={STAGE.w} h={STAGE.h} drift={false}>
      <div className="lt2-stage">
        {/* 顶部标题、轻量跨章锚签与教学示意标记 */}
        <div style={{ position: 'absolute', left: STAGE.padX, top: 96, right: STAGE.padX }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
            <span style={{ ...TYPE.h1, color: COLOR.ink }}>{ui.ch2Headline}</span>
            <span
              style={{
                fontSize: 12,
                fontWeight: 700,
                color: COLOR.caution,
                background: COLOR.cautionSoft,
                border: `1px solid ${COLOR.cautionBorder}`,
                padding: '3px 10px',
                borderRadius: 999,
                whiteSpace: 'nowrap',
              }}
            >
              单标量教学示意（非实测训练）
            </span>
          </div>
          <div style={{ ...TYPE.caption, color: COLOR.muted, marginTop: 6 }}>
            {ui.ch2Subline}
          </div>
          <div style={{ fontSize: 12, color: COLOR.faint, marginTop: 4 }}>
            接上章：用 1 个标量示意每次循环如何控步（更新门，区别于下章的早停退出门）
          </div>
        </div>

        {/* 核心数轴舞台区（水平 1000px 宽，居中留白舒展） */}
        <div
          id="gate_axis_zone"
          style={{
            position: 'absolute',
            left: 140,
            top: 332,
            width: 1000,
            height: 112,
          }}
        >
          {/* 刻度尺底线与刻度（仅在 Beat 2 亮出，Frame 0 保持隐藏） */}
          <div
            when={eq(ui.ch2ShowRuler, true)}
            enter="wipe"
            enterMs={480}
            style={{
              position: 'absolute',
              left: 0,
              right: 0,
              top: 0,
              height: 2,
              background: COLOR.borderStrong,
            }}
          >
            {ticks.map((n) => (
              <div
                key={n}
                style={{
                  position: 'absolute',
                  left: `${GATE_MODEL.xPercent(n)}%`,
                  top: 0,
                  width: 1,
                  height: n === 0 ? 14 : 9,
                  background: n === 0 ? COLOR.ink : '#a1a1aa',
                }}
              />
            ))}
            {ticks.map((n) => (
              <div
                key={`lbl_${n}`}
                className="lt2-num"
                style={{
                  position: 'absolute',
                  left: `${GATE_MODEL.xPercent(n)}%`,
                  top: 19,
                  transform: 'translateX(-50%)',
                  fontSize: n === 0 ? 15 : 13,
                  fontWeight: n === 0 ? 700 : 500,
                  color: n === 0 ? COLOR.ink : COLOR.faint,
                }}
              >
                {n}
              </div>
            ))}
          </div>

          {/* 0 到 -2 的两格距离括号（仅在命名「数值幅度」的节拍亮出） */}
          <div
            when={eq(ui.ch2ShowDistBracket, true)}
            enter="fade"
            enterMs={380}
            style={{
              position: 'absolute',
              left: `${xStart}%`,
              width: `${xZero - xStart}%`,
              top: -28,
              height: 12,
              borderTop: `2px solid ${COLOR.anchor}`,
              borderLeft: `2px solid ${COLOR.anchor}`,
              borderRight: `2px solid ${COLOR.anchor}`,
              boxSizing: 'border-box',
            }}
          />
          <div
            when={eq(ui.ch2ShowDistBracket, true)}
            enter="fade"
            enterMs={380}
            style={{
              position: 'absolute',
              left: `${(xStart + xZero) / 2}%`,
              top: -54,
              transform: 'translateX(-50%)',
              fontSize: 13,
              fontWeight: 700,
              color: COLOR.anchor,
              whiteSpace: 'nowrap',
            }}
          >
            离零 2 格 = 数值幅度 2
          </div>

          {/* ================= 哪一段被缩放：建议改变量 −4 虚线段 + 实际采纳实线段 ================= */}
          {/* 1. 完整建议改变量 −4 虚线段（固定位于轴线上方 y=-78，绝不触碰数字与圆点） */}
          <div
            when={eq(ui.ch2ShowProposed, true)}
            enter="wipe"
            enterMs={420}
            style={{
              position: 'absolute',
              left: `${xFull}%`,
              width: `${xStart - xFull}%`,
              top: -78,
              height: 10,
              borderTop: `2px dashed ${COLOR.danger}`,
              borderLeft: `2px dashed ${COLOR.danger}`,
              borderRight: `2px dashed ${COLOR.danger}`,
              boxSizing: 'border-box',
              opacity: 0.75,
            }}
          />
          <div
            when={eq(ui.ch2ShowProposed, true)}
            enter="fade"
            enterMs={360}
            style={{
              position: 'absolute',
              left: `${(xFull + xStart) / 2}%`,
              top: -102,
              transform: 'translateX(-50%)',
              fontSize: 12,
              fontWeight: 700,
              color: COLOR.danger,
              whiteSpace: 'nowrap',
            }}
          >
            本轮建议改变量：向左 4 格（−4）
          </div>

          {/* 2. 实际采纳实线段（位于轴线正中 y=-2..+4 的粗橙轨，随全收/¼/½ 精确缩长短） */}
          <div
            when={eq(ui.ch2SegKind, 'full')}
            enter="grow"
            enterMs={420}
            style={{
              position: 'absolute',
              left: `${xFull}%`,
              width: `${xStart - xFull}%`,
              top: -2,
              height: 6,
              borderRadius: 99,
              background: COLOR.compute,
              opacity: 0.78,
            }}
          />
          <div
            when={eq(ui.ch2SegKind, 'quarter')}
            enter="grow"
            enterMs={420}
            style={{
              position: 'absolute',
              left: `${xQuarter}%`,
              width: `${xStart - xQuarter}%`,
              top: -2,
              height: 6,
              borderRadius: 99,
              background: COLOR.compute,
            }}
          />
          <div
            when={eq(ui.ch2SegKind, 'half')}
            enter="grow"
            enterMs={420}
            style={{
              position: 'absolute',
              left: `${xHalf}%`,
              width: `${xStart - xHalf}%`,
              top: -2,
              height: 6,
              borderRadius: 99,
              background: COLOR.compute,
            }}
          />

          {/* 起点 -2 淡锚标 */}
          <div
            when={eq(ui.ch2ShowProposed, true)}
            enter="fade"
            enterMs={320}
            style={{
              position: 'absolute',
              left: `${xStart}%`,
              top: 52,
              transform: 'translateX(-50%)',
              fontSize: 12,
              fontWeight: 600,
              color: COLOR.muted,
              whiteSpace: 'nowrap',
            }}
          >
            起点 −2
          </div>

          {/* 空心基线圆 ○ 全收 −6 */}
          <div
            when={eq(ui.ch2ShowFullGhost, true)}
            enter="fade"
            enterMs={360}
            style={{
              position: 'absolute',
              left: `${xFull}%`,
              top: 0,
            }}
          >
            <div
              style={{
                position: 'absolute',
                left: -9,
                top: -9,
                width: 18,
                height: 18,
                borderRadius: 999,
                background: COLOR.bg,
                border: `2.5px dashed ${COLOR.danger}`,
                boxSizing: 'border-box',
              }}
            />
            <div
              className="lt2-num"
              style={{
                position: 'absolute',
                left: 0,
                top: 52,
                transform: 'translateX(-50%)',
                fontSize: 13,
                fontWeight: 600,
                color: COLOR.danger,
                whiteSpace: 'nowrap',
              }}
            >
              ○ 全收落点 −6
            </div>
          </div>

          {/* 零点小标 */}
          <div
            when={eq(ui.ch2ShowRuler, true)}
            style={{
              position: 'absolute',
              left: `${xZero}%`,
              top: 52,
              transform: 'translateX(-50%)',
              fontSize: 12,
              fontWeight: 600,
              color: COLOR.faint,
              whiteSpace: 'nowrap',
            }}
          >
            零点
          </div>

          {/* 保守身份的移动状态点（motion="gate_dot"） */}
          <div
            id="gate_state_dot"
            when={eq(ui.ch2ShowPoint, true)}
            enter="zoom"
            enterMs={380}
            motion="gate_dot"
            style={{
              position: 'absolute',
              left: ui.ch2PointLeft,
              top: 0,
            }}
          >
            <div
              style={{
                position: 'absolute',
                left: -11,
                top: -11,
                width: 22,
                height: 22,
                borderRadius: 999,
                background: COLOR.compute,
                border: '3px solid #ffffff',
                boxShadow: '0 2px 10px rgba(234,88,12,0.35)',
                boxSizing: 'border-box',
              }}
            />
            <div
              className="lt2-num"
              style={{
                position: 'absolute',
                left: 0,
                top: -48,
                transform: 'translateX(-50%)',
                fontSize: 22,
                fontWeight: 800,
                color: COLOR.compute,
                whiteSpace: 'nowrap',
              }}
            >
              {ui.ch2PointText}
            </div>
          </div>
        </div>

        {/* 实时读数与结论说明区 */}
        <div style={{ position: 'absolute', left: 140, top: 458, width: 1000 }}>
          <div
            style={{
              paddingLeft: 14,
              borderLeft: `3px solid ${COLOR.compute}`,
              ...TYPE.h2,
              fontSize: 19,
              color: COLOR.ink,
            }}
          >
            {ui.ch2Note}
          </div>

          {/* 交互切换按钮组（仅在命名 Gate 后出现；ch2Mode='pending' 时隐藏滑条不误导） */}
          <div
            when={eq(ui.ch2ShowControls, true)}
            enter="rise"
            enterMs={420}
            style={{ marginTop: 26, display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}
          >
            <div>
              <div style={{ ...TYPE.caption, color: COLOR.muted, marginBottom: 10 }}>
                暂停后可切换同一轮 −4 建议的放行比例，观察橙色采纳段与落点变化
              </div>
              <div style={{ display: 'flex', gap: 12, alignItems: 'flex-start' }}>
                <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
                  <Button id="btn_gate_quarter" variant="outline" color="gray" size="sm" onClick={gateStepPatch('quarter')}>
                    Gate = ¼（只改 −1）
                  </Button>
                  <div
                    when={eq(ui.ch2Mode, 'quarter')}
                    motion="ch2_gate_bar"
                    style={{ width: 112, height: 3, borderRadius: 99, background: COLOR.compute, marginTop: 6 }}
                  />
                </div>
                <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
                  <Button id="btn_gate_half" variant="outline" color="gray" size="sm" onClick={gateStepPatch('half')}>
                    Gate = ½（改 −2）
                  </Button>
                  <div
                    when={eq(ui.ch2Mode, 'half')}
                    motion="ch2_gate_bar"
                    style={{ width: 104, height: 3, borderRadius: 99, background: COLOR.compute, marginTop: 6 }}
                  />
                </div>
                <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
                  <Button id="btn_gate_full" variant="outline" color="gray" size="sm" onClick={gateStepPatch('full')}>
                    全收 1（改 −4）
                  </Button>
                  <div
                    when={eq(ui.ch2Mode, 'full')}
                    motion="ch2_gate_bar"
                    style={{ width: 96, height: 3, borderRadius: 99, background: COLOR.danger, marginTop: 6 }}
                  />
                </div>
              </div>
            </div>

            <div style={{ textAlign: 'right' }}>
              <div style={{ ...TYPE.caption, color: COLOR.faint }}>当前读数</div>
              <div className="lt2-num" style={{ fontSize: 22, fontWeight: 800, color: COLOR.ink, marginTop: 2 }}>
                {ui.ch2MagText}
              </div>
            </div>
          </div>
        </div>

        {/* 底部范围说明：第 0–6 拍不剧透 Gate 算式；第 7 拍正式命名后再显出完整算式注记 */}
        <div
          when={eq(ui.ch2ShowControls, false)}
          style={{
            position: 'absolute',
            left: 140,
            top: 644,
            ...TYPE.caption,
            color: COLOR.faint,
          }}
        >
          说明：此处为单标量教学示意模型，不构成真实大模型训练稳定性证明
        </div>
        <div
          when={eq(ui.ch2ShowControls, true)}
          enter="fade"
          enterMs={320}
          style={{
            position: 'absolute',
            left: 140,
            top: 644,
            ...TYPE.caption,
            color: COLOR.faint,
          }}
        >
          说明：单标量更新门示意（新值 = 旧值 + Gate × 建议改变量），不构成真实大模型训练稳定性证明
        </div>
      </div>
    </Canvas>
  );
}
