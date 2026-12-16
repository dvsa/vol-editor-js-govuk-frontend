// @vitest-environment jsdom
import { describe, it, expect } from 'vitest';
import { GovukHeading } from '../src/tools/heading.js';
import type { HeadingConfig, HeadingData } from '../src/tools/heading.js';

type Setting = { label: string; isActive?: boolean; onActivate?: () => void };

function makeHeading(data: Partial<HeadingData>, config: HeadingConfig = {}) {
  const tool = new GovukHeading({ data, api: {}, block: {}, config, readOnly: false } as any);
  const root = tool.render();
  const settings = () => tool.renderSettings() as Setting[];
  const choose = (label: string) => settings().find((s) => s.label === label)!.onActivate!();
  const active = () => settings().filter((s) => s.isActive).map((s) => s.label);

  return { tool, root, choose, active };
}

describe('GovukHeading', () => {
  it('uses the size for its level unless one is set', () => {
    const plain = makeHeading({ text: 'Title', level: 2 });
    expect(plain.root.querySelector('h2')!.className).toBe('govuk-heading-l');
    expect(plain.tool.save()).toEqual({ text: 'Title', level: 2 });
    expect(plain.active()).toEqual(['Heading 2', 'Large text']);

    const sized = makeHeading({ text: 'Title', level: 2, size: 'm' });
    expect(sized.root.querySelector('h2')!.className).toBe('govuk-heading-m');
    expect(sized.tool.save()).toEqual({ text: 'Title', level: 2, size: 'm' });
    expect(sized.active()).toEqual(['Heading 2', 'Medium text']);
  });

  it('changes size without changing level and drops a size that matches the level', () => {
    const { tool, root, choose } = makeHeading({ text: 'Title', level: 2 });

    choose('Small text');
    expect(root.querySelector('h2')!.className).toBe('govuk-heading-s');
    expect(tool.save()).toEqual({ text: 'Title', level: 2, size: 's' });

    choose('Large text');
    expect(tool.save()).toEqual({ text: 'Title', level: 2 });
  });

  it('goes back to the size for the level when the level changes', () => {
    const { tool, root, choose } = makeHeading({ text: 'Title', level: 2, size: 's' });

    choose('Heading 3');
    expect(root.querySelector('h3')!.className).toBe('govuk-heading-m');
    expect(tool.save()).toEqual({ text: 'Title', level: 3 });
  });

  it('takes its sizes from config when the host sets a scale', () => {
    const config: HeadingConfig = { sizes: { 1: 'l', 2: 'm', 3: 's' } };
    const { tool, root, choose } = makeHeading({}, config);

    expect(root.querySelector('h2')!.classList.contains('govuk-heading-m')).toBe(true);

    choose('Heading 3');
    expect(root.querySelector('h3')!.classList.contains('govuk-heading-s')).toBe(true);

    choose('Heading 1');
    expect(root.querySelector('h1')!.classList.contains('govuk-heading-l')).toBe(true);
    expect(tool.save()).toEqual({ text: '', level: 1, size: 'l' });
  });

  it('does not apply the configured scale to a saved heading', () => {
    const { root, tool } = makeHeading({ text: 'Title', level: 2 }, { sizes: { 2: 'm' } });

    expect(root.querySelector('h2')!.className).toBe('govuk-heading-l');
    expect(tool.save()).toEqual({ text: 'Title', level: 2 });
  });

  it('ignores a size it does not know and does not save it', () => {
    const { root, tool } = makeHeading({ text: 'Title', level: 3, size: 'huge" onclick="x' as any });

    expect(root.querySelector('h3')!.className).toBe('govuk-heading-m');
    expect(tool.save()).toEqual({ text: 'Title', level: 3 });
  });

  it('gives a block converted to a heading the configured level and size', () => {
    const convert = GovukHeading.conversionConfig.import;

    expect(convert('Title')).toEqual({ text: 'Title', level: 2 });
    expect(convert('Title', { defaultLevel: 3, sizes: { 3: 's' } })).toEqual({ text: 'Title', level: 3, size: 's' });
  });
});
