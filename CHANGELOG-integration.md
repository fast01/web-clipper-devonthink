# 整合进度（devonthink-integration 分支）

## 阶段 1：DEVONthink 目标 ✅
- `46f136d` content script 加 getPageHtml() IPC
- `993636b` devonthink 后端服务（MD + HTML、destination、tags、格式表单）

## 阶段 2：SingleFile + AGPLv3 ✅
- `08e5423` LICENSE 改 AGPL-3.0-or-later（保留原 GPLv2+ 声明）
- `eb074fe` vendor SingleFile Core（manifest 声明 web_accessible_resources + getSingleFileData IPC）
- `3ff773b` 两个 ToolExtension（Save as HTML / Save selection as HTML）+ ToolContext.captureHtml + DT HTML 模式改用 SingleFile 快照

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
