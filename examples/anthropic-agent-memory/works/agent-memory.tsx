import { $, chapter, done, highlight, hold, narrate, patch, set, work } from '@joplo-app/kit';
import { camera } from '@joplo-app/plugin-content';
import { pulse, setStatus } from '@joplo-app/plugin-diagram';
import { focusDatum, revealTo } from '@joplo-app/plugin-viz';
import { MT_MOON_NOTE_FIXED, MT_MOON_NOTE_WRONG } from '../shared/data.ts';
import {
  AgentMemoryWorld,
  INITIAL_DATA,
  INITIAL_UI,
  type MemoryUiState,
} from '../shared/world.tsx';

const setUi = (next: Partial<MemoryUiState>) => patch($.ui, next);

// =====================================================================
// 第一章 · 记了 413 个文件，为什么反而原地打转？
// =====================================================================
const ch1_overload = chapter('记了 413 个文件，为什么反而原地打转？', {
  description: '宝可梦一万步与 CL-Bench：少即是多，别捆死强模型',
  expected: '看懂为什么乱记屏幕状态会拖垮 Agent，以及前沿模型为什么需要自由判断“记什么”',
})
  .system(
    '一万步宝可梦：写了 413 个文件只拿 1 徽章',
    setUi({
      hudChapter: '01 · 记忆不是记越全越好',
      pokeCharsPct: 100,
      pokeFilesPct: 100,
      pokeCharText: '977,930 字（Sonnet 3.7）',
      pokeFileText: '413 文件 / 225 目录',
      pokeBadgeCount: '1 枚徽章',
      showFableRule: false,
      showSteeringTrap: false,
    }),
    camera('zone_1_pokemon', { pad: 34 }),
    narrate('宝可梦跑到一万步，Sonnet 三点七记了四百多文件，忙着整理目录停下脚步，只拿到一枚徽章。'),
  )
  .system(
    '观察：体量砍掉九成半，徽章反翻四倍',
    setUi({
      pokeCharsPct: 4.4,
      pokeFilesPct: 2.4,
      pokeCharText: '43,406 字（Fable 5 · 减 95.6%）',
      pokeFileText: '10 文件 / 2 目录（减 97.6%）',
      pokeBadgeCount: '4 枚徽章',
      showFableRule: true,
    }),
    highlight('z1p_fable_card'),
    narrate(false),
    hold(2.4),
  )
  .system(
    '只记屏幕读不到的策略与实测规律',
    highlight('z1p_stat_badge'),
    narrate('Fable 五删光屏幕能读的坐标金币，只留十个文件记实测规律，反而轻松拿了四枚徽章。'),
  )
  .system(
    '记忆本质上是对未来需求的押注',
    camera('zone_1_clbench', { pad: 34, waitForMove: true }),
    focusDatum('z1c_clbench', 'cl_o5'),
    narrate('记笔记其实是在押注未来。在数据库评测里，Opus 五首次闭合了试错验证到写规则的学习环。'),
  )
  .system(
    '提示旧模型能翻倍，强模型却截然相反',
    setUi({ showSteeringTrap: true }),
    focusDatum('z1c_clbench', null),
    focusDatum('z1c_s46_boost', 'st_ref'),
    narrate('那用更细的规矩管住模型行不行？给旧模型提示读笔记、验假设，分数直接近乎翻倍。'),
  )
  .system(
    '反直觉反转：强加死规矩反让强模型倒扣分',
    focusDatum('z1c_s46_boost', null),
    focusDatum('z1c_rigid_loss', 'rl_o5'),
    highlight('z1c_rule_takeaway'),
    narrate('但强加只记失败，反而让 Opus 五的记忆收益暴跌零点二三四。告诉强模型用途，别写死规则。'),
    done('理解“少即是多”，以及对前沿模型应说明用途而非写死规则'),
  );

// =====================================================================
// 第二章 · 哪怕很克制，写错一条笔记怎么救？
// =====================================================================
const ch2_hallucination = chapter('哪怕很克制，写错一条笔记怎么救？', {
  from: 'ch1_overload',
  description: '月见山单向悬崖：错笔记比失忆更致命，离线做梦来纠错',
  expected: '看懂保留原始日志的意义，以及离线做梦如何把 Agent 从死循环里救出来',
})
  .system(
    '月见山陷阱：错把西侧地标记成东侧',
    setUi({
      hudChapter: '02 · 离线「做梦」回查日志纠错',
      mtMode: 'wrong',
      mtWrongEdgeTone: 'danger',
      mtWrongEdgeLabel: '误判→踩崖 ×3',
      mtFixedEdgeTone: 'muted',
      mtFixedEdgeLabel: '待重进洞口',
      mtDreamEdgeTone: 'muted',
      mtDreamEdgeLabel: '尚未离线回查',
    }),
    set($.data.mtNote, MT_MOON_NOTE_WRONG),
    setStatus('z2m_center', 'hot'),
    setStatus('z2m_ledge', 'down'),
    setStatus('z2m_pewter', 'hot'),
    pulse('e_m_start', { label: '盲信旧笔记', tone: 'warn' }),
    pulse('e_m_wrong_drop', { label: '踩下单向悬崖 ×3', tone: 'danger' }),
    pulse('e_m_pewter', { label: '绝望折返', tone: 'danger' }),
    camera('zone_2_mtmoon', { pad: 34, waitForMove: true }),
    narrate('就算学会克制，边走边猜还是会写错。它把洞口地标误记在东侧，盲信笔记连踩悬崖三次。'),
  )
  .system(
    '观察：离线「做梦」对照原始日志改写笔记',
    setUi({
      mtMode: 'dreamed',
      mtWrongEdgeTone: 'muted',
      mtWrongEdgeLabel: '已避开悬崖',
      mtFixedEdgeTone: 'ok',
      mtFixedEdgeLabel: '折返重进洞口',
      mtDreamEdgeTone: 'accent',
      mtDreamEdgeLabel: '核对日志纠偏',
    }),
    set($.data.mtNote, MT_MOON_NOTE_FIXED),
    setStatus('z2m_center', 'healthy'),
    setStatus('z2m_ledge', 'idle'),
    setStatus('z2m_cave', 'active'),
    setStatus('z2m_cerulean', 'healthy'),
    pulse('e_m_dream_check', { label: '回查原始日志', tone: 'accent' }),
    pulse('e_m_reenter', { label: '重进月见山', tone: 'ok' }),
    pulse('e_m_win', { label: '直达华蓝市', tone: 'ok' }),
    narrate(false),
    hold(2.5),
  )
  .system(
    '离线「做梦」回查原始日志，1,935 步穿洞',
    camera('zone_2_curve', { pad: 34, waitForMove: true }),
    revealTo('z2c_progress', '1,935'),
    narrate('解法是离线做梦：拿原始对话日志核对笔记、当场纠偏，一千九百三十五步就抵达华蓝市。'),
  )
  .system(
    '实测对比：错误记忆甚至比完全失忆更糟',
    revealTo('z2c_progress', null),
    focusDatum('z2c_progress', 'mm_3000'),
    highlight('z2c_st_raw'),
    narrate('没纠错那组反而退回起点，连无记忆都不如。未经核对的错记忆，比完全失忆更危险。'),
    done('看懂离线做梦如何以原始日志为真相打破错误记忆死循环'),
  );

// =====================================================================
// 第三章 · 不止纠错：离线「做梦」怎么搭起四层记忆栈？
// =====================================================================
const ch3_stack = chapter('不止纠错：离线做梦怎么搭起四层记忆栈？', {
  from: 'ch2_hallucination',
  description: '借鉴人脑睡眠巩固，看懂四层记忆栈与顶层 200 行红线',
  expected: '记住 Agent 记忆四层金字塔，以及为什么预加载顶层只能留极薄索引',
})
  .system(
    '借鉴人脑分工：海马体实时记，睡眠时离线巩固',
    setUi({
      hudChapter: '03 · 四层记忆金字塔与顶层红线',
      stackStage: 'raw',
      topIndexPct: 18,
      topIndexLabel: '仅加载前 200 行 / 25 KB 索引',
    }),
    setStatus('z3s_l1', 'active'),
    setStatus('z3s_l2', 'active'),
    setStatus('z3s_l3', 'idle'),
    setStatus('z3s_l4', 'idle'),
    pulse('e_s_write_l1', { label: '全量记录', tone: 'info' }),
    pulse('e_s_write_l2', { label: '高信号笔记', tone: 'info' }),
    camera('zone_3_stack', { pad: 34, waitForMove: true }),
    narrate('纠错只是起点。就像人脑海马体实时记、睡眠时离线巩固，Agent 记忆也分成四层栈。'),
  )
  .system(
    '观察：离线做梦打通四层——纠错、织网、升降级',
    setUi({ stackStage: 'dreaming' }),
    setStatus('z3s_l1', 'healthy'),
    setStatus('z3s_l2', 'healthy'),
    setStatus('z3s_l3', 'active'),
    setStatus('z3s_l4', 'active'),
    setStatus('z3s_dream_core', 'active'),
    pulse('e_s_d_l1', { label: '回查真相', tone: 'info' }),
    pulse('e_s_d_l2', { label: '纠错', tone: 'accent' }),
    pulse('e_s_d_l3', { label: '织 Wiki', tone: 'accent' }),
    pulse('e_s_d_l4', { label: '提纯/下沉', tone: 'ok' }),
    pulse('e_s_inject', { label: '开局注入', tone: 'ok' }),
    narrate(false),
    hold(2.4),
  )
  .system(
    '顶层红线：只自动加载前 200 行或 25 KB',
    setUi({ stackStage: 'budget' }),
    highlight('z3s_alert_adherence'),
    camera('z3s_budget_panel', { pad: 52, zoom: 1.35, waitForMove: true }),
    narrate('顶层塞太多不只烧词元，还会让模型不听话。所以 Claude Code 只预加载两百行当目录。'),
    done('看清四层记忆金字塔的分工，以及顶层必须极薄的工程原因'),
  );

// =====================================================================
// 第四章 · 给 35 万份文档织 Wiki，什么时候神效、什么时候翻车？
// =====================================================================
const ch4_wiki = chapter('给 35 万份文档织 Wiki，何时神效、何时翻车？', {
  from: 'ch3_stack',
  description: '35 万文档织 Wiki 的实测增益，以及三大翻车边界',
  expected: '看懂 Wiki 与搜索如何互补，以及三种真实失效模式和修复手段',
})
  .system(
    '35 万份文档起步：第 2 轮像刚入职的新员工',
    setUi({
      hudChapter: '04 · 离线织网的威力与真实边界',
      wikiSessionsBadge: '2 轮做梦（2M Tokens）',
      wikiPagesStat: '103 页',
      wikiLinksStat: '766 条',
      wikiLimitsTab: 'boundaries',
    }),
    revealTo('z4s_curve', '8 轮'),
    camera('zone_4_stainless', { pad: 34, waitForMove: true }),
    narrate('面对三十五万份文档，离线做梦能织出互联 Wiki。头两轮像刚入职的新人，仅答对一成三。'),
  )
  .system(
    '观察：滚到 128 轮做梦，12,893 条链接织成网',
    setUi({
      wikiSessionsBadge: '128 轮做梦（128M Tokens）',
      wikiPagesStat: '222 页',
      wikiLinksStat: '12,893 条',
    }),
    revealTo('z4s_curve', null),
    highlight('z4s_tokens'),
    narrate(false),
    hold(2.2),
  )
  .system(
    'Wiki + 搜索登顶 61%，每题还省约 2 万 Token',
    focusDatum('z4s_curve', 'ss_128'),
    highlight('z4s_tokens'),
    narrate('滚到一百二十八轮，配合搜索冲到六成一，顺着地图精准定位，每题还省下两万词元。'),
  )
  .system(
    '跨文档并购大胜 14 分，单文档检索却无感',
    camera('zone_4_limits', { pad: 34, waitForMove: true }),
    focusDatum('z4l_merger', 'mg_wiki'),
    highlight('z4l_single_alert'),
    narrate('但 Wiki 并非银弹。跨文档并购题它比纯搜索高十四分，单文件查细节却几乎没增益。'),
  )
  .system(
    '警惕博尔赫斯陷阱：Wiki 膨胀到原件 1.77 倍',
    focusDatum('z4l_merger', null),
    focusDatum('z4l_borges', 'bg_wiki'),
    highlight('z4l_borges_alert'),
    narrate('更要防博尔赫斯陷阱：十份原件曾织出一点七七倍大的 Wiki，照搬细节却毫无抽象。'),
  )
  .select(
    'cmp_wiki_limits',
    'concurrency',
    '改写做梦指令，挽回并发覆盖（72% → 100%）',
    setUi({ wikiLimitsTab: 'concurrency' }),
    focusDatum('z4l_borges', null),
    focusDatum('z4l_contract', 'ct_perdoc'),
    highlight('z4l_contract_alert'),
    narrate('四 Agent 共写总表互相覆盖，条款只存七成二；改成一合同独立一页，直接拉满百分百。'),
  )
  .system(
    '第二遍做梦跨会话补漏，修好 9 条断链',
    focusDatum('z4l_contract', null),
    highlight('z4l_term_pass2'),
    narrate('单次会话难免漏网，再跑一遍做梦就能跨会话补漏，修好九条断链并补出索引页。'),
    done('掌握 Wiki 的适用边界、防膨胀原则与指令自进化修复法'),
  );

// =====================================================================
// 第五章 · 向前生活，向后理解：带走的三条铁律
// =====================================================================
const ch5_tradeoff = chapter('向前生活，向后理解：记住这三条铁律', {
  from: 'ch4_wiki',
  description: '权衡实时写入与离线做梦，带走三条工程铁律',
  expected: '能按业务场景权衡实时写入与离线做梦节奏，并复述四层记忆设计的核心法则',
})
  .system(
    '实时记笔记：立即可用，但分散主线注意力',
    setUi({
      hudChapter: '05 · 向前生活，向后理解',
      tradeoffSide: 'online',
      showOpenQuestions: false,
      showChecklistAnswers: false,
    }),
    camera('zone_5_tradeoffs', { pad: 34, waitForMove: true }),
    narrate('生活只能向后理解，却必须向前活。会话中实时写笔记当场可用，却会分散主线注意力。'),
  )
  .select(
    'cmp_tradeoffs',
    'dream',
    '离线做梦：纠错织网彻底，但要权衡算力节奏',
    setUi({
      tradeoffSide: 'dream',
      showOpenQuestions: true,
    }),
    narrate('离线做梦能全局纠错织网，但要烧算力且非实时，必须按访问频次与易变度调节奏。'),
  )
  .system(
    '收束三条铁律：少即是多、日志验真、顶层极薄',
    setUi({ showChecklistAnswers: true }),
    camera('zone_5_takeaway', { pad: 34, waitForMove: true }),
    highlight('z5k_c4'),
    narrate('答案已经清楚：克制记规则、靠原始日志离线纠错织网、顶层只留薄目录，才不会迷路。'),
  )
  .system(
    '全景回看：向后理解过去，让下次出发更稳',
    camera(
      'zone_1_pokemon',
      'zone_1_clbench',
      'zone_2_mtmoon',
      'zone_2_curve',
      'zone_3_stack',
      'zone_4_stainless',
      'zone_4_limits',
      'zone_5_tradeoffs',
      'zone_5_takeaway',
      { pad: 70 },
    ),
    narrate('没有模型能预知未来；用离线算力向后理解过去，才能让下一次出发走得更稳。'),
    done('看懂 Anthropic 四层 Agent 记忆架构、离线做梦机制与工程权衡'),
  );

export default work({
  title: '为什么 Agent 记的笔记越多，反而越容易迷路？',
  summary: '拆解 Anthropic《Agent 记忆的构成》：四层记忆栈、少即是多、离线做梦纠错与 Wiki 真实边界',
  pace: { systemLead: 0 },
  state: {
    ui: INITIAL_UI,
    data: INITIAL_DATA,
  },
  stage: <AgentMemoryWorld />,
  scenarios: {
    ch1_overload,
    ch2_hallucination,
    ch3_stack,
    ch4_wiki,
    ch5_tradeoff,
  },
});
