import content from '@joplo-app/plugin-content';
import ui from '@joplo-app/plugin-ui';
import viz from '@joplo-app/plugin-viz';
import { config } from '@joplo-app/kit';

export default config({
  name: 'Recurrent Depth 循环计算（Geiping 2025）',
  description: '基于 Geiping et al. (2025) 架构的纯几何动态讲解：展示共享块物理回流、三路径结构对照、非单调反例与未测边界。',
  theme: 'recurrent-void',
  plugins: [content, ui, viz],
});
