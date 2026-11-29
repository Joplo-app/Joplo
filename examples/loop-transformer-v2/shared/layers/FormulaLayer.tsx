/** @jsxImportSource @joplo-app/kit */
import { $, eq, patch } from '@joplo-app/kit';
import { Canvas } from '@joplo-app/plugin-content';
import { Button, Code } from '@joplo-app/plugin-ui';
import { COLOR, STAGE, TYPE } from '../tokens.ts';

const ui = $.ui;

export function formulaRatioPatch(mode: 'quarter' | 'half') {
  return patch(ui, {
    ch5Ratio: mode,
    ch5SubLine:
      mode === 'quarter'
        ? '−2 + ¼ × (−4) = −2 + (−1) = −3   （新幅度 = 3）'
        : '−2 + ½ × (−4) = −2 + (−2) = −4   （新幅度 = 4）',
  });
}

/**
 * 可选支线层（autoplay: false）：可交互算式复核页
 * 整改要点：
 * - P0-5：两个代入按钮统一 outline，下方滑条 motion="ch5_ratio_bar" 动态绑定 $.ui.ch5Ratio，不再写死橙色边框。
 * - P1-1：收窄底部验证要点，明确「在本单标量更新门示意中，比例乘在建议改变量上（区别于 Ouro 的早停退出门）」。
 */
export function buildFormulaLayer() {
  return (
    <Canvas w={STAGE.w} h={STAGE.h} drift={false}>
      <div className="lt2-stage">
        <div style={{ position: 'absolute', left: 108, top: 112, right: 108 }}>
          <div style={{ ...TYPE.caption, color: COLOR.anchor, fontWeight: 700 }}>
            可选算式复核（跳过不影响主线理解）
          </div>
          <div style={{ ...TYPE.h1, color: COLOR.ink, marginTop: 8 }}>
            把第 1 章与第 2 章的几何操作写成两行算式
          </div>

          {/* 算式 1：单标量门控更新 + 动态绑定激活滑条的切换按钮 */}
          <div style={{ marginTop: 36, paddingLeft: 20, borderLeft: `3px solid ${COLOR.compute}` }}>
            <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between' }}>
              <span style={{ ...TYPE.label, color: COLOR.compute, paddingTop: 4 }}>
                一、单标量更新门（第 2 章教学示意）
              </span>
              <div style={{ display: 'flex', gap: 12, alignItems: 'flex-start' }}>
                <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
                  <Button id="btn_f_quarter" variant="outline" color="gray" size="xs" onClick={formulaRatioPatch('quarter')}>
                    代入 Gate = ¼
                  </Button>
                  <div
                    when={eq(ui.ch5Ratio, 'quarter')}
                    motion="ch5_ratio_bar"
                    style={{ width: 88, height: 3, borderRadius: 99, background: COLOR.compute, marginTop: 5 }}
                  />
                </div>
                <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
                  <Button id="btn_f_half" variant="outline" color="gray" size="xs" onClick={formulaRatioPatch('half')}>
                    代入 Gate = ½
                  </Button>
                  <div
                    when={eq(ui.ch5Ratio, 'half')}
                    motion="ch5_ratio_bar"
                    style={{ width: 88, height: 3, borderRadius: 99, background: COLOR.compute, marginTop: 5 }}
                  />
                </div>
              </div>
            </div>

            <div style={{ marginTop: 14 }}>
              <Code block style={{ fontSize: 18, padding: '14px 18px', background: COLOR.surface, border: `1px solid ${COLOR.border}` }}>
                新状态 = 旧状态 + Gate × 建议改变量
              </Code>
            </div>

            <div
              className="lt2-num"
              style={{ fontSize: 18, fontWeight: 700, color: COLOR.ink, marginTop: 14 }}
            >
              {ui.ch5SubLine}
            </div>
          </div>

          {/* 算式 2：Huginn 输入注入循环 */}
          <div style={{ marginTop: 42, paddingLeft: 20, borderLeft: `3px solid ${COLOR.anchor}` }}>
            <div style={{ ...TYPE.label, color: COLOR.anchor }}>
              二、带原题输入注入的循环核心（Huginn-3.5B，arXiv:2502.05171）
            </div>
            <div style={{ marginTop: 14 }}>
              <Code block style={{ fontSize: 18, padding: '14px 18px', background: COLOR.surface, border: `1px solid ${COLOR.border}` }}>
                s[i] = Core( Adapter( concat(s[i - 1], e) ) )
              </Code>
            </div>
            <div style={{ fontSize: 15, color: COLOR.muted, marginTop: 12, lineHeight: 1.55 }}>
              其中 e 是入口编码 Prelude 产出的原题表示，s[i - 1] 是上一轮潜空间状态；Adapter 把两者拼合投影回核心维度后，再送入同一套 4 层共享权重。
            </div>
          </div>

          <div when={eq(ui.ch5Ready, true)} enter="fade" enterMs={320} style={{ marginTop: 30, ...TYPE.caption, color: COLOR.faint }}>
            验证要点：在本单标量更新门示意中，比例乘在「建议改变量」上（区别于 Ouro 的早停退出门）。
          </div>
        </div>
      </div>
    </Canvas>
  );
}
