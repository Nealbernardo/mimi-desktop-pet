// Visual emotion definitions. Emotions are shown ONLY through the face,
// body and small visual effects - never through words.

export const MOUTHS = {
  neutral: { d: 'M95 129 Q100 131.5 105 129' },
  smile: { d: 'M92 127 Q100 135 108 127' },
  bigSmile: { d: 'M90 126 Q100 141 110 126 Q100 129 90 126 Z', filled: true },
  frown: { d: 'M92 133 Q100 125 108 133' },
  o: { d: 'M100 124 a5.5 6.5 0 1 0 0.01 0 Z', filled: true },
  smallO: { d: 'M100 126 a3.5 4 0 1 0 0.01 0 Z', filled: true },
  wavy: { d: 'M90 130 q2.5 -3.5 5 0 t5 0 t5 0 t5 0' },
  cat: { d: 'M91 127 q4.5 5 9 0 q4.5 5 9 0' },
  pout: { d: 'M94 132 Q100 127.5 106 132' },
  tiny: { d: 'M97 129 Q100 131 103 129' },
  sleep: { d: 'M100 127 a3 3 0 1 0 0.01 0 Z', filled: true },
};

// Brow paths [left, right]; empty = hidden.
export const BROWS = {
  none: ['', ''],
  angry: ['M65 89 L88 97', 'M135 89 L112 97'],
  sad: ['M65 97 L88 90', 'M135 97 L112 90'],
  up: ['M66 88 Q77 81 88 88', 'M112 88 Q123 81 134 88'],
  curious: ['M66 86 Q77 78 88 86', 'M112 93 L134 93'],
};

// eye: open | wide | half | happy | closed | squeeze | heart
// blush: off | on | strong
export const EMOTIONS = {
  neutral: { eye: 'open', mouth: 'neutral', brow: 'none', blush: 'off' },
  happy: { eye: 'happy', mouth: 'bigSmile', brow: 'none', blush: 'on', effect: 'sparkle' },
  sad: { eye: 'open', mouth: 'frown', brow: 'sad', blush: 'off', effect: 'tear' },
  angry: { eye: 'open', mouth: 'pout', brow: 'angry', blush: 'off', effect: 'vein' },
  sleepy: { eye: 'half', mouth: 'tiny', brow: 'none', blush: 'off' },
  excited: { eye: 'wide', mouth: 'bigSmile', brow: 'up', blush: 'on', effect: 'sparkle' },
  shy: { eye: 'happy', mouth: 'wavy', brow: 'sad', blush: 'strong' },
  curious: { eye: 'wide', mouth: 'smallO', brow: 'curious', blush: 'off', effect: 'question' },
  surprised: { eye: 'wide', mouth: 'o', brow: 'up', blush: 'off', effect: 'exclaim' },
  embarrassed: { eye: 'squeeze', mouth: 'wavy', brow: 'sad', blush: 'strong', effect: 'sweat' },
  love: { eye: 'heart', mouth: 'cat', brow: 'none', blush: 'strong', effect: 'hearts' },
  // internal states used by the behaviour engine
  sleeping: { eye: 'closed', mouth: 'sleep', brow: 'none', blush: 'off' },
  content: { eye: 'open', mouth: 'smile', brow: 'none', blush: 'off' },
  grumpy: { eye: 'half', mouth: 'pout', brow: 'angry', blush: 'off' },
};
