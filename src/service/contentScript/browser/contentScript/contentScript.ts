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

  // Element chosen by the manual-selection clip mode. Kept here so a later
  // DEVONthink capture can mark the exact same element for SingleFile.
  private selectedElement?: Element;
  // Set while a capture is pending so ESC can abort it from either the page
  // or the tool iframe.
  private cancelCapture?: () => void;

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

  async getSingleFileData(options?: {
    selected?: boolean;
    builtInSelected?: boolean;
  }): Promise<string> {
    const EVENT = 'web-clipper-singlefile-result';
    const SELECTED_ATTRIBUTE = 'data-single-file-selected-content';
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

    // Manual selection keeps the exact element returned by Highlighter.
    // Marking it lets SingleFile's own `selected` mode keep that subtree and
    // inline its resources; the toolbar selection tool still uses CSS paths.
    const marker = options?.builtInSelected ? this.selectedElement : undefined;
    const config = {
      selected: !!(options && options.selected),
      builtInSelected: !!marker,
      removeHiddenElements: true,
      removeUnusedStyles: true,
      removeUnusedFonts: true,
      // Static clips do not need page JavaScript. Without this, SingleFile
      // inlines external scripts (e.g. a ~700 KB analytics bundle) as base64
      // data URLs into the saved HTML.
      blockScripts: true,
      loadDeferredImages: true,
      maxResourceSizeEnabled: false,
    };
    if (marker) {
      marker.setAttribute(SELECTED_ATTRIBUTE, '');
    }
    const requestId = Math.random().toString(36).slice(2);
    // Data is carried by a non-executable script element and the runner is an
    // external extension script. Injecting an inline <script> is blocked by
    // strict page Content-Security-Policy directives.
    const requestElement = document.createElement('script');
    requestElement.id = 'web-clipper-singlefile-request';
    requestElement.type = 'application/json';
    requestElement.textContent = JSON.stringify({
      id: requestId,
      config,
      eventName: EVENT,
    });

    const runner = document.createElement('script');
    runner.id = 'web-clipper-singlefile-runner';
    runner.src = chrome.runtime.getURL(getResourcePath('SingleFile/single-file-runner.js'));

    let onResult: (event: Event) => void;
    let onKeyDown: (event: KeyboardEvent) => void;
    const cleanup = () => {
      document.removeEventListener(EVENT, onResult);
      document.removeEventListener('keydown', onKeyDown, true);
      runner.remove();
      requestElement.remove();
      if (marker) marker.removeAttribute(SELECTED_ATTRIBUTE);
      // Do not discard the manual-selection element here: a failed capture
      // (e.g. "No selection") must not make later retries impossible.
      this.cancelCapture = undefined;
    };

    return new Promise<string>((resolve, reject) => {
      let settled = false;
      let timeout: number;
      const finish = (fn: () => void, consumeMarker = false) => {
        if (settled) return;
        settled = true;
        window.clearTimeout(timeout);
        cleanup();
        if (consumeMarker && marker) this.selectedElement = undefined;
        fn();
      };
      timeout = window.setTimeout(() => {
        finish(() => reject(new Error('SingleFile capture timed out (60s)')));
      }, 60000);
      onResult = (event: Event) => {
        const detail = (event as CustomEvent).detail;
        if (!detail || detail.id !== requestId) return;
        finish(
          () => {
            if (detail.error) reject(new Error(detail.error));
            else resolve(detail.content);
          },
          !detail.error
        );
      };
      onKeyDown = (event: KeyboardEvent) => {
        if (event.key === 'Escape' || event.keyCode === 27) {
          event.preventDefault();
          this.cancelCapture?.();
        }
      };
      // The tool iframe has its own document; it forwards ESC over IPC.
      this.cancelCapture = () => finish(() => reject(new Error('Cancel')));
      document.addEventListener(EVENT, onResult);
      document.addEventListener('keydown', onKeyDown, true);
      runner.onerror = () => {
        finish(() => reject(new Error('Failed to load SingleFile runner')));
      };
      const parent = document.head || document.documentElement;
      parent.appendChild(requestElement);
      parent.appendChild(runner);
    });
  }

  async cancelSingleFileCapture(): Promise<void> {
    this.cancelCapture?.();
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
      setSingleFileSelection: (element: Element | null) => {
        this.selectedElement = element || undefined;
      },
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
