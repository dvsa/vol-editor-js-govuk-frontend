import { GovukBlockTool } from '../base/govuk-block-tool.js';
import type { GovukMenuConfig } from '../base/govuk-block-tool.js';
import { icons } from '../icons/index.js';

export type ListStyle = 'bullet' | 'number' | 'plain';

export interface ListItem {
  content: string;
  items?: ListItemData[];
  style?: ListStyle;
  spaced?: boolean;
}

export type ListItemData = string | ListItem;

export interface ListData {
  style: ListStyle;
  spaced?: boolean;
  items: ListItemData[];
}

const LIST_STYLES: ListStyle[] = ['bullet', 'number', 'plain'];
const ITEM_CLASS = 'govuk-editor-list-item';

function safeListStyle(style: unknown): ListStyle {
  return LIST_STYLES.includes(style as ListStyle) ? (style as ListStyle) : 'bullet';
}

export function listClasses(style: unknown, spaced: unknown): string {
  const safeStyle = safeListStyle(style);
  let classes = 'govuk-list';
  if (safeStyle !== 'plain') classes += ` govuk-list--${safeStyle}`;
  if (spaced === true) classes += ' govuk-list--spaced';
  return classes;
}

export function listTag(style: unknown): 'ol' | 'ul' {
  return style === 'number' ? 'ol' : 'ul';
}

function flattenContents(items: ListItemData[]): string[] {
  return items.flatMap((item) =>
    typeof item === 'string' ? [item] : [item.content, ...flattenContents(item.items ?? [])]
  );
}

export class GovukList extends GovukBlockTool<ListData> {
  private listEl!: HTMLElement;
  private activeList: HTMLElement | null = null;

  static get toolbox() {
    return { title: 'List', icon: icons.list };
  }

  static get conversionConfig() {
    return {
      export: (data: ListData) => flattenContents(data.items).join('\n'),
      import: (text: string) => ({
        style: 'bullet' as const,
        items: text.split('\n').filter(Boolean),
      }),
    };
  }

  static get sanitize() {
    return { items: { br: true, a: { href: true }, b: true, i: true, strong: true, em: true } };
  }

  get defaultData(): ListData {
    return { style: 'bullet', items: [''] };
  }

  renderEdit(): HTMLElement {
    this.listEl = this.buildList(this.data.items, this.data.style, this.data.spaced);
    this.activeList = null;

    if (!this.readOnly) {
      this.listEl.addEventListener('keydown', this.handleKeyDown.bind(this));
      this.listEl.addEventListener('focusin', (e) => {
        this.activeList = (e.target as HTMLElement).closest('ul, ol');
      });
    }

    return this.listEl;
  }

  private buildList(items: ListItemData[], style: ListStyle, spaced?: boolean): HTMLElement {
    const list = document.createElement(listTag(style));
    list.className = listClasses(style, spaced);
    list.dataset.style = safeListStyle(style);
    if (spaced) list.dataset.spaced = 'true';
    for (const item of items) {
      list.appendChild(this.buildItem(item, style, spaced));
    }
    return list;
  }

  private buildSiblingList(of: HTMLElement): HTMLElement {
    return this.buildList([], of.dataset.style as ListStyle, of.dataset.spaced === 'true');
  }

  private buildItem(item: ListItemData, style: ListStyle, spaced?: boolean): HTMLElement {
    const li = document.createElement('li');
    const content = document.createElement('div');
    content.className = ITEM_CLASS;
    content.innerHTML = typeof item === 'string' ? item : item.content;
    this.makeEditable(content, { placeholder: 'List item...' });
    li.appendChild(content);

    if (typeof item !== 'string' && item.items?.length) {
      li.appendChild(this.buildList(item.items, item.style ?? style, item.spaced ?? spaced));
    }
    return li;
  }

  private contentOf(li: Element): HTMLElement {
    return Array.from(li.children).find((el) => el.classList.contains(ITEM_CLASS)) as HTMLElement;
  }

  private sublistOf(li: Element): HTMLElement | undefined {
    return Array.from(li.children).find((el) => el.tagName === 'UL' || el.tagName === 'OL') as
      | HTMLElement
      | undefined;
  }

  private parentItemOf(li: Element): HTMLElement | null {
    const list = li.parentElement;
    return list && list !== this.listEl ? list.parentElement : null;
  }

  private focusEnd(li: Element): void {
    const content = this.contentOf(li);
    content.focus();
    const sel = window.getSelection();
    if (!sel) return;
    const range = document.createRange();
    range.selectNodeContents(content);
    range.collapse(false);
    sel.removeAllRanges();
    sel.addRange(range);
  }

  private keepingCaret(move: () => void, li: Element): void {
    const sel = window.getSelection();
    const saved =
      sel && sel.rangeCount
        ? { node: sel.getRangeAt(0).startContainer, offset: sel.getRangeAt(0).startOffset }
        : null;

    move();

    const content = this.contentOf(li);
    content.focus();
    if (saved && sel && content.contains(saved.node)) {
      sel.collapse(saved.node, saved.offset);
    }
  }

  private indent(li: HTMLElement): void {
    const previous = li.previousElementSibling;
    if (!previous) return;

    this.keepingCaret(() => {
      let sublist = this.sublistOf(previous);
      if (!sublist) {
        sublist = this.buildSiblingList(li.parentElement as HTMLElement);
        previous.appendChild(sublist);
      }
      sublist.appendChild(li);
    }, li);
  }

  private outdent(li: HTMLElement): void {
    const parentItem = this.parentItemOf(li);
    if (!parentItem) return;
    const parentList = li.parentElement as HTMLElement;

    this.keepingCaret(() => {
      const following: Element[] = [];
      for (let next = li.nextElementSibling; next; next = next.nextElementSibling) {
        following.push(next);
      }
      if (following.length) {
        let sublist = this.sublistOf(li);
        if (!sublist) {
          sublist = this.buildSiblingList(parentList);
          li.appendChild(sublist);
        }
        sublist.append(...following);
      }

      parentItem.after(li);
      if (!parentList.children.length) parentList.remove();
    }, li);
  }

  private removeItem(li: HTMLElement): void {
    const list = li.parentElement as HTMLElement;
    const focusTarget = li.previousElementSibling ?? this.parentItemOf(li) ?? li.nextElementSibling;
    li.remove();
    if (list !== this.listEl && !list.children.length) list.remove();
    if (focusTarget) this.focusEnd(focusTarget);
  }

  private leaveList(li: HTMLElement): void {
    li.remove();
    const index = this.api.blocks.getCurrentBlockIndex() + 1;
    this.api.blocks.insert(undefined, undefined, undefined, index, true);
    this.api.caret.setToBlock(index);
  }

  private handleKeyDown(e: KeyboardEvent): void {
    const target = e.target as HTMLElement;
    if (!target.classList?.contains(ITEM_CLASS)) return;
    const li = target.parentElement as HTMLElement;
    const isEmpty = !target.textContent?.trim();
    const hasSublist = !!this.sublistOf(li);

    if (e.key === 'Tab') {
      // Editor.js moves focus to the next block on Tab unless the event stops here
      e.preventDefault();
      e.stopPropagation();
      if (e.shiftKey) {
        this.outdent(li);
      } else {
        this.indent(li);
      }
      return;
    }

    if (e.key === 'Enter' && !e.shiftKey) {
      // Editor.js splits the block on Enter unless the event stops here
      e.preventDefault();
      e.stopPropagation();

      if (isEmpty && !hasSublist && this.parentItemOf(li)) {
        this.outdent(li);
        return;
      }
      if (isEmpty && !hasSublist && !li.nextElementSibling && this.listEl.children.length > 1) {
        this.leaveList(li);
        return;
      }

      const list = li.parentElement as HTMLElement;
      const newLi = this.buildItem('', list.dataset.style as ListStyle, list.dataset.spaced === 'true');
      li.after(newLi);
      this.focusEnd(newLi);
      return;
    }

    if (e.key === 'Backspace' && isEmpty && !hasSublist) {
      const isOnlyTopLevelItem = li.parentElement === this.listEl && this.listEl.children.length === 1;
      if (isOnlyTopLevelItem) return;
      e.preventDefault();
      e.stopPropagation();
      this.removeItem(li);
    }
  }

  private readItems(list: HTMLElement): ListItemData[] {
    return Array.from(list.children).map((li) => {
      const content = this.getEditableHtml(this.contentOf(li));
      const sublist = this.sublistOf(li);
      const items = sublist ? this.readItems(sublist) : [];
      if (!sublist || !items.length) return content;

      const item: ListItem = { content, items };
      if (sublist.dataset.style !== list.dataset.style) item.style = sublist.dataset.style as ListStyle;
      if (sublist.dataset.spaced !== list.dataset.spaced) item.spaced = sublist.dataset.spaced === 'true';
      return item;
    });
  }

  extractData(): ListData {
    const items = this.readItems(this.listEl);
    const data: ListData = {
      style: this.listEl.dataset.style as ListStyle,
      items: items.length ? items : [''],
    };
    if (this.listEl.dataset.spaced === 'true') data.spaced = true;
    return data;
  }

  private get targetList(): HTMLElement {
    return this.activeList && this.listEl.contains(this.activeList) ? this.activeList : this.listEl;
  }

  private pathTo(list: HTMLElement): number[] {
    const path: number[] = [];
    for (let li = list.parentElement; list !== this.listEl && li?.parentElement; li = list.parentElement) {
      list = li.parentElement;
      path.unshift(Array.from(list.children).indexOf(li));
    }
    return path;
  }

  private listAt(path: number[]): HTMLElement | null {
    let list: HTMLElement | undefined = this.listEl;
    for (const index of path) {
      const li: Element | undefined = list?.children[index];
      list = li && this.sublistOf(li);
    }
    return list ?? null;
  }

  private restyle(change: (list: HTMLElement) => void): void {
    const target = this.targetList;
    const path = this.pathTo(target);
    change(target);
    this.data = this.extractData();
    this.rerender();
    this.activeList = this.listAt(path);
  }

  renderSettings(): GovukMenuConfig {
    const target = this.targetList;
    const styles: { label: string; style: ListStyle }[] = [
      { label: 'Bullet list', style: 'bullet' },
      { label: 'Numbered list', style: 'number' },
      { label: 'Plain list', style: 'plain' },
    ];

    return [
      ...styles.map(({ label, style }) => ({
        icon: icons.list,
        label,
        isActive: target.dataset.style === style,
        closeOnActivate: true,
        onActivate: () => this.restyle((list) => (list.dataset.style = style)),
      })),
      {
        icon: icons.list,
        label: 'Extra spacing',
        isActive: target.dataset.spaced === 'true',
        closeOnActivate: true,
        onActivate: () =>
          this.restyle((list) => {
            if (list.dataset.spaced === 'true') {
              delete list.dataset.spaced;
            } else {
              list.dataset.spaced = 'true';
            }
          }),
      },
    ];
  }
}
