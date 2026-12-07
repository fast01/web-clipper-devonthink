import { IContentScriptService, IToggleConfig } from '@/service/common/contentScript';
import { Service, Inject } from 'typedi';
import styles from '@/service/contentScript/browser/contentScript/contentScript.less';
import * as QRCode from 'qrcode';
import { Readability } from '@web-clipper/readability';
import AreaSelector from '@web-clipper/area-selector';
import Highlighter from '@web-clipper/highlight';
import plugins from '@web-clipper/turndown';
import TurndownService from 'turndown';
import { ContentScriptContext } from '@/extensions/common';
import { localStorageService } from '@/common/chrome/storage';
import { LOCAL_USER_PREFERENCE_LOCALE_KEY } from '@/common/types';
import { IExtensionContainer } from '@/service/common/extension';
import { getResourcePath } from '@/common/getResource';

const turndownService = new TurndownService({ codeBlockStyle: 'fenced' });
turndownService.use(plugins);
class ContentScriptService implements IContentScriptService {
  constructor(@Inject(IExtensionContainer) private extensionContainer: IExtensionContainer) {}

  async remove() {
    $(`.${styles.toolFrame}`).remove();
  }
  async hide() {
    $(`.${styles.toolFrame}`).hide();
  }
  async toggle(config: IToggleConfig) {
    const toolPath = getResourcePath('tool.html');
    let src = chrome.runtime.getURL(toolPath);
    if (config) {
      src = `${chrome.runtime.getURL(toolPath)}#${config.pathname}?${config.query}`;
    }
    if ($(`.${styles.toolFrame}`).length === 0) {
      if (config) {
        $('body').append(`<iframe src="${src}" class=${styles.toolFrame}></iframe>`);
        return;
      }
      $('body').append(`<iframe src="${src}" class=${styles.toolFrame}></iframe>`);
    } else {
      const srcRaw = $(`.${styles.toolFrame}`).attr('src');

      if (srcRaw !== src) {
        $(`.${styles.toolFrame}`).attr('src', src);
      }
      $(`.${styles.toolFrame}`).toggle();
    }
  }
  async getSelectionMarkdown() {
    let selection = document.getSelection();
    if (selection?.rangeCount) {
      let container = document.createElement('div');
      for (let i = 0, len = selection.rangeCount; i < len; ++i) {
        container.appendChild(selection.getRangeAt(i).cloneContents());
      }
      return turndownService.turndown(container.innerHTML);
    }
    return '';
  }
  async checkStatus() {
    return true;
  }
  async getPageUrl() {
    return location.href;
  }
  async getPageHtml() {
    return document.documentElement.outerHTML;
  }

  async getSingleFileData(options?: { selected?: boolean }): Promise<string> {
    const EVENT = 'web-clipper-singlefile-result';
    // SingleFile Core must run in the page's main world: it needs access to
    // page globals (deferred images, adopted stylesheets) that the isolated
    // content-script world cannot see. Inject the UMD bundle as a <script>,
    // then a runner that posts the result back via a DOM CustomEvent.
    if (!document.getElementById('web-clipper-singlefile-core')) {
      const core = document.createElement('script');
      core.id = 'web-clipper-singlefile-core';
      core.src = chrome.runtime.getURL(getResourcePath('SingleFile/single-file.js'));
      await new Promise<void>((resolve, reject) => {
        core.onload = () => resolve();
        core.onerror = () => reject(new Error('Failed to load SingleFile Core'));
        (document.head || document.documentElement).appendChild(core);
      });
    }

    const config = {
      selected: !!(options && options.selected),
      removeHiddenElements: true,
      removeUnusedStyles: true,
      removeUnusedFonts: true,
      loadDeferredImages: true,
      maxResourceSizeEnabled: false,
    };
    const requestId = Math.random().toString(36).slice(2);
    const runner = document.createElement('script');
    runner.textContent = `(${function (id: string, cfg: any, eventName: string) {
      const send = (content: string, error?: string) => {
        document.dispatchEvent(new CustomEvent(eventName, {
          detail: { id, content, error },
        }));
      };
      try {
        if (!(window as any).singlefile || typeof (window as any).singlefile.getPageData !== 'function') {
          send('', 'SingleFile Core not loaded (window.singlefile undefined)');
          return;
        }
        if (cfg.selected) {
          const selection = (window as any).getSelection();
          if (!selection || selection.rangeCount === 0) {
            send('', 'No selection');
            return;
          }
          const range = selection.getRangeAt(0);
          let root: any = range.commonAncestorContainer;
          if (root.nodeType === 3) root = root.parentElement;
          // SingleFile keeps elements marked with this attribute and drops the rest.
          if (root && root.setAttribute) root.setAttribute('data-single-file-selected-content', '');
        }
        (window as any).singlefile
          .getPageData(cfg, { fetch: (...args: any[]) => fetch.apply(window, args as any) })
          .then((data: any) => send(data.content))
          .catch((e: any) => send('', String(e && e.message || e)));
      } catch (e: any) {
        send('', String(e && e.message || e));
      }
    }.toString()})(${JSON.stringify(requestId)}, ${JSON.stringify(config)}, ${JSON.stringify(EVENT)});`;

    return new Promise<string>((resolve, reject) => {
      const timeout = window.setTimeout(() => {
        document.removeEventListener(EVENT, onResult);
        runner.remove();
        reject(new Error('SingleFile capture timed out (60s)'));
      }, 60000);
      const onResult = (event: Event) => {
        const detail = (event as CustomEvent).detail;
        if (!detail || detail.id !== requestId) return;
        window.clearTimeout(timeout);
        document.removeEventListener(EVENT, onResult);
        runner.remove();
        if (detail.error) reject(new Error(detail.error));
        else resolve(detail.content);
      };
      document.addEventListener(EVENT, onResult);
      (document.head || document.documentElement).appendChild(runner);
    });
  }
  async toggleLoading() {
    const loadIngStyle = styles['web-clipper-loading-box'];
    if ($(`.${loadIngStyle}`).length === 0) {
      $('body').append(`
      <div class=${loadIngStyle}>
        <div class="web-clipper-loading">
          <div>
            <div class="line"></div>
            <div class="line"></div>
            <div class="line"></div>
            <div class="line"></div>
          </div>
        </div>
      </div>
      `);
    } else {
      $(`.${loadIngStyle}`).remove();
    }
  }

  async runScript(id: string, lifeCycle: 'run' | 'destroy') {
    const extensions = this.extensionContainer.extensions;
    const extension = extensions.find((o) => o.id === id);
    const lifeCycleFunc = extension?.extensionLifeCycle[lifeCycle];
    if (!lifeCycleFunc) {
      return;
    }
    await localStorageService.init();
    const toggleClipper = () => {
      $(`.${styles.toolFrame}`).toggle();
    };
    const context: ContentScriptContext = {
      locale: localStorageService.get(LOCAL_USER_PREFERENCE_LOCALE_KEY, navigator.language),
      turndown: turndownService,
      Highlighter: Highlighter,
      toggleClipper,
      Readability,
      document,
      AreaSelector,
      QRCode,
      $,
      toggleLoading: () => {
        this.toggleLoading();
      },
    };
    $(`.${styles.toolFrame}`).blur();
    return lifeCycleFunc(context);
  }
}

Service(IContentScriptService)(ContentScriptService);
