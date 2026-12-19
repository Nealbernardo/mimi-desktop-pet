'use strict';

// Right-click menu shown when the user right-clicks Mimi.

const { Menu } = require('electron');
const { SKINS, PERSONALITIES, FREQUENCIES, COLORS } = require('./constants');

function buildContextMenu({ settings, update, openSettings, openFinder, findHotkey, hide, quit, resetPosition }) {
  // Checkbox items (not radio) so custom slider values don't force a wrong check mark.
  const choice = (label, key, value) => ({
    label,
    type: 'checkbox',
    checked: settings[key] === value,
    click: () => update({ [key]: value }),
  });
  const toggle = (label, key) => ({
    label,
    type: 'checkbox',
    checked: !!settings[key],
    click: (item) => update({ [key]: item.checked }),
  });

  return Menu.buildFromTemplate([
    { label: 'Find a folder or file…', accelerator: findHotkey, registerAccelerator: false, click: openFinder },
    { type: 'separator' },
    {
      label: 'Size',
      submenu: [
        choice('Small', 'size', 0.7),
        choice('Medium', 'size', 1),
        choice('Large', 'size', 1.4),
        choice('Extra large', 'size', 1.8),
      ],
    },
    {
      label: 'Animation speed',
      submenu: [
        choice('Slow', 'speed', 0.6),
        choice('Normal', 'speed', 1),
        choice('Fast', 'speed', 1.5),
      ],
    },
    { label: 'Activity', submenu: FREQUENCIES.map(([id, label]) => choice(label, 'frequency', id)) },
    { label: 'Personality', submenu: PERSONALITIES.map(([id, label]) => choice(label, 'personality', id)) },
    { label: 'Skin', submenu: SKINS.map(([id, label]) => choice(label, 'skin', id)) },
    { label: 'Color', submenu: COLORS.map(([hex, label]) => choice(label, 'color', hex)) },
    { type: 'separator' },
    toggle('Random movement', 'randomMovement'),
    toggle('Always on top', 'alwaysOnTop'),
    toggle('Launch at Windows startup', 'autoLaunch'),
    { type: 'separator' },
    { label: 'All settings…', click: openSettings },
    { label: 'Bring Mimi back to corner', click: resetPosition },
    { label: 'Hide Mimi', click: hide },
    { label: 'Quit', click: quit },
  ]);
}

module.exports = { buildContextMenu };
