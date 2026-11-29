import code from '@joplo-app/plugin-code';
import diagram from '@joplo-app/plugin-diagram';
import ui from '@joplo-app/plugin-ui';
import { config } from '@joplo-app/kit';

export default config({
  name: '代码变更 Review：订单状态改用事务 Outbox（虚构变更）',
  description: 'Agent 代码变更审查样例（虚构变更与模拟轨迹，非真实仓库提交）：展示旧故障窗口、最小 Diff、同输入崩溃重试、重复投递风险与 not_run 测试清单。',
  theme: 'clean',
  plugins: [ui, code, diagram],
});
