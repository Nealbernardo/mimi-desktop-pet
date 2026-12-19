// Search box + results list for Mimi's finder helper.

const api = window.mimi;
const $ = (id) => document.getElementById(id);

const inputView = $('input-view');
const resultsView = $('results-view');
const q = $('q');
const list = $('list');
let items = [];
let active = 0;

const FOLDER_ICON = `<svg class="icon" viewBox="0 0 32 32"><path class="f-back" d="M3 8 a2 2 0 0 1 2 -2 h7 l3 3 h12 a2 2 0 0 1 2 2 v13 a2 2 0 0 1 -2 2 h-22 a2 2 0 0 1 -2 -2 z"/><path class="f-front" d="M3 12 h26 v12 a2 2 0 0 1 -2 2 h-22 a2 2 0 0 1 -2 -2 z"/></svg>`;
const FILE_ICON = `<svg class="icon" viewBox="0 0 32 32"><path class="doc" d="M8 3 h11 l6 6 v18 a2 2 0 0 1 -2 2 h-15 a2 2 0 0 1 -2 -2 v-22 a2 2 0 0 1 2 -2 z"/><path class="doc-fold" d="M19 3 v6 h6 z"/><line class="doc-line" x1="10" y1="15" x2="21" y2="15"/><line class="doc-line" x1="10" y1="19" x2="21" y2="19"/><line class="doc-line" x1="10" y1="23" x2="17" y2="23"/></svg>`;

const APP_ICON = `<svg class="icon" viewBox="0 0 32 32"><rect class="app-bg" x="3" y="5" width="26" height="22" rx="5"/><rect class="app-bar" x="3" y="5" width="26" height="6" rx="3"/><circle class="app-dot" cx="8" cy="8" r="1.3"/><circle class="app-dot" cx="12" cy="8" r="1.3"/><path class="app-play" d="M13 15 l7 4 l-7 4 z"/></svg>`;

function shortPath(full, home) {
  const parent = full.slice(0, Math.max(full.lastIndexOf('\\'), full.lastIndexOf('/')));
  if (home && parent.toLowerCase().startsWith(home.toLowerCase())) return '~' + parent.slice(home.length);
  return parent;
}

function setActive(i) {
  if (!items.length) return;
  active = (i + items.length) % items.length;
  [...list.children].forEach((li, k) => li.classList.toggle('active', k === active));
  list.children[active].scrollIntoView({ block: 'nearest' });
}

function showInput() {
  resultsView.classList.add('hidden');
  inputView.classList.remove('hidden');
  q.value = '';
  setTimeout(() => q.focus(), 30);
}

function showResults({ term, home, results, kind }) {
  inputView.classList.add('hidden');
  resultsView.classList.remove('hidden');
  items = results;
  active = 0;
  const isApps = kind === 'app';
  $('title').textContent = results.length
    ? (isApps ? `Apps matching “${term}”` : `Found ${results.length} for “${term}”`)
    : `“${term}”`;
  $('sub').textContent = results.length ? (isApps ? 'Click the one to open' : 'Click to open in File Explorer') : '';
  $('empty').classList.toggle('hidden', results.length > 0);
  $('hint').classList.toggle('hidden', results.length === 0);
  list.textContent = '';
  for (const r of results) {
    const li = document.createElement('li');
    li.innerHTML = r.kind === 'app' ? APP_ICON : r.isDir ? FOLDER_ICON : FILE_ICON;
    const meta = document.createElement('div');
    meta.className = 'meta';
    const name = document.createElement('div');
    name.className = 'name';
    name.textContent = r.name; // textContent: file names are never treated as HTML
    const p = document.createElement('div');
    p.className = 'path';
    p.textContent = r.kind === 'app' ? (r.path ? 'Shortcut' : 'App') : '\u200E' + shortPath(r.path, home);
    p.title = r.path || r.name;
    meta.append(name, p);
    li.append(meta);
    li.addEventListener('click', () => api.finderOpenItem(r.i));
    li.addEventListener('mousemove', () => setActive(results.indexOf(r)));
    list.append(li);
  }
  setActive(0);
  resultsView.focus();
}

inputView.addEventListener('submit', (e) => {
  e.preventDefault();
  const value = q.value.trim();
  if (value) api.finderSubmit(value);
});

$('close').addEventListener('click', () => api.finderClose());

window.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') return api.finderClose();
  if (resultsView.classList.contains('hidden')) return;
  if (e.key === 'ArrowDown') { e.preventDefault(); setActive(active + 1); }
  if (e.key === 'ArrowUp') { e.preventDefault(); setActive(active - 1); }
  if (e.key === 'Enter' && items[active]) api.finderOpenItem(items[active].i);
});

api.onFinderView((view) => (view.mode === 'results' ? showResults(view) : showInput()));
