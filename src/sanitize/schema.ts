import type { GovukComponentName } from '../govuk-tools.js';

export type AttributeRule = true | string[];
export type ElementRules = Record<string, AttributeRule>;
export type SanitizeSchema = Record<string, ElementRules>;

const TAG_CLASSES = [
  'govuk-tag',
  ...['grey', 'green', 'teal', 'purple', 'magenta', 'red', 'orange', 'yellow'].map((c) => `govuk-tag--${c}`),
];
const LIST_CLASSES = ['govuk-list', 'govuk-list--bullet', 'govuk-list--number', 'govuk-list--spaced'];
const BODY_CLASSES = ['govuk-body', 'govuk-body-l', 'govuk-body-s'];
const HEADING_CLASSES = ['govuk-heading-xl', 'govuk-heading-l', 'govuk-heading-m', 'govuk-heading-s'];

const INLINE: SanitizeSchema = {
  a: { href: true, class: ['govuk-link'] },
  b: {},
  i: {},
  em: {},
  br: {},
  strong: { class: TAG_CLASSES },
  span: { class: ['govuk-visually-hidden'] },
};

const BLOCKS: SanitizeSchema = {
  p: { class: BODY_CLASSES },
  ul: { class: LIST_CLASSES },
  ol: { class: LIST_CLASSES },
  li: {},
};

const TABLE: SanitizeSchema = {
  table: { class: ['govuk-table'] },
  thead: { class: ['govuk-table__head'] },
  tbody: { class: ['govuk-table__body'] },
  tr: { class: ['govuk-table__row'] },
  th: { class: ['govuk-table__header'], scope: ['col', 'row'] },
  td: { class: ['govuk-table__cell'] },
};

function merge(...schemas: SanitizeSchema[]): SanitizeSchema {
  const out: SanitizeSchema = {};
  for (const schema of schemas) {
    for (const [tag, attrs] of Object.entries(schema)) {
      const target = (out[tag] ??= {});
      for (const [attr, rule] of Object.entries(attrs)) {
        const existing = target[attr];
        if (rule === true || existing === true) {
          target[attr] = true;
        } else {
          target[attr] = Array.from(new Set([...(existing ?? []), ...rule]));
        }
      }
    }
  }
  return out;
}

const COMPONENTS: Record<GovukComponentName, SanitizeSchema> = {
  heading: merge(INLINE, {
    h1: { class: HEADING_CLASSES },
    h2: { class: HEADING_CLASSES },
    h3: { class: HEADING_CLASSES },
    h4: { class: HEADING_CLASSES },
    h5: { class: HEADING_CLASSES },
    h6: { class: HEADING_CLASSES },
  }),
  paragraph: merge(INLINE, { p: { class: BODY_CLASSES } }),
  list: merge(INLINE, { ul: { class: LIST_CLASSES }, ol: { class: LIST_CLASSES }, li: {} }),
  'inset-text': merge(INLINE, BLOCKS, { div: { class: ['govuk-inset-text'] } }),
  'warning-text': merge(INLINE, {
    div: { class: ['govuk-warning-text'] },
    span: { class: ['govuk-warning-text__icon'], 'aria-hidden': ['true'] },
    strong: { class: ['govuk-warning-text__text'] },
  }),
  details: merge(INLINE, BLOCKS, {
    details: { class: ['govuk-details'] },
    summary: { class: ['govuk-details__summary'] },
    span: { class: ['govuk-details__summary-text'] },
    div: { class: ['govuk-details__text'] },
  }),
  panel: merge(INLINE, {
    div: { class: ['govuk-panel', 'govuk-panel--confirmation', 'govuk-panel__body'] },
    h1: { class: ['govuk-panel__title'] },
  }),
  'notification-banner': merge(INLINE, BLOCKS, {
    div: {
      class: [
        'govuk-notification-banner',
        'govuk-notification-banner--success',
        'govuk-notification-banner__header',
        'govuk-notification-banner__content',
      ],
      role: ['region', 'alert'],
      'aria-labelledby': true,
      'data-module': ['govuk-notification-banner'],
    },
    h2: { class: ['govuk-notification-banner__title'], id: true },
    p: { class: ['govuk-notification-banner__heading'] },
    a: { class: ['govuk-notification-banner__link'] },
  }),
  table: merge(INLINE, TABLE),
  'summary-list': merge(INLINE, {
    dl: { class: ['govuk-summary-list'] },
    div: { class: ['govuk-summary-list__row'] },
    dt: { class: ['govuk-summary-list__key'] },
    dd: { class: ['govuk-summary-list__value'] },
  }),
  accordion: merge(INLINE, BLOCKS, {
    div: {
      class: [
        'govuk-accordion',
        'govuk-accordion__section',
        'govuk-accordion__section-header',
        'govuk-accordion__section-summary',
        'govuk-accordion__section-content',
        'govuk-body',
      ],
      'data-module': ['govuk-accordion'],
      id: true,
    },
    h2: { class: ['govuk-accordion__section-heading'] },
    span: { class: ['govuk-accordion__section-button'], id: true },
  }),
  tabs: merge(INLINE, BLOCKS, TABLE, {
    div: {
      class: ['govuk-tabs', 'govuk-tabs__panel', 'govuk-tabs__panel--hidden'],
      'data-module': ['govuk-tabs'],
      id: true,
    },
    h2: { class: ['govuk-tabs__title', ...HEADING_CLASSES] },
    h3: { class: HEADING_CLASSES },
    ul: { class: ['govuk-tabs__list'] },
    li: { class: ['govuk-tabs__list-item', 'govuk-tabs__list-item--selected'] },
    a: { class: ['govuk-tabs__tab'] },
  }),
  tag: { strong: { class: TAG_CLASSES } },
  button: {
    button: {
      class: ['govuk-button', 'govuk-button--secondary', 'govuk-button--warning', 'govuk-button--start'],
      type: ['submit'],
      'data-module': ['govuk-button'],
    },
    a: {
      class: ['govuk-button', 'govuk-button--secondary', 'govuk-button--warning', 'govuk-button--start'],
      href: true,
      role: ['button'],
      draggable: ['false'],
      'data-module': ['govuk-button'],
    },
  },
  'section-break': {
    hr: {
      class: [
        'govuk-section-break',
        'govuk-section-break--xl',
        'govuk-section-break--l',
        'govuk-section-break--m',
        'govuk-section-break--visible',
      ],
    },
  },
};

export function sanitizeSchema(components?: GovukComponentName[]): SanitizeSchema {
  const names = components ?? (Object.keys(COMPONENTS) as GovukComponentName[]);
  return merge(...names.map((name) => COMPONENTS[name] ?? {}));
}
