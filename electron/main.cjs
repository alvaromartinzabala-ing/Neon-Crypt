const { app, BrowserWindow, Menu, ipcMain, screen, shell } = require('electron');
const fs = require('node:fs');
const path = require('node:path');
const { autoUpdater } = require('electron-updater');

const UPDATE_INTERVAL_MS = 60 * 60 * 1000;

let updateState = {
  revision: 0,
  status: 'idle',
  currentVersion: '3.0.0',
  targetVersion: null,
  progress: null,
  reason: null,
  errorMessage: null,
  checkedAt: null,
};
let updaterInitialized = false;
let activeUpdateCheck = null;
let updateCheckInterval = null;
let installingUpdate = false;

function createWindow() {
  const win = new BrowserWindow({
    width: 1280,
    height: 720,
    minWidth: 960,
    minHeight: 540,
    backgroundColor: '#090b10',
    title: 'Neon Crypt',
    icon: path.join(__dirname, '..', 'assets', 'icon.png'),
    show: false,
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
    },
  });

  win.once('ready-to-show', () => win.show());
  win.on('enter-full-screen', () => {
    if (!win.isDestroyed()) win.webContents.send('neon-crypt:fullscreen-changed', true);
  });
  win.on('leave-full-screen', () => {
    if (!win.isDestroyed()) win.webContents.send('neon-crypt:fullscreen-changed', false);
  });

  win.webContents.on('before-input-event', (event, input) => {
    if (input.type === 'keyDown' && input.key === 'F11') {
      event.preventDefault();
      win.setFullScreen(!win.isFullScreen());
    }
  });

  // The game never navigates; only explicit GitHub HTTPS URLs open in the system browser.
  win.webContents.setWindowOpenHandler(({ url }) => {
    let allowed = false;
    try {
      const parsed = new URL(url);
      allowed =
        parsed.protocol === 'https:' &&
        (parsed.hostname === 'github.com' || parsed.hostname === 'www.github.com');
    } catch {
      allowed = false;
    }
    if (allowed) shell.openExternal(url);
    return { action: 'deny' };
  });
  win.webContents.on('will-navigate', (event) => event.preventDefault());
  win.webContents.on('render-process-gone', (_event, details) => {
    console.error('Renderer process gone:', details.reason);
  });

  win.loadFile(path.join(__dirname, '..', 'dist', 'index.html'));
}

function sanitizeUpdaterError(error) {
  const raw =
    error && typeof error.message === 'string'
      ? error.message
      : typeof error === 'string'
        ? error
        : 'Update check failed';
  const firstLine = raw.split(/\r?\n/, 1)[0].replace(/\s+/g, ' ').trim();
  if (!firstLine) return 'Update check failed';
  return firstLine.length > 120 ? `${firstLine.slice(0, 119).trimEnd()}…` : firstLine;
}

function getUpdaterUnavailableReason() {
  if (!app.isPackaged) return 'dev';
  if (process.platform === 'linux' && !process.env.APPIMAGE) return 'not-appimage';
  return null;
}

function getUpdateSnapshot() {
  return {
    ...updateState,
    currentVersion: app.getVersion(),
  };
}

function setUpdateState(patch) {
  updateState = {
    ...updateState,
    ...patch,
    revision: updateState.revision + 1,
    currentVersion: app.getVersion(),
  };
  const snapshot = getUpdateSnapshot();
  for (const win of BrowserWindow.getAllWindows()) {
    if (!win.isDestroyed() && !win.webContents.isDestroyed()) {
      win.webContents.send('neon-crypt:update-state', snapshot);
    }
  }
  return snapshot;
}

async function triggerUpdateCheck() {
  const unavailableReason = getUpdaterUnavailableReason();
  if (unavailableReason) {
    return setUpdateState({
      status: 'unavailable',
      targetVersion: null,
      progress: null,
      reason: unavailableReason,
      errorMessage: null,
      checkedAt: null,
    });
  }

  if (activeUpdateCheck) {
    await activeUpdateCheck;
    return getUpdateSnapshot();
  }

  if (
    updateState.status === 'checking' ||
    updateState.status === 'available' ||
    updateState.status === 'downloading' ||
    updateState.status === 'downloaded'
  ) {
    return getUpdateSnapshot();
  }

  const checkStartRevision = updateState.revision;

  setUpdateState({
    status: 'checking',
    progress: null,
    reason: null,
    errorMessage: null,
  });

  activeUpdateCheck = (async () => {
    try {
      const result = await autoUpdater.checkForUpdates();
      if (result == null) {
        setUpdateState({
          status: 'unavailable',
          targetVersion: null,
          progress: null,
          reason: getUpdaterUnavailableReason() || 'unsupported',
          errorMessage: null,
          checkedAt: Date.now(),
        });
      } else if (result.downloadPromise && typeof result.downloadPromise.catch === 'function') {
        result.downloadPromise.catch(() => {});
      }
    } catch (error) {
      const safeMsg = sanitizeUpdaterError(error);
      const alreadyReportedError =
        updateState.status === 'error' &&
        updateState.revision > checkStartRevision &&
        updateState.errorMessage === safeMsg;
      if (!alreadyReportedError) {
        console.error('Update failed:', safeMsg);
        setUpdateState({
          status: 'error',
          progress: null,
          reason: null,
          errorMessage: safeMsg,
          checkedAt: Date.now(),
        });
      }
    } finally {
      activeUpdateCheck = null;
    }
  })();

  await activeUpdateCheck;
  return getUpdateSnapshot();
}

function setupAutoUpdate() {
  const unavailableReason = getUpdaterUnavailableReason();
  if (unavailableReason) {
    setUpdateState({
      status: 'unavailable',
      targetVersion: null,
      progress: null,
      reason: unavailableReason,
      errorMessage: null,
      checkedAt: null,
    });
    return;
  }

  if (!updaterInitialized) {
    updaterInitialized = true;
    autoUpdater.logger = console;

    autoUpdater.on('checking-for-update', () => {
      setUpdateState({
        status: 'checking',
        progress: null,
        reason: null,
        errorMessage: null,
      });
    });

    autoUpdater.on('update-available', (info) => {
      setUpdateState({
        status: 'available',
        targetVersion: info && typeof info.version === 'string' ? info.version : null,
        progress: 0,
        reason: null,
        errorMessage: null,
        checkedAt: Date.now(),
      });
    });

    autoUpdater.on('update-not-available', () => {
      setUpdateState({
        status: 'not-available',
        targetVersion: null,
        progress: null,
        reason: null,
        errorMessage: null,
        checkedAt: Date.now(),
      });
    });

    autoUpdater.on('download-progress', (progressObj) => {
      const rawPct = progressObj && typeof progressObj.percent === 'number' ? progressObj.percent : 0;
      const pct = Number.isFinite(rawPct) ? Math.min(100, Math.max(0, Math.round(rawPct))) : 0;
      setUpdateState({
        status: 'downloading',
        progress: pct,
        reason: null,
        errorMessage: null,
      });
    });

    autoUpdater.on('update-downloaded', (info) => {
      setUpdateState({
        status: 'downloaded',
        targetVersion:
          info && typeof info.version === 'string' ? info.version : updateState.targetVersion,
        progress: 100,
        reason: null,
        errorMessage: null,
        checkedAt: Date.now(),
      });
    });

    autoUpdater.on('update-cancelled', () => {
      setUpdateState({
        status: 'idle',
        targetVersion: null,
        progress: null,
        reason: null,
        errorMessage: null,
      });
    });

    autoUpdater.on('error', (error) => {
      const safeMsg = sanitizeUpdaterError(error);
      console.error('Update failed:', safeMsg);
      setUpdateState({
        status: 'error',
        progress: null,
        reason: null,
        errorMessage: safeMsg,
        checkedAt: Date.now(),
      });
    });
  }

  void triggerUpdateCheck();
  if (!updateCheckInterval) {
    updateCheckInterval = setInterval(() => {
      void triggerUpdateCheck();
    }, UPDATE_INTERVAL_MS);
  }
}

function getSaveFilePath() {
  return path.join(app.getPath('userData'), 'neon-crypt-save.json');
}

function readSaveFileFromDisk() {
  const filePath = getSaveFilePath();
  try {
    if (!fs.existsSync(filePath)) return null;
    const raw = fs.readFileSync(filePath, 'utf8');
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? parsed : null;
  } catch (error) {
    console.error('Save read failed:', sanitizeUpdaterError(error));
    return null;
  }
}

function writeSaveFileToDisk(data) {
  if (!data || typeof data !== 'object') return false;
  const filePath = getSaveFilePath();
  const tempPath = `${filePath}.tmp`;
  try {
    const dir = path.dirname(filePath);
    if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
    const serialized = JSON.stringify(data, null, 2);
    if (serialized.length > 2 * 1024 * 1024) return false;
    fs.writeFileSync(tempPath, serialized, 'utf8');
    fs.renameSync(tempPath, filePath);
    return true;
  } catch (error) {
    console.error('Save write failed:', sanitizeUpdaterError(error));
    try {
      if (fs.existsSync(tempPath)) fs.unlinkSync(tempPath);
    } catch {
      // Ignore cleanup error
    }
    return false;
  }
}

function registerIpcHandlers() {
  ipcMain.handle('neon-crypt:quit', () => {
    app.quit();
  });

  ipcMain.handle('neon-crypt:save-load', () => readSaveFileFromDisk());
  ipcMain.handle('neon-crypt:save-write', (_event, data) => writeSaveFileToDisk(data));
  ipcMain.handle('neon-crypt:save-path', () => getSaveFilePath());

  ipcMain.handle('neon-crypt:get-fullscreen', (event) => {
    const win = BrowserWindow.fromWebContents(event.sender);
    return win ? win.isFullScreen() : false;
  });

  ipcMain.handle('neon-crypt:set-fullscreen', (event, enabled) => {
    const win = BrowserWindow.fromWebContents(event.sender);
    if (!win || win.isDestroyed()) return false;
    const next = Boolean(enabled);
    if (win.isFullScreen() !== next) {
      win.setFullScreen(next);
    }
    return win.isFullScreen();
  });

  ipcMain.handle('neon-crypt:set-resolution', (event, payload) => {
    const win = BrowserWindow.fromWebContents(event.sender);
    if (!win || win.isDestroyed() || win.isFullScreen()) return false;
    if (!payload || typeof payload !== 'object') return false;
    const reqW = payload.width;
    const reqH = payload.height;
    if (
      typeof reqW !== 'number' ||
      typeof reqH !== 'number' ||
      !Number.isInteger(reqW) ||
      !Number.isInteger(reqH) ||
      reqW < 960 ||
      reqW > 7680 ||
      reqH < 540 ||
      reqH > 4320
    ) {
      return false;
    }

    if (win.isMinimized()) win.restore();
    const display = screen.getDisplayMatching(win.getBounds());
    const workW = Math.max(960, display.workAreaSize.width);
    const workH = Math.max(540, display.workAreaSize.height);
    // Preserve exact aspect ratio (e.g. 16:9) when fitting inside the display's usable work area.
    const fitScale = Math.min(1, workW / reqW, workH / reqH);
    const safeW = Math.round(Math.max(960, Math.min(workW, reqW * fitScale)));
    const safeH = Math.round(Math.max(540, Math.min(workH, reqH * fitScale)));
    win.setContentSize(safeW, safeH);
    win.center();
    return true;
  });

  ipcMain.handle('neon-crypt:get-system-info', () => ({
    appVersion: app.getVersion(),
    electronVersion: process.versions.electron || 'unknown',
    platform: process.platform,
    arch: process.arch,
  }));

  ipcMain.handle('neon-crypt:get-update-state', () => getUpdateSnapshot());

  ipcMain.handle('neon-crypt:check-updates', () => triggerUpdateCheck());

  ipcMain.handle('neon-crypt:install-update', () => {
    if (updateState.status !== 'downloaded' || installingUpdate) {
      return false;
    }
    installingUpdate = true;
    setImmediate(() => {
      try {
        autoUpdater.quitAndInstall(false, true);
      } catch (error) {
        installingUpdate = false;
        const safeMsg = sanitizeUpdaterError(error);
        console.error('Install update failed:', safeMsg);
        setUpdateState({
          status: 'error',
          progress: null,
          reason: null,
          errorMessage: safeMsg,
          checkedAt: Date.now(),
        });
      }
    });
    return true;
  });
}

if (!app.requestSingleInstanceLock()) {
  app.quit();
} else {
  app.on('second-instance', () => {
    const [win] = BrowserWindow.getAllWindows();
    if (!win) return;
    if (win.isMinimized()) win.restore();
    win.focus();
  });

  app.whenReady().then(() => {
    Menu.setApplicationMenu(null);
    registerIpcHandlers();
    createWindow();
    setupAutoUpdate();
  });

  app.on('before-quit', () => {
    if (updateCheckInterval) {
      clearInterval(updateCheckInterval);
      updateCheckInterval = null;
    }
  });

  app.on('window-all-closed', () => app.quit());
}
