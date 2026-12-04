import { cp, mkdir, readFile, writeFile, rm, mkdtemp } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { marked } from 'marked';
import hljs from 'highlight.js/lib/core';
import javascript from 'highlight.js/lib/languages/javascript';
import css from 'highlight.js/lib/languages/css';
import xml from 'highlight.js/lib/languages/xml';
import bash from 'highlight.js/lib/languages/bash';
import { catalog, blocks, components } from '../registry/catalog.js';
import { buildRegistry } from '../registry/build-registry.js';
import { guides } from '../docs/content.js';
import { helloHome, helloAbout, helloNav, helloTheme } from '../docs/hello-world.js';
import { runCLI } from '../packages/cli/index.js';
import { buildSite } from '../packages/site/index.js';
import { buildSample } from '../sample/build.js';

hljs.registerLanguage('javascript', javascript);
hljs.registerLanguage('css', css);
hljs.registerLanguage('html', xml);
hljs.registerLanguage('bash', bash);
const root = fileURLToPath(new URL('../', import.meta.url));
const out = path.join(root, 'dist');
const base = `/${(process.env.BASE_PATH ?? 'blocks-ui').replace(/^\/|\/$/g, '')}/`.replace('//', '/');
const origin = 'https://gargadobe.github.io';
export const escape = (text = '') => String(text).replace(/[&<>"']/g, (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char]);
const url = (route = '') => `${base}${route}`;
const source = 'https://github.com/gargadobe/blocks-ui';
const routes = [];
const search = [];
const sourceCommand = (name) => `node packages/cli/index.js add ${name}`;
const logo = '<span class="brand-mark" aria-hidden="true"><i></i><i></i><i></i></span>';
const arrow = '<span aria-hidden="true">&nearr;</span>';
const code = (text, lang = 'html') => `<div class="code-wrap"><button type="button" class="copy-code" aria-label="Copy code">Copy</button><pre tabindex="0" aria-label="Source code"><code class="hljs">${hljs.getLanguage(lang) ? hljs.highlight(text.trim(), { language: lang }).value : escape(text.trim())}</code></pre></div>`;

function sidebar(current) {
  return `<aside class="sidebar"><nav aria-label="Documentation"><p class="side-label">Start building</p>${guides.slice(0, 3).map(([slug, title]) => sideLink(`docs/${slug}/`, title, current)).join('')}<p class="side-label">The essentials</p>${guides.slice(3).map(([slug, title]) => sideLink(`docs/${slug}/`, title, current)).join('')}<p class="side-label">Components <span>${components.length}</span></p>${components.map((entry) => sideLink(`components/${entry.name}/`, entry.title, current)).join('')}<p class="side-label">Blocks <span>${blocks.length}</span></p>${blocks.map((entry) => sideLink(`blocks/${entry.name}/`, entry.title, current)).join('')}</nav><div class="sidebar-note"><strong>Built with itself.</strong><p>These are the same blocks you get to take home.</p><a href="${source}">Explore the source ${arrow}</a></div></aside>`;
}
function sideLink(route, label, current) {
  return `<a href="${url(route)}"${route === current ? ' aria-current="page"' : ''}>${label}</a>`;
}
function shell(title, description, content, route = '', options = {}) {
  const active = options.active || route.split('/')[0];
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${escape(title)} | Blocks UI</title><meta name="description" content="${escape(description)}"><meta name="theme-color" content="#fdfdfc"><link rel="canonical" href="${origin}${url(route)}"><meta property="og:title" content="${escape(title)} | Blocks UI"><meta property="og:description" content="${escape(description)}"><meta property="og:type" content="website"><meta property="og:url" content="${origin}${url(route)}"><link rel="icon" href="${url('docs/assets/favicon.svg')}" type="image/svg+xml"><link rel="stylesheet" href="${url('styles/tokens.css')}"><link rel="stylesheet" href="${url('styles/base.css')}"><link rel="stylesheet" href="${url('docs/assets/site.css')}"><script src="${url('docs/assets/theme.js')}"></script><script type="module" src="${url('docs/assets/app.js')}"></script></head><body data-base="${base}"><a class="skip-link" href="#content">Skip to content</a>
<header class="site-header"><div class="header-inner"><a class="brand" href="${base}">${logo}blocks<span class="brand-ui">ui</span><span class="visually-hidden"> home</span></a><nav class="top-nav" aria-label="Primary">${[['docs', 'Documentation', 'docs/introduction/'], ['blocks', 'Blocks', 'blocks/'], ['components', 'Components', 'components/'], ['templates', 'Templates', 'templates/']].map(([key, label, target]) => `<a href="${url(target)}"${active === key ? ' aria-current="page"' : ''}>${label}</a>`).join('')}</nav><div class="header-actions"><button class="search-trigger" type="button" data-search-open><span>Search documentation...</span><kbd>&#8984; K</kbd></button><button class="icon-button theme-toggle" type="button" aria-label="Change color theme" title="Change color theme"><span aria-hidden="true">&#9680;</span></button><a class="github-link" href="${source}" aria-label="GitHub repository">GitHub ${arrow}</a><button type="button" class="icon-button mobile-menu" aria-label="Open navigation" aria-expanded="false" aria-controls="mobile-nav">&#9776;</button></div></div><nav id="mobile-nav" aria-label="Mobile" hidden>${[['docs/introduction/', 'Documentation'], ['blocks/', 'Blocks'], ['components/', 'Components'], ['templates/', 'Templates'], ['themes/', 'Themes'], ['playground/', 'Playground']].map(([href, label]) => `<a href="${url(href)}">${label}</a>`).join('')}${options.sidebar ? `<div class="mobile-doc-links">${guides.map(([slug, label]) => `<a href="${url(`docs/${slug}/`)}">${label}</a>`).join('')}</div>` : ''}</nav></header>
${options.sidebar ? `<div class="docs-layout">${sidebar(route)}<main class="doc-main" id="content" tabindex="-1">${content}</main>${options.toc || ''}</div>` : `<main id="content" tabindex="-1">${content}</main>`}
<footer class="site-footer footer"><div><a class="brand" href="${base}">${logo}blocks<span class="brand-ui">ui</span></a><p>Beautiful blocks. Native web standards. Your code.</p></div><nav aria-label="Footer"><a href="${url('docs/getting-started/')}">Get started</a><a href="${url('changelog/')}">Changelog</a><a href="${source}">GitHub ${arrow}</a></nav><span class="footer-note">Made of the same things as the web.</span></footer>
<dialog class="search-dialog" aria-labelledby="search-title"><form method="dialog" class="search-top"><h2 id="search-title" class="visually-hidden">Search documentation</h2><label class="visually-hidden" for="global-search">Search blocks and documentation</label><input id="global-search" type="search" placeholder="Search blocks and documentation..." autocomplete="off" autofocus><button class="close-search" aria-label="Close search">Esc</button></form><div class="search-results" role="list"></div><p class="search-help">Search the docs, components, and blocks. Use Tab to select a result.</p></dialog><div class="toast" role="status" hidden></div></body></html>`;
}

async function page(route, title, description, content, options = {}) {
  const destination = route === '404.html' ? path.join(out, route) : path.join(out, route, 'index.html');
  await mkdir(path.dirname(destination), { recursive: true });
  await writeFile(destination, shell(title, description, content, route, options));
  if (route !== '404.html') {
    routes.push(route);
    search.push({ title, description, url: url(route), category: options.active || route.split('/')[0] || 'Home' });
  }
}

function frame(name, className = '', loading = 'lazy') {
  const entry = catalog.find((item) => item.name === name);
  return `<iframe class="block-frame ${className}" title="${entry.title} interactive preview" src="${url(`previews/${name}/`)}" loading="${loading}" data-preview-frame></iframe>`;
}
function copyCommand(command) {
  return `<div class="install-command"><code>${escape(command)}</code><button type="button" class="copy-inline" aria-label="Copy installation command">Copy</button></div>`;
}
function collectionCard(entry) {
  return `<article class="collection-card" data-category="${escape(entry.category)}" data-name="${escape(`${entry.title} ${entry.description}`.toLowerCase())}"><a class="card-preview-link" href="${url(`${entry.folder}/${entry.name}/`)}" tabindex="-1" aria-hidden="true"><div class="preview-pointer">${frame(entry.name)}</div></a><div class="collection-card-info"><div><h2><a href="${url(`${entry.folder}/${entry.name}/`)}">${entry.title}</a></h2><p>${entry.description}</p></div><span class="variant-count">${entry.variants.length} ${entry.variants.length === 1 ? 'variant' : 'variants'} ${arrow}</span></div></article>`;
}

async function build() {
  await rm(out, { recursive: true, force: true });
  await mkdir(out, { recursive: true });
  for (const dir of ['blocks', 'components', 'runtime', 'styles']) await cp(path.join(root, dir), path.join(out, dir), { recursive: true });
  await cp(path.join(root, 'docs/assets'), path.join(out, 'docs/assets'), { recursive: true });
  const items = await buildRegistry(path.join(out, 'r'), base);
  for (const entry of catalog) {
    const item = items.find((item) => item.name === entry.name);
    const html = item.meta.example;
    const prefix = `${entry.folder}/${entry.name}/${entry.name}`;
    const js = item.files.some((file) => file.path.endsWith('.js'));
    const preview = `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${entry.title} preview | Blocks UI</title><link rel="stylesheet" href="${url('styles/tokens.css')}"><link rel="stylesheet" href="${url('styles/base.css')}"><link rel="stylesheet" href="${url(`${prefix}.css`)}"><style>body{padding:24px}body>main{max-width:1000px;margin:auto}.hero h2{font-size:clamp(28px,5vw,46px)}.hero{padding:40px 24px}body>main>.header{padding:12px 0}.card{max-width:400px}.field{max-width:420px}.hero h2{margin-inline:auto}</style></head><body><main>${html}</main><script type="module">
${js ? `import decorate from '${url(`${prefix}.js`)}'; decorate(document.querySelector('main > *'));` : ''}
function theme(value) { if(value === 'system') delete document.documentElement.dataset.theme; else document.documentElement.dataset.theme = value; }
try { theme(localStorage.getItem('blocks-theme') || 'system'); } catch { /* Storage is optional. */ }
window.addEventListener('message', (event) => {
  if(event.origin !== location.origin || event.source !== parent) return;
  if(event.data?.type === 'theme') theme(event.data.value);
  if(event.data?.type === 'variant') { const block = document.querySelector('main > *'); ${JSON.stringify(entry.variants)}.forEach(v => block.classList.remove(v)); if(${JSON.stringify(entry.variants)}.includes(event.data.value)) block.classList.add(event.data.value); }
  if(event.data?.type === 'tokens') { for(const [key,value] of Object.entries(event.data.value)) if(['--primary','--primary-foreground','--radius','--space'].includes(key)) document.documentElement.style.setProperty(key,value); }
});
</script></body></html>`;
    const dest = path.join(out, `previews/${entry.name}`);
    await mkdir(dest, { recursive: true });
    await writeFile(path.join(dest, 'index.html'), preview);
  }
  await page('', 'Beautiful blocks. Native web standards.', 'Accessible, customizable website blocks. Copy the code, compose your pages, and deploy anywhere.', `
<section class="home-hero container"><div class="hero-copy"><a class="release-link" href="${url('docs/introduction/')}"><span class="mini-mark" aria-hidden="true">+</span> A simpler starting point for the web <span aria-hidden="true">&rarr;</span></a><h1>Build beautiful websites.<br><span>Keep the web simple.</span></h1><p>Accessible components. Thoughtful website blocks. Just HTML, CSS, and JavaScript.<br class="desktop-break"> Copy the code. Make it yours.</p><div class="hero-actions"><a class="button" href="${url('docs/getting-started/')}">Get started <span aria-hidden="true">&rarr;</span></a><a class="button-secondary" href="${url('blocks/')}">Browse blocks</a></div></div><div class="hero-aside"><div class="native-stack"><span>&lt;html&gt;</span><span>{ css }</span><span>javascript<span class="stack-dot">.</span></span></div><p>No framework to learn.<br>No runtime to commit to.<br><strong>Just the platform you already know.</strong></p><a href="${url('docs/block-architecture/')}">Meet the architecture ${arrow}</a></div></section>
<section class="showcase container" aria-labelledby="showcase-title"><div class="section-top"><div><span class="eyebrow">A few things you can make</span><h2 id="showcase-title">Small pieces. Endless possibilities.</h2></div><a class="text-link" href="${url('components/')}">Explore components <span aria-hidden="true">&rarr;</span></a></div><div class="showcase-grid">
<article class="showcase-tile showcase-intro"><div class="tile-label">A little personality</div><div class="profile-demo"><div class="profile-monogram" aria-hidden="true">b.</div><h3>Good things start<br>with good foundations.</h3><p>Your next idea deserves a simpler starting point.</p><a class="button" href="${url('docs/getting-started/')}">Get started <span aria-hidden="true">&nearr;</span></a><hr class="separator"><div class="demo-badges"><span class="badge accent">HTML-first</span><span class="badge">Yours to customize</span></div></div><div class="tile-bottom">A card, a button, a place to begin.<a href="${url('components/card/')}" aria-label="View card component">${arrow}</a></div></article>
<article class="showcase-tile showcase-faq"><div class="tile-label">Room for the details</div><div class="tile-inner"><h3>Glad you asked.</h3>${await readFile(path.join(root, 'blocks/accordion/accordion.html'), 'utf8')}</div><div class="tile-bottom">Less noise. More clarity.<a href="${url('blocks/accordion/')}" aria-label="View accordion block">${arrow}</a></div></article>
<article class="showcase-tile showcase-settings"><div class="tile-label">Make yourself at home</div><div class="settings-demo"><div class="demo-title"><span class="settings-symbol" aria-hidden="true">&#9881;</span><div><h3>Your workspace</h3><p>A few small preferences.</p></div></div><div class="field"><label for="workspace-name">Workspace name</label><input id="workspace-name" name="workspace" value="My next big idea" autocomplete="off"></div><div class="field"><label for="workspace-type">What are you building?</label><select id="workspace-type"><option>A personal website</option><option>A client project</option><option>A product landing page</option><option>Something entirely different</option></select></div><label class="check-row"><input type="checkbox" checked> Keep things simple</label><button class="button save-preferences" type="button">Save preferences <span aria-hidden="true">&#10003;</span></button></div><div class="tile-bottom">Native controls. Familiar by nature.<a href="${url('components/input/')}" aria-label="View input component">${arrow}</a></div></article>
</div></section>
<section class="featured container"><div class="section-top"><div><h2>A head start, not a constraint.</h2><p>Thoughtful blocks for the pages you want to build.</p></div><a class="text-link" href="${url('blocks/')}">All ${blocks.length} blocks <span aria-hidden="true">&rarr;</span></a></div><div class="collection-grid">${blocks.slice(0, 2).map(collectionCard).join('')}</div></section>
<section class="foundation-section container" id="architecture"><div class="foundation-copy"><span class="badge accent">HTML first. Always.</span><h2>The best dependency?<br>A web standard.</h2><p>Write meaningful content. Enhance it with small, focused blocks. Ship a website that belongs to you.</p><a class="text-link" href="${url('docs/block-architecture/')}">How it fits together <span aria-hidden="true">&rarr;</span></a><div class="compatibility"><span>Standalone websites</span><span>AEM EDS markup</span><span>Any static host</span></div></div><div class="foundation-code">${code(`<div class="accordion">
  <div>
    <div>Do I need a framework?</div>
    <div>No. Just the web.</div>
  </div>
</div>`)}<p>Real HTML. Readable before JavaScript. Better with it.</p></div></section>
<section class="template-strip container"><div><h2>Go from a block to a website.</h2><p>Start with a complete template. Keep every line of code.</p><a class="text-link" href="${url('templates/')}">Explore templates <span aria-hidden="true">&rarr;</span></a></div><div class="template-links">${[['saas', 'SaaS', 'A product worth introducing.'], ['portfolio', 'Portfolio', 'A home for your best work.'], ['blog', 'Blog', 'Good ideas need a place to live.'], ['documentation', 'Documentation', 'Make the complex feel simple.']].map(([slug, title, desc]) => `<a href="${url(`templates/${slug}/`)}"><strong>${title}</strong><span>${desc}</span>${arrow}</a>`).join('')}</div></section>
<section class="getting-started-strip container" id="get-started"><div><h2>Take a block. Make it yours.</h2><p>Open source in the making. Built in the open, for the open web.</p></div><div>${copyCommand('git clone https://github.com/gargadobe/blocks-ui.git')}<a class="text-link" href="${source}/blob/main/CONTRIBUTING.md">Build with us ${arrow}</a></div></section>`, { active: 'home' });

  for (const [folder, entries, title, description] of [
    ['blocks', blocks, 'Good websites start with good blocks.', 'Responsive, accessible, and ready to make your own. No framework required.'],
    ['components', components, 'The little things, done thoughtfully.', 'Native primitives for the interfaces you want to build. Simple by design.'],
  ]) {
    const categories = ['All', ...new Set(entries.map((item) => item.category))];
    await page(`${folder}/`, folder === 'blocks' ? 'Blocks' : 'Components', description, `<div class="collection-page container"><div class="breadcrumb-line"><a href="${base}">Home</a><span>/</span>${folder === 'blocks' ? 'Blocks' : 'Components'}</div><header class="page-intro"><span class="badge accent">${entries.length} ${folder}, all yours</span><h1>${title}</h1><p>${description}</p></header><div class="collection-tools"><div class="filter-chips" aria-label="Filter by category">${categories.map((category, i) => `<button type="button" class="filter-chip" data-filter="${category}" aria-pressed="${!i}">${category}</button>`).join('')}</div><search><label class="visually-hidden" for="collection-search">Search ${folder}</label><input type="search" id="collection-search" placeholder="Search ${folder}..." class="input"></search></div><div class="collection-count" role="status">${entries.length} ${folder}</div><div class="collection-grid">${entries.map(collectionCard).join('')}</div><div class="collection-empty" hidden><h2>No matches, yet.</h2><p>Try a different search or choose another category.</p><button class="button-secondary reset-filters">Reset filters</button></div></div>`);
  }

  for (const entry of catalog) {
    const item = items.find((item) => item.name === entry.name);
    const route = `${entry.folder}/${entry.name}/`;
    const previewControls = `<div class="preview-controls"><div class="view-tabs" role="group" aria-label="Preview display"><button type="button" class="active" data-view="preview" aria-pressed="true">Preview</button><button type="button" data-view="code" aria-pressed="false">Code</button></div><div class="device-controls" role="group" aria-label="Preview width"><button type="button" class="active" data-width="100%" aria-label="Desktop preview" aria-pressed="true">&#9635;</button><button type="button" data-width="768px" aria-label="Tablet preview" aria-pressed="false">&#9639;</button><button type="button" data-width="375px" aria-label="Mobile preview" aria-pressed="false">&#9647;</button></div><label class="variant-select">Variant <select aria-label="Block variant">${entry.variants.map((variant) => `<option>${variant}</option>`).join('')}</select></label><a class="preview-external" href="${url(`previews/${entry.name}/`)}" target="_blank" rel="noopener" aria-label="Open preview in new tab">${arrow}</a></div>`;
    const codePanels = `<div class="source-area" hidden><div class="source-tabs" role="group" aria-label="Source language">${item.files.map((file, i) => `<button type="button" data-source="${file.path.split('.').at(-1)}" aria-pressed="${!i}" class="${!i ? 'active' : ''}">${file.path.split('.').at(-1).toUpperCase()}</button>`).join('')}</div>${item.files.map((file, i) => `<div data-source-panel="${file.path.split('.').at(-1)}"${i ? ' hidden' : ''}>${code(file.content, file.path.endsWith('.js') ? 'javascript' : file.path.split('.').at(-1))}</div>`).join('')}</div>`;
    await page(route, entry.title, entry.description, `<div class="breadcrumb-line"><a href="${url(`${entry.folder}/`)}">${entry.folder === 'blocks' ? 'Blocks' : 'Components'}</a><span>/</span>${entry.title}</div><header class="doc-heading"><div class="heading-label"><span class="badge accent">${entry.category}</span><a href="${item.meta.source}">View source ${arrow}</a></div><h1>${entry.title}</h1><p>${entry.description}</p></header><section class="block-preview" id="preview">${previewControls}<div class="preview-area">${frame(entry.name, '', 'eager')}</div>${codePanels}</section><section id="installation"><h2>Installation</h2><p>Run the source CLI from a Blocks UI checkout. This package is not published to npm.</p>${copyCommand(sourceCommand(entry.name))}<p class="small muted">Or copy the source files above. Include <a href="${url('styles/tokens.css')}">tokens.css</a> and <a href="${url('styles/base.css')}">base.css</a> once in your project.</p></section><section id="usage"><h2>Usage</h2><p>${entry.folder === 'blocks' ? 'Use the authored row-and-column structure, then let the standalone runtime discover and enhance the block.' : 'Use semantic HTML and the shared foundation styles. Interactive primitives also export a decorate function.'}</p>${code(item.meta.example)}${item.files.some((file) => file.path.endsWith('.js')) ? code(`import decorate from './${entry.folder}/${entry.name}/${entry.name}.js';\n${entry.folder === 'blocks' ? `document.querySelectorAll('.${entry.name}').forEach(decorate);` : `decorate(document.querySelector('${entry.name === 'dialog' ? '.dialog-example' : entry.name === 'dropdown' ? '.dropdown' : `.${entry.name}`}'));`}`, 'javascript') : ''}</section><section id="variants"><h2>Variants</h2><p>Choose a variant in the live preview. Add its class to the authored block.</p><div class="demo-badges">${entry.variants.map((variant) => `<code class="badge">${variant}</code>`).join('')}</div></section><section id="accessibility"><h2>Accessibility &amp; behavior</h2><p>${entry.name === 'tabs' ? 'Use Left and Right Arrow to move between tabs. Home and End reach the first and last tab. Each panel is linked to its tab and hidden when inactive.' : entry.name === 'accordion' ? 'Native details and summary elements support Enter and Space. Content remains visible in authored HTML when JavaScript is unavailable.' : entry.name === 'dialog' ? 'Native dialog.showModal() provides focus containment, Escape dismissal, and automatic focus restoration. The Close dialog button is initially focused.' : entry.name === 'carousel' ? 'No autoplay. Previous and Next buttons announce the selected slide. The track is keyboard scrollable and respects reduced-motion preferences.' : entry.name === 'contact-form' ? 'Every field has a visible label and native validation. The preview does not send data. Remove data-demo and supply a secure server endpoint in your project.' : 'Semantic HTML, visible focus states, shared contrast-aware tokens, and responsive styles provide an accessible foundation. Preserve labels and heading hierarchy when customizing.'}</p><p>Multiple instances are supported. Layouts adapt to smaller viewports. No npm dependencies are required at runtime.</p></section><section id="aem"><h2>AEM usage</h2><p>${entry.folder === 'blocks' ? 'Copy the canonical CSS and JavaScript into your EDS block folder. Use the same row-and-column authoring structure shown above and let your existing AEM loader call the default decorator.' : 'Primitives belong inside authored blocks, not as nested EDS blocks. Copy their styles and markup into the parent block implementation.'}</p><div class="notice"><strong>Compatibility</strong><p>Standalone verified. EDS markup compatible. Live AEM integration has not been verified.</p></div></section><section id="related"><h2>Keep building</h2><div class="related-links">${catalog.filter((other) => other.name !== entry.name && other.folder === entry.folder).slice(0, 3).map((other) => `<a href="${url(`${other.folder}/${other.name}/`)}">${other.title} <span aria-hidden="true">&rarr;</span></a>`).join('')}</div></section><a class="edit-link" href="${source}/edit/main/${entry.folder}/${entry.name}/${entry.name}.html">Edit this example on GitHub ${arrow}</a>`, { sidebar: true, toc: toc(['Preview', 'Installation', 'Usage', 'Variants', 'Accessibility', 'AEM', 'Related']) });
  }

  for (let i = 0; i < guides.length; i++) {
    const [slug, title, description, markdown] = guides[i];
    const renderer = new marked.Renderer();
    const headings = [];
    renderer.heading = ({ tokens, depth }) => {
      const text = renderer.parser.parseInline(tokens);
      const id = text.toLowerCase().replace(/<[^>]+>/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
      headings.push([id, text]);
      return `<h${depth} id="${id}">${text}</h${depth}>`;
    };
    renderer.code = ({ text, lang }) => code(text, lang);
    const content = marked.parse(markdown, { renderer });
    await page(`docs/${slug}/`, title, description, `<div class="breadcrumb-line"><a href="${url('docs/introduction/')}">Documentation</a><span>/</span>${title}</div><header class="doc-heading"><span class="badge">The essentials</span><h1>${title}</h1><p>${description}</p></header><article class="prose">${content}</article><div class="doc-pagination">${i ? `<a href="${url(`docs/${guides[i - 1][0]}/`)}"><span>Previous</span>${guides[i - 1][1]}</a>` : '<span></span>'}${i < guides.length - 1 ? `<a href="${url(`docs/${guides[i + 1][0]}/`)}"><span>Next</span>${guides[i + 1][1]} &rarr;</a>` : ''}</div><a class="edit-link" href="${source}/edit/main/docs/content.js">Edit this page on GitHub ${arrow}</a>`, { sidebar: true, toc: `<aside class="page-toc"><p>On this page</p>${headings.map(([id, text]) => `<a href="#${id}">${text}</a>`).join('')}<hr class="separator"><a href="${url('changelog/')}">Source release 0.1.0</a></aside>` });
  }
  await buildExtras();
  await buildSample({ outDir: path.join(out, 'sample'), base: `${base}sample/`, site: { url: origin } });
  search.push({ title: 'Offroute sample website', description: 'A complete travel publication built using canonical Blocks UI blocks.', url: url('sample/'), category: 'Examples' });
  routes.push('sample/');
  const workspace = await mkdtemp(path.join(tmpdir(), 'blocks-ui-examples-'));
  try {
    for (const slug of ['hello-world', 'saas', 'portfolio', 'blog', 'documentation']) {
      await runCLI(['create', slug, '--template', slug], { cwd: workspace, log: () => {} });
      if (slug === 'hello-world') {
        const project = path.join(workspace, slug);
        await writeFile(path.join(project, 'pages/index.html'), helloHome);
        await writeFile(path.join(project, 'pages/about.html'), helloAbout);
        await writeFile(path.join(project, 'fragments/nav.html'), helloNav);
        await writeFile(path.join(project, 'styles/site.css'), `${await readFile(path.join(project, 'styles/site.css'), 'utf8')}\n${helloTheme}`);
      }
      const result = await buildSite({ root: path.join(workspace, slug), base: `${base}examples/${slug}/`, site: { url: origin } });
      await cp(result.outDir, path.join(out, 'examples', slug), { recursive: true });
    }
  } finally {
    await rm(workspace, { recursive: true, force: true });
  }
  await writeFile(path.join(out, 'search.json'), JSON.stringify(search));
  await writeFile(path.join(out, 'sitemap.xml'), `<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${routes.map((route) => `<url><loc>${origin}${url(route)}</loc></url>`).join('')}</urlset>`);
  await writeFile(path.join(out, 'robots.txt'), `User-agent: *\nAllow: /\nSitemap: ${origin}${base}sitemap.xml\nSitemap: ${origin}${base}sample/sitemap.xml\n`);
  await writeFile(path.join(out, '.nojekyll'), '');
  await writeFile(path.join(out, 'llms.txt'), `# Blocks UI\n\nNative HTML, CSS and JavaScript blocks. Source CLI only; not published to npm.\n\n${search.map((entry) => `- [${entry.title}](${origin}${entry.url}): ${entry.description}`).join('\n')}\n\nRegistry: ${origin}${base}r/registry.json\n`);
  console.log(`Built ${routes.length} pages, ${catalog.length} canonical previews, and ${items.length} registry items at ${base}`);
}

function toc(labels) {
  return `<aside class="page-toc"><p>On this page</p>${labels.map((label) => `<a href="#${label.toLowerCase()}">${label}</a>`).join('')}<hr class="separator"><a href="${url('docs/installation/')}">Need a hand installing?</a></aside>`;
}

async function buildExtras() {
  const templates = [['hello-world', 'Hello World', 'Your first website, with a step-by-step tutorial.', 'Home', 'hero'], ['saas', 'SaaS', 'A thoughtful introduction to your next product.', 'Home, features, pricing, about, contact', 'hero'], ['portfolio', 'Portfolio', 'A personal space for work worth sharing.', 'Home, projects, project details, about, contact', 'cards'], ['blog', 'Blog', 'A clear canvas for your ideas and stories.', 'Home, articles, first article, about', 'columns'], ['documentation', 'Documentation', 'Help people make the most of what you build.', 'Introduction, getting started, components, reference', 'accordion']];
  await page('templates/', 'Templates', 'Complete websites, composed from the same blocks.', `<div class="container collection-page"><div class="breadcrumb-line"><a href="${base}">Home</a><span>/</span>Templates</div><header class="page-intro"><span class="badge accent">From first block to finished site</span><h1>A place to start.<br>Room to make it yours.</h1><p>From your first page to a complete multi-page site. Real HTML. Every source file belongs to you.</p></header><div class="collection-grid">${templates.map(([slug, title, desc, pages, demo]) => `<article class="collection-card"><div class="template-preview">${frame(demo)}</div><div class="template-card-info"><span class="badge">${pages.split(',').length} ${pages.includes(',') ? 'pages' : 'page'}</span><h2><a href="${url(`templates/${slug}/`)}">${title} ${arrow}</a></h2><p>${desc}</p><p class="small muted">${pages}</p></div></article>`).join('')}</div></div>`);
  for (const [slug, title, desc, pages, demo] of templates) {
    await page(`templates/${slug}/`, `${title} template`, desc, `<div class="container template-detail"><div class="breadcrumb-line"><a href="${url('templates/')}">Templates</a><span>/</span>${title}</div><header class="page-intro"><span class="badge accent">${pages.includes(',') ? 'Multi-page' : 'One-page'} starter</span><h1>${title}</h1><p>${desc}</p></header>${slug === 'hello-world' ? `<p class="notice">New to Blocks UI? <a href="${url('docs/hello-world/')}">Follow the Hello World tutorial</a> to turn this minimal starter into the finished two-page example.</p>` : ''}<h2>Included pages</h2><p>${pages}.</p><h2>Create your website</h2>${copyCommand(`node packages/cli/index.js create my-${slug} --template ${slug}`)}<p>Run from your Blocks UI checkout. Then install the generated project's development dependencies and start the local server.</p>${code(`cd my-${slug}\nnpm install\nnpm run dev`, 'bash')}<div class="notice"><strong>Built from the same blocks.</strong><p>The preview below shows one canonical block used by this starter. Open the finished website example to see what you can build.</p></div><p><a class="button" href="${url(`examples/${slug}/`)}">Open website example ${arrow}</a> <a class="button-secondary" href="${source}/tree/main/templates/${slug}">View template source ${arrow}</a></p><div class="block-preview">${frame(demo, '', 'eager')}</div><h2>Make it yours</h2><p>Edit pages in <code>pages/</code>, shared content in <code>fragments/</code>, and the document shell in <code>layouts/</code>. Blocks live in your own source tree. Run <code>npm run build</code> and deploy <code>dist/</code> anywhere.</p></div>`);
  }
  await page('examples/', 'Examples', 'See canonical blocks composed into multi-page websites.', `<div class="container collection-page"><header class="page-intro"><h1>One collection.<br>Many possibilities.</h1><p>Complete, generated websites using the canonical library.</p></header><div class="template-links"><a href="${url('sample/')}"><strong>Offroute</strong><span>A complete travel publication with destination guides, search, and a saved shortlist.</span>${arrow}</a>${templates.map(([slug, title, desc]) => `<a href="${url(`examples/${slug}/`)}"><strong>${title}</strong><span>${desc}</span>${arrow}</a>`).join('')}</div></div>`);
  await page('themes/', 'Themes', 'A few tokens can change everything.', `<div class="container theme-page"><header class="page-intro"><span class="badge accent">A different point of view</span><h1>Same blocks.<br>Your signature.</h1><p>Adjust the foundation, preview the result, and take the CSS with you.</p></header><div class="theme-workbench"><section class="theme-settings"><h2>Make it yours</h2><div class="field"><label for="theme-accent">Primary color</label><select id="theme-accent"><option value="#36513b">Forest</option><option value="#20201e">Graphite</option><option value="#295d83">Ocean</option><option value="#8b3641">Rose</option><option value="#76512b">Amber</option></select></div><div class="field"><label for="theme-radius">Corner radius <output id="radius-value">10px</output></label><input id="theme-radius" type="range" min="0" max="24" value="10"></div><div class="field"><label for="theme-spacing">Base spacing <output id="spacing-value">4px</output></label><input id="theme-spacing" type="range" min="3" max="8" value="4"></div><button class="button export-theme" type="button">Copy theme CSS</button><button class="button-secondary reset-theme" type="button">Reset theme</button><p class="small muted">Color palettes use high-contrast foregrounds. Recheck accessibility after your own changes.</p></section><section class="theme-live"><h2 class="visually-hidden">Live theme preview</h2>${frame('hero', '', 'eager')}${frame('tabs', '', 'eager')}<div class="theme-code">${code(':root {\\n  --primary: #36513b;\\n  --primary-foreground: #fdfdfc;\\n  --radius: 10px;\\n  --space: 4px;\\n}'.replaceAll('\\n', '\n'), 'css')}</div></section></div></div>`);
  await page('playground/', 'Playground', 'A small sandbox for your next idea.', `<div class="container playground-page"><header class="page-intro"><span class="badge accent">Try it in the browser</span><h1>What will you make?</h1><p>Start with a block. Edit the HTML. See where it takes you.</p></header><div class="playground-toolbar"><div class="field"><label for="playground-block">Starting block</label><select id="playground-block">${blocks.map((entry) => `<option value="${entry.name}">${entry.title}</option>`).join('')}</select></div><button class="button run-playground" type="button">Run preview <span aria-hidden="true">&rarr;</span></button><button class="button-secondary copy-playground" type="button">Copy HTML</button><button class="button-secondary reset-playground" type="button">Reset</button></div><p class="small muted">Edits stay in your browser. The preview is sandboxed. Authored scripts, forms, and top-level navigation are disabled.</p><div class="playground-grid"><div class="playground-editor"><label for="playground-html">HTML source</label><textarea id="playground-html" spellcheck="false" aria-describedby="playground-help"></textarea><p id="playground-help">Edit semantic HTML, then choose Run preview. Changes are not published.</p></div><div class="playground-preview"><span>Live result</span><iframe id="playground-result" title="Sandboxed HTML preview" sandbox="allow-scripts"></iframe></div></div><p class="playground-status" role="status"></p></div>`);
  await page('changelog/', 'Changelog', 'Small, considered steps forward.', `<div class="container prose standalone-prose"><header class="page-intro"><h1>Changelog</h1><p>The story so far.</p></header><span class="badge accent">Source release 0.1.0</span><h2>Foundations, in the open.</h2><p>Initial implementation of the Blocks UI PRD: canonical blocks and primitives, standalone loader, source registry, local installation CLI, multi-page website generation, templates, and this documentation website.</p><h2>What is not claimed</h2><p>No published npm package, deployed AEM integration, visual site builder, backend authentication, or form submission service. Licensing approval is pending. Lighthouse measurements are lab checks, not field performance guarantees.</p><a class="button-secondary" href="${source}/commits/main/">View commit history ${arrow}</a></div>`);
  await page('404.html', 'Page not found', 'This page has not been built yet.', `<section class="container not-found"><span class="badge">404</span><h1>A block is missing.</h1><p>The page you are looking for may have moved, or never made it out of the editor.</p><a class="button" href="${base}">Back to home <span aria-hidden="true">&rarr;</span></a></section>`);
}

await build();
