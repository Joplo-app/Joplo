/**
 * Fixture 3（Agent 代码变更 Review）：直接写订单状态 → 事务内更新 + Outbox 事件
 *
 * 严格践行首帧极简 + 因果渐进揭示 + 公开证据抽屉（work.context）：
 * 1. old_window：DiffLayer 先隐去核对清单；TraceLayer 只画旧架构（Order Service → orders 表 + 直发 MQ 崩溃点），
 *    绝不在讲旧代码时提前把新 Outbox 表和 Relay 画满屏幕！
 * 2. minimal_diff：editCode 揭示最小 diff，此时再展开 3 条源码审查重点；
 * 3. crash_retry：隐藏旧直发虚线，仅呈现新架构（单库 ACID 事务边界 + Outbox Relay + Kafka + 消费端）并揭示 At-Least-Once 重复投递；
 * 4. evidence_risks：展示全部标注 not_run 的测试证据矩阵，完整元信息与术语解释同步挂载在 work.context。
 */
import {
  $,
  callout,
  chapter,
  done,
  explain,
  hold,
  layer,
  narrate,
  not,
  patch,
  shot,
  spotlight,
  work,
  type JNode,
} from '@joplo-app/kit';
import { Editor, editCode, highlightLines } from '@joplo-app/plugin-code';
import {
  ArchNode,
  BoardZone,
  ClusterBox,
  Database,
  FlowEdge,
  QueuePipe,
  pulse,
  setStatus,
} from '@joplo-app/plugin-diagram';
import {
  Alert,
  Badge,
  Compare,
  DataTable,
  Group,
  KeyValue,
  Paper,
  SimpleGrid,
  Stack,
  Text,
  Title,
} from '@joplo-app/plugin-ui';
import { V_NEW, V_OLD } from '../shared/code.ts';

const ui = $.ui;
const setUi = (v: Record<string, string | number | boolean>) => patch($.ui, v);

function DiffLayer(): JNode {
  return (
    <Stack px="lg" pt={58} pb="lg" gap="md" h="100%">
      <Group justify="space-between" align="center">
        <Group gap="sm">
          <Title order={3}>代码变更 Review：事务内更新 + Outbox</Title>
          <Badge color="orange" variant="light">虚构变更 · 测试未跑 (not_run)</Badge>
        </Group>
        <Badge color="gray" variant="light">视觉辅助定位 · 不替代阅读真实 diff</Badge>
      </Group>

      <SimpleGrid cols={2} spacing="md">
        <Editor id="order_code" file="src/orders/confirm.ts" lang="typescript" code={V_OLD} h={460} />

        <Stack gap="sm">
          <Paper id="pr_meta" withBorder p="sm" radius="md">
            <Stack gap="xs">
              <Text fw={700} size="sm">变更摘要（真实 PR 需绑定实际 SHA）</Text>
              <KeyValue
                withDivider
                items={[
                  { label: '目标文件', value: 'src/orders/confirm.ts（confirmOrder）' },
                  { label: '当前版本', value: ui.diffPhase },
                  { label: '投递语义', value: ui.deliveryGuarantee },
                ]}
              />
            </Stack>
          </Paper>

          <Alert id="diff_boundary_alert" color={ui.diffTone} title={ui.diffAlertTitle}>
            {ui.diffAlertBody}
          </Alert>

          {/* 审查重点仅在揭示新 Diff 后出现，避免首帧过载 */}
          <Paper id="review_anchor" when={ui.showReviewAnchor} withBorder p="sm" radius="md">
            <Stack gap="xs">
              <Text fw={700} size="sm">源码核对重点（合入前必看）</Text>
              <KeyValue
                withDivider
                items={[
                  { label: '核对 1', value: 'orders 与 outbox_events 是否确属同一 ACID 数据库事务' },
                  { label: '核对 2', value: '事务内是否残留外部 RPC / 网络调用（避免长事务锁表）' },
                  { label: '核对 3', value: '下游消费端是否已具备按事件 ID 去重的幂等逻辑' },
                ]}
              />
            </Stack>
          </Paper>
        </Stack>
      </SimpleGrid>
    </Stack>
  );
}

function TraceLayer(): JNode {
  return (
    <Stack px="lg" pt={58} pb="lg" gap="md" h="100%">
      <Group justify="space-between" align="center">
        <Group gap="sm">
          <Title order={3}>同输入故障重放（订单 ORD-702）</Title>
          <Badge color="orange" variant="light">模拟 crash/retry 轨迹 · 非实测日志</Badge>
        </Group>
        <Badge color="blue" variant="light">{ui.traceModeBadge}</Badge>
      </Group>

      <BoardZone id="outbox_board" eyebrow="FAILURE WINDOW & RETRY TRACE" title={ui.boardTitle}>
        <div style={{ position: 'relative', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 44, padding: '44px 12px 38px' }}>
          <ArchNode id="svc" label="Order Service" icon="typescript" metric="ORD-702" fill="solid" />

          <ClusterBox id="tx_box" label={ui.txBoxLabel} cloud="aws">
            <Group gap="md">
              <Database id="pg_orders" label="orders 表" engine="postgres" storage="status=PAID" />
              <Database id="pg_outbox" when={ui.showNewPath} label="outbox_events" engine="postgres" storage="PENDING → SENT" />
            </Group>
          </ClusterBox>

          <ArchNode id="relay" when={ui.showNewPath} label="Outbox Relay" icon="go" metric="轮询补发" />
          <QueuePipe id="mq" engine="kafka" label="order.paid" />
          <ArchNode id="consumer" label="履约消费端" icon="nodejs" metric="须自行幂等" />

          {/* 旧路径与新路径严格分拍显示：讲旧代码时不出现 Outbox/Relay，讲新路径时撤掉旧直发虚线 */}
          <FlowEdge id="e_svc_orders" from="svc" to="pg_orders" fromSide="right" toSide="left" route="straight" label="① UPDATE PAID" />
          <FlowEdge id="e_svc_mq_old" when={not(ui.showNewPath)} from="svc" to="mq" fromSide="top" toSide="top" toOffset="0%" route="ortho" dashed label="旧路径直发（崩溃点）" />
          <FlowEdge id="e_svc_outbox" when={ui.showNewPath} from="svc" to="pg_outbox" fromSide="bottom" toSide="bottom" route="ortho" label="② 同事务写 Outbox" />
          <FlowEdge id="e_outbox_relay" when={ui.showNewPath} from="pg_outbox" to="relay" fromSide="right" toSide="left" route="straight" label="③ 拉取 PENDING" />
          <FlowEdge id="e_relay_mq" when={ui.showNewPath} from="relay" to="mq" fromSide="top" toSide="top" toOffset="-30%" route="curve" bend={-26} label="④ Publish" />
          <FlowEdge id="e_mq_consumer" from="mq" to="consumer" fromSide="top" toSide="top" fromOffset="30%" route="curve" bend={-26} label="⑤ At-Least-Once" />
        </div>
      </BoardZone>

      <Alert id="trace_outcome" color={ui.traceTone} title={ui.traceTitle}>
        {ui.traceBody}
      </Alert>
    </Stack>
  );
}

function EvidenceLayer(): JNode {
  return (
    <Stack px="lg" pt={58} pb="lg" gap="md" h="100%">
      <Group justify="space-between" align="center">
        <Group gap="sm">
          <Title order={3}>测试证据、未验证项与剩余风险</Title>
          <Badge color="red" variant="light">本虚构变更无真实 CI 实跑结果（全标 not_run）</Badge>
        </Group>
        <Badge color="gray" variant="light">完整细节见「证据与前提」</Badge>
      </Group>

      <DataTable
        id="test_matrix"
        columns={[
          { accessor: 'item', title: '验证项 / 证据来源' },
          { accessor: 'kind', title: '性质' },
          { accessor: 'status', title: '状态', badge: { not_run: 'red', illustrative: 'orange' } },
          { accessor: 'note', title: '说明与合并前要求' },
        ]}
        records={[
          { id: 'r1', item: 'confirmOrder 事务原子提交单测', kind: '自动化测试', status: 'not_run', note: '虚构样本未执行；真实 PR 需贴出测试名与 CI 日志' },
          { id: 'r2', item: '事务后立即 kill 进程的崩溃恢复集成测试', kind: '集成测试', status: 'not_run', note: '验证 outbox 行留存且 Relay 重启后补发' },
          { id: 'r3', item: 'Relay 重复投递下的消费端幂等去重测试', kind: '契约测试', status: 'not_run', note: 'Outbox ≠ exactly-once，合并前须核实所有消费者' },
          { id: 'r4', item: 'outbox_events 建表与索引迁移锁检查', kind: '迁移检查', status: 'not_run', note: '评估线上大表锁表与归档清理策略' },
          { id: 'r5', item: '本 Joplo 崩溃/重试重放动画', kind: '模拟示意', status: 'illustrative', note: '仅解释故障因果，不构成测试通过证明' },
        ]}
      />

      <Compare id="risk_compare" defaultValue="residual" value={ui.riskTab} mode="side-by-side">
        <Compare.Side value="residual" label="已关闭窗口 vs 仍存在的风险">
          <Stack gap={6}>
            <Text size="sm">✓ 关闭：orders 更新已提交但发消息崩溃导致“事件永久丢失”。</Text>
            <Text size="sm">⚠ 残留 1：Relay 发布后回写 SENT 前崩溃 → 必然可能重复投递。</Text>
            <Text size="sm">⚠ 残留 2：本 diff 未包含 Relay 多实例抢锁（SKIP LOCKED）与表清理代码。</Text>
          </Stack>
        </Compare.Side>
        <Compare.Side value="questions" label="Reviewer 核对清单（可选自检）">
          <Stack gap={6}>
            <Text size="sm">1. 变更意图与关闭的故障窗口是否清晰？</Text>
            <Text size="sm">2. 所有下游消费端是否已确认按 event_id 幂等去重？</Text>
            <Text size="sm">3. 上方 4 项 not_run 测试哪些必须在合入前补齐？</Text>
            <Text size="sm">4. 是否已直接核对真实 Git diff 与完整文件源码？</Text>
          </Stack>
        </Compare.Side>
      </Compare>
    </Stack>
  );
}

// Scene 1: 变更意图 + 旧行为与故障窗口（TraceLayer 仅显示旧架构，零 Outbox 剧透）
const old_window = chapter('旧实现哪里会丢事件？', {
  description: '先看旧代码双写结构，再冻结在 DB 提交后发消息崩溃的故障窗口',
  expected: '能准确指出旧实现中写 DB 成功与发 MQ 失败之间的事件丢失窗口',
  context: { evidence: ['R1_DUAL_WRITE'] },
})
  .system(
    '旧代码双写',
    '变更前：先改订单表，再发事件总线',
    setUi({
      diffPhase: '变更前（直接双写）',
      deliveryGuarantee: '高风险：崩溃即丢失事件',
      diffTone: 'red',
      diffAlertTitle: '旧实现痛点：DB 提交与发消息不在同一原子边界',
      diffAlertBody: '第 3–6 行提交 orders=PAID 后，第 8 行发 eventBus 之前若进程重启，事件永久丢失。',
      showReviewAnchor: false,
      showNewPath: false,
      txBoxLabel: '业务数据库（旧：单表提交）',
    }),
    highlightLines('order_code', 3, 8),
    narrate('旧代码先写订单表，再直接发事件总线。第 6 行和第 8 行之间没有共享事务。'),
  )
  .system(
    '冻结故障窗口',
    'ORD-702：DB 已提交 PAID，发 MQ 崩溃 → 事件丢失',
    shot('outbox_board'),
    setUi({
      showNewPath: false,
      txBoxLabel: '业务数据库（旧：单表提交）',
      traceModeBadge: '旧路径 · 故障窗口',
      boardTitle: '旧实现：ORD-702 写库成功，直发 MQ 前进程崩溃',
      traceTone: 'red',
      traceTitle: '故障窗口：状态已变成 PAID，但履约与通知永远收不到事件',
      traceBody: 'orders 表已提交无法回滚，内存里的 publish 调用随着进程崩溃消失，上下游状态就此分裂。',
    }),
    setStatus('pg_orders', 'healthy'),
    setStatus('svc', 'down'),
    setStatus('mq', 'degraded'),
    pulse('e_svc_orders', { label: 'PAID 已提交', tone: 'success' }),
    pulse('e_svc_mq_old', { label: '✕ 崩溃丢失', tone: 'danger' }),
    hold(2.4),
    narrate('用 ORD-702 走旧路径：库已提交成已支付，进程却在发消息前崩溃，事件永久丢失。'),
    done('定位旧实现的双写事件丢失窗口'),
  )
  .context({ evidence: ['R1_DUAL_WRITE'] });

// Scene 2: 最小 diff 与新事务边界
const minimal_diff = chapter('最小 Diff：把两步放进同一事务', {
  description: '最小改动：用 db.transaction 同时写 orders 与 outbox_events',
  expected: '看清核心 diff 改动行以及新的单库 ACID 事务边界',
  context: { evidence: ['R2_ATOMIC_TX'] },
})
  .system(
    '展示最小 Diff',
    '移除直发 MQ，改为同事务写 outbox_events',
    shot('order_code'),
    editCode('order_code', V_NEW),
    setUi({
      diffPhase: '变更后（最小 Diff：事务 + Outbox）',
      deliveryGuarantee: 'At-Least-Once（需消费端幂等）',
      diffTone: 'blue',
      diffAlertTitle: '新事务边界：orders 与 outbox_events 同成同败',
      diffAlertBody: '同一 db.transaction 保证订单提交成 PAID 时，PENDING 事件一定落库；不再在请求线程里直调 eventBus。',
    }),
    narrate('最小改动：删掉直发事件，把订单更新和写 outbox 表包进同一个数据库事务。'),
  )
  .system(
    '高亮事务边界',
    '核心改动集中在第 3–13 行事务体',
    setUi({ showReviewAnchor: true }),
    highlightLines('order_code', 3, 13),
    explain('请同时在真实源码里核对事务内是否混入其他外部网络请求'),
    hold(9.5),
    narrate('核对第 3 到 13 行：两表须在同一库事务内。动画只助定位，仍需核对完整 diff。'),
    done('确认最小 diff 与新的单库事务边界'),
  )
  .context({ evidence: ['R2_ATOMIC_TX'] });

// Scene 3: 同输入模拟 crash/retry（切到新路径拓扑，隐藏旧直发虚线，显式暴露重复投递风险）
const crash_retry = chapter('同输入崩溃重放：为什么仍可能重复投递？', {
  description: '先看业务崩溃后 Relay 补发，再看 Relay 崩溃引发重复投递',
  expected: '理解 Outbox 关闭了丢失窗口，但不等于 exactly-once，消费端必须幂等',
  layer: 'trace',
  context: { evidence: ['R2_ATOMIC_TX', 'R3_AT_LEAST_ONCE'] },
})
  .system(
    '新路径业务崩溃',
    'ORD-702 同事务落库后进程崩溃，Outbox 行保留',
    shot('outbox_board'),
    setUi({
      showNewPath: true,
      txBoxLabel: '单库 ACID 事务边界（变更后）',
      traceModeBadge: '新路径 · 崩溃恢复模拟',
      boardTitle: '新实现：业务进程在事务提交后崩溃 → Outbox 行完好留存',
      traceTone: 'blue',
      traceTitle: '盯住 Outbox Relay：接下来静默观察补发路径',
      traceBody: '虽然 Order Service 在提交后立刻崩溃，但 outbox_events 里已经持久化了 PENDING 记录。',
    }),
    setStatus('svc', 'down'),
    setStatus('pg_orders', 'healthy'),
    setStatus('pg_outbox', 'healthy'),
    setStatus('relay', 'active'),
    setStatus('mq', 'healthy'),
    pulse('e_svc_orders', { label: '同事务 PAID', tone: 'success' }),
    pulse('e_svc_outbox', { label: '同事务 PENDING', tone: 'success' }),
    narrate('同一订单在同一崩溃点：业务进程照样崩溃，但 outbox 行已落库。盯住右侧 Relay 补发。'),
  )
  .system(
    '静默观察补发',
    'Relay 拉取 PENDING 并补发到消息队列',
    pulse('e_outbox_relay', { label: '拉取 ORD-702', tone: 'info' }),
    pulse('e_relay_mq', { label: '补发 order.paid', tone: 'success' }),
    narrate(false),
    hold(2.2),
  )
  .system(
    '揭示重复投递风险',
    'Outbox ≠ exactly-once：Relay 回写前崩溃会重发',
    setUi({
      traceModeBadge: '残留风险 · At-Least-Once',
      boardTitle: '关键边界：Relay 发完 MQ 但在标记 SENT 前崩溃 → 重复投递',
      traceTone: 'yellow',
      traceTitle: '警告：绝不能把 Outbox 等同于 exactly-once 投递！',
      traceBody: '若 Relay 发布到 Kafka 后、更新 outbox 为 SENT 前崩溃，重启后会再次发布同一条 ORD-702 事件；消费端必须按事件 ID 做幂等去重。',
    }),
    setStatus('relay', 'hot'),
    setStatus('consumer', 'hot'),
    pulse('e_relay_mq', { label: '再次 Publish（重复）', tone: 'warning' }),
    pulse('e_mq_consumer', { label: '收到 2 次 → 须幂等', tone: 'warning' }),
    callout('consumer', '必须验证消费端按 event_id 幂等'),
    hold(2.8),
    narrate('但残留风险还在：Relay 发完消息、标记前崩溃会重发。Outbox 不是精确一次，消费端须幂等。'),
    done('看清崩溃补发机制与 at-least-once 重复投递边界'),
  )
  .context({ evidence: ['R3_AT_LEAST_ONCE'] });

// Scene 4: 真实测试证据（not_run）与审查核对清单
const evidence_risks = chapter('证据核查：哪些测试其实还没跑？', {
  description: '列出 not_run 测试、模拟示意边界与 Reviewer 审查清单',
  expected: 'Reviewer 能区分模拟演示与未运行测试，并带着明确检查项回归完整 diff',
  context: { evidence: ['R3_AT_LEAST_ONCE', 'R4_TESTS_NOT_RUN'] },
})
  .system(
    '核对测试与风险矩阵',
    '4 项真实测试全部标注 not_run',
    shot('test_matrix'),
    spotlight('test_matrix'),
    callout('test_matrix', '演示动画不等于测试通过'),
    hold(2.8),
    narrate('四项真实测试全标为未运行，动画只算模拟。真实审查须贴实际提交号与实跑日志。'),
  )
  .context({ evidence: ['R4_TESTS_NOT_RUN'] })
  .select(
    'risk_compare',
    'questions',
    '审查核对收束：4 个问题回归完整 diff',
    shot('risk_compare'),
    setUi({ riskTab: 'questions' }),
    hold(2.6),
    narrate('合入前核对四点：变更意图、消费端幂等、必补测试项，并回归阅读完整 diff 和源码。'),
    done('完成代码变更审查定位、证据核查与风险提示'),
  );

export default work({
  title: '代码变更 Review：订单状态改用事务 Outbox（虚构变更）',
  summary: '首帧仅展示旧代码与旧拓扑故障窗口，再逐拍揭示最小事务+Outbox Diff、崩溃重试、重复投递边界与 not_run 测试项',
  audience: '负责代码审查与合并决策的后端工程师',
  context: {
    sources: {
      fictional_outbox_pr: {
        title: '虚构变更样例：src/orders/confirm.ts（规范 §16）',
        citation: '教学与评估 Fixture · 非真实 Git commit，全部测试项标注 not_run',
      },
    },
    evidence: {
      R1_DUAL_WRITE: {
        statement: '旧实现先提交 orders 表更新再直发事件总线；两者之间崩溃会导致订单已 PAID 但下游事件永久丢失。',
        kind: 'illustrative_model',
        sourceRefs: ['fictional_outbox_pr'],
        conditions: ['对应虚构旧代码 src/orders/confirm.ts 第 3–8 行'],
      },
      R2_ATOMIC_TX: {
        statement: '新实现将 orders 更新与 outbox_events 插入放入同一数据库事务，关闭「写库成功但事件丢失」的窗口。',
        kind: 'proposal',
        sourceRefs: ['fictional_outbox_pr'],
        conditions: ['orders 与 outbox_events 位于同一支持 ACID 的数据库实例'],
        unknowns: ['需核查实际 ORM/连接池的事务传播与锁超时行为'],
      },
      R3_AT_LEAST_ONCE: {
        statement: 'Transactional Outbox 只保证至少一次投递（at-least-once），不等同于 exactly-once；消费端必须按 event_id 幂等。',
        kind: 'source_fact',
        sourceRefs: ['fictional_outbox_pr'],
        conditions: ['异步 Relay 轮询或 CDC 投递模型'],
        unknowns: ['下游所有消费者是否均已实现幂等尚未验证'],
      },
      R4_TESTS_NOT_RUN: {
        statement: '本虚构变更的事务单测、崩溃恢复集成测试、消费端幂等契约测试与 DDL 迁移锁检查均未执行（not_run）。',
        kind: 'unknown',
        sourceRefs: ['fictional_outbox_pr'],
        testStatus: 'not_run',
        conditions: ['真实 PR 审查时必须替换为实际 commit SHA、测试名与 CI 实跑日志'],
        unknowns: ['Relay 多实例并发抢锁（SKIP LOCKED）与表归档清理不在本 diff 范围内'],
      },
    },
  },
  layers: {
    diff: layer('最小 Diff 与意图', <DiffLayer />, { icon: 'doc' }),
    trace: layer('故障窗口与重放', <TraceLayer />, { icon: 'flow' }),
    evidence: layer('测试证据与风险', <EvidenceLayer />, { icon: 'terminal' }),
  },
  state: {
    ui: {
      diffPhase: '变更前（直接双写）',
      deliveryGuarantee: '高风险：崩溃即丢失事件',
      diffTone: 'red',
      diffAlertTitle: '旧实现痛点：DB 提交与发消息不在同一原子边界',
      diffAlertBody: '第 3–6 行提交 orders=PAID 后，第 8 行发 eventBus 之前若崩溃，事件永久丢失。',
      showReviewAnchor: false,
      showNewPath: false,
      txBoxLabel: '业务数据库（旧：单表提交）',
      traceModeBadge: '旧路径 · 故障窗口',
      boardTitle: '旧实现：ORD-702 写库成功，直发 MQ 前进程崩溃',
      traceTone: 'red',
      traceTitle: '故障窗口：状态已变成 PAID，但下游事件永久丢失',
      traceBody: 'orders 表已提交无法回滚，内存里的 publish 随着进程崩溃消失。',
      riskTab: 'residual',
    },
  },
  scenarios: { old_window, minimal_diff, crash_retry, evidence_risks },
});
