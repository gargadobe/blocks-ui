import { configure, loadEager, loadLazy } from '../../runtime/loader.js';

configure({ base: new URL('../../', import.meta.url).href });
const base = document.body.dataset.base;
const $ = (selector) => document.querySelector(selector);
const $$ = (selector) => [...document.querySelectorAll(selector)];
const places = {
  dolomites: { title: 'The Dolomites', country: 'Italy' },
  highlands: { title: 'The Highlands', country: 'Scotland' },
  'black-forest': { title: 'The Black Forest', country: 'Germany' },
  bled: { title: 'Around Lake Bled', country: 'Slovenia' },
};
const storageKey = 'offroute-shortlist';
let saved = new Set();
let persistent = true;
let toastTimer;
function readSaved(value) {
  try {
    const data = JSON.parse(value || '[]');
    return new Set(Array.isArray(data) ? data.filter((id) => typeof id === 'string' && Object.hasOwn(places, id)) : []);
  } catch { return new Set(); }
}
try { saved = readSaved(localStorage.getItem(storageKey)); } catch { persistent = false; }
function notify(message) {
  const toast = $('.sample-toast');
  toast.textContent = message;
  toast.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { toast.hidden = true; }, 3500);
}
function writeSaved() {
  try { localStorage.setItem(storageKey, JSON.stringify([...saved])); }
  catch { persistent = false; }
}
function syncSaved() {
  $$('.saved-count').forEach((count) => { count.textContent = saved.size; });
  $$('[data-save]').forEach((button) => {
    const active = saved.has(button.dataset.save);
    button.setAttribute('aria-pressed', String(active));
    button.setAttribute('aria-label', `${active ? 'Saved place' : 'Save place'}: ${places[button.dataset.save].title}`);
    button.textContent = active ? 'Saved place \u2212' : 'Save place +';
  });
}
function cardContainer(article) {
  return article.closest('li') || article.parentElement.parentElement;
}
let landscape = 'all';
const query = new URLSearchParams(location.search);
if (['all', 'mountains', 'forest', 'lakes'].includes(query.get('landscape'))) landscape = query.get('landscape');
if ($('#place-search')) $('#place-search').value = query.get('q') || '';
function filterPlaces(updateURL = false) {
  const onlySaved = Boolean($('[data-shortlist]'));
  const search = $('#place-search')?.value.trim().toLowerCase() || '';
  let visible = 0;
  $$('[data-place]').forEach((article) => {
    const show = onlySaved ? saved.has(article.dataset.place) : (!search || article.dataset.search.includes(search)) && (landscape === 'all' || article.dataset.landscape === landscape);
    cardContainer(article).hidden = !show;
    if (show) visible++;
  });
  if ($('[data-results]')) $('[data-results]').textContent = onlySaved ? `${visible} ${visible === 1 ? 'place' : 'places'} for another day` : `${visible} ${visible === 1 ? 'place' : 'places'} to wander`;
  if ($('[data-empty]')) $('[data-empty]').hidden = visible !== 0;
  if ($('[data-export]')) $('[data-export]').disabled = !saved.size;
  $$('[data-filter]').forEach((button) => button.setAttribute('aria-pressed', String(button.dataset.filter === landscape)));
  if (updateURL && $('[data-discovery]')) {
    const params = new URLSearchParams();
    if (landscape !== 'all') params.set('landscape', landscape);
    if (search) params.set('q', $('#place-search').value.trim());
    history.replaceState(null, '', `${location.pathname}${params.size ? `?${params}` : ''}`);
  }
}
$$('[data-save]').forEach((button) => button.addEventListener('click', () => {
  const id = button.dataset.save;
  if (saved.has(id)) saved.delete(id);
  else saved.add(id);
  writeSaved();
  syncSaved();
  if ($('[data-shortlist]')) {
    const card = cardContainer(button.closest('[data-place]'));
    const next = [...card.parentElement.children].find((item) => item !== card && !item.hidden)?.querySelector('[data-save]');
    filterPlaces();
    if (card.hidden) (next || $('[data-empty] a'))?.focus();
  }
  notify(`${places[id].title} ${saved.has(id) ? 'saved to' : 'removed from'} your shortlist.${persistent ? '' : ' Browser storage is unavailable; changes last for this visit.'}`);
}));
$$('[data-filter]').forEach((button) => button.addEventListener('click', () => {
  landscape = button.dataset.filter;
  filterPlaces(true);
}));
$('#place-search')?.addEventListener('input', () => filterPlaces(true));
$('[data-reset]')?.addEventListener('click', () => {
  landscape = 'all';
  $('#place-search').value = '';
  filterPlaces(true);
});
$('[data-export]')?.addEventListener('click', () => {
  const text = `OFFROUTE\nYour places for another day\n\n${[...saved].map((id) => `${places[id].title}, ${places[id].country}\n${new URL(`${base}places/${id}/`, location.origin).href}`).join('\n\n')}\n\nAn inspiration list, not a booking or an itinerary.\nCheck current local information before traveling.\n`;
  const url = URL.createObjectURL(new Blob([text], { type: 'text/plain;charset=utf-8' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = 'offroute-shortlist.txt';
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  notify('Your shortlist is ready to keep.');
});
window.addEventListener('storage', (event) => {
  if (event.key !== storageKey && event.key !== null) return;
  saved = readSaved(event.newValue);
  syncSaved();
  if ($('[data-shortlist]')) filterPlaces();
});
function currentTheme() { return document.documentElement.dataset.theme || 'system'; }
function updateThemeLabel() { $('.theme-switch').textContent = `Theme: ${currentTheme()}`; }
$('.theme-switch').addEventListener('click', () => {
  const values = ['system', 'light', 'dark'];
  const next = values[(values.indexOf(currentTheme()) + 1) % values.length];
  if (next === 'system') delete document.documentElement.dataset.theme;
  else document.documentElement.dataset.theme = next;
  try { localStorage.setItem('offroute-theme', next); } catch { /* Persistence is optional. */ }
  updateThemeLabel();
});
$$('.site-nav nav a').forEach((link) => {
  const current = new URL(link.href).pathname;
  if (location.pathname.startsWith(current)) link.setAttribute('aria-current', 'page');
});
syncSaved();
updateThemeLabel();
await loadEager(document);
if ($('[data-discovery]') || $('[data-shortlist]')) filterPlaces();
loadLazy(document);
