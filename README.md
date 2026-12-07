<h1 align="center">Web Clipper</h1>
<p align="center">
    <a href="https://github.com/fast01/web-clipper-devonthink/actions">
      <img src="https://github.com/fast01/web-clipper-devonthink/workflows/CI%20Test/badge.svg" alt="CI Test Status">
    </a>
    <a href="https://github.com/fast01/web-clipper-devonthink">
      <img src="https://img.shields.io/badge/license-AGPL--3.0--or--later-blue.svg" alt="License">
    </a>
</p>

You can use Web Clipper to save anything on the web to anywhere.

This repository is a fork of [webclipper/web-clipper](https://github.com/webclipper/web-clipper),
specialized for **DEVONthink** and **self-contained HTML capture**.

## What this fork changes

- **DEVONthink 目标**：新增 `DEVONthink` 后端服务，支持 **Markdown** 和 **HTML** 两种剪藏格式。
  建议添加两个账号（一个 MD、一个 HTML），并用「显示名称」区分，例如 `DEVONthink MD` / `DEVONthink HTML`。
- **HTML 格式走 DEVONthink 原生 `createHTML` URL command**：`source` 传 HTML 内容、`location` 传网页 URL、可带 `tags` / `destination`。
  `location` 是必需的，否则 DEVONthink 会忽略该命令；它只提供 URL 元数据，不会重新下载网页。
  Markdown 格式走 `createMarkdown`，**不能**传 `location`，否则 DEVONthink 会改为下载网页并丢弃 `text`。
- **SingleFile 驱动的自包含 HTML**：内置
  [SingleFile Core](https://github.com/gildas-lormeau/single-file-core)（UMD bundle，已 vendor 到 `chrome/js/SingleFile/`），
  提供两个工具扩展：`[H] Save as HTML`（整页）和 `[S] Save selection as HTML`（选区）。
- **剪藏模式感知**：后端会收到 `clipMode`，HTML 账号按模式选择来源：
  `整页` → SingleFile 整页快照；`手动选取` → 用 Highlighter 选中的真实元素做 SingleFile 原生选区快照（样式、图片内联）；
  `智能提取 / 编辑器` → 把提取结果 Markdown 转成带白底的 HTML。
- **超限自动导入**：DEVONthink URL 命令有约 1.8 MB 限制。超过时扩展改为下载 `DTCLIP-<标题>.html|md` 文件，
  并提示由 Folder Action 自动导入 DEVONthink 全局收件箱，或手动拖入。
- **交互与稳定性修复**：重复点击当前剪藏模式会重新进入选区；ESC 可取消选取或正在进行的 SingleFile 捕获；
  执行中禁用工具按钮避免重复保存；切换模式清缓存；账号「校验」一次点击完成；
  CSP 严格页面也能通过外部脚本 + JSON 数据节点注入 SingleFile；runner 失败时给出明确错误。
- **许可证**：因为合并了 AGPL-3.0 的 SingleFile Core，整个 fork 采用 **AGPL-3.0-or-later**，见 [LICENSE](LICENSE)。

### 实现要点（怎么做的）

- 扩展是 MV3 + React + dva；`backend/services/*` 由 `require.context` 自动注册。
- Content script 将 SingleFile Core 以 `<script src>` 注入页面主世界，参数放在
  `<script type="application/json">` 节点中，结果通过 `CustomEvent` 回传，规避页面 CSP 对 inline script 的拦截。
- 「手动选取」时 Highlighter 返回真实 DOM 元素；content script 给它打上
  `data-single-file-selected-content` 并标记其所有子孙和父链，交给 SingleFile 原生 `selected` 模式裁剪 DOM 与 CSS。
  `blockScripts: true` 避免把页面统计脚本内联进快照（实测可把一个 753 KB 的文件降到几十 KB）。
- URL command 长度超限后的落盘文件交给 macOS Folder Action 处理；扩展本身不写 DEVONthink Inbox 绝对路径
  （浏览器下载 API 不允许），改用下载目录监听。

## Support Site

- [DEVONthink](https://www.devonthink.com/) — Markdown / HTML 剪藏，Folder Action 自动导入（本 fork）
- [SingleFile](https://github.com/gildas-lormeau/SingleFile) — 整页 / 选区自包含 HTML 捕获（本 fork）
- [FlowUs](https://flowus.cn/)
- [Obsidian](https://obsidian.md/)
- [Github](https://github.com)
- [Yuque](https://www.yuque.com)
- [Buildin.AI](https://buildin.ai/product)
- [Notion](https://www.notion.so/)
- [Youdao](https://note.youdao.com/)
- [OneNote](https://www.onenote.com/)
- [Bear](https://bear.app)
- [Joplin](https://joplinapp.org/)
- [Server Chan](http://sc.ftqq.com/3.version)
- [dida365](https://dida365.com/)
- [baklib](https://www.baklib-free.com/)
- [wolai](https://www.wolai.com/)
- [Leanote](https://github.com/leanote/leanote)
- [Flomo](https://flomoapp.com/)
- [Siyuan](https://b3log.org/siyuan)
- [Ulysses](https://ulysses.app/)
- [Confluence](https://www.atlassian.com/software/confluence)

## Install on a new machine

### 1. 获取扩展产物

二选一：

- 从本 fork 的 Release 下载 zip 并解压；或
- 本地构建：进入仓库执行 `node script/build.js`，产物在 `dist/chrome/`（已包含 `scripts/` 子目录）。

打包好的扩展**不需要** `node_modules`，SingleFile Core 已 vendor 在包内。

### 2. 浏览器加载

1. Chrome / Edge 打开 `chrome://extensions/`（Edge 为 `edge://extensions/`），打开右上角 **开发者模式**。
2. 点击 **加载已解压的扩展程序**，选择解压后的 `dist/chrome` 文件夹（不是 zip 本身）。
3. 重新加载浏览器页面后再打开插件，确保 content script 生效。

### 3. 配置 DEVONthink 账号

1. 插件 → 设置 → 账号 → 添加账号，服务选 **DEVONthink**。
2. 添加两个账号：`Format = Markdown` 和 `Format = HTML`，并分别填写「显示名称」以便区分。
3. 可选：填写 `destination` 分组和 `tags`；HTML 账号的 URL 元数据来自当前网页。

### 4. 日常使用

- 在弹窗里选择剪藏模式：`整页` / `智能提取` / `手动选取` / `编辑器`。
- `整页` + HTML 账号：点击 Clip 后写入 DEVONthink 的 HTML 内容是 SingleFile 整页快照。
- `手动选取` + HTML 账号：先点「手动选取」，在页面上点击目标区域，再点 Clip；
  或点击工具栏的 `[S] 保存选区为 HTML` 直接下载选区 HTML。选错了就再点一次「手动选取」重新选。
- `[H] Save as HTML`：直接下载整页自包含 HTML。
- 智能提取没有选区时点 `[S]` 会给出中文提示，不会报错。
- ESC 可取消选区或正在进行的保存；保存中提示条会显示「按 ESC 取消」。

### 5. 启用超限文件自动导入（可选，需 macOS）
> 需要手动安装 "Folder Action" 挂在脚本。

扩展产物包含 `scripts/` 子目录：
- `scripts/Mount Folder Action.applescript`：一次性挂载脚本。用「脚本编辑器」打开并运行，
  按提示授予自动化权限；它会把下面的 Folder Action 挂到 `~/Downloads`。
- `scripts/DEVONthink - Import Web Clipper.applescript`：实际的 Folder Action。
  只处理 `DTCLIP-` 前缀的 `.html` / `.md`，跳过未下载完成的 `.crdownload`；
  导入到 DEVONthink 全局收件箱后把原文件移到废纸篓（不永久删除）。
- 排错日志：`/tmp/web-clipper-folder-action.log`。
- 不想挂载 Folder Action 时，超限文件会留在下载目录，手动拖进 DEVONthink 全局收件箱即可。

验证方式：往 `~/Downloads` 放一个名为 `DTCLIP-test.html` 的测试文件，数秒后应出现在 DEVONthink Inbox，
日志出现 `triggered → imported → moved to trash`。

## Develop

```bash
git clone https://github.com/fast01/web-clipper-devonthink.git
cd web-clipper-devonthink
npm install --legacy-peer-deps
node script/build.js        # 生产构建，输出 dist/chrome
```

- 开发时加载 `dist/chrome` 到 Chrome / Edge。
- `dist/manifest.json` 用于 Firefox。
- `npm run dev` 为 watch 模式。
- 构建产物中的 `scripts/` 来自仓库根目录的 `scripts/`，由 webpack 的 CopyWebpackPlugin 复制。

## Test

```bash
npm test
```

## Feedback

| Type     | Link                                                 |
| -------- | ---------------------------------------------------- |
| Telegram | [Link](https://t.me/joinchat/HoVttRRUIA6aXASixzoqAw) |
