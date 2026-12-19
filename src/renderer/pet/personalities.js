// Personality presets. Each one tunes how often Mimi chooses each behaviour
// and how she reacts to clicks, drags and the cursor.

const BASE_WEIGHTS = {
  lookAround: 5,
  walk: 4,
  sit: 2,
  stretch: 1.2,
  dance: 1.2,
  playToy: 1.2,
  spin: 0.8,
  roll: 0.6,
  wave: 1,
  jumpTo: 0.8,
  nap: 0.6,
  melt: 0.3,
  shyPeek: 0.5,
  seekCursor: 0.8,
  tilt: 1,
  lonely: 0.4,
  zoomies: 0.5,
};

const BASE = {
  energyDrain: 1,
  annoyThreshold: 5,
  clickReactions: ['surprised', 'giggle', 'love', 'shy', 'spin', 'wave', 'tilt'],
  doubleReactions: ['bigDance', 'backflip', 'happyRoll', 'loveBurst'],
  dragEmotion: 'surprised',
  dropEmotion: 'happy',
  proximity: 'curious',
  dramatic: false,
};

const make = (over) => ({
  ...BASE,
  ...over,
  weights: { ...BASE_WEIGHTS, ...(over.weights || {}) },
});

export const PERSONALITIES = {
  balanced: make({}),

  playful: make({
    weights: { dance: 3, playToy: 3, spin: 2, roll: 1.5, jumpTo: 2, sit: 1, nap: 0.3, wave: 1.5, zoomies: 2 },
    energyDrain: 1.2,
    annoyThreshold: 7,
    clickReactions: ['giggle', 'spin', 'wave', 'surprised', 'giggle', 'hop'],
    doubleReactions: ['bigDance', 'backflip', 'happyRoll'],
    dragEmotion: 'excited',
    dropEmotion: 'excited',
    proximity: 'excited',
  }),

  shy: make({
    weights: { shyPeek: 3, sit: 3, walk: 2.5, dance: 0.5, seekCursor: 0.2, wave: 0.6 },
    annoyThreshold: 4,
    clickReactions: ['shy', 'shy', 'surprised', 'love'],
    doubleReactions: ['loveBurst', 'shyHide'],
    dragEmotion: 'embarrassed',
    dropEmotion: 'shy',
    proximity: 'shy',
  }),

  sleepy: make({
    weights: { nap: 3, sit: 4, stretch: 2.5, walk: 1.5, dance: 0.4, jumpTo: 0.2, spin: 0.3, roll: 0.2, playToy: 0.5 },
    energyDrain: 2,
    annoyThreshold: 4,
    clickReactions: ['surprised', 'tilt', 'love', 'stretchy'],
    doubleReactions: ['happyRoll', 'loveBurst'],
    dragEmotion: 'sleepy',
    dropEmotion: 'sleepy',
    proximity: 'sleepy',
  }),

  clingy: make({
    weights: { seekCursor: 5, wave: 2, lonely: 2, walk: 2 },
    annoyThreshold: 9,
    clickReactions: ['love', 'love', 'giggle', 'wave', 'hug'],
    doubleReactions: ['loveBurst', 'bigDance'],
    dragEmotion: 'love',
    dropEmotion: 'love',
    proximity: 'love',
  }),

  dramatic: make({
    weights: { melt: 2.5, spin: 1.5, dance: 2, lonely: 1.2, sit: 1.5 },
    annoyThreshold: 4,
    clickReactions: ['surprised', 'surprised', 'love', 'giggle', 'shy'],
    doubleReactions: ['backflip', 'loveBurst', 'bigDance'],
    dragEmotion: 'surprised',
    dropEmotion: 'dizzy',
    proximity: 'surprised',
    dramatic: true,
  }),

  energetic: make({
    weights: { walk: 6, jumpTo: 3, dance: 2.5, roll: 2, spin: 1.5, sit: 0.8, nap: 0.2, lookAround: 3, zoomies: 2.5 },
    energyDrain: 0.6,
    annoyThreshold: 6,
    clickReactions: ['hop', 'spin', 'giggle', 'wave', 'surprised'],
    doubleReactions: ['backflip', 'bigDance', 'happyRoll'],
    dragEmotion: 'excited',
    dropEmotion: 'excited',
    proximity: 'excited',
  }),
};

// behaviours that move the window around the desktop
export const MOVING = ['walk', 'jumpTo', 'roll', 'seekCursor', 'zoomies'];
export const ENERGETIC = ['walk', 'dance', 'playToy', 'spin', 'roll', 'jumpTo', 'seekCursor', 'zoomies'];
export const RESTFUL = ['sit', 'nap', 'stretch', 'lookAround'];
