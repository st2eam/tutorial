# beUI 源码

此目录包含通过 beUI registry 引入的组件源码，许可证见 [LICENSE](LICENSE)。Button、Input 和 Switch 参考上游提交 `ac73ea1be55c70cb620ae9566b604c351a8b696d`。源码使用本地相对路径。Switch 保留原生复选框的 Space 激活方式。[beUI 上游](https://github.com/starc007/ui-components)

- Card 用于示例入口、路线概览、生成预览、路线管理、设置和弹窗面板。[Card 源码](https://beui.dev/r/card.json)
- Button 和 ButtonLink 用于主导航、等级导航、跳转和表单操作。导航容器保留原生 `nav`，页面链接支持浏览器前进与后退。
- Input 用于单行及密码字段，Prompt Input 保留上游文本测量与自动增高逻辑。首页和编辑器共用多行字段，表单动作由页面提供。[Prompt Input 源码](https://beui.dev/r/prompt-input.json)
- Notice 组合 Alert 的颜色、图标和内容区，用于表单错误、离线、存储和生成提示。应用更新显示在页面顶部，短时通知不会拦截页面操作，已保存或已删除的消息通过常驻状态区播报。Alert 的内部引用和 `inert` 属性适配了 React 18。[Alert 源码](https://beui.dev/r/alert.json)
- Dialog 使用浏览器顶层的 `dialog` 和 beUI Card，保留模态背景、键盘取消与焦点返回。路线时间线用有序内容和 CSS 排版，折叠与学习进度保留原生 `details` 和 `progress`。这些控件沿用主题颜色、边框和键盘焦点样式。

`theme.css` 将 Tailwind CSS v4 的语义变量映射到拾艺主题。多行输入在外层显示聚焦边框，强制高对比模式使用系统高亮色。课程和乐谱依赖现有基础样式，因此仅加载 Tailwind 的主题与工具类。
