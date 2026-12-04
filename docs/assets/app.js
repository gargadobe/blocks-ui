import { loadBlocks } from '../../runtime/loader.js';

const base = document.body.dataset.base;
const $ = (selector, root = document) => root.querySelector(selector);
const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];
let toastTimer;
function notify(message) {
  const toast = $('.toast');
  toast.textContent = message;
  toast.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { toast.hidden = true; }, 3500);
}
async function copy(text) {
  try { await navigator.clipboard.writeText(text); notify('Copied to clipboard.'); }
  catch { notify('Clipboard unavailable. Select the code and copy it manually.'); }
}
function broadcast(message) {
  $$('[data-preview-frame]').forEach((frame) => frame.contentWindow?.postMessage(message, location.origin));
}
function theme() { return document.documentElement.dataset.theme || 'system'; }
function setTheme(value) {
  if (value === 'system') delete document.documentElement.dataset.theme;
  else document.documentElement.dataset.theme = value;
  try { localStorage.setItem('blocks-theme', value); } catch { /* Persistence is optional. */ }
  broadcast({ type: 'theme', value });
  $('.theme-toggle').setAttribute('aria-label', `Change color theme, current: ${value}`);
}
$('.theme-toggle')?.addEventListener('click', () => {
  const values = ['system', 'light', 'dark'];
  const value = values[(values.indexOf(theme()) + 1) % values.length];
  setTheme(value);
  notify(`Color theme: ${value}.`);
});
$('.theme-toggle')?.setAttribute('aria-label', `Change color theme, current: ${theme()}`);
$$('[data-preview-frame]').forEach((frame) => frame.addEventListener('load', () => {
  frame.contentWindow.postMessage({ type: 'theme', value: theme() }, location.origin);
}));

const mobileMenu = $('.mobile-menu');
mobileMenu?.addEventListener('click', () => {
  const expanded = mobileMenu.getAttribute('aria-expanded') !== 'true';
  mobileMenu.setAttribute('aria-expanded', String(expanded));
  mobileMenu.setAttribute('aria-label', expanded ? 'Close navigation' : 'Open navigation');
  $('#mobile-nav').hidden = !expanded;
});
document.addEventListener('keydown', (event) => {
  if (event.key === 'Escape' && mobileMenu?.getAttribute('aria-expanded') === 'true') {
    mobileMenu.click();
    mobileMenu.focus();
  }
});

$$('.copy-code').forEach((button) => button.addEventListener('click', () => copy($('code', button.parentElement).textContent)));
$$('.copy-inline').forEach((button) => button.addEventListener('click', () => copy($('code', button.parentElement).textContent)));
$('.save-preferences')?.addEventListener('click', () => {
  try {
    localStorage.setItem('blocks-demo-preferences', JSON.stringify({ name: $('#workspace-name').value, type: $('#workspace-type').value, simple: $('.check-row input').checked }));
    notify('Preferences saved in this browser.');
  } catch { notify('Preferences updated for this visit. Browser storage is unavailable.'); }
});
try {
  const saved = JSON.parse(localStorage.getItem('blocks-demo-preferences') || 'null');
  if (saved && $('#workspace-name')) {
    $('#workspace-name').value = saved.name;
    $('#workspace-type').value = saved.type;
    $('.check-row input').checked = saved.simple;
  }
} catch { /* Ignore incomplete local demo preferences. */ }

const searchDialog = $('.search-dialog');
let searchIndex;
let searchRequest;
const searchInput = $('#global-search');
const results = $('.search-results');
function renderResults() {
  results.replaceChildren();
  const query = searchInput.value.trim().toLowerCase();
  const entries = (searchIndex || []).filter((entry) => `${entry.title} ${entry.description}`.toLowerCase().includes(query)).slice(0, 9);
  for (const entry of entries) {
    const link = document.createElement('a');
    link.href = entry.url;
    const row = document.createElement('div');
    row.setAttribute('role', 'listitem');
    const label = document.createElement('strong');
    label.textContent = entry.title;
    const category = document.createElement('span');
    category.textContent = entry.category;
    link.append(label, category);
    row.append(link);
    results.append(row);
  }
  if (!entries.length) {
    const empty = document.createElement('p');
    empty.textContent = 'No results. Try a block name or a broader search.';
    results.append(empty);
  }
}
async function openSearch() {
  searchDialog.showModal();
  if (!searchIndex) {
    results.textContent = 'Loading the search index...';
    try {
      searchRequest ||= fetch(`${base}search.json`).then((response) => {
        if (!response.ok) throw new Error('Search index unavailable');
        return response.json();
      });
      searchIndex = await searchRequest;
    } catch {
      searchRequest = undefined;
      results.textContent = 'Search could not load. Close and reopen to retry, or use the documentation navigation.';
      return;
    }
  }
  renderResults();
}
$$('[data-search-open]').forEach((button) => button.addEventListener('click', openSearch));
document.addEventListener('keydown', (event) => {
  if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
    event.preventDefault();
    if (searchDialog.open) searchDialog.close();
    else openSearch();
  }
});
searchInput?.addEventListener('input', renderResults);
searchInput?.addEventListener('keydown', (event) => {
  if (event.key === 'ArrowDown') { event.preventDefault(); $('a', results)?.focus(); }
  if (event.key === 'Enter' && !event.isComposing) { event.preventDefault(); $('a', results)?.click(); }
});

let category = 'All';
function filterCollection() {
  const query = $('#collection-search')?.value.trim().toLowerCase() || '';
  let count = 0;
  $$('.collection-card[data-name]').forEach((card) => {
    card.hidden = !((category === 'All' || card.dataset.category === category) && card.dataset.name.includes(query));
    if (!card.hidden) count++;
  });
  if ($('.collection-count')) $('.collection-count').textContent = `${count} ${location.pathname.includes('/components') ? 'components' : 'blocks'}`;
  if ($('.collection-empty')) $('.collection-empty').hidden = count !== 0;
}
$$('[data-filter]').forEach((button) => button.addEventListener('click', () => {
  category = button.dataset.filter;
  $$('[data-filter]').forEach((item) => item.setAttribute('aria-pressed', String(item === button)));
  filterCollection();
}));
$('#collection-search')?.addEventListener('input', filterCollection);
$('.reset-filters')?.addEventListener('click', () => {
  $('#collection-search').value = '';
  $('[data-filter="All"]').click();
});

$$('[data-view]').forEach((button) => button.addEventListener('click', () => {
  const parent = button.closest('.block-preview');
  $$('[data-view]', parent).forEach((item) => {
    item.classList.toggle('active', item === button);
    item.setAttribute('aria-pressed', String(item === button));
  });
  $('.preview-area', parent).hidden = button.dataset.view !== 'preview';
  $('.source-area', parent).hidden = button.dataset.view !== 'code';
}));
$$('[data-source]').forEach((button) => button.addEventListener('click', () => {
  const parent = button.closest('.source-area');
  $$('[data-source]', parent).forEach((item) => {
    item.classList.toggle('active', item === button);
    item.setAttribute('aria-pressed', String(item === button));
  });
  $$('[data-source-panel]', parent).forEach((panel) => { panel.hidden = panel.dataset.sourcePanel !== button.dataset.source; });
}));
$$('[data-width]').forEach((button) => button.addEventListener('click', () => {
  const parent = button.closest('.block-preview');
  $$('[data-width]', parent).forEach((item) => {
    item.classList.toggle('active', item === button);
    item.setAttribute('aria-pressed', String(item === button));
  });
  $('.preview-area iframe', parent).style.width = button.dataset.width;
}));
$('.variant-select select')?.addEventListener('change', (event) => {
  $('.preview-area iframe').contentWindow.postMessage({ type: 'variant', value: event.target.value }, location.origin);
});

if ($('.theme-workbench')) {
  let css = '';
  const update = () => {
    const values = { '--primary': $('#theme-accent').value, '--primary-foreground': '#fdfdfc', '--radius': `${$('#theme-radius').value}px`, '--space': `${$('#theme-spacing').value}px` };
    $('#radius-value').textContent = values['--radius'];
    $('#spacing-value').textContent = values['--space'];
    css = `:root {\n${Object.entries(values).map(([key, value]) => `  ${key}: ${value};`).join('\n')}\n}`;
    $('.theme-code code').textContent = css;
    broadcast({ type: 'tokens', value: values });
  };
  $$('.theme-settings input, .theme-settings select').forEach((input) => input.addEventListener('input', update));
  $$('[data-preview-frame]').forEach((frame) => frame.addEventListener('load', update));
  $('.export-theme').addEventListener('click', () => copy(css));
  $('.reset-theme').addEventListener('click', () => {
    $('#theme-accent').value = '#36513b';
    $('#theme-radius').value = '10';
    $('#theme-spacing').value = '4';
    update();
  });
  update();
}

if ($('#playground-html')) {
  const select = $('#playground-block');
  const textarea = $('#playground-html');
  const status = $('.playground-status');
  let item;
  let request = 0;
  const render = () => {
    if (!item) return;
    const parsed = new DOMParser().parseFromString(textarea.value, 'text/html');
    parsed.querySelectorAll('script, iframe, object, embed, base, meta, link').forEach((node) => node.remove());
    parsed.querySelectorAll('*').forEach((node) => [...node.attributes].forEach((attribute) => {
      if (attribute.name.startsWith('on') || /^(?:javascript|vbscript):/i.test(attribute.value.trim())) node.removeAttribute(attribute.name);
    }));
    const styles = item.files.filter((file) => file.path.endsWith('.css')).map((file) => file.content).join('\n');
    const module = item.files.find((file) => file.path.endsWith('.js'))?.content.replace('export default function', 'function') || '';
    const safeScript = `${module}\nif(typeof decorate === 'function') decorate(document.querySelector('main > *'));`.replaceAll('</script', '<\\/script');
    $('#playground-result').srcdoc = `<!doctype html><html lang="en" data-theme="${theme()}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Playground result</title><link rel="stylesheet" href="${location.origin}${base}styles/tokens.css"><link rel="stylesheet" href="${location.origin}${base}styles/base.css"><style>body{padding:24px}${styles.replaceAll('</style', '<\\/style')}</style></head><body><main>${parsed.body.innerHTML}</main><script type="module">${safeScript}</script></body></html>`;
    status.textContent = 'Preview updated. Changes are local to this browser.';
  };
  const load = async () => {
    const id = ++request;
    status.textContent = 'Loading block source...';
    try {
      const response = await fetch(`${base}r/${select.value}.json`);
      if (!response.ok) throw new Error('Missing block');
      const result = await response.json();
      if (id !== request) return;
      item = result;
      textarea.value = item.meta.example;
      render();
    } catch { status.textContent = 'Could not load this block. Try selecting it again.'; }
  };
  select.addEventListener('change', load);
  $('.run-playground').addEventListener('click', render);
  $('.copy-playground').addEventListener('click', () => copy(textarea.value));
  $('.reset-playground').addEventListener('click', load);
  await load();
}

await loadBlocks(document);
