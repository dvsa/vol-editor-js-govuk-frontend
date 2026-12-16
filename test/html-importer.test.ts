// @vitest-environment jsdom
import { describe, it, expect } from 'vitest';
import { fromHtml } from '../src/import/html-importer.js';
import { renderToHtml } from '../src/export/html-renderer.js';
import { GovukInsetText } from '../src/tools/inset-text.js';

const roundTrip = (html: string) => renderToHtml({ blocks: fromHtml(html).blocks } as any);

describe('fromHtml', () => {
  it('imports headings, paragraphs and section breaks', () => {
    const { blocks, warnings } = fromHtml(`
      <h2 class="govuk-heading-l">Title</h2>
      <p class="govuk-body-l">Lead   text</p>
      <p>Plain <b>bold</b> <a href="/x?a=1&amp;b=2" target="_blank">link</a></p>
      <hr class="govuk-section-break govuk-section-break--l">
    `);

    expect(blocks).toEqual([
      { type: 'heading', data: { text: 'Title', level: 2 } },
      { type: 'paragraph', data: { text: 'Lead text', size: 'body-l' } },
      { type: 'paragraph', data: { text: 'Plain <b>bold</b> <a href="/x?a=1&amp;b=2">link</a>', size: 'body' } },
      { type: 'sectionBreak', data: { size: 'l', visible: false } },
    ]);
    expect(warnings).toEqual([]);
  });

  it('wraps loose inline content in a paragraph', () => {
    expect(fromHtml('<strong>I declare</strong> this is true').blocks).toEqual([
      { type: 'paragraph', data: { text: '<strong>I declare</strong> this is true', size: 'body' } },
    ]);
  });

  it('imports nested lists with their own style', () => {
    const { blocks, warnings } = fromHtml(`
      <ol class="govuk-list govuk-list--number">
        <li><strong>Changes</strong><p class="govuk-body">In the event of</p>
          <ol class="govuk-list"><li>a) address</li><li>b) name</li></ol>
        </li>
        <li>Second</li>
      </ol>
    `);

    expect(blocks).toEqual([
      {
        type: 'list',
        data: {
          style: 'number',
          items: [
            { content: '<strong>Changes</strong><br>In the event of', items: ['a) address', 'b) name'], style: 'plain' },
            'Second',
          ],
        },
      },
    ]);
    expect(warnings).toEqual([]);
  });

  it('reads list style and spacing from the classes', () => {
    const data = (html: string) => fromHtml(html).blocks[0].data;

    expect(data('<ul><li>a</li></ul>')).toEqual({ style: 'bullet', items: ['a'] });
    expect(data('<ul class="govuk-list"><li>a</li></ul>')).toEqual({ style: 'plain', items: ['a'] });
    expect(data('<ul class="govuk-list govuk-list--bullet govuk-list--spaced"><li>a</li></ul>')).toEqual({
      style: 'bullet',
      spaced: true,
      items: ['a'],
    });
  });

  it('imports inset text, warning text and details', () => {
    const { blocks } = fromHtml(`
      <div class="govuk-inset-text">Take care</div>
      <div class="govuk-warning-text">
        <span class="govuk-warning-text__icon" aria-hidden="true">!</span>
        <strong class="govuk-warning-text__text"><span class="govuk-visually-hidden">Warning</span> You can be fined</strong>
      </div>
      <details class="govuk-details">
        <summary class="govuk-details__summary"><span class="govuk-details__summary-text">Help</span></summary>
        <div class="govuk-details__text"><p>First</p><ul><li>one</li></ul></div>
      </details>
    `);

    expect(blocks).toEqual([
      { type: 'insetText', data: { html: 'Take care' } },
      { type: 'warningText', data: { text: 'You can be fined', iconFallbackText: 'Warning' } },
      {
        type: 'details',
        data: {
          summaryText: 'Help',
          html: '<p class="govuk-body">First</p><ul class="govuk-list govuk-list--bullet"><li>one</li></ul>',
        },
      },
    ]);
  });

  it('keeps a heading size that differs from its level', () => {
    const { blocks, warnings } = fromHtml(
      '<h2 class="govuk-heading-m">Medium</h2><h3 class="govuk-heading-s">Small</h3><h3 class="govuk-heading-m">Default</h3>'
    );

    expect(blocks.map((b) => b.data)).toEqual([
      { text: 'Medium', level: 2, size: 'm' },
      { text: 'Small', level: 3, size: 's' },
      { text: 'Default', level: 3 },
    ]);
    expect(warnings).toEqual([]);
    expect(renderToHtml({ blocks } as any)).toBe(
      '<h2 class="govuk-heading-m">Medium</h2>\n\n<h3 class="govuk-heading-s">Small</h3>\n\n<h3 class="govuk-heading-m">Default</h3>'
    );
  });

  it('keeps line breaks in headings', () => {
    const { blocks, warnings } = fromHtml('<h2>Line one<br>Line <em>two</em></h2>');

    expect(blocks).toEqual([{ type: 'heading', data: { text: 'Line one<br>Line two', level: 2 } }]);
    expect(warnings).toEqual(['formatting inside a heading was removed']);
  });

  it('imports details that are not GOV.UK markup', () => {
    const { blocks, warnings } = fromHtml(
      '<details><summary>Terms &amp; conditions</summary><p>Body</p><ul><li>a<ol><li>b</li></ol></li></ul></details>'
    );

    expect(blocks).toEqual([
      {
        type: 'details',
        data: {
          summaryText: 'Terms & conditions',
          html:
            '<p class="govuk-body">Body</p><ul class="govuk-list govuk-list--bullet"><li>a' +
            '<ol class="govuk-list govuk-list--number"><li>b</li></ol></li></ul>',
        },
      },
    ]);
    expect(warnings).toEqual([]);
    expect(renderToHtml({ blocks } as any)).toContain('Terms &amp; conditions');
  });

  it('imports lists inside inset text in a form the tool keeps on save', () => {
    const { blocks } = fromHtml('<div class="govuk-inset-text"><p>a</p><ul><li>one</li></ul></div>');

    expect(blocks[0].data.html).toBe(
      '<p class="govuk-body">a</p><ul class="govuk-list govuk-list--bullet"><li>one</li></ul>'
    );
    expect(GovukInsetText.sanitize.html).toMatchObject({ ul: { class: true }, ol: { class: true }, li: true });
  });

  it('reads the fallback text from older warning text markup', () => {
    const { blocks } = fromHtml(
      '<div class="govuk-warning-text"><strong class="govuk-warning-text__text">' +
        '<span class="govuk-warning-text__assistive">Warning</span>Old markup</strong></div>'
    );

    expect(blocks).toEqual([{ type: 'warningText', data: { text: 'Old markup', iconFallbackText: 'Warning' } }]);
  });

  it('removes links with unsafe addresses', () => {
    const { blocks, warnings } = fromHtml(
      '<p><a href="javascript:alert(1)">one</a> <a href=" JaVa&#9;Script:alert(1)">two</a> <a href="mailto:a@b.c">three</a></p>'
    );

    expect(blocks[0].data.text).toBe('one two <a href="mailto:a@b.c">three</a>');
    expect(warnings).toEqual(['a link with an unsafe address was removed']);
  });

  it('removes script and style elements with their contents', () => {
    const { blocks, warnings } = fromHtml(`
      <h2>Title<style>.x{color:red}</style></h2>
      <p>Hi<style>.x{color:red}</style><script>alert(1)</script></p>
      <ul><li>one<script>alert(2)</script></li></ul>
      <script class="govuk-inset-text">alert(3)</script>
      <details><summary>More<script>alert(4)</script></summary>Body</details>
    `);

    expect(blocks.map((b) => b.data.text ?? b.data.items ?? b.data.summaryText)).toEqual([
      'Title',
      'Hi',
      ['one'],
      'More',
    ]);
    expect(warnings).toEqual(['<style> was removed', '<script> was removed']);
  });

  it('leaves the nodes a supplied parser returns untouched', () => {
    const body = new DOMParser().parseFromString('<p>a<script>b</script></p>', 'text/html').body;
    fromHtml('', { parse: () => body });

    expect(body.innerHTML).toBe('<p>a<script>b</script></p>');
  });

  it('keeps whitespace inside link addresses', () => {
    const { blocks } = fromHtml('<p>Some   text <a href="/files/a  b">Download</a></p>');

    expect(blocks[0].data.text).toBe('Some text <a href="/files/a  b">Download</a>');
  });

  it('separates text that follows a block inside a list item', () => {
    const items = (html: string) => fromHtml(html).blocks[0].data.items;

    expect(items('<ul><li><p>First</p>Second</li></ul>')).toEqual(['First<br>Second']);
    expect(items('<ul><li><p>First</p> <p></p> </li></ul>')).toEqual(['First']);
  });

  it('keeps paragraph sizes inside other components', () => {
    const { blocks } = fromHtml('<div class="govuk-inset-text"><p class="govuk-body-l">Lead</p><p>Rest</p></div>');

    expect(blocks[0].data.html).toBe('<p class="govuk-body-l">Lead</p><p class="govuk-body">Rest</p>');
  });

  it('reports what it could not keep', () => {
    const { blocks, warnings } = fromHtml(`
      <div class="wrap"><p class="lead">Text with <code>code</code></p></div>
      <ul class="list--bullet"><li>one<ul><li>two</li></ul>after</li></ul>
      <form><input type="text"></form>
      <h6>Deep</h6>
    `);

    expect(blocks.map((b) => b.type)).toEqual(['paragraph', 'list', 'heading']);
    expect(warnings).toEqual([
      'wrapper <div class="wrap"> was removed',
      '<code> is not supported and was unwrapped',
      'class "lead" on <p> was dropped',
      'class "list--bullet" on <ul> was dropped',
      'text after a nested list was moved before it',
      '<form> is not supported and was skipped',
      '<h6> was imported as a level 4 heading',
    ]);
  });

  it('round-trips markup the renderer produced', () => {
    const html = renderToHtml({
      blocks: [
        { type: 'heading', data: { text: 'Title', level: 3 } },
        { type: 'paragraph', data: { text: 'Some <strong>text</strong>', size: 'body-s' } },
        {
          type: 'list',
          data: { style: 'bullet', spaced: true, items: ['a', { content: 'b', items: ['c'], style: 'number' }] },
        },
        { type: 'insetText', data: { html: 'Inset' } },
        { type: 'warningText', data: { text: 'Careful', iconFallbackText: 'Warning' } },
        { type: 'sectionBreak', data: { size: 'm', visible: true } },
      ],
    } as any);

    expect(roundTrip(html)).toBe(html);
  });

  it('uses the supplied parser', () => {
    const parse = (html: string) => new DOMParser().parseFromString(`<p>${html}</p>`, 'text/html').body;
    expect(fromHtml('x', { parse }).blocks).toEqual([{ type: 'paragraph', data: { text: 'x', size: 'body' } }]);
  });
});
