'use strict';

// Local file/folder search. Runs entirely on this PC: nothing is sent anywhere.
// Breadth-first, so folders near the top (Desktop, Documents, Downloads...) are
// found first. Stops early once good matches are found, or after a time limit.

const fs = require('fs');
const path = require('path');
const os = require('os');

// Folders that are never worth searching (system, caches, dev junk).
const SKIP = new Set([
  'node_modules', 'appdata', '$recycle.bin', 'system volume information', 'windows',
  'programdata', '__pycache__', 'recovery', 'perflogs', 'msocache', 'config.msi',
  'windowsapps', 'winsxs', 'installer', 'package cache', 'temp', 'tmp',
]);

// Words people type around the name ("can you find my ... folder").
const FILLER = [
  /\b(can|could|would|will) you\b/g,
  /\b(please|pls|plz|pakihanap|paki|hanapin|hanap|nasaan|nasan)\b/g,
  /\bwhere(?:'s| is| are)?\b/g,
  /\b(find|search|look for|look|locate|bring|get|open|show)\b/g,
  /\b(me|the|my|this|that|a|an|for|of|mo|ko|ang|yung|iyong|ung|po|nga|naman|sa|ni|si)\b/g,
];

const norm = (s) => s.toLowerCase().replace(/[_\-.]+/g, ' ').replace(/\s+/g, ' ').trim();

function parseQuery(raw) {
  const text = String(raw || '').trim().slice(0, 200);
  const lower = text.toLowerCase();
  let kind = 'any';
  if (/\b(folders?|directory|directories|dir)\b/.test(lower)) kind = 'folder';
  else if (/\bfiles?\b/.test(lower)) kind = 'file';

  // "quoted names" are used exactly as typed
  const quoted = text.match(/["“”]([^"“”]+)["“”]/);
  if (quoted) return { term: norm(quoted[1]), kind };

  let t = lower.replace(/[?!,]/g, ' ');
  t = t.replace(/\b(folders?|directory|directories|dir|files?)\b/g, ' ');
  for (const re of FILLER) t = t.replace(re, ' ');
  t = norm(t);
  if (!t) t = norm(lower.replace(/[?!,]/g, ' '));
  return { term: t, kind };
}

function scoreName(name, term, tokens) {
  const n = norm(name);
  const base = norm(name.replace(/\.[^.\\/]+$/, '')); // name without extension
  if (n === term || base === term) return 100;
  if (n.startsWith(term)) return 75;
  if (n.includes(term)) return 55;
  if (tokens.length > 1 && tokens.every((t) => n.includes(t))) return 35;
  return 0;
}

// Search order: your own folder first, then the rest of the PC.
function defaultRoots() {
  const roots = [os.homedir()];
  if (process.platform === 'win32') {
    const sys = (process.env.SystemDrive || 'C:').toUpperCase();
    const pub = path.join(`${sys}\\`, 'Users', 'Public');
    if (fs.existsSync(pub)) roots.push(pub); // shared Desktop shortcuts
    for (const letter of 'CDEFGHIJKLMNOPQRSTUVWXYZ') {
      const drive = `${letter}:\\`;
      try { if (fs.existsSync(drive)) roots.push(drive); } catch { /* ignore */ }
    }
  }
  return roots;
}

// The Users folder on a drive is covered by the home + Public roots above.
const isDriveRoot = (dir) => /^[a-z]:\\?$/i.test(dir);

/**
 * @returns {Promise<{term, kind, results: {name, path, isDir}[], scanned, ms}>}
 */
async function searchFiles(raw, { roots = defaultRoots(), signal, timeLimitMs = 25000, maxResults = 40 } = {}) {
  const { term, kind } = parseQuery(raw);
  const tokens = term.split(' ').filter(Boolean);
  const started = Date.now();
  const found = [];
  let strong = 0;
  let scanned = 0;
  const queue = roots.map((dir) => ({ dir, depth: 0 }));
  let qi = 0;
  const MAX_DEPTH = 12;
  const PARALLEL = 6;

  const visit = async ({ dir, depth }) => {
    let handle;
    try { handle = await fs.promises.opendir(dir); } catch { return; }
    try {
      for await (const ent of handle) {
        scanned++;
        if (ent.isSymbolicLink()) continue;
        const isDir = ent.isDirectory();
        const lower = ent.name.toLowerCase();
        if (isDir && (lower.startsWith('.') || lower.startsWith('$') || SKIP.has(lower))) continue;
        if (isDir && depth === 0 && lower === 'users' && isDriveRoot(dir)) continue;
        const wanted = kind === 'any' || (kind === 'folder') === isDir;
        if (wanted && term) {
          const s = scoreName(ent.name, term, tokens);
          if (s) {
            found.push({ name: ent.name, path: path.join(dir, ent.name), isDir, score: s - depth * 2 + (isDir ? 2 : 0) });
            if (s >= 75) strong++;
          }
        }
        if (isDir && depth < MAX_DEPTH) queue.push({ dir: path.join(dir, ent.name), depth: depth + 1 });
      }
    } catch { /* no permission / vanished folder */ }
  };

  while (qi < queue.length) {
    const elapsed = Date.now() - started;
    if (signal && signal.aborted) break;
    if (elapsed > timeLimitMs || scanned > 600000) break;
    if (strong >= 30) break;
    if (strong > 0 && elapsed > 4000) break; // good matches already, don't keep the user waiting
    if (found.length > 0 && elapsed > 10000) break;
    const batch = queue.slice(qi, qi + PARALLEL);
    qi += batch.length;
    await Promise.all(batch.map(visit));
  }

  found.sort((a, b) => b.score - a.score || a.path.length - b.path.length);
  return {
    term,
    kind,
    results: found.slice(0, maxResults).map(({ name, path: p, isDir }) => ({ name, path: p, isDir })),
    scanned,
    ms: Date.now() - started,
  };
}

module.exports = { searchFiles, parseQuery };
