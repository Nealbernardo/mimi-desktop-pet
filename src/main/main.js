'use strict';

// Mimi - main process.
// Owns the transparent pet window, the settings window, the tray, window movement
// (walking / jumping / dragging), cursor + idle polling and settings persistence.

const { app, BrowserWindow, ipcMain, screen, powerMonitor, globalShortcut, shell } = require('electron');
const path = require('path');
const { Store } = require('./store');
const { createTray } = require('./tray');
const { buildContextMenu } = require('./contextMenu');
const { searchFiles } = require('./finder');
const apps = require('./apps');

const BASE_SIZE = 150; // window size in DIPs at size = 1 (bigger number = bigger Mimi)
const FIND_HOTKEY = 'Control+Alt+F';
const SRC = path.join(__dirname, '..');
const ASSETS = path.join(__dirname, '..', '..', 'assets');
const PRELOAD = path.join(SRC, 'preload', 'preload.js');

let store = null;
let petWin = null;
let settingsWin = null;
let trayCtl = null;
let dragTimer = null;
let cursorTimer = null;
let idleSeconds = 0;
let lastIdleCheck = 0;
let quitting = false;
let finderWin = null;
let finderMode = 'input';
let search = null; // { id, controller, result, shown, fallback }
let searchSeq = 0;

if (process.platform === 'win32') app.setAppUserModelId('com.mimi.desktoppet');

if (!app.requestSingleInstanceLock()) {
  app.quit();
} else {
  app.on('second-instance', () => setVisible(true));
}

// ---------------------------------------------------------------- geometry

const petSize = () => Math.round(BASE_SIZE * store.get('size'));
const alive = (win) => win && !win.isDestroyed();

function clampToWorkArea(x, y, w, h) {
  const display = screen.getDisplayNearestPoint({ x: Math.round(x + w / 2), y: Math.round(y + h / 2) });
  const a = display.workArea;
  const maxX = a.x + a.width - w;
  const maxY = a.y + a.height - h;
  return {
    x: Math.round(Math.min(Math.max(x, a.x), maxX)),
    y: Math.round(Math.min(Math.max(y, a.y), maxY)),
    hitLeft: x <= a.x,
    hitRight: x >= maxX,
    hitTop: y <= a.y,
    hitBottom: y >= maxY,
  };
}

function cornerPosition(size) {
  const a = screen.getPrimaryDisplay().workArea;
  return { x: a.x + a.width - size - 80, y: a.y + a.height - size };
}

function initialPosition(size) {
  const saved = store.get('position');
  if (saved) {
    const cx = saved.x + size / 2;
    const cy = saved.y + size / 2;
    const onSomeDisplay = screen.getAllDisplays().some(({ workArea: a }) =>
      cx >= a.x && cx <= a.x + a.width && cy >= a.y && cy <= a.y + a.height);
    if (onSomeDisplay) {
      const c = clampToWorkArea(saved.x, saved.y, size, size);
      return { x: c.x, y: c.y };
    }
  }
  return cornerPosition(size);
}

// setBounds with an explicit size avoids the Windows mixed-DPI "growing window" bug.
function placePet(x, y) {
  const s = petSize();
  petWin.setBounds({ x: Math.round(x), y: Math.round(y), width: s, height: s });
}

function savePosition() {
  if (!alive(petWin)) return;
  const b = petWin.getBounds();
  store.set({ position: { x: b.x, y: b.y } });
}

function ensureOnScreen() {
  if (!alive(petWin)) return;
  const b = petWin.getBounds();
  const c = clampToWorkArea(b.x, b.y, b.width, b.height);
  placePet(c.x, c.y);
  savePosition();
}

// ---------------------------------------------------------------- windows

function createPetWindow() {
  const size = petSize();
  const pos = initialPosition(size);

  petWin = new BrowserWindow({
    width: size,
    height: size,
    x: pos.x,
    y: pos.y,
    transparent: true,
    backgroundColor: '#00000000',
    frame: false,
    hasShadow: false,
    resizable: false,
    maximizable: false,
    minimizable: false,
    fullscreenable: false,
    skipTaskbar: true,
    alwaysOnTop: store.get('alwaysOnTop'),
    show: false,
    title: 'Mimi',
    webPreferences: {
      preload: PRELOAD,
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      backgroundThrottling: false,
      spellcheck: false,
    },
  });

  petWin.setAlwaysOnTop(store.get('alwaysOnTop'), 'floating');
  petWin.setVisibleOnAllWorkspaces(true);
  // Transparent parts of the window let clicks pass through to the desktop.
  petWin.setIgnoreMouseEvents(true, { forward: true });
  petWin.loadFile(path.join(SRC, 'renderer', 'pet', 'index.html'));

  petWin.once('ready-to-show', () => {
    if (store.get('visible')) petWin.showInactive();
    startCursorLoop();
  });
  petWin.on('close', (e) => {
    if (!quitting) {
      e.preventDefault();
      setVisible(false);
    }
  });
  petWin.on('closed', () => { petWin = null; });
}

function openSettings() {
  if (alive(settingsWin)) {
    settingsWin.show();
    settingsWin.focus();
    return;
  }
  settingsWin = new BrowserWindow({
    width: 420,
    height: 800,
    resizable: false,
    maximizable: false,
    fullscreenable: false,
    title: 'Mimi Settings',
    icon: path.join(ASSETS, 'icon.png'),
    backgroundColor: '#fff7fb',
    autoHideMenuBar: true,
    show: false,
    webPreferences: {
      preload: PRELOAD,
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
    },
  });
  settingsWin.removeMenu();
  settingsWin.loadFile(path.join(SRC, 'renderer', 'settings', 'index.html'));
  settingsWin.once('ready-to-show', () => settingsWin.show());
  settingsWin.on('closed', () => { settingsWin = null; });
}

// ---------------------------------------------------------------- finder (search helper)

function createFinderWindow() {
  finderWin = new BrowserWindow({
    width: 440,
    height: 96,
    transparent: true,
    backgroundColor: '#00000000',
    frame: false,
    resizable: false,
    maximizable: false,
    minimizable: false,
    fullscreenable: false,
    skipTaskbar: true,
    alwaysOnTop: true,
    show: false,
    title: 'Mimi Finder',
    webPreferences: {
      preload: PRELOAD,
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
    },
  });
  finderWin.setAlwaysOnTop(true, 'floating');
  finderWin.loadFile(path.join(SRC, 'renderer', 'finder', 'index.html'));
  finderWin.on('blur', () => hideFinder());
  finderWin.on('closed', () => { finderWin = null; });
  return new Promise((resolve) => finderWin.webContents.once('did-finish-load', resolve));
}

function hideFinder() {
  if (alive(finderWin) && finderWin.isVisible()) finderWin.hide();
}

// Place a window of size w x h next to Mimi, inside the screen.
function placeNearPet(w, h, prefer) {
  const pb = alive(petWin) ? petWin.getBounds() : { x: 0, y: 0, width: 0, height: 0 };
  const a = screen.getDisplayMatching(pb).workArea;
  let x;
  let y;
  if (prefer === 'above') {
    x = pb.x + pb.width / 2 - w / 2;
    y = pb.y - h + pb.height * 0.12;
    if (y < a.y) y = pb.y + pb.height * 0.9;
  } else {
    x = pb.x + pb.width * 0.85;
    if (x + w > a.x + a.width) x = pb.x + pb.width * 0.15 - w;
    y = pb.y + pb.height * 0.6 - h / 2;
  }
  x = Math.round(Math.min(Math.max(x, a.x), a.x + a.width - w));
  y = Math.round(Math.min(Math.max(y, a.y), a.y + a.height - h));
  return { x, y, width: w, height: h };
}

async function openFinder() {
  if (!store.get('visible')) setVisible(true);
  if (!alive(finderWin)) await createFinderWindow();
  finderMode = 'input';
  finderWin.setBounds(placeNearPet(440, 96, 'above'));
  finderWin.webContents.send('finder:view', { mode: 'input' });
  finderWin.show();
  finderWin.focus();
}

async function runSearch(query) {
  if (search) {
    search.controller.abort();
    clearTimeout(search.fallback);
  }
  const id = ++searchSeq;
  const controller = new AbortController();
  search = { id, controller, result: null, shown: false, fallback: null };
  hideFinder();
  if (alive(petWin)) petWin.webContents.send('finder:started', { id });

  let result;
  try {
    result = await searchFiles(query, { signal: controller.signal });
  } catch (err) {
    console.error('[mimi] search failed:', err);
    result = { term: String(query), kind: 'any', results: [], scanned: 0, ms: 0 };
  }
  if (!search || search.id !== id) return; // a newer search replaced this one
  search.result = result;
  if (alive(petWin)) petWin.webContents.send('finder:done', { id, count: result.results.length });
  // If Mimi's animation is interrupted, still show the results.
  search.fallback = setTimeout(() => showResults(id), 25000);
}

// "open chrome": launch an installed app, or let the user pick one.
async function runAppCommand(query, term) {
  let list = await apps.getApps();
  let matches = apps.matchApps(list, term);
  if (!matches.length) {
    list = await apps.getApps({ refresh: true }); // maybe it was just installed
    matches = apps.matchApps(list, term);
  }
  if (!matches.length) return runSearch(query); // no app: maybe it's a folder or file

  if (search) {
    search.controller.abort();
    clearTimeout(search.fallback);
  }
  const id = ++searchSeq;
  const results = matches.slice(0, 20).map((a) => ({ kind: 'app', name: a.name, appId: a.appId, path: a.path, isDir: false }));
  search = { id, controller: new AbortController(), result: { term, kind: 'app', results }, shown: false, fallback: null };
  hideFinder();

  if (apps.isClearWinner(matches)) {
    apps.launch(results[0]);
    search.shown = true;
    if (alive(petWin)) petWin.webContents.send('finder:app', { id, mode: 'launched' });
  } else {
    if (alive(petWin)) petWin.webContents.send('finder:app', { id, mode: 'choose' });
    search.fallback = setTimeout(() => showResults(id), 15000);
  }
}

async function showResults(id) {
  if (!search || search.id !== id || !search.result || search.shown) return;
  search.shown = true;
  clearTimeout(search.fallback);
  if (!alive(finderWin)) await createFinderWindow();
  const { term, results, kind } = search.result;
  const h = results.length ? Math.min(140 + results.length * 54, 470) : 210;
  finderMode = 'results';
  finderWin.setBounds(placeNearPet(440, h, 'side'));
  finderWin.webContents.send('finder:view', {
    mode: 'results',
    kind: kind === 'app' ? 'app' : 'files',
    term,
    home: require('os').homedir(),
    results: results.map((r, i) => ({ i, kind: r.kind || (r.isDir ? 'folder' : 'file'), name: r.name, path: r.path || '', isDir: r.isDir })),
  });
  finderWin.show();
  finderWin.focus();
}

function openResult(index) {
  const item = search && search.result && search.result.results[Number(index)];
  if (!item) return; // only things Mimi found herself can be opened
  if (item.kind === 'app') apps.launch(item);
  else if (item.isDir) shell.openPath(item.path);
  else shell.showItemInFolder(item.path);
  hideFinder();
  if (alive(petWin)) petWin.webContents.send('finder:opened');
}

function setVisible(visible) {
  updateSettings({ visible });
}

function quit() {
  quitting = true;
  app.quit();
}

function resetPosition() {
  if (!alive(petWin)) return;
  const p = cornerPosition(petSize());
  placePet(p.x, p.y);
  savePosition();
  setVisible(true);
}

// ---------------------------------------------------------------- settings

function setAutoLaunch(enabled) {
  if (process.platform !== 'win32' && process.platform !== 'darwin') return;
  try {
    const args = app.isPackaged ? [] : [path.resolve(process.argv[1] || '.')];
    app.setLoginItemSettings({ openAtLogin: enabled, path: process.execPath, args });
  } catch (err) {
    console.error('[mimi] auto-launch failed:', err);
  }
}

function applySettings(prev, next) {
  if (!alive(petWin)) return;

  if (prev.size !== next.size) {
    const b = petWin.getBounds();
    const s = petSize();
    // keep Mimi's feet where they were
    const c = clampToWorkArea(b.x + b.width / 2 - s / 2, b.y + b.height - s, s, s);
    placePet(c.x, c.y);
    savePosition();
  }
  if (prev.alwaysOnTop !== next.alwaysOnTop) petWin.setAlwaysOnTop(next.alwaysOnTop, 'floating');
  if (prev.autoLaunch !== next.autoLaunch) setAutoLaunch(next.autoLaunch);
  if (prev.visible !== next.visible) {
    if (next.visible) petWin.showInactive();
    else petWin.hide();
  }
  if (trayCtl) trayCtl.refresh();
}

function broadcastSettings(settings) {
  for (const win of [petWin, settingsWin]) {
    if (alive(win)) win.webContents.send('settings:changed', settings);
  }
}

function updateSettings(patch) {
  const prev = store.all();
  const next = store.set(patch);
  applySettings(prev, next);
  broadcastSettings(next);
  return next;
}

// ---------------------------------------------------------------- polling

function startCursorLoop() {
  clearInterval(cursorTimer);
  cursorTimer = setInterval(() => {
    if (!alive(petWin) || !petWin.isVisible()) return;
    const now = Date.now();
    if (now - lastIdleCheck > 1000) {
      lastIdleCheck = now;
      try { idleSeconds = powerMonitor.getSystemIdleTime(); } catch { idleSeconds = 0; }
    }
    const p = screen.getCursorScreenPoint();
    const b = petWin.getBounds();
    petWin.webContents.send('pet:cursor', {
      x: p.x, y: p.y, bx: b.x, by: b.y, bw: b.width, bh: b.height, idle: idleSeconds,
    });
  }, 50);
}

function stopDrag() {
  if (!dragTimer) return;
  clearInterval(dragTimer);
  dragTimer = null;
  ensureOnScreen();
}

// ---------------------------------------------------------------- IPC

function registerIpc() {
  ipcMain.handle('settings:get', () => store.all());
  ipcMain.handle('settings:set', (_e, patch) => updateSettings(patch));
  ipcMain.handle('settings:reset', () => {
    const prev = store.all();
    const next = store.reset();
    applySettings(prev, next);
    broadcastSettings(next);
    return next;
  });
  ipcMain.on('settings:open', openSettings);
  ipcMain.on('finder:open-box', () => openFinder());
  ipcMain.on('finder:submit', (_e, query) => {
    const q = String(query || '').trim().slice(0, 200);
    if (!q) return;
    const intent = apps.parseAppQuery(q);
    if (intent.isApp && intent.term) runAppCommand(q, intent.term);
    else runSearch(q);
  });
  ipcMain.on('finder:show-results', (_e, id) => showResults(id));
  ipcMain.on('finder:open-item', (_e, index) => openResult(index));
  ipcMain.on('finder:close', () => hideFinder());
  ipcMain.on('pet:reset-position', resetPosition);

  ipcMain.on('pet:ignore-mouse', (_e, ignore) => {
    if (!alive(petWin)) return;
    if (ignore) petWin.setIgnoreMouseEvents(true, { forward: true });
    else petWin.setIgnoreMouseEvents(false);
  });

  ipcMain.handle('pet:move-by', (_e, dx, dy) => {
    if (!alive(petWin) || dragTimer) return { blocked: true };
    const b = petWin.getBounds();
    const c = clampToWorkArea(b.x + (Number(dx) || 0), b.y + (Number(dy) || 0), b.width, b.height);
    placePet(c.x, c.y);
    store.set({ position: { x: c.x, y: c.y } });
    return c;
  });

  ipcMain.on('pet:drag-start', () => {
    if (!alive(petWin)) return;
    const p = screen.getCursorScreenPoint();
    const b = petWin.getBounds();
    const off = { x: p.x - b.x, y: p.y - b.y };
    clearInterval(dragTimer);
    dragTimer = setInterval(() => {
      if (!alive(petWin)) return stopDrag();
      const c = screen.getCursorScreenPoint();
      placePet(c.x - off.x, c.y - off.y);
    }, 10);
  });
  ipcMain.on('pet:drag-end', stopDrag);

  ipcMain.on('pet:context-menu', () => {
    if (!alive(petWin)) return;
    buildContextMenu({
      settings: store.all(),
      update: updateSettings,
      openSettings,
      openFinder,
      findHotkey: 'Ctrl+Alt+F',
      hide: () => setVisible(false),
      quit,
      resetPosition,
    }).popup({ window: petWin });
  });
}

// ---------------------------------------------------------------- lifecycle

app.whenReady().then(() => {
  store = new Store();
  registerIpc();
  createPetWindow();
  setAutoLaunch(store.get('autoLaunch'));

  try {
    trayCtl = createTray({
      iconPath: path.join(ASSETS, 'tray.png'),
      isVisible: () => store.get('visible'),
      toggleVisible: () => setVisible(!store.get('visible')),
      openSettings,
      openFinder,
      quit,
    });
  } catch (err) {
    console.error('[mimi] tray unavailable:', err);
  }

  setTimeout(() => apps.getApps().catch(() => {}), 4000); // warm up the app list

  if (!globalShortcut.register(FIND_HOTKEY, () => openFinder())) {
    console.error(`[mimi] could not register ${FIND_HOTKEY} (another app is using it)`);
  }

  screen.on('display-removed', ensureOnScreen);
  screen.on('display-metrics-changed', ensureOnScreen);
});

// Lock down navigation and pop-ups in every window.
app.on('web-contents-created', (_e, contents) => {
  contents.setWindowOpenHandler(() => ({ action: 'deny' }));
  contents.on('will-navigate', (e) => e.preventDefault());
});

app.on('will-quit', () => globalShortcut.unregisterAll());

app.on('before-quit', () => {
  quitting = true;
  clearInterval(cursorTimer);
  clearInterval(dragTimer);
  if (store) store.saveNow();
});

// Mimi lives in the tray; closing the settings window must not quit the app.
app.on('window-all-closed', () => {});
