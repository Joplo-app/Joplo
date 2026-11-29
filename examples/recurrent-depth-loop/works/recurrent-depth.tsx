/**
 * Fixture 1（概念与技术审查）：Recurrent Depth 循环计算（Geiping et al., 2025）
 *
 * 彻底去 PPT 化 + 零 ? 点击负担：
 * - 启用 @joplo-app/plugin-content，每一层均使用 <Canvas w={1280} h={800} drift={false}>，motion / enter 真实运行；
 * - Mechanism：同一胶囊真实从 Prelude → 共享块出口 → 绕右侧回流弧 → 再次进入共享块 → Coda 读出；
 * - Compare：三条裸露物理轨道（1 块循环 vs 3 块物理堆高 vs 1 块+长草稿词带），零三栏文字卡片；
 * - Limits：三场纯几何视觉实验（90° 旋转反例 + 论文表 4 孤立点 / 断开的未测探针口 / 连续数值针与读出分家），零 PPT 卡片墙；
 * - Verify：固定 domain={[0, 3]} BarChart（权重条像素宽度纹丝不动）+ 同源派生结论；
 * - 完整论文出处与未测清单收敛在底栏安静的「来源与证据」抽屉（work.context）。
 */
import { $, chapter, done, highlight, hold, layer, narrate, patch, work } from '@joplo-app/kit';
import { CompareLayer, LimitsLayer, MechanismLayer, VerifyLayer } from '../shared/world.tsx';

const setUi = (v: Record<string, string | number | boolean>) => patch($.ui, v);

// Scene 1: 固定深度基线与核心问题（Frame 0 极简）
const problem = chapter('固定深度基线遇到什么瓶颈？', {
  layer: 'mechanism',
  description: '先看单次穿越基线，再问如何不加参数增加计算',
  expected: '理解固定深度基线中深度与计算的关系，并明确该基线不代表所有模型',
  context: { evidence: ['E_ARCH'] },
})
  .system(
    '固定深度基线',
    '单次前向：每个词只穿过一次核心块',
    setUi({
      mechHeadline: '固定深度基线：每个位置只穿过一次核心块',
      mechScope: '结构示意 · 非所有模型',
      blockCaption: '固定核心块（单次）',
      callLabel: 'r = 1',
      showShared: false,
      showArc: false,
      showTension: false,
      callCount: '0',
      outputReady: true,
      probeAt: 'baselineOut',
    }),
    narrate('先看固定深度基线：输入穿过前段、核心块和后段只算一遍，就直接读出结果。'),
  )
  .system(
    '提出问题',
    '能否不堆新参数，只增加单步计算？',
    setUi({
      showTension: true,
      mechFoot: '难题想多算几步，传统做法只能堆更多独立层——能不能不扩容权重，让同一块多跑几圈？',
    }),
    narrate('想给难题投入更多计算，又不想把权重成倍堆大，能不能让同一块网络多跑几圈？'),
    done('明确固定深度基线与测试时计算问题'),
  );

// Scene 2: 建立对象（区分锁定权重 θ 与可移动隐状态 s₀）
const objects = chapter('先分清：什么是固定参数，什么是变化状态？', {
  layer: 'mechanism',
  description: '同一输入下，区分锁定不动的参数 θ 与迭代更新的状态 s_t',
  expected: '能在架构示意中区分不变的共享块参数 θ 和随循环变化的隐状态 s_t',
  context: { evidence: ['E_ARCH', 'E_MODEL_ONLY'] },
})
  .system(
    '区分参数与状态',
    '绿线是锁定权重 θ，胶囊是状态 s₀，出口词带留空',
    setUi({
      mechHeadline: '参数 θ 锁定不变，状态胶囊 s_t 逐轮更新',
      mechScope: 'Geiping et al. (2025) · 结构示意',
      blockCaption: '共享计算块 R_θ',
      callLabel: '准备第 1 次',
      showShared: true,
      showArc: false,
      showTension: true,
      callCount: '0',
      outputReady: false,
      probeAt: 'entry',
      mechFoot: 's_0 到 s_3 仅表示连续隐状态的更新轮次，不是可读自然语言独白；同时保留稳定输入参照 e。',
    }),
    narrate('先分清两个对象：上方绿线是锁定不动的共享权重，胶囊是隐状态，右侧输出词带暂时留空。'),
    done('建立共享权重 θ 与隐状态 s_t 的清晰区分'),
  );

// Scene 3: 核心机制（同一胶囊真实绕回流弧飞回同一共享块，输出词带在循环中始终保持空白）
const mechanism = chapter('共享块循环 3 次：什么变了，什么没变？', {
  layer: 'mechanism',
  description: '固定共享块 R_θ，观察胶囊沿回流弧完成第 1、2、3 次调用',
  expected: '观察到胶囊真实回流且调用刻痕增加，而共享权重 θ 始终唯一不变',
  context: { evidence: ['E_PARAM_INVARIANT'] },
})
  .system(
    '第 1 次穿过',
    's₀ 穿过 R_θ 得到 s₁，刻痕 ① 出现，词带仍空',
    setUi({
      mechHeadline: '同一块 R_θ 连续调用 3 次：刻痕递增，权重不变',
      callLabel: '调用 t = 1 / 3',
      showShared: true,
      showArc: true,
      callCount: '1',
      outputReady: false,
      probeAt: 'pass1',
      mechFoot: '盯住绿色权重线和胶囊路径：接下来第 1 遍状态将顺着下方回流弧再次进入同一块。',
    }),
    narrate('第一轮算出状态 s1，刻痕记一，右边词带依然空着。盯住胶囊：接下来它会顺弧折返。'),
  )
  .system(
    '静默观察绕弧回流',
    '胶囊沿回流弧折返同一块 R_θ',
    setUi({
      callLabel: '↺ 回流进入第 2 次',
      probeAt: 'arc',
    }),
    narrate(false),
    hold(2.0),
  )
  .system(
    '第 2 次穿过',
    '同一组权重跑出 s₂，刻痕增至 ②',
    setUi({
      callLabel: '调用 t = 2 / 3',
      callCount: '2',
      probeAt: 'pass2',
      mechFoot: '调用刻痕增至 ②，上方共享权重 θ 纹丝不动。',
    }),
    narrate('第二次穿过同一块得到 s2，刻痕加到二，权重没有复制第二份。'),
  )
  .system(
    '第 3 次完成并读出',
    '产出 s₃ 交 Coda 读出 1 步 token，权重锁定 1×',
    setUi({
      callLabel: '调用 t = 3 / 3',
      callCount: '3',
      outputReady: true,
      probeAt: 'exit',
      mechFoot: '三次调用复用同一份权重 θ；变化的是计算深度与隐状态，最后才由 Coda 读出一步输出。',
    }),
    narrate('第三次完成后才交后段读出一步输出。变化的是计算深度和状态，共享块参数始终一倍。'),
    done('看清共享计算块在多轮调用中的参数不变性'),
  );

// Scene 4: 三条裸露物理轨道对照（无 PPT 卡片）
const compare = chapter('多算 3 步的三条路：把参数、深度与输出分开', {
  layer: 'compare',
  description: '同一基线上直接对比共享循环、堆叠独立层与显式草稿词',
  expected: '能把块权重参数、单步内部深度和额外草稿输出词当作三个独立维度区分',
  context: { evidence: ['E_PARAM_INVARIANT', 'E_THREE_AXES'] },
})
  .system(
    '共享循环 vs 堆独立层',
    '同样 3× 内部深度：A 只占 1 块高度，B 堆高 3 块',
    setUi({ showCot: false }),
    highlight('path_stack'),
    narrate('同一难题想多算三步，先看左边两轨：共享循环只存一块权重，堆独立层必须物理堆高三套权重。'),
  )
  .system(
    '加入显式草稿词（CoT）',
    'C 保持 1 块单次深度，靠拉长可见草稿词带换计算',
    setUi({ showCot: true }),
    highlight('path_cot'),
    narrate('再看右轨：显式草稿词不加层也不循环，靠多输出一长串草稿词换计算步。三个旋钮彼此独立。'),
    done('分清块参数量、内部循环深度与显式草稿词三条路径'),
  );

// Scene 5: 三场视觉实验揭示限制（彻底取代三栏文字卡片 PPT！）
const limits = chapter('关键限制：用反例与断开探针看清边界', {
  layer: 'limits',
  description: '以 90° 旋转反例、论文孤立观测点、断开探针和数值针呈现三条边界',
  expected: '看出多算一次不保证更近、无实测不画假曲线、隐状态不是可读自然语言',
  context: { evidence: ['E_NON_MONOTONIC', 'E_TABLE4_OBS', 'E_MODEL_ONLY'] },
})
  .system(
    '旋转反例靠近目标',
    '同一 90° 算子调用 2 次：距离从 2.00 缩到 0.00 ✓',
    setUi({
      limitMode: 'nonmono',
      limitTitle: '边界一：多算一轮，为什么不一定更准？',
      limitTag: '逻辑反例 + 论文表 4 实测',
      rotStep: 'r2',
    }),
    narrate('看左边玩具反例：同一旋转算子调用两次刚好命中目标，距离归零。再多调用一次会怎样？'),
  )
  .system(
    '静默观察多转一次偏离',
    '第 3 次调用：距离反拉远回 1.41（表 4 亦见回落）',
    setUi({
      rotStep: 'r3',
    }),
    narrate(false),
    hold(2.2),
  )
  .system(
    '断开的硬件实测探针',
    '结构计数可知，真实毫秒延迟与显存未接入实测',
    setUi({
      limitMode: 'unmeasured',
      limitTitle: '边界二：没实测的延迟与显存，绝不画假曲线',
      limitTag: '未接入硬件实测 (not_run)',
    }),
    narrate('第二条边界：权重与调用次数能从结构数出；真实延迟和显存探针断开，没测绝不画假曲线。'),
  )
  .system(
    '隐状态与读出分家',
    '循环改变连续数值针，经 Coda 读出后才见文字',
    setUi({
      limitMode: 'latent',
      limitTitle: '边界三：隐状态是连续数值，不是可读心里话',
      limitTag: '数值向量 vs 读出符号',
      latentTick: '1',
    }),
    narrate('最后看隐状态内部：循环更新的是左边这组连续数值，右边输出带保持空白，它不是自然语言草稿。'),
  )
  .system(
    '读出产生外部符号',
    '循环结束经 Coda 读出，外部才看到一个词元',
    setUi({
      latentTick: '2',
    }),
    narrate('只有循环结束后经过后段读出头，外部才出现可读词元；不能把内部迭代当成可读独白。'),
    done('以视觉反例与实测边界完成限制核验'),
  );

// Scene 6: 固定比例尺 [0, 3] 验证与闭环（权重条宽度严格不动！）
const verify = chapter('验证与闭环：加一次循环会多出参数吗？', {
  layer: 'verify',
  description: '固定共同比例尺对比 r = 1 / 2 / 3，权重条像素长度纹丝不动',
  expected: '在共同尺度下确认权重 1× 锁定不变、调用次数增长、实测延迟仍未接入',
  context: { evidence: ['E_PARAM_INVARIANT', 'E_NON_MONOTONIC'] },
})
  .system(
    '停在 r = 2 先预测',
    '固定共同尺度 [0, 3×]：r 从 2 提到 3，绿条会变吗？',
    setUi({
      labRStr: '2',
    }),
    hold(2.0),
    narrate('固定共同比例尺先预测：把共享块调用从两次提到三次，上面这根绿色权重条会变长吗？'),
  )
  .select(
    'lab_r',
    '3',
    '切到 r = 3：绿条像素长度纹丝不动，仅橙条伸到 3×',
    setUi({
      labRStr: '3',
    }),
    narrate('纹丝不动。共享权重锁死在一倍，伸长的只有计算调用次数；暂停后可亲手切换档位验证。'),
    done('完成固定尺度核验与论文边界闭环'),
  );

export default work({
  title: 'Recurrent Depth 循环计算（Geiping 2025）',
  summary: '纯几何动态讲解 Geiping et al. (2025)：共享块物理回流、三轨结构对照、90° 反例与表 4 孤立点、断开未测探针及固定尺度核验',
  audience: '已理解基础 Transformer（block 与 hidden state）的工程师与研究者',
  context: {
    sources: {
      geiping_2025: {
        title: 'Geiping et al. (2025), Scaling up Test-Time Compute with Latent Reasoning: A Recurrent Depth Approach',
        url: 'https://arxiv.org/abs/2502.05171',
        citation: 'arXiv:2502.05171 · Prelude → Recurrent Block × r → Coda 与 Table 4',
      },
    },
    evidence: {
      E_ARCH: {
        statement: '所引用 recurrent-depth 架构通过重复调用同一个共享 recurrent block（R_θ）在潜空间增加测试时计算深度，并保留输入编码 e 参照。',
        kind: 'source_fact',
        sourceRefs: ['geiping_2025'],
        conditions: ['限定于 Geiping et al. (2025) 提出的 Prelude → Recurrent Block × r → Coda 结构'],
        unknowns: ['不同循环架构在层划分与归一化/门控细节上存在差异'],
      },
      E_PARAM_INVARIANT: {
        statement: '固定已训练的共享 block 后，增加循环调用次数 r 会增加计算次数与状态更新，但不会自动新增该 block 的权重参数 θ。',
        kind: 'source_fact',
        sourceRefs: ['geiping_2025'],
        conditions: ['推理阶段复用同一组已训练权重 θ，不改变网络结构'],
      },
      E_THREE_AXES: {
        statement: '计算深度（循环次数 r）、模型参数量（|θ|）与显式输出 token 数是三个独立维度，可在架构设计中各自组合。',
        kind: 'source_fact',
        sourceRefs: ['geiping_2025'],
        conditions: ['单次 token 生成步内的结构对照'],
      },
      E_TABLE4_OBS: {
        statement: 'Geiping et al. Table 4（180B 训练 token 早期检查点 · WinoGrande）报告 r=1 为 53.75%、r=32 为 52.88%，说明增加循环不必然单调提升得分。',
        kind: 'source_fact',
        sourceRefs: ['geiping_2025'],
        conditions: ['该表仅给出特定早期检查点的离散 r 读数；中间轮次与统计显著性未由此推导'],
      },
      E_MODEL_ONLY: {
        statement: '画面中的 90° 旋转算子、s_0..s_3 胶囊与 5 维数值针均为教学逻辑示意，不代表真实模型激活或逐题实跑。',
        kind: 'illustrative_model',
        sourceRefs: ['geiping_2025'],
        conditions: ['教学结构与逻辑反例示意，非真实模型内部激活可视化'],
      },
      E_NON_MONOTONIC: {
        statement: '真实端到端延迟、显存占用、KV cache 复用与动态停止开销高度依赖具体工程实现，本演示未采集硬件实测。',
        kind: 'source_fact',
        sourceRefs: ['geiping_2025'],
        testStatus: 'not_run',
        conditions: ['未在本机采集真实推理延迟或显存数据'],
        unknowns: ['不同硬件、batch size、KV cache 复用方案与停止条件会导致开销差异显著'],
      },
    },
  },
  layers: {
    mechanism: layer('共享块物理回流', <MechanismLayer />, { icon: 'flow' }),
    compare: layer('三条物理轨道', <CompareLayer />, { icon: 'data' }),
    limits: layer('边界视觉实验', <LimitsLayer />, { icon: 'doc' }),
    verify: layer('固定尺度核验', <VerifyLayer />, { icon: 'window' }),
  },
  state: {
    ui: {
      mechHeadline: '固定深度基线：每个位置只穿过一次核心块',
      mechScope: '结构示意 · 非所有模型',
      blockCaption: '固定核心块（单次）',
      callLabel: 'r = 1',
      showShared: false,
      showArc: false,
      showTension: false,
      callCount: '0',
      outputReady: false,
      probeAt: 'entry',
      mechFoot: '',
      showCot: false,
      limitMode: 'nonmono',
      limitTitle: '边界一：多算一轮，为什么不一定更准？',
      limitTag: '逻辑反例 + 论文表 4 实测',
      rotStep: 'r0',
      latentTick: '1',
      labRStr: '1',
    },
  },
  scenarios: { problem, objects, mechanism, compare, limits, verify },
});
