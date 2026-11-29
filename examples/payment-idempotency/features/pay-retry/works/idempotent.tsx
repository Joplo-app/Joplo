/**
 * Fixture 2（内部产品功能演示）：支付重试与幂等（虚构业务规范）
 *
 * 严格践行首帧极简 + 渐进暴露 + 公开证据抽屉（work.context）：
 * - Frame 0 只出现单一结账窗口与「提交付款」按钮（隐藏后端账务对照、409 冲突按钮、边界切换器与 not_run 测试表）；
 * - 严格按 S1 → S2 → S3 → S4 → S5 顺序串联（修复旧版 from 分叉导致的播放乱序），每拍只揭示当前论证所需的面板；
 * - 完整前提条件、未运行并发/TTL 测试明细与术语卡片放入 work.context，台面只保留简短真实性标注。
 */
import {
  $,
  callout,
  done,
  eq,
  explain,
  flow,
  highlight,
  hold,
  layer,
  mock,
  narrate,
  patch,
  response,
  set,
  shot,
  spotlight,
  toast,
  uses,
  work,
  type JNode,
} from '@joplo-app/kit';
import {
  ArchNode,
  BoardZone,
  ClusterBox,
  Database,
  FlowEdge,
  StateMachine,
  pulse,
  setStatus,
} from '@joplo-app/plugin-diagram';
import {
  Alert,
  Badge,
  BrowserWindow,
  Button,
  DataTable,
  Group,
  KeyValue,
  Paper,
  SegmentedControl,
  SimpleGrid,
  Stack,
  Text,
  Title,
} from '@joplo-app/plugin-ui';

const ui = $.ui;
const data = $.data;

const setUi = (v: Record<string, string | number | boolean>) => patch($.ui, v);

// 统一 mock() 请求：首次超时（后端已入账但响应丢失）→ 同键重试命中 → 同键异参 409 拒绝
const submitPayment = mock('submitPayment', {
  timeout: response(
    '网关超时（模拟）',
    '前端未收到回执：业务结果标为“未知”',
    setUi({
      payStatus: 'UNKNOWN · 网络超时（结果待确认）',
      payTone: 'yellow',
      payHint: '超时不等于付款失败！服务端可能已扣款，请保留原订单与幂等键重试。',
      ledgerCharges: '1 次（后端实际已入账 · 响应丢失）',
      ledgerRecord: 'idem_8841_v1 → PAID ¥299（已提交）',
    }),
    set(data.orderStatus, 'unknown_timeout'),
    uses('timeout_is_unknown'),
    toast.info('网络超时：结果未知，已保留原幂等键'),
  ),
  idempotent_hit: response(
    '命中幂等键（模拟）',
    '原子匹配 idem_8841_v1，返回既有成功结果',
    setUi({
      payStatus: 'PAID · 已支付（幂等返回既有结果）',
      payTone: 'green',
      payHint: '服务端命中既有记录：返回原回执 TX-9001，未发起二次扣款。',
      ledgerCharges: '1 次（锁定不变 · 未重复扣款）',
      ledgerRecord: 'idem_8841_v1 → REPLAY PAID ¥299 (TX-9001)',
    }),
    set(data.orderStatus, 'verified_paid'),
    uses('atomic_idempotency'),
    toast.success('已确认支付成功（扣款 1 次，无重复扣费）'),
  ),
  conflict_409: response(
    '幂等键参数冲突（模拟 409）',
    '同键改金额为 ¥499 → 409 拒绝',
    setUi({
      payStatus: '409 CONFLICT · 同一幂等键参数不一致',
      payTone: 'red',
      payHint: '检测到 idem_8841_v1 原金额为 ¥299，本次为 ¥499：服务端拒绝执行，防止串单。',
      ledgerCharges: '1 次（原订单不受影响）',
    }),
    set(data.orderStatus, 'conflict_409'),
    uses('conflict_409'),
    toast.error('409 冲突：同一幂等键不允许修改金额'),
  ),
});

function CheckoutView(): JNode {
  return (
    <Stack px="lg" pt={58} pb="lg" gap="md" h="100%">
      <Group justify="space-between" align="center">
        <Group gap="sm">
          <Title order={3}>结账页 · 支付重试与幂等</Title>
          <Badge color="orange" variant="light">虚构规范模拟 · 并发未测</Badge>
        </Group>
        <Badge color="gray" variant="light">订单号：ORD-2026-8841</Badge>
      </Group>

      <SimpleGrid cols={2} spacing="md">
        <BrowserWindow id="checkout_win" label="结账窗口（付款用户）" url="https://shop.example/checkout/ORD-2026-8841" h={510}>
          <Stack p="md" gap="sm">
            <Paper id="order_card" withBorder p="sm" radius="md">
              <Stack gap="xs">
                <Text fw={700} size="sm">待确认订单</Text>
                <KeyValue
                  withDivider
                  items={[
                    { label: '订单 ID', value: ui.orderId },
                    { label: '幂等键', value: ui.idemKey },
                    { label: '应付金额', value: ui.amount },
                    { label: '当前状态', value: ui.payStatus },
                  ]}
                />
              </Stack>
            </Paper>

            <Alert id="pay_status" color={ui.payTone} title={ui.payStatus}>
              {ui.payHint}
            </Alert>

            <Group gap="sm" mt="xs">
              <Button
                id="btn_pay"
                onClick={[
                  setUi({ payStatus: 'REQUESTING · 提交付款中…', payTone: 'blue', payHint: '携带 idem_8841_v1 发送扣款请求…' }),
                  submitPayment,
                ]}
              >
                提交付款（带原幂等键）
              </Button>
              <Button
                id="btn_conflict"
                when={ui.showConflictBtn}
                variant="outline"
                color="red"
                onClick={[
                  setUi({ amount: '¥499（同键改金额）' }),
                  submitPayment,
                ]}
              >
                试用：同键改金额（409）
              </Button>
            </Group>
          </Stack>
        </BrowserWindow>

        {/* 右侧评审对照区：Frame 0 完全留白，随步骤需要逐块出现，杜绝首帧视觉稀释 */}
        <Stack gap="sm">
          <Paper id="backend_mirror" when={ui.showMirror} withBorder p="sm" radius="md">
            <Stack gap="xs">
              <Text fw={700} size="sm">后端账务实况对照（评审视角）</Text>
              <KeyValue
                withDivider
                items={[
                  { label: '幂等记录', value: ui.ledgerRecord },
                  { label: '真实扣款次数', value: ui.ledgerCharges },
                  { label: '成立前提', value: '原子唯一约束 + 同请求体 + 未超 TTL' },
                ]}
              />
            </Stack>
          </Paper>

          <Stack gap="xs" when={ui.showBoundaries}>
            <SegmentedControl
              id="boundary_compare"
              value={ui.boundaryTab}
              data={[
                { value: 'conflict', label: '键冲突 (409)' },
                { value: 'pending', label: '状态未决 (202)' },
                { value: 'new_expired', label: '新键 & 超期' },
              ]}
            />
            <div when={eq(ui.boundaryTab, 'conflict')}>
              <Alert color="red" title="同幂等键 + 不同金额/请求体 → 409 Conflict">
                禁止复用旧结果或悄悄改单；必须校验请求体哈希一致，否则直接拒绝。
              </Alert>
            </div>
            <div when={eq(ui.boundaryTab, 'pending')}>
              <Alert color="yellow" title="前序请求仍在执行 → 202 Accepted / Pending">
                若首次扣款尚未落库，重试不能并发再扣一次，应返回处理中并提示等待。
              </Alert>
            </div>
            <div when={eq(ui.boundaryTab, 'new_expired')}>
              <Alert color="blue" title="新键允许新建；超期键（> 24h）不再命中缓存">
                更换新幂等键将按新请求处理；超期失效后需依赖订单号唯一约束或查单兜底（待拍板）。
              </Alert>
            </div>
          </Stack>

          <div when={ui.showChecklist}>
            <DataTable
              id="test_checklist"
              columns={[
                { accessor: 'item', title: '上线前必验项（演示未覆盖）' },
                { accessor: 'status', title: '状态', badge: { not_run: 'red' } },
              ]}
              records={[
                { id: 't1', item: '毫秒级并发竞争（DB 唯一索引）', status: 'not_run' },
                { id: 't2', item: '24h TTL 过期重放兜底', status: 'not_run' },
                { id: 't3', item: '同键异参 409 哈希校验单测', status: 'not_run' },
              ]}
            />
          </div>
        </Stack>
      </SimpleGrid>
    </Stack>
  );
}

function BackendBoard(): JNode {
  return (
    <Stack px="lg" pt={58} pb="lg" gap="md" h="100%">
      <Group justify="space-between" align="center">
        <Title order={3}>后端原子幂等检查与状态流转</Title>
        <Badge color="orange" variant="light">模拟轨迹 · 非生产监控</Badge>
      </Group>

      <BoardZone id="pay_arch" eyebrow="IDEMPOTENCY GATE" title="同一订单 ORD-2026-8841 的请求与账务核对">
        <div style={{ position: 'relative', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 56, padding: '24px 12px 34px' }}>
          <ArchNode id="client_app" label="结账客户端" icon="react" metric="ORD-2026-8841" />
          <ClusterBox id="pay_cluster" label="支付域（原子事务边界）" cloud="aws">
            <Group gap="lg">
              <ArchNode id="pay_api" label="Payment API" icon="go" metric="校验 Key + Hash" fill="solid" />
              <Database id="pg_ledger" label="Idempotency + Ledger" engine="postgres" storage="UNIQUE(idem_key)" />
            </Group>
          </ClusterBox>
          <FlowEdge id="e_req" from="client_app" to="pay_api" fromSide="right" toSide="left" label="POST /pay · idem_8841_v1" />
          <FlowEdge id="e_db" from="pay_api" to="pg_ledger" fromSide="right" toSide="left" label="原子查/写唯一结果" />
        </div>
      </BoardZone>

      <StateMachine id="pay_sm" value={data.orderStatus} h={230}>
        <StateMachine.State id="idle" label="待付款" initial />
        <StateMachine.State id="unknown_timeout" label="超时 · 结果未知" />
        <StateMachine.State id="verified_paid" label="幂等确认 · 已支付 (1次)" final />
        <StateMachine.State id="conflict_409" label="409 参数冲突拒绝" final />
        <StateMachine.Transition from="idle" to="unknown_timeout" label="响应超时（不可判失败）" />
        <StateMachine.Transition from="unknown_timeout" to="verified_paid" label="同键同参重试命中" />
        <StateMachine.Transition from="unknown_timeout" to="conflict_409" label="同键改参数" />
      </StateMachine>
    </Stack>
  );
}

// Scene 1: 点击付款后网络超时，业务结果尚未知（Frame 0 只有结账页，超时后才揭示右侧后端实况对照）
const timeout_unknown = flow('网络超时：结果未知，不能断言失败', {
  cases: ['timeout_unknown'],
  description: '点击付款后网络超时，状态标为未知而非失败',
  expected: '界面显示结果未知并保留原订单与幂等键',
  outcome: 'other',
  mock: '模拟网络超时',
  api: { submitPayment: ['timeout'] },
  context: { evidence: ['P1_TIMEOUT_UNKNOWN'] },
})
  .click(
    'btn_pay',
    '用户提交订单 ORD-2026-8841 付款',
    narrate('用户带幂等键点击付款。注意这是虚构规范模拟，不发生真实扣款。'),
  )
  .system(
    '强调未知态并对照后端',
    '超时只代表结果未知，后端其实已入账 1 次',
    setUi({ showMirror: true }),
    spotlight('pay_status'),
    callout('pay_status', '后端可能已扣款，不能断言失败'),
    explain('右侧揭晓：后端其实已扣款 1 次，只是回执在半路丢失'),
    hold(9),
    narrate('超时只能标成结果未知，绝不能报失败。此时再看右侧，后端其实已扣款一次。'),
    done('确认超时属于未知态而非失败态', 'cancelled'),
  )
  .context({ evidence: ['P1_TIMEOUT_UNKNOWN'] });

// Scene 2: 保留订单 ID，切后端视角对照用户重试与后端既有结果
const retry_compare = flow('保留原订单重试，对照后端记录', {
  cases: ['retry_compare'],
  description: '保留原订单与幂等键重发，对照后端已有结果',
  expected: '重试请求携带完全相同的订单号与幂等键进入后端检查',
  from: 'timeout_unknown',
  context: { evidence: ['P2_IDEMPOTENT_HIT'] },
})
  .system(
    '切换后端视角',
    '后端账务里已有 idem_8841_v1 的扣款记录',
    shot('pay_arch'),
    setStatus('pg_ledger', 'healthy'),
    pulse('e_req', { label: '重试 idem_8841_v1', tone: 'info' }),
    narrate('切到后端视角：用户重试时绝不换新键，而是带原订单号和原幂等键重发。'),
  )
  .system(
    '静默观察核对路径',
    '请求直达原子唯一约束表核对既有记录',
    pulse('e_db', { label: '匹配 UNIQUE(idem_key)', tone: 'success' }),
    narrate(false),
    hold(2.2),
    done('看清重试请求与既有账务记录的对照关系'),
  );

// Scene 3: 回到结账页，幂等命中返回既有结果，扣款仍为 1 次
const idempotent_hit = flow('幂等命中：返回既有结果，扣款仍为 1 次', {
  cases: ['idempotent_hit'],
  description: '原子校验命中既有结果，返回原回执不重复扣费',
  expected: '返回 TX-9001 成功结果，真实扣款次数保持 1 次',
  from: 'retry_compare',
  layer: 'checkout',
  api: { submitPayment: ['idempotent_hit'] },
  context: { evidence: ['P2_IDEMPOTENT_HIT'] },
})
  .click(
    'btn_pay',
    '用户用原幂等键再次点击付款',
    narrate('回到结账页用原幂等键重试。服务端原子匹配到既有记录，且金额一致、未超期。'),
  )
  .system(
    '核验扣款不变量',
    '扣款次数保持 1 次，返回原回执 TX-9001',
    highlight('backend_mirror'),
    callout('backend_mirror', '总扣款锁定 1 次，未重复扣费'),
    narrate('服务端直接返回原回执，总扣款锁定为一次。前提是服务端具备原子唯一约束。'),
    done('确认同键重试在限定条件下不重复扣款'),
  )
  .context({ evidence: ['P2_IDEMPOTENT_HIT'] });

// Scene 4: 逐块展开边界控件，演示 409 冲突、202 未决与 TTL 超期
const boundaries = flow('四大边界：冲突、未决、新键与超期', {
  cases: ['boundaries'],
  description: '评审 409 冲突、202 处理中与 TTL 超期边界',
  expected: '评审者清楚四个边界的预期行为与待拍板问题',
  from: 'idempotent_hit',
  api: { submitPayment: ['conflict_409'] },
  context: { evidence: ['P3_BOUNDARIES'] },
})
  .system(
    '展开边界评审控件',
    '引入异常试触入口与边界对照面板',
    setUi({ showConflictBtn: true, showBoundaries: true, boundaryTab: 'conflict' }),
    narrate('主路径确认后，再逐一验证四类异常边界：先看同幂等键改金额。'),
  )
  .click(
    'btn_conflict',
    '边界一：同键改金额 → 服务端返 409 拒绝',
    narrate('边界一：如果同幂等键被改了金额或参数，服务端必须返回 409 冲突拒绝。'),
  )
  .select(
    'boundary_compare',
    'pending',
    '边界二：前序仍在处理 → 返回 202 未决',
    set(ui.boundaryTab, 'pending'),
    spotlight('boundary_compare'),
    narrate('边界二：若首次扣款仍在处理中，重试应返回 202 未决，绝不并发再扣。'),
  )
  .select(
    'boundary_compare',
    'new_expired',
    '边界三与四：换新键新建；超期需查单兜底',
    set(ui.boundaryTab, 'new_expired'),
    hold(2.4),
    narrate('边界三和四：换新键走新单；超过 24 小时超期后如何兜底，留待评审拍板。'),
    done('暴露冲突、未决、新键与超期四大边界'),
  )
  .context({ evidence: ['P3_BOUNDARIES'] });

// Scene 5: 显式展开 not_run 测试清单（同时完整细节在「证据与前提」可随时查看）
const try_and_checklist = flow('试用入口与真实测试清单（not_run）', {
  cases: ['test_checklist'],
  description: '标明模拟边界，列出未运行的并发与超期测试',
  expected: '评审者明确本演示不等于真实并发测试通过，且可暂停试用按钮',
  from: 'boundaries',
  context: { evidence: ['P4_CONCURRENCY_NOT_RUN'] },
})
  .system(
    '核对真实测试清单',
    '三项并发/超期实测均为 not_run',
    setUi({ showBoundaries: false, showChecklist: true }),
    spotlight('test_checklist'),
    callout('test_checklist', '演示通过 ≠ 真实并发测试通过'),
    uses('demo_not_concurrency_proof'),
    hold(2.8),
    narrate('右下角三项并发与超期测试全为未运行。本演示只确认规则，不等于通过并发测试。'),
    done('完成规则确认、测试边界声明与可选试用入口'),
  )
  .context({ evidence: ['P4_CONCURRENCY_NOT_RUN'] });

export default work({
  title: 'A · 原子幂等键方案（虚构规范）',
  summary: '首帧极简呈现超时未知态，再按步骤揭示后端账务对照、四类边界与 not_run 并发测试清单',
  focus: '把“超时未知态”和“服务端原子幂等前提与未测清单”按因果顺序逐拍确认',
  tradeoffs: [
    '依赖数据库对 Idempotency-Key 与请求体哈希的原子唯一约束',
    'TTL 超期后仍需订单级兜底，本演示不包含真实并发压测结果',
  ],
  context: {
    sources: {
      spec_fictional_pay_v1: {
        title: '虚构业务规范：支付重试与幂等评审样例（规范 §15）',
        citation: '教学与评审 Fixture · 非 Joplo 真实支付实现，不含真实资金扣款',
      },
    },
    evidence: {
      P1_TIMEOUT_UNKNOWN: {
        statement: '网络超时时业务结果处于未知（UNKNOWN），界面不得直接断言付款失败。',
        kind: 'proposal',
        sourceRefs: ['spec_fictional_pay_v1'],
        conditions: ['请求可能已到达服务端并完成扣款，仅响应在网络中丢失'],
      },
      P2_IDEMPOTENT_HIT: {
        statement: '在服务端原子校验并记录唯一业务结果的前提下，同订单同幂等键重试应返回既有结果，不触发二次扣款。',
        kind: 'proposal',
        sourceRefs: ['spec_fictional_pay_v1'],
        conditions: ['同一 Idempotency-Key', '请求体与金额哈希一致', '在键 TTL 有效期内', '服务端具备原子唯一约束'],
      },
      P3_BOUNDARIES: {
        statement: '必须显式定义四类边界：同键改参数返 409、前序处理中返 202、换新键走新请求、键超期兜底。',
        kind: 'proposal',
        sourceRefs: ['spec_fictional_pay_v1'],
        unknowns: ['幂等键超过 24 小时 TTL 后是自动查单还是拒绝，仍待评审拍板'],
      },
      P4_CONCURRENCY_NOT_RUN: {
        statement: '本演示全部请求响应均由 mock() 预设模拟，毫秒级并发竞争、24h TTL 超期重放与 409 哈希单测均未执行。',
        kind: 'illustrative_model',
        sourceRefs: ['spec_fictional_pay_v1'],
        testStatus: 'not_run',
        unknowns: ['真实服务端并发锁竞争、DB 唯一索引冲突与超期策略均需 CI 自动化测试验证'],
      },
    },
  },
  layers: {
    checkout: layer('结账页与边界', <CheckoutView />, { role: 'buyer', icon: 'browser' }),
    backend: layer('后端原子幂等与状态机', <BackendBoard />, { role: 'backend', icon: 'server' }),
  },
  state: {
    ui: {
      orderId: 'ORD-2026-8841',
      idemKey: 'idem_8841_v1',
      amount: '¥299.00',
      payStatus: 'READY · 待提交付款',
      payTone: 'gray',
      payHint: '点击付款将携带订单 ID 与幂等键 idem_8841_v1（虚构规范模拟）。',
      ledgerCharges: '0 次',
      ledgerRecord: '（尚无记录）',
      boundaryTab: 'conflict',
      showMirror: false,
      showConflictBtn: false,
      showBoundaries: false,
      showChecklist: false,
    },
    data: {
      orderStatus: 'idle',
    },
  },
  scenarios: {
    timeout_unknown,
    retry_compare,
    idempotent_hit,
    boundaries,
    try_and_checklist,
  },
});
