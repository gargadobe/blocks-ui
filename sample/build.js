import { cp, mkdir, mkdtemp, rm } from 'node:fs/promises';
import path from 'node:path';
import { tmpdir } from 'node:os';
import { fileURLToPath } from 'node:url';
import { buildSite } from '../packages/site/index.js';

export async function buildSample({ outDir, base = '/blocks-ui/sample/', site = { url: 'https://gargadobe.github.io' } }) {
  const root = fileURLToPath(new URL('./', import.meta.url));
  const workspace = await mkdtemp(path.join(tmpdir(), 'blocks-ui-sample-'));
  try {
    for (const directory of ['pages', 'layouts', 'fragments', 'assets', 'styles', 'scripts']) {
      await cp(path.join(root, directory), path.join(workspace, directory), { recursive: true });
    }
    await cp(path.join(root, 'blocks.config.json'), path.join(workspace, 'blocks.config.json'));
    const result = await buildSite({ root: workspace, base, site });
    await mkdir(outDir, { recursive: true });
    await cp(result.outDir, outDir, { recursive: true });
    return result.pages;
  } finally {
    await rm(workspace, { recursive: true, force: true });
  }
}
