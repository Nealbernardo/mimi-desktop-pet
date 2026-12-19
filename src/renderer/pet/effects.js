// Small visual effects (hearts, sparkles, sweat drops, sleep marks...).
// Each factory returns SVG markup drawn in the 200x200 view box.
// Icons only - no words, no speech bubbles.

const heart = (x, y, s = 1, fill = '#ff5d8f') =>
  `<path fill="${fill}" d="M${x} ${y + 7 * s} C${x - 11 * s} ${y - 1 * s}, ${x - 6 * s} ${y - 10 * s}, ${x} ${y - 4 * s} C${x + 6 * s} ${y - 10 * s}, ${x + 11 * s} ${y - 1 * s}, ${x} ${y + 7 * s} Z"/>`;

const star = (x, y, r = 6, fill = '#ffd166') =>
  `<path fill="${fill}" d="M${x} ${y - r} Q${x + r * 0.22} ${y - r * 0.22} ${x + r} ${y} Q${x + r * 0.22} ${y + r * 0.22} ${x} ${y + r} Q${x - r * 0.22} ${y + r * 0.22} ${x - r} ${y} Q${x - r * 0.22} ${y - r * 0.22} ${x} ${y - r} Z"/>`;

const drop = (x, y, s = 1, fill = '#8ecae6') =>
  `<path fill="${fill}" stroke="#5aa9d6" stroke-width="1" d="M${x} ${y - 7 * s} Q${x + 6 * s} ${y + 1 * s} ${x + 4.5 * s} ${y + 4 * s} A${5 * s} ${5 * s} 0 0 1 ${x - 4.5 * s} ${y + 4 * s} Q${x - 6 * s} ${y + 1 * s} ${x} ${y - 7 * s} Z"/>`;

const zMark = (x, y, s = 1) =>
  `<polyline fill="none" stroke="#7b6cf6" stroke-width="${2.6 * s}" stroke-linecap="round" stroke-linejoin="round" points="${x - 5 * s},${y - 5 * s} ${x + 5 * s},${y - 5 * s} ${x - 5 * s},${y + 5 * s} ${x + 5 * s},${y + 5 * s}"/>`;

const note = (x, y, fill = '#9b5de5') =>
  `<g fill="${fill}" stroke="${fill}"><ellipse cx="${x}" cy="${y + 8}" rx="4" ry="3"/><line x1="${x + 3.6}" y1="${y + 8}" x2="${x + 3.6}" y2="${y - 6}" stroke-width="1.8"/><path d="M${x + 3.6} ${y - 6} q6 2 6 8" fill="none" stroke-width="1.8"/></g>`;

const wrap = (cls, inner, delay = 0) =>
  `<g class="fx ${cls}" style="animation-delay:${delay}ms">${inner}</g>`;

export const EFFECTS = {
  hearts: () =>
    wrap('fx-float', heart(132, 62, 1)) +
    wrap('fx-float', heart(68, 66, 0.8, '#ff85a1'), 250) +
    wrap('fx-float', heart(104, 46, 0.65), 500),

  loveBurst: () =>
    [[60, 70], [140, 70], [100, 40], [44, 110], [156, 110], [80, 50], [120, 50]]
      .map(([x, y], i) => wrap('fx-float', heart(x, y, 0.6 + (i % 3) * 0.2), i * 120)).join(''),

  sparkle: () =>
    wrap('fx-pop', star(48, 74, 7)) +
    wrap('fx-pop', star(154, 82, 6, '#fff3b0'), 180) +
    wrap('fx-pop', star(142, 44, 5), 360) +
    wrap('fx-pop', star(60, 40, 4, '#fff3b0'), 520),

  tear: () => wrap('fx-drop', drop(72, 120, 0.8)),

  sweat: () => wrap('fx-drop', drop(150, 72, 1)),

  vein: () =>
    wrap('fx-pulse',
      `<g stroke="#ef233c" stroke-width="3" fill="none" stroke-linecap="round">
        <path d="M138 58 q5 3 2 8"/><path d="M152 58 q-5 3 -2 8"/>
        <path d="M138 76 q5 -3 2 -8"/><path d="M152 76 q-5 -3 -2 -8"/></g>`),

  question: () =>
    wrap('fx-pop',
      `<g stroke="#4cc9f0" stroke-width="3.4" fill="none" stroke-linecap="round">
        <path d="M140 46 q0 -8 8 -8 q8 0 8 7 q0 5 -8 8 v4"/></g>
       <circle cx="148" cy="64" r="2.4" fill="#4cc9f0"/>`),

  exclaim: () =>
    wrap('fx-pop',
      `<line x1="150" y1="36" x2="150" y2="54" stroke="#f77f00" stroke-width="4.5" stroke-linecap="round"/>
       <circle cx="150" cy="63" r="3" fill="#f77f00"/>`),

  zzz: () =>
    wrap('fx-z', zMark(130, 72, 0.7)) +
    wrap('fx-z', zMark(138, 62, 0.9), 600) +
    wrap('fx-z', zMark(146, 50, 1.1), 1200),

  notes: () =>
    wrap('fx-float', note(152, 66)) + wrap('fx-float', note(44, 72, '#f15bb5'), 400),

  ball: () =>
    wrap('fx-ball',
      `<circle cx="100" cy="40" r="9" fill="#ff6b6b"/>
       <path d="M91 40 Q100 34 109 40" stroke="#fff" stroke-width="2" fill="none"/>
       <circle cx="97" cy="36" r="2" fill="#fff" opacity=".8"/>`),

  dizzy: () =>
    wrap('fx-orbit', star(72, 56, 5) + star(128, 56, 5, '#fff3b0') + star(100, 44, 4)),

  puff: () =>
    wrap('fx-puff', '<circle cx="66" cy="182" r="6" fill="#ffffff" opacity=".8"/>') +
    wrap('fx-puff', '<circle cx="134" cy="182" r="6" fill="#ffffff" opacity=".8"/>', 60) +
    wrap('fx-puff', '<circle cx="54" cy="178" r="4" fill="#ffffff" opacity=".7"/>', 120) +
    wrap('fx-puff', '<circle cx="146" cy="178" r="4" fill="#ffffff" opacity=".7"/>', 120),
  // magnifying glass while searching
  search: () =>
    wrap('fx-pop',
      `<g stroke="#b388ff" stroke-width="4" fill="none" stroke-linecap="round">
        <circle cx="150" cy="46" r="10" fill="rgba(190,230,255,.35)"/>
        <line x1="157" y1="53" x2="167" y2="63"/></g>
       <circle cx="146" cy="42" r="2.6" fill="#ffffff" opacity=".8"/>`),

  // little papers and folders flying out while she digs
  paper: () =>
    wrap('fx-fly-l', `<rect x="56" y="150" width="12" height="15" rx="2" fill="#f4f0ff" stroke="#a996c4" stroke-width="1.4"/>`) +
    wrap('fx-fly-r', `<path d="M128 152 h7 l2 2 h9 v10 h-18 z" fill="#ffcf5c" stroke="#c9952c" stroke-width="1.4"/>`, 250) +
    wrap('fx-fly-l', `<rect x="70" y="152" width="10" height="13" rx="2" fill="#ffffff" stroke="#a996c4" stroke-width="1.4"/>`, 500),
};

export const EFFECT_DURATION = 2400;
