import { clamp } from './physics';
import { computeViewportTransform, ViewportTransform } from './renderer';
import { GamePhase, WORLD } from './types';

export interface InputCallbacks {
  getPhase: () => GamePhase;
  onUnlockAudio: () => void;
  onStartRun: () => void;
  onSelectUpgradeIndex: (index: number) => void;
  onToggleMute: () => void;
  onTogglePause: () => void;
  onSwitchWeapon: (delta: number) => void;
  onSelectWeaponSlot: (slotIndex: number) => void;
  onReload: () => void;
  onInteract: () => void;
  onDashBuffer: () => void;
  onAutoPause?: () => void;
  onResumeFocus: () => void;
  onResizeCanvas: (width: number, height: number, dpr: number) => void;
  onToggleFps?: () => void;
  onToggleMinimap?: () => void;
  isModalOpen?: () => boolean;
}

export class InputController {
  private canvas: HTMLCanvasElement;
  private cb: InputCallbacks;
  private keysHeld = new Set<string>();
  private resizeObserver: ResizeObserver | null = null;

  public mouseDown = false;
  public mouseWorldX = WORLD.ROOM_WIDTH / 2 + 120;
  public mouseWorldY = WORLD.ROOM_HEIGHT / 2;
  public pointerNormX = 0.5;
  public pointerNormY = 0.5;
  public viewport: ViewportTransform = {
    scale: 1,
    offsetX: 0,
    offsetY: 0,
    width: 1280,
    height: 720,
  };

  constructor(canvas: HTMLCanvasElement, callbacks: InputCallbacks) {
    this.canvas = canvas;
    this.cb = callbacks;
    this.handleResize();
    this.bind();
  }

  public clear(): void {
    this.keysHeld.clear();
    this.mouseDown = false;
  }

  public getMoveVector(): { x: number; y: number } {
    let x = 0;
    let y = 0;
    if (this.keysHeld.has('KeyW') || this.keysHeld.has('ArrowUp')) y -= 1;
    if (this.keysHeld.has('KeyS') || this.keysHeld.has('ArrowDown')) y += 1;
    if (this.keysHeld.has('KeyA') || this.keysHeld.has('ArrowLeft')) x -= 1;
    if (this.keysHeld.has('KeyD') || this.keysHeld.has('ArrowRight')) x += 1;
    return { x, y };
  }

  public destroy(): void {
    window.removeEventListener('keydown', this.onKeyDown);
    window.removeEventListener('keyup', this.onKeyUp);
    window.removeEventListener('wheel', this.onWheel);
    window.removeEventListener('mousemove', this.onMouseMove);
    window.removeEventListener('mouseup', this.onMouseUp);
    window.removeEventListener('blur', this.onWindowBlur);
    window.removeEventListener('resize', this.handleResize);
    document.removeEventListener('visibilitychange', this.onVisibilityChange);
    this.canvas.removeEventListener('mousedown', this.onMouseDown);
    this.canvas.removeEventListener('contextmenu', this.onContextMenu);
    this.resizeObserver?.disconnect();
    this.resizeObserver = null;
  }

  private bind(): void {
    window.addEventListener('keydown', this.onKeyDown);
    window.addEventListener('keyup', this.onKeyUp);
    window.addEventListener('wheel', this.onWheel, { passive: true });
    window.addEventListener('mousemove', this.onMouseMove);
    window.addEventListener('mouseup', this.onMouseUp);
    window.addEventListener('blur', this.onWindowBlur);
    window.addEventListener('resize', this.handleResize);
    document.addEventListener('visibilitychange', this.onVisibilityChange);
    this.canvas.addEventListener('mousedown', this.onMouseDown);
    this.canvas.addEventListener('contextmenu', this.onContextMenu);

    if (typeof ResizeObserver !== 'undefined' && this.canvas.parentElement) {
      this.resizeObserver = new ResizeObserver(() => this.handleResize());
      this.resizeObserver.observe(this.canvas.parentElement);
    }
  }

  public handleResize = (): void => {
    const parent = this.canvas.parentElement;
    const width = Math.max(1, parent ? parent.clientWidth : window.innerWidth);
    const height = Math.max(1, parent ? parent.clientHeight : window.innerHeight);
    const dpr = Math.min(window.devicePixelRatio || 1, 2);

    this.viewport = computeViewportTransform(width, height);
    this.cb.onResizeCanvas(width, height, dpr);
  };

  private updateWorldPointer(clientX: number, clientY: number): void {
    const rect = this.canvas.getBoundingClientRect();
    if (rect.width > 0 && rect.height > 0) {
      this.pointerNormX = clamp((clientX - rect.left) / rect.width, 0, 1);
      this.pointerNormY = clamp((clientY - rect.top) / rect.height, 0, 1);
    }
    const safeScale = this.viewport.scale > 0.001 ? this.viewport.scale : 1;
    this.mouseWorldX = (clientX - rect.left - this.viewport.offsetX) / safeScale;
    this.mouseWorldY = (clientY - rect.top - this.viewport.offsetY) / safeScale;
  }

  private onKeyDown = (e: KeyboardEvent): void => {
    const code = e.code;
    this.cb.onUnlockAudio();

    if (code === 'F3' && !e.repeat) {
      e.preventDefault();
      this.cb.onToggleFps?.();
      return;
    }

    const phase = this.cb.getPhase();
    if (phase === 'title') {
      return;
    }

    if (phase === 'playing' && code === 'Tab') {
      e.preventDefault();
      if (!e.repeat && !this.cb.isModalOpen?.()) {
        this.cb.onToggleMinimap?.();
      }
      return;
    }

    if (
      code === 'Space' ||
      code === 'ArrowUp' ||
      code === 'ArrowDown' ||
      code === 'ArrowLeft' ||
      code === 'ArrowRight'
    ) {
      e.preventDefault();
    }

    if (phase === 'upgrade') {
      if (code === 'Digit1') this.cb.onSelectUpgradeIndex(0);
      else if (code === 'Digit2') this.cb.onSelectUpgradeIndex(1);
      else if (code === 'Digit3') this.cb.onSelectUpgradeIndex(2);
      return;
    }

    if (code === 'KeyM' && !e.repeat) {
      this.cb.onToggleMute();
      return;
    }

    if ((code === 'Escape' || code === 'KeyP') && !e.repeat) {
      if (this.cb.isModalOpen?.()) {
        return;
      }
      if (phase === 'playing' || phase === 'paused') {
        this.cb.onTogglePause();
      }
      return;
    }

    if (phase !== 'playing') return;

    if (code === 'KeyQ' && !e.repeat) {
      this.cb.onSwitchWeapon(-1);
      return;
    }
    if (code === 'KeyE' && !e.repeat) {
      this.cb.onSwitchWeapon(1);
      return;
    }
    if (code === 'Digit1' && !e.repeat) {
      this.cb.onSelectWeaponSlot(0);
      return;
    }
    if (code === 'Digit2' && !e.repeat) {
      this.cb.onSelectWeaponSlot(1);
      return;
    }
    if (code === 'KeyR' && !e.repeat && !e.ctrlKey && !e.metaKey) {
      this.cb.onReload();
      return;
    }
    if (code === 'KeyF' && !e.repeat) {
      this.cb.onInteract();
    }

    if ((code === 'Space' || code === 'ShiftLeft' || code === 'ShiftRight') && !e.repeat) {
      this.cb.onDashBuffer();
    }

    this.keysHeld.add(code);
  };

  private onKeyUp = (e: KeyboardEvent): void => {
    this.keysHeld.delete(e.code);
  };

  private onWheel = (e: WheelEvent): void => {
    if (this.cb.getPhase() !== 'playing') return;
    if (Math.abs(e.deltaY) < 4) return;
    this.cb.onSwitchWeapon(e.deltaY > 0 ? 1 : -1);
  };

  private onMouseMove = (e: MouseEvent): void => {
    this.updateWorldPointer(e.clientX, e.clientY);
  };

  private onMouseDown = (e: MouseEvent): void => {
    if (e.button !== 0 || this.cb.getPhase() !== 'playing') return;
    this.cb.onUnlockAudio();
    this.mouseDown = true;
    this.updateWorldPointer(e.clientX, e.clientY);
  };

  private onMouseUp = (e: MouseEvent): void => {
    if (e.button === 0) {
      this.mouseDown = false;
    }
  };

  private onWindowBlur = (): void => {
    this.clear();
    this.cb.onAutoPause?.();
  };

  private onVisibilityChange = (): void => {
    if (document.hidden) {
      this.clear();
      this.cb.onAutoPause?.();
    } else {
      this.cb.onResumeFocus();
    }
  };

  private onContextMenu = (e: MouseEvent): void => {
    e.preventDefault();
  };
}
