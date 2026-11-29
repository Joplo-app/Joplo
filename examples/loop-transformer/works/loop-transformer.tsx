/**
 * 样片：《Loop Transformer：不加参数，怎么让模型“多想一圈”？》
 *
 * 极致克制的纯几何动态讲解（零 PPT 卡片、零 ? 弹窗点击负担）：
 * - 具体谜题入场 + 守恒胶囊（motion="probe"）绕回流弧二进共享中段；
 * - 「数值幅度」与「Gate（门控）」不再丢出一根看不懂的柱子或让观众点 ? 跳支线，
 *   而是直接在回流口原地展开 −2 符号数轴：先量距零距离（幅度 2）→ 静默全额移到 −6（幅度 6）→
 *   保留 −6 虚影、静默只采纳 ¼ 落到 −3（幅度 3）→ 最后贴上「Gate 门控」标签，零点击讲透；
 * - 全程诚实区分教学示意与结构计数，删除虚构准确率数字，以断开的「未接入实测」探针口标明边界。
 */
import { camera } from '@joplo-app/plugin-content';
import { $, chapter, done, hold, layer, narrate, patch, work } from '@joplo-app/kit';
import { PALETTE as P, SOURCES } from '../shared/data.ts';
import { LoopWorld } from '../shared/world.tsx';

const setUi = (v: Record<string, string | number | boolean>) => patch($.ui, v);

// ---------- 01 传统单次前向的局限与暴力堆层的代价 ----------
const pass = chapter('只过一遍，为什么容易答错绕弯题？', {
  description: '传统模型每层只走一遍，硬堆层数又会让权重体积倍增',
  expected: '看懂单次直通的深度限制，以及靠堆独立层扩容带来的参数与显存代价',
  context: { evidence: ['E_SHARED_ARCH'] },
})
  .system(
    '单次进层',
    '传统模型：每个词从底到顶只穿过一次',
    setUi({
      stackTitle: '传统 Transformer（单次直通）',
      stackMode: 'normalStart',
      probePos: 'bottom',
      hudSource: SOURCES.latent,
    }),
    camera('zone_stack', { pad: 70 }),
    narrate('传统大模型每写一个词，信息从底层往顶层只穿过一次。拿下面这道绕弯题来看：'),
  )
  .system(
    '直觉误判',
    '教学示意：只过一遍时，浅层特征容易落入「6 件」',
    setUi({
      stackMode: 'normalTop',
      probePos: 'topWrong',
      p6Width: '68%',
      p6Text: '68%',
      p12Width: '21%',
      p12Text: '21%',
    }),
    narrate('手算这道题答案是十二件。但计算深度不够时，模型很容易顺着字面数字脱口猜出六件。'),
  )
  .system(
    '暴力堆层',
    '硬把模型堆高？每加一层都要多存一套权重',
    setUi({
      stackTitle: '传统做法：硬堆更多独立网络层',
      stackMode: 'bigger',
      probePos: 'none',
    }),
    narrate('想让它算得更深，传统办法是再堆更多独立层。可模型权重体积和部署显存也会跟着成倍膨胀。'),
    done('看清“单次深度受限、堆层权重膨胀”的两难'),
  );

// ---------- 02 核心机制：中段共享循环 + 原地展开 −2 数轴讲透「数值幅度」与「Gate」 ----------
const loop = chapter('不加新层，怎么让同一段网络“多想一遍”？', {
  description: '中段权重共享回流，并用 −2 数轴零点击讲清数值幅度与 Gate 门控',
  expected: '亲眼看到状态绕回流弧再过同一共享层，并分清数值幅度（距零距离）与 Gate（缩放新变化）',
  context: { evidence: ['E_SHARED_ARCH', 'E_GATE_SCALAR'] },
})
  .system(
    '点亮中段',
    'Loop Transformer：把中间层变成可循环共享块',
    setUi({
      stackTitle: 'Loop Transformer（中段权重共享）',
      stackMode: 'loop1',
      probePos: 'midPass1',
      p6Width: '62%',
      p6Text: '62%',
      p12Width: '28%',
      p12Text: '28%',
      hudSource: SOURCES.glm,
    }),
    camera('zone_stack', { pad: 70 }),
    narrate('换个思路：不加新层，只给中间这组红色层接一条回流轨道。盯住第一遍出来的状态去哪儿了。'),
  )
  .system(
    '绕弧回流',
    '第一遍隐状态不急着输出，顺回流弧折返重算',
    setUi({
      stackMode: 'loopArc',
      probePos: 'arcReturn',
      p6Width: '38%',
      p6Text: '38%',
      p12Width: '54%',
      p12Text: '54%',
    }),
    narrate(false),
    hold(2.0),
  )
  .system(
    '二遍读出',
    '第二遍穿出同一组层，再交输出层解码（教学示意）',
    setUi({
      stackMode: 'loop2',
      probePos: 'topRight',
      p6Width: '9%',
      p6Text: '9%',
      p12Width: '89%',
      p12Text: '89%',
    }),
    narrate('教学示意：同一组共享权重再跑第二遍，经输出层解码出十二件，而共享块权重体积始终不变。'),
  )
  // 以下 5 拍直接在回流口原地展开 −2 数轴，零点击讲清「数值幅度」与「Gate（门控）」！
  .system(
    '量出数值幅度',
    '回流口取一示意数 −2：离 0 有 2 格，数值幅度就是 2',
    setUi({
      stackMode: 'gateAnchor',
      probePos: 'arcAnchor',
      gateHeading: '什么是「数值幅度」？看它离 0 有几格',
      gateMagLabel: '数值幅度 = |−2| = 2',
      gateMagTone: P.sky,
      gateDeltaLabel: '',
    }),
    narrate('回流时要管住数值变化。先看隐状态里的示意数负二：离零有两格，数值幅度就是二。'),
  )
  .system(
    '提出一轮变化',
    '假设这一轮算出建议变化 −4：先看全额加进去会怎样',
    setUi({
      stackMode: 'gatePropose',
      probePos: 'arcAnchor',
      gateHeading: '本轮建议向左移 −4：无控制全额采纳会落到哪？',
      gateMagLabel: '当前幅度 = 2',
      gateMagTone: P.sky,
      gateDeltaLabel: '建议变化：−4',
    }),
    narrate('假设这一轮循环算出一个建议变化：向左移四格。先静默看如果不加控制、全额加进去会落到哪。'),
  )
  .system(
    '静默观察全额跳变',
    '−2 直接加 −4 跳到 −6：幅度从 2 猛涨到 6（3 倍）',
    setUi({
      stackMode: 'gateFull',
      probePos: 'arcAnchor',
      gateHeading: '全额采纳 −4 → 直接跳到 −6',
      gateMagLabel: '数值幅度 = |−6| = 6（3 倍）',
      gateMagTone: P.coral,
      gateDeltaLabel: '全额采纳：−4',
    }),
    narrate(false),
    hold(2.2),
  )
  .system(
    '只采纳四分之一',
    '保留 −6 虚影回到 −2：同一建议 −4，只采纳 ¼（−1）',
    setUi({
      stackMode: 'gateScale',
      probePos: 'arcAnchor',
      gateHeading: '保留 −6 虚影，同一建议 −4 只采纳 ¼',
      gateMagLabel: '起点 −2（幅度 2）',
      gateMagTone: P.sky,
      gateDeltaLabel: '采纳：−4 × ¼ = −1',
    }),
    narrate('把全额落点负六留成虚影。回到负二，同样建议移负四，这次只采纳它的四分之一，也就是负一。'),
  )
  .system(
    '静默观察门控落点',
    '−2 + (−1) = −3：幅度温和变为 3，而非跳到 6',
    setUi({
      stackMode: 'gateLand',
      probePos: 'arcAnchor',
      gateHeading: '只走 ¼ 步 → 温和落到 −3',
      gateMagLabel: '数值幅度 = |−3| = 3',
      gateMagTone: P.emerald,
      gateDeltaLabel: '实走：−1',
    }),
    narrate(false),
    hold(2.2),
  )
  .system(
    '命名 Gate 门控',
    '这个决定“采纳多少新变化”的比例，就叫 Gate（门控）',
    setUi({
      stackMode: 'gateGood',
      probePos: 'none',
      gateHeading: '这个比例 ¼ 就叫 Gate（门控）',
      gateMagLabel: '新值 = −2 + ¼ × (−4) = −3',
      gateMagTone: P.emerald,
      gateDeltaLabel: 'Gate = ¼',
    }),
    narrate('这个决定采纳多少新变化的比例，就叫门控 Gate。它缩放新变化而非砍旧值；单数示意也不证明训练必稳。'),
    done('看懂中段共享回流、数值幅度与 Gate 门控原理'),
  );

// ---------- 03 架构消融与潜空间推理 ----------
const latent = chapter('为什么只循环中段，又和“吐字打草稿”有何不同？', {
  description: '中段循环保留前后编码解码，潜空间循环不额外吐草稿词',
  expected: '区分“前编码→中循环→后解码”的布局，以及显式 CoT 吐词与潜空间循环的结构差异',
  context: { evidence: ['E_SHARED_ARCH'] },
})
  .system(
    '消融结构',
    '主流方案：前段编码 → 中段循环 → 后段输出',
    setUi({
      showLatentCompare: false,
      hudSource: SOURCES.glm,
    }),
    camera('zone_latent', { pad: 70 }),
    narrate('主流架构不循环开头也不循环结尾，而是前段先把词编码好、只让中段核心层循环，最后由后段输出。'),
  )
  .system(
    '潜思对比',
    '显式思维链靠多吐草稿词，Loop 靠单步内部多轮迭代',
    setUi({
      showLatentCompare: true,
    }),
    narrate('显式思维链靠多输出草稿词换计算步；循环模型则在单步内反复更新隐向量，两者相互独立。'),
    done('区分显式吐字思维链与潜空间隐式循环'),
  );

// ---------- 04 按词自适应计算与同尺结构核对 ----------
const scale = chapter('每个词都要想一样多遍吗？', {
  description: '固定循环保并行效率，按词动态加圈仍面临批处理空泡',
  expected: '看懂固定循环与按词自适应循环的工程取舍，核对权重不变与未测边界',
  context: { evidence: ['E_SHARED_ARCH', 'E_UNMEASURED'] },
})
  .system(
    '固定两遍',
    '当前主流方案：无论难易，每个词统一跑 2 遍',
    setUi({
      dotMode: 'fixed',
      hudSource: SOURCES.ut,
    }),
    camera('zone_adaptive', { pad: 70 }),
    narrate('看这一行数学公式。固定循环方案里，不管词难还是简单，每个词底下都整齐跑两遍，方便显卡满载并行。'),
  )
  .system(
    '按词自适应',
    '演进方向：简单词 1 遍过，难词自动循环 4 遍',
    setUi({
      dotMode: 'adaptive',
    }),
    narrate('自适应方向则是按词分配算力：等号跑一遍就走，积分号多转四圈。但快词要等慢词，批处理调度更难。'),
  )
  .system(
    '同尺结构对照',
    '同一 48 层尺下：权重条锁定 18 层，等效深度随圈数增长',
    setUi({
      labLoops: '2',
      hudSource: SOURCES.latent,
    }),
    camera('zone_lab', { pad: 70 }),
    narrate('看右边的同一比例尺：中段循环两遍时，共享权重锁定在基准十八层，单步等效深度增至二十八层。'),
  )
  .click(
    'loop_4',
    '切到 Loop ×4：等效深度增至 48 层，基础权重仍锁定不变',
    narrate('哪怕切到四轮循环，绿色基础权重条依然纹丝不动。但真实耗时与准确率没有接入实测，不保证单调上升。'),
  )
  .system(
    '全景收束',
    '本质：用单步循环计算，换取免堆参数的内部深度',
    setUi({ hudSource: '' }),
    camera(),
    narrate('退回全景：Loop Transformer 用单步多算几轮，换取不必堆大权重的内部深度。暂停后可亲手点右下角档位核对。'),
    done('建立完整的 Loop Transformer 结构与边界心智模型'),
  );

export default work({
  title: 'Loop Transformer：不加参数，怎么让模型“多想一圈”？',
  summary: '纯几何动态拆解：中段权重共享回流 + 原地 −2 数轴零点击讲透数值幅度与 Gate 门控 + 线性同尺不变量与未测边界',
  audience: '关注大模型原理与架构演进、希望直观理解潜空间循环推理的人',
  context: {
    sources: {
      ut_2018: {
        title: 'Dehghani et al. (2018), Universal Transformers',
        url: 'https://arxiv.org/abs/1807.03819',
        citation: 'arXiv:1807.03819 · 按位置自适应计算（ACT）与跨层权重共享',
      },
      geiping_2025: {
        title: 'Geiping et al. (2025), Scaling up Test-Time Compute with Latent Reasoning: A Recurrent Depth Approach',
        url: 'https://arxiv.org/abs/2502.05171',
        citation: 'arXiv:2502.05171 · Prelude → Recurrent Block × r → Coda',
      },
      glm_2026: {
        title: 'Z.ai GLM-5.4 Technical Report (2026)',
        citation: '中段权重共享循环 + Per-Token Gate 架构参考',
      },
    },
    evidence: {
      E_SHARED_ARCH: {
        statement: '固定已训练的共享循环段后，增加循环次数 r 会提高单步计算深度，但不自动新增该共享段的权重参数。',
        kind: 'source_fact',
        sourceRefs: ['ut_2018', 'geiping_2025', 'glm_2026'],
        conditions: ['推理期复用同一组共享权重；若额外引入门控模块，其参数属于架构本身而非随 r 增长'],
      },
      E_GATE_SCALAR: {
        statement: '−2 符号数轴（−2 + ¼ × (−4) = −3）是一维标量教学操作模型，用于解释“数值幅度”与“Gate 缩放建议变化”，不代表真实高维激活或训练稳定性证明。',
        kind: 'illustrative_model',
        conditions: ['单标量教学算术，非特定模型实测激活曲线'],
      },
      E_UNMEASURED: {
        statement: '本演示未采集真实硬件耗时、显存占用与基准准确率曲线；额外循环不保证在所有任务上单调改善。',
        kind: 'source_fact',
        sourceRefs: ['geiping_2025'],
        testStatus: 'not_run',
        unknowns: ['端到端延迟、KV cache 策略与各基准准确率取决于具体实现与硬件实测'],
      },
    },
  },
  layers: {
    world: layer('纯几何舞台', <LoopWorld />, { icon: 'flow' }),
  },
  state: {
    ui: {
      __plugins: { content: { camera: { targets: ['zone_stack'], pad: 70 } } },
      stackTitle: '传统 Transformer（单次直通）',
      stackMode: 'normalStart',
      probePos: 'bottom',
      p6Width: '0%',
      p6Text: '—',
      p12Width: '0%',
      p12Text: '—',
      gateHeading: '什么是「数值幅度」？看它离 0 有几格',
      gateMagLabel: '数值幅度 = |−2| = 2',
      gateMagTone: P.sky,
      gateDeltaLabel: '',
      showLatentCompare: false,
      dotMode: 'fixed',
      labLoops: '2',
      hudSource: '',
    },
  },
  scenarios: { pass, loop, latent, scale },
});
