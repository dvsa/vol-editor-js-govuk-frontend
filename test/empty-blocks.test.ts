// @vitest-environment jsdom
import { describe, it, expect } from 'vitest';
import { GovukParagraph } from '../src/tools/paragraph.js';
import { GovukHeading } from '../src/tools/heading.js';

const args = { api: {}, block: {}, config: {}, readOnly: false } as any;

describe('empty blocks', () => {
  it.each(['', '  ', '<br>', '&nbsp;<br />', '<strong><br></strong>', '<b>&nbsp;</b>'])('drops a paragraph holding %j', (text) => {
    const tool = new GovukParagraph({ ...args, data: { text, size: 'body' } });
    expect(tool.validate({ text, size: 'body' })).toBe(false);
  });

  it('keeps a paragraph with text', () => {
    const tool = new GovukParagraph({ ...args, data: { text: 'Hello', size: 'body' } });
    expect(tool.validate({ text: 'Hello', size: 'body' })).toBe(true);
  });

  it('drops a heading with no text and keeps one with text', () => {
    const tool = new GovukHeading({ ...args, data: { text: '', level: 2 } });
    expect(tool.validate({ text: '<br>', level: 2 })).toBe(false);
    expect(tool.validate({ text: 'Title', level: 2 })).toBe(true);
  });
});
