import { GovukBlockTool } from '../base/govuk-block-tool.js';
import type { GovukMenuConfig } from '../base/govuk-block-tool.js';
import { icons } from '../icons/index.js';

export const HEADING_SIZE_MAP: Record<number, string> = {
  1: 'govuk-heading-xl',
  2: 'govuk-heading-l',
  3: 'govuk-heading-m',
  4: 'govuk-heading-s',
};

export type HeadingSize = 'xl' | 'l' | 'm' | 's';

const HEADING_SIZES: { size: HeadingSize; label: string }[] = [
  { size: 'xl', label: 'Extra large' },
  { size: 'l', label: 'Large' },
  { size: 'm', label: 'Medium' },
  { size: 's', label: 'Small' },
];

export function headingClass(level: unknown, size?: unknown): string {
  if (HEADING_SIZES.some((option) => option.size === size)) return `govuk-heading-${size}`;
  return HEADING_SIZE_MAP[level as number] ?? 'govuk-heading-l';
}

export function headingSize(level: number, size?: unknown): HeadingSize | undefined {
  const cls = headingClass(level, size);
  return cls === headingClass(level) ? undefined : (cls.replace('govuk-heading-', '') as HeadingSize);
}

export interface HeadingData {
  text: string;
  level: number;
  size?: HeadingSize;
}

export interface HeadingConfig {
  levels?: number[];
  defaultLevel?: number;
  sizes?: Record<number, HeadingSize>;
  [key: string]: unknown;
}

function sized(data: HeadingData, size: unknown, config: HeadingConfig): HeadingData {
  const { size: _previous, ...rest } = data;
  const chosen = headingSize(data.level, size ?? config.sizes?.[data.level]);
  return chosen ? { ...rest, size: chosen } : rest;
}

export class GovukHeading extends GovukBlockTool<HeadingData, HeadingConfig> {
  private headingEl!: HTMLElement;

  static get toolbox() {
    return { title: 'Heading', icon: icons.heading };
  }

  static get conversionConfig() {
    return {
      export: (data: HeadingData) => data.text,
      import: (text: string, config: HeadingConfig = {}) =>
        sized({ text, level: config.defaultLevel ?? 2 }, undefined, config),
    };
  }

  static get sanitize() {
    return { text: { br: true } };
  }

  get defaultData(): HeadingData {
    return sized({ text: '', level: this.config.defaultLevel ?? 2 }, undefined, this.config);
  }

  private get levels(): number[] {
    return this.config.levels ?? [1, 2, 3, 4];
  }

  private get sizeClass(): string {
    return headingClass(this.data.level, this.data.size);
  }

  renderEdit(): HTMLElement {
    const tag = `h${this.data.level}` as keyof HTMLElementTagNameMap;
    this.headingEl = document.createElement(tag);
    this.headingEl.className = this.sizeClass;
    this.headingEl.innerHTML = this.data.text;

    this.makeEditable(this.headingEl, { placeholder: 'Heading' });

    return this.headingEl;
  }

  extractData(): HeadingData {
    const data: HeadingData = { text: this.getEditableHtml(this.headingEl), level: this.data.level };
    const size = headingSize(data.level, this.data.size);
    return size ? { ...data, size } : data;
  }

  validate(data: HeadingData): boolean {
    return this.hasText(data.text);
  }

  renderSettings(): GovukMenuConfig {
    return [
      ...this.levels.map((level) => ({
        icon: icons.heading,
        label: `Heading ${level}`,
        isActive: this.data.level === level,
        closeOnActivate: true,
        onActivate: () => {
          this.data = sized({ ...this.extractData(), level }, undefined, this.config);
          this.rerender();
        },
      })),
      ...HEADING_SIZES.map(({ size, label }) => ({
        icon: icons.heading,
        label: `${label} text`,
        isActive: this.sizeClass === `govuk-heading-${size}`,
        closeOnActivate: true,
        onActivate: () => {
          this.data = sized(this.extractData(), size, this.config);
          this.rerender();
        },
      })),
    ];
  }

}
