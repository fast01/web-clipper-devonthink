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
    afterRun: async ({ captureHtml, createAndDownloadFile, result, data, message }) => {
      const closeLoading = message.loading('已触发区域保存，正在生成自包含 HTML…（按 ESC 取消）', 0);
      try {
        // `builtInSelected` makes the content script use the exact element
        // returned by the manual-selection tool. Without it, SingleFile falls
        // back to window.getSelection(), which is empty after the popup takes
        // focus (and after Highlighter finished).
        const html = await captureHtml({ selected: true, builtInSelected: true });
        if (!html) {
          message.info('未找到选区，请先在页面上选中内容再保存。');
          return data;
        }
        createAndDownloadFile(`${result || 'selection'}-selection.html`, html);
        message.success('选区 HTML 已生成，浏览器将开始下载');
      } catch (error) {
        const reason = (error as Error).message;
        if (reason === 'Cancel') {
          message.info('已取消保存');
        } else if (reason === 'No selection') {
          message.info('未找到选区：请先用鼠标在页面上选中内容，或切换到「手动选取」后选择区域再保存。');
        } else {
          message.error(`保存选区 HTML 失败：${reason}`);
        }
      } finally {
        closeLoading();
      }
      return data;
    },
  }
);
