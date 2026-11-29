import type { AudienceContext } from '@joplo-app/kit';

/**
 * 视觉系统与单一事实数据源（Visual System & Single Source of Truth）
 * - 1280×800 逻辑画布，顶部安全区 y < 92，底部字幕安全区 y > 688
 * - 全篇固定色义映射（绝不跨章漂移）
 * - 所有论文数据、精度、实验条件与教学算式单一权威来源，与 SOURCES.md 100% 一致
 */
export const STAGE = {
  w: 1280,
  h: 800,
  padX: 72,
  safeTop: 92,
  safeBottom: 688,
} as const;

export const COLOR = {
  bg: '#faf9f6',
  surface: '#ffffff',
  surfaceSubtle: '#f4f4f1',
  ink: '#18181b',
  muted: '#52525b',
  faint: '#71717a',
  border: '#e4e4e7',
  borderStrong: '#d4d4d8',

  // 固定语义色（全篇唯一含义）
  invariant: '#059669',      // 锁定权重 / 不变量 / 早停省算
  invariantSoft: '#ecfdf5',
  invariantBorder: '#a7f3d0',

  compute: '#ea580c',        // 活跃循环 / 计算深度 / 建议改变量 / 深算词元
  computeSoft: '#fff7ed',
  computeBorder: '#fed7aa',

  anchor: '#2563eb',         // 原题输入注入 / 实测基准曲线
  anchorSoft: '#eff6ff',
  anchorBorder: '#bfdbfe',

  caution: '#d97706',        // 过迭代反例 / 未测断口
  cautionSoft: '#fffbeb',
  cautionBorder: '#fde68a',

  danger: '#dc2626',         // 全收越界参照
  dangerSoft: '#fef2f2',
} as const;

export const TYPE = {
  h1: { fontSize: 28, fontWeight: 700, lineHeight: 1.25, letterSpacing: '-0.02em' },
  h2: { fontSize: 20, fontWeight: 700, lineHeight: 1.3 },
  label: { fontSize: 16, fontWeight: 600, lineHeight: 1.35 },
  body: { fontSize: 15, fontWeight: 400, lineHeight: 1.45 },
  caption: { fontSize: 13, fontWeight: 500, lineHeight: 1.4 },
  mono: { fontSize: 14, fontWeight: 600, fontFamily: 'ui-monospace, SFMono-Regular, Menlo, Monaco, monospace' },
} as const;

// ---------- 第 1 章数据：Huginn-3.5B 真实结构（arXiv:2502.05171） ----------
export const HUGINN_ARCH = {
  paramsB: 3.5,
  preludeLayers: 2,
  coreLayers: 4,
  codaLayers: 2,
  effectiveDepth: (r: number) => 2 + 4 * r + 2,
} as const;

export type LoopStepChoice = 1 | 4 | 8;

export function buildCh1ChartData(r: LoopStepChoice) {
  const depth = HUGINN_ARCH.effectiveDepth(r);
  return [
    {
      id: 'bar_params',
      metric: '物理权重层（3.5B）',
      val: 8,
      locked: true,
      lockedLabel: '固定 8 层权重',
      color: 'emerald',
    },
    {
      id: 'bar_depth',
      metric: `等效计算深度（r=${r}）`,
      val: depth,
      deltaBadge: r === 1 ? '单程 1×' : `放大 ${(depth / 8).toFixed(1)}×`,
      color: 'orange',
    },
  ];
}

export function ch1Takeaway(r: LoopStepChoice): string {
  const depth = HUGINN_ARCH.effectiveDepth(r);
  if (r === 1) return 'r = 1 轮：单程直通不回流，权重 3.5B 不变，等效计算深度 8 层';
  if (r === 4) return `r = 4 轮：权重仍是 3.5B，共享核心连转 4 遍，等效展开到 ${depth} 层`;
  return `r = 8 轮：权重纹丝不动（仍是 3.5B），等效计算深度拉长到 ${depth} 层`;
}

// ---------- 第 2 章数据：单标量门控数轴（纯教学示意，单一算式派生） ----------
export const GATE_MODEL = {
  start: -2,
  proposed: -4,
  minTick: -7,
  maxTick: 1,
  landing: (ratio: number) => -2 + ratio * -4,
  xPercent: (v: number) => ((v - -7) / (1 - -7)) * 100, // [-7, 1] -> [0%, 100%]
} as const;

export type GateMode = 'full' | 'quarter' | 'half';
export type GateUiMode = GateMode | 'pending';

export function gateReading(mode: GateMode) {
  const ratio = mode === 'full' ? 1 : mode === 'quarter' ? 0.25 : 0.5;
  const delta = ratio * GATE_MODEL.proposed;
  const val = GATE_MODEL.start + delta;
  const mag = Math.abs(val);
  return {
    ratio,
    delta,
    val,
    mag,
    xPct: `${GATE_MODEL.xPercent(val).toFixed(2)}%`,
    valText: `${val}`,
    magText: `数值幅度 ${mag}`,
    summary:
      mode === 'full'
        ? `起点 −2 全收 −4 落在 ${val}，离零 ${mag} 格（幅度变为原来的 3 倍）`
        : mode === 'quarter'
          ? `Gate = ¼ 只采纳 −1（建议 −4 的四分之一），落在 ${val}，离零 ${mag} 格`
          : `Gate = ½ 采纳 −2（建议 −4 的一半），落在 ${val}，离零 ${mag} 格（比例乘在 −4 上）`,
  };
}

// ---------- 第 3 章数据：贯穿例句 6 词元（逐词元早停示意） ----------
export const SPECIMEN_TOKENS = [
  { id: 'tok_0', text: '如果', role: '虚词', uniform: 4, adaptive: 1 },
  { id: 'tok_1', text: '7×8', role: '乘法', uniform: 4, adaptive: 2 },
  { id: 'tok_2', text: '再加', role: '连接', uniform: 4, adaptive: 1 },
  { id: 'tok_3', text: '19', role: '数值', uniform: 4, adaptive: 2 },
  { id: 'tok_4', text: '等于', role: '汇总', uniform: 4, adaptive: 3 },
  { id: 'tok_5', text: '？', role: '作答', uniform: 4, adaptive: 4 },
] as const;

// ---------- 第 4 章数据：Huginn-3.5B 核实实测表（arXiv:2502.05171, huginn-0125 800B） ----------
export const HUGINN_BENCHMARK = [
  { id: 'pt_r1', step: 'r = 1', arcEasy: 34.89, hellaswag: 29.34, mmlu: 23.60 },
  { id: 'pt_r8', step: 'r = 8', arcEasy: 65.11, hellaswag: 58.54, mmlu: 25.29 },
  { id: 'pt_r16', step: 'r = 16', arcEasy: 69.49, hellaswag: 64.67, mmlu: 31.25 },
  { id: 'pt_r32', step: 'r = 32', arcEasy: 69.91, hellaswag: 65.21, mmlu: 31.38 },
] as const;

// Ouro 孤立实测点（arXiv:2510.25741 原表精度），主舞台仅放关键 MATH-500 对比，细分项在 work.context
export const OURO_ISOLATED = [
  { model: 'Ouro-1.4B (R=4)', math500: '82.40%', gsm8k: '78.92%', mmlu: '67.35%' },
  { model: 'Ouro-2.6B (R=4)', math500: '90.85%', gsm8k: '81.58%', mmlu: '74.6%' },
] as const;

// 2D 轨道越界反例（教学示意：圆心 (142, 144)、半径 98px 精确圆周上的 4 个旋转落点）
export const ORBIT_POINTS = [
  { step: 1, x: 47, y: 169, label: '第 1 轮', distLabel: '距目标远' },
  { step: 2, x: 67, y: 81, label: '第 2 轮', distLabel: '正在逼近' },
  { step: 3, x: 172, y: 51, label: '第 3 轮', distLabel: '最接近目标' },
  { step: 4, x: 239, y: 127, label: '第 4 轮', distLabel: '多走一轮反而越过' },
] as const;

// ---------- 公开证据抽屉（work.context，与 assets/SOURCES.md 100% 一致） ----------
export const AUDIENCE_CONTEXT: AudienceContext = {
  sources: {
    src_ut2018: {
      title: 'Universal Transformers (Dehghani et al., ICLR 2019)',
      url: 'https://arxiv.org/abs/1807.03819',
      citation: '跨深度权重共享与 ACT 逐词元动态早停的奠基工作',
    },
    src_loop2023: {
      title: 'Looped Transformers as Programmable Computers (Giannou et al., ICML 2023)',
      url: 'https://arxiv.org/abs/2301.13196',
      citation: '证明专门构造的固定浅层权重在理论无界内存/宽度前提下，经反馈循环可模拟 SUBLEQ 通用计算',
    },
    src_huginn2025: {
      title: 'Scaling up Test-Time Compute with Latent Reasoning: A Recurrent Depth Approach (Geiping et al., 2025)',
      url: 'https://arxiv.org/abs/2502.05171',
      citation: 'Huginn-3.5B（huginn-0125，800B 最终检查点）：2 层 Prelude + 4 层共享 Core + 2 层 Coda，含输入注入与 r=1..32 实测表',
    },
    src_mor2025: {
      title: 'Mixture-of-Recursions (Bae et al., NeurIPS 2025, v3 §3.3 / Fig. 4a / Appendix E)',
      url: 'https://arxiv.org/abs/2507.10524',
      citation: '逐词元动态路由分配递归深度 + 递归级 KV 缓存；360M 规模 MoR-4 最大批量吞吐最高达 2.06×；另 N_r=3 节省约 2/3 非嵌入参数',
    },
    src_ouro2025: {
      title: 'Scaling Latent Reasoning via Looped Language Models (ByteDance Seed et al., 2025)',
      url: 'https://arxiv.org/abs/2510.25741',
      citation: 'Ouro-1.4B/2.6B（7.7T tokens，R=4）原表实测与 §6（1M–40M 模型）合成知识操纵 vs 人物记忆控制实验',
    },
  },
  evidence: {
    ev_huginn_arch: {
      statement: 'Huginn-3.5B 参数固定为 3.5B（2 层 Prelude + 4 层共享核心 + 2 层 Coda），每循环 1 次等效增加 4 层计算深度，并在每轮核心入口通过 Adapter 重新注入原始输入编码（Input Injection）。',
      kind: 'source_fact',
      sourceRefs: ['src_huginn2025', 'src_loop2023'],
      conditions: ['模型版本 huginn-0125（800B 最终检查点）；Giannou (2023) 理论通用性依赖专门构造权重与理论无界内存/宽度前提'],
    },
    ev_gate_toy: {
      statement: '第 2 章单标量更新门数轴（新值 = 旧值 + Gate × 建议改变量）为教学示意模型，用于建立「数值幅度」与「更新门缩放改变量而非旧值」的直觉（区别于 Ouro 的早停退出门），不证明真实高维 Transformer 训练稳定。',
      kind: 'illustrative_model',
      conditions: ['起点 -2，建议改变量 -4，缩放比例 1 / 0.25 / 0.5'],
      unknowns: ['真实高维网络在不同学习率、归一化与步数分布下的梯度稳定性需按具体训练实验判定'],
    },
    ev_tokens_toy: {
      statement: '第 3 章六词元算力点数（如果 / 7×8 / 再加 / 19 / 等于 / ？；24 步降至 13 步，少 11 次词块更新）为教学示意模型，用于直观说明逐词元不同递归深度概念，非真实模型内部激活导出，亦不等同于真实吞吐倍数。',
      kind: 'illustrative_model',
      conditions: ['人工设定的 1–4 轮示意分配；实际提速受「快词等慢词」批处理气泡约束'],
    },
    ev_mor_throughput: {
      statement: 'MoR（v3 §3.3 / 图 4a / 附录 E）在 360M 基准规模、MoR-4 论文最大批处理设置（MoR-4 batch=51 vs baseline 32）下实测生成吞吐最高达传统 Transformer 的 2.06×；另一组 N_r=3 配置约使用 1/3 非嵌入参数。',
      kind: 'source_fact',
      sourceRefs: ['src_mor2025', 'src_ut2018'],
      conditions: [
        '论文最大批量计时不含 KV 写入与更新，且存在少量质量取舍',
        '2.06×（MoR-4）与约 1/3 非嵌入参数（N_r=3）分属不同配置，不可混为单一配置',
        '本机未复现该吞吐实验',
      ],
      testStatus: 'not_run',
    },
    ev_huginn_plateau: {
      statement: 'Huginn-3.5B（800B 最终检查点）在 ARC-Easy（34.89%→65.11%→69.49%→69.91%）、HellaSwag（29.34%→58.54%→64.67%→65.21%）与 MMLU（23.60%→25.29%→31.25%→31.38%）上，r=16 到 r=32 增益分别为 +0.42、+0.54、+0.13 个百分点（均不足 0.6 个百分点）；同表 SciQ 甚至由 93.90% 微降至 93.50%。',
      kind: 'source_fact',
      sourceRefs: ['src_huginn2025'],
      conditions: ['huginn-0125 800B 最终检查点公开评估表；同检查点 GSM8K CoT 在 r=1 为 0.00% / 0.00%，r=32 为 34.80% strict / 42.08% flexible（未对中间步数做插值）'],
    },
    ev_orbit_toy: {
      statement: '第 4 章右侧 2D 旋转轨道（第 3 轮最接近目标解区域，第 4 轮转离目标）为教学示意反例，仅用于说明「多迭代一轮没有单调逼近保证」，并非真实 Huginn 隐状态 PCA 投影，也不直接归因解释左侧真实基准平台。',
      kind: 'illustrative_model',
      conditions: ['圆心 (142, 144)、半径 98px 的人工二维旋转示意'],
    },
    ev_ouro_manipulation: {
      statement: 'Ouro-1.4B（R=4）实测 MATH-500 82.40%、GSM8K 78.92%、MMLU 67.35%；Ouro-2.6B（R=4）实测 MATH-500 90.85%、GSM8K 81.58%、MMLU 74.6%。论文 §6 在 1M–40M 模型上的合成知识操纵与人物记忆控制实验支持「循环放大知识操纵而非静态记忆容量」的结论。',
      kind: 'source_fact',
      sourceRefs: ['src_ouro2025'],
      conditions: ['7.7T tokens 预训练，最大循环步 R=4；控制实验模型规模为 1M–40M'],
    },
    ev_local_hw_not_run: {
      statement: '用同一套权重的串行测试时循环换取计算深度，会增加单词元顺序计算时间并带来跨步 KV Cache 调度开销；本作品未在本机 GPU 上运行任何端到端延迟、显存或吞吐基准测试。',
      kind: 'unknown',
      sourceRefs: ['src_ouro2025'],
      testStatus: 'not_run',
      unknowns: ['具体硬件（如消费级显卡 vs H100）在不同 batch size 与 r 值下的真实 TTFT 与 TPOT'],
    },
  },
};
