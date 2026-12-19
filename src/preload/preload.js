'use strict';

// Safe bridge between the renderer pages and the main process.

const { contextBridge, ipcRenderer } = require('electron');

const listen = (channel, cb) => {
  const handler = (_event, data) => cb(data);
  ipcRenderer.on(channel, handler);
  return () => ipcRenderer.removeListener(channel, handler);
};

contextBridge.exposeInMainWorld('mimi', {
  // settings
  getSettings: () => ipcRenderer.invoke('settings:get'),
  setSettings: (patch) => ipcRenderer.invoke('settings:set', patch),
  resetSettings: () => ipcRenderer.invoke('settings:reset'),
  onSettings: (cb) => listen('settings:changed', cb),
  openSettings: () => ipcRenderer.send('settings:open'),

  // pet window
  setIgnoreMouse: (ignore) => ipcRenderer.send('pet:ignore-mouse', !!ignore),
  moveBy: (dx, dy) => ipcRenderer.invoke('pet:move-by', dx, dy),
  dragStart: () => ipcRenderer.send('pet:drag-start'),
  dragEnd: () => ipcRenderer.send('pet:drag-end'),
  showContextMenu: () => ipcRenderer.send('pet:context-menu'),
  resetPosition: () => ipcRenderer.send('pet:reset-position'),
  onCursor: (cb) => listen('pet:cursor', cb),

  // finder (search helper)
  openFinder: () => ipcRenderer.send('finder:open-box'),
  finderSubmit: (query) => ipcRenderer.send('finder:submit', String(query || '')),
  finderShowResults: (id) => ipcRenderer.send('finder:show-results', id),
  finderOpenItem: (index) => ipcRenderer.send('finder:open-item', index),
  finderClose: () => ipcRenderer.send('finder:close'),
  onFinderView: (cb) => listen('finder:view', cb),
  onFinderStarted: (cb) => listen('finder:started', cb),
  onFinderDone: (cb) => listen('finder:done', cb),
  onFinderOpened: (cb) => listen('finder:opened', cb),
  onFinderApp: (cb) => listen('finder:app', cb),
});
