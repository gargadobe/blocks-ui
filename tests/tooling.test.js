import test from 'node:test';
import assert from 'node:assert/strict';
import { promises as fs } from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import { randomUUID } from 'node:crypto';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { buildSite, parseFrontmatter } from '../packages/site/index.js';
import { createDevServer } from '../packages/site/dev.js';
import { runCLI } from '../packages/cli/index.js';
import { helloHome, helloAbout, helloNav, helloTheme } from '../docs/hello-world.js';

const repository = fileURLToPath(new URL('../', import.meta.url));

async function fixture(t) {
  const root = path.join(repository, `.tooling-fixture-${randomUUID()}`);
  await fs.mkdir(root);
  t.after(() => fs.rm(root, { recursive: true, force: true }));
  return root;
}

async function write(root, file, content) {
  const destination = path.join(root, file);
  await fs.mkdir(path.dirname(destination), { recursive: true });
  await fs.writeFile(destination, typeof content === 'object' && !Buffer.isBuffer(content) ? JSON.stringify(content) : content);
}

const read = (root, file) => fs.readFile(path.join(root, file), 'utf8');
const present = (root, file) => fs.access(path.join(root, file)).then(() => true, () => false);
const cli = (root, args) => runCLI(args, { cwd: root, log: () => {} });

async function registry(root, items) {
  await write(root, 'registry.json', { name: 'test', items: items.map(({ name, type }) => ({ name, type })) });
  for (const item of items) await write(root, `${item.name}.json`, item);
  return root;
}

function item(name, files = [], registryDependencies = []) {
  return { name, type: 'registry:block', registryDependencies, files: files.map(([target, content]) => ({ path: target, target, type: 'registry:file', content })) };
}

test('builds HTML and Markdown routes, layouts, fragments, metadata, assets and deployment base', async (t) => {
  const root = await fixture(t);
  await write(root, 'blocks.config.json', { base: '/project/', site: { url: 'https://example.com', title: 'Default', description: 'Default description' } });
  await write(root, 'layouts/default.html', '<!doctype html><html><head><title>stale</title></head><body>{% include "nav.html" %}<main>{{ content }}</main></body></html>');
  await write(root, 'fragments/nav.html', '<nav><a href="/about/">About</a>{% include "brand.html" %}</nav>');
  await write(root, 'fragments/brand.html', '<a href="{{ base }}">Brand</a>');
  await write(root, 'pages/index.html', '---\ntitle: "Home & welcome"\ndescription: \'A "clear" description\'\nlang: fr\nimage: /assets/share.png\n---\n<h1>{{ title }}</h1><img src="/assets/share.png" alt="Example"><a href="//other.example/path">External</a>');
  await write(root, 'pages/about.html', '---\ntitle: About\n---\n<h1>About</h1>');
  await write(root, 'pages/products/index.md', '---\ntitle: Products\n---\n# Products\n\nA **useful** list.\n\n[About](/about/)\n');
  await write(root, 'pages/products/detail.md', '---\ntitle: Details\nrobots: noindex,follow\n---\n# Details');
  await write(root, 'assets/share.png', Buffer.from([1, 2, 3]));
  await write(root, 'runtime/loader.js', 'export const works = true;\n');
  const result = await buildSite({ root });
  assert.equal(result.pages, 4);
  assert.equal(result.base, '/project/');
  const home = await read(root, 'dist/index.html');
  assert.match(home, /<html lang="fr">/);
  assert.match(home, /<title>Home &amp; welcome<\/title>/);
  assert.doesNotMatch(home, /stale/);
  assert.equal((home.match(/<title>/g) || []).length, 1);
  assert.match(home, /name="description" content="A &quot;clear&quot; description"/);
  assert.match(home, /href="https:\/\/example.com\/project\/"/);
  assert.match(home, /property="og:image" content="https:\/\/example.com\/project\/assets\/share.png"/);
  assert.match(home, /href="\/project\/about\/"/);
  assert.match(home, /href="\/project\/">Brand/);
  assert.match(home, /src="\/project\/assets\/share.png"/);
  assert.match(home, /href="\/\/other.example\/path"/);
  assert.match(await read(root, 'dist/products/index.html'), /<strong>useful<\/strong>/);
  assert.match(await read(root, 'dist/products/index.html'), /href="\/project\/about\/"/);
  const sitemap = await read(root, 'dist/sitemap.xml');
  assert.match(sitemap, /https:\/\/example.com\/project\/products\//);
  assert.doesNotMatch(sitemap, /detail/);
  assert.match(await read(root, 'dist/robots.txt'), /Sitemap: https:\/\/example.com\/project\/sitemap.xml/);
  assert.match(await read(root, 'dist/404.html'), /noindex/);
  assert.equal(await read(root, 'dist/runtime/loader.js'), 'export const works = true;\n');
  assert.deepEqual(await fs.readFile(path.join(root, 'dist/assets/share.png')), Buffer.from([1, 2, 3]));
});

test('rejects route conflicts, traversal, symlinks, fragment cycles and invalid front matter without replacing the last build', async (t) => {
  const root = await fixture(t);
  await write(root, 'pages/index.html', '<main><h1>Original</h1></main>');
  await buildSite({ root });
  const original = await read(root, 'dist/index.html');
  await write(root, 'pages/about.html', '<h1>About</h1>');
  await write(root, 'pages/about/index.md', '# Conflicting route');
  await assert.rejects(buildSite({ root }), /conflict/i);
  assert.equal(await read(root, 'dist/index.html'), original);
  await fs.rm(path.join(root, 'pages/about'), { recursive: true });
  await write(root, 'pages/index.html', '---\nlayout: ../outside\n---\nHello');
  await assert.rejects(buildSite({ root }), /Unsafe/);
  await write(root, 'pages/index.html', '{% include "a.html" %}');
  await write(root, 'fragments/a.html', '{% include "b.html" %}');
  await write(root, 'fragments/b.html', '{% include "a.html" %}');
  await assert.rejects(buildSite({ root }), /cycle/);
  await write(root, 'pages/index.html', '<h1>Safe</h1>');
  await fs.symlink(path.join(root, 'pages/index.html'), path.join(root, 'pages/link.html'));
  await assert.rejects(buildSite({ root }), /Symlink/);
  await fs.rm(path.join(root, 'pages/link.html'));
  await assert.rejects(buildSite({ root, outDir: '../escape' }), /Unsafe/);
  await assert.rejects(buildSite({ root, outDir: 'pages/output' }), /overlap/);
  assert.throws(() => parseFrontmatter('---\ntitle: !js/function unsafe\n---\ntext'), /scalar/);
  assert.throws(() => parseFrontmatter('---\ntitle: one\ntitle: two\n---\ntext'), /Duplicate/);
  assert.throws(() => parseFrontmatter('---\ntitle: unfinished'), /Unclosed/);
  assert.deepEqual(parseFrontmatter('---\n---\nHello'), { data: {}, content: 'Hello' });
  assert.deepEqual(parseFrontmatter('---\ntitle: End\n---'), { data: { title: 'End' }, content: '' });
  assert.equal(await read(root, 'dist/index.html'), original);
});

test('CLI resolves dependencies before writes, supports local dry-run, and requires force for overwrites', async (t) => {
  const root = await fixture(t);
  const source = path.join(root, 'registry');
  await registry(source, [item('helper', [['components/helper.js', 'export const helper = true;']]), item('hero', [['blocks/hero/hero.js', 'export default () => {};']], ['helper'])]);
  const options = ['add', 'hero', '--registry', source];
  const dry = await cli(root, [...options, '--dry-run']);
  assert.deepEqual(dry.items, ['helper', 'hero']);
  assert.equal(await present(root, 'blocks'), false);
  await cli(root, options);
  assert.match(await read(root, 'components/helper.js'), /helper/);
  await write(root, 'blocks/hero/hero.js', 'customized');
  await assert.rejects(cli(root, options), /already exists/);
  assert.equal(await read(root, 'blocks/hero/hero.js'), 'customized');
  await cli(root, [...options, '--force']);
  assert.match(await read(root, 'blocks/hero/hero.js'), /export default/);
});

test('CLI validates all files and dependencies atomically, rejecting traversal, symlinks, cycles, and duplicate conflicts', async (t) => {
  const root = await fixture(t);
  const source = path.join(root, 'registry');
  const run = () => cli(root, ['add', 'bad', '--registry', source, '--force']);
  await registry(source, [item('safe', [['components/safe.js', 'safe']]), item('bad', [['blocks/bad.js', 'safe'], ['../outside.js', 'unsafe']], ['safe'])]);
  await assert.rejects(run(), /Unsafe/);
  assert.equal(await present(root, 'components'), false);
  assert.equal(await present(root, 'blocks'), false);
  await registry(source, [item('bad', [['blocks/bad.js', 'one'], ['blocks/bad.js', 'two']])]);
  await assert.rejects(run(), /Conflicting duplicate/);
  await registry(source, [item('bad', [], ['other']), item('other', [], ['bad'])]);
  await assert.rejects(run(), /cycle/);
  await registry(source, [item('bad', [['blocks/bad.js', 'bad']], ['missing'])]);
  await assert.rejects(run(), /Unknown/);
  await write(root, 'outside/keep.js', 'unchanged');
  await fs.symlink(path.join(root, 'outside'), path.join(root, 'blocks'));
  await registry(source, [item('bad', [['blocks/keep.js', 'overwrite']])]);
  await assert.rejects(run(), /Symlink/);
  assert.equal(await read(root, 'outside/keep.js'), 'unchanged');
  await assert.rejects(cli(root, ['add', 'bad', '--registry', 'file:///etc']), /HTTP/);
  await assert.rejects(cli(root, ['add', '../bad', '--registry', source]), /Unsafe/);
});

test('CLI supports HTTP registries and inline shadcn items, but does not follow redirects', async (t) => {
  const root = await fixture(t);
  const dependency = item('tokens', [['styles/tokens.css', ':root { --primary: black; }']]);
  const main = item('hero', [['blocks/hero/hero.js', 'export default () => {};']], ['tokens']);
  const requests = [];
  const server = http.createServer((request, response) => {
    requests.push(request.url);
    if (request.url === '/redirect/registry.json') { response.writeHead(302, { Location: '/r/registry.json' }); response.end(); return; }
    const body = request.url === '/r/registry.json' ? { items: [dependency, { name: 'hero', type: main.type }] }
      : request.url === '/r/hero.json' ? main : null;
    response.writeHead(body ? 200 : 404, { 'Content-Type': 'application/json' });
    response.end(JSON.stringify(body));
  });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  t.after(() => new Promise((resolve) => server.close(resolve)));
  const url = `http://127.0.0.1:${server.address().port}`;
  await cli(root, ['add', 'hero', '--registry', `${url}/r`, '--dry-run']);
  assert.deepEqual(requests, ['/r/registry.json', '/r/hero.json']);
  assert.equal(await present(root, 'styles'), false);
  await cli(root, ['add', 'hero', '--registry', `${url}/r`]);
  assert.match(await read(root, 'styles/tokens.css'), /--primary/);
  await assert.rejects(cli(root, ['add', 'hero', '--registry', `${url}/redirect`]), /fetch failed/);
});

test('CLI safely creates all portable templates and nested pages from an absolute CLI path', async (t) => {
  const root = await fixture(t);
  for (const [template, count] of [['hello-world', 1], ['saas', 5], ['portfolio', 5], ['blog', 4], ['documentation', 4]]) {
    await cli(root, ['create', template, '--template', template]);
    const project = path.join(root, template);
    const result = await buildSite({ root: project });
    assert.equal(result.pages, count);
    const manifest = JSON.parse(await read(project, 'package.json'));
    assert.equal(manifest.scripts.build, 'node .blocks/site/index.js');
    assert.equal(await read(project, 'runtime/loader.js'), await read(repository, 'runtime/loader.js'));
    assert.equal(await present(project, '.blocks/site/dev.js'), true);
  }
  const project = path.join(root, 'saas');
  await new Promise((resolve, reject) => {
    const child = spawn(process.execPath, [path.join(repository, 'packages/cli/index.js'), 'page', 'create', 'products/enterprise'], { cwd: project, stdio: 'pipe' });
    let errors = '';
    child.stderr.on('data', (data) => { errors += data; });
    child.once('error', reject);
    child.once('exit', (code) => code === 0 ? resolve() : reject(new Error(errors)));
  });
  assert.match(await read(project, 'pages/products/enterprise.html'), /title: "enterprise"/);
  await assert.rejects(cli(project, ['page', 'create', '../outside']), /Unsafe/);
  await assert.rejects(cli(project, ['page', 'create', 'about/index']), /already exists/);
  await assert.rejects(cli(root, ['create', '../outside']), /Unsafe/);
  await assert.rejects(cli(root, ['create', 'saas']), /not empty/);
  const aem = path.join(root, 'aem');
  await fs.mkdir(aem);
  await cli(aem, ['init', '--target', 'aem']);
  assert.equal(await present(aem, 'blocks/hero/hero.js'), true);
  assert.equal(await present(aem, 'runtime/loader.js'), false);
});

test('Hello World tutorial grows a minimal starter into a portable two-page website', async (t) => {
  const root = await fixture(t);
  await cli(root, ['create', 'my-first-site', '--template', 'hello-world']);
  const project = path.join(root, 'my-first-site');
  const initial = await buildSite({ root: project });
  assert.equal(initial.pages, 1);
  assert.match(await read(project, 'dist/index.html'), /Hello, world!/);
  assert.doesNotMatch(await read(project, 'dist/index.html'), /href="\/about\/"/);
  await write(project, 'pages/index.html', helloHome.replace('Hello, world!', 'Hello, Ada!'));
  await write(project, 'pages/about.html', helloAbout);
  await write(project, 'fragments/nav.html', helloNav);
  await write(project, 'styles/site.css', `${await read(project, 'styles/site.css')}\n${helloTheme}`);
  const config = JSON.parse(await read(project, 'blocks.config.json'));
  config.site.url = 'https://learner.github.io';
  await write(project, 'blocks.config.json', config);
  const dev = await createDevServer({ root: project, port: 0 });
  try {
    const home = await (await fetch(dev.url)).text();
    assert.match(home, /Hello, Ada!/);
    assert.match(home, /class="accordion bordered"/);
    assert.match(home, /href="\/about\/"/);
    const about = await fetch(`${dev.url}/about/`);
    assert.equal(about.status, 200);
    assert.match(await about.text(), /About this site/);
  } finally { await dev.close(); }
  const result = await buildSite({ root: project, base: '/my-first-site/' });
  assert.equal(result.pages, 2);
  const home = await read(project, 'dist/index.html');
  assert.match(home, /href="\/my-first-site\/about\/"/);
  assert.match(home, /src="\/my-first-site\/scripts\/blocks.js"/);
  assert.match(home, /href="https:\/\/learner.github.io\/my-first-site\/"/);
  assert.match(await read(project, 'dist/about/index.html'), /href="\/my-first-site\/">Back home/);
  assert.equal(await read(project, 'dist/blocks/accordion/accordion.js'), await read(repository, 'blocks/accordion/accordion.js'));
  assert.match(await read(project, '.gitignore'), /node_modules\/[\s\S]*dist\//);
});

test('development server builds initially, serves assets/404, blocks traversal/symlinks and reloads after edits', async (t) => {
  const root = await fixture(t);
  await write(root, 'pages/index.html', '<main><h1>Initial page</h1></main>');
  await write(root, 'pages/about.html', '<main><h1>About</h1></main>');
  await write(root, 'pages/404.html', '<main><h1>Custom missing page</h1></main>');
  await write(root, 'blocks.config.json', { base: '/preview' });
  await write(root, 'styles/test.css', 'body { color: red; }');
  const dev = await createDevServer({ root, port: 0 });
  t.after(() => dev.close());
  const baseURL = `${dev.url}/preview`;
  const page = await fetch(`${baseURL}/`);
  assert.equal(page.status, 200);
  assert.match(await page.text(), /Initial page[\s\S]*EventSource/);
  const about = await fetch(`${baseURL}/about/`);
  assert.equal(about.status, 200);
  assert.match(await about.text(), /About/);
  const missing = await fetch(`${baseURL}/missing/`);
  assert.equal(missing.status, 404);
  assert.match(await missing.text(), /Custom missing page/);
  const asset = await fetch(`${baseURL}/styles/test.css`);
  assert.equal(asset.headers.get('content-type'), 'text/css; charset=utf-8');
  const rawStatus = (urlPath) => new Promise((resolve, reject) => {
    http.get(dev.url, { path: urlPath }, (response) => { response.resume(); resolve(response.statusCode); }).on('error', reject);
  });
  assert.equal(await rawStatus('/%2e%2e/package.json'), 403);
  await write(root, 'private.txt', 'private');
  await fs.symlink(path.join(root, 'private.txt'), path.join(root, 'dist/leak.txt'));
  assert.equal((await fetch(`${baseURL}/leak.txt`)).status, 403);
  const controller = new AbortController();
  const events = await fetch(`${dev.url}/__blocks_events`, { signal: controller.signal });
  const reader = events.body.getReader();
  await reader.read();
  await write(root, 'pages/index.html', '<main><h1>Updated page</h1></main>');
  const timeout = setTimeout(() => controller.abort(), 5000);
  try {
    const message = await reader.read();
    assert.match(new TextDecoder().decode(message.value), /reload/);
    assert.match(await (await fetch(`${baseURL}/`)).text(), /Updated page/);
  } finally { clearTimeout(timeout); controller.abort(); }
});

test('repository dev runs its documentation build at the local root instead of expecting a pages directory', async (t) => {
  const root = await fixture(t);
  await write(root, 'package.json', { type: 'module' });
  await write(root, 'packages/site/index.js', 'export {};\n');
  await write(root, 'scripts/build.js', `import { mkdir, writeFile } from 'node:fs/promises';\nawait mkdir('dist', { recursive: true });\nawait writeFile('dist/index.html', '<!doctype html><html><body><main>Documentation build</main><p>base:' + process.env.BASE_PATH + '</p></body></html>');\n`);
  const previous = process.env.BASE_PATH;
  delete process.env.BASE_PATH;
  let dev;
  try { dev = await createDevServer({ root, port: 0 }); } finally {
    if (previous !== undefined) process.env.BASE_PATH = previous;
  }
  try {
    const response = await fetch(dev.url);
    assert.equal(response.status, 200);
    assert.match(await response.text(), /Documentation build[\s\S]*base:<\/p>/);
    assert.equal(await present(root, 'pages'), false);
  } finally { await dev.close(); }
});
