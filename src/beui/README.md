# beUI 源码

此目录包含通过 [beUI registry](https://beui.dev/r) 引入的组件源码，参考上游 [starc007/ui-components](https://github.com/starc007/ui-components) 提交 `ac73ea1be55c70cb620ae9566b604c351a8b696d`。上游采用 MIT 许可证，见本目录 LICENSE。源码中的 `@/lib/` 别名已改为本地相对路径；Switch 增加了阻止 Enter 激活的处理，以保持原复选框的键盘行为。Input 增加了共用外观和焦点状态的 `Textarea` 适配，保留原生多行输入行为。项目适配器位于此目录根部。

beUI 使用 Tailwind CSS v4 的语义变量，项目在 `theme.css` 将其映射到拾艺主题。未引入 Tailwind preflight，以保留课程与乐谱页面依赖的现有基础样式。
