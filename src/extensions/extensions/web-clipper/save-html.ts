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
    afterRun: async ({ captureHtml, createAndDownloadFile, result }) => {
      const html = await captureHtml();
      createAndDownloadFile(`${result || 'page'}.html`, html);
      return html;
    },
  }
);
