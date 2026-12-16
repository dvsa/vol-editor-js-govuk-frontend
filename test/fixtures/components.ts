import type { GovukComponentName } from '../../src/govuk-tools.js';

type Block = { type: string; data: Record<string, any> };

const rich =
  'Text <b>b</b> <strong>s</strong> <i>i</i> <em>e</em><br><a href="https://example.com">link</a> ' +
  '<strong class="govuk-tag govuk-tag--green">Tag</strong> <span class="govuk-visually-hidden">hidden</span>';
const richBlocks =
  `<p class="govuk-body">${rich}</p><ul class="govuk-list govuk-list--bullet"><li>one</li></ul>` +
  '<ol class="govuk-list govuk-list--number"><li>two</li></ol>';
const tagColours = ['', 'grey', 'green', 'teal', 'purple', 'magenta', 'red', 'orange', 'yellow'];

export const componentFixtures: Record<GovukComponentName, Block[]> = {
  heading: [
    ...[1, 2, 3, 4, 5, 6].map((level) => ({ type: 'heading', data: { text: rich, level } })),
    ...['xl', 'l', 'm', 's'].map((size) => ({ type: 'heading', data: { text: 'Title', level: 2, size } })),
  ],
  paragraph: ['body-l', 'body', 'body-s'].map((size) => ({ type: 'paragraph', data: { text: rich, size } })),
  list: [
    { type: 'list', data: { style: 'bullet', items: [rich, { content: 'a', items: ['b'], style: 'number' }] } },
    { type: 'list', data: { style: 'number', spaced: true, items: ['a'] } },
    { type: 'list', data: { style: 'plain', items: ['a'] } },
  ],
  'inset-text': [
    { type: 'insetText', data: { html: rich } },
    { type: 'insetText', data: { html: richBlocks } },
  ],
  'warning-text': [{ type: 'warningText', data: { text: rich, iconFallbackText: 'Warning' } }],
  details: [{ type: 'details', data: { summaryText: 'Help', html: richBlocks } }],
  panel: [{ type: 'panel', data: { titleText: 'Done', html: rich } }],
  'notification-banner': [
    { type: 'notificationBanner', data: { type: '', titleText: 'Important', html: richBlocks } },
    {
      type: 'notificationBanner',
      data: {
        type: 'success',
        titleText: 'Success',
        html: '<p class="govuk-notification-banner__heading">Saved <a class="govuk-notification-banner__link" href="/x">view</a></p>',
      },
    },
  ],
  table: [
    {
      type: 'table',
      data: { head: [{ html: 'Date' }, { html: 'Status' }], rows: [[{ html: '1 Jan' }, { html: rich }]] },
    },
  ],
  'summary-list': [
    { type: 'summaryList', data: { rows: [{ key: { text: 'Name' }, value: { html: rich } }] } },
  ],
  accordion: [
    {
      type: 'accordion',
      data: {
        id: 'acc',
        items: [
          { heading: { text: 'One' }, summary: { text: 'Summary' }, content: { html: richBlocks } },
          { heading: { text: 'Two' }, content: { html: 'Plain' } },
        ],
      },
    },
  ],
  tabs: [
    {
      type: 'tabs',
      data: {
        items: [
          { label: 'Past day', id: 'past-day', panel: { html: richBlocks } },
          {
            label: 'Past week',
            id: 'past-week',
            panel: {
              html:
                '<h3 class="govuk-heading-m">Sub</h3><table class="govuk-table"><thead class="govuk-table__head">' +
                '<tr class="govuk-table__row"><th scope="col" class="govuk-table__header">H</th></tr></thead>' +
                '<tbody class="govuk-table__body"><tr class="govuk-table__row"><td class="govuk-table__cell">C</td></tr></tbody></table>',
            },
          },
        ],
      },
    },
  ],
  tag: tagColours.map((colour) => ({
    type: 'tag',
    data: { text: 'Active', classes: colour ? `govuk-tag--${colour}` : '' },
  })),
  button: [
    ...['', 'govuk-button--secondary', 'govuk-button--warning', 'govuk-button--start'].map((classes) => ({
      type: 'button',
      data: { text: 'Go', classes, href: '' },
    })),
    { type: 'button', data: { text: 'Go', classes: 'govuk-button--start', href: '/start' } },
    { type: 'button', data: { text: 'Go', classes: '', href: '/start' } },
  ],
  'section-break': ['xl', 'l', 'm'].flatMap((size) => [
    { type: 'sectionBreak', data: { size, visible: true } },
    { type: 'sectionBreak', data: { size, visible: false } },
  ]),
};
