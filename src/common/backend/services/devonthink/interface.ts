export interface DevonThinkFormConfig {
  /**
   * Target group UUID. Accepts a bare UUID or an x-devonthink-item:// link.
   * Empty means the default Inbox / group selector.
   */
  destination: string;
  /**
   * Comma-separated tags added to each clipped document.
   */
  tags: string;
  /**
   * Output format. HTML creates a real .html document; Markdown creates .md.
   */
  format: 'markdown' | 'html';
  /**
   * Optional friendly name shown in the account list and clipper toolbar.
   * Useful when keeping one account per format (e.g. "DEVONthink MD").
   */
  label?: string;
}
