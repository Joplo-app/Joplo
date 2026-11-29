/** @jsxImportSource @joplo-app/kit */
import { $, eq, patch } from '@joplo-app/kit';
import { Canvas } from '@joplo-app/plugin-content';
import { Button } from '@joplo-app/plugin-ui';
import { COLOR, SPECIMEN_TOKENS, STAGE, TYPE } from '../tokens.ts';

const ui = $.ui;

export function ch3DepthPatch(adaptive: boolean) {
  return patch(ui, {
    ch3Adaptive: adaptive,
    ch3TotalDotsText: adaptive
      ? '少 11 次词块更新（24 步 → 13 步，教学示意）'
      : '均匀深度：24 次词块更新（6 个词全部跑满 4 轮）',
    ch3BottomNote: adaptive
      ? '但批处理中快词得等慢词，真实提速依赖逐词路由与连续深度批处理。'
      : '若强迫每个词走完相同轮数，连“如果”“再加”这类虚词也要白白空转 4 轮。',
  });
}

/**
 * Layer 3: 三种扩容路线对比 × 逐词元动态早停（Early Exit / MoR）
 * 整改要点：
 * - P0-1：MoR 实验配置严格拆清：360M 规模 MoR-4 论文最大批量吞吐最高达 2.06×（存在少量质量取舍，本机未复现）；
 *        另 N_r=3 节省约 2/3 非嵌入参数单列；六词元示意单独计「少 11 次词块更新」，不与论文吞吐混写。
 * - P0-5：「均匀 4 轮」与「逐词早停」按钮统一 outline，下方滑条 motion="ch3_mode_bar" 严格绑定 $.ui.ch3Adaptive。
 * - P1-2：第 4–6 拍进入早停实验后，收起上半区三路线总览为单行基准锚点，去掉 6 张词元多余外框，焦点 100% 聚在词元与算力点上。
 */
export function buildAdaptiveDepthLayer() {
  return (
    <Canvas w={STAGE.w} h={STAGE.h} drift={false}>
      <div className="lt2-stage">
        {/* 顶部主标题 + 共享例题锚点 */}
        <div style={{ position: 'absolute', left: STAGE.padX, top: 102, right: STAGE.padX }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline' }}>
            <div style={{ ...TYPE.h1, color: COLOR.ink }}>{ui.ch3Headline}</div>
            <div className="lt2-num" style={{ ...TYPE.caption, color: COLOR.muted }}>
              同一道题：如果 7 × 8 再加 19 等于 ？
            </div>
          </div>
          <div style={{ ...TYPE.caption, color: COLOR.muted, marginTop: 6 }}>
            {ui.ch3Subline}
          </div>
        </div>

        {/* ================= 阶段 A（第 1–3 拍）：三种扩容路线纯几何剪影 ================= */}
        <div
          when={eq(ui.ch3ShowTokens, false)}
          style={{
            position: 'absolute',
            left: STAGE.padX,
            top: 224,
            width: 1136,
            height: 220,
            display: 'flex',
            gap: 32,
          }}
        >
          {/* 路线 1：堆参数（权重块变厚） */}
          <div
            when={eq(ui.ch3ShowDense, true)}
            enter="rise"
            enterMs={460}
            style={{
              flex: 1,
              paddingTop: 12,
              borderTop: `2.5px solid ${COLOR.borderStrong}`,
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <span style={{ ...TYPE.label, color: COLOR.ink }}>路线一：堆更多参数层</span>
              <span style={{ ...TYPE.caption, color: COLOR.faint }}>空间换深度</span>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 18, marginTop: 24 }}>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 5, width: 116 }}>
                {[1, 2, 3, 4, 5, 6].map((i) => (
                  <div key={i} style={{ height: 11, borderRadius: 3, background: '#a1a1aa' }} />
                ))}
              </div>
              <div style={{ fontSize: 14, color: COLOR.muted, lineHeight: 1.55 }}>
                每加一层都要买新的显存参数，单次直通输出答案。
              </div>
            </div>
          </div>

          {/* 路线 2：显式写草稿 CoT */}
          <div
            when={eq(ui.ch3ShowCoT, true)}
            enter="rise"
            enterMs={460}
            style={{
              flex: 1,
              paddingTop: 12,
              borderTop: `2.5px solid ${COLOR.anchor}`,
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <span style={{ ...TYPE.label, color: COLOR.anchor }}>路线二：外写长草稿（CoT）</span>
              <span style={{ ...TYPE.caption, color: COLOR.anchor }}>输出字数换深度</span>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 14, marginTop: 24 }}>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 5, width: 52, flexShrink: 0 }}>
                {[1, 2].map((i) => (
                  <div key={i} style={{ height: 13, borderRadius: 3, background: COLOR.invariant }} />
                ))}
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                  {['先算', '56', '再加', '19', '得', '75'].map((w) => (
                    <span
                      key={w}
                      style={{
                        fontSize: 12,
                        fontWeight: 600,
                        padding: '3px 8px',
                        borderRadius: 5,
                        background: COLOR.anchorSoft,
                        color: COLOR.anchor,
                      }}
                    >
                      {w}
                    </span>
                  ))}
                </div>
                <div style={{ fontSize: 14, color: COLOR.muted, lineHeight: 1.5 }}>
                  参数不增，但必须逐词写出冗长草稿占满上下文。
                </div>
              </div>
            </div>
          </div>

          {/* 路线 3：潜空间循环 Loop */}
          <div
            when={eq(ui.ch3ShowLoop, true)}
            enter="rise"
            enterMs={460}
            style={{
              flex: 1,
              paddingTop: 12,
              borderTop: `2.5px solid ${COLOR.compute}`,
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <span style={{ ...TYPE.label, color: COLOR.compute }}>路线三：潜空间内部循环</span>
              <span style={{ ...TYPE.caption, color: COLOR.compute }}>内部轮数换深度</span>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 16, marginTop: 24 }}>
              <div
                style={{
                  width: 72,
                  height: 64,
                  borderRadius: 10,
                  border: `2px dashed ${COLOR.compute}`,
                  background: COLOR.computeSoft,
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  justifyContent: 'center',
                  flexShrink: 0,
                }}
              >
                <div style={{ width: 38, height: 11, borderRadius: 3, background: COLOR.invariant }} />
                <div style={{ fontSize: 12, fontWeight: 700, color: COLOR.compute, marginTop: 6 }}>
                  折返 r 轮
                </div>
              </div>
              <div style={{ fontSize: 14, color: COLOR.muted, lineHeight: 1.55 }}>
                参数不变、外部不写冗长草稿，直接在内部反复推演。
              </div>
            </div>
          </div>
        </div>

        {/* ================= 阶段 B（第 4–6 拍）：收束为单行锚点 + 聚焦 6 词元早停实验 ================= */}
        <div
          id="ch3_token_row"
          when={eq(ui.ch3ShowTokens, true)}
          enter="rise"
          enterMs={480}
          style={{
            position: 'absolute',
            left: STAGE.padX,
            top: 192,
            width: 1136,
          }}
        >
          {/* 收束后的单行基准锚点（替代上半区大块，把视觉空间全部还给 6 词元） */}
          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              paddingBottom: 16,
              borderBottom: `1px solid ${COLOR.border}`,
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
              <span style={{ fontSize: 14, fontWeight: 700, color: COLOR.compute }}>
                聚焦路线三（潜空间循环）
              </span>
              <span style={{ fontSize: 14, color: COLOR.muted }}>
                对比基准：堆参数（增显存） / 写草稿（占上下文） / 内部循环（省参数但按词计步）
              </span>
            </div>
            <span
              style={{
                fontSize: 12,
                fontWeight: 600,
                color: COLOR.caution,
                background: COLOR.cautionSoft,
                border: `1px solid ${COLOR.cautionBorder}`,
                padding: '2px 10px',
                borderRadius: 999,
                whiteSpace: 'nowrap',
              }}
            >
              下方词元点数为教学示意
            </span>
          </div>

          {/* 计数与可暂停模式切换按钮（动态滑条绑定 $.ui.ch3Adaptive，绝不写死高亮） */}
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginTop: 26 }}>
            <div>
              <div className="lt2-num" style={{ ...TYPE.h2, fontSize: 20, color: COLOR.ink }}>
                {ui.ch3TotalDotsText}
              </div>
              <div style={{ ...TYPE.caption, color: COLOR.faint, marginTop: 4 }}>
                暂停后可切换“均匀 4 轮 / 逐词早停”，观察 6 个词的更新次数差异
              </div>
            </div>

            <div style={{ display: 'flex', gap: 12, alignItems: 'flex-start' }}>
              <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
                <Button id="btn_uniform" variant="outline" color="gray" size="sm" onClick={ch3DepthPatch(false)}>
                  均匀 4 轮
                </Button>
                <div
                  when={eq(ui.ch3Adaptive, false)}
                  motion="ch3_mode_bar"
                  style={{ width: 78, height: 3, borderRadius: 99, background: COLOR.compute, marginTop: 6 }}
                />
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
                <Button id="btn_adaptive" variant="outline" color="gray" size="sm" onClick={ch3DepthPatch(true)}>
                  逐词早停
                </Button>
                <div
                  when={eq(ui.ch3Adaptive, true)}
                  motion="ch3_mode_bar"
                  style={{ width: 78, height: 3, borderRadius: 99, background: COLOR.compute, marginTop: 6 }}
                />
              </div>
            </div>
          </div>

          {/* 6 个真实词元无框纯几何列阵（去外框卡片感，用干净底线与点阵直接表达算力） */}
          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              gap: 24,
              marginTop: 34,
              paddingBottom: 24,
              borderBottom: `1px solid ${COLOR.border}`,
            }}
          >
            {SPECIMEN_TOKENS.map((tok) => (
              <div
                key={tok.id}
                style={{
                  flex: 1,
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                }}
              >
                <div className="lt2-num" style={{ fontSize: 26, fontWeight: 700, color: COLOR.ink }}>
                  {tok.text}
                </div>
                <div style={{ fontSize: 13, color: COLOR.faint, marginTop: 6 }}>{tok.role}</div>

                {/* 均匀深度状态（全部 4 颗灰点） */}
                <div
                  when={eq(ui.ch3Adaptive, false)}
                  style={{ display: 'flex', gap: 10, marginTop: 22, alignItems: 'center' }}
                >
                  {[1, 2, 3, 4].map((d) => (
                    <span
                      key={d}
                      style={{
                        width: 13,
                        height: 13,
                        borderRadius: 999,
                        background: '#71717a',
                        display: 'inline-block',
                      }}
                    />
                  ))}
                </div>
                <div
                  when={eq(ui.ch3Adaptive, false)}
                  style={{ fontSize: 13, fontWeight: 600, color: COLOR.muted, marginTop: 12 }}
                >
                  固定 4 轮
                </div>

                {/* 逐词元早停状态（1 轮绿点早停 / 2 轮蓝点 / 3-4 轮橙点深算） */}
                <div
                  when={eq(ui.ch3Adaptive, true)}
                  enter="fade"
                  enterMs={360}
                  style={{ display: 'flex', gap: 10, marginTop: 22, alignItems: 'center' }}
                >
                  {[1, 2, 3, 4].map((d) => {
                    const active = d <= tok.adaptive;
                    const dotColor =
                      tok.adaptive === 1
                        ? COLOR.invariant
                        : tok.adaptive === 2
                          ? COLOR.anchor
                          : COLOR.compute;
                    return (
                      <span
                        key={d}
                        style={{
                          width: 13,
                          height: 13,
                          borderRadius: 999,
                          background: active ? dotColor : 'transparent',
                          border: active ? `2px solid ${dotColor}` : '1.5px dashed #d4d4d8',
                          display: 'inline-block',
                          boxSizing: 'border-box',
                        }}
                      />
                    );
                  })}
                </div>
                <div
                  when={eq(ui.ch3Adaptive, true)}
                  style={{
                    fontSize: 13,
                    fontWeight: 700,
                    color:
                      tok.adaptive === 1
                        ? COLOR.invariant
                        : tok.adaptive === 2
                          ? COLOR.anchor
                          : COLOR.compute,
                    marginTop: 12,
                  }}
                >
                  {tok.adaptive === 1 ? '1 轮早停' : `${tok.adaptive} 轮深算`}
                </div>
              </div>
            ))}
          </div>

          {/* 批处理代价 + 严格拆分的 MoR 论文实测事实 */}
          <div
            style={{
              marginTop: 24,
              paddingLeft: 16,
              borderLeft: `3px solid ${COLOR.invariant}`,
            }}
          >
            <div style={{ ...TYPE.body, fontWeight: 700, color: COLOR.ink }}>
              {ui.ch3BottomNote}
            </div>
            <div
              when={eq(ui.ch3ShowMorFact, true)}
              enter="fade"
              enterMs={360}
              style={{ fontSize: 14, color: COLOR.muted, marginTop: 8, lineHeight: 1.5 }}
            >
              论文实测（MoR v3 §3.3）：360M 规模的 MoR-4 在最大批量下吞吐最高达 2.06×（存在少量质量取舍，本机未复现）；另 N_r=3 配置约省 2/3 非嵌入参数。
            </div>
          </div>
        </div>

        {/* 底部纯净出处 */}
        <div
          style={{
            position: 'absolute',
            left: STAGE.padX,
            top: 644,
            ...TYPE.caption,
            color: COLOR.faint,
          }}
        >
          理论与实测来源：Universal Transformers (2018) 与 Mixture-of-Recursions (Bae et al., 2025, arXiv:2507.10524)
        </div>
      </div>
    </Canvas>
  );
}
