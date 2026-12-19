'use strict';

// Tiny JSON settings store saved in %APPDATA%/Mimi/settings.json.
// Writes are debounced and atomic (write temp file, then rename).

const { app } = require('electron');
const fs = require('fs');
const path = require('path');
const { SKINS, PERSONALITIES, FREQUENCIES, DEFAULTS } = require('./constants');

const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
const ids = (list) => list.map(([id]) => id);
const BOOLEAN_KEYS = ['randomMovement', 'alwaysOnTop', 'autoLaunch', 'visible'];

function sanitize(patch) {
  const out = {};
  if (!patch || typeof patch !== 'object') return out;
  for (const [key, value] of Object.entries(patch)) {
    switch (key) {
      case 'size':
        if (Number.isFinite(+value)) out.size = Math.round(clamp(+value, 0.3, 2) * 100) / 100;
        break;
      case 'speed':
        if (Number.isFinite(+value)) out.speed = Math.round(clamp(+value, 0.4, 2.5) * 100) / 100;
        break;
      case 'sleepAfterMinutes':
        if (Number.isFinite(+value)) out.sleepAfterMinutes = Math.round(clamp(+value, 1, 120));
        break;
      case 'frequency':
        if (ids(FREQUENCIES).includes(value)) out.frequency = value;
        break;
      case 'skin':
        if (ids(SKINS).includes(value)) out.skin = value;
        break;
      case 'personality':
        if (ids(PERSONALITIES).includes(value)) out.personality = value;
        break;
      case 'color':
        if (typeof value === 'string' && /^#[0-9a-f]{6}$/i.test(value)) out.color = value.toLowerCase();
        break;
      case 'position':
        if (value === null) out.position = null;
        else if (value && Number.isFinite(value.x) && Number.isFinite(value.y)) {
          out.position = { x: Math.round(value.x), y: Math.round(value.y) };
        }
        break;
      default:
        if (BOOLEAN_KEYS.includes(key)) out[key] = !!value;
    }
  }
  return out;
}

class Store {
  constructor() {
    this.file = path.join(app.getPath('userData'), 'settings.json');
    this.data = { ...DEFAULTS, ...sanitize(this._read()) };
    this._timer = null;
  }

  _read() {
    try {
      return JSON.parse(fs.readFileSync(this.file, 'utf8'));
    } catch {
      return {};
    }
  }

  get(key) {
    return this.data[key];
  }

  all() {
    return { ...this.data };
  }

  set(patch) {
    Object.assign(this.data, sanitize(patch));
    this._scheduleSave();
    return this.all();
  }

  reset() {
    const keepPosition = this.data.position;
    this.data = { ...DEFAULTS, position: keepPosition };
    this._scheduleSave();
    return this.all();
  }

  _scheduleSave() {
    clearTimeout(this._timer);
    this._timer = setTimeout(() => this.saveNow(), 400);
  }

  saveNow() {
    clearTimeout(this._timer);
    try {
      fs.mkdirSync(path.dirname(this.file), { recursive: true });
      const tmp = `${this.file}.tmp`;
      fs.writeFileSync(tmp, JSON.stringify(this.data, null, 2));
      fs.renameSync(tmp, this.file);
    } catch (err) {
      console.error('[mimi] could not save settings:', err);
    }
  }
}

module.exports = { Store, sanitize };
