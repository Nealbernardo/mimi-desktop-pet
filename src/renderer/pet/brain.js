// Mimi's brain: a small behaviour engine that picks what to do next based on
// personality, energy, recent history and what the user is doing.

import { PERSONALITIES, MOVING, ENERGETIC, RESTFUL } from './personalities.js';

const FREQ = { low: [8000, 16000], normal: [3500, 8000], high: [1500, 4000] };
const rand = (a, b) => a + Math.random() * (b - a);
const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function weightedPick(weights) {
  const entries = Object.entries(weights).filter(([, w]) => w > 0);
  const total = entries.reduce((s, [, w]) => s + w, 0);
  let r = Math.random() * total;
  for (const [k, w] of entries) {
    if ((r -= w) <= 0) return k;
  }
  return entries.length ? entries[entries.length - 1][0] : 'lookAround';
}

export class Brain {
  constructor(character, motion) {
    this.c = character;
    this.m = motion;
    this.settings = { frequency: 'normal', randomMovement: true, sleepAfterMinutes: 5, speed: 1 };
    this.p = PERSONALITIES.balanced;

    this.state = 'idle'; // idle | acting | sleeping | dragged
    this.energy = 85;
    this.affection = 50;
    this.clicks = [];
    this.history = [];
    this.lastReaction = '';
    this.lookLock = false;
    this.sleepReason = null;
    this.lastInteraction = Date.now();
    this.lastProximity = 0;
    this.lastHover = 0;
    this.cursor = { x: null, y: null, dx: 0, dy: 0, dist: 9999, speed: 0, scale: 1 };
    this.token = { cancelled: false };
    this.timer = null;
    this.fetch = null; // current finder errand
    this.onShowResults = () => {};

    this.actions = this._buildActions();
    this.reactions = this._buildReactions();
  }

  // ------------------------------------------------------------ setup

  applySettings(s) {
    this.settings = s;
    this.p = PERSONALITIES[s.personality] || PERSONALITIES.balanced;
  }

  start() {
    this.c.setPose('idle');
    this.c.setEmotion('neutral', { fx: false });
    this._blinkLoop();
    this._energyLoop();
    // say hello with a wave (no words!)
    this.run(async (tok) => {
      await sleep(500);
      if (tok.cancelled) return;
      this.c.setEmotion('happy');
      await this.c.play('wave', 1400);
    });
  }

  _blinkLoop() {
    const next = () => setTimeout(() => {
      this.c.blink();
      if (Math.random() < 0.2) setTimeout(() => this.c.blink(), 220);
      next();
    }, rand(2200, 5500));
    next();
  }

  _energyLoop() {
    setInterval(() => {
      if (this.state === 'sleeping') return;
      const busy = this.state === 'acting' ? 1.5 : 1;
      this.energy = clamp(this.energy - 0.8 * this.p.energyDrain * busy, 0, 100);
      if (this.state === 'idle' && this.energy < 22 && this.c.emotion === 'neutral') {
        this.c.setEmotion('sleepy');
      }
    }, 10000);
  }

  // ------------------------------------------------------------ action runner

  interrupt() {
    this.token.cancelled = true;
    this.token = { cancelled: false };
    this.c.clearAction();
    this.lookLock = false;
    return this.token;
  }

  async run(fn, { state = 'acting', reschedule = true } = {}) {
    clearTimeout(this.timer);
    const tok = this.interrupt();
    this.state = state;
    try {
      await fn(tok);
    } catch (err) {
      console.error('[mimi] action failed', err);
    }
    if (tok.cancelled) return;
    this.lookLock = false;
    this._toIdle();
    if (reschedule) this._scheduleTick();
  }

  _toIdle() {
    this.state = 'idle';
    this.energy = clamp(this.energy, 0, 100);
    this.c.setPose('idle');
    this.c.setEmotion(this.energy < 22 ? 'sleepy' : pick(['neutral', 'neutral', 'content']), { fx: false });
  }

  _scheduleTick() {
    clearTimeout(this.timer);
    const [a, b] = FREQ[this.settings.frequency] || FREQ.normal;
    this.timer = setTimeout(() => this._tick(), rand(a, b));
  }

  _tick() {
    if (this.state !== 'idle') return this._scheduleTick();
    const name = this._chooseAction();
    this.history.push(name);
    if (this.history.length > 3) this.history.shift();
    this.run((tok) => this.actions[name](tok));
  }

  _chooseAction() {
    const w = { ...this.p.weights };
    if (!this.settings.randomMovement) for (const k of MOVING) w[k] = 0;
    const e = this.energy / 100;
    for (const k of ENERGETIC) w[k] *= 0.25 + e;
    for (const k of RESTFUL) w[k] *= 1.6 - e;
    if (this.energy < 20) w.nap *= 5;
    if (this.cursor.dist < 250 * this.cursor.scale) w.seekCursor *= 0.1;
    const ignoredMin = (Date.now() - this.lastInteraction) / 60000;
    w.lonely *= ignoredMin > 10 ? 3 : 0.15;
    for (const h of this.history) if (w[h]) w[h] *= 0.3;
    return weightedPick(w);
  }

  _wait(ms) {
    return sleep(ms / (this.settings.speed || 1));
  }

  // ------------------------------------------------------------ autonomous behaviours

  _buildActions() {
    const c = this.c;
    return {
      lookAround: async (tok) => {
        this.lookLock = true;
        c.setEmotion(pick(['neutral', 'curious', 'content']), { fx: false });
        const spots = [[-1, rand(-0.3, 0.3)], [1, rand(-0.3, 0.3)], [rand(-0.3, 0.3), -0.6], [0, 0]];
        for (const [x, y] of spots.sort(() => Math.random() - 0.5).slice(0, 3)) {
          c.look(x, y);
          await this._wait(rand(600, 1200));
          if (tok.cancelled) return;
        }
        c.look(0, 0);
      },

      walk: async (tok) => {
        this.lookLock = true;
        let dir = pick([-1, 1]);
        const face = (d) => { c.setFacing(d); c.look(d * 0.7, 0.1); };
        face(dir);
        c.setPose('walk');
        c.setEmotion(pick(['neutral', 'content', 'happy']), { fx: false });
        dir = await this.m.walk(dir, rand(80, 320), tok, { onTurn: face });
        if (tok.cancelled) return;
        c.setPose('idle');
        this.energy -= 2;
        await this._wait(300);
      },

      sit: async (tok) => {
        c.setPose('sit');
        c.setEmotion(pick(['content', 'neutral', 'happy']), { fx: false });
        await this._wait(rand(4000, 9000));
        if (tok.cancelled) return;
        this.energy += 6;
        if (this.energy < 50 || this.p === PERSONALITIES.sleepy) {
          // falling asleep while sitting
          c.setEmotion('sleepy');
          c.setPose('sit-nod');
          await this._wait(4000);
          if (tok.cancelled) return;
          if (Math.random() < 0.6) {
            await this._sleep(tok, rand(12000, 25000), 'nap');
          }
        }
      },

      stretch: async (tok) => {
        c.setEmotion('sleepy', { fx: false });
        await c.play('stretch', 1500);
        if (tok.cancelled) return;
        c.setEmotion('content', { fx: false });
        this.energy += 4;
        await this._wait(600);
      },

      dance: async (tok) => {
        c.setEmotion(pick(['happy', 'excited']));
        const notes = setInterval(() => c.effect('notes'), 900);
        c.effect('notes');
        await c.play('dance', rand(2800, 4200));
        clearInterval(notes);
        this.energy -= 4;
      },

      playToy: async (tok) => {
        c.setEmotion('excited', { fx: false });
        c.effect('ball');
        await c.play('play', 2800);
        if (tok.cancelled) return;
        c.setEmotion('happy');
        await c.play('giggle', 1200);
        this.energy -= 3;
      },

      spin: async (tok) => {
        c.setEmotion('excited', { fx: false });
        await c.play('spin', 1200);
        if (tok.cancelled) return;
        if (this.p.dramatic || Math.random() < 0.3) {
          c.setEmotion('embarrassed', { fx: false });
          c.effect('dizzy');
          await this._wait(1800);
        }
      },

      roll: async (tok) => {
        c.setEmotion('happy', { fx: false });
        const dir = c.facing;
        const rolling = c.play('roll', 900);
        await this.m.walk(dir, 70, tok, { pxPerSec: 80, turnChance: 0 });
        await rolling;
      },

      wave: async (tok) => {
        c.setEmotion('happy');
        this.lookLock = true;
        c.look(0, 0);
        await c.play('wave', 1600);
      },

      jumpTo: async (tok) => {
        const dir = pick([-1, 1]);
        c.setFacing(dir);
        c.setEmotion('excited', { fx: false });
        await c.play('crouch', 240);
        if (tok.cancelled) return;
        c.clearAction();
        c.setPose('air');
        await this.m.jump(dir * rand(70, 180), tok);
        if (tok.cancelled) return;
        c.setPose('idle');
        c.effect('puff');
        await c.play('land', 380);
        this.energy -= 3;
      },

      nap: async (tok) => {
        c.setPose('sit');
        c.setEmotion('sleepy');
        await this._wait(1500);
        if (tok.cancelled) return;
        await this._sleep(tok, rand(15000, 35000), 'nap');
      },

      melt: async (tok) => {
        c.setEmotion('sad');
        await c.play('sigh', 1400);
        if (tok.cancelled) return;
        await c.play('melt', 2400);
        if (tok.cancelled) return;
        c.setEmotion('content', { fx: false });
      },

      shyPeek: async (tok) => {
        c.setEmotion('shy');
        await c.play('cover', 2000);
        if (tok.cancelled) return;
        c.setEmotion('embarrassed', { fx: false });
        this.lookLock = true;
        c.look(0.6, 0.3);
        await this._wait(900);
      },

      seekCursor: async (tok) => {
        if (this.cursor.x == null) return;
        this.lookLock = true;
        const dir = this.cursor.dx < 0 ? -1 : 1;
        const dist = Math.min(Math.abs(this.cursor.dx) / this.cursor.scale - 70, 420);
        if (dist > 20) {
          c.setFacing(dir);
          c.look(dir * 0.8, 0);
          c.setPose('walk');
          c.setEmotion('happy', { fx: false });
          await this.m.walk(dir, dist, tok, { pxPerSec: 75, turnChance: 0 });
          if (tok.cancelled) return;
          c.setPose('idle');
        }
        this.lookLock = false;
        c.setEmotion('love');
        await c.play('hug', 1400);
      },

      tilt: async (tok) => {
        c.setEmotion('curious');
        await c.play('tilt', 1500);
      },

      lonely: async (tok) => {
        c.setEmotion('sad');
        await c.play('sigh', 1400);
        if (tok.cancelled) return;
        c.setPose('sit');
        await this._wait(3500);
        if (tok.cancelled) return;
        if (this.settings.randomMovement && this.cursor.x != null) {
          await this.actions.seekCursor(tok);
        }
      },

      // Zoomies: dash to the middle of the screen (where a game crosshair is),
      // cause some mischief there, then run back home.
      zoomies: async (tok) => {
        const scr = window.screen;
        const w = window.innerWidth;
        const h = window.innerHeight;
        const home = { x: window.screenX, y: window.screenY };
        const cx = Math.round((scr.availLeft || 0) + scr.availWidth / 2 - w / 2);
        const cy = Math.round((scr.availTop || 0) + scr.availHeight / 2 - h * 0.56);

        this.lookLock = true;
        c.setFacing(cx < home.x ? -1 : 1);
        c.look(cx < home.x ? -0.8 : 0.8, 0);
        c.setEmotion('excited');
        await c.play('crouch', 220);
        if (tok.cancelled) return;
        c.clearAction();
        c.setPose('walk');
        await this.m.dashTo(cx, cy, tok, { pxPerSec: 700 });
        if (tok.cancelled) return;

        c.setPose('idle');
        c.look(0, 0);
        const mischief = pick(['dance', 'orbit', 'bounce']);
        if (mischief === 'dance') {
          c.setEmotion('happy');
          const notes = setInterval(() => c.effect('notes'), 700);
          c.effect('notes');
          await c.play('dance', 3500);
          clearInterval(notes);
        } else if (mischief === 'orbit') {
          c.setEmotion('excited', { fx: false });
          c.setPose('walk');
          await this.m.orbit(cx, cy, 60, 2600, tok);
          c.setPose('idle');
        } else {
          c.setEmotion('happy', { fx: false });
          for (let i = 0; i < 4 && !tok.cancelled; i++) await c.play('jump', 700);
        }
        if (tok.cancelled) return;
        c.setEmotion('happy');
        await c.play('giggle', 1000);
        if (tok.cancelled) return;

        c.setFacing(home.x < window.screenX ? -1 : 1);
        c.setPose('walk');
        c.setEmotion('content', { fx: false });
        await this.m.dashTo(home.x, home.y, tok, { pxPerSec: 450 });
        this.energy -= 6;
      },
    };
  }

  async _sleep(tok, ms, reason) {
    this.state = 'sleeping';
    this.sleepReason = reason;
    this.lookLock = true;
    this.c.setPose('sleep');
    this.c.setEmotion('sleeping', { fx: false });
    this.c.look(0, 0.3);
    const end = ms ? Date.now() + ms : Infinity;
    while (!tok.cancelled && Date.now() < end) {
      this.c.effect('zzz');
      this.energy = clamp(this.energy + 3, 0, 100);
      await sleep(2800);
    }
    if (tok.cancelled) return;
    this.sleepReason = null;
    this.c.setPose('idle');
    this.c.setEmotion('sleepy', { fx: false });
    await this.c.play('stretch', 1500);
    if (tok.cancelled) return;
    this.c.setEmotion('happy');
    await this._wait(800);
  }

  wakeUp({ grumpy = false } = {}) {
    if (this.state !== 'sleeping') return;
    this.sleepReason = null;
    this.run(async (tok) => {
      const c = this.c;
      c.setPose('idle');
      c.setEmotion('surprised');
      await c.play('hop', 420);
      if (tok.cancelled) return;
      c.setEmotion(grumpy ? 'grumpy' : 'sleepy', { fx: false });
      await this._wait(1000);
      if (tok.cancelled) return;
      await c.play('stretch', 1500);
      if (tok.cancelled) return;
      c.setEmotion('happy');
      await c.play('wave', 1300);
    });
  }

  // ------------------------------------------------------------ finder errand

  /** The user asked Mimi to find something: run off and look for it. */
  startFetch(id) {
    const f = { id, done: false, count: 0, shown: false, active: true };
    this.fetch = f;
    this.lastInteraction = Date.now();
    this.sleepReason = null;
    this.run(async (tok) => {
      try {
        await this._fetchErrand(f, tok);
      } finally {
        f.active = false;
        if (f.done && !f.shown) this._showResults(f);
      }
    });
  }

  /** The search finished (count = number of matches). */
  fetchDone(id, count) {
    const f = this.fetch;
    if (!f || f.id !== id) return;
    f.done = true;
    f.count = count;
    if (!f.active) this._showResults(f);
  }

  /** "open chrome": mode 'launched' (already opening) or 'choose' (show a list). */
  startAppErrand(id, mode) {
    const f = { id, done: true, count: mode === 'choose' ? 1 : 0, shown: mode === 'launched', active: true };
    this.fetch = f;
    this.lastInteraction = Date.now();
    this.sleepReason = null;
    this.run(async (tok) => {
      const c = this.c;
      try {
        this.lookLock = true;
        c.setCarry(false);
        c.setPose('idle');
        c.look(0, 0);
        if (mode === 'launched') {
          // "on it!" - a happy jump, sparkles and a wave while the app opens
          c.setEmotion('excited');
          await c.play('jump', 700);
          if (tok.cancelled) return;
          c.effect('sparkle');
          c.setEmotion('happy', { fx: false });
          await c.play('wave', 1300);
        } else {
          // several apps match: tilt her head, then let the user choose
          c.setEmotion('curious');
          await c.play('tilt', 1200);
          if (tok.cancelled) return;
          this._showResults(f);
          c.setEmotion('content', { fx: false });
          await this._wait(800);
        }
      } finally {
        f.active = false;
        if (!f.shown) this._showResults(f);
      }
    });
  }

  /** The user opened one of the results. */
  fetchOpened() {
    if (this.state !== 'idle') return;
    this.run(async () => {
      this.c.setEmotion('love');
      await this.c.play('hug', 1300);
    });
  }

  _showResults(f) {
    if (f.shown) return;
    f.shown = true;
    this.onShowResults(f.id);
  }

  async _fetchErrand(f, tok) {
    const c = this.c;
    const scr = window.screen;
    const w = window.innerWidth;
    const h = window.innerHeight;
    const left = scr.availLeft || 0;
    const top = scr.availTop || 0;
    const right = left + scr.availWidth - w;

    // 1) "On it!" - then run to the nearest side of the screen
    this.lookLock = true;
    c.setCarry(false);
    c.setPose('idle');
    c.setEmotion('excited');
    await c.play('hop', 420);
    if (tok.cancelled) return;
    const goLeft = window.screenX - left < right - window.screenX;
    c.setFacing(goLeft ? -1 : 1);
    c.look(goLeft ? -0.9 : 0.9, 0);
    c.setPose('walk');
    await this.m.dashTo(goLeft ? left : right, window.screenY, tok, { pxPerSec: 650 });
    if (tok.cancelled) return;

    // 2) rummage through the files until the search is done
    c.setPose('idle');
    c.setEmotion('curious', { fx: false });
    c.look(goLeft ? -1 : 1, 0.5);
    const t0 = Date.now();
    while (!f.done && !tok.cancelled && Date.now() - t0 < 60000) {
      c.effect('search');
      c.effect('paper');
      await c.play('dig', 1200);
    }
    if (tok.cancelled) return;
    // keep digging a moment even when the search was instant
    if (Date.now() - t0 < 1800) {
      c.effect('paper');
      await c.play('dig', 1200);
      if (tok.cancelled) return;
    }

    if (f.count > 0) {
      // 3) found it! pick up the folder and carry it to the middle of the desktop
      c.setEmotion('excited');
      await c.play('jump', 700);
      if (tok.cancelled) return;
      c.setCarry(true);
      c.setEmotion('happy', { fx: false });
      const cx = Math.round(left + scr.availWidth / 2 - w / 2);
      const cy = Math.round(top + scr.availHeight / 2 - h * 0.45);
      c.setFacing(cx < window.screenX ? -1 : 1);
      c.look(cx < window.screenX ? -0.8 : 0.8, -0.2);
      c.setPose('walk');
      await this.m.dashTo(cx, cy, tok, { pxPerSec: 560 });
      if (tok.cancelled) return;
      // 4) drop it and show what she found
      c.setPose('idle');
      c.look(0, 0);
      c.setCarry(false);
      c.effect('puff');
      c.effect('sparkle');
      await c.play('land', 380);
      if (tok.cancelled) return;
      this._showResults(f);
      c.setEmotion('excited');
      await c.play('wave', 1400);
    } else {
      // nothing found: sad shrug, then show the empty result
      c.setEmotion('sad');
      await c.play('sigh', 1400);
      if (tok.cancelled) return;
      this._showResults(f);
      await this._wait(1500);
    }
  }

  // ------------------------------------------------------------ reactions to the user

  _buildReactions() {
    const c = this.c;
    return {
      surprised: async (tok) => {
        c.setEmotion('surprised');
        await c.play('hop', 420);
        if (tok.cancelled) return;
        await this._wait(500);
        if (tok.cancelled) return;
        c.setEmotion('happy');
        await this._wait(900);
      },
      hop: async () => {
        c.setEmotion('excited');
        await c.play('jump', 700);
      },
      giggle: async () => {
        c.setEmotion('happy');
        await c.play('giggle', 1200);
      },
      love: async () => {
        this.affection += 3;
        c.setEmotion('love');
        await c.play('hug', 1500);
      },
      hug: async () => {
        c.setEmotion('love');
        c.effect('hearts');
        await c.play('hug', 1800);
      },
      shy: async (tok) => {
        c.setEmotion('shy');
        await c.play('cover', 1600);
        if (tok.cancelled) return;
        c.setEmotion('embarrassed');
        await this._wait(800);
      },
      spin: async (tok) => {
        c.setEmotion('excited', { fx: false });
        await c.play('spin', 1200);
        if (tok.cancelled) return;
        c.setEmotion('happy');
        await this._wait(600);
      },
      wave: async () => {
        c.setEmotion('happy');
        this.lookLock = true;
        c.look(0, 0);
        await c.play('wave', 1400);
      },
      tilt: async () => {
        c.setEmotion('curious');
        await c.play('tilt', 1500);
      },
      stretchy: async () => {
        c.setEmotion('sleepy', { fx: false });
        await c.play('stretch', 1500);
      },

      // double-click specials
      bigDance: async () => {
        c.setEmotion('excited');
        const notes = setInterval(() => c.effect('notes'), 700);
        c.effect('notes');
        await c.play('dance', 4200);
        clearInterval(notes);
      },
      backflip: async (tok) => {
        c.setEmotion('excited', { fx: false });
        await c.play('backflip', 1000);
        if (tok.cancelled) return;
        c.effect('puff');
        c.setEmotion('happy');
        await c.play('land', 380);
        await this._wait(600);
      },
      happyRoll: async (tok) => {
        c.setEmotion('happy');
        await c.play('roll', 900);
        if (tok.cancelled) return;
        await c.play('roll', 900);
        if (tok.cancelled) return;
        c.effect('sparkle');
        await this._wait(700);
      },
      loveBurst: async () => {
        this.affection += 5;
        c.setEmotion('love', { fx: false });
        c.effect('loveBurst');
        await c.play('hug', 2000);
      },
      shyHide: async (tok) => {
        c.setEmotion('embarrassed');
        await c.play('cover', 2400);
        if (tok.cancelled) return;
        c.setEmotion('love');
        await this._wait(900);
      },

      annoyed: async (tok) => {
        c.setEmotion('angry');
        await c.play('shake', 750);
        if (tok.cancelled) return;
        if (this.p.dramatic) {
          c.setEmotion('sad');
          await c.play('melt', 2400);
          if (tok.cancelled) return;
        } else {
          c.setFacing(-c.facing);
          c.setEmotion('grumpy', { fx: false });
          await c.play('huff', 2200);
          if (tok.cancelled) return;
          c.setFacing(-c.facing);
        }
        c.setEmotion('neutral', { fx: false });
        await this._wait(400);
      },
    };
  }

  _pickReaction(list) {
    const options = list.filter((r) => r !== this.lastReaction);
    let name = pick(options.length ? options : list);
    // very affectionate Mimi sometimes answers any click with love
    if (this.affection > 80 && Math.random() < 0.25) name = 'love';
    this.lastReaction = name;
    return name;
  }

  onClick() {
    this.lastInteraction = Date.now();
    if (this.state === 'dragged') return;
    if (this.fetch && this.fetch.active) return; // busy on an errand
    if (this.state === 'sleeping') return this.wakeUp({ grumpy: true });

    const now = Date.now();
    this.clicks = this.clicks.filter((t) => now - t < 5000);
    this.clicks.push(now);
    if (this.clicks.length >= this.p.annoyThreshold) {
      this.clicks = [];
      this.affection = clamp(this.affection - 5, 0, 100);
      return this.run((tok) => this.reactions.annoyed(tok));
    }
    if (this.clicks.length === this.p.annoyThreshold - 1) {
      // getting a little irritated...
      return this.run(async (tok) => {
        this.c.setEmotion('grumpy', { fx: false });
        this.c.effect('sweat');
        await this.c.play('sigh', 1200);
      });
    }
    this.affection = clamp(this.affection + 1, 0, 100);
    const name = this._pickReaction(this.p.clickReactions);
    this.run((tok) => this.reactions[name](tok));
  }

  onDoubleClick() {
    this.lastInteraction = Date.now();
    if (this.state === 'dragged') return;
    if (this.fetch && this.fetch.active) return;
    if (this.state === 'sleeping') return this.wakeUp({ grumpy: false });
    const name = pick(this.p.doubleReactions);
    this.run((tok) => this.reactions[name](tok));
  }

  onDragStart() {
    this.lastInteraction = Date.now();
    clearTimeout(this.timer);
    this.interrupt();
    this.state = 'dragged';
    this.sleepReason = null;
    this.lookLock = true;
    this.c.setCarry(false);
    this.c.setPose('drag');
    this.c.look(0, 0.5);
    this.c.setEmotion(this.p.dragEmotion);
    if (this.p.dramatic) this.c.effect('sweat');
  }

  onDragEnd() {
    this.run(async (tok) => {
      const c = this.c;
      c.setPose('idle');
      c.effect('puff');
      await c.play('land', 380);
      if (tok.cancelled) return;
      if (this.p.dropEmotion === 'dizzy') {
        c.setEmotion('embarrassed', { fx: false });
        c.effect('dizzy');
        await this._wait(1800);
      } else {
        c.setEmotion(this.p.dropEmotion);
        await this._wait(1300);
      }
    });
  }

  onHover(isOver) {
    if (!isOver || this.state !== 'idle') return;
    const now = Date.now();
    if (now - this.lastHover < 7000) return;
    this.lastHover = now;
    this._proximityReaction();
  }

  onCursor(d) {
    const scale = d.bw / 220;
    const cx = d.bx + d.bw / 2;
    const cy = d.by + d.bh * 0.55;
    const dx = d.x - cx;
    const dy = d.y - cy;
    const dist = Math.hypot(dx, dy);
    const speed = this.cursor.x == null ? 0 : Math.hypot(d.x - this.cursor.x, d.y - this.cursor.y);
    this.cursor = { x: d.x, y: d.y, dx, dy, dist, speed, scale };
    this.m.setScale(scale);

    this._handleIdle(d.idle);
    if (this.state === 'sleeping' || this.state === 'dragged' || this.lookLock) return;

    const range = 360 * scale;
    this.c.look(clamp(dx / range, -1, 1), clamp(dy / range, -1, 1));

    // getting curious when the cursor comes close
    const now = Date.now();
    if (this.state === 'idle' && dist < 150 * scale && now - this.lastProximity > 9000) {
      this.lastProximity = now;
      this._proximityReaction(speed > 60);
    }
  }

  _proximityReaction(fast = false) {
    const kind = this.p.proximity;
    this.run(async (tok) => {
      const c = this.c;
      if (fast && kind === 'shy') {
        c.setEmotion('surprised');
        await c.play('hop', 420);
        if (tok.cancelled) return;
        c.setEmotion('shy');
        await c.play('cover', 1500);
        return;
      }
      switch (kind) {
        case 'shy':
          c.setEmotion('shy');
          await this._wait(1800);
          break;
        case 'love':
          c.setEmotion('love');
          await c.play('hug', 1500);
          break;
        case 'excited':
          c.setEmotion('excited');
          await c.play('hop', 420);
          await this._wait(800);
          break;
        case 'sleepy':
          c.setEmotion('sleepy', { fx: false });
          await this._wait(1500);
          break;
        case 'surprised':
          c.setEmotion('surprised');
          await c.play('hop', 420);
          await this._wait(900);
          break;
        default:
          c.setEmotion('curious');
          await c.play('tilt', 1500);
      }
    });
  }

  _handleIdle(idleSeconds) {
    if (typeof idleSeconds !== 'number') return;
    const limit = (this.settings.sleepAfterMinutes || 5) * 60;
    if (this.fetch && this.fetch.active) return;
    if (idleSeconds >= limit && this.state !== 'sleeping' && this.state !== 'dragged') {
      this.run((tok) => this._sleep(tok, 0, 'system'), { state: 'sleeping' });
    } else if (this.state === 'sleeping' && this.sleepReason === 'system' && idleSeconds < 2) {
      this.wakeUp();
    }
  }
}
