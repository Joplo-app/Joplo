import diagram from '@joplo-app/plugin-diagram';
import ui from '@joplo-app/plugin-ui';
import { config } from '@joplo-app/kit';

export default config({
  name: '支付重试与幂等（虚构业务规范）',
  description: '内部产品功能评审样例（虚构规范与模拟响应，非 Joplo 真实支付实现）：确认超时未知态、同键重试不重复扣款、冲突与超期边界及实测清单。',
  theme: 'clean',
  plugins: [ui, diagram],
});
