// Settings window: every change is applied live and saved automatically.

const api = window.mimi;
const $ = (id) => document.getElementById(id);

const PRESET_COLORS = ['#ffc8dd', '#bde0fe', '#caffbf', '#fdffb6', '#e4c1f9', '#ffd6a5', '#f1f1f1'];
const SELECTS = ['skin', 'personality', 'frequency'];
const CHECKS = ['randomMovement', 'visible', 'alwaysOnTop', 'autoLaunch'];
const RANGES = {
  size: (v) => `${Math.round(v * 100)}%`,
  speed: (v) => `${Number(v).toFixed(1)}×`,
  sleepAfterMinutes: (v) => `${v} min`,
};

const swatches = $('swatches');
for (const hex of PRESET_COLORS) {
  const b = document.createElement('button');
  b.className = 'swatch';
  b.style.background = hex;
  b.dataset.color = hex;
  b.title = hex;
  b.addEventListener('click', () => api.setSettings({ color: hex }));
  swatches.appendChild(b);
}

function fill(s) {
  for (const id of SELECTS) $(id).value = s[id];
  for (const id of CHECKS) $(id).checked = !!s[id];
  for (const [id, fmt] of Object.entries(RANGES)) {
    if (document.activeElement !== $(id)) $(id).value = s[id];
    $(`${id}-val`).textContent = fmt(s[id]);
  }
  $('color').value = s.color;
  for (const b of swatches.children) b.classList.toggle('active', b.dataset.color === s.color);
}

for (const id of SELECTS) {
  $(id).addEventListener('change', (e) => api.setSettings({ [id]: e.target.value }));
}
for (const id of CHECKS) {
  $(id).addEventListener('change', (e) => api.setSettings({ [id]: e.target.checked }));
}
for (const [id, fmt] of Object.entries(RANGES)) {
  $(id).addEventListener('input', (e) => {
    $(`${id}-val`).textContent = fmt(e.target.value);
    api.setSettings({ [id]: Number(e.target.value) });
  });
}
$('color').addEventListener('input', (e) => api.setSettings({ color: e.target.value }));
$('find-now').addEventListener('click', () => api.openFinder());
$('reset-pos').addEventListener('click', () => api.resetPosition());
$('reset-all').addEventListener('click', async () => fill(await api.resetSettings()));

fill(await api.getSettings());
api.onSettings(fill);
