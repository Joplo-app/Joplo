import { config } from '@joplo-app/kit';
import content from '@joplo-app/plugin-content';
import diagram from '@joplo-app/plugin-diagram';
import ui from '@joplo-app/plugin-ui';
import viz from '@joplo-app/plugin-viz';

export default config({
  name: '为什么 Agent 记的笔记越多，反而越容易迷路？',
  description: '拆解 Anthropic《The components of agent memory》：四层记忆栈、少即是多、离线做梦纠错与知识 Wiki 的真实边界。',
  locales: ['zh-CN'],
  theme: 'diagram:juice',
  voice: {
    profile: 'Joplo Cloud',
    narrator: 'narrator-calm-m',
  },
  plugins: [ui, content, diagram, viz],
});
