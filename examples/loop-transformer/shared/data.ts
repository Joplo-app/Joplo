/**
 * Loop Transformer 纯几何样片数据与同源计算模型。
 *
 * 事实依据与示意边界：
 * - 架构事实：Universal Transformer (Dehghani et al., 2018)、Recurrent Depth / Latent Reasoning
 *   (Saunshi et al., 2025; Geiping et al., 2025)、中段循环 + Per-Token Gate 架构（Z.ai GLM-5.4, 2026）。
 * - 示意数值：18 根等比层条（4 前段 + 10 中段共享 + 4 后段）与 −2 标量数轴均为教学操作模型；
 *   所有长度严格按共同线性尺度计算（基准满格 = 48 层），不虚构未实测准确率或延迟数字。
 */

export const PALETTE = {
  void: '#0d0f14',
  slate: '#2c3344',
  slateBright: '#47526b',
  coral: '#e86a4a',
  coralSoft: 'rgba(232, 106, 74, 0.18)',
  sky: '#38bdf8',
  skySoft: 'rgba(56, 189, 248, 0.16)',
  amber: '#f5b041',
  emerald: '#34d399',
  emeraldSoft: 'rgba(52, 211, 153, 0.16)',
  danger: '#f87171',
  dangerSoft: 'rgba(248, 113, 113, 0.16)',
  ink: '#f3f4f6',
  muted: '#8b95a9',
  faint: '#4b5568',
} as const;

export const SOURCES = {
  ut: 'Universal Transformers · Dehghani et al., 2018',
  latent: 'Recurrent Depth / Latent Reasoning · Geiping et al., 2025',
  glm: 'Middle-Block Loop + Per-Token Gate · Z.ai GLM-5.4 Technical Report, 2026',
} as const;

/** 经典反直觉推理题：手算可得 3 人 3 小时 3 件 → 6 人 6 小时 12 件；用作教学锚点，不冒充特定模型的实跑记录。 */
export const RIDDLE = '3 人 3 小时造 3 件  →  6 人 6 小时造 ___ 件？';

/** 18 根视觉层条：0..3 为前段 Prelude (4)，4..13 为中段共享循环层 (10)，14..17 为后段 Coda (4)。 */
export const LAYER_INDICES = Array.from({ length: 18 }, (_, i) => i);
export const isCoreLayer = (idx: number) => idx >= 4 && idx <= 13;

/** 一维标量门控教学模型（同源计算，画面坐标、量尺和标签共用同一份结果）。 */
export const GATE_START = -2;
export const GATE_PROPOSED = -4;
export const GATE_TICKS = [-7, -6, -5, -4, -3, -2, -1, 0, 1, 2] as const;
export const gatePct = (n: number) => `${((n + 7) / 9) * 100}%`;
export const gateSpanPct = (a: number, b: number) => `${(Math.abs(b - a) / 9) * 100}%`;
export function computeGateStep(ratio: number) {
  const accepted = GATE_PROPOSED * ratio;
  const next = GATE_START + accepted;
  return { start: GATE_START, proposed: GATE_PROPOSED, ratio, accepted, next, magnitude: Math.abs(next) };
}
export const GATE_FULL = computeGateStep(1);       // -2 + (-4) = -6, magnitude 6
export const GATE_QUARTER = computeGateStep(0.25); // -2 + (-1) = -3, magnitude 3

/** 按词计算量对比词序列（固定 2 遍 vs 按难度自适应遍数）。 */
export const MATH_WORDS = [
  { text: '求', fixed: 2, adaptive: 1, hard: false },
  { text: '∫', fixed: 2, adaptive: 4, hard: true },
  { text: 'x²', fixed: 2, adaptive: 2, hard: false },
  { text: 'dx', fixed: 2, adaptive: 1, hard: false },
  { text: '=', fixed: 2, adaptive: 1, hard: false },
  { text: 'x³/3', fixed: 2, adaptive: 4, hard: true },
] as const;

export type LoopChoice = '1' | '2' | '4';

const MAX_LAYERS = 48; // 4 + 4×10 + 4：严格线性公共比例尺
const pctOf48 = (layers: number) => Number(((layers / MAX_LAYERS) * 100).toFixed(1));

export type LoopSpec = {
  loops: number;
  label: string;
  /** 共享块固定权重规模（18 层基础参数，按同一 48 层满格尺 = 37.5%，跨档位纹丝不动）。 */
  weightsPct: number;
  weightsLabel: string;
  /** 单步前向等效经过层数（4 + r×10 + 4，严格线性等比）。 */
  effectiveDepthPct: number;
  depthLabel: string;
  /** 结构调用计数。 */
  callsLabel: string;
  note: string;
};

export const LOOP_SPECS: Record<LoopChoice, LoopSpec> = {
  '1': {
    loops: 1,
    label: 'Loop ×1 · 单次直通',
    weightsPct: pctOf48(18),
    weightsLabel: '基础权重 18 层（1.0× 不变）',
    effectiveDepthPct: pctOf48(18),
    depthLabel: '经过 18 层（4 + 1×10 + 4）',
    callsLabel: '共享中段调用 1 次',
    note: '每层只过一遍：参数与计算深度同为基准 18 层；面对复杂多步题容易深度不足。',
  },
  '2': {
    loops: 2,
    label: 'Loop ×2 · 中段双循环',
    weightsPct: pctOf48(18),
    weightsLabel: '基础权重 18 层（1.0× 不变）',
    effectiveDepthPct: pctOf48(28),
    depthLabel: '经过 28 层（4 + 2×10 + 4）',
    callsLabel: '共享中段调用 2 次',
    note: '同一组中段权重跑两遍：共享块参数量不变，单步计算量上升；真实延迟与收益视实现与任务而定。',
  },
  '4': {
    loops: 4,
    label: 'Loop ×4 · 四轮循环',
    weightsPct: pctOf48(18),
    weightsLabel: '基础权重 18 层（1.0× 不变）',
    effectiveDepthPct: pctOf48(48),
    depthLabel: '经过 48 层（4 + 4×10 + 4）',
    callsLabel: '共享中段调用 4 次',
    note: '调用次数增至 4 轮：共享权重仍锁定 1.0×，但单步算力与耗时上升，且并不保证每道题单调变准。',
  },
};
