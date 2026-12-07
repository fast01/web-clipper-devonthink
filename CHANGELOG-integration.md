# 整合进度（devonthink-integration 分支）

## 阶段 1：DEVONthink 目标 ✅
- `46f136d` content script 加 getPageHtml() IPC
- `993636b` devonthink 后端服务（MD + HTML、destination、tags、格式表单）

## 阶段 2：SingleFile + AGPLv3 ✅
- `08e5423` LICENSE 改 AGPL-3.0-or-later（保留原 GPLv2+ 声明）
- `eb074fe` vendor SingleFile Core（manifest 声明 web_accessible_resources + getSingleFileData IPC）
- `3ff773b` 两个 ToolExtension（Save as HTML / Save selection as HTML）+ ToolContext.captureHtml + DT HTML 模式改用 SingleFile 快照

## 验证
- 全量测试 41 passed / 4 skipped；生产代码类型检查零错误；webpack 构建成功（新扩展与 SingleFile 资源进 bundle）

## 待真机验证
- Edge 加载 dist/chrome → 加 DEVONthink 账号 → MD/HTML 剪藏
- Save as HTML / Save selection as HTML 两个扩展
