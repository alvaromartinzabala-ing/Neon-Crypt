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
}

declare global {
  const __APP_VERSION__: string | undefined;

  interface Window {
    neonCryptDesktop?: NeonCryptDesktopAPI;
  }
}

export {};
