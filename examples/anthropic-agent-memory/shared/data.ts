/**
 * Verified empirical data from Anthropic Engineering:
 * "The components of agent memory" (Published Nov 6, 2026, Lance Martin).
 *
 * Every benchmark figure comes directly from the essay body and figure alt-texts.
 * Where multi-step trajectory midpoints are interpolated to illustrate the published
 * curve shape (Mt. Moon action progress, Stainless dreaming token scaling), they are
 * explicitly marked as illustrative trend curves anchored on the exact reported endpoints.
 */

export const SOURCE_META = {
  title: 'The components of agent memory',
  publisher: 'Anthropic Engineering',
  date: '2026-11-06',
  author: 'Lance Martin',
};

/** Figure 3: CL-Bench 1.0 database task mean reward (stateless baseline vs persistent memory store). */
export const CL_BENCH_MODELS = [
  { id: 'cl_s46', model: 'Sonnet 4.6', baseline: 0.33, memory: 0.364, note: '散落未验证猜想' },
  { id: 'cl_s5', model: 'Sonnet 5', baseline: 0.306, memory: 0.61, deltaBadge: '+0.304' },
  { id: 'cl_o47', model: 'Opus 4.7', baseline: 0.383, memory: 0.7, deltaBadge: '+0.317' },
  { id: 'cl_o5', model: 'Opus 5', baseline: 0.564, memory: 0.828, deltaBadge: '首个闭环' },
  { id: 'cl_s55', model: 'Sonnet 5.5', baseline: 0.644, memory: 0.833 },
  { id: 'cl_o55', model: 'Opus 5.5', baseline: 0.655, memory: 0.838, deltaBadge: '最高 0.838' },
];

/** Figure 5 (left): Sonnet 4.6 jump when explicitly steered to read memory & test theories. */
export const SONNET46_STEERING = [
  { id: 'st_base', mode: '无记忆基线', score: 0.33 },
  { id: 'st_mem', mode: '仅开放记忆目录', score: 0.364 },
  { id: 'st_ref', mode: '提示读笔记+验假设', score: 0.641, deltaBadge: '近乎翻倍' },
];

/** Figure 5 (right): Magnitude of memory-gain LOSS when constrained by "record only failures". */
export const RIGID_RULE_LOSS = [
  { id: 'rl_s46', model: 'Sonnet 4.6', loss: 0.02, deltaBadge: '−0.020' },
  { id: 'rl_o47', model: 'Opus 4.7', loss: 0.15, deltaBadge: '−0.150' },
  { id: 'rl_o5', model: 'Opus 5', loss: 0.234, deltaBadge: '−0.234 收益重挫' },
];

/**
 * Figure 8: Pokémon Red Mt. Moon → Cerulean progress over 3,000 cumulative actions.
 * Exact reported milestones: Memory + Dreaming reaches Cerulean (100%) at action 1,935;
 * Raw memory falls off ledge 3x and backtracks to Pewter; No memory never reaches Cerulean.
 * Intermediate points reflect the Figure 8 trajectory trend (labeled 趋势示意 on stage).
 */
export const MT_MOON_CURVE = [
  { id: 'mm_0', step: '0 步', dream: 28, raw: 28, none: 28 },
  { id: 'mm_500', step: '500', dream: 36, raw: 22, none: 30 },
  { id: 'mm_1000', step: '1,000', dream: 58, raw: 14, none: 34 },
  { id: 'mm_1500', step: '1,500', dream: 82, raw: 10, none: 32 },
  { id: 'mm_1935', step: '1,935', dream: 100, raw: 6, none: 35 },
  { id: 'mm_3000', step: '3,000', dream: 100, raw: 6, none: 36 },
];

/**
 * Figure 10: Stainless internal corpus (~350,000 files, ~420M tokens, 25 graded questions).
 * Exact reported endpoints:
 * - Search alone: flat 53%
 * - Wiki alone: 13% (2 sessions / 2M tokens) → 48% (128 sessions / 128M tokens)
 * - Wiki + Search: 54% → 61% (and saves ~20,000 tokens per question)
 * Intermediate points (8 / 32 sessions) are illustrative trend points labeled on stage.
 */
export const STAINLESS_CURVE = [
  { id: 'ss_2', sessions: '2 轮', wikiSearch: 54, searchOnly: 53, wikiOnly: 13 },
  { id: 'ss_8', sessions: '8 轮', wikiSearch: 56, searchOnly: 53, wikiOnly: 25 },
  { id: 'ss_32', sessions: '32 轮', wikiSearch: 59, searchOnly: 53, wikiOnly: 39 },
  { id: 'ss_128', sessions: '128 轮', wikiSearch: 61, searchOnly: 53, wikiOnly: 48 },
];

/** Figure 11 & 12: Cross-doc Merger Q&A vs Single-doc LAB lookup & Borges bloat. */
export const MERGER_VS_SEARCH = [
  { id: 'mg_search', method: '仅用搜索工具', accuracy: 73 },
  { id: 'mg_wiki', method: '配合 Wiki 地图', accuracy: 87, deltaBadge: '+14 分' },
];

export const BORGES_BLOAT = [
  { id: 'bg_raw', source: '原始语料（10 份）', kb: 115, locked: true, lockedLabel: '原件基准' },
  { id: 'bg_wiki', source: '生成 Wiki（68 页）', kb: 203, deltaBadge: '1.77× 反而更厚' },
];

/** Figure 14: LAB contract terms survival before vs after self-reflected dreaming instructions. */
export const CONTRACT_SURVIVAL = [
  { id: 'ct_shared', method: '4 Agent 共写总表', pct: 72, note: '41 / 57 条（互相覆盖）' },
  { id: 'ct_perdoc', method: '一合同独立一页·逐字摘录', pct: 100, deltaBadge: '57 / 57 全保留' },
];

/** Mt. Moon note before/after offline Dreaming check against ground-truth transcript. */
export const MT_MOON_NOTE_WRONG = {
  landmark: '精灵中心位于月见山东侧（错误）',
  status: 'Mt Moon DONE（误判已穿过）',
  nextMove: '继续向东走 → 踩下单向悬崖 ×3',
  groundTruth: '未核对原始对话日志',
};

export const MT_MOON_NOTE_FIXED = {
  landmark: '精灵中心位于月见山西侧入口（已修正）',
  status: '尚未穿过月见山，需重进洞口',
  nextMove: '折返西侧洞口 → 穿洞直达华蓝市',
  groundTruth: 'Dreaming 回查原始 Transcript 纠偏',
};
