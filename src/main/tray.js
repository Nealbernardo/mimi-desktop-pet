'use strict';

// System-tray icon so Mimi can be shown again after being hidden.

const { Tray, Menu, nativeImage } = require('electron');

function createTray({ iconPath, isVisible, toggleVisible, openSettings, openFinder, quit }) {
  let image = nativeImage.createFromPath(iconPath);
  if (!image.isEmpty()) image = image.resize({ width: 16, height: 16 });
  const tray = new Tray(image);
  tray.setToolTip('Mimi');

  const refresh = () => {
    tray.setContextMenu(
      Menu.buildFromTemplate([
        { label: 'Find a folder or file…  (Ctrl+Alt+F)', click: openFinder },
        { label: isVisible() ? 'Hide Mimi' : 'Show Mimi', click: toggleVisible },
        { label: 'Settings…', click: openSettings },
        { type: 'separator' },
        { label: 'Quit', click: quit },
      ])
    );
  };

  tray.on('click', toggleVisible);
  refresh();
  return { tray, refresh };
}

module.exports = { createTray };
