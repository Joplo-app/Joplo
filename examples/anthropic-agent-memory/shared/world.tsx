import { $, eq } from '@joplo-app/kit';
import { Canvas, Split } from '@joplo-app/plugin-content';
import {
  ArchNode,
  BoardZone,
  Callout,
  ClusterBox,
  Database,
  FlowEdge,
  FlowNode,
  StickFigure,
} from '@joplo-app/plugin-diagram';
import {
  Alert,
  Badge,
  Card,
  Code,
  Compare,
  DataCard,
  Stat,
  StateFlow,
  Terminal,
} from '@joplo-app/plugin-ui';
import { BarChart, DeltaBar, LineChart, RatioBar } from '@joplo-app/plugin-viz';
import {
  BORGES_BLOAT,
  CL_BENCH_MODELS,
  CONTRACT_SURVIVAL,
  MERGER_VS_SEARCH,
  MT_MOON_CURVE,
  MT_MOON_NOTE_WRONG,
  RIGID_RULE_LOSS,
  SONNET46_STEERING,
  STAINLESS_CURVE,
} from './data.ts';

export type MemoryUiState = {
  hudChapter: string;
  /** Ch1 · Pokémon Red */
  pokeCharsPct: number;
  pokeFilesPct: number;
  pokeCharText: string;
  pokeFileText: string;
  pokeBadgeCount: string;
  showFableRule: boolean;
  /** Ch1 · CL-Bench & Steering */
  showSteeringTrap: boolean;
  /** Ch2 · Mt. Moon */
  mtMode: 'wrong' | 'dreamed';
  mtWrongEdgeTone: string;
  mtWrongEdgeLabel: string;
  mtFixedEdgeTone: string;
  mtFixedEdgeLabel: string;
  mtDreamEdgeTone: string;
  mtDreamEdgeLabel: string;
  /** Ch3 · 4-Layer Stack */
  stackStage: 'raw' | 'dreaming' | 'budget';
  topIndexPct: number;
  topIndexLabel: string;
  /** Ch4 · Stainless Wiki & Limits */
  wikiSessionsBadge: string;
  wikiPagesStat: string;
  wikiLinksStat: string;
  wikiLimitsTab: 'boundaries' | 'concurrency';
  /** Ch5 · Tradeoffs & Takeaway */
  tradeoffSide: 'online' | 'dream';
  showOpenQuestions: boolean;
  showChecklistAnswers: boolean;
};

export const INITIAL_UI: MemoryUiState = {
  hudChapter: 'Anthropic Research · Agent 记忆的构成',
  pokeCharsPct: 100,
  pokeFilesPct: 100,
  pokeCharText: '977,930 字（Sonnet 3.7）',
  pokeFileText: '413 文件 / 225 目录',
  pokeBadgeCount: '1 枚徽章',
  showFableRule: false,
  showSteeringTrap: false,
  mtMode: 'wrong',
  mtWrongEdgeTone: 'danger',
  mtWrongEdgeLabel: '误判→踩崖 ×3',
  mtFixedEdgeTone: 'muted',
  mtFixedEdgeLabel: '待重进洞口',
  mtDreamEdgeTone: 'muted',
  mtDreamEdgeLabel: '尚未离线回查',
  stackStage: 'raw',
  topIndexPct: 18,
  topIndexLabel: '仅加载前 200 行 / 25 KB 索引',
  wikiSessionsBadge: '2 轮做梦（2M Tokens）',
  wikiPagesStat: '103 页',
  wikiLinksStat: '766 条',
  wikiLimitsTab: 'boundaries',
  tradeoffSide: 'online',
  showOpenQuestions: false,
  showChecklistAnswers: false,
};

export const INITIAL_DATA = {
  mtNote: MT_MOON_NOTE_WRONG,
};

export function AgentMemoryWorld() {
  return (
    <Canvas
      w={5000}
      h={3160}
      view={[1440, 900]}
      safe={[68, 32, 88, 32]}
      drift={false}
    >
      {/* Top-right subtle chapter HUD (clear of top-left step badge and bottom subtitle) */}
      <div
        screen
        style={{
          position: 'absolute',
          right: 24,
          top: 14,
          display: 'inline-flex',
          alignItems: 'center',
          gap: 8,
          padding: '5px 12px',
          borderRadius: 999,
          background: 'rgba(255,255,255,0.92)',
          border: '1px solid rgba(23,24,26,0.1)',
          fontSize: 12,
          fontWeight: 600,
          color: '#3f444d',
        }}
      >
        <span style={{ width: 7, height: 7, borderRadius: '50%', background: '#d97706' }} />
        <span>{$.ui.hudChapter}</span>
      </div>

      {/* ===================================================================
          ISLAND 1A · CH1: 宝可梦红 10,000 步 — 记了 413 个文件反而原地打转
          =================================================================== */}
      <BoardZone
        id="zone_1_pokemon"
        x={120}
        y={110}
        w={1260}
        h={700}
        eyebrow="第一章 · 记忆不是记越全越好"
        title="同样跑了一万步宝可梦，为什么记 413 个文件反而只拿 1 枚徽章？"
      >
        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 16 }}>
            <div style={{ fontSize: 21, fontWeight: 750, letterSpacing: '-0.02em', color: '#17181a' }}>
              <Split text="记下屏幕上的过时状态，会把 Agent 自己埋进文件夹" enter="rise" />
            </div>
            <div style={{ display: 'flex', gap: 8 }}>
              <Badge color="orange" variant="light" size="lg">Pokémon Red · ~10,000 步实测</Badge>
              <Badge color="blue" variant="outline" size="lg">Anthropic · 2026-11</Badge>
            </div>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1.16fr 0.84fr', gap: 18, alignItems: 'start' }}>
            {/* Left: DeltaBar volume collapse + concrete stats */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
              <DeltaBar
                id="z1p_delta"
                title="记忆目录体量：Sonnet 3.7（基线 100%）→ Fable 5"
                unit="%"
                domain={[0, 100]}
                ticks={[0, 25, 50, 75, 100]}
                lowerIsBetter
                baselineLabel="Sonnet 3.7"
                items={[
                  {
                    id: 'z1p_chars',
                    label: '总字符数',
                    sub: $.ui.pokeCharText as unknown as string,
                    baseline: 100,
                    value: $.ui.pokeCharsPct as unknown as number,
                    deltaLabel: '−95.6%',
                    note: '977,930 → 43,406 字符',
                  },
                  {
                    id: 'z1p_files',
                    label: '文件数量',
                    sub: $.ui.pokeFileText as unknown as string,
                    baseline: 100,
                    value: $.ui.pokeFilesPct as unknown as number,
                    deltaLabel: '−97.6%',
                    note: '413 个文件 → 仅 10 个文件',
                  },
                ]}
              />

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
                <Stat
                  id="z1p_stat_waste"
                  label="Sonnet 3.7 第 10,000 步附近"
                  value="17 步 · 0 行动"
                  diff="建 6 删 9 文件"
                  color="red"
                  description="建第 4 个 master 目录，彻底停止玩游戏"
                />
                <Stat
                  id="z1p_stat_badge"
                  label="当前展示模型游戏进度"
                  value={$.ui.pokeBadgeCount}
                  color="green"
                  description="Fable 5 用 10 文件拿 4 徽章；Opus 5.5 极简通关"
                />
              </div>
            </div>

            {/* Right: Real folder contrast & Magikarp concrete rule */}
            <div id="z1p_files_panel" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              <Terminal id="z1p_term_bad" title="Sonnet 3.7 · 225 个目录（越写越过时）">
                <Terminal.Command>tree memory/ --limit 4</Terminal.Command>
                <Terminal.Output tone="warn">battles/042_pidgey.md  items/potion_19.md</Terminal.Output>
                <Terminal.Output tone="error">master_v4/pos_money.md  # 每回合屏幕都能直接读！</Terminal.Output>
              </Terminal>

              <div when={$.ui.showFableRule} enter="rise" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                <Card id="z1p_fable_card" padding="sm" withBorder>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
                    <span style={{ fontSize: 13, fontWeight: 750 }}>Fable 5 · 只记屏幕不会告诉你的规则</span>
                    <Badge color="green" variant="light">10 文件 · 4 徽章</Badge>
                  </div>
                  <Code block color="green">{`global.md          # 当前目标 + 道馆路线 + 记忆原则\nlocations/         # 路线导航计划\ngameplay/catch.md  # 鲤鱼王连失 7 球后的实测规律：\n  "连丢 3+ 球失败就插入额外 wait 错开时机 → 立刻抓到"`}</Code>
                </Card>
              </div>
            </div>
          </div>
        </div>
      </BoardZone>

      {/* ===================================================================
          ISLAND 1B · CH1: CL-Bench 1.0 学习环演化 & Steering 反转陷阱
          =================================================================== */}
      <BoardZone
        id="zone_1_clbench"
        x={1820}
        y={110}
        w={1280}
        h={700}
        eyebrow="第一章 · 记忆是对未来的押注"
        title="强模型能自己闭合学习环；强加死规矩反而倒扣分"
      >
        <div style={{ display: 'grid', gridTemplateColumns: '1.08fr 0.92fr', gap: 22, alignItems: 'start' }}>
          {/* Left: CL-Bench 1.0 across 6 Claude models */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            <BarChart
              id="z1c_clbench"
              title="CL-Bench 1.0 数据库长程任务均分（实测）"
              subtitle="每题重启新会话，仅保留持久化记忆目录"
              dataKey="model"
              orientation="horizontal"
              layout="grouped"
              data={CL_BENCH_MODELS}
              series={[
                { name: 'baseline', label: '无记忆基线', color: 'gray' },
                { name: 'memory', label: '开启记忆目录', color: 'indigo' },
              ]}
              withLegend
              h={380}
            />
            <Callout
              id="z1c_loop_note"
              kind="idea"
              label="Opus 5 首次闭合学习环（0.564 → 0.828）"
              detail="失败 → 提假设 → 验证 → 写下带证据的规则与防坑警告；Sonnet 5 主动读记忆率达 9/10"
            />
          </div>

          {/* Right: Steering Paradox (Figure 5) */}
          <div id="z1c_steer_col" when={$.ui.showSteeringTrap} enter="rise" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            <BarChart
              id="z1c_s46_boost"
              title="旧模型（Sonnet 4.6）：提示读笔记+验假设直接翻倍"
              dataKey="mode"
              orientation="horizontal"
              data={SONNET46_STEERING}
              series={[{ name: 'score', label: '均分', color: 'teal' }]}
              referenceLine={{ value: 0.7, label: 'Opus 4.7 记忆线 0.70', color: 'indigo' }}
              h={176}
            />

            <BarChart
              id="z1c_rigid_loss"
              title="强模型反转：强加「只记失败」后的记忆收益损失"
              subtitle="越强的模型，被死规矩捆住手脚掉得越狠"
              dataKey="model"
              orientation="horizontal"
              data={RIGID_RULE_LOSS}
              series={[{ name: 'loss', label: '收益跌落幅度', color: 'red' }]}
              h={176}
            />

            <Alert id="z1c_rule_takeaway" color="red" title="告诉强模型记忆的用途，别替它写死规则">
              强加「只记失败」让 Opus 5 收益暴跌 −0.234、Opus 4.7 跌 −0.150。
            </Alert>
          </div>
        </div>
      </BoardZone>

      {/* ===================================================================
          ISLAND 2A · CH2: 月见山陷阱 — 克制也会写错，靠离线「做梦」纠错
          =================================================================== */}
      <BoardZone
        id="zone_2_mtmoon"
        x={3540}
        y={110}
        w={1340}
        h={700}
        eyebrow="第二章 · 写错一条笔记怎么救？"
        title="月见山单向悬崖：一条错误笔记让 Claude 反复跳崖三次"
      >
        <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <div style={{ display: 'flex', alignItems: 'center', minHeight: 42 }}>
            <Callout
              id="z2m_warn"
              when={eq($.ui.mtMode, 'wrong')}
              kind="warning"
              label="Raw Memory · 盲信错误笔记"
              detail="误记「精灵中心在东侧」→ 宣布 Mt Moon DONE → 导航看不出单向悬崖，连跌三次折返起点"
            />
            <Callout
              id="z2m_ok"
              when={eq($.ui.mtMode, 'dreamed')}
              kind="stamp"
              label="Memory + Dreaming · 回查原始日志纠偏"
              detail="离线对比原始对话记录，抓住地理矛盾并重写笔记 → 立刻折返回洞直奔华蓝市"
            />
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1.46fr 0.54fr', gap: 20, alignItems: 'center' }}>
            {/* Left: Clean 3-column Mt. Moon topology with explicit placement & zero overlap */}
            <div
              id="z2m_map"
              style={{
                position: 'relative',
                display: 'grid',
                gridTemplateColumns: '112px 1fr 164px',
                gridTemplateRows: 'auto auto',
                columnGap: 44,
                rowGap: 68,
                alignItems: 'center',
                minHeight: 440,
              }}
            >
              {/* Row 1 Col 1 */}
              <div style={{ gridColumn: 1, gridRow: 1, display: 'flex', justifyContent: 'center' }}>
                <StickFigure id="z2m_claude" pose="thinking" label="Claude" role="走出精灵中心" size={50} />
              </div>

              {/* Row 1 Col 2 */}
              <div style={{ gridColumn: 2, gridRow: 1 }}>
                <ClusterBox id="z2m_cave_box" label="月见山（西进东出 · 洞口旁有单向悬崖）" tone="info" badge="MT. MOON">
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 28, width: '100%' }}>
                    <ArchNode id="z2m_center" label="西侧精灵中心" sub="真实地标在西" icon="linux" />
                    <ArchNode id="z2m_cave" label="月见山洞口" sub="穿洞去华蓝市" icon="git" fill="solid" />
                  </div>
                </ClusterBox>
              </div>

              {/* Row 1 Col 3 */}
              <div style={{ gridColumn: 3, gridRow: 1 }}>
                <ArchNode id="z2m_cerulean" label="华蓝市" sub="1,935 步抵达" icon="grafana" />
              </div>

              {/* Row 2 Col 1 */}
              <div style={{ gridColumn: 1, gridRow: 2 }}>
                <Database
                  id="z2m_transcript"
                  label="原始日志"
                  engine="sqlite"
                  role="真相底盘"
                />
              </div>

              {/* Row 2 Col 2 */}
              <div style={{ gridColumn: 2, gridRow: 2, display: 'flex', justifyContent: 'center' }}>
                <FlowNode id="z2m_ledge" shape="decision" label="单向悬崖" sub="跳下回不去 · 导航盲区" tone="danger" />
              </div>

              {/* Row 2 Col 3 */}
              <div style={{ gridColumn: 3, gridRow: 2 }}>
                <ArchNode id="z2m_pewter" label="折返尼比市" sub="连跌 3 次放弃" icon="prometheus" />
              </div>

              {/* Always-mounted edges */}
              <FlowEdge id="e_m_start" from="z2m_claude" to="z2m_center" fromSide="right" toSide="left" route="straight" label="读笔记" />
              <FlowEdge
                id="e_m_wrong_drop"
                from="z2m_center"
                to="z2m_ledge"
                fromSide="bottom"
                toSide="top"
                route="ortho"
                dashed
                label={$.ui.mtWrongEdgeLabel}
                tone={$.ui.mtWrongEdgeTone}
              />
              <FlowEdge
                id="e_m_pewter"
                from="z2m_ledge"
                to="z2m_pewter"
                fromSide="right"
                toSide="left"
                route="straight"
                dashed
                label="退回起点"
                tone={$.ui.mtWrongEdgeTone}
              />
              <FlowEdge
                id="e_m_dream_check"
                from="z2m_transcript"
                to="z2m_center"
                fromSide="top"
                toSide="bottom"
                route="ortho"
                label={$.ui.mtDreamEdgeLabel}
                tone={$.ui.mtDreamEdgeTone}
              />
              <FlowEdge
                id="e_m_reenter"
                from="z2m_center"
                to="z2m_cave"
                fromSide="right"
                toSide="left"
                route="straight"
                label={$.ui.mtFixedEdgeLabel}
                tone={$.ui.mtFixedEdgeTone}
              />
              <FlowEdge
                id="e_m_win"
                from="z2m_cave"
                to="z2m_cerulean"
                fromSide="right"
                toSide="left"
                route="straight"
                label="穿洞抵达"
                tone={$.ui.mtFixedEdgeTone}
              />
            </div>

            {/* Right: Compact 3-field DataCard (constant height across diff so camera never zooms out!) */}
            <div id="z2m_note_col" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              <DataCard
                id="z2m_note_card"
                title="memory/mt_moon.md"
                value={$.data.mtNote}
                fields={[
                  { key: 'landmark', label: '地标位置' },
                  { key: 'status', label: '状态判断' },
                  { key: 'nextMove', label: '下一步' },
                ]}
              />
            </div>
          </div>
        </div>
      </BoardZone>

      {/* ===================================================================
          ISLAND 2B · CH2: 3,000 步实测进度曲线（Figure 8）
          =================================================================== */}
      <BoardZone
        id="zone_2_curve"
        x={120}
        y={1210}
        w={1260}
        h={720}
        eyebrow="第二章 · 3,000 步实测对比"
        title="只有「记忆 + 离线做梦」穿过月见山，第 1,935 步到达华蓝市"
      >
        <div style={{ display: 'grid', gridTemplateColumns: '1.32fr 0.68fr', gap: 22, alignItems: 'center' }}>
          <LineChart
            id="z2c_progress"
            title="前往华蓝市进度（3,000 步累计行动）"
            subtitle="里程碑（1,935 步抵达 / 未到达）为原文 Figure 8 实测，中间折点为趋势示意"
            dataKey="step"
            unit="%"
            yDomain={[0, 105]}
            curve="monotone"
            data={MT_MOON_CURVE}
            series={[
              { name: 'dream', label: '记忆 + 离线做梦', color: 'green', area: true },
              { name: 'none', label: '无记忆对照', color: 'gray', dashed: true },
              { name: 'raw', label: '未纠错原始记忆', color: 'red' },
            ]}
            referenceLine={{ value: 100, label: '抵达华蓝市（1,935 步）', color: 'green' }}
            withLegend
            h={440}
          />

          <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            <Stat
              id="z2c_st_dream"
              label="记忆 + 离线做梦"
              value="1,935 步通关"
              diff="抵达华蓝市"
              color="green"
              description="回查日志改写地标后一次穿洞成功"
            />
            <Stat
              id="z2c_st_raw"
              label="未纠错原始记忆"
              value="跌崖 ×3"
              diff="倒退回尼比市"
              color="red"
              description="错笔记甚至比「无记忆」表现更差"
            />
            <Callout
              id="z2c_take"
              kind="badge"
              label="核心洞见"
              detail="没经过验证的错误记忆，比完全失忆更危险——它会把 Agent 锁死在错误循环里"
            />
          </div>
        </div>
      </BoardZone>

      {/* ===================================================================
          ISLAND 3 · CH3: 四层记忆栈 & 顶层 200 行 / 25 KB 索引红线
          =================================================================== */}
      <BoardZone
        id="zone_3_stack"
        x={1820}
        y={1210}
        w={1340}
        h={720}
        eyebrow="第三章 · 四层记忆金字塔"
        title="像人脑「海马体 + 睡眠巩固」一样，离线做梦打通四层记忆栈"
      >
        <div style={{ display: 'grid', gridTemplateColumns: '1.36fr 0.64fr', gap: 28, alignItems: 'center' }}>
          {/* Left: Clean 3-column Flexbox hierarchy (zero CSS grid auto-placement ambiguity!) */}
          <div
            id="z3s_arch"
            style={{
              position: 'relative',
              display: 'flex',
              alignItems: 'stretch',
              justifyContent: 'space-between',
              gap: 72,
              padding: '6px 0',
            }}
          >
            {/* Column 1: Next Session (top) & Current Session (bottom) */}
            <div style={{ width: 108, display: 'flex', flexDirection: 'column', justifyContent: 'space-between', alignItems: 'center', padding: '10px 0 42px' }}>
              <StickFigure id="z3s_next" pose="coding" label="下一次会话" role="开场加载顶层" size={48} />
              <StickFigure id="z3s_curr" pose="running" label="当前会话" role="边做边记日志" size={48} />
            </div>

            {/* Column 2: The 4 Memory Layers stacked Top → Bottom */}
            <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: 18, justifyContent: 'center' }}>
              <ArchNode
                id="z3s_l4"
                label="L4 · 预加载上下文"
                sub="Injected Context · 每局必读薄索引"
                icon="redis"
                fill="solid"
                metric="≤ 200 行"
              />
              <ArchNode
                id="z3s_l3"
                label="L3 · 衍生知识结构"
                sub="Representations · 互联 Wiki 地图"
                icon="notion"
                metric="按需导航"
              />
              <ArchNode
                id="z3s_l2"
                label="L2 · 记忆笔记"
                sub="Memory Notes · 会话中押注的高信号规则"
                icon="git"
                metric="实时记下"
              />
              <Database
                id="z3s_l1"
                label="L1 · 原始日志"
                engine="postgres"
                role="Transcripts"
                storage="全量可搜真相"
              />
            </div>

            {/* Column 3: Offline Dreaming Engine */}
            <div style={{ width: 196, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              <ClusterBox id="z3s_dream_box" label="离线做梦 Dreaming" tone="accent" badge="SLEEP">
                <div style={{ display: 'flex', flexDirection: 'column', gap: 8, padding: '6px 0' }}>
                  <ArchNode id="z3s_dream_core" label="后台反思引擎" sub="纠错 · 织网 · 提纯" icon="kubernetes" fill="solid" />
                </div>
              </ClusterBox>
            </div>

            {/* Clean corridor FlowEdges */}
            <FlowEdge id="e_s_write_l1" from="z3s_curr" to="z3s_l1" fromSide="right" toSide="left" route="ortho" label="沉淀日志" />
            <FlowEdge id="e_s_write_l2" from="z3s_curr" to="z3s_l2" fromSide="right" toSide="left" route="ortho" label="记笔记" />
            <FlowEdge id="e_s_inject" from="z3s_l4" to="z3s_next" fromSide="left" toSide="right" route="straight" label="开局注入" tone="ok" />
            <FlowEdge id="e_s_d_l1" from="z3s_l1" to="z3s_dream_core" fromSide="right" toSide="bottom" route="ortho" label="回查真相" tone="info" />
            <FlowEdge id="e_s_d_l2" from="z3s_dream_core" to="z3s_l2" fromSide="left" toSide="right" route="ortho" label="纠错" tone="accent" />
            <FlowEdge id="e_s_d_l3" from="z3s_dream_core" to="z3s_l3" fromSide="left" toSide="right" route="ortho" label="织 Wiki" tone="accent" />
            <FlowEdge id="e_s_d_l4" from="z3s_dream_core" to="z3s_l4" fromSide="top" toSide="right" route="ortho" label="提纯/下沉" tone="ok" />
          </div>

          {/* Right: Claude Code MEMORY.md Top-Layer Budget */}
          <div id="z3s_budget_panel" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            <Card id="z3s_mem_card" padding="md" withBorder>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
                <span style={{ fontSize: 14, fontWeight: 750 }}>顶层为什么必须极薄？</span>
                <Badge color="orange" variant="light">Claude Code 红线</Badge>
              </div>
              <RatioBar
                id="z3s_ratio"
                title={$.ui.topIndexLabel}
                total={100}
                left={$.ui.topIndexPct as unknown as number}
                threshold={25}
                labels={['顶层自动注入']}
                remainderLabel="细节沉入下层"
                thresholdLabel="上限 200 行 / 25 KB"
                unit="%"
                colors={['indigo', 'gray']}
              />
            </Card>

            <Code id="z3s_index_code" block color="blue">{`# MEMORY.md（仅预加载前 200 行 / 25 KB）\n- 部署规范 → notes/deploy.md\n- 数据库坑点 → wiki/db-index.md\n- 长篇细节 → 已下沉，不占每局上下文`}</Code>

            <Alert
              id="z3s_alert_adherence"
              when={eq($.ui.stackStage, 'budget')}
              enter="rise"
              color="orange"
              title="塞太多不只是费 Token"
            >
              Claude Code 实测警告：启动指令文件越长，模型遵循率越低——顶层只留薄目录，细节全下沉。
            </Alert>
          </div>
        </div>
      </BoardZone>

      {/* ===================================================================
          ISLAND 4A · CH4: Stainless 35 万份文档 Wiki 规模化成长（Figure 10）
          =================================================================== */}
      <BoardZone
        id="zone_4_stainless"
        x={3560}
        y={1210}
        w={1280}
        h={720}
        eyebrow="第四章 · 离线织网的威力"
        title="35 万份公司文档：做梦 128 轮后，Wiki + 搜索涨到 61% 还省 2 万 Token"
      >
        <div style={{ display: 'grid', gridTemplateColumns: '1.28fr 0.72fr', gap: 22, alignItems: 'center' }}>
          <LineChart
            id="z4s_curve"
            title="Stainless 内部语料 25 题评分准则通过率（Opus 5）"
            subtitle="2 轮与 128 轮及纯搜索 53% 为原文实测；8 / 32 轮为趋势示意"
            dataKey="sessions"
            unit="%"
            yDomain={[0, 70]}
            curve="monotone"
            data={STAINLESS_CURVE}
            series={[
              { name: 'wikiSearch', label: 'Wiki + 搜索工具', color: 'indigo', area: true },
              { name: 'searchOnly', label: '仅搜索（无 Wiki）', color: 'gray', dashed: true },
              { name: 'wikiOnly', label: '仅靠 Wiki 回答', color: 'orange' },
            ]}
            withLegend
            h={430}
          />

          <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            <Badge color="blue" variant="light" size="lg">{$.ui.wikiSessionsBadge}</Badge>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
              <Stat id="z4s_pages" label="Wiki 页面" value={$.ui.wikiPagesStat} color="blue" />
              <Stat id="z4s_links" label="页间链接" value={$.ui.wikiLinksStat} color="indigo" />
            </div>
            <Stat
              id="z4s_tokens"
              label="Wiki + 搜索平均每题省下"
              value="~20,000"
              diff="Tokens / 题"
              color="green"
              description="先顺着地图定位再精搜，少走弯路"
            />
            <Callout
              id="z4s_metaphor"
              kind="idea"
              label="从新人长成老员工"
              detail="第 2 轮像刚入职（仅 13%），128 轮织出 12,893 条链接后与搜索互补登顶 61%"
            />
          </div>
        </div>
      </BoardZone>

      {/* ===================================================================
          ISLAND 4B · CH4: Wiki 不是银弹 — 适用边界、博尔赫斯地图与并发覆盖修复
          =================================================================== */}
      <BoardZone
        id="zone_4_limits"
        x={120}
        y={2330}
        w={1280}
        h={700}
        eyebrow="第四章 · Wiki 的真实边界与自进化"
        title="跨文档大胜、单文档无感；写歪会膨胀 1.77 倍或互相覆盖"
      >
        <Card padding="md" withBorder>
          <Compare id="cmp_wiki_limits" value={$.ui.wikiLimitsTab} mode="toggle">
            <Compare.Side value="boundaries" label="适用边界 & 博尔赫斯膨胀陷阱">
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 18, paddingTop: 10 }}>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                  <BarChart
                    id="z4l_merger"
                    title="跨文档并购 24 题（需综合判断与计算）"
                    dataKey="method"
                    orientation="horizontal"
                    unit="%"
                    data={MERGER_VS_SEARCH}
                    series={[{ name: 'accuracy', label: '正确率', color: 'green' }]}
                    h={180}
                  />
                  <Alert id="z4l_single_alert" color="blue" title="什么时候白费功夫？">
                    另一组 LAB 任务里 57 项要点几乎全在同一份备忘录中——直接文本搜索就能搜到，建 Wiki 没有明显增益。
                  </Alert>
                </div>

                <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                  <BarChart
                    id="z4l_borges"
                    title="博尔赫斯地图陷阱：Wiki 比原文件还大"
                    dataKey="source"
                    orientation="horizontal"
                    unit=" KB"
                    data={BORGES_BLOAT}
                    series={[{ name: 'kb', label: '体积', color: 'red' }]}
                    h={180}
                  />
                  <Alert id="z4l_borges_alert" color="orange" title="1:1 地图等于没有抽象">
                    10 份 115 KB 原件竟生成了 68 页 203 KB 的 Wiki（1.77 倍），还有孤立无链接页面。
                  </Alert>
                </div>
              </div>
            </Compare.Side>

            <Compare.Side value="concurrency" label="指令反思（72% → 100%）& 二次做梦补漏">
              <div style={{ display: 'grid', gridTemplateColumns: '1.08fr 0.92fr', gap: 18, paddingTop: 10 }}>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                  <BarChart
                    id="z4l_contract"
                    title="LAB 收购合同：57 项关键条款保留率"
                    dataKey="method"
                    orientation="horizontal"
                    unit="%"
                    data={CONTRACT_SURVIVAL}
                    series={[{ name: 'pct', label: '存活率', color: 'indigo' }]}
                    h={190}
                  />
                  <Alert id="z4l_contract_alert" color="green" title="反思失败 → 重写做梦指令">
                    4 个 Agent 并发写同一张 provisions.md 互相覆盖只剩 41/57；改成「一合同独立一页 + 逐字摘录」后直接 57/57 全满。
                  </Alert>
                </div>

                <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                  <Stat
                    id="z4l_pass2_links"
                    label="第二遍做梦跨会话补漏"
                    value="9 条断链全修"
                    diff="225 → 278 链接"
                    color="green"
                    description="指向不存在页面 escrow-agreement 的 9 条断链全部重指正确合同页"
                  />
                  <Terminal id="z4l_term_pass2" title="dreaming-pass-2.log">
                    <Terminal.Command>wiki-audit --repair-links</Terminal.Command>
                    <Terminal.Output tone="ok">repointed 9 links → buyer-form-escrow-agreement</Terminal.Output>
                    <Terminal.Output tone="ok">added 3 pages: index, instructions-email, escalations (38→41)</Terminal.Output>
                  </Terminal>
                </div>
              </div>
            </Compare.Side>
          </Compare>
        </Card>
      </BoardZone>

      {/* ===================================================================
          ISLAND 5A · CH5: 向前生活 vs 向后理解（可暂停交互对比 + 三大开放权衡）
          =================================================================== */}
      <BoardZone
        id="zone_5_tradeoffs"
        x={1820}
        y={2330}
        w={1300}
        h={700}
        eyebrow="第五章 · 终极工程权衡"
        title="向前生活，向后理解：实时记笔记 vs 离线后台做梦"
      >
        <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <Card padding="md" withBorder>
            <Compare id="cmp_tradeoffs" value={$.ui.tradeoffSide} mode="toggle">
              <Compare.Side value="online" label="会话中实时写（向前生活 · 海马体）">
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 14, paddingTop: 8 }}>
                  <Stat label="核心优势" value="当场可用" diff="+即时抓痛点" color="blue" description="刚踩坑立刻在源头标出显著事件，下一轮马上读得到" />
                  <Stat label="固有代价" value="分散主线注意力" diff="-视野局限" color="orange" description="边干活边整理拖慢主任务，且只能看到当前单次会话" />
                </div>
              </Compare.Side>
              <Compare.Side value="dream" label="离线后台做梦（向后理解 · 睡眠巩固）">
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 14, paddingTop: 8 }}>
                  <Stat label="核心优势" value="跨会话纠错织网" diff="+全局视域" color="green" description="对照原始日志纠偏、合并重复页、修补断链、给顶层瘦身" />
                  <Stat label="固有代价" value="消耗额外算力" diff="-非实时生效" color="orange" description="需要按访问频次与信息易变度调度节奏，不能盲目全量重跑" />
                </div>
              </Compare.Side>
            </Compare>
          </Card>

          <StateFlow
            id="z5t_cadence"
            value={$.ui.tradeoffSide}
            states={['online', 'dream']}
            labels={{
              online: '1. 会话中：克制记下高信号押注',
              dream: '2. 离线时：回查日志纠错 · 织网 · 瘦身',
            }}
          />

          <div when={$.ui.showOpenQuestions} enter="rise" style={{ display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: 12 }}>
            <Card id="z5t_q1" padding="sm" withBorder>
              <div style={{ fontSize: 13, fontWeight: 750, marginBottom: 4 }}>权衡 ① 何时写入</div>
              <div style={{ fontSize: 12, color: '#525866' }}>实时写即时可用但分心；离线梦干净但有延迟。</div>
            </Card>
            <Card id="z5t_q2" padding="sm" withBorder>
              <div style={{ fontSize: 13, fontWeight: 750, marginBottom: 4 }}>权衡 ② 做梦频率</div>
              <div style={{ fontSize: 12, color: '#525866' }}>不盲目全量复核，优先盯高频访问与易漂移信息。</div>
            </Card>
            <Card id="z5t_q3" padding="sm" withBorder>
              <div style={{ fontSize: 13, fontWeight: 750, marginBottom: 4 }}>权衡 ③ 搜日志 vs 维 Wiki</div>
              <div style={{ fontSize: 12, color: '#525866' }}>日志搜索保底，Wiki 提效但须防错误与幻觉累积。</div>
            </Card>
          </div>
        </div>
      </BoardZone>

      {/* ===================================================================
          ISLAND 5B · CH5: 收束闭环 — 带走的三条铁律
          =================================================================== */}
      <BoardZone
        id="zone_5_takeaway"
        x={3560}
        y={2330}
        w={1280}
        h={700}
        eyebrow="第五章 · 带走这三条记忆设计铁律"
        title="为什么记越多越迷路？因为缺了「克制写入 + 离线做梦」"
      >
        <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 14 }}>
            <Card id="z5k_c1" padding="md" withBorder>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
                <span style={{ fontSize: 15, fontWeight: 750 }}>① 少即是多，放手让强模型挑重点</span>
                <Badge color="green" variant="light">✓ 413 → 10 文件</Badge>
              </div>
              <div style={{ fontSize: 13, color: '#525866' }}>
                只存屏幕读不到的策略与验证规则；告诉前沿模型记忆的用途，别用死规矩捆死它。
              </div>
            </Card>

            <Card id="z5k_c2" padding="md" withBorder>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
                <span style={{ fontSize: 15, fontWeight: 750 }}>② 原始日志是真相，离线做梦负责纠错</span>
                <Badge color="green" variant="light">✓ 1,935 步穿洞</Badge>
              </div>
              <div style={{ fontSize: 13, color: '#525866' }}>
                未经核对的错笔记比失忆更致命；保留 Transcripts，让后台做梦定期查错补漏。
              </div>
            </Card>

            <Card id="z5k_c3" padding="md" withBorder>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
                <span style={{ fontSize: 15, fontWeight: 750 }}>③ 顶层极薄当索引，下层织网守边界</span>
                <Badge color="green" variant="light">✓ ≤ 200 行 / 25 KB</Badge>
              </div>
              <div style={{ fontSize: 13, color: '#525866' }}>
                预加载只留目录；跨文档才建 Wiki 并与搜索配合，警惕博尔赫斯膨胀与并发覆盖。
              </div>
            </Card>

            <Card id="z5k_c4" when={$.ui.showChecklistAnswers} enter="rise" padding="md" withBorder>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
                <span style={{ fontSize: 15, fontWeight: 750 }}>④ 向前生活，向后理解</span>
                <Badge color="blue" variant="light">Kierkegaard</Badge>
              </div>
              <div style={{ fontSize: 13, color: '#525866' }}>
                没有任何模型能预知未来回合；用离线算力回头整理过去，才让下一次出发走得更稳。
              </div>
            </Card>
          </div>

          <Alert id="z5k_source" color="gray" title="原始研究出处">
            Anthropic Engineering — The components of agent memory（2026-11-06 · Lance Martin）· 所有基准数据均取自原文正文与图表，曲线中间段已注明趋势示意。
          </Alert>
        </div>
      </BoardZone>
    </Canvas>
  );
}
