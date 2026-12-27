const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('neonCryptDesktop', Object.freeze({
  isDesktop: true,
  quit: () => ipcRenderer.invoke('neon-crypt:quit'),
  getFullscreen: () => ipcRenderer.invoke('neon-crypt:get-fullscreen'),
  setFullscreen: (enabled) => ipcRenderer.invoke('neon-crypt:set-fullscreen', Boolean(enabled)),
  onFullscreenChange: (callback) => {
    if (typeof callback !== 'function') return () => {};
    const listener = (_event, isFullscreen) => {
      callback(Boolean(isFullscreen));
    };
    ipcRenderer.on('neon-crypt:fullscreen-changed', listener);
    return () => {
      ipcRenderer.removeListener('neon-crypt:fullscreen-changed', listener);
    };
  },
  setWindowResolution: (width, height) =>
    ipcRenderer.invoke('neon-crypt:set-resolution', { width, height }),
  getSystemInfo: () => ipcRenderer.invoke('neon-crypt:get-system-info'),
  getUpdateState: () => ipcRenderer.invoke('neon-crypt:get-update-state'),
  checkForUpdates: () => ipcRenderer.invoke('neon-crypt:check-updates'),
  installUpdate: () => ipcRenderer.invoke('neon-crypt:install-update'),
  loadSave: () => ipcRenderer.invoke('neon-crypt:save-load'),
  writeSave: (data) => ipcRenderer.invoke('neon-crypt:save-write', data),
  getSavePath: () => ipcRenderer.invoke('neon-crypt:save-path'),
  onUpdateStateChange: (callback) => {
    if (typeof callback !== 'function') return () => {};
    const listener = (_event, state) => {
      callback(state);
    };
    ipcRenderer.on('neon-crypt:update-state', listener);
    return () => {
      ipcRenderer.removeListener('neon-crypt:update-state', listener);
    };
  },
}));
