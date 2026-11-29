/**
 * Geiping et al. (2025) Recurrent-Depth 架构纯几何演示数据（同源计算，无卡片文案数组）。
 *
 * 事实与示意边界：
 * - 来源事实（source_fact）：Geiping et al. (2025), arXiv:2502.05171
 *   - Prelude → Recurrent Block R_θ × r → Coda 结构，且输入编码 e 在每轮回流中提供稳定参照；
 *   - 表 4（180B 训练 token 早期检查点 · WinoGrande）：r=1 为 53.75%，r=32 为 52.88%（两个孤立观测点，不连假曲线）。
 * - 教学示意（illustrative_model）：90° 旋转反例算子与 5 维连续数值针仅表达逻辑结构，非真实激活或硬件实测。
 */

export const COLORS = {
  bg: '#0c0f15',
  panel: '#141923',
  panelBorder: 'rgba(148, 163, 184, 0.22)',
  slate: '#2a3242',
  slateBright: '#475569',
  slateText: '#cbd5e1',
  muted: '#94a3b8',
  faint: '#475569',
  ink: '#f1f5f9',
  coral: '#f97316',
  coralSoft: 'rgba(249, 115, 22, 0.16)',
  sky: '#38bdf8',
  skySoft: 'rgba(56, 189, 248, 0.16)',
  emerald: '#34d399',
  emeraldSoft: 'rgba(52, 211, 153, 0.16)',
  amber: '#fbbf24',
  amberSoft: 'rgba(251, 191, 36, 0.15)',
  danger: '#f87171',
  dangerSoft: 'rgba(248, 113, 113, 0.16)',
} as const;

export const PAPER_SHORT = 'Geiping et al. (2025) · arXiv:2502.05171';

/** 90° 顺时针旋转逻辑反例（独立数学核对：(-1,0) -> (0,-1) -> (1,0) -> (0,1) 对固定目标 (1,0) 的欧氏距离）。 */
export const ROT_STATES = {
  r0: { x: 70, y: 150, coord: '(−1, 0)', dist: '2.00', calls: '0 次', tone: 'sky' as const },
  r1: { x: 150, y: 230, coord: '(0, −1)', dist: '1.41 ↓', calls: '1 次', tone: 'sky' as const },
  r2: { x: 230, y: 150, coord: '(1, 0)', dist: '0.00 ✓', calls: '2 次', tone: 'emerald' as const },
  r3: { x: 150, y: 70, coord: '(0, 1)', dist: '1.41 ↑', calls: '3 次', tone: 'danger' as const },
} as const;

/** Geiping et al. (2025) Table 4 真实孤立观测点（180B 早期检查点 · WinoGrande，严禁连线）。 */
export const TABLE4_OBS = [
  { r: 'r = 1', acc: 53.75, yPx: 62 },
  { r: 'r = 32', acc: 52.88, yPx: 112 },
] as const;

/** 隐状态连续数值针（教学示意向量，非自然语言句子）。 */
export const LATENT_NEEDLES_PASS1 = [
  { label: 'h[0]', val: 0.72, pct: 72, sign: '+' },
  { label: 'h[1]', val: -0.45, pct: 45, sign: '−' },
  { label: 'h[2]', val: 0.28, pct: 28, sign: '+' },
  { label: 'h[3]', val: -0.82, pct: 82, sign: '−' },
  { label: 'h[4]', val: 0.54, pct: 54, sign: '+' },
] as const;

export const LATENT_NEEDLES_PASS2 = [
  { label: 'h[0]', val: -0.34, pct: 34, sign: '−' },
  { label: 'h[1]', val: 0.86, pct: 86, sign: '+' },
  { label: 'h[2]', val: -0.61, pct: 61, sign: '−' },
  { label: 'h[3]', val: 0.42, pct: 42, sign: '+' },
  { label: 'h[4]', val: -0.78, pct: 78, sign: '−' },
] as const;

export type IterChoice = '1' | '2' | '3';

export const ITER_NOTES: Record<IterChoice, string> = {
  '1': 'r = 1：共享块权重 |θ| 锁定在 1×（占共同 3× 尺的 1/3），调用次数为 1×。',
  '2': 'r = 2：共享块权重 |θ| 像素长度完全不变（1×），调用次数翻倍到 2×。',
  '3': 'r = 3：权重 |θ| 依然锁死 1× 不增；计算量升至 3×，真实耗时与收益仍待实测。',
};
