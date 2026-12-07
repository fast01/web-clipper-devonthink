// @vitest-environment jsdom
import Container from 'typedi';
import { IContentScriptService } from '@/service/common/contentScript';
import DevonThinkService from './service';
import { DevonThinkFormConfig } from './interface';

const config: DevonThinkFormConfig = {
  destination: '',
  tags: '',
  format: 'markdown',
};

const request = {
  title: 'Test page',
  content: '# Hello',
  url: 'https://example.com/page',
  repositoryId: 'devonthink',
};

let openedUrl: string;

beforeEach(() => {
  openedUrl = '';
  Object.defineProperty(window, 'open', {
    writable: true,
    value: (url: string) => {
      openedUrl = url;
    },
    configurable: true,
  });
});

describe('DevonThinkService', () => {
  test('markdown mode uses createMarkdown and never passes location', async () => {
    const service = new DevonThinkService(config);
    await service.createDocument(request);
    expect(openedUrl).toContain('x-devonthink://createMarkdown?');
    expect(openedUrl).not.toContain('location=');
    expect(openedUrl).toContain('source%3A%20https%3A%2F%2Fexample.com%2Fpage');
  });

  test('html mode uses createHTML with both source and location', async () => {
    Container.set(IContentScriptService, {
      getSingleFileData: async () => '<h1>hello</h1>',
    } as unknown as IContentScriptService);
    const service = new DevonThinkService({ ...config, format: 'html' });
    await service.createDocument(request);
    expect(openedUrl).toContain('x-devonthink://createHTML?');
    expect(openedUrl).toContain('source=%3Ch1%3Ehello%3C%2Fh1%3E');
    expect(openedUrl).toContain('location=https%3A%2F%2Fexample.com%2Fpage');
  });

  test('html mode uses SingleFile built-in selection for manual selection', async () => {
    let options: any;
    Container.set(IContentScriptService, {
      getSingleFileData: async (o?: any) => {
        options = o;
        return '<html><h1>selected snapshot</h1></html>';
      },
    } as unknown as IContentScriptService);
    const service = new DevonThinkService({ ...config, format: 'html' });
    await service.createDocument({
      ...request,
      clipMode: '/plugins/select',
      content: '# Selected heading',
    });
    expect(options).toEqual({ selected: true, builtInSelected: true });
    const source = decodeURIComponent(openedUrl.match(/source=([^&]*)/)![1]);
    expect(source).toContain('selected snapshot');
  });

  test('html mode still converts readability markdown without a snapshot', async () => {
    let snapshotCalled = false;
    Container.set(IContentScriptService, {
      getSingleFileData: async () => {
        snapshotCalled = true;
        return '<html>full page snapshot</html>';
      },
    } as unknown as IContentScriptService);
    const service = new DevonThinkService({ ...config, format: 'html' });
    await service.createDocument({
      ...request,
      clipMode: '/plugins/readability',
      content: '# Selected heading',
    });
    expect(snapshotCalled).toBe(false);
    const source = decodeURIComponent(openedUrl.match(/source=([^&]*)/)![1]);
    expect(source).toContain('Selected heading');
    expect(source).not.toContain('full page snapshot');
  });

  test('ESC during capture cancels the clip without opening a URL', async () => {
    Container.set(IContentScriptService, {
      getSingleFileData: async () => {
        throw new Error('Cancel');
      },
    } as unknown as IContentScriptService);
    const service = new DevonThinkService({ ...config, format: 'html' });
    const result = await service.createDocument({
      ...request,
      clipMode: '/plugins/select',
    });
    expect(result).toEqual({ cancelled: true });
    expect(openedUrl).toBe('');
  });

  test('oversized HTML falls back to a DTCLIP-prefixed downloaded file', async () => {
    Container.set(IContentScriptService, {
      getSingleFileData: async () => `<h1>${'x'.repeat(1_800_000)}</h1>`,
    } as unknown as IContentScriptService);
    const clicks: string[] = [];
    const originalClick = HTMLAnchorElement.prototype.click;
    HTMLAnchorElement.prototype.click = function () {
      clicks.push(this.download);
    };
    Object.defineProperty(URL, 'createObjectURL', {
      writable: true,
      value: () => 'blob:test',
      configurable: true,
    });
    Object.defineProperty(URL, 'revokeObjectURL', {
      writable: true,
      value: () => undefined,
      configurable: true,
    });
    try {
      const service = new DevonThinkService({ ...config, format: 'html' });
      const result = await service.createDocument(request);
      expect(result).toEqual({ downloadedInstead: true });
      expect(openedUrl).toBe('');
      expect(clicks).toEqual(['DTCLIP-Test page.html']);
    } finally {
      HTMLAnchorElement.prototype.click = originalClick;
    }
  });

  test('destination accepts a bare UUID and strips item link scheme', async () => {
    const service = new DevonThinkService({
      ...config,
      destination: 'x-devonthink-item://A1B2-C3D4',
    });
    await service.createDocument(request);
    expect(openedUrl).toContain('destination=A1B2-C3D4');
    expect(openedUrl).toContain('noselector=1');
    expect(openedUrl).not.toContain('x-devonthink-item');
  });

  test('account names are format-specific and can be overridden by label', async () => {
    expect((await new DevonThinkService(config).getUserInfo()).name).toBe('DEVONthink (Markdown)');
    expect((await new DevonThinkService({ ...config, format: 'html' }).getUserInfo()).name).toBe(
      'DEVONthink (HTML)'
    );
    expect(
      (await new DevonThinkService({ ...config, label: '  My HTML clips  ' }).getUserInfo()).name
    ).toBe('My HTML clips');
  });

  test('custom labels distinguish accounts and blank labels keep legacy ids', () => {
    const work = new DevonThinkService({ ...config, label: 'Work' });
    const personal = new DevonThinkService({ ...config, label: 'Personal' });
    expect(work.getId()).not.toBe(personal.getId());
    expect(new DevonThinkService({ ...config, label: '' }).getId()).toBe(
      new DevonThinkService(config).getId()
    );
  });
});
