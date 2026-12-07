import md5 from '@web-clipper/shared/lib/md5';
import showdown from 'showdown';
import Container from 'typedi';
import { IContentScriptService } from '@/service/common/contentScript';
import { CompleteStatus, CreateDocumentRequest, DocumentService } from '../../index';
import { DevonThinkFormConfig } from './interface';

// DEVONthink's URL command length limit is conservative (~1.8 MB) because
// Chromium caps URLs at 2 MB. Exceeding it throws a clear error instead of
// silently losing the clip.
const MAX_URL_LENGTH = 1_800_000;

function urlParam(name: string, value: string): string {
  return `${name}=${encodeURIComponent(value)}`;
}

// The `destination` parameter only accepts a bare UUID. Users may paste a
// full item link, so strip the scheme.
function normalizeDestination(destination: string): string {
  return (destination || '').trim().replace(/^x-devonthink-item:\/\//, '');
}

// Selection/readability modes produce Markdown in the clipper editor. Using a
// full-page SingleFile snapshot there would ignore what the user actually
// selected, so convert that Markdown back to a clean HTML document instead.
function markdownToHtml(markdown: string): string {
  const converter = new showdown.Converter();
  const body = converter.makeHtml(markdown || '');
  return (
    '<!DOCTYPE html><html><head><meta charset="utf-8">' +
    '<style>html,body{background-color:#ffffff!important;color:#1a1a1a!important;margin:0;padding:16px}</style>' +
    '</head><body>' +
    body +
    '</body></html>'
  );
}

export default class DevonThinkService implements DocumentService {
  constructor(private config: DevonThinkFormConfig) {}

  // An empty label is omitted so ids of accounts created before this field
  // existed stay stable. A custom label also makes otherwise identical
  // configurations (same format/destination) distinct accounts.
  getId = () => md5(JSON.stringify({ ...this.config, label: this.config.label || undefined }));

  getUserInfo = async () => {
    const label = (this.config.label || '').trim();
    const format = this.config.format === 'html' ? 'HTML' : 'Markdown';
    return {
      name: label || `DEVONthink (${format})`,
      avatar: '',
      homePage: 'https://www.devontechnologies.com/apps/devonthink',
      description: this.config.destination
        ? `Destination: ${this.config.destination}`
        : 'DEVONthink Inbox',
    };
  };

  getRepositories = async () => [
    {
      id: 'devonthink',
      name: 'DEVONthink',
      groupId: 'devonthink',
      groupName: 'DEVONthink',
    },
  ];

  createDocument = async (info: CreateDocumentRequest): Promise<CompleteStatus> => {
    const format = this.config.format === 'html' ? 'html' : 'markdown';
    const parts: string[] = [urlParam('title', info.title || 'Web clip')];

    if (format === 'html') {
      // HTML mode: DEVONthink 4.4.2 silently ignores createHTML when `location`
      // is absent. With both source and location, source content is preserved
      // and location only supplies URL metadata (it does NOT re-download).
      // Full-page mode keeps the SingleFile self-contained snapshot.
      // Selection/readability modes must use the clipped Markdown instead.
      const isFullPage = !info.clipMode || info.clipMode.includes('fullPage');
      const html = isFullPage
        ? await Container.get(IContentScriptService).getSingleFileData()
        : markdownToHtml(info.content || '');
      parts.push(urlParam('source', html));
      if (info.url) parts.push(urlParam('location', info.url));
    } else {
      // Markdown mode: NEVER pass `location` — createMarkdown would download
      // the URL itself and discard `text`. Source URL goes into frontmatter.
      const frontmatter = info.url ? `---\nsource: ${info.url}\n---\n\n` : '';
      parts.push(urlParam('text', frontmatter + info.content));
    }

    if (this.config.tags) {
      parts.push(urlParam('tags', this.config.tags));
    }
    const destination = normalizeDestination(this.config.destination);
    if (destination) {
      parts.push(urlParam('destination', destination));
      parts.push(urlParam('noselector', '1'));
    }

    const command = format === 'html' ? 'createHTML' : 'createMarkdown';
    const url = `x-devonthink://${command}?${parts.join('&')}`;
    if (url.length > MAX_URL_LENGTH) {
      throw new Error('Content too long for DEVONthink URL command. Use a shorter selection or Markdown format.');
    }

    // The clipper UI runs inside an iframe; navigating window.location would
    // replace the tool itself. window.open hands the custom scheme to the OS,
    // matching the existing Obsidian target.
    window.open(url);
    return {};
  };
}
