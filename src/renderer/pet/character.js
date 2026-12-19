// Mimi's body: builds the SVG character and exposes a small API for
// expressions, poses, one-shot actions, looking, blinking and effects.

import { EMOTIONS, MOUTHS, BROWS } from './emotions.js';
import { EFFECTS, EFFECT_DURATION } from './effects.js';

const EARS = {
  blob: `
    <g id="sprout">
      <path class="stem" d="M100 60 Q97 48 101 37"/>
      <path class="leaf" d="M101 39 C109 26 124 28 127 35 C119 44 108 44 101 39 Z"/>
      <path class="leaf leaf-b" d="M100 41 C93 31 81 32 78 37 C85 45 95 45 100 41 Z"/>
    </g>`,
  cat: `
    <path class="ear" d="M50 94 L55 40 L90 66 Z"/>
    <path class="ear-in" d="M58 83 L61 54 L80 68 Z"/>
    <path class="ear" d="M150 94 L145 40 L110 66 Z"/>
    <path class="ear-in" d="M142 83 L139 54 L120 68 Z"/>`,
  bunny: `
    <g id="ear-l-b"><ellipse class="ear" cx="76" cy="40" rx="12" ry="30" transform="rotate(-12 76 40)"/>
      <ellipse class="ear-in" cx="76" cy="43" rx="5.5" ry="21" transform="rotate(-12 76 43)"/></g>
    <g id="ear-r-b"><ellipse class="ear" cx="124" cy="40" rx="12" ry="30" transform="rotate(12 124 40)"/>
      <ellipse class="ear-in" cx="124" cy="43" rx="5.5" ry="21" transform="rotate(12 124 43)"/></g>`,
  bear: `
    <circle class="ear" cx="56" cy="72" r="17"/><circle class="ear-in" cx="56" cy="72" r="9"/>
    <circle class="ear" cx="144" cy="72" r="17"/><circle class="ear-in" cx="144" cy="72" r="9"/>`,
};

// Soft round body shared by Sprout, Kitty, Bunny and Bear.
const SOFT_BODY = `
  <path id="body" d="M100 58 C141 58 160 88 160 122 C160 157 134 173 100 173 C66 173 40 157 40 122 C40 88 59 58 100 58 Z"/>
  <path id="body-shine" d="M100 58 C141 58 160 88 160 122 C160 157 134 173 100 173 C66 173 40 157 40 122 C40 88 59 58 100 58 Z"/>
  <ellipse id="belly" cx="100" cy="146" rx="33" ry="21"/>`;

const SOFT = {
  back: '',
  body: SOFT_BODY,
  footL: '<ellipse class="foot" cx="79" cy="171" rx="15" ry="9"/>',
  footR: '<ellipse class="foot" cx="121" cy="171" rx="15" ry="9"/>',
  front: '',
};

// Neon Bot: a cat-eared screen-face robot. Its face is shown on the screen.
const ROBOT = {
  back: `
    <g id="tail">
      <path class="rb-tail" d="M150 146 C174 152 186 136 182 118 C180 108 186 100 194 103"/>
      <path class="rb-tail-tip" d="M182 113 C182 106 187 101 194 103"/>
    </g>`,
  ears: `
    <path class="rb-ear" d="M44 84 L55 36 L90 66 Z"/>
    <path class="rb-ear-in" d="M55 73 L60 48 L79 64 Z"/>
    <path class="rb-ear" d="M156 84 L145 36 L110 66 Z"/>
    <path class="rb-ear-in" d="M145 73 L140 48 L121 64 Z"/>`,
  body: `
    <rect class="rb-light" x="87" y="57" width="26" height="8" rx="3"/>
    <rect class="rb-box" x="38" y="62" width="124" height="100" rx="18"/>
    <rect class="rb-bevel" x="48" y="66" width="104" height="6" rx="3"/>
    <rect class="rb-screen" x="50" y="77" width="100" height="72" rx="13"/>
    <rect class="rb-glare" x="57" y="82" width="34" height="4.5" rx="2.2"/>
    <path class="rb-mark" d="M153 132 l5 7 M158 132 l-5 7"/>`,
  footL: `
    <rect class="rb-leg" x="60" y="150" width="34" height="26" rx="6"/>
    <path class="rb-stripe" d="M67 174 L72 161 L77 161 L72 174 Z"/>
    <path class="rb-stripe" d="M78 174 L83 161 L88 161 L83 174 Z"/>`,
  footR: `
    <rect class="rb-leg" x="106" y="150" width="34" height="26" rx="6"/>
    <path class="rb-stripe" d="M113 174 L118 161 L123 161 L118 174 Z"/>
    <path class="rb-stripe" d="M124 174 L129 161 L134 161 L129 174 Z"/>`,
  front: `
    <g class="rb-phone-l"><circle class="rb-phone" cx="33" cy="116" r="14"/><circle class="rb-ring" cx="31" cy="116" r="7.5"/></g>
    <g class="rb-phone-r"><circle class="rb-phone" cx="167" cy="116" r="14"/><circle class="rb-ring" cx="169" cy="116" r="7.5"/></g>`,
};

const SKINS = {
  blob: { ...SOFT, ears: EARS.blob },
  cat: { ...SOFT, ears: EARS.cat },
  bunny: { ...SOFT, ears: EARS.bunny },
  bear: { ...SOFT, ears: EARS.bear },
  robot: ROBOT,
};

function eye(cx, cy, side) {
  const s = side === 'l' ? 1 : -1;
  return `
    <g class="eye" id="eye-${side}">
      <g class="eye-open"><g class="pupil">
        <ellipse class="iris" cx="${cx}" cy="${cy}" rx="9" ry="12"/>
        <circle class="shine" cx="${cx + 3}" cy="${cy - 5}" r="3.6"/>
        <circle class="shine" cx="${cx - 3}" cy="${cy + 5}" r="1.7"/>
      </g></g>
      <path class="eye-line eye-happy" d="M${cx - 9} ${cy + 3} Q${cx} ${cy - 9} ${cx + 9} ${cy + 3}"/>
      <path class="eye-line eye-closed" d="M${cx - 9} ${cy} Q${cx} ${cy + 7} ${cx + 9} ${cy}"/>
      <path class="eye-line eye-squeeze" d="M${cx - 6 * s} ${cy - 7} L${cx + 6 * s} ${cy} L${cx - 6 * s} ${cy + 7}"/>
      <path class="eye-heart" d="M${cx} ${cy + 10} C${cx - 16} ${cy}, ${cx - 9} ${cy - 13}, ${cx} ${cy - 5} C${cx + 9} ${cy - 13}, ${cx + 16} ${cy}, ${cx} ${cy + 10} Z"/>
    </g>`;
}

const TEMPLATE = `
<svg id="mimi" viewBox="0 0 200 200" xmlns="http://www.w3.org/2000/svg" data-pose="idle" data-eye="open" data-blush="off">
  <defs>
    <radialGradient id="bodyShade" cx="40%" cy="32%" r="75%">
      <stop offset="0%" stop-color="#ffffff" stop-opacity=".55"/>
      <stop offset="55%" stop-color="#ffffff" stop-opacity="0"/>
    </radialGradient>
    <linearGradient id="rbBox" x1="0" y1="0" x2="0.35" y2="1">
      <stop offset="0%" stop-color="#ffffff"/>
      <stop offset="55%" stop-color="#e8e0ff"/>
      <stop offset="100%" stop-color="#bfeeff"/>
    </linearGradient>
  </defs>
  <ellipse id="shadow" cx="100" cy="183" rx="42" ry="6.5"/>
  <g id="flip"><g id="root"><g id="hit">
    <g id="body-group">
      <g id="back"></g>
      <g id="ears"></g>
      <g id="feet"><g id="foot-l"></g><g id="foot-r"></g></g>
      <g id="body-art"></g>
      <g id="face"><g id="face-look">
        <g id="blush"><ellipse cx="63" cy="124" rx="9.5" ry="5.5"/><ellipse cx="137" cy="124" rx="9.5" ry="5.5"/></g>
        <g id="blush-lines"><path d="M57 131 L61 121 M64 131 L68 121"/><path d="M132 131 L136 121 M139 131 L143 121"/></g>
        ${eye(78, 108, 'l')}
        ${eye(122, 108, 'r')}
        <path id="brow-l" class="brow" d=""/>
        <path id="brow-r" class="brow" d=""/>
        <path id="mouth" d=""/>
      </g></g>
      <g id="arm-l" class="arm"><ellipse cx="43" cy="127" rx="10" ry="15" transform="rotate(22 43 127)"/></g>
      <g id="arm-r" class="arm"><ellipse cx="157" cy="127" rx="10" ry="15" transform="rotate(-22 157 127)"/></g>
      <g id="front"></g>
    </g>
  </g>
  <g id="carry">
    <path class="c-back" d="M80 22 a3 3 0 0 1 3 -3 h11 l4 4 h19 a3 3 0 0 1 3 3 v20 a3 3 0 0 1 -3 3 h-34 a3 3 0 0 1 -3 -3 z"/>
    <path class="c-paper" d="M85 25 h29 v16 h-29 z"/>
    <path class="c-front" d="M80 30 h40 v16 a3 3 0 0 1 -3 3 h-34 a3 3 0 0 1 -3 -3 z"/>
  </g>
  </g></g>
  <g id="fx"></g>
</svg>`;

// ---- colour helpers
const hexToRgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
const rgbToHex = (rgb) => '#' + rgb.map((v) => Math.round(v).toString(16).padStart(2, '0')).join('');
const mix = (a, b, t) => rgbToHex(hexToRgb(a).map((v, i) => v + (hexToRgb(b)[i] - v) * t));

export class Character {
  constructor(container) {
    container.innerHTML = TEMPLATE;
    this.svg = container.querySelector('#mimi');
    this.$ = (sel) => this.svg.querySelector(sel);
    this.mouth = this.$('#mouth');
    this.browL = this.$('#brow-l');
    this.browR = this.$('#brow-r');
    this.faceLook = this.$('#face-look');
    this.pupils = [...this.svg.querySelectorAll('.pupil')];
    this.fx = this.$('#fx');
    this.speed = 1;
    this.facing = 1;
    this.emotion = null;
    this._actionSeq = 0;
    this.setEmotion('neutral', { fx: false });
  }

  // ---------- appearance
  setSkin(skin) {
    const id = SKINS[skin] ? skin : 'blob';
    const parts = SKINS[id];
    this.$('#back').innerHTML = parts.back;
    this.$('#ears').innerHTML = parts.ears;
    this.$('#foot-l').innerHTML = parts.footL;
    this.$('#foot-r').innerHTML = parts.footR;
    this.$('#body-art').innerHTML = parts.body;
    this.$('#front').innerHTML = parts.front;
    this.svg.dataset.skin = id;
  }

  setColor(hex) {
    const root = document.documentElement.style;
    root.setProperty('--body', hex);
    root.setProperty('--body-dark', mix(hex, '#5a3a4a', 0.28));
    root.setProperty('--belly', mix(hex, '#ffffff', 0.62));
    root.setProperty('--ear-in', mix(hex, '#ff7aa8', 0.45));
  }

  setSpeed(speed) {
    this.speed = speed;
    document.documentElement.style.setProperty('--spd', String(speed));
  }

  // ---------- expression
  setEmotion(name, { fx = true } = {}) {
    const e = EMOTIONS[name] || EMOTIONS.neutral;
    const changed = this.emotion !== name;
    this.emotion = name;
    this.svg.dataset.emotion = name;
    this.svg.dataset.eye = e.eye;
    this.svg.dataset.blush = e.blush;
    const m = MOUTHS[e.mouth] || MOUTHS.neutral;
    this.mouth.setAttribute('d', m.d);
    this.mouth.classList.toggle('filled', !!m.filled);
    const [bl, br] = BROWS[e.brow] || BROWS.none;
    this.browL.setAttribute('d', bl);
    this.browR.setAttribute('d', br);
    if (fx && changed && e.effect) this.effect(e.effect);
  }

  blink() {
    if (!['open', 'wide', 'half'].includes(this.svg.dataset.eye)) return;
    this.svg.classList.add('blink');
    setTimeout(() => this.svg.classList.remove('blink'), 130);
  }

  /** x, y in -1..1 (screen direction). */
  look(x, y) {
    const lx = Math.max(-1, Math.min(1, x)) * this.facing;
    const ly = Math.max(-1, Math.min(1, y));
    this.faceLook.setAttribute('transform', `translate(${(lx * 7).toFixed(2)} ${(ly * 4.5).toFixed(2)})`);
    const p = `translate(${(lx * 2.6).toFixed(2)} ${(ly * 2.4).toFixed(2)})`;
    for (const el of this.pupils) el.setAttribute('transform', p);
  }

  /** Show or hide the folder Mimi carries on her head. */
  setCarry(on) {
    this.svg.classList.toggle('carrying', !!on);
  }

  setFacing(dir) {
    this.facing = dir < 0 ? -1 : 1;
    this.svg.classList.toggle('facing-left', this.facing < 0);
  }

  // ---------- body
  /** Persistent pose: idle | walk | sit | sit-nod | sleep | drag | air */
  setPose(pose) {
    this.svg.dataset.pose = pose;
  }

  /** One-shot action animation; resolves after `ms` (scaled by speed). */
  play(name, ms) {
    const id = ++this._actionSeq;
    delete this.svg.dataset.action;
    void this.svg.getBoundingClientRect(); // restart CSS animation if same name
    this.svg.dataset.action = name;
    return new Promise((resolve) => {
      setTimeout(() => {
        if (this._actionSeq === id) delete this.svg.dataset.action;
        resolve();
      }, ms / this.speed);
    });
  }

  clearAction() {
    this._actionSeq++;
    delete this.svg.dataset.action;
  }

  effect(name) {
    const make = EFFECTS[name];
    if (!make) return;
    const g = document.createElementNS('http://www.w3.org/2000/svg', 'g');
    g.innerHTML = make();
    this.fx.appendChild(g);
    setTimeout(() => g.remove(), EFFECT_DURATION + 1200);
  }
}
