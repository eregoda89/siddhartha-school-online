'use strict';

const { contextBridge, ipcRenderer } = require('electron');

// Expose a narrow, read-only bridge. No filesystem or Node.js APIs are exposed.
contextBridge.exposeInMainWorld('SISDesktop', Object.freeze({
  platform: process.platform,
  electronVersion: process.versions.electron,
  appVersion: process.env.npm_package_version || '4.2.0',
  checkForUpdates: () => ipcRenderer.invoke('sis:update-check')
}));
