# 整合进度（devonthink-integration 分支）

## 17:43 补充：按 SingleFile 原生机制重写选区捕获
- 问题：`[S] 保存选区为 HTML` 产出 766KB，其中 head 占 766594 字节、body 仅 21-113 字节，浏览器打开内容缺失。根因是之前的实现"抓整页快照（保留全部内联 CSS）+ 事后按 CSS 路径抠 body"，样式与结构不匹配。
- 从 GitHub 克隆 `gildas-lormeau/SingleFile`（本机 `/tmp/single-file-source`，AGPL-3.0）对照 `src/ui/content/content-ui.js` 的 `markSelectedContent()`：原生做法是给选区内每个节点打 `data-single-file-selected-content`，`markSelectedParents()` 向上标记到 body，core 的 action 表把 `{option:"selected"} → removeUnselectedElements`，且 `removeUnusedStyles` 在其后执行——先删非选区 DOM 再精简 CSS，故文件小且样式对。
- 重写 `chrome/js/SingleFile/single-file-runner.js`：移植 `markSelection()`（逐节点 + 父链标记）、`markBuiltIn()`（Highlighter 单元素向上补父链）、`unmarkAll()`；删除自建的 `getSelectionPaths()/extractSelection()` CSS 路径抽取。直接把 `selected:true` 交给 core 原生处理。
- 证据：vendor core 的 action 表 `815890` 处确认 `{option:"selected",action:"removeUnselectedElements"}`，`816050` 处确认 `removeUnusedStyles` 在第二阶段，顺序正确。
- 测试 47 passed / 4 skipped；webpack 成功；产物已同步 web-clipper-ex。**待用户 reload 后实测**：选区 HTML 体积应显著下降且内容/样式正确。仍未 push。

## 17:20 补充：Folder Action 挂载成功 + 实测通过
- 挂载脚本两次修正：folder action 按 name 引用（非 path）、`(path to ...)` 返回 alias 无 name 属性。最终脚本遍历 `every folder action` 按 path 找 Downloads（POSIX 带/不带斜杠 + HFS 三种比对），从 POSIX path 拆出文件夹名，`make new folder action ... {name, path}`。用户已在脚本编辑器运行成功，弹窗确认挂载。
- 解码 `~/Library/Preferences/com.apple.FolderActionsDispatcher.plist` 确认：`folderActionsEnabled=true`，Downloads 上挂 `DEVONthink - Import Web Clipper.scpt`，脚本 enabled=true。
- **实测发现并修复 Folder Action 脚本自身 bug**：`added_items` 也是 alias，`name of theItem` 报 -1728，try 吞错导致静默失败。改为从 `POSIX path of theItem` 拆 basename；同时加日志到 `/tmp/web-clipper-folder-action.log`。重新编译安装后实测：测试文件 4 秒内被 import 到 DT Global Inbox 并移入废纸篓，日志显示 triggered → imported → moved to trash。
- 测试残留文件已移入废纸篓；修复版脚本已同步到 web-clipper-ex/scripts/。

## 16:45 补充： Folder Action 自动导入超大剪藏
- 调研确认：DT 4.4.2 的 URL 命令（本机帮助文档核对，与官网 3.8.2 一致）**没有** run script / import file / add to inbox，内置脚本无法用 URL 触发；DT 导入 HTML 的途径为 createHTML(source+location)、AppleScript `import ... to incoming group`、Inbox 监听目录、Folder Actions、Save 对话框 Inbox 别名、拖放、Server web 上传、MCP server（Sequoia+）。
- 新增 `scripts/DEVONthink - Import Web Clipper.applescript`：挂载到下载目录的 Folder Action，仅处理 `DTCLIP-` 前缀文件，import 到 Global Inbox 后移入废纸篓（不永久删除）。已编译到 `~/Library/Scripts/Folder Action Scripts/`，**挂载需用户手动在 Finder > 右键 Downloads > Services > Folder Actions Setup 完成**（本会话 System Events/Finder 自动化权限被拒 -10004）。
- 超限下载文件名加 `DTCLIP-` 前缀，提示文案说明 Folder Action 自动导入或手动拖入；新增单测断言前缀。

## 阶段 1：DEVONthink 目标 ✅
- `46f136d` content script 加 getPageHtml() IPC
- `993636b` devonthink 后端服务（MD + HTML、destination、tags、格式表单）

## 阶段 2：SingleFile + AGPLv3 ✅
- `08e5423` LICENSE 改 AGPL-3.0-or-later（保留原 GPLv2+ 声明）
- `eb074fe` vendor SingleFile Core（manifest 声明 web_accessible_resources + getSingleFileData IPC）
- `3ff773b` 两个 ToolExtension（Save as HTML / Save selection as HTML）+ ToolContext.captureHtml + DT HTML 模式改用 SingleFile 快照

## 15:50 补充：DEVONthink HTML 尊重剪藏模式
- `CreateDocumentRequest` 新增 `clipMode`，由 clipper model 传入当前模式路由。
- DEVONthink HTML 模式：`/plugins/fullPage` 仍使用 SingleFile 整页自包含快照；`智能提取 / 手动选取 / 编辑器` 改为把剪藏结果 Markdown 转 HTML（`showdown`）并包白底样式后写入 DT，不再误存整页内容。
- 新增用例验证选区模式不会调用 SingleFile 快照。

## 15:55 补充：ESC 取消不再报错 + 阻止重复保存
- 交互选择器按 ESC 抛出的 `Error('Cancel')` 视为正常取消：不弹全局错误条（原来会把 `Error: Cancel` 和调用栈一起显示），也不覆盖已有剪藏内容；其他错误照旧上报。
- `pages/tool/index.tsx` 的 `React.memo` 比较器补上 `toolRunning`：此前漏掉该字段，dva loading 变化不会触发工具面板重渲染，按钮实际一直可点，第二次点击会启动第二个独立保存流程并下载多份。现在执行期间按钮确实禁用。

## 16:18 补充：SingleFile 内置选区 / ESC 中止保存 / 超大文件回退
- 手动选取：`Highlighter.start()` 返回的真实元素会暂存到 content script；DEVONthink HTML 模式给它打上 `data-single-file-selected-content` 并启用 SingleFile 原生 `selected`，保留样式和内联资源。智能提取仍走原来的 Markdown→HTML。
- ESC 中止：进行中的 `getSingleFileData` 可被页面或工具 iframe 的 ESC 取消；取消时不下载、不弹成功提示、不创建 DT 文档、不跳 `/complete`，提示“已取消保存”。loading 文案补上“（按 ESC 取消）”。
- 超大内容：URL 超过约 1.8 MB 时改为下载 HTML/Markdown 文件并提示拖入 DT 全局收件箱。**官方 URL 命令没有导入本地文件的命令**（已核对 DEVONthink 3.8.2 URL Commands 文档），所以无法从扩展自动导入全局收件箱。

## 真机反馈修复（2026-12-07 14:35）
- HTML 保存按钮：点击即显示「已触发保存，正在生成自包含 HTML…」loading 提示，完成/失败给出明确结果；执行中禁用所有工具按钮，避免重复点击下载多份。
- 工具扩展的 `afterRun` 不再返回 HTML 内容写回剪藏编辑器：原来会把 SingleFile 源码塞进左侧预览框，并让后续切换「整个页面 / 手动选取 / 智能提取」一直显示陈旧 HTML。现在保留原有剪藏数据。
- 切换剪藏模式时主动清掉该模式缓存，强制重新执行提取：手动选取会重新回到页面选择区域，智能提取会重新抽取 Markdown。
- 区域 HTML 改为：先抓完整 SingleFile 快照（资源已内联），再按选区 CSS 路径从快照中提取对应 DOM 子树并保留快照 head 样式，避免原 `selected` 模式产出空白 HTML。
- 账号显示名从 DEVONthink 专属改为**所有服务通用**：添加/编辑账号表单新增「显示名称」，留空则用服务默认名；别名只用于展示，不传给后端服务。DEVONthink 自己的 label 仍保留（用于让相同配置的 MD/HTML 两个账号共存的 ID 区分）。
- 添加账号「校验」按钮改为一次点击完成校验 + 添加，不必点第二次。

## CSP 修复（2026-12-07）
- `getSingleFileData()` 原先往页面注入 inline `<script>`，被页面 CSP `script-src` 拦截（`Executing inline script violates ...`），导致两个 HTML 保存按钮“无反应”
- 改为：payload 放 `<script type="application/json">` 数据节点，runner 用外部扩展脚本 `SingleFile/single-file-runner.js` 注入；manifest 已声明该资源为 web accessible
- runner 加载失败时给出明确错误 `Failed to load SingleFile runner`，不再静默超时

## 账号显示名（2026-12-07）
- DEVONthink 服务表单新增 `Display name`：可为 MD / HTML 两个账号分别命名（如 `DEVONthink MD` / `DEVONthink HTML`），账号列表与剪藏工具下拉均显示该名字
- 留空时默认名字按格式区分：`DEVONthink (Markdown)` / `DEVONthink (HTML)`，避免两个账号都叫 `DEVONthink`
- 自定义 label 参与账号 id 计算，因此相同 destination/格式但不同 label 可共存；空 label 不参与 id，旧账号 id 保持稳定

## 验证
- 全量测试 43 passed / 4 skipped（新增 2 条 display name / id 用例）；webpack 构建成功（新扩展与 SingleFile 资源进 bundle）

## 待真机验证
- Edge 加载 dist/chrome → 加 DEVONthink 账号 → MD/HTML 剪藏
- Save as HTML / Save selection as HTML 两个扩展

## 选区 HTML「No selection」修复（2026-12-07 18:00）
- 对照官方 SingleFile 1.2.4 源码（`single-file-source/src/ui/content/content-ui.js`）确认 `markSelectedContent()` / `markSelectedParents()` 的逐节点标记逻辑；vendored core 使用 `data-single-file-selected-content`，元素级标记可用（无文本级索引支持）。
- **根因**：`[S] 保存选区为 HTML` 只传了 `selected: true`，没传 `builtInSelected: true`，content script 就不会使用「手动选取」暂存的 Highlighter 元素；runner 退化到 `window.getSelection()`，而弹窗获得焦点后页面选区为空，于是报 `No selection`。每次失败后 `cleanup()` 又把暂存元素清掉，导致关掉弹窗重开也一样失败。
- `captureHtml` / `ToolContext` 类型扩展 `builtInSelected`；按钮改为 `captureHtml({ selected: true, builtInSelected: true })`；`No selection` 映射为友好提示（引导先用鼠标选内容或切「手动选取」），不再显示英文错误。
- `getSingleFileData()` 只在**捕获成功**时消费暂存元素；超时/失败/ESC 取消均保留，便于重试。runner 在暂存元素失效时回退到实时 DOM 选区，并补齐官方对 `endContainer` 子节点的标记。
- 测试 47 passed / 4 skipped；webpack 构建成功，产物已同步到 `web-clipper-ex`。

## 选区 HTML 内容缺失 / 700KB 体积（2026-12-07 18:06）
- 真机产物 `...-selection (8).html`（753 KB）分析：`<ul>` 被保留但所有 `<li>` 都是 `display:none!important`，`<strong>彩色显示</strong>` 等标签全部被删；`<head>` 里约 700 KB 是 SingleFile 把页面统计脚本内联成 `data:application/javascript;base64,...`。
- 根因 1：Highlighter 点选的是**容器元素**（如 `<ul>`），`markBuiltIn()` 只标记该元素和父链，没有标记子孙元素；core 的 `removeUnselectedElements()` 只保留有标记的元素，所以容器空壳保留、内容被隐藏。修法：新增 `markDescendants()` / `markSelectedNode()`，对点选元素及其所有子孙标记；实时文本选区的起止/子节点也走同一逻辑。
- 根因 2：SingleFile 默认会把外部脚本内联进快照。修法：`getSingleFileData` config 增加 `blockScripts: true`（core 的 `removeEmbedScripts` 会在资源处理前移除脚本，保留 `application/ld+json`），静态剪藏不需要页面 JS。
- 测试 47 passed / 4 skipped；runner `node --check` 通过；webpack 构建成功，产物已同步 `web-clipper-ex`。

## 重复点击当前模式可重新选取（2026-12-07 18:20）
- 用户反馈：手动选取选错后，再次点击「手动选取」没有反应。根因是 `ClipExtension.tsx` 的 `handleClick` 显式忽略了 `pluginRouter === pathname` 的点击。
- 改为始终转发点击；`pages/tool/index.tsx` 仍先清掉该模式缓存（`changeData(data: undefined)`），让 `TextEditor.componentDidUpdate → checkExtension` 重新执行扩展；只有模式真的变化时才 `push(router)`，避免无意义路由跳转。
- 效果：重复点击当前模式会重新进入 Highlighter 选区；ESC 仍可取消。测试 47 passed / 4 skipped，webpack 构建成功，产物已同步 `web-clipper-ex`。

## 文档与交付整理（2026-12-07 18:24）
- `README.md` 前置补充本 fork 的改动清单、实现要点（URL command 用法、SingleFile 注入与选区标记、超限回退与 Folder Action、AGPL 许可）和新机器完整安装使用步骤；Support Site 列表加入 DEVONthink / SingleFile。
- `webpack/webpack.common.js` 增加 CopyWebpackPlugin 规则，把仓库根目录 `scripts/` 复制到 `dist/chrome/scripts/`，Release zip 与本地构建都自带 Folder Action 脚本。
- `git remote origin` 改为 `https://github.com/fast01/web-clipper-devonthink`（未 push）。
- 测试 47 passed / 4 skipped；webpack 构建确认 `dist/chrome/scripts/` 含两个 `.applescript`；产物已同步 `web-clipper-ex`。
