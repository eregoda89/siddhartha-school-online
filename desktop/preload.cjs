'use strict';

const { contextBridge } = require('electron');

// Expose only harmless platform metadata. No Node.js or filesystem APIs are exposed.
contextBridge.exposeInMainWorld('SISDesktop', Object.freeze({
  platform: process.platform,
  electronVersion: process.versions.electron
}));
