import { isDesktopApp } from './issueReport';

export interface SwEnvironment {
  isDesktop: boolean;
  protocol: string;
  hostname: string;
  hasServiceWorker: boolean;
}

export interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>;
}

/** Returns true only on web origins served over HTTPS or localhost, never in Electron. */
export function shouldRegisterServiceWorker(env: SwEnvironment): boolean {
  if (env.isDesktop || !env.hasServiceWorker) return false;
  return (
    env.protocol === 'https:' ||
    env.hostname === 'localhost' ||
    env.hostname === '127.0.0.1'
  );
}

/** Detects whether the PWA is already running in standalone display mode. */
export function isStandaloneDisplayMode(
  win:
    | {
        matchMedia?: (query: string) => { matches: boolean };
        navigator?: { standalone?: boolean; userAgent?: string };
      }
    | undefined = typeof window !== 'undefined' ? window : undefined
): boolean {
  if (!win) return false;
  if (win.matchMedia?.('(display-mode: standalone)').matches === true) {
    return true;
  }
  return win.navigator?.standalone === true;
}

/** Returns true when a subtle touch-web-only PWA install action should be offered. */
export function shouldShowInstallButton(opts: {
  isDesktop: boolean;
  isStandalone: boolean;
  hasDeferredPrompt: boolean;
  isTouchDevice?: boolean;
}): boolean {
  if (opts.isTouchDevice === false) return false;
  return !opts.isDesktop && !opts.isStandalone && opts.hasDeferredPrompt;
}

/** Registers the root service worker when allowed by the runtime environment. */
export function registerAppServiceWorker(swUrl = '/sw.js'): void {
  if (typeof window === 'undefined' || typeof navigator === 'undefined') return;

  const allowed = shouldRegisterServiceWorker({
    isDesktop: isDesktopApp(window),
    protocol: window.location.protocol,
    hostname: window.location.hostname,
    hasServiceWorker: 'serviceWorker' in navigator,
  });
  if (!allowed) return;

  const doRegister = () => {
    void navigator.serviceWorker.register(swUrl).catch(() => {});
  };

  if (document.readyState === 'complete') {
    doRegister();
  } else {
    window.addEventListener('load', doRegister, { once: true });
  }
}
