/** @jsxImportSource @joplo-app/kit */
import { $, chapter, fork, hold, layer, narrate, patch, work } from '@joplo-app/kit';
import { revealTo } from '@joplo-app/plugin-viz';
import { buildAdaptiveDepthLayer, ch3DepthPatch } from '../shared/layers/AdaptiveDepthLayer.tsx';
import { buildEvidenceBoundsLayer } from '../shared/layers/EvidenceBoundsLayer.tsx';
import { buildFormulaLayer, formulaRatioPatch } from '../shared/layers/FormulaLayer.tsx';
import { buildGateLensLayer, gateStepPatch } from '../shared/layers/GateLensLayer.tsx';
import { buildLoopCoreLayer, ch1StepPatch } from '../shared/layers/LoopCoreLayer.tsx';
import { AUDIENCE_CONTEXT, buildCh1ChartData, ch1Takeaway, GATE_MODEL } from '../shared/tokens.ts';

const ui = $.ui;
const observe = (sec = 2.2) => [narrate(false), hold(sec)];

// ---------- 第 1 章：同一套权重，怎么多想几轮？ ----------
const ch1LoopCore = chapter('同一套权重，怎么多想几轮？', {
  layer: 'loop_core',
  description: '4 层共享权重如何反复循环，用时间换等效计算深度',
  expected: '能区分固定物理权重与拉长的等效计算深度，并理解输入注入如何防止偏题',
  context: { evidence: ['ev_huginn_arch'] },
})
  .system(
    '先看直通网络',
    '题目一次穿过 8 层就直接作答',
    patch(ui, { ch1ProbePos: 'coda_baseline' }),
    narrate('传统模型遇到难题，词元从头走到尾只算一遍，想多想就得堆层或写草稿。'),
  )
  .key('ch1_straight')
  .system(
    '在共享核心出口接上回流弧',
    '状态留在 Core 出口，准备折返',
    patch(ui, {
      ch1Headline: '不加新参数，把中间 4 层送回入口再算一遍',
      ch1Subline: 'Huginn-3.5B 真实分层结构：2 层入口 + 4 层共享核心 + 2 层出口',
      ch1ShowLoopArc: true,
      ch1LoopActive: true,
      ch1ProbePos: 'core_exit',
      ch1LoopTag: '离开 Core，准备回流',
    }),
    narrate('循环模型换了思路：参数不增，在核心出口接上回流弧。看上轮状态如何折返核心入口。'),
  )
  .key('ch1_loop_point')
  .system(
    '静默观察潜空间回流',
    '状态丸沿回流弧回到 Core 入口',
    patch(ui, {
      ch1ProbePos: 'core_entry',
      ch1LoopTag: '回到 Core 入口再算',
    }),
    observe(2.2),
  )
  .key('ch1_loop_observe')
  .system(
    '每轮在核心入口注入原题编码',
    '原题编码与上轮状态在入口汇合',
    patch(ui, {
      ch1ShowInjection: true,
      ch1LoopTag: '共享核心连转 4 轮',
    }),
    narrate('反复循环怕偏题怎么办？每轮回到核心入口，系统都会把原题编码重新注入并汇合。'),
  )
  .key('ch1_injection')
  .system(
    '权重锁死，深度随轮数变化',
    '切换 r=1 / 4 / 8：权重锁在 8 层',
    patch(ui, {
      ch1ShowChart: true,
      ch1ProbePos: 'coda_out',
      ch1Headline: '同一套 3.5B 权重，随循环轮数拉出不同计算深度',
      ch1Subline: '暂停切换 r = 1 / 4 / 8：物理权重始终 8 层，只有等效深度变化',
    }),
    ch1StepPatch(8),
    narrate('看左侧同一把尺：无论切换一轮、四轮还是八轮，物理权重锁定八层不动，只有等效深度随轮数变化。'),
    hold(4),
  )
  .key('ch1_scale_lab');

// ---------- 第 2 章：连转多轮，数值怎么不跑飞？ ----------
const ch2GateControl = chapter('连转多轮，数值怎么不跑飞？', {
  layer: 'gate_lens',
  from: null,
  description: '零点击单标量数轴：先操作后命名数值幅度与 Gate 更新门',
  expected: '能按更新门比例算出新落点与幅度，并明确单数示意不证明训练稳定',
  context: { evidence: ['ev_gate_toy'] },
})
  .system(
    '先只看内部一个数',
    '起点只有 −2',
    patch(ui, {
      ch2Headline: '连转很多轮，内部数值怎么不跑飞？',
      ch2Subline: '先忘掉整张网络，只盯住模型内部这一个数：−2',
      ch2ShowPoint: true,
      ch2PointLeft: `${GATE_MODEL.xPercent(-2).toFixed(2)}%`,
      ch2PointText: '−2',
      ch2SegKind: 'none',
      ch2Mode: 'pending',
      ch2Note: '先只看内部这一个数：−2',
      ch2ShowRuler: false,
      ch2ShowDistBracket: false,
      ch2ShowProposed: false,
      ch2ShowFullGhost: false,
      ch2ShowControls: false,
    }),
    narrate('权重连乘很多轮，内部数值容易越滚越大。先只看里面这一个数：负二。'),
  )
  .key('ch2_scalar')
  .system(
    '亮零点数格，再命名幅度',
    '离零 2 格 = 数值幅度 2',
    patch(ui, {
      ch2ShowRuler: true,
      ch2ShowDistBracket: true,
      ch2Note: '从 0 数到 −2 是两格，离零的距离叫数值幅度',
    }),
    narrate('亮出零点：负二离零有两格。我们常说的数值幅度，就是它离零有多远。'),
  )
  .key('ch2_magnitude')
  .system(
    '给出本轮建议改变量',
    '从 −2 建议向左改 4 格',
    patch(ui, {
      ch2ShowDistBracket: false,
      ch2ShowProposed: true,
      ch2SegKind: 'none',
      ch2Note: '起点 −2，红色虚线段是本轮建议改变量 −4，先看全收会落哪',
    }),
    narrate('看上方红色虚线段：这轮循环建议向左改四格。如果全部照单全收，点会滑到哪里？'),
  )
  .key('ch2_full_point')
  .system(
    '静默观察全收落点',
    '全收落在 −6，幅度变成 3 倍',
    gateStepPatch('full'),
    observe(2.2),
  )
  .key('ch2_full_observe')
  .system(
    '回同一起点，改收四分之一',
    '留 ○ −6 基线，这次只收 ¼',
    patch(ui, {
      ch2PointLeft: `${GATE_MODEL.xPercent(-2).toFixed(2)}%`,
      ch2PointText: '−2',
      ch2SegKind: 'none',
      ch2ShowFullGhost: true,
      ch2Note: '留住空心圆 −6 作参照：回到 −2，把红色 −4 建议段只采纳四分之一',
    }),
    narrate('空心圆留住刚才的落点。回到负二，同一个减四建议段，这次只采纳四分之一。'),
  )
  .key('ch2_quarter_reset')
  .system(
    '静默观察小步落点',
    '只走 1 格，落在 −3',
    gateStepPatch('quarter'),
    observe(2.2),
  )
  .key('ch2_quarter_observe')
  .system(
    '停稳后再命名 Gate',
    'Gate = 建议改变量的放行比例',
    patch(ui, {
      ch2Headline: '更新门（Gate）：只缩放建议改变量，不是打折旧值',
      ch2Subline: '可随时暂停切换比例，对照上方红色建议段与轴上橙色采纳段',
      ch2ShowControls: true,
    }),
    narrate('这个把建议改变量按比例放行的开关，就是更新门。注意它只乘改变量，单数示意不证明训练稳定。'),
    fork('可选：看两行算式', 'formula_note'),
  )
  .key('ch2_name_gate')
  .system(
    '迁移自检：改收一半',
    '起点 −2 改 −4 收 ½ 落哪？',
    patch(ui, {
      ch2PointLeft: `${GATE_MODEL.xPercent(-2).toFixed(2)}%`,
      ch2PointText: '−2',
      ch2SegKind: 'none',
      ch2Mode: 'pending',
      ch2MagText: '起点幅度 2',
      ch2Note: '试着预测：起点 −2、建议 −4，若 Gate 改收一半（½），会落在哪、离零几格？',
    }),
    narrate('顺手验证一下：同样从负二改减四，如果改收一半，新点会落在哪里、离零几格？'),
  )
  .key('ch2_transfer_ask')
  .system(
    '揭示迁移答案',
    '走 2 格落在 −4，幅度 4',
    gateStepPatch('half'),
    observe(3.5),
  )
  .key('ch2_transfer_answer');

// ---------- 第 3 章：每个词都要想 32 轮吗？ ----------
const ch3AdaptiveDepth = chapter('每个词都要想 32 轮吗？', {
  layer: 'adaptive_compare',
  from: null,
  description: '对比三条扩容路线，演示逐词元早停与批处理代价',
  expected: '能区分三种扩容方式，理解逐词早停与批处理气泡，准确区分 MoR 两套实测配置',
  context: { evidence: ['ev_tokens_toy', 'ev_mor_throughput'] },
})
  .system(
    '先立基准：堆参数层',
    '路线一：用显存换更深网络',
    patch(ui, {
      ch3Headline: '同样想更深，三条扩容路有什么差别？',
      ch3Subline: '先建立基准，再逐一放上另两条路线对比',
      ch3ShowDense: true,
      ch3ShowCoT: false,
      ch3ShowLoop: false,
      ch3ShowTokens: false,
      ch3ShowMorFact: false,
    }),
    narrate('把视野拉回全局：第一条路是把网络叠更厚，但每加一层都要多占显存。'),
  )
  .key('ch3_dense')
  .system(
    '对比路线二：写长草稿',
    'CoT 用外部字数换深度',
    patch(ui, { ch3ShowCoT: true }),
    narrate('第二条路是外写思维链草稿，参数不增，但模型得把中间步骤一个个吐出来占满上下文。'),
  )
  .key('ch3_cot')
  .system(
    '对比路线三：潜空间循环',
    '权重不变、内部折返再算',
    patch(ui, { ch3ShowLoop: true }),
    narrate('第三条路就是内部循环：参数固定、外部只吐答案，把思考折叠进潜空间轮数里。'),
  )
  .key('ch3_loop')
  .system(
    '暴露均匀深度的浪费',
    '6 个词全跑 4 轮，虚词也在空转',
    patch(ui, {
      ch3Headline: '但如果每个词都强迫跑满多轮，算力就浪费了',
      ch3Subline: '收起路线总览，聚焦下方 6 个词元的计算轮数分配',
      ch3ShowTokens: true,
      ch3ShowMorFact: false,
    }),
    ch3DepthPatch(false),
    narrate('可每个词都需要想一样久吗？看下面六个词，如果全跑四轮，连“如果”都在白白空转。'),
  )
  .key('ch3_uniform_waste')
  .system(
    '静默观察逐词元早停',
    '少 11 次词块更新（24 步 → 13 步）',
    ch3DepthPatch(true),
    observe(2.2),
  )
  .key('ch3_early_exit_observe')
  .system(
    '批处理代价与 MoR 论文实测',
    'MoR-4 最大批量吞吐最高 2.06×',
    patch(ui, {
      ch3Headline: '逐词元早停：把循环步数留给真正难算的词',
      ch3Subline: '快词等慢词需要路由与连续深度批处理才能换来真实提速',
      ch3ShowMorFact: true,
    }),
    narrate('但批处理里快词要等慢词。MoR 靠逐词路由与连续深度批处理，三百六十兆 MoR-4 吞吐最高达两倍。'),
    hold(4),
  )
  .key('ch3_mor_payoff');

// ---------- 第 4 章：越多轮越强？真实边界在哪？ ----------
const ch4RealBounds = chapter('越多轮越强？真实边界在哪？', {
  layer: 'evidence_bounds',
  from: null,
  description: '核实 Huginn 与 Ouro 论文实测增益收窄、2D 非单调反例与未测硬件边界',
  expected: '知道后段增益不足 0.6 个百分点且无单调保证，区分知识操纵与静态容量，且明确本机未实测',
  context: { evidence: ['ev_huginn_plateau', 'ev_orbit_toy', 'ev_ouro_manipulation', 'ev_local_hw_not_run'] },
})
  .system(
    '前半段循环收益显著',
    'Huginn-3.5B 从 r=1 到 r=8 大幅抬升',
    patch(ui, {
      ch4Headline: '循环次数开得越大，模型就一定越强吗？',
      ch4Subline: '先看 Huginn-3.5B 论文真实评测：r = 1 到 r = 8 的前段表现',
      ch4ShowOuro: false,
      ch4RightMode: 'none',
      ch4OrbitOvershoot: false,
    }),
    revealTo('ch4_huginn_line', 'r = 8'),
    narrate('最后看真实实测。在 Huginn 三点五 B 上，循环从一轮加到八轮，多项基准跃升近三十个百分点。'),
  )
  .key('ch4_huginn_rise')
  .system(
    '静默拉出 r=16 与 r=32',
    'r=16→32 增益均不足 0.6 个百分点',
    patch(ui, { ch4ShowOuro: true }),
    revealTo('ch4_huginn_line', 'r = 32'),
    observe(2.4),
  )
  .key('ch4_huginn_plateau')
  .system(
    '区分实测收窄与 2D 逻辑反例',
    '同表 SciQ 微降；右图示意非单调',
    patch(ui, {
      ch4Headline: '后段增益明显收窄，多走一轮也没有单调保证',
      ch4Subline: '左图三项后段增益均不足 0.6 个百分点（同表 SciQ 由 93.90% 微降至 93.50%）；右图用 2D 反例示意非单调',
      ch4RightMode: 'orbit',
      ch4OrbitOvershoot: false,
      ch4RightNote: '第 3 轮刚好最接近目标解区域；如果继续硬推第 4 轮会发生什么？',
    }),
    narrate('但十六到三十二轮增益明显收窄，同表 SciQ 甚至微降。右侧用二维反例说明为何多算不保证单调。'),
  )
  .key('ch4_orbit_setup')
  .system(
    '静默观察过迭代越界',
    '第 4 轮转离目标区域',
    patch(ui, {
      ch4OrbitOvershoot: true,
      ch4RightNote: '多算一轮反而远离目标：循环次数不是无限单调免费的按钮。',
    }),
    observe(2.2),
  )
  .key('ch4_orbit_overshoot')
  .system(
    '收束两道真实工程边界',
    '知识操纵 vs 静态容量，硬件未实测',
    patch(ui, {
      ch4Headline: '循环赢在“串联推理”，卡在“静态容量与串行延迟”',
      ch4Subline: 'Ouro 论文 §6 控制实验结论与本机未实测硬件边界',
      ch4RightMode: 'bounds',
    }),
    narrate('Ouro 控制实验支持：循环放大的是多步推理，不扩大静态记忆；本机硬件延迟未实测，已显式标出。'),
    hold(4.5),
  )
  .key('ch4_bounds_close');

// ---------- 可选支线：两行算式复核（autoplay: false） ----------
const formulaNote = chapter('用两行算式复核门控与注入', {
  layer: 'formula_layer',
  from: null,
  autoplay: false,
  description: '可选数学表达：单标量更新门缩放与输入注入迭代公式',
  expected: '清楚更新门乘在建议改变量上、每轮通过 Adapter 拼合原题编码',
  context: { evidence: ['ev_gate_toy', 'ev_huginn_arch'] },
})
  .system(
    '复核两行核心算式',
    '切换 ¼ / ½ 验证更新门 + 输入注入',
    patch(ui, { ch5Ready: true }),
    formulaRatioPatch('quarter'),
    narrate('上方可切换四分之一和一半，核对更新门如何缩放改变量负四；下方展示原题编码如何重新注入核心。'),
    fork('回到门控主线', 'ch2_gate_control'),
    hold(4),
  )
  .key('formula_review');

export default work({
  title: '不加参数，大模型怎么“多想几轮”？',
  summary: '拆解 Loop Transformer 如何复用同一套权重在潜空间循环思考、用更新门稳住状态，以及逐词元早停与真实实测边界。',
  audience: '对大模型感兴趣的技术读者与工程师，不预设熟悉张量范数或门控公式',
  pace: { systemLead: 0 },
  context: AUDIENCE_CONTEXT,
  layers: {
    loop_core: layer('共享核心与回流', buildLoopCoreLayer(), { icon: 'flow' }),
    gate_lens: layer('单标量更新门数轴', buildGateLensLayer(), { icon: 'data' }),
    adaptive_compare: layer('三路线与逐词早停', buildAdaptiveDepthLayer(), { icon: 'agent' }),
    evidence_bounds: layer('实测曲线与边界', buildEvidenceBoundsLayer(), { icon: 'data' }),
    formula_layer: layer('可选算式复核', buildFormulaLayer(), { icon: 'doc' }),
  },
  state: {
    ui: {
      // Chapter 1 state
      ch1Headline: '遇到难题，非得把模型做更大、或写满草稿吗？',
      ch1Subline: '先看常规单程直通：题目只穿过一次网络就必须给出答案',
      ch1ProbePos: 'prelude',
      ch1ShowLoopArc: false,
      ch1LoopActive: true,
      ch1ShowInjection: false,
      ch1ShowChart: false,
      ch1R: 1,
      ch1DepthText: '8 层',
      ch1LoopTag: '单程直通，不回流',
      ch1Chart: buildCh1ChartData(1),
      ch1Takeaway: ch1Takeaway(1),

      // Chapter 2 state
      ch2Headline: '连转很多轮，内部数值怎么不跑飞？',
      ch2Subline: '先忘掉整张网络，只盯住模型内部这一个数：−2',
      ch2ShowPoint: false,
      ch2PointLeft: `${GATE_MODEL.xPercent(-2).toFixed(2)}%`,
      ch2PointText: '−2',
      ch2MagText: '数值幅度 2',
      ch2SegKind: 'none',
      ch2Mode: 'pending',
      ch2Note: '先只看内部这一个数：−2',
      ch2ShowRuler: false,
      ch2ShowDistBracket: false,
      ch2ShowProposed: false,
      ch2ShowFullGhost: false,
      ch2ShowControls: false,

      // Chapter 3 state
      ch3Headline: '同样想更深，三条扩容路有什么差别？',
      ch3Subline: '先建立基准，再逐一放上另两条路线对比',
      ch3ShowDense: false,
      ch3ShowCoT: false,
      ch3ShowLoop: false,
      ch3ShowTokens: false,
      ch3ShowMorFact: false,
      ch3Adaptive: false,
      ch3TotalDotsText: '均匀深度：24 次词块更新（6 个词全部跑满 4 轮）',
      ch3BottomNote: '若强迫每个词走完相同轮数，连“如果”“再加”这类虚词也要白白空转 4 轮。',

      // Chapter 4 state
      ch4Headline: '循环次数开得越大，模型就一定越强吗？',
      ch4Subline: '先看 Huginn-3.5B 论文真实评测：r = 1 到 r = 8 的前段表现',
      ch4ShowOuro: false,
      ch4RightMode: 'none',
      ch4OrbitOvershoot: false,
      ch4RightNote: '',

      // Chapter 5 optional formula state
      ch5Ready: false,
      ch5Ratio: 'quarter',
      ch5SubLine: '−2 + ¼ × (−4) = −2 + (−1) = −3   （新幅度 = 3）',
    },
  },
  scenarios: {
    ch1_loop_core: ch1LoopCore,
    ch2_gate_control: ch2GateControl,
    ch3_adaptive_depth: ch3AdaptiveDepth,
    ch4_real_bounds: ch4RealBounds,
    formula_note: formulaNote,
  },
});
