import ui from '@joplo-app/plugin-ui';
import content from '@joplo-app/plugin-content';
import viz from '@joplo-app/plugin-viz';
import { config } from '@joplo-app/kit';

export default config({
  plugins: [ui, content, viz],
  name: '不加参数，大模型怎么“多想几轮”？',
  description: '独立交互科普：拆解 Loop Transformer 如何复用同一套权重进行潜空间循环、门控如何缩放每轮改变量、逐词元动态早停与真实实测边界。',
  theme: 'editorial',
  watch: {
    ignore: ['.tmp'],
  },
});
