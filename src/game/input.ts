import { clamp } from './physics';
import { computeViewportTransform, ViewportTransform } from './renderer';
import { DEFAULT_KEYBINDS, KeyBinds, parseResolutionPreset, ResolutionPreset } from './settings';
import { GamePhase, WORLD } from './types';

export interface InputCallbacks {
  getPhase: () => GamePhase;
  onUnlockAudio: () => void;
  onStartRun: () => void;
  onSelectUpgradeIndex: (index: number) => void;
  onToggleMute: () => void;
  onTogglePause: () => void;
  onUseOffhand: () => void;
  onReload: () => void;
  onInteract: () => void;
  onDashBuffer: () => void;
  onAutoPause?: () => void;
  onResumeFocus: () => void;
  onResizeCanvas: (width: number, height: number, dpr: number) => void;
  onToggleFps?: () => void;
  onToggleMinimap?: () => void;
  onSelectWeaponIndex?: (index: number) => boolean;
  onCycleWeapon?: (delta: number) => void;
  onUpgradeWeapon?: () => void;
  onPointerKindChange?: (kind: 'mouse' | 'touch') => void;
  isModalOpen?: () => boolean;
}

interface SyntheticMouseInfo {
  firesTouchEvents?: boolean;
}

export class InputController {
  private canvas: HTMLCanvasElement;
  private cb: InputCallbacks;
  private keysHeld = new Set<string>();
  private resizeObserver: ResizeObserver | null = null;
  private keybinds: KeyBinds = { ...DEFAULT_KEYBINDS };
  private resolution: ResolutionPreset = 'auto';
  private fireBuffered = false;

  private touchMoveX = 0;
  private touchMoveY = 0;
  private touchAimActive = false;
  private touchAimAngle = 0;
  private hasTouchAimAngle = false;
  private touchFiring = false;
  private touchMode = false;
  private pointerKind: 'mouse' | 'touch' = 'mouse';
  private lastTouchTimestamp = 0;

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

  public clearTouch(): void {
    this.touchMoveX = 0;
    this.touchMoveY = 0;
    this.touchAimActive = false;
    this.touchFiring = false;
  }

  public clear(): void {
    this.keysHeld.clear();
    this.mouseDown = false;
    this.fireBuffered = false;
    this.clearTouch();
    this.hasTouchAimAngle = false;
  }

  public setTouchMove(x: number, y: number): void {
    this.touchMoveX = Number.isFinite(x) ? clamp(x, -1, 1) : 0;
    this.touchMoveY = Number.isFinite(y) ? clamp(y, -1, 1) : 0;
  }

  public setTouchAim(angle: number, active: boolean, firing: boolean): void {
    this.touchAimActive = active;
    if (active && Number.isFinite(angle)) {
      this.touchAimAngle = angle;
      this.hasTouchAimAngle = true;
    }
    this.touchFiring = firing;
  }

  public setTouchFiring(firing: boolean): void {
    this.touchFiring = firing;
  }

  public setTouchMode(active: boolean): void {
    this.touchMode = active;
    this.setPointerKind(active ? 'touch' : 'mouse');
    if (!active) {
      this.clearTouch();
    }
  }

  public isTouchMode(): boolean {
    return this.touchMode || this.pointerKind === 'touch';
  }

  public getPointerKind(): 'mouse' | 'touch' {
    return this.pointerKind;
  }

  public getTouchAimState(): {
    active: boolean;
    hasAngle: boolean;
    angle: number;
    firing: boolean;
  } {
    return {
      active: this.touchAimActive,
      hasAngle: this.hasTouchAimAngle,
      angle: this.touchAimAngle,
      firing: this.touchFiring,
    };
  }

  private setPointerKind(kind: 'mouse' | 'touch'): void {
    if (this.pointerKind === kind) return;
    this.pointerKind = kind;
    this.cb.onPointerKindChange?.(kind);
  }

  private refreshTouchTimestamp(): void {
    this.lastTouchTimestamp = typeof performance !== 'undefined' ? performance.now() : Date.now();
  }

  private markTouchInteraction(): void {
    this.refreshTouchTimestamp();
    this.touchMode = true;
    this.setPointerKind('touch');
  }

  private isSyntheticMouseEvent(e: MouseEvent): boolean {
    const now = typeof performance !== 'undefined' ? performance.now() : Date.now();
    if (this.lastTouchTimestamp > 0 && now - this.lastTouchTimestamp < 700) {
      return true;
    }
    const caps = (e as MouseEvent & { sourceCapabilities?: SyntheticMouseInfo }).sourceCapabilities;
    return caps?.firesTouchEvents === true;
  }

  public setKeybinds(keybinds: KeyBinds): void {
    this.keybinds = { ...keybinds };
  }

  public setResolution(resolution: ResolutionPreset): void {
    this.resolution = resolution;
    this.handleResize();
  }

  public consumeFireBuffered(): boolean {
    if (!this.fireBuffered) return false;
    this.fireBuffered = false;
    return true;
  }

  private isSecondaryBound(code: string): boolean {
    return Object.values(this.keybinds).includes(code);
  }

  public getMoveVector(): { x: number; y: number } {
    let kx = 0;
    let ky = 0;
    if (this.keysHeld.has(this.keybinds.moveUp) || (!this.isSecondaryBound('ArrowUp') && this.keysHeld.has('ArrowUp'))) ky -= 1;
    if (this.keysHeld.has(this.keybinds.moveDown) || (!this.isSecondaryBound('ArrowDown') && this.keysHeld.has('ArrowDown'))) ky += 1;
    if (this.keysHeld.has(this.keybinds.moveLeft) || (!this.isSecondaryBound('ArrowLeft') && this.keysHeld.has('ArrowLeft'))) kx -= 1;
    if (this.keysHeld.has(this.keybinds.moveRight) || (!this.isSecondaryBound('ArrowRight') && this.keysHeld.has('ArrowRight'))) kx += 1;

    if (kx === 0 && ky === 0) {
      return { x: this.touchMoveX, y: this.touchMoveY };
    }
    return {
      x: clamp(kx + this.touchMoveX, -1, 1),
      y: clamp(ky + this.touchMoveY, -1, 1),
    };
  }

  public destroy(): void {
    window.removeEventListener('keydown', this.onKeyDown);
    window.removeEventListener('keyup', this.onKeyUp);
    window.removeEventListener('mousemove', this.onMouseMove);
    window.removeEventListener('mouseup', this.onMouseUp);
    window.removeEventListener('blur', this.onWindowBlur);
    window.removeEventListener('resize', this.handleResize);
    document.removeEventListener('visibilitychange', this.onVisibilityChange);
    document.removeEventListener('pointerdown', this.onDocumentPointerDown, true);
    document.removeEventListener('pointerup', this.onDocumentPointerEnd, true);
    document.removeEventListener('pointercancel', this.onDocumentPointerEnd, true);
    document.removeEventListener('touchstart', this.onDocumentTouchStart, true);
    document.removeEventListener('touchend', this.onDocumentTouchEnd, true);
    this.canvas.removeEventListener('mousedown', this.onMouseDown);
    this.canvas.removeEventListener('contextmenu', this.onContextMenu);
    this.canvas.removeEventListener('wheel', this.onWheel);
    this.resizeObserver?.disconnect();
    this.resizeObserver = null;
  }

  private bind(): void {
    window.addEventListener('keydown', this.onKeyDown);
    window.addEventListener('keyup', this.onKeyUp);
    window.addEventListener('mousemove', this.onMouseMove);
    window.addEventListener('mouseup', this.onMouseUp);
    window.addEventListener('blur', this.onWindowBlur);
    window.addEventListener('resize', this.handleResize);
    document.addEventListener('visibilitychange', this.onVisibilityChange);
    document.addEventListener('pointerdown', this.onDocumentPointerDown, {
      capture: true,
      passive: true,
    });
    document.addEventListener('pointerup', this.onDocumentPointerEnd, {
      capture: true,
      passive: true,
    });
    document.addEventListener('pointercancel', this.onDocumentPointerEnd, {
      capture: true,
      passive: true,
    });
    document.addEventListener('touchstart', this.onDocumentTouchStart, {
      capture: true,
      passive: true,
    });
    document.addEventListener('touchend', this.onDocumentTouchEnd, {
      capture: true,
      passive: true,
    });
    this.canvas.addEventListener('mousedown', this.onMouseDown);
    this.canvas.addEventListener('contextmenu', this.onContextMenu);
    this.canvas.addEventListener('wheel', this.onWheel, { passive: true });

    if (typeof ResizeObserver !== 'undefined' && this.canvas.parentElement) {
      this.resizeObserver = new ResizeObserver(() => this.handleResize());
      this.resizeObserver.observe(this.canvas.parentElement);
    }
  }

  public handleResize = (): void => {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const fixedRes = parseResolutionPreset(this.resolution);
    if (fixedRes) {
      this.viewport = computeViewportTransform(fixedRes.width, fixedRes.height);
      this.cb.onResizeCanvas(fixedRes.width, fixedRes.height, dpr);
      this.projectPointerToWorld(this.pointerNormX, this.pointerNormY);
      return;
    }

    const parent = this.canvas.parentElement;
    const width = Math.max(1, parent ? parent.clientWidth : window.innerWidth);
    const height = Math.max(1, parent ? parent.clientHeight : window.innerHeight);

    this.viewport = computeViewportTransform(width, height);
    this.cb.onResizeCanvas(width, height, dpr);
    this.projectPointerToWorld(this.pointerNormX, this.pointerNormY);
  };

  private projectPointerToWorld(normX: number, normY: number): void {
    const logicalW = this.viewport.width || 1;
    const logicalH = this.viewport.height || 1;
    const canvasX = normX * logicalW;
    const canvasY = normY * logicalH;
    const safeScale = this.viewport.scale > 0.001 ? this.viewport.scale : 1;
    this.mouseWorldX = (canvasX - this.viewport.offsetX) / safeScale;
    this.mouseWorldY = (canvasY - this.viewport.offsetY) / safeScale;
  }

  private updateWorldPointer(clientX: number, clientY: number): void {
    const rect = this.canvas.getBoundingClientRect();
    if (rect.width > 0 && rect.height > 0) {
      this.pointerNormX = clamp((clientX - rect.left) / rect.width, 0, 1);
      this.pointerNormY = clamp((clientY - rect.top) / rect.height, 0, 1);
    }
    this.projectPointerToWorld(this.pointerNormX, this.pointerNormY);
  }

  private isEditableTarget(target: EventTarget | null): boolean {
    if (!target || typeof target !== 'object') return false;
    const el = target as { tagName?: unknown; isContentEditable?: unknown };
    if (typeof el.tagName === 'string') {
      const tag = el.tagName.toUpperCase();
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') {
        return true;
      }
    }
    return el.isContentEditable === true;
  }

  private onKeyDown = (e: KeyboardEvent): void => {
    if (this.isEditableTarget(e.target)) return;
    if (e.ctrlKey || e.metaKey || e.altKey) return;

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
      code === 'ArrowRight' ||
      code === this.keybinds.dash
    ) {
      e.preventDefault();
    }

    if (phase === 'upgrade') {
      if (code === 'Digit1') this.cb.onSelectUpgradeIndex(0);
      else if (code === 'Digit2') this.cb.onSelectUpgradeIndex(1);
      else if (code === 'Digit3') this.cb.onSelectUpgradeIndex(2);
      return;
    }

    if (code === this.keybinds.mute && !e.repeat) {
      this.cb.onToggleMute();
      return;
    }

    if ((code === 'Escape' || code === this.keybinds.pause) && !e.repeat) {
      if (this.cb.isModalOpen?.()) {
        return;
      }
      if (phase === 'playing' || phase === 'paused') {
        this.cb.onTogglePause();
      }
      return;
    }

    if (phase !== 'playing') return;

    if (
      (code === 'Digit1' || code === 'Digit2' || code === 'Digit3' || code === 'Digit4' || code === 'Digit5') &&
      !e.repeat &&
      this.cb.onSelectWeaponIndex
    ) {
      const slotIdx = Number(code.slice(5)) - 1;
      if (this.cb.onSelectWeaponIndex(slotIdx)) {
        return;
      }
    }
    if (code === 'KeyU' && !e.repeat && !this.isSecondaryBound('KeyU')) {
      this.cb.onUpgradeWeapon?.();
      return;
    }

    if (
      (code === this.keybinds.useOffhand ||
        (code === 'KeyE' && !this.isSecondaryBound('KeyE')) ||
        (code === 'Digit2' && !this.isSecondaryBound('Digit2'))) &&
      !e.repeat
    ) {
      this.cb.onUseOffhand();
      return;
    }
    if (code === this.keybinds.reload && !e.repeat && !e.ctrlKey && !e.metaKey) {
      this.cb.onReload();
      return;
    }
    if (code === this.keybinds.interact && !e.repeat) {
      this.cb.onInteract();
    }

    const dashSecondary =
      (code === 'ShiftLeft' || code === 'ShiftRight') && !this.isSecondaryBound(code);
    if ((code === this.keybinds.dash || dashSecondary) && !e.repeat) {
      this.cb.onDashBuffer();
    }

    this.keysHeld.add(code);
  };

  private onKeyUp = (e: KeyboardEvent): void => {
    this.keysHeld.delete(e.code);
  };


  private onMouseMove = (e: MouseEvent): void => {
    if (this.isSyntheticMouseEvent(e)) return;
    this.touchMode = false;
    this.setPointerKind('mouse');
    this.updateWorldPointer(e.clientX, e.clientY);
  };

  private onMouseDown = (e: MouseEvent): void => {
    if (this.isSyntheticMouseEvent(e)) return;
    if (e.button !== 0 || this.cb.getPhase() !== 'playing') return;
    this.cb.onUnlockAudio();
    this.touchMode = false;
    this.setPointerKind('mouse');
    this.mouseDown = true;
    this.fireBuffered = true;
    this.updateWorldPointer(e.clientX, e.clientY);
  };

  private onMouseUp = (e: MouseEvent): void => {
    if (this.isSyntheticMouseEvent(e)) return;
    if (e.button === 0) {
      this.mouseDown = false;
    }
  };

  private onDocumentPointerDown = (e: PointerEvent): void => {
    this.cb.onUnlockAudio();
    if (e.pointerType === 'touch') {
      this.markTouchInteraction();
    } else if (e.pointerType === 'mouse') {
      this.touchMode = false;
      this.setPointerKind('mouse');
    }
  };

  private onDocumentPointerEnd = (e: PointerEvent): void => {
    if (e.pointerType === 'touch') {
      this.refreshTouchTimestamp();
    }
  };

  private onDocumentTouchStart = (): void => {
    this.cb.onUnlockAudio();
    this.markTouchInteraction();
  };

  private onDocumentTouchEnd = (): void => {
    this.refreshTouchTimestamp();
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
      this.cb.onUnlockAudio();
      this.cb.onResumeFocus();
    }
  };

  private onContextMenu = (e: MouseEvent): void => {
    e.preventDefault();
  };

  private onWheel = (e: WheelEvent): void => {
    if (this.cb.getPhase() !== 'playing' || !this.cb.onCycleWeapon) return;
    if (Math.abs(e.deltaY) < 4) return;
    this.cb.onCycleWeapon(e.deltaY > 0 ? 1 : -1);
  };
}
