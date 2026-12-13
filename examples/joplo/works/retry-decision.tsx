import { work } from '@joplo-app/kit';
import { decision } from '@joplo-app/plugin-ui';

export default work({
  title: '超时之后，再试一次',
  summary: '模拟两种重试策略。收件人最终会收到几封邀请？',
  draft: true,
  ...decision({
    id: 'retry',
    question: '同一次邀请，为什么会收到两封邮件？',
    condition: '首封已发出，页面却超时了',
    action: '管理员再次点发送',
    options: [
      { value: 'fresh', label: '生成新请求号', result: '收到两封邀请', reason: '服务端把重试当成另一笔邀请。', code: 'send({ key: newId() })' },
      { value: 'reuse', label: '复用原请求号', result: '只收到一封', reason: '服务端找到上次的结果，直接返回。', code: 'send({ key: invite.id })' },
    ],
    invariant: '两条路径都假设服务端按请求号去重，且上次的记录仍有效。',
  }),
});
