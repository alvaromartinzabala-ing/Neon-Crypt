import type { UpdateStateSnapshot } from '../game/updater';

export interface DesktopSystemInfo {
  appVersion: string;
  electronVersion: string;
  platform: string;
  arch: string;
}

export interface NeonCryptDesktopAPI {
  readonly isDesktop: true;
  quit: () => Promise<void>;
  getFullscreen: () => Promise<boolean>;
  setFullscreen: (enabled: boolean) => Promise<boolean>;
  onFullscreenChange: (callback: (fullscreen: boolean) => void) => () => void;
  setWindowResolution: (width: number, height: number) => Promise<boolean>;
  getSystemInfo: () => Promise<DesktopSystemInfo>;
  getUpdateState: () => Promise<UpdateStateSnapshot>;
  checkForUpdates: () => Promise<UpdateStateSnapshot>;
  installUpdate: () => Promise<boolean>;
  loadSave?: () => Promise<unknown>;
  writeSave?: (data: unknown) => Promise<boolean>;
  getSavePath?: () => Promise<string>;
  onUpdateStateChange: (cb: (state: UpdateStateSnapshot) => void) => () => void;
}

export type NeonCryptDesktopApi = NeonCryptDesktopAPI;

declare global {
  const __APP_VERSION__: string | undefined;

  interface Window {
    neonCryptDesktop?: NeonCryptDesktopAPI;
  }
}

export {};
