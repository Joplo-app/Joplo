# 标杆诊断 Few-Shot：把「数值幅度与 Gate」编译成渐进低密度分镜

> **这份 Few-Shot 解决哪两个真实失败模式？**
> 1. **首屏信息过载（注意力被稀释）**：一上来把层塔、仪表、徽章海、公式、警报全摊满屏，再靠调暗或 `spotlight` 补救；
> 2. **未铺垫术语卡死观众**：直接说出「隐状态数值幅度冲破上限」「装上 Gate 稳稳压住训练」，观众既不知道柱子量的是什么、也不知道 Gate 乘在哪个量上，还顺手编造了未实测的“训练稳定保证”。

---

## 1. 原始素材与编译决策表（先定“这一拍不该出现什么”）

- **原始需求**：「解释隐状态数值幅度、循环修正、逐词 Gate、训练稳定性，并给专业观众一个公式。」
- **收窄后的可观察目标**：给定起点与本轮建议改变量，观众能算出放行比例后的新落点与幅度，并指出这一示意不能证明真实模型训练稳定。
- **受众假设**：会读带负号的数轴（`-6 .. 0`），不预设学过张量范数或门控公式。
- **认识论边界**：全部数字来自自定单标量教学模型（`新值 = 旧值 + 比例 × 建议改变量`）；不为任何论文、模型或训练结果背书。

| 当前要建立的关系 | 依赖距离 × 理解动作 | 这一拍只留什么（**以及不该出现什么**） | 节奏与出口 |
| --- | --- | --- | --- |
| ① 数值幅度从哪里量？ | **1 步**（会数格，缺「从零量」）× 辨认 | **帧 0 只画一个点 `−2` 和短标记「教学示意」**（**隐藏**刻度尺、建议更新、Gate、公式、红柱）；下拍再出刻度尺，先数从 `0` 到 `−2` 共两格，再贴「数值幅度 2」 | 静止读数即可，无须强行静默 |
| ② 本轮建议改变量是什么？ | **1 步**（需把旧值与改变量分开）× 首次追踪 | 保留同一把尺与起点 `−2`，只新增「本轮建议向左 4 格」；静默落到 `−6` | 指向 → `narrate(false) + hold(2.2)` → 落点可回看 |
| ③ Gate 到底乘在哪个量上？ | **2 步**（前拍已补第 1 步）× 受控比较 | 回到同一起点 `−2`，留空心 `○ 全收 −6` 作基线参照；只预览「只收 ¼」，静默落到 `−3`，**停稳后再命名 Gate 门控**（改变量放行比例） | 同尺静止并排对比，让眼睛亲眼看出「走了 1 格、距零 3 格」 |
| ④ 训练稳定与公式放哪里？ | 稳定性缺实证 × 范围界定；公式对预测**可跳过**（删前提测试不改主线判断） | 主线在命名拍直接限定「单数示意，训练稳定性未测」；一行公式移入 `autoplay: false` 可选支线 | 主线最后一拍做迁移验证（换成收一半 `−2 + ½×(−4) = −4`） |

---

## 2. BAD vs GOOD 镜头对照

- **BAD（全屏摊开 + 术语墙 + 问号弹窗打断 + 过度断言）**：第 0 帧同时摆出 18 层网络条、回流弧、无单位红色柱子、Gate 开关和数学公式，或者把「数值幅度」「Gate」塞进顶部 `?` 词条弹窗让观众自己点开看，旁白还说「两轮数值冲破上限，训练直接崩溃；加上 Gate 稳稳压住数值」。观众要么被打断去点弹窗、要么看不出柱子量的是旧值还是距零距离，且红色天花板虚构了崩溃阈值。
- **GOOD（零点击就地渐进展开 + 操作先于命名 + 诚实边界）**：不靠 `?` 弹窗打断主线，直接在回流弧旁（或独立固定画布里）从单数 `−2` 渐进亮尺；每拍只揭示 1 个新关系（注意：从 `−2` 落到 `−6`，距零距离是从 `2` 变成 `6` 即 **3 倍**，切忌口误写成「翻倍」）；**先让观众在静默里亲眼看清「只收四分之一从 −2 走到 −3」，停稳后再贴上「Gate 门控」名字**；不吹嘘训练稳定；公式放进可跳过的可选支线。

---

## 3. 可运行 TSX 标杆（`@joplo-app/kit` + `@joplo-app/plugin-content`）

> 关键工程契约：凡使用 `motion` / `enter` / `exit` 的舞台或分层，都必须启用 `@joplo-app/plugin-content` 并包在 `<Canvas w={1280} h={800} drift={false}>` 内，否则 FLIP 位移不会生效（静态检查会报 `MOTION_WITHOUT_SURFACE`）。

```tsx
/** @jsxImportSource @joplo-app/kit */
import { $, chapter, eq, fork, hold, layer, narrate, patch, work } from '@joplo-app/kit';
import { Canvas } from '@joplo-app/plugin-content';

const START = -2;
const PROPOSED = -4;
const landing = (share: number) => START + share * PROPOSED;
const left = (value: number) => `${(value + 7) * 12.5}%`; // [-7, 1] 统一比例尺
const ui = $.ui;
const point = (value: number) => ({ left: left(value), reading: String(value) });

// 帧 0 只显示单数 −2 与教学标记；刻度尺、全收基线、Gate 与公式均默认隐藏
const initial = {
  ...point(START),
  note: '先只看内部这一个数：−2',
  showRuler: false,
  showFull: false,
};

const rulerStage = (
  <Canvas w={1280} h={800} drift={false}>
    <div style={{ width: '100%', height: '100%', padding: '12% 9%', fontSize: 22, boxSizing: 'border-box' }}>
      <div style={{ fontSize: 14, opacity: 0.72 }}>同一状态里的一个数 · 单标量教学示意（非实测训练）</div>
      <div style={{ position: 'relative', height: 2, margin: '92px 0' }}>
        <div when={eq(ui.showRuler, true)} style={{ position: 'absolute', inset: 0, background: 'currentColor' }}>
          {[-6, -5, -4, -3, -2, -1, 0].map((n) => (
            <span key={n} style={{ position: 'absolute', left: left(n), top: -4, height: 10, borderLeft: '1px solid' }} />
          ))}
          <span style={{ position: 'absolute', left: left(0), top: 12 }}>0</span>
        </div>
        <span id="state_point" motion="scalar_pt" style={{ position: 'absolute', left: ui.left, top: 0 }}>
          <span style={{ position: 'absolute', transform: 'translate(-50%, -50%)' }}>●</span>
          <span style={{ position: 'absolute', top: -42, transform: 'translateX(-50%)' }}>{ui.reading}</span>
        </span>
        <span when={eq(ui.showFull, true)} style={{ position: 'absolute', left: left(landing(1)), top: 0 }}>
          <span style={{ position: 'absolute', transform: 'translate(-50%, -50%)' }}>○</span>
          <span style={{ position: 'absolute', top: 14, whiteSpace: 'nowrap', transform: 'translateX(-50%)' }}>全收 {landing(1)}</span>
        </span>
      </div>
      <div id="local_label">{ui.note}</div>
    </div>
  </Canvas>
);

const main = chapter('同一次修正，只收下一部分会落在哪？', {
  layer: 'ruler',
  expected: '能分清改变量、新落点与数值幅度，并知道单数示意不证明训练稳定',
})
  .system('先看一个数', '此时只有 −2',
    narrate('先忘掉整张网络，只看模型内部这一个数：负二。')).key('scalar')
  .system('数离零几格', '离零 2 格 → 数值幅度 2',
    patch(ui, { showRuler: true, note: '从 0 数到 −2 是两格 · 数值幅度 = 2' }),
    narrate('亮出零点：负二离零有两格。这里说的数值幅度，就是离零有多远。')).key('magnitude')
  .system('给出建议修正', '起点 −2，本轮建议向左 4 格',
    patch(ui, { note: '起点 −2 · 本轮建议向左改 4 格（先全收）' }),
    narrate('从负二出发，这轮建议向左改四格。如果全部接纳，会落到哪里？')).key('propose')
  .system('静默观察全收', '落在 −6',
    patch(ui, point(landing(1))), narrate(false), hold(2.2)).key('full_move')
  .system('回同一起点对照', '保留 ○ −6，这次只收 ¼',
    patch(ui, { ...point(START), showFull: true, note: '起点 −2 · 同一个 −4 建议，只收下四分之一' }),
    narrate('空心圆留住刚才的落点。回到同一个负二，同一个减四建议，这次只收下四分之一。')).key('reset_compare')
  .system('静默观察小步落点', '只走 1 格 → 落在 −3',
    patch(ui, point(landing(0.25))), narrate(false), hold(2.2)).key('quarter_move')
  .system('操作后再命名 Gate', 'Gate = 改变量放行比例',
    patch(ui, { note: 'Gate（门控）= 改变量放行比例 · 改了 1 格，结果幅度 3 · 训练稳定性未测' }),
    narrate('控制收下几成修正的比例，就是门控。这里走一格、离零三格。单数示意不证明真实训练稳定。'),
    fork('可选：看一行算式', 'notation')).key('name_gate')
  .system('迁移自检：换成一半', '起点 −2，建议 −4，收 ½ 落哪？',
    patch(ui, { ...point(START), showFull: false, note: '试试预测：起点 −2，建议 −4，只收一半会落到哪？离零几格？' }),
    narrate('换个比例验证一下：同样从负二改减四，如果收一半，点会落哪、离零几格？')).key('transfer_ask')
  .system('揭示迁移答案', '改 2 格 → 落在 −4，幅度 4',
    patch(ui, { ...point(landing(0.5)), note: '改了 2 格，落在 −4，幅度 4（注意：比例乘在 −4 上，不是乘在 −2 上）' }),
    narrate(false), hold(4)).key('transfer_answer');

const notation = chapter('用一行算式复核', {
  layer: 'notation', from: null, autoplay: false,
  expected: '比例乘在建议改变量上，再加回旧值',
})
  .system('代入同一轮数值', '先算本轮改变量，再加回原值',
    narrate('四分之一乘在建议改变量负四上得负一，再加回旧值负二得到负三。'),
    fork('回到主线重看', 'main'), hold(4)).key('formula');

export default work({
  title: '一次修正收几成？',
  summary: '用单条数轴渐进讲清数值幅度与 Gate（门控）比例，明确教学边界',
  audience: '会读带负号数轴，不预设了解隐状态范数或门控公式',
  pace: { systemLead: 0 },
  layers: {
    ruler: layer('同一条数轴', rulerStage, { icon: 'flow' }),
    notation: layer('代入算式', (
      <div style={{ padding: '16% 9%', fontSize: 28 }}>
        <div>单标量教学示意 · 新值 = 旧值 + Gate × 建议改变量</div>
        <div style={{ marginTop: 18 }}>−2 + ¼ × (−4) = −3</div>
      </div>
    ), { icon: 'doc' }),
  },
  state: { ui: initial },
  scenarios: { main, notation },
});
```

---

## 4. 诊断读法（如何用这个 Few-Shot 验收你自己的片子）

1. **首帧遮盖检查**：停在第 0 帧，问自己「此刻画面上有没有任何下一拍或下一章才会用到的对象（新事务框、测试表、未来按钮、第三条对比路径）？」——只要有，就用 `when` 或独立 `layer` 拿掉，不要靠调暗假装它不占注意力。
2. **迁移排错**：若观众在「收一半」时误答 `−1`（把 ½ 乘在了旧值 `−2` 上），说明「旧值 vs 建议改变量」的桥接拍还不够清楚，应回去重剪桥接拍，而不是在画面上堆更多文字解释。
3. **证据诚实检查**：若观众看完推断「加上 Gate 训练就一定安全」，说明范围界定没有在主线站住——必须把「单数示意 / 未测训练」留在结论旁，而非藏进结尾附注。
