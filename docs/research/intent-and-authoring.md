# 看懂同一事件的不同结果，追踪同一对象的连续变化

把问题具体到一个能预测的结果。管理员再次发送邀请时，收件人会收到几封邮件？如果省略「第一次已经发出」或「服务端还记得请求号」，答案就变了。这两条信息必须和操作一起留在画面上。

[实际作品](../../examples/joplo/works/retry-decision.tsx)用一个模拟例子说明这件事。它没有执行真实的邮件发送或并发测试。以下将研究所支持的方向、工程选择和本地测量分开。

## 从认知任务选择画面

| 读者要做什么 | 设计依据 | 在 Joplo 里如何取舍 |
| --- | --- | --- |
| 预测下一步 | [Mayer 与 Fiorella 对提示、邻近和冗余的综述](https://www.cambridge.org/core/books/abs/cambridge-handbook-of-multimedia-learning/principles-for-reducing-extraneous-processing-in-multimedia-learning-coherence-signaling-redundancy-spatial-contiguity-and-temporal-contiguity-principles/C98AB3A6CE760DD63C048936EA0B3B44)讨论了分散注意力和无关信息的代价。 | 条件贴着动作，理由贴着结果。活动章节显示起点，评审时把当前情况的预期移到行内。短标题交代结果，旁白可补充原因。 |
| 分辨同一输入为何有两种后果 | [Gleicher 的比较可视化框架](https://pages.graphics.cs.wisc.edu/VisSnacks/papers/comparison/)区分并置、叠加和显式差异编码。 | 同一事件只出现一次。短规则并排或逐行对齐，长界面用原位切换。要比较数量时改用共同基线与尺度，箭头长短没有数值含义。 |
| 追踪变化，暂停后还能复述 | [Heer 和 Robertson 的实验](https://idl.uw.edu/papers/animated-transitions)研究了统计图形转场。[Tversky 等人](https://cdn.serc.carleton.edu/files/NAGTWorkshops/visualize04/Tversky_2002.pdf)提醒动态过程仍须易于感知和理解。 | 分支不交换位置。只在当前路径上画短过渡，停下后仍能看见字母、文字、连线和选中边界。按[减少交互动效的建议](https://www.w3.org/WAI/WCAG21/Understanding/animation-from-interactions)保留静态读法。 |
| 用代码解释行为 | [Naps 等人对程序可视化参与方式的分类](https://users.cs.duke.edu/~rodger/jflappapers/Naps2002.pdf)区分观看、回答、改动输入等活动。 | 允许观众试另一条规则。每条都有短代码时，保留共同前后文并突出变化片段。比较的是字面内容，不解析语言或验证程序。跨线程顺序、锁竞争和多次重试仍应展开成时序或真实执行轨迹。 |
| 修改一处事实，预期其他视图也更新 | [认知维度框架](https://www.cl.cam.ac.uk/~afb21/CognitiveDimensions/CDtutorial.pdf)提供了评估修改阻力和隐藏依赖的视角。[Vega-Lite](https://idl.uw.edu/papers/vega-lite)展示了把高层描述编译成交互图形的做法。 | 回放和图形使用同一条记录，修改选项后检查字幕、旁白、翻译和交互。需要自己控制节奏时直接写舞台组件和章节。 |

这些研究没有测过 Joplo。它们指导了取舍，读者是否更快答对仍需真人验证。先看[现有叙事研究](narrative-design.md)中的因果顺序和证据约束，再按问题选择一种表达。

## 由谁负责

1. **创作时**，[decision](../../plugins/ui/src/decision.ts) 展开出一个舞台和普通章节。稳定的 value 同时用作动作值与步骤键。数组顺序只决定展示和播放顺序。原作品的 TSX、规则来源、选定、发布过滤和检查流程保持原样。
2. **编译时**，UI 插件校验问题、条件、动作、选项和初值。只将文案路径交给翻译。代码是公开文字，不执行它，也不把它当测试证据。
3. **播放时**，图形从 inputs 读选择。点击脚本下一项照常前进，选择其他项可临时体验。播放器在有临时改动时收起脚本提示，避免给一个结果配上另一个结果的解释。回到脚本后恢复。当前选项、评审选定与发布许可是三件不同的事。
4. **渲染时**，Juice 0.8 承担通用控件。时间、舞台坐标、缩放和检查锚点仍由 Joplo 管理。下拉列表进入舞台弹层，避免被滚动弹窗裁切。窄屏看板允许分支图重排，固定尺寸的视频仍沿用作者构图。
5. **打包时**，看板和静态站提供共享控件。插件只导入所用的独立入口。增加入口时同步 [Web 映射](../../packages/web/src/lib/juice-shared.ts)、[共享清单](../../packages/web/shared-modules.json)和[插件导入](../../plugins/ui/src/juice.ts)，用 plugin-v2 和真实离线嵌入测试验证。其余插件仍可独立打包自己的依赖。

一般比较可以从 `joplo skill ui/decision` 的例子开始。真实备选涉及不同权限、页面或多步恢复时，继续使用功能、方案、情况及覆盖。只需要解释单行代码时，直接给出代码和结果即可。

## 本地对照

对同一份英文重试示例做一次手写展开。保留 `joplo skill ui/decision` 的字段、顺序和内容，把传入 helper 的对象提为 `const spec`，手动写出以下部分。这个基线已复用数组和相同的舞台组件。

```tsx
const play = chapter(spec.action, { description: spec.condition });
for (const option of spec.options) {
  play.select(spec.id, option.value, option.result, narrate(option.reason)).key(option.value);
}
export default work({
  title: 'Retry after timeout',
  summary: 'A model of a server that deduplicates requests by key.',
  stage: <DecisionMap {...spec} />,
  scenarios: { [spec.id]: play },
});
```

| 版本 | 非空行 | 含空白字符 | 去空白字符 |
| --- | ---: | ---: | ---: |
| 手写组装 | 23 | 1,051 | 876 |
| decision | 17 | 778 | 622 |

两份源文件都包含 import、标题和摘要，使用 LF 换行。两版通过 check，静态构建的 index.html 逐字节相同。分别在两个空项目里运行 `joplo render --scenario-id retry.retry --sheet --out paths.png`，两张分镜图也逐字节相同。减少的是这个例子里组装舞台和章节的代码。尚未测量模型 token、首次成功率或维护时间。

邀请项目在本机模拟已有共享资产的上传测试中，初版重复打包后的新增文件为 1,947,485 字节。共享后复测为 1,655,658 字节，低于测试夹具的 180 万字节。这里统计生成站点的非 assets 文件，没有上传作品，也不代表线上套餐限制。

## 按时间解释同一个对象

[库存示例](../../examples/joplo/works/stock-changes.tsx)把同一批货的三个去向固定在相同行。下单、付款、取消依次发生，动作与上一帧形成因果链。如果读者从取消点回付款，想看的仍是付款前后的变化。把上一次点击当作历史会给出相反的结论。

[changes](../../plugins/ui/src/changes.ts) 接收字段初值和每步的新值，只保存发生变化的字段。两种创作形式都用[相同的章节生成逻辑](../../plugins/ui/src/choice-chapter.ts)。[帧计算](../../plugins/ui/src/change-frame.ts)从脚本前缀计算上一步的状态，再应用本步。这条路径不持有第二份播放进度，重置、乱序点击、翻译和按深链接跳转都可以复用。

| 观察点 | 可购买 | 已锁定 | 已售出 |
| --- | ---: | ---: | ---: |
| 初始 | 2 | 0 | 0 |
| 两人各订一件 | 2 → 0 | 0 → 2 | 0 |
| 一人付款 | 0 | 2 → 1 | 0 → 1 |
| 另一人取消 | 0 → 1 | 1 → 0 | 1 |

用静音播放检查两个问题。付款时哪两行变了？为什么可购买数没再减？每一步的三项之和都应为二。这是该模型的业务条件，编译器只检查数据与步骤是否合法。若把业务条件改为付款时才占用库存，需要重写状态变化并重测推断。

在 390 × 844 的 Chromium 视口试用时，原来居右的反馈按钮恰好遮住付款后的库存。默认位置已移到右上角，手动拖动过的仍按用户选择。加入四个长选项和八个连续动作分别复测，过长内容在标题和字幕之间滚动，长动作列表单独滚动。字幕开启且内容完全相同时，连续变化视图省去重复说明。临时探索中，原因随所选动作显示。

## Agent 要读多少，写多少

在本次修改前后，按 UTF-8 字节数测量同一个入口。项目托管段不含起止标记，专题索引在启用同一组插件的 `examples/joplo` 里测量，仓库正式技能含版本标记。阅读量、模型 token 和实际耗时分别计量。

| 入口 | 调整前 | 调整后 |
| --- | ---: | ---: |
| 随产品提供的 `joplo/SKILL.md` | 27,215 | 7,378 |
| 项目 `AGENTS.md` 托管段 | 14,861 | 1,094 |
| `joplo skill` 主题索引 | 9,357 | 3,510 |

完整的 `authoring` 专题保留操作细节。只要起步结构时，`joplo skill authoring --section "Minimal standalone"` 输出 1,737 字节。有对应插件时可以直接看可运行示例，`joplo skill ui/changes --section "Runnable work"` 为 872 字节。首次使用时读完整短专题，了解限制与验证方法。

将 `ui/changes` 里的英文库存作品展开成同等的手写版本。保留相同字段与步骤，把对象提为 `const spec`，使用同一个舞台组件。手写部分如下。

```tsx
const play = chapter(spec.question);
for (const step of spec.steps) {
  play.select(spec.id, step.key, step.action, narrate(step.reason ?? false)).key(step.key);
}
export default work({
  title: 'Two items left',
  summary: 'A model that reserves stock before payment.',
  stage: <ChangeSequence {...spec} />,
  scenarios: { [spec.id]: play },
});
```

| 版本 | 非空行 | 含空白字符 | 去空白字符 |
| --- | ---: | ---: | ---: |
| 手写组装 | 26 | 1,012 | 813 |
| changes | 20 | 777 | 587 |

两个干净项目各自通过 TypeScript 和 `joplo check`。分别运行 `joplo render --scenario-id stock.stock --sheet --out stock.png` 与 `joplo build`，分镜图和构建的首页各自逐字节一致。这次对照减少约 23% 的源码字符。测试用的项目都只启用了 UI 插件。

另请未参与实现的 Agent 在独立临时项目里，从安装后的技能开始制作任务队列草稿。首次检查没有错误或警告，分镜和连续回放都经过检查。再从最后一步点回失败重试，等待数显示 1 → 2，运行数 2 → 1，重置后回到 3、0、0。单次试用无法估计总体成功率。[回归测试](../../scripts/test/skills.test.ts)另从真实安装产物提取两个专题的示例，放进没有共享舞台代码的空项目里编译并重复安装。

## 怎样检验观众有没有看懂

把同一输入的文字版和交互版随机分配给不同读者，交叉调换另一题的顺序，避免把看过答案带来的熟悉度算成界面收益。静音，先问第一封是否成功，再问两条路径分别收到几封，最后把去重记录改成已过期，问旧结论还能否成立。记录首次答对率、耗时、回看次数和是否能说出关键条件。若只会复述两封与一封，却遗漏前提，就把前提放到分叉之前，再试一轮。

对 Agent 用同一模型、上下文和任务，分别测新建、替换结果、调整顺序和新增一个分支。记录输出 token、需要修改的事实位置、check 失败次数和画面与脚本不一致的次数。把一次性示例的字符数和长期创作成本分开。
