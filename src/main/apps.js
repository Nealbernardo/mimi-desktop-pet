'use strict';

// Installed apps: everything in the Windows Start menu (including Store apps
// like Calculator) plus shortcuts on the Desktop. Used for "open chrome".

const { execFile, spawn } = require('child_process');
const { shell } = require('electron');
const fs = require('fs');
const path = require('path');
const os = require('os');

const SHORTCUT_EXT = new Set(['.lnk', '.url', '.exe', '.appref-ms']);
const CACHE_MS = 10 * 60 * 1000;
let cache = { at: 0, list: [] };

const norm = (s) => String(s).toLowerCase().replace(/[_\-.]+/g, ' ').replace(/\s+/g, ' ').trim();

// ---------------------------------------------------------------- understanding the request

const OPEN_WORDS = /\b(open|launch|run|start|buksan|bukas|buksi|pakibukas|paandarin|patakbuhin|i open)\b/;
const NOT_APP = /\b(folders?|files?|directory|directories)\b/;
const FILLER = [
  /\b(can|could|would|will) you\b/g,
  /\b(please|pls|plz|paki|pakibukas)\b/g,
  /\b(open|launch|run|start|buksan|bukas|buksi|paandarin|patakbuhin)\b/g,
  /\b(apps?|application|applications|program|programs|software)\b/g,
  /\b(me|the|my|this|that|a|an|for|up|mo|ko|ang|yung|iyong|ung|po|nga|naman|sa|ni|si|i)\b/g,
];

/** "can you open chrome" -> { isApp: true, term: "chrome" } */
function parseAppQuery(raw) {
  const lower = String(raw || '').toLowerCase().replace(/[?!,]/g, ' ').replace(/\bi-open\b/g, 'i open');
  const isApp = OPEN_WORDS.test(lower) && !NOT_APP.test(lower);
  let t = lower;
  for (const re of FILLER) t = t.replace(re, ' ');
  return { isApp, term: norm(t) };
}

// ---------------------------------------------------------------- listing apps

function listStartApps() {
  return new Promise((resolve) => {
    if (process.platform !== 'win32') return resolve([]);
    const script = '[Console]::OutputEncoding=[Text.Encoding]::UTF8; Get-StartApps | Select-Object Name,AppID | ConvertTo-Json -Compress';
    execFile(
      'powershell.exe',
      ['-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-Command', script],
      { windowsHide: true, timeout: 20000, maxBuffer: 16 * 1024 * 1024 },
      (err, stdout) => {
        if (err || !stdout) return resolve([]);
        try {
          let data = JSON.parse(stdout);
          if (!Array.isArray(data)) data = [data];
          resolve(data
            .filter((a) => a && a.Name && a.AppID)
            .map((a) => ({ name: String(a.Name), appId: String(a.AppID), source: 'start' })));
        } catch {
          resolve([]);
        }
      }
    );
  });
}

async function listShortcuts(dir, depth = 0, out = []) {
  let entries;
  try { entries = await fs.promises.readdir(dir, { withFileTypes: true }); } catch { return out; }
  for (const ent of entries) {
    const full = path.join(dir, ent.name);
    if (ent.isDirectory()) {
      if (depth < 3) await listShortcuts(full, depth + 1, out);
    } else {
      const ext = path.extname(ent.name).toLowerCase();
      if (SHORTCUT_EXT.has(ext)) out.push({ name: path.basename(ent.name, path.extname(ent.name)), path: full, source: 'shortcut' });
    }
  }
  return out;
}

function shortcutFolders() {
  const home = os.homedir();
  const sys = process.env.SystemDrive || 'C:';
  const dirs = [
    path.join(home, 'Desktop'),
    path.join(home, 'OneDrive', 'Desktop'),
    path.join(`${sys}\\`, 'Users', 'Public', 'Desktop'),
  ];
  if (process.env.APPDATA) dirs.push(path.join(process.env.APPDATA, 'Microsoft', 'Windows', 'Start Menu', 'Programs'));
  if (process.env.ProgramData) dirs.push(path.join(process.env.ProgramData, 'Microsoft', 'Windows', 'Start Menu', 'Programs'));
  return dirs;
}

/** All launchable apps (cached for 10 minutes). */
async function getApps({ refresh = false } = {}) {
  if (!refresh && cache.list.length && Date.now() - cache.at < CACHE_MS) return cache.list;
  const [startApps, ...shortcutLists] = await Promise.all([
    listStartApps(),
    ...shortcutFolders().map((d) => listShortcuts(d)),
  ]);
  const byName = new Map();
  for (const app of [...startApps, ...shortcutLists.flat()]) {
    const key = norm(app.name);
    if (key && !byName.has(key)) byName.set(key, app);
  }
  cache = { at: Date.now(), list: [...byName.values()] };
  return cache.list;
}

// ---------------------------------------------------------------- matching + launching

// Common nicknames for apps.
const ALIASES = {
  'vs code': 'visual studio code',
  vscode: 'visual studio code',
  vs: 'visual studio',
  'ms word': 'word',
  'ms excel': 'excel',
  'ms powerpoint': 'powerpoint',
  ppt: 'powerpoint',
  calc: 'calculator',
  cmd: 'command prompt',
  explorer: 'file explorer',
  'file manager': 'file explorer',
  'task manager': 'task manager',
  'control panel': 'control panel',
};

function scoreApp(name, rawTerm) {
  const n = norm(name);
  const term = ALIASES[rawTerm] || rawTerm;
  const initials = n.split(' ').map((w) => w[0]).join('');
  let s = 0;
  if (n === term) s = 100;
  else if ((' ' + n + ' ').includes(' ' + term + ' ')) s = 85; // whole word(s): "chrome" in "google chrome"
  else if (n.startsWith(term)) s = 80;
  else if (n.split(' ').some((w) => w.startsWith(term))) s = 70;
  else if (n.includes(term)) s = 50;
  else {
    const tokens = term.split(' ').filter(Boolean);
    if (tokens.length > 1 && tokens.every((t) => n.includes(t))) s = 35;
    else if (term.replace(/ /g, '').length >= 2 && initials.startsWith(term.replace(/ /g, ''))) s = 45; // "vsc"
  }
  // nobody wants the uninstaller by accident
  if (s && /uninstall|remove|readme|help|manual|website/.test(n) && !/uninstall|remove|readme|help|manual|website/.test(term)) s -= 40;
  return s;
}

function matchApps(list, term) {
  if (!term) return [];
  return list
    .map((app) => ({ ...app, score: scoreApp(app.name, term) }))
    .filter((a) => a.score > 0)
    .sort((a, b) => b.score - a.score || a.name.length - b.name.length);
}

/** Open an app that came from getApps(). */
function launch(app) {
  if (app.appId) {
    const child = spawn('explorer.exe', [`shell:AppsFolder\\${app.appId}`], { detached: true, stdio: 'ignore', windowsHide: true });
    child.on('error', (err) => console.error('[mimi] could not open app:', err));
    child.unref();
  } else if (app.path) {
    shell.openPath(app.path).then((err) => { if (err) console.error('[mimi] could not open app:', err); });
  }
}

/** Is the best match clearly what the user meant? Then open it straight away. */
function isClearWinner(matches) {
  const [best, second] = matches;
  if (!best) return false;
  if (best.score === 100) return !second || second.score < 100;
  if (best.score >= 85) return !second || second.score < 100;
  return matches.length === 1 && best.score >= 45;
}

module.exports = { parseAppQuery, getApps, matchApps, isClearWinner, launch, scoreApp };
