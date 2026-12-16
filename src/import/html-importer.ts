import type { OutputBlockData } from '@editorjs/editorjs';
import { listClasses, listTag } from '../tools/list.js';
import type { ListData, ListItem, ListItemData } from '../tools/list.js';
import { sanitizeUrl } from '../sanitize/url.js';

export type ImportedBlock = Pick<OutputBlockData, 'type' | 'data'>;

export interface HtmlImportResult {
  blocks: ImportedBlock[];
  warnings: string[];
}

export interface HtmlImportOptions {
  parse?: (html: string) => ParentNode;
}

const ELEMENT = 1;
const TEXT = 3;

const INLINE_TAGS = new Set([
  'A', 'B', 'STRONG', 'I', 'EM', 'BR', 'SPAN', 'U', 'CODE', 'SMALL', 'SUB', 'SUP', 'ABBR', 'MARK', 'S', 'Q', 'CITE',
]);
const KEPT_INLINE_TAGS = new Set(['B', 'STRONG', 'I', 'EM']);
const CONTAINER_TAGS = new Set(['DIV', 'SECTION', 'ARTICLE', 'MAIN', 'HEADER', 'FOOTER', 'BLOCKQUOTE']);
const REMOVED_TAGS = 'script, style, template, noscript';

const PARAGRAPH_SIZES: Record<string, string> = {
  'govuk-body-l': 'body-l',
  'govuk-body-s': 'body-s',
};
const HEADING_CLASS_BY_LEVEL: Record<number, string> = {
  1: 'govuk-heading-xl',
  2: 'govuk-heading-l',
  3: 'govuk-heading-m',
  4: 'govuk-heading-s',
};

function defaultParse(html: string): ParentNode {
  if (typeof DOMParser === 'undefined') {
    throw new Error('fromHtml needs a DOM. Pass options.parse when running outside a browser.');
  }
  return new DOMParser().parseFromString(html, 'text/html').body;
}

function escapeText(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/ /g, '&nbsp;');
}

function escapeAttr(value: string): string {
  return escapeText(value).replace(/"/g, '&quot;');
}

function collapse(text: string): string {
  return text.replace(/\s+/g, ' ').trim();
}

function tidy(html: string): string {
  return html
    .replace(/(<[^>]*>)|[ \t\r\n]+/g, (_match, tag?: string) => tag ?? ' ')
    .replace(/ ?<br> ?/g, '<br>')
    .trim();
}

class Importer {
  readonly warnings: string[] = [];

  warn(message: string): void {
    if (!this.warnings.includes(message)) this.warnings.push(message);
  }

  private dropClasses(el: Element, known: string[]): void {
    for (const cls of Array.from(el.classList)) {
      if (!known.includes(cls)) {
        this.warn(`class "${cls}" on <${el.tagName.toLowerCase()}> was dropped`);
      }
    }
  }

  inline(nodes: Iterable<Node>): string {
    let out = '';
    for (const node of nodes) {
      if (node.nodeType === TEXT) {
        out += escapeText(node.textContent ?? '');
        continue;
      }
      if (node.nodeType !== ELEMENT) continue;

      const el = node as Element;
      const tag = el.tagName;
      const inner = this.inline(el.childNodes);

      if (tag === 'BR') {
        out += '<br>';
      } else if (tag === 'A') {
        const href = el.getAttribute('href');
        const safe = href !== null && sanitizeUrl(href) === href;
        if (href !== null && !safe) this.warn('a link with an unsafe address was removed');
        out += safe ? `<a href="${escapeAttr(href)}">${inner}</a>` : inner;
      } else if (tag === 'STRONG' && el.classList.contains('govuk-tag')) {
        out += `<strong class="${escapeAttr(el.className)}">${inner}</strong>`;
      } else if (tag === 'SPAN' && el.classList.contains('govuk-visually-hidden')) {
        out += `<span class="govuk-visually-hidden">${inner}</span>`;
      } else if (KEPT_INLINE_TAGS.has(tag)) {
        out += `<${tag.toLowerCase()}>${inner}</${tag.toLowerCase()}>`;
      } else {
        if (tag !== 'SPAN') this.warn(`<${tag.toLowerCase()}> is not supported and was unwrapped`);
        out += inner;
      }
    }
    return out;
  }

  private textWithBreaks(nodes: Iterable<Node>): string {
    let out = '';
    for (const node of nodes) {
      if (node.nodeType === TEXT) {
        out += escapeText(node.textContent ?? '');
      } else if (node.nodeType === ELEMENT) {
        out += (node as Element).tagName === 'BR' ? '<br>' : this.textWithBreaks(node.childNodes);
      }
    }
    return out;
  }

  private heading(el: Element): ImportedBlock {
    let level = Number(el.tagName.slice(1));
    if (level > 4) {
      this.warn(`<${el.tagName.toLowerCase()}> was imported as a level 4 heading`);
      level = 4;
    }
    if (Array.from(el.children).some((child) => child.tagName !== 'BR')) {
      this.warn('formatting inside a heading was removed');
    }
    const sizeClass = Array.from(el.classList).find((cls) => cls.startsWith('govuk-heading-'));
    if (sizeClass && sizeClass !== HEADING_CLASS_BY_LEVEL[level]) {
      this.warn(`<h${level}> with ${sizeClass} was imported at the default size for its level`);
    }
    this.dropClasses(el, Object.values(HEADING_CLASS_BY_LEVEL));
    return { type: 'heading', data: { text: tidy(this.textWithBreaks(el.childNodes)), level } };
  }

  private paragraph(el: Element): ImportedBlock | null {
    const text = tidy(this.inline(el.childNodes));
    if (!text) return null;
    const sizeClass = Object.keys(PARAGRAPH_SIZES).find((cls) => el.classList.contains(cls));
    this.dropClasses(el, ['govuk-body', 'govuk-body-m', ...Object.keys(PARAGRAPH_SIZES)]);
    return { type: 'paragraph', data: { text, size: sizeClass ? PARAGRAPH_SIZES[sizeClass] : 'body' } };
  }

  private listStyle(el: Element): Pick<ListData, 'style' | 'spaced'> {
    const isPlain = el.classList.contains('govuk-list') && !el.classList.contains('govuk-list--bullet');
    const style: Pick<ListData, 'style' | 'spaced'> = {
      style: el.tagName === 'OL' && !this.isPlainOrdered(el) ? 'number' : isPlain ? 'plain' : 'bullet',
    };
    if (el.classList.contains('govuk-list--spaced')) style.spaced = true;
    this.dropClasses(el, ['govuk-list', 'govuk-list--bullet', 'govuk-list--number', 'govuk-list--spaced']);
    return style;
  }

  private isPlainOrdered(el: Element): boolean {
    return el.classList.contains('govuk-list') && !el.classList.contains('govuk-list--number');
  }

  private listItems(list: Element, parent: Pick<ListData, 'style' | 'spaced'>): ListItemData[] {
    const items: ListItemData[] = [];
    for (const li of Array.from(list.children)) {
      if (li.tagName !== 'LI') {
        this.warn(`<${li.tagName.toLowerCase()}> directly inside a list was skipped`);
        continue;
      }

      const inlineNodes: Node[] = [];
      const item: ListItem = { content: '' };
      const hasContent = () => inlineNodes.some((node) => node.textContent?.trim());
      let afterBlock = false;

      for (const node of Array.from(li.childNodes)) {
        const tag = node.nodeType === ELEMENT ? (node as Element).tagName : '';
        if (tag === 'UL' || tag === 'OL') {
          const style = this.listStyle(node as Element);
          const children = this.listItems(node as Element, style);
          if (item.items) {
            this.warn('a second nested list in one list item was merged into the first');
            item.items.push(...children);
            continue;
          }
          item.items = children;
          if (style.style !== parent.style) item.style = style.style;
          if (!!style.spaced !== !!parent.spaced) item.spaced = !!style.spaced;
          continue;
        }

        if (item.items && node.textContent?.trim()) {
          this.warn('text after a nested list was moved before it');
        }
        const isBlock = tag !== '' && !INLINE_TAGS.has(tag);
        if (node.textContent?.trim()) {
          if ((isBlock || afterBlock) && hasContent()) inlineNodes.push(li.ownerDocument.createElement('br'));
          afterBlock = isBlock;
        }
        inlineNodes.push(...(isBlock ? Array.from(node.childNodes) : [node]));
      }

      item.content = tidy(this.inline(inlineNodes));
      items.push(item.items?.length ? item : item.content);
    }
    return items;
  }

  private list(el: Element): ImportedBlock | null {
    const style = this.listStyle(el);
    const items = this.listItems(el, style);
    if (!items.length) return null;
    return { type: 'list', data: { ...style, items } };
  }

  private rich(nodes: Node[]): string {
    const hasBlocks = nodes.some(
      (node) => node.nodeType === ELEMENT && !INLINE_TAGS.has((node as Element).tagName)
    );
    if (!hasBlocks) return tidy(this.inline(nodes));

    return this.blocks(nodes)
      .map((block) => {
        if (block.type === 'paragraph') return `<p class="govuk-${block.data.size}">${block.data.text}</p>`;
        if (block.type === 'list') {
          const { style, spaced, items } = block.data as ListData;
          return this.richList(style, spaced, items);
        }
        this.warn(`a ${block.type} block inside another component was skipped`);
        return '';
      })
      .join('');
  }

  private richList(style: ListData['style'], spaced: boolean | undefined, items: ListItemData[]): string {
    const tag = listTag(style);
    const rendered = items.map((item) => {
      if (typeof item === 'string') return `<li>${item}</li>`;
      const sublist = this.richList(item.style ?? style, item.spaced ?? spaced, item.items ?? []);
      return `<li>${item.content}${sublist}</li>`;
    });
    return `<${tag} class="${listClasses(style, spaced)}">${rendered.join('')}</${tag}>`;
  }

  private warningText(el: Element): ImportedBlock {
    const textEl = el.querySelector('.govuk-warning-text__text') ?? el;
    const hidden = textEl.querySelector('.govuk-visually-hidden, .govuk-warning-text__assistive');
    const nodes = Array.from(textEl.childNodes).filter(
      (node) => node !== hidden && !(node as Element).classList?.contains('govuk-warning-text__icon')
    );
    return {
      type: 'warningText',
      data: {
        text: tidy(this.inline(nodes)),
        iconFallbackText: hidden?.textContent?.trim() || 'Warning',
      },
    };
  }

  private details(el: Element): ImportedBlock {
    const summary = el.querySelector('.govuk-details__summary-text') ?? el.querySelector('summary');
    const body = el.querySelector('.govuk-details__text');
    const bodyNodes = Array.from((body ?? el).childNodes).filter((node) => (node as Element).tagName !== 'SUMMARY');
    return {
      type: 'details',
      data: {
        summaryText: collapse(summary?.textContent ?? ''),
        html: this.rich(bodyNodes),
      },
    };
  }

  private sectionBreak(el: Element): ImportedBlock {
    const size = ['xl', 'l', 'm'].find((s) => el.classList.contains(`govuk-section-break--${s}`)) ?? 'm';
    const isGovuk = el.classList.contains('govuk-section-break');
    return {
      type: 'sectionBreak',
      data: { size, visible: !isGovuk || el.classList.contains('govuk-section-break--visible') },
    };
  }

  private element(el: Element): ImportedBlock[] {
    const tag = el.tagName;
    let block: ImportedBlock | null = null;

    if (/^H[1-6]$/.test(tag)) {
      block = this.heading(el);
    } else if (tag === 'P') {
      block = this.paragraph(el);
    } else if (tag === 'UL' || tag === 'OL') {
      block = this.list(el);
    } else if (tag === 'HR') {
      block = this.sectionBreak(el);
    } else if (tag === 'DETAILS') {
      block = this.details(el);
    } else if (el.classList.contains('govuk-inset-text')) {
      block = { type: 'insetText', data: { html: this.rich(Array.from(el.childNodes)) } };
    } else if (el.classList.contains('govuk-warning-text')) {
      block = this.warningText(el);
    } else if (CONTAINER_TAGS.has(tag)) {
      if (el.classList.length) {
        this.warn(`wrapper <${tag.toLowerCase()} class="${el.className}"> was removed`);
      }
      return this.blocks(el.childNodes);
    } else {
      this.warn(`<${tag.toLowerCase()}> is not supported and was skipped`);
    }

    return block ? [block] : [];
  }

  blocks(nodes: Iterable<Node>): ImportedBlock[] {
    const out: ImportedBlock[] = [];
    let loose: Node[] = [];

    const flushLoose = () => {
      const text = tidy(this.inline(loose));
      if (text) out.push({ type: 'paragraph', data: { text, size: 'body' } });
      loose = [];
    };

    for (const node of nodes) {
      if (node.nodeType === TEXT) {
        loose.push(node);
      } else if (node.nodeType === ELEMENT) {
        if (INLINE_TAGS.has((node as Element).tagName)) {
          loose.push(node);
        } else {
          flushLoose();
          out.push(...this.element(node as Element));
        }
      }
    }
    flushLoose();
    return out;
  }
}

export function fromHtml(html: string, options: HtmlImportOptions = {}): HtmlImportResult {
  // Cloned because a caller's parser may hand back nodes that are still in a page
  const root = (options.parse ?? defaultParse)(html).cloneNode(true) as ParentNode;
  const importer = new Importer();
  for (const el of Array.from(root.querySelectorAll(REMOVED_TAGS))) {
    importer.warn(`<${el.tagName.toLowerCase()}> was removed`);
    el.remove();
  }
  const blocks = importer.blocks(root.childNodes);
  return { blocks, warnings: importer.warnings };
}
