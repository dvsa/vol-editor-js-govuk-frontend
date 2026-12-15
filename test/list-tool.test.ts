// @vitest-environment jsdom
import { describe, it, expect, vi } from 'vitest';
import { GovukList } from '../src/tools/list.js';
import type { ListData } from '../src/tools/list.js';

function makeList(data: ListData) {
  const api = {
    blocks: { getCurrentBlockIndex: vi.fn(() => 0), insert: vi.fn() },
    caret: { setToBlock: vi.fn() },
  };
  const tool = new GovukList({ data, api, block: {}, config: {}, readOnly: false } as any);
  const root = tool.render();
  document.body.replaceChildren(root);

  const item = (text: string) =>
    Array.from(root.querySelectorAll<HTMLElement>('.govuk-editor-list-item')).find((el) => el.textContent === text)!;
  const press = (text: string, key: string, shiftKey = false) =>
    item(text).dispatchEvent(new KeyboardEvent('keydown', { key, shiftKey, bubbles: true, cancelable: true }));

  return { tool, root, api, item, press };
}

describe('GovukList', () => {
  it('saves flat lists as plain strings', () => {
    const { tool } = makeList({ style: 'bullet', items: ['a', 'b'] });
    expect(tool.save()).toEqual({ style: 'bullet', items: ['a', 'b'] });
  });

  it('renders and saves nested lists with their own style', () => {
    const data: ListData = {
      style: 'number',
      spaced: true,
      items: ['a', { content: 'b', items: ['c'], style: 'plain', spaced: false }],
    };
    const { tool, root } = makeList(data);

    expect(root.querySelector('ol')!.className).toBe('govuk-list govuk-list--number govuk-list--spaced');
    expect(root.querySelector('ol ul')!.className).toBe('govuk-list');
    expect(tool.save()).toEqual(data);
  });

  it('indents an item under the one before it on Tab', () => {
    const { tool, press } = makeList({ style: 'bullet', items: ['a', 'b', 'c'] });

    press('b', 'Tab');
    expect(tool.save().items).toEqual([{ content: 'a', items: ['b'] }, 'c']);

    press('c', 'Tab');
    expect(tool.save().items).toEqual([{ content: 'a', items: ['b', 'c'] }]);

    press('c', 'Tab');
    expect(tool.save().items).toEqual([{ content: 'a', items: [{ content: 'b', items: ['c'] }] }]);
  });

  it('leaves the first item alone on Tab', () => {
    const { tool, press } = makeList({ style: 'bullet', items: ['a', 'b'] });
    press('a', 'Tab');
    expect(tool.save().items).toEqual(['a', 'b']);
  });

  it('outdents on Shift+Tab and takes the following items with it', () => {
    const { tool, press } = makeList({
      style: 'bullet',
      items: [{ content: 'a', items: ['b', 'c', 'd'] }, 'e'],
    });

    press('c', 'Tab', true);
    expect(tool.save().items).toEqual([{ content: 'a', items: ['b'] }, { content: 'c', items: ['d'] }, 'e']);
  });

  it('adds an item on Enter and stops Editor.js seeing the key', () => {
    const { tool, root, press } = makeList({ style: 'bullet', items: ['a', 'b'] });
    const seen = vi.fn();
    document.body.addEventListener('keydown', seen);

    const notCancelled = press('a', 'Enter');
    document.body.removeEventListener('keydown', seen);

    expect(notCancelled).toBe(false);
    expect(seen).not.toHaveBeenCalled();
    expect(root.querySelectorAll('li')).toHaveLength(3);
    expect(tool.save().items).toEqual(['a', '', 'b']);
  });

  it('outdents an empty nested item on Enter', () => {
    const { tool, press } = makeList({ style: 'bullet', items: [{ content: 'a', items: ['b', ''] }] });
    press('', 'Enter');
    expect(tool.save().items).toEqual([{ content: 'a', items: ['b'] }, '']);
  });

  it('leaves the list on Enter in an empty last item', () => {
    const { tool, api, press } = makeList({ style: 'bullet', items: ['a', ''] });
    press('', 'Enter');

    expect(tool.save().items).toEqual(['a']);
    expect(api.blocks.insert).toHaveBeenCalledWith(undefined, undefined, undefined, 1, true);
    expect(api.caret.setToBlock).toHaveBeenCalledWith(1);
  });

  it('removes an empty item on Backspace but keeps the last one', () => {
    const { tool, press } = makeList({ style: 'bullet', items: ['a', ''] });
    press('', 'Backspace');
    expect(tool.save().items).toEqual(['a']);

    const only = makeList({ style: 'bullet', items: [''] });
    only.press('', 'Backspace');
    expect(only.tool.save().items).toEqual(['']);
  });

  it('restyles the list that has focus', () => {
    const { tool, item } = makeList({ style: 'bullet', items: [{ content: 'a', items: ['b'] }] });
    const settings = () => tool.renderSettings() as { label: string; isActive?: boolean; onActivate?: () => void }[];

    item('b').dispatchEvent(new FocusEvent('focusin', { bubbles: true }));
    settings().find((s) => s.label === 'Numbered list')!.onActivate!();
    expect(tool.save()).toEqual({ style: 'bullet', items: [{ content: 'a', items: ['b'], style: 'number' }] });

    expect(settings().find((s) => s.label === 'Numbered list')!.isActive).toBe(true);
    settings().find((s) => s.label === 'Extra spacing')!.onActivate!();
    expect(tool.save()).toEqual({
      style: 'bullet',
      items: [{ content: 'a', items: ['b'], style: 'number', spaced: true }],
    });
  });
});
