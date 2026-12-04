import { registerCleanup } from './lifecycle.js';
export { decorateSections } from './sections.js';
export { destroyBlock } from './lifecycle.js';

export const blockNames = ['header', 'footer', 'hero', 'cards', 'columns', 'accordion', 'tabs', 'carousel', 'cta', 'pricing', 'testimonials', 'contact-form', 'feature-grid', 'gallery', 'logo-cloud', 'breadcrumb'];
const modules = new Map();
const styles = new Map();
const instances = new WeakMap();
let config = { base: new URL('../', import.meta.url).href, names: blockNames };

export function configure(options = {}) {
  config = { ...config, ...options };
  config.base = new URL(config.base, document.baseURI).href.replace(/\/?$/, '/');
}

export function decorateBlock(block) {
  const name = block.dataset.blockName || [...block.classList].find((item) => config.names.includes(item));
  if (!config.names.includes(name)) return null;
  block.dataset.blockName = name;
  block.dataset.blockStatus ||= 'initialized';
  return name;
}

export function loadCSS(url) {
  if (!styles.has(url)) {
    const promise = new Promise((resolve, reject) => {
      const link = document.createElement('link');
      link.rel = 'stylesheet';
      link.href = url;
      link.onload = resolve;
      link.onerror = () => { link.remove(); styles.delete(url); reject(new Error(`Unable to load ${url}`)); };
      document.head.append(link);
    });
    styles.set(url, promise);
  }
  return styles.get(url);
}

export function loadBlock(block) {
  if (instances.has(block)) return instances.get(block);
  const name = decorateBlock(block);
  if (!name || block.dataset.blockStatus === 'loaded') return Promise.resolve(block);
  const task = (async () => {
    block.dataset.blockStatus = 'loading';
    try {
      const url = `${config.base}blocks/${name}/${name}`;
      if (!modules.has(url)) modules.set(url, import(`${url}.js`).catch((error) => { modules.delete(url); throw error; }));
      const [module] = await Promise.all([modules.get(url), loadCSS(`${url}.css`)]);
      const cleanup = await module.default(block);
      if (typeof cleanup === 'function') registerCleanup(block, cleanup);
      block.dataset.blockStatus = 'loaded';
      block.dispatchEvent(new CustomEvent('block:loaded', { bubbles: true }));
    } catch (error) {
      block.dataset.blockStatus = 'error';
      block.dispatchEvent(new CustomEvent('block:error', { detail: error, bubbles: true }));
      console.error(`Blocks UI: ${name}`, error);
    } finally {
      instances.delete(block);
    }
    return block;
  })();
  instances.set(block, task);
  return task;
}

export function discoverBlocks(root = document) {
  const selector = config.names.map((name) => `.${name},[data-block-name="${name}"]`).join(',');
  return [...(root.matches?.(selector) ? [root] : []), ...root.querySelectorAll(selector)];
}

export async function loadBlocks(root = document, filter = () => true) {
  return Promise.all(discoverBlocks(root).filter(filter).map(loadBlock));
}

export function loadEager(root = document) {
  return loadBlocks(root, (block) => block.dataset.loading === 'eager');
}

export function loadLazy(root = document) {
  const blocks = discoverBlocks(root).filter((block) => block.dataset.loading !== 'eager');
  if (!('IntersectionObserver' in window)) {
    blocks.forEach(loadBlock);
    return () => {};
  }
  const observer = new IntersectionObserver((entries) => entries.forEach((entry) => {
    if (entry.isIntersecting) { loadBlock(entry.target); observer.unobserve(entry.target); }
  }), { rootMargin: '250px' });
  blocks.forEach((block) => observer.observe(block));
  return () => observer.disconnect();
}

export function loadDelayed(root = document) {
  const observer = new MutationObserver((mutations) => {
    mutations.forEach((mutation) => mutation.addedNodes.forEach((node) => {
      if (node.nodeType === 1) loadBlocks(node);
    }));
  });
  observer.observe(root, { childList: true, subtree: true });
  return () => observer.disconnect();
}
