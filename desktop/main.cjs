'use strict';

const { app, BrowserWindow, dialog, protocol, shell, session } = require('electron');
const { autoUpdater } = require('electron-updater');
const fs = require('node:fs/promises');
const path = require('node:path');

const WEB_ROOT = path.resolve(__dirname, '..', 'www');
const APP_URL = 'sis://app/index.html';
let mainWindow;

// Register a secure, standard app origin before Electron becomes ready.
protocol.registerSchemesAsPrivileged([{
  scheme: 'sis',
  privileges: {
    standard: true,
    secure: true,
    supportFetchAPI: true,
    corsEnabled: true,
    stream: true
  }
}]);

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.webmanifest': 'application/manifest+json; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
  '.ttf': 'font/ttf',
  '.pdf': 'application/pdf'
};

function isExternalUrl(value) {
  try {
    const protocolName = new URL(value).protocol;
    return ['https:', 'http:', 'mailto:', 'tel:'].includes(protocolName);
  } catch {
    return false;
  }
}

async function serveAppFile(request) {
  const parsed = new URL(request.url);
  let pathname;
  try {
    pathname = decodeURIComponent(parsed.pathname);
  } catch {
    return new Response('Bad request', { status: 400 });
  }
  if (pathname === '/' || pathname === '') pathname = '/index.html';
  const requested = path.resolve(WEB_ROOT, `.${pathname}`);
  if (requested !== WEB_ROOT && !requested.startsWith(WEB_ROOT + path.sep)) {
    return new Response('Forbidden', { status: 403 });
  }
  try {
    const body = await fs.readFile(requested);
    const contentType = MIME_TYPES[path.extname(requested).toLowerCase()] || 'application/octet-stream';
    return new Response(body, {
      status: 200,
      headers: {
        'Content-Type': contentType,
        'X-Content-Type-Options': 'nosniff',
        'Cache-Control': 'no-store'
      }
    });
  } catch {
    return new Response('Not found', { status: 404 });
  }
}

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1440,
    height: 940,
    minWidth: 980,
    minHeight: 680,
    show: false,
    autoHideMenuBar: false,
    backgroundColor: '#eef3f9',
    icon: process.platform === 'win32' ? path.join(__dirname, '..', 'build', 'icon.ico') : undefined,
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      webSecurity: true,
      allowRunningInsecureContent: false
    }
  });

  mainWindow.once('ready-to-show', () => mainWindow.show());
  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    if (isExternalUrl(url)) shell.openExternal(url).catch(() => {});
    return { action: 'deny' };
  });
  mainWindow.webContents.on('will-navigate', (event, url) => {
    if (url.startsWith('sis://app/')) return;
    event.preventDefault();
    if (isExternalUrl(url)) shell.openExternal(url).catch(() => {});
  });
  mainWindow.webContents.on('will-attach-webview', event => event.preventDefault());
  mainWindow.on('closed', () => { mainWindow = null; });
  mainWindow.loadURL(APP_URL);
}

function configureAutoUpdates() {
  // Windows NSIS releases use GitHub Releases. macOS updates remain manual until
  // the app is Developer ID signed and notarized.
  if (!app.isPackaged || process.platform !== 'win32') return;

  autoUpdater.autoDownload = false;
  autoUpdater.autoInstallOnAppQuit = true;

  autoUpdater.on('update-available', async info => {
    if (!mainWindow || mainWindow.isDestroyed()) return;
    const result = await dialog.showMessageBox(mainWindow, {
      type: 'info',
      title: 'Siddhartha Information System Update',
      message: `Version ${info.version} is available.`,
      detail: 'Would you like to download the update now? You can continue using the system while it downloads.',
      buttons: ['Download Update', 'Later'],
      defaultId: 0,
      cancelId: 1,
      noLink: true
    });
    if (result.response === 0) {
      try {
        await autoUpdater.downloadUpdate();
      } catch (error) {
        console.error('SIS update download failed:', error);
        if (mainWindow && !mainWindow.isDestroyed()) {
          await dialog.showMessageBox(mainWindow, {
            type: 'warning',
            title: 'Update Download Failed',
            message: 'The update could not be downloaded. Please try again later.'
          });
        }
      }
    }
  });

  autoUpdater.on('update-downloaded', async info => {
    if (!mainWindow || mainWindow.isDestroyed()) return;
    const result = await dialog.showMessageBox(mainWindow, {
      type: 'info',
      title: 'Update Ready',
      message: `Siddhartha Information System ${info.version} is ready to install.`,
      detail: 'Restart the application now to finish installing the update.',
      buttons: ['Restart and Install', 'Later'],
      defaultId: 0,
      cancelId: 1,
      noLink: true
    });
    if (result.response === 0) autoUpdater.quitAndInstall();
  });

  autoUpdater.on('error', error => {
    console.error('SIS auto-update error:', error);
  });

  if (mainWindow) {
    mainWindow.once('ready-to-show', () => {
      setTimeout(() => {
        if (mainWindow && !mainWindow.isDestroyed()) {
          autoUpdater.checkForUpdates().catch(error => {
            console.error('SIS update check failed:', error);
          });
        }
      }, 7000);
    });
  }
}

app.whenReady().then(async () => {
  app.setAppUserModelId('lk.school.siddhartha.online');
  protocol.handle('sis', serveAppFile);
  createWindow();
  configureAutoUpdates();

  session.defaultSession.on('will-download', async (event, item) => {
    const suggestedName = item.getFilename();
    const result = await dialog.showSaveDialog(mainWindow, {
      title: 'Save file from Siddhartha Information System',
      defaultPath: path.join(app.getPath('downloads'), suggestedName),
      buttonLabel: 'Save'
    });
    if (result.canceled || !result.filePath) {
      item.cancel();
      return;
    }
    item.setSavePath(result.filePath);
  });

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});
