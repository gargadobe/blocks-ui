import { readFile, mkdir, writeFile, access } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { catalog } from './catalog.js';

const root = fileURLToPath(new URL('../', import.meta.url));

export function validateDependencies(items) {
  const byName = new Map(items.map((item) => [item.name, item]));
  if (byName.size !== items.length) throw new Error('Duplicate registry item');
  const visiting = new Set();
  const visited = new Set();
  function visit(name) {
    if (!byName.has(name)) throw new Error(`Unknown dependency: ${name}`);
    if (visiting.has(name)) throw new Error(`Circular dependency: ${name}`);
    if (visited.has(name)) return;
    visiting.add(name);
    (byName.get(name).registryDependencies || []).forEach(visit);
    visiting.delete(name);
    visited.add(name);
  }
  items.forEach((item) => visit(item.name));
}

export async function buildRegistry(out = path.join(root, 'dist/r'), base = '/blocks-ui/') {
  const items = [];
  for (const entry of catalog) {
    const prefix = `${entry.folder}/${entry.name}/${entry.name}`;
    const files = [];
    for (const extension of ['html', 'css', 'js']) {
      const source = `${prefix}.${extension}`;
      if (extension === 'js' && entry.folder === 'components') {
        try { await access(path.join(root, source)); } catch { continue; }
      }
      files.push({ path: source, target: source, type: 'registry:file', content: await readFile(path.join(root, source), 'utf8') });
    }
    // Shared tokens are explicit dependencies so copy-and-own installs remain complete.
    items.push({
      $schema: 'https://ui.shadcn.com/schema/registry-item.json',
      name: entry.name, type: entry.type, title: entry.title, description: entry.description,
      registryDependencies: ['foundation'], dependencies: [], files,
      meta: {
        version: '0.1.0', category: entry.category, variants: entry.variants,
        example: files.find((file) => file.path.endsWith('.html')).content,
        compatibility: ['standalone-verified', 'eds-markup-compatible'],
        docs: `${base}${entry.folder}/${entry.name}/`,
        source: `https://github.com/gargadobe/blocks-ui/tree/main/${entry.folder}/${entry.name}`,
      },
    });
  }
  const foundation = {
    $schema: 'https://ui.shadcn.com/schema/registry-item.json', name: 'foundation', type: 'registry:style',
    title: 'Foundation', description: 'Shared design tokens and native primitives.', registryDependencies: [],
    files: await Promise.all(['styles/tokens.css', 'styles/base.css'].map(async (source) => ({
      path: source, target: source, type: 'registry:file', content: await readFile(path.join(root, source), 'utf8'),
    }))),
  };
  items.unshift(foundation);
  validateDependencies(items);
  await mkdir(out, { recursive: true });
  await Promise.all(items.map((item) => writeFile(path.join(out, `${item.name}.json`), JSON.stringify(item, null, 2))));
  const registry = { $schema: 'https://ui.shadcn.com/schema/registry.json', name: 'blocks-ui', homepage: 'https://gargadobe.github.io/blocks-ui/', items };
  await writeFile(path.join(out, 'registry.json'), JSON.stringify(registry, null, 2));
  return items;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) await buildRegistry();
