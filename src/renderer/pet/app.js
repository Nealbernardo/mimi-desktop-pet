// Entry point for the pet window: wires the character, brain, motion and input.

import { Character } from './character.js';
import { Motion } from './motion.js';
import { Brain } from './brain.js';
import { setupInteractions } from './interactions.js';

const api = window.mimi;
const character = new Character(document.getElementById('pet'));
const motion = new Motion(api);
const brain = new Brain(character, motion);

function applySettings(s) {
  character.setSkin(s.skin);
  character.setColor(s.color);
  character.setSpeed(s.speed);
  motion.setSpeed(s.speed);
  brain.applySettings(s);
}

applySettings(await api.getSettings());
api.onSettings(applySettings);
api.onCursor((data) => brain.onCursor(data));
setupInteractions({ api, character, brain });

// finder helper: Mimi runs errands to find folders and files
brain.onShowResults = (id) => api.finderShowResults(id);
api.onFinderStarted(({ id }) => brain.startFetch(id));
api.onFinderDone(({ id, count }) => brain.fetchDone(id, count));
api.onFinderOpened(() => brain.fetchOpened());
api.onFinderApp(({ id, mode }) => brain.startAppErrand(id, mode));
brain.start();

// Exposed for debugging in DevTools (e.g. __mimi.brain.reactions.bigDance(...)).
window.__mimi = { character, brain, motion };
