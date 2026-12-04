import { promises as fs } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { randomUUID } from 'node:crypto';

const assets = ['blocks', 'components', 'runtime', 'styles', 'assets', 'scripts'];
const fields = new Set(['title', 'description', 'layout', 'lang', 'image', 'robots', 'canonical']);
export const escapeHTML = (value) => String(value ?? '').replace(/[&<>"']/g, (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char]);

export function safeRelative(value) {
  if (typeof value !== 'string' || !value || /[\\\0:?#]/.test(value)
    || path.posix.isAbsolute(value) || value.split('/').some((part) => !part || part === '.' || part === '..')) {
    throw new Error(`Unsafe relative path: ${value}`);
  }
  return value;
}

export async function assertSafePath(root, relative) {
  safeRelative(relative);
  const resolvedRoot = path.resolve(root);
  const rootInfo = await fs.lstat(resolvedRoot).catch((error) => {
    if (error.code === 'ENOENT') return null;
    throw error;
  });
  if (rootInfo?.isSymbolicLink()) throw new Error(`Symlink is not allowed: ${resolvedRoot}`);
  let current = resolvedRoot;
  for (const part of relative.split('/')) {
    current = path.join(current, part);
    const info = await fs.lstat(current).catch((error) => {
      if (error.code === 'ENOENT') return null;
      throw error;
    });
    if (info?.isSymbolicLink()) throw new Error(`Symlink is not allowed: ${current}`);
  }
  return current;
}

export async function exists(file) {
  try { await fs.lstat(file); return true; } catch (error) {
    if (error.code === 'ENOENT') return false;
    throw error;
  }
}

export async function listFiles(root, relative = '') {
  const result = [];
  for (const entry of (await fs.readdir(path.join(root, relative), { withFileTypes: true })).sort((a, b) => a.name.localeCompare(b.name))) {
    const name = relative ? `${relative}/${entry.name}` : entry.name;
    if (entry.isSymbolicLink()) throw new Error(`Symlink is not allowed: ${name}`);
    if (entry.isDirectory()) result.push(...await listFiles(root, name));
    else if (entry.isFile()) result.push(name);
  }
  return result;
}

export function parseFrontmatter(source) {
  const normalized = source.replace(/^\uFEFF/, '').replace(/\r\n/g, '\n');
  if (!normalized.startsWith('---\n')) return { data: {}, content: normalized };
  const delimiter = /^---[ \t]*(?:\n|$)/gm;
  delimiter.lastIndex = 4;
  const closing = delimiter.exec(normalized);
  if (!closing) throw new Error('Unclosed front matter');
  const end = closing.index;
  const data = {};
  for (const line of normalized.slice(4, end).split('\n')) {
    if (!line.trim() || line.trim().startsWith('#')) continue;
    const match = /^([a-z]+):[ \t]*(.*)$/.exec(line);
    if (!match || !fields.has(match[1])) throw new Error(`Unsupported front matter: ${line}`);
    if (Object.hasOwn(data, match[1])) throw new Error(`Duplicate front matter key: ${match[1]}`);
    let value = match[2].trim();
    if (value.startsWith('"')) {
      try { value = JSON.parse(value); } catch { throw new Error(`Invalid quoted front matter: ${line}`); }
      if (typeof value !== 'string') throw new Error(`Expected scalar front matter: ${line}`);
    } else if (value.startsWith("'")) {
      if (!value.endsWith("'") || value.length < 2) throw new Error(`Invalid quoted front matter: ${line}`);
      value = value.slice(1, -1).replace(/''/g, "'");
    } else if (/^[{[!&*|>]/.test(value)) throw new Error(`Only scalar front matter is supported: ${line}`);
    data[match[1]] = value;
  }
  return { data, content: normalized.slice(end + closing[0].length) };
}

function normalizeBase(base) {
  if (typeof base !== 'string' || !/^\/(?:[a-zA-Z0-9._~-]+\/?)*$/.test(base)
    || base.split('/').some((part) => part === '.' || part === '..')) throw new Error(`Invalid base path: ${base}`);
  return `${base.replace(/\/+$/, '')}/`;
}

function baseURLs(html, base) {
  if (base === '/') return html;
  const prefix = (url) => url.startsWith('/') && !url.startsWith('//') && !url.startsWith(base) ? `${base}${url.slice(1)}` : url;
  return html.replace(/\b(href|src|action|poster)=(["'])(.*?)\2/gi, (_, attr, quote, url) => `${attr}=${quote}${prefix(url)}${quote}`)
    .replace(/\bsrcset=(["'])(.*?)\1/gi, (_, quote, value) => `srcset=${quote}${value.split(',').map((part) => part.replace(/^(\s*)(\/[^\s]+)/, (match, space, url) => `${space}${prefix(url)}`)).join(',')}${quote}`);
}

async function expandIncludes(source, root, fragments, stack = []) {
  const pattern = /{%\s*include\s+["']([^"']+)["']\s*%}/g;
  let result = '';
  let last = 0;
  for (const match of source.matchAll(pattern)) {
    const name = safeRelative(match[1]);
    if (stack.includes(name)) throw new Error(`Fragment cycle: ${[...stack, name].join(' -> ')}`);
    if (stack.length > 32) throw new Error('Fragment include depth exceeded');
    const file = await assertSafePath(root, `${fragments}/${name}`);
    result += source.slice(last, match.index) + await expandIncludes(await fs.readFile(file, 'utf8'), root, fragments, [...stack, name]);
    last = match.index + match[0].length;
  }
  return result + source.slice(last);
}

function routeFor(file) {
  const stem = file.replace(/\.(?:html|md)$/i, '');
  if (stem === '404') return { route: '404.html', output: '404.html' };
  const route = stem === 'index' ? '' : stem.endsWith('/index') ? `${stem.slice(0, -6)}/` : `${stem}/`;
  return { route, output: `${route}index.html` };
}

function metadata(data, canonical, image) {
  return `<title>${escapeHTML(data.title)}</title>
<meta name="description" content="${escapeHTML(data.description)}">
<meta name="robots" content="${escapeHTML(data.robots || 'index,follow')}">
<link rel="canonical" href="${escapeHTML(canonical)}">
<meta property="og:type" content="website">
<meta property="og:title" content="${escapeHTML(data.title)}">
<meta property="og:description" content="${escapeHTML(data.description)}">
<meta property="og:url" content="${escapeHTML(canonical)}">${image ? `\n<meta property="og:image" content="${escapeHTML(image)}">` : ''}`;
}

function documentHTML(html, data, head) {
  if (!/<html(?:\s|>)/i.test(html)) {
    return `<!doctype html>\n<html lang="${escapeHTML(data.lang || 'en')}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">\n${head}</head><body>${html}</body></html>\n`;
  }
  // Metadata is generated centrally, so layouts cannot leave stale titles or canonical URLs.
  html = html.replace(/<title\b[^>]*>[\s\S]*?<\/title>/gi, '')
    .replace(/<meta\b[^>]*(?:name\s*=\s*["'](?:description|robots)["']|property\s*=\s*["']og:[^"']*["'])[^>]*>/gi, '')
    .replace(/<link\b[^>]*rel\s*=\s*["']canonical["'][^>]*>/gi, '')
    .replace(/<html\b([^>]*)>/i, (_, attributes) => `<html${attributes.replace(/\s+lang\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi, '')} lang="${escapeHTML(data.lang || 'en')}">`);
  if (!/<meta\b[^>]*charset\s*=/i.test(html)) head = `<meta charset="utf-8">\n${head}`;
  if (!/<meta\b[^>]*name\s*=\s*["']viewport["']/i.test(html)) head = `<meta name="viewport" content="width=device-width, initial-scale=1">\n${head}`;
  if (!/<head(?:\s|>)/i.test(html)) html = html.replace(/<html[^>]*>/i, (opening) => `${opening}<head>${head}</head>`);
  else html = html.replace(/<\/head>/i, () => `${head}\n</head>`);
  if (!/<!doctype/i.test(html)) html = `<!doctype html>\n${html}`;
  return html;
}

export async function buildSite({ root = process.cwd(), outDir, base, site } = {}) {
  root = path.resolve(root);
  const configFile = await assertSafePath(root, 'blocks.config.json');
  const config = await exists(configFile) ? JSON.parse(await fs.readFile(configFile, 'utf8')) : {};
  base = normalizeBase(base ?? config.base ?? '/');
  site = { ...(config.site || {}), ...(site || {}) };
  if (site.url && !/^https?:\/\//i.test(site.url)) throw new Error('site.url must be an HTTP(S) URL');
  const directories = Object.fromEntries(['pages', 'layouts', 'fragments'].map((key) => [key, safeRelative(config[key] || key)]));
  outDir = path.resolve(root, outDir || config.outDir || 'dist');
  const outputRelative = path.relative(root, outDir).split(path.sep).join('/');
  await assertSafePath(root, outputRelative);
  const foldedOutput = outputRelative.toLowerCase();
  if (assets.some((dir) => foldedOutput === dir || foldedOutput.startsWith(`${dir}/`))
    || Object.values(directories).some((dir) => {
      dir = dir.toLowerCase();
      return foldedOutput === dir || foldedOutput.startsWith(`${dir}/`) || dir.startsWith(`${foldedOutput}/`);
    })) {
    throw new Error('Output directory must not overlap source directories');
  }
  const pagesPath = await assertSafePath(root, directories.pages);
  const files = (await listFiles(pagesPath)).filter((file) => /\.(?:html|md)$/i.test(file));
  const outputs = new Map();
  const foldedPaths = new Set();
  const urls = [];
  const add = (file, content) => {
    safeRelative(file);
    const folded = file.toLowerCase();
    if (foldedPaths.has(folded) || [...foldedPaths].some((other) => other.startsWith(`${folded}/`) || folded.startsWith(`${other}/`))) throw new Error(`Output route conflict: ${file}`);
    foldedPaths.add(folded);
    outputs.set(file, content);
  };
  for (const file of files) {
    const { data: frontmatter, content: authored } = parseFrontmatter(await fs.readFile(path.join(pagesPath, file), 'utf8'));
    const data = { title: site.title || 'Blocks UI', description: site.description || '', lang: site.lang || 'en', ...frontmatter };
    const { route, output } = routeFor(file);
    if (route === '404.html' && !data.robots) data.robots = 'noindex,follow';
    let content = authored;
    if (/\.md$/i.test(file)) {
      const { marked } = await import('marked');
      content = await marked.parse(content);
    }
    let layout = '{{ content }}';
    const layoutName = data.layout === 'none' ? null : `${data.layout || 'default'}${/\.html$/.test(data.layout || '') ? '' : '.html'}`;
    if (layoutName) {
      const layoutPath = await assertSafePath(root, `${directories.layouts}/${safeRelative(layoutName)}`);
      if (await exists(layoutPath)) layout = await fs.readFile(layoutPath, 'utf8');
      else if (data.layout) throw new Error(`Layout not found: ${layoutName}`);
    }
    layout = await expandIncludes(layout, root, directories.fragments);
    content = await expandIncludes(content, root, directories.fragments);
    const values = { ...data, base };
    let html = layout.replace(/{{\s*content\s*}}/g, () => content);
    html = html.replace(/{{\s*(title|description|base|lang|image|robots)\s*}}/g, (_, key) => escapeHTML(values[key]));
    const publicPath = `${base}${route}`;
    const canonical = data.canonical ? new URL(data.canonical, site.url || 'http://localhost').href
      : site.url ? new URL(publicPath, site.url).href : publicPath;
    if (data.canonical && !/^https?:\/\//i.test(canonical)) throw new Error('Canonical URL must use HTTP(S)');
    const imagePath = data.image?.startsWith('/') && !data.image.startsWith('//') && !data.image.startsWith(base)
      ? `${base}${data.image.slice(1)}` : data.image || '';
    const image = imagePath && site.url ? new URL(imagePath, site.url).href : imagePath;
    html = baseURLs(documentHTML(html, data, metadata(data, canonical, image)), base);
    add(output, html);
    if (route !== '404.html' && !data.robots?.includes('noindex')) urls.push(canonical);
  }
  for (const directory of assets) {
    const source = await assertSafePath(root, directory);
    if (!await exists(source)) continue;
    for (const file of await listFiles(source)) add(`${directory}/${file}`, await fs.readFile(path.join(source, file)));
  }
  if (!outputs.has('404.html')) add('404.html', documentHTML(`<main><h1>Page not found</h1><p><a href="${base}">Return home</a></p></main>`, { lang: site.lang || 'en' }, metadata({ title: 'Page not found', description: '', robots: 'noindex' }, `${base}404.html`, '')));
  add('sitemap.xml', `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${urls.map((url) => `<url><loc>${escapeHTML(url)}</loc></url>`).join('')}</urlset>\n`);
  add('robots.txt', `User-agent: *\nAllow: ${base}\n${site.url ? `Sitemap: ${new URL(`${base}sitemap.xml`, site.url).href}\n` : ''}`);
  const stageRelative = `${outputRelative}.stage-${randomUUID()}`;
  const stage = await assertSafePath(root, stageRelative);
  const backup = `${outDir}.backup-${randomUUID()}`;
  await fs.mkdir(stage, { recursive: true });
  let backedUp = false;
  try {
    for (const [file, content] of outputs) {
      const destination = path.join(stage, file);
      await fs.mkdir(path.dirname(destination), { recursive: true });
      await fs.writeFile(destination, content);
    }
    if (await exists(outDir)) { await fs.rename(outDir, backup); backedUp = true; }
    try { await fs.rename(stage, outDir); } catch (error) {
      if (backedUp) await fs.rename(backup, outDir);
      throw error;
    }
    if (backedUp) await fs.rm(backup, { recursive: true, force: true });
  } finally { await fs.rm(stage, { recursive: true, force: true }); }
  return { outDir, pages: files.length, files: [...outputs.keys()], base };
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  buildSite({ root: process.cwd(), base: process.env.BLOCKS_BASE }).then((result) => {
    console.log(`Built ${result.pages} pages in ${result.outDir}`);
  }).catch((error) => { console.error(`Build failed: ${error.message}`); process.exitCode = 1; });
}
