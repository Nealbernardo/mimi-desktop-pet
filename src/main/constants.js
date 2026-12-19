'use strict';

// Shared option lists for the main process (store validation + menus).
// Keep in sync with src/renderer/pet/personalities.js and settings/index.html.

const SKINS = [
  ['robot', 'Neon Bot'],
  ['blob', 'Sprout'],
  ['cat', 'Kitty'],
  ['bunny', 'Bunny'],
  ['bear', 'Bear'],
];

const PERSONALITIES = [
  ['balanced', 'Balanced (a bit of everything)'],
  ['playful', 'Playful'],
  ['shy', 'Shy'],
  ['sleepy', 'Sleepy / lazy'],
  ['clingy', 'Clingy & affectionate'],
  ['dramatic', 'Dramatic'],
  ['energetic', 'Energetic'],
];

const FREQUENCIES = [
  ['low', 'Calm'],
  ['normal', 'Normal'],
  ['high', 'Hyper'],
];

const COLORS = [
  ['#ffc8dd', 'Pink'],
  ['#bde0fe', 'Sky'],
  ['#caffbf', 'Mint'],
  ['#fdffb6', 'Lemon'],
  ['#e4c1f9', 'Lavender'],
  ['#ffd6a5', 'Peach'],
  ['#f1f1f1', 'Snow'],
];

const DEFAULTS = Object.freeze({
  size: 1,
  speed: 1,
  frequency: 'normal',
  randomMovement: true,
  alwaysOnTop: true,
  autoLaunch: false,
  skin: 'robot',
  color: '#ffc8dd',
  personality: 'balanced',
  sleepAfterMinutes: 5,
  visible: true,
  position: null,
});

module.exports = { SKINS, PERSONALITIES, FREQUENCIES, COLORS, DEFAULTS };
