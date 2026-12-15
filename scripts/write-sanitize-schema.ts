import { readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { ALL_COMPONENTS } from '../src/govuk-tools.js';
import { sanitizeSchema } from '../src/sanitize/schema.js';
import { renderToHtml } from '../src/export/html-renderer.js';
import { componentFixtures } from '../test/fixtures/components.js';

const root = resolve(import.meta.dirname, '..');
const pkg = JSON.parse(readFileSync(resolve(root, 'package.json'), 'utf-8'));

const components = Object.fromEntries(ALL_COMPONENTS.map((name) => [name, sanitizeSchema([name])]));

writeFileSync(
  resolve(root, 'dist/sanitize-schema.json'),
  JSON.stringify({ pluginVersion: pkg.version, components }, null, 2) + '\n'
);

writeFileSync(
  resolve(root, 'dist/sanitize-fixture.html'),
  renderToHtml({ blocks: Object.values(componentFixtures).flat() } as any) + '\n'
);
