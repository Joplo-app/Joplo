# 一手核实素材与论文来源登记（SOURCES.md）

本项目全部论文架构、公开实测数据与核心边界均经核实原文与公开评估表（最后校正：2026-11-29），并与 `works/loop-transformer.tsx` 挂载的 `work.context`（`shared/tokens.ts`）保持 100% 一致。所有教学示意模型均在画面与 `work.context` 中显式标注为 `illustrative_model`，与真实论文实测数据（`source_fact`）严格分离。

---

## 1. 核实论文清单（`source_fact`）

| Source ID | 论文 / 报告 | 作者与年份 | 公开链接 | 本作品引用的已核实事实与前提条件 |
|---|---|---|---|---|
| `src_ut2018` | *Universal Transformers* | Dehghani et al., 2018 (ICLR 2019) | https://arxiv.org/abs/1807.03819 | 跨深度权重共享（recurrence over depth）与基于 ACT（Adaptive Computation Time）的逐词元动态停止机制（per-position halting）。 |
| `src_loop2023` | *Looped Transformers as Programmable Computers* | Giannou et al., 2023 (ICML 2023) | https://arxiv.org/abs/2301.13196 | **前提限定**：在**专门构造的固定浅层权重**与**理论无界内存/宽度**前提下，经反馈循环可模拟单指令集 SUBLEQ，实现通用可编程计算。 |
| `src_huginn2025` | *Scaling up Test-Time Compute with Latent Reasoning: A Recurrent Depth Approach* (Huginn-3.5B) | Geiping et al., Feb 2025 | https://arxiv.org/abs/2502.05171 | ① 3.5B 参数、800B tokens 最终检查点（`huginn-0125`），结构为 2 层 Prelude + 4 层共享 Recurrent Core + 2 层 Coda；② 每轮通过 Adapter 重新注入 Prelude 编码（Input Injection）以防漂移与遗忘；③ `huginn-0125` 800B 最终检查点实测：ARC-Easy `34.89% (r=1) -> 65.11% (r=8) -> 69.49% (r=16) -> 69.91% (r=32)`（r=16→32 增 `+0.42` 个百分点）；HellaSwag `29.34% -> 58.54% -> 64.67% -> 65.21%`（增 `+0.54` 个百分点）；MMLU `23.60% -> 25.29% -> 31.25% -> 31.38%`（增 `+0.13` 个百分点）；同表 SciQ 由 `93.90%` 微降至 `93.50%`；同检查点 GSM8K CoT 在 `r=1` 为 `0.00% / 0.00%`（不混用 180B 早期检查点的 `0.15%`），`r=32` 为 `34.80% strict / 42.08% flexible`（中间步未插值）。 |
| `src_mor2025` | *Mixture-of-Recursions: Learning Dynamic Recursive Depths for Adaptive Token-Level Computation* | Bae et al., Jul 2025 (NeurIPS, v3 §3.3 / Fig. 4a / Appendix E) | https://arxiv.org/abs/2507.10524 | **严格区分两组配置**：① 360M 基准规模、**MoR-4** 在论文最大批处理设置（MoR-4 `batch=51` vs baseline `32`，计时不含 KV 写入与更新，存在少量质量取舍）下实测生成吞吐最高达传统 Transformer 的 **`2.06×`**（本机未复现，`testStatus: not_run`）；② 另一组 **`N_r=3`** 参数节省配置约使用 `1/3` 非嵌入参数。不混用两组配置，也不将 v1 摘要数字写成批大小区间。 |
| `src_ouro2025` | *Scaling Latent Reasoning via Looped Language Models* (Ouro) | ByteDance Seed et al., Oct 2025 | https://arxiv.org/abs/2510.25741 | ① Ouro-1.4B（24 层参数共享栈，7.7T tokens 预训练，评估最大 `R=4` 步）：MATH-500 `82.40%`、GSM8K `78.92%`、MMLU **`67.35%`**；② Ouro-2.6B（`R=4` 步）：MATH-500 `90.85%`、GSM8K **`81.58%`**、MMLU `74.6%`；③ 论文 §6 在 **1M–40M 模型**上的合成知识操纵与人物记忆控制实验支持「循环放大知识操纵而非静态记忆容量」的结论；④ 用同一套权重的串行测试时循环换取计算深度，会带来顺序延迟与跨步 KV 缓存管理开销。 |

---

## 2. 教学示意模型与未测边界登记（与 `work.context.evidence` 一一对应）

- **`ev_gate_toy` — 单标量更新门数轴（第 2 章）**：`kind: illustrative_model`，公式 `新值 = 旧值 + Gate × 建议改变量`（起点 `−2`，建议改变量 `−4`，比例 `1 / 0.25 / 0.5`）。仅用于建立「数值幅度」与「更新门缩放建议改变量而非旧值」的直觉（明确区别于 Ouro 的早停退出门），不证明真实大模型训练稳定。
- **`ev_tokens_toy` — 六词元早停算力点数（第 3 章）**：`kind: illustrative_model`，例句 `如果 7×8 再加 19 等于 ？` 的 1–4 轮点数演示（24 步 → 13 步，少 11 次词块更新），非真实模型内部激活导出，且不直接等同于真实吞吐倍数。
- **`ev_orbit_toy` — 2D 旋转轨道越界反例（第 4 章）**：`kind: illustrative_model`，用人工二维圆周旋转步进（第 3 轮最接近目标，第 4 轮转离）说明「多迭代一轮无单调逼近保证」，非真实隐状态 PCA 投影，也不直接作为左侧实测平台的因果解释。
- **`ev_local_hw_not_run` — 本机硬件延迟、吞吐与显存占用**：`kind: unknown`，`testStatus: not_run`。本作品未在本机 GPU 运行任何真实端到端延迟、显存或吞吐基准测试。
