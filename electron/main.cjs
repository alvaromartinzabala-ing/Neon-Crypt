const { app, BrowserWindow, Menu, dialog, shell } = require('electron');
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
    webPreferences: { contextIsolation: true, nodeIntegration: false, sandbox: true },
  });

  win.once('ready-to-show', () => win.show());

  win.webContents.on('before-input-event', (event, input) => {
    if (input.type === 'keyDown' && input.key === 'F11') {
      event.preventDefault();
      win.setFullScreen(!win.isFullScreen());
    }
  });

  // The game never navigates; external links open in the system browser.
  win.webContents.setWindowOpenHandler(({ url }) => {
    if (url.startsWith('https://')) shell.openExternal(url);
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
    createWindow();
    setupAutoUpdate();
  });

  app.on('window-all-closed', () => app.quit());
}
