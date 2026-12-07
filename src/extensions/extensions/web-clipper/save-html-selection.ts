import { ToolExtension } from '@/extensions/common';

// Save only the current selection as a self-contained HTML file. The user
// selects text on the page first, then runs this extension.
export default new ToolExtension(
  {
    name: '[S] Save selection as HTML',
    icon: 'file',
    version: '0.0.1',
    description: 'Save the selected page area as a self-contained HTML file.',
    apiVersion: '1.43.1',
    i18nManifest: {
      'en-US': { name: '[S] Save selection as HTML', description: 'Save the selected area as a self-contained HTML file.' },
      'zh-CN': { name: '[S] 保存选区为 HTML', description: '将选中区域保存为自包含 HTML 文件' },
    },
  },
  {
    run: ({ document }) => document.title,
    afterRun: async ({ captureHtml, createAndDownloadFile, result, message }) => {
      const html = await captureHtml({ selected: true });
      if (!html) {
        message.info('No selection found. Select text on the page first.');
        return '';
      }
      createAndDownloadFile(`${result || 'selection'}-selection.html`, html);
      return html;
    },
  }
);
