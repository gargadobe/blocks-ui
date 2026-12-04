import http from 'node:http';
import { watch } from 'node:fs';
import { promises as fs } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawn } from 'node:child_process';
import { assertSafePath, buildSite, exists } from './index.js';

const types = { '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.ico': 'image/x-icon', '.xml': 'application/xml', '.txt': 'text/plain; charset=utf-8', '.woff2': 'font/woff2' };
const reload = `<script>new EventSource('/__blocks_events').onmessage=()=>location.reload();</script>`;

export async function createDevServer({ root = process.cwd(), port = 3000, host = '127.0.0.1' } = {}) {
  root = path.resolve(root);
  const configPath = await assertSafePath(root, 'blocks.config.json');
  let config = await exists(configPath) ? JSON.parse(await fs.readFile(configPath, 'utf8')) : {};
  let outDir = path.resolve(root, config.outDir || 'dist');
  let serveBase = '/';
  const docsBuild = await assertSafePath(root, 'scripts/build.js');
  const isRepository = await exists(docsBuild) && await exists(path.join(root, 'packages/site/index.js'));
  if (isRepository) outDir = await assertSafePath(root, 'dist');
  const clients = new Set();
  const watchers = [];
  let closed = false;
  let timer;
  let building = false;
  let pending = false;
  let child;
  const build = async () => {
    if (isRepository) {
      await new Promise((resolve, reject) => {
        child = spawn(process.execPath, [docsBuild], { cwd: root, stdio: 'inherit', env: { ...process.env, BASE_PATH: process.env.BASE_PATH ?? '' } });
        child.once('error', reject);
        child.once('exit', (code) => { child = null; code === 0 ? resolve() : reject(new Error(`Documentation build exited ${code}`)); });
      });
    } else {
      const result = await buildSite({ root });
      outDir = result.outDir;
      serveBase = result.base;
    }
    config = await exists(configPath) ? JSON.parse(await fs.readFile(configPath, 'utf8')) : {};
    if (isRepository) serveBase = `/${(process.env.BASE_PATH || '').replace(/^\/|\/$/g, '')}/`.replace('//', '/');
  };
  await build();
  const rebuild = async () => {
    if (closed) return;
    if (building) { pending = true; return; }
    building = true;
    try {
      await build();
      clients.forEach((response) => response.write('data: reload\n\n'));
    } catch (error) { console.error(`Build failed: ${error.message}`); }
    finally {
      building = false;
      if (pending) { pending = false; await rebuild(); }
    }
  };
  const server = http.createServer(async (request, response) => {
    const send = (status, body, type = 'text/plain; charset=utf-8') => {
      response.writeHead(status, { 'Content-Type': type, 'X-Content-Type-Options': 'nosniff', 'Cache-Control': 'no-store' });
      response.end(request.method === 'HEAD' ? undefined : body);
    };
    try {
      if (!['GET', 'HEAD'].includes(request.method)) { send(405, 'Method not allowed'); return; }
      const rawPath = request.url.split('?')[0];
      let pathname;
      try { pathname = decodeURIComponent(rawPath); } catch { send(400, 'Invalid URL'); return; }
      if (/[\\\0]/.test(pathname) || pathname.split('/').some((part) => part === '..' || part === '.')) { send(403, 'Forbidden'); return; }
      if (pathname === '/__blocks_events') {
        response.writeHead(200, { 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-cache', Connection: 'keep-alive' });
        response.write(': connected\n\n');
        clients.add(response);
        request.on('close', () => clients.delete(response));
        return;
      }
      const base = serveBase;
      if (base !== '/' && !pathname.startsWith(base)) { send(404, 'Page not found'); return; }
      let relative = pathname.slice(base === '/' ? 1 : base.length) || 'index.html';
      if (relative.endsWith('/')) relative += 'index.html';
      let file = await assertSafePath(outDir, relative);
      if (await exists(file) && (await fs.stat(file)).isDirectory()) {
        relative = `${relative}/index.html`;
        file = await assertSafePath(outDir, relative);
      }
      let status = 200;
      if (!await exists(file)) {
        status = 404;
        file = await assertSafePath(outDir, '404.html');
        if (!await exists(file)) { send(404, 'Page not found'); return; }
      }
      const type = types[path.extname(file)] || 'application/octet-stream';
      let body = await fs.readFile(file);
      if (type.startsWith('text/html')) {
        const html = body.toString();
        body = /<\/body>/i.test(html) ? html.replace(/<\/body>/i, `${reload}</body>`) : `${html}${reload}`;
      }
      send(status, body, type);
    } catch (error) {
      send(/Unsafe|Symlink/.test(error.message) ? 403 : 500, /Unsafe|Symlink/.test(error.message) ? 'Forbidden' : 'Unable to serve file');
    }
  });
  const ignored = new Set(['node_modules', '.git', '.blocks', path.relative(root, outDir).split(path.sep)[0]]);
  const watcher = watch(root, { recursive: true }, (_event, filename) => {
    if (!filename || closed) return;
    const parts = filename.toString().split(path.sep);
    if (ignored.has(parts[0]) || parts.some((part) => /(?:\.stage-|\.backup-|\.blocks-stage-)/.test(part))) return;
    clearTimeout(timer);
    timer = setTimeout(rebuild, 80);
  });
  watchers.push(watcher);
  const cleanup = () => {
    if (closed) return;
    closed = true;
    clearTimeout(timer);
    watchers.forEach((item) => item.close());
    clients.forEach((client) => client.end());
    clients.clear();
    if (child) child.kill();
  };
  server.once('close', cleanup);
  try {
    await new Promise((resolve, reject) => { server.once('error', reject); server.listen(port, host, resolve); });
  } catch (error) { cleanup(); throw error; }
  return {
    server, root, get outDir() { return outDir; }, get base() { return serveBase; },
    url: `http://${host.includes(':') ? `[${host}]` : host}:${server.address().port}`,
    async close() {
      cleanup();
      await new Promise((resolve, reject) => server.close((error) => error ? reject(error) : resolve()));
    },
  };
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  createDevServer({ port: Number(process.env.PORT || 3000), host: process.env.HOST || '127.0.0.1' }).then((dev) => {
    console.log(`Blocks UI: ${dev.url}${dev.base}`);
    for (const signal of ['SIGINT', 'SIGTERM']) process.once(signal, () => { dev.close().then(() => process.exit(0)); });
  }).catch((error) => { console.error(`Dev server failed: ${error.message}`); process.exitCode = 1; });
}
