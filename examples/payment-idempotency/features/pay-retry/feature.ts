import { feature, question, rule, role } from '@joplo-app/kit';

export default feature({
  name: '支付重试与幂等（虚构业务规范）',
  goal: '让评审者确认支付超时未知态、同幂等键重试不重复扣款、冲突与超期边界及上线前必跑测试清单',
  roles: {
    buyer: role('付款用户', { desc: '在结账页支付，遇到网络超时后发起重试' }),
    backend: role('账务与幂等服务', { desc: '原子校验幂等键、返回唯一结果并拦下非法重放' }),
  },
  constraints: {
    fictional_spec: { text: '本功能为虚构业务规范与模拟响应，非 Joplo 真实支付实现，不能替代真实并发测试', hard: true },
    atomic_record: { text: '服务端必须原子记录 Idempotency-Key 与唯一扣款结果', hard: true },
  },
  cases: {
    timeout_unknown: {
      title: '点击付款后网络超时（业务结果未知）',
      dimension: 'async',
      priority: 'high',
      expected: '界面显示“结果未知，正在/请用原订单重试确认”，绝不直接断言付款失败',
    },
    retry_compare: {
      title: '保留原订单 ID 重试，对照后端既有结果',
      dimension: 'conflict',
      priority: 'high',
      expected: '重试携带同一订单 ID 与幂等键，并能看到后端已落账 1 次',
    },
    idempotent_hit: {
      title: '同幂等键命中既有结果，不重复扣款',
      dimension: 'conflict',
      priority: 'high',
      expected: '返回既有成功回执，账务总扣款次数保持 1 次',
    },
    boundaries: {
      title: '新键、键冲突（改金额）、未决处理中与键超期边界',
      dimension: 'consistency',
      priority: 'high',
      expected: '409 拦下同键异参、202 标示前序处理中、明确新键与超期行为',
    },
    test_checklist: {
      title: '可选试用与上线前真实并发/超期测试清单',
      dimension: 'main',
      priority: 'medium',
      expected: '清楚区分模拟演示与 not_run 真实测试项，并给出验收判断问题',
    },
  },
  rules: {
    timeout_is_unknown: rule('网络超时只表示结果未知，禁止直接向用户展示“付款失败”', {
      origin: 'user',
      status: 'confirmed',
      cases: ['timeout_unknown'],
      elements: ['pay_status'],
    }),
    atomic_idempotency: rule('同一幂等键在有效期内且请求体一致时，服务端原子返回既有业务结果，不重复扣款', {
      origin: 'user',
      status: 'confirmed',
      cases: ['retry_compare', 'idempotent_hit'],
      elements: ['pg_ledger'],
    }),
    conflict_409: rule('同一幂等键携带不同金额或请求体时，必须返回 409 Conflict 并拒绝执行', {
      origin: 'ai_assumption',
      status: 'pending',
      cases: ['boundaries'],
      elements: ['boundary_compare'],
    }),
    demo_not_concurrency_proof: rule('本演示仅使用预设 mock() 模拟，不能作为并发竞态测试通过的证据', {
      origin: 'project_material',
      status: 'confirmed',
      cases: ['test_checklist'],
      elements: ['test_checklist'],
    }),
  },
  questions: {
    ttl_expiry_policy: question('幂等键超过 24 小时 TTL 后收到重复请求，应自动查单比对订单号，还是直接拒绝并要求人工核对？', {
      severity: 'major',
      refs: ['boundaries'],
    }),
    pending_retry_backoff: question('遇到前序请求仍在处理（202 Pending）时，前端应自动轮询还是提示用户稍后手动刷新？', {
      severity: 'minor',
      refs: ['boundaries'],
    }),
  },
  pick: 'idempotent',
});
