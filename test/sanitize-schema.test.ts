// @vitest-environment jsdom
import { describe, it, expect } from 'vitest';
import { renderToHtml } from '../src/export/html-renderer.js';
import { sanitizeSchema } from '../src/sanitize/schema.js';
import type { GovukComponentName } from '../src/govuk-tools.js';
import { componentFixtures } from './fixtures/components.js';

function violations(html: string, schema: ReturnType<typeof sanitizeSchema>): string[] {
  const body = new DOMParser().parseFromString(html, 'text/html').body;
  const found: string[] = [];

  for (const el of Array.from(body.querySelectorAll('*'))) {
    const tag = el.tagName.toLowerCase();
    const rules = schema[tag];
    if (!rules) {
      found.push(`<${tag}>`);
      continue;
    }
    for (const attr of Array.from(el.attributes)) {
      const rule = rules[attr.name];
      const values = attr.name === 'class' ? attr.value.split(/\s+/).filter(Boolean) : [attr.value];
      for (const value of values) {
        if (rule !== true && !rule?.includes(value)) found.push(`<${tag} ${attr.name}="${value}">`);
      }
    }
  }
  return found;
}

describe('sanitizeSchema', () => {
  const names = Object.keys(componentFixtures) as GovukComponentName[];

  it.each(names)('allows everything %s renders', (name) => {
    const html = renderToHtml({ blocks: componentFixtures[name] } as any);
    expect(html).not.toBe('');
    expect(violations(html, sanitizeSchema([name]))).toEqual([]);
  });

  it('only allows what the chosen components need', () => {
    const schema = sanitizeSchema(['heading', 'paragraph']);

    expect(Object.keys(schema).sort()).toEqual(
      ['a', 'b', 'br', 'em', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'i', 'p', 'span', 'strong'].sort()
    );
    expect(schema.p.class).toEqual(['govuk-body', 'govuk-body-l', 'govuk-body-s']);
    expect(schema.a.href).toBe(true);
  });

  it('merges rules when components share an element', () => {
    const schema = sanitizeSchema(['paragraph', 'warning-text']);

    expect(schema.span.class).toEqual(['govuk-visually-hidden', 'govuk-warning-text__icon']);
    expect(schema.span['aria-hidden']).toEqual(['true']);
  });

  it('covers every component by default', () => {
    expect(sanitizeSchema()).toEqual(sanitizeSchema(names));
  });
});
