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
});
