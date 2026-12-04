#!/usr/bin/env node
import { promises as fs } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { randomUUID } from 'node:crypto';
import { assertSafePath, exists, listFiles, safeRelative } from '../site/index.js';

const repository = fileURLToPath(new URL('../../', import.meta.url));
const remoteRegistry = 'https://gargadobe.github.io/blocks-ui/r';
const targets = new Set(['standalone', 'aem']);
const templateNames = new Set(['hello-world', 'saas', 'portfolio', 'blog', 'documentation']);

function options(args) {
  const flags = {};
  const positional = [];
  for (let index = 0; index < args.length; index += 1) {
    const arg = args[index];
    if (!arg.startsWith('--')) { positional.push(arg); continue; }
    const key = arg.slice(2);
    if (['force', 'dry-run'].includes(key)) flags[key] = true;
    else if (['target', 'registry', 'template'].includes(key)) {
      if (!args[index + 1] || args[index + 1].startsWith('--')) throw new Error(`Missing value for ${arg}`);
      flags[key] = args[++index];
    } else throw new Error(`Unknown option: ${arg}`);
  }
  if (flags.target && !targets.has(flags.target)) throw new Error('Target must be standalone or aem');
  return { flags, positional };
}

function addFile(files, name, content) {
  safeRelative(name);
  if (typeof content !== 'string' && !Buffer.isBuffer(content)) throw new Error(`Missing content for ${name}`);
  for (const [other, previous] of files) {
    if (other === name) {
      if (!Buffer.from(previous).equals(Buffer.from(content))) throw new Error(`Conflicting duplicate file: ${name}`);
      return;
    }
    const left = other.toLowerCase();
    const right = name.toLowerCase();
    if (left === right || left.startsWith(`${right}/`) || right.startsWith(`${left}/`)) throw new Error(`Conflicting file paths: ${name} and ${other}`);
  }
  files.set(name, content);
}

async function copySource(files, source, destination = source) {
  const directory = await assertSafePath(repository, source);
  if (!await exists(directory)) return;
  for (const file of await listFiles(directory)) addFile(files, destination ? `${destination}/${file}` : file, await fs.readFile(path.join(directory, file)));
}

async function installFiles(root, files, { force = false, dryRun = false } = {}) {
  // Validate the entire plan, including all existing ancestors, before staging any writes.
  for (const [name] of files) {
    const destination = await assertSafePath(root, name);
    const parts = name.split('/');
    for (let index = 1; index < parts.length; index += 1) {
      const ancestor = path.join(root, ...parts.slice(0, index));
      if (await exists(ancestor) && !(await fs.stat(ancestor)).isDirectory()) throw new Error(`Not a directory: ${ancestor}`);
    }
    if (await exists(destination)) {
      if (!(await fs.stat(destination)).isFile()) throw new Error(`Not a file: ${name}`);
      if (!force) throw new Error(`File already exists: ${name}. Use --force to overwrite.`);
    }
  }
  if (dryRun) return;
  await fs.mkdir(root, { recursive: true });
  const stage = path.join(root, `.blocks-stage-${randomUUID()}`);
  const committed = [];
  const createdDirectories = [];
  await fs.mkdir(stage);
  try {
    let index = 0;
    for (const content of files.values()) {
      await fs.writeFile(path.join(stage, `${index++}`), content, { flag: 'wx' });
    }
    index = 0;
    for (const [name] of files) {
      const destination = await assertSafePath(root, name);
      let directory = path.dirname(destination);
      const missing = [];
      while (directory !== root && !await exists(directory)) { missing.unshift(directory); directory = path.dirname(directory); }
      for (const item of missing) { await fs.mkdir(item); createdDirectories.push(item); }
      const backup = path.join(stage, `backup-${index}`);
      const hadOriginal = await exists(destination);
      if (hadOriginal) {
        if (!force) throw new Error(`File appeared during installation: ${name}`);
        await fs.rename(destination, backup);
      }
      committed.push({ destination, backup, hadOriginal });
      // link() is exclusive: a concurrently created destination is never silently replaced.
      await fs.link(path.join(stage, `${index++}`), destination);
    }
  } catch (error) {
    for (const item of committed.reverse()) {
      await fs.rm(item.destination, { force: true });
      if (item.hadOriginal) await fs.rename(item.backup, item.destination);
    }
    for (const directory of createdDirectories.reverse()) await fs.rmdir(directory).catch(() => {});
    throw error;
  } finally { await fs.rm(stage, { recursive: true, force: true }); }
}

async function readJSON(file) {
  try { return JSON.parse(await fs.readFile(file, 'utf8')); } catch (error) {
    throw new Error(`Cannot read JSON ${file}: ${error.message}`);
  }
}

async function defaultRegistry() {
  for (const candidate of ['dist/r', 'registry-built', 'registry/dist', 'r']) {
    const directory = await assertSafePath(repository, candidate);
    if (await exists(path.join(directory, 'registry.json'))) return directory;
  }
  return remoteRegistry;
}

async function registryReader(location) {
  if (/^[a-z][a-z0-9+.-]*:/i.test(location)) {
    const url = new URL(location);
    if (!['https:', 'http:'].includes(url.protocol) || url.username || url.password || url.search || url.hash) throw new Error('Registry must be an HTTP(S) URL without credentials, query, or fragment');
    const base = `${url.href.replace(/\/$/, '')}/`;
    return async (name) => {
      safeRelative(name);
      const response = await fetch(new URL(name, base), { redirect: 'error', signal: AbortSignal.timeout(15000) });
      if (!response.ok) throw new Error(`Registry request failed: ${response.status} ${name}`);
      const chunks = [];
      let size = 0;
      for await (const chunk of response.body) {
        size += chunk.length;
        if (size > 10 * 1024 * 1024) throw new Error('Registry item exceeds 10 MB');
        chunks.push(chunk);
      }
      return JSON.parse(Buffer.concat(chunks).toString('utf8'));
    };
  }
  const root = path.resolve(location);
  return async (name) => readJSON(await assertSafePath(root, name));
}

async function registryPlan(name, location, target) {
  const read = await registryReader(location);
  const index = await read('registry.json');
  if (!Array.isArray(index.items)) throw new Error('Invalid registry: expected items array');
  const files = new Map();
  const visiting = new Set();
  const installed = new Set();
  const npm = new Set();
  const resolveName = (requested) => {
    if (!/^[a-z0-9][a-z0-9/-]*$/i.test(requested)) throw new Error(`Unsafe registry item: ${requested}`);
    safeRelative(requested);
    return index.items.find((item) => item.name === requested)
      || index.items.find((item) => item.name === requested.replaceAll('/', '-'));
  };
  const visit = async (requested) => {
    const entry = resolveName(requested);
    if (!entry || typeof entry.name !== 'string') throw new Error(`Unknown registry item: ${requested}`);
    safeRelative(entry.name);
    if (visiting.has(entry.name)) throw new Error(`Registry dependency cycle: ${[...visiting, entry.name].join(' -> ')}`);
    if (installed.has(entry.name)) return;
    visiting.add(entry.name);
    const item = Array.isArray(entry.files) && entry.files.every((file) => typeof file.content === 'string') ? entry : await read(`${entry.name}.json`);
    if (item.name !== entry.name || typeof item.type !== 'string' || !item.type.startsWith('registry:') || !Array.isArray(item.files)) throw new Error(`Invalid registry item: ${entry.name}`);
    if (item.meta?.targets && (!Array.isArray(item.meta.targets) || !item.meta.targets.includes(target))) throw new Error(`${entry.name} does not support target ${target}`);
    if (item.registryDependencies !== undefined && !Array.isArray(item.registryDependencies)) throw new Error(`Invalid dependencies: ${entry.name}`);
    if (item.dependencies !== undefined && !Array.isArray(item.dependencies)) throw new Error(`Invalid npm dependencies: ${entry.name}`);
    for (const dependency of item.registryDependencies || []) {
      if (typeof dependency !== 'string') throw new Error(`Invalid registry dependency: ${entry.name}`);
      await visit(dependency);
    }
    for (const dependency of item.dependencies || []) {
      if (typeof dependency !== 'string') throw new Error(`Invalid npm dependency: ${entry.name}`);
      npm.add(dependency);
    }
    for (const file of item.files) {
      if (!file || typeof file !== 'object') throw new Error(`Invalid file: ${entry.name}`);
      // Validate source paths too, even when a distinct target is provided.
      if (file.path !== undefined) safeRelative(file.path);
      addFile(files, file.target || file.path, file.content);
    }
    visiting.delete(entry.name);
    installed.add(entry.name);
  };
  await visit(name);
  return { files, items: [...installed], npm: [...npm] };
}

async function projectFiles({ target, template, existingConfig } = {}) {
  const files = new Map();
  await copySource(files, 'blocks');
  await copySource(files, 'components');
  await copySource(files, 'styles');
  if (target === 'standalone') {
    await copySource(files, 'runtime');
    for (const file of ['index.js', 'dev.js']) addFile(files, `.blocks/site/${file}`, await fs.readFile(path.join(repository, 'packages/site', file)));
    if (template) {
      await copySource(files, `templates/${template}`, '');
    } else {
      addFile(files, 'pages/index.html', '---\ntitle: My website\ndescription: Built with web standards.\n---\n<main><div><div class="hero"><div><div><h1>Your next website starts here.</h1><p>Own your content. Own your code.</p></div></div></div></div></main>\n');
      addFile(files, 'layouts/default.html', await fs.readFile(path.join(repository, 'templates/saas/layouts/default.html')));
      addFile(files, 'fragments/nav.html', '<header><nav aria-label="Main"><a href="{{ base }}">Home</a></nav></header>\n');
      addFile(files, 'fragments/footer.html', '<footer><p>Built with Blocks UI.</p></footer>\n');
    }
    addFile(files, 'scripts/blocks.js', `import { configure, decorateSections, loadEager, loadLazy } from '../runtime/loader.js';\nconfigure({ base: new URL('../', import.meta.url).href });\ndecorateSections(document.querySelector('main'));\nawait loadEager();\nloadLazy();\n`);
    if (!files.has('package.json')) addFile(files, 'package.json', `${JSON.stringify({
      name: 'my-blocks-site', private: true, type: 'module', engines: { node: '>=22' },
      scripts: { build: 'node .blocks/site/index.js', dev: 'node .blocks/site/dev.js' },
      devDependencies: { marked: '^17.0.1' },
    }, null, 2)}\n`);
  }
  const templateConfig = files.has('blocks.config.json') ? JSON.parse(files.get('blocks.config.json').toString()) : {};
  files.delete('blocks.config.json');
  addFile(files, 'blocks.config.json', `${JSON.stringify({
    pages: 'pages', layouts: 'layouts', fragments: 'fragments', outDir: 'dist', base: '/',
    ...templateConfig, ...existingConfig, target,
  }, null, 2)}\n`);
  return files;
}

export async function runCLI(args = process.argv.slice(2), { cwd = process.cwd(), log = console.log } = {}) {
  cwd = path.resolve(cwd);
  const { flags, positional } = options(args);
  const [command, ...rest] = positional;
  if (!command || command === 'help') {
    log('Blocks UI source CLI (Node 22+)\n  init [--target standalone|aem]\n  create <dir> [--template hello-world|saas|portfolio|blog|documentation]\n  add <name> [--registry URL|path] [--dry-run] [--force] [--target standalone|aem]\n  page create <path>\nRun from a source checkout; no published npm package is required.');
    return;
  }
  const configPath = await assertSafePath(cwd, 'blocks.config.json');
  const config = await exists(configPath) ? await readJSON(configPath) : {};
  const target = flags.target || config.target || 'standalone';
  if (!targets.has(target)) throw new Error('Target must be standalone or aem');
  if (command === 'add') {
    if (rest.length !== 1) throw new Error('Usage: add <name>');
    const plan = await registryPlan(rest[0], flags.registry || await defaultRegistry(), target);
    await installFiles(cwd, plan.files, { force: flags.force, dryRun: flags['dry-run'] });
    log(`${flags['dry-run'] ? 'Would install' : 'Installed'} ${plan.items.join(', ')} (${plan.files.size} files):\n${[...plan.files.keys()].map((file) => `  ${file}`).join('\n')}`);
    if (plan.npm.length) log(`Install required npm dependencies yourself: ${plan.npm.join(', ')}`);
    return plan;
  }
  if (command === 'page') {
    if (rest.length !== 2 || rest[0] !== 'create') throw new Error('Usage: page create <path>');
    let name = safeRelative(rest[1]);
    if (/\.[^/]+$/.test(name) && !/\.(html|md)$/i.test(name)) throw new Error('Pages must use .html or .md');
    if (!/\.(?:html|md)$/i.test(name)) name += '.html';
    const pages = safeRelative(config.pages || 'pages');
    const title = path.posix.basename(name).replace(/\.(?:html|md)$/i, '').replace(/[-_]/g, ' ');
    const route = name.replace(/\.(?:html|md)$/i, '');
    const counterpart = route.endsWith('/index') ? `${route.slice(0, -6)}.html` : `${route}/index.html`;
    for (const candidate of [name, name.replace(/\.(?:html|md)$/i, '.md'), name.replace(/\.(?:html|md)$/i, '.html'), counterpart, counterpart.replace(/\.html$/, '.md')]) {
      if (await exists(await assertSafePath(cwd, `${pages}/${candidate}`))) throw new Error(`Page route already exists: ${candidate}`);
    }
    const files = new Map();
    addFile(files, `${pages}/${name}`, `---\ntitle: ${JSON.stringify(title)}\ndescription: ""\nlayout: default\n---\n${name.endsWith('.md') ? `# ${title}\n` : `<main><div><h1>${title.replace(/[&<>"']/g, '')}</h1><p>Your content starts here.</p></div></main>\n`}`);
    await installFiles(cwd, files, { dryRun: flags['dry-run'] });
    log(`Created ${pages}/${name}`);
    return;
  }
  if (command === 'init' || command === 'create') {
    if ((command === 'init' && rest.length) || (command === 'create' && rest.length !== 1)) throw new Error(`Usage: ${command}${command === 'create' ? ' <dir>' : ''}`);
    const template = command === 'create' ? flags.template || 'saas' : undefined;
    if (template && !templateNames.has(template)) throw new Error(`Unknown template: ${template}`);
    const root = command === 'create' ? await assertSafePath(cwd, safeRelative(rest[0])) : cwd;
    if (command === 'create' && await exists(root) && (await fs.readdir(root)).length) throw new Error(`Directory is not empty: ${rest[0]}`);
    const files = await projectFiles({ target, template, existingConfig: command === 'init' ? config : {} });
    // Keep an existing application's package manifest; init never replaces its scripts or dependencies.
    if (command === 'init' && await exists(path.join(root, 'package.json'))) files.delete('package.json');
    if (command === 'init' && await exists(configPath) && !flags.force) {
      const merged = files.get('blocks.config.json');
      if (JSON.stringify(JSON.parse(merged)) !== JSON.stringify(config)) throw new Error('blocks.config.json exists. Use --force to update it.');
      files.delete('blocks.config.json');
    }
    await installFiles(root, files, { force: flags.force, dryRun: flags['dry-run'] });
    log(`${flags['dry-run'] ? 'Would initialize' : 'Initialized'} ${root} (${target}${template ? `, ${template}` : ''}).${target === 'standalone' ? '\nRun npm install. Preview: node .blocks/site/dev.js. Build: node .blocks/site/index.js.\nNew projects also provide npm run dev and npm run build.' : '\nUse the existing AEM EDS loader; do not load a second runtime.'}`);
    return;
  }
  throw new Error(`Unknown command: ${command}. Run help for usage.`);
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  runCLI().catch((error) => { console.error(`Blocks UI: ${error.message}`); process.exitCode = 1; });
}
