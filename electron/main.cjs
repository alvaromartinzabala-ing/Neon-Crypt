const { app, BrowserWindow, Menu, dialog, ipcMain, screen, shell } = require('electron');
const path = require('node:path');
const { autoUpdater } = require('electron-updater');

const UPDATE_INTERVAL_MS = 60 * 60 * 1000;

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

  win.loadFile(path.join(__dirname, '..', 'dist', 'index.html'));
}

function setupAutoUpdate() {
  if (!app.isPackaged) return;
  const es = app.getLocale().startsWith('es');

  autoUpdater.logger = console;
  autoUpdater.on('error', (error) => console.error('Update failed:', error.message));
  autoUpdater.once('update-downloaded', async ({ version }) => {
    console.log(`Update downloaded: ${version}`);
    const { response } = await dialog.showMessageBox({
      type: 'info',
      title: 'Neon Crypt',
      message: es ? `La versión ${version} está lista.` : `Version ${version} is ready.`,
      detail: es
        ? 'Reiniciar ahora cierra la partida en curso. Si eliges "Después", se instala al salir.'
        : 'Restarting now ends the current run. If you choose "Later", it installs when you quit.',
      buttons: es ? ['Después', 'Reiniciar ahora'] : ['Later', 'Restart now'],
      defaultId: 0,
      cancelId: 0,
    });
    if (response === 1) autoUpdater.quitAndInstall();
  });

  const check = () => autoUpdater.checkForUpdates().catch(() => {});
  check();
  setInterval(check, UPDATE_INTERVAL_MS);
}

function registerIpcHandlers() {
  ipcMain.handle('neon-crypt:quit', () => {
    app.quit();
  });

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
    const safeW = Math.round(Math.max(960, Math.min(reqW, workW)));
    const safeH = Math.round(Math.max(540, Math.min(reqH, workH)));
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

  app.on('window-all-closed', () => app.quit());
}
