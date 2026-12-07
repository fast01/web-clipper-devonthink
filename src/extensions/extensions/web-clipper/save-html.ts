import { ToolExtension } from '@/extensions/common';

// Save the current page as a self-contained HTML file via SingleFile. All
// CSS/images/fonts are inlined, so the file renders offline.
export default new ToolExtension(
  {
    name: '[H] Save full page as HTML',
    icon: 'code',
    version: '0.0.1',
    description: 'Save the page as a self-contained HTML file.',
    apiVersion: '1.43.1',
    i18nManifest: {
      'en-US': { name: '[H] Save full page as HTML', description: 'Save the page as a self-contained HTML file.' },
      'zh-CN': { name: '[H] 保存整页为 HTML', description: '将网页保存为自包含 HTML 文件' },
    },
  },
  {
    run: ({ document }) => document.title,
    afterRun: async ({ captureHtml, createAndDownloadFile, result, data, message }) => {
      // SingleFile capture can take tens of seconds. Give immediate feedback
      // so users do not click repeatedly and know ESC can abort it.
      const closeLoading = message.loading('已触发保存，正在生成自包含 HTML…（按 ESC 取消）', 0);
      try {
        const html = await captureHtml();
        createAndDownloadFile(`${result || 'page'}.html`, html);
        message.success('自包含 HTML 已生成，浏览器将开始下载');
      } catch (error) {
        if ((error as Error).message === 'Cancel') {
          message.info('已取消保存');
        } else {
          message.error(`保存 HTML 失败：${(error as Error).message}`);
        }
      } finally {
        closeLoading();
      }
      // Tool extensions must not overwrite the clipper preview/editor data.
      return data;
    },
  }
);
