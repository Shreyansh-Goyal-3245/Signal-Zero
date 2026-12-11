import { cartesianToBearingDeg, RADAR_MAX_KM } from './radarMath';
import type { RadarViewportMetrics } from './RadarRenderer';
import type { AbilityMode, CursorTelemetry, GamePhase } from '../types/game';

export interface InputCallbacks {
  getPhase: () => GamePhase;
  getMetrics: () => RadarViewportMetrics;
  onCursorMove: (telemetry: CursorTelemetry) => void;
  onPrimaryRadarAction: (x: number, y: number) => void;
  onFireInterceptor: (x: number, y: number) => void;
  onDeployLure: (x: number, y: number) => void;
  onSelectAbility: (mode: AbilityMode) => void;
  onTogglePause: () => void;
  onToggleMute: () => void;
  onStartOrConfirm: () => void;
}

export class InputHandler {
  private canvas: HTMLCanvasElement;
  private callbacks: InputCallbacks;
  private keysHeld = new Set<string>();
  private lastRadarPos: { x: number; y: number } = { x: 0, y: -0.45 };
  private disposed = false;

  constructor(canvas: HTMLCanvasElement, callbacks: InputCallbacks) {
    this.canvas = canvas;
    this.callbacks = callbacks;

    this.canvas.addEventListener('mousemove', this.handleMouseMove);
    this.canvas.addEventListener('mouseleave', this.handleMouseLeave);
    this.canvas.addEventListener('mousedown', this.handleMouseDown);
    this.canvas.addEventListener('contextmenu', this.handleContextMenu);

    window.addEventListener('keydown', this.handleKeyDown);
    window.addEventListener('keyup', this.handleKeyUp);
    window.addEventListener('blur', this.handleBlur);
    document.addEventListener('visibilitychange', this.handleVisibilityChange);
  }

  public dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    this.canvas.removeEventListener('mousemove', this.handleMouseMove);
    this.canvas.removeEventListener('mouseleave', this.handleMouseLeave);
    this.canvas.removeEventListener('mousedown', this.handleMouseDown);
    this.canvas.removeEventListener('contextmenu', this.handleContextMenu);

    window.removeEventListener('keydown', this.handleKeyDown);
    window.removeEventListener('keyup', this.handleKeyUp);
    window.removeEventListener('blur', this.handleBlur);
    document.removeEventListener('visibilitychange', this.handleVisibilityChange);
  }

  public clearHeld(): void {
    this.keysHeld.clear();
  }

  private screenToRadar(clientX: number, clientY: number): {
    x: number;
    y: number;
    inside: boolean;
  } {
    const rect = this.canvas.getBoundingClientRect();
    const metrics = this.callbacks.getMetrics();
    const localX = clientX - rect.left;
    const localY = clientY - rect.top;
    const nx = (localX - metrics.centerX) / metrics.radius;
    const ny = (localY - metrics.centerY) / metrics.radius;
    const dist = Math.hypot(nx, ny);
    const clampedDist = Math.min(dist, 0.98);
    const scale = dist > 0.98 ? clampedDist / dist : 1;
    return {
      x: nx * scale,
      y: ny * scale,
      inside: dist <= 1.05,
    };
  }

  private handleMouseMove = (e: MouseEvent): void => {
    const pos = this.screenToRadar(e.clientX, e.clientY);
    if (pos.inside) {
      this.lastRadarPos = { x: pos.x, y: pos.y };
    }
    const dist = Math.min(1, Math.hypot(pos.x, pos.y));
    this.callbacks.onCursorMove({
      active: pos.inside,
      x: pos.x,
      y: pos.y,
      bearingDeg: Math.round(cartesianToBearingDeg(pos.x, pos.y)) % 360,
      rangeKm: Number((dist * RADAR_MAX_KM).toFixed(2)),
    });
  };

  private handleMouseLeave = (): void => {
    this.callbacks.onCursorMove({
      active: false,
      x: this.lastRadarPos.x,
      y: this.lastRadarPos.y,
      bearingDeg: Math.round(cartesianToBearingDeg(this.lastRadarPos.x, this.lastRadarPos.y)) % 360,
      rangeKm: Number((Math.hypot(this.lastRadarPos.x, this.lastRadarPos.y) * RADAR_MAX_KM).toFixed(2)),
    });
  };

  private handleMouseDown = (e: MouseEvent): void => {
    if (this.callbacks.getPhase() !== 'PLAYING') return;
    const pos = this.screenToRadar(e.clientX, e.clientY);
    if (!pos.inside) return;

    this.lastRadarPos = { x: pos.x, y: pos.y };
    if (e.button === 2) {
      e.preventDefault();
      this.callbacks.onFireInterceptor(pos.x, pos.y);
      return;
    }
    if (e.button === 0) {
      this.callbacks.onPrimaryRadarAction(pos.x, pos.y);
    }
  };

  private handleContextMenu = (e: MouseEvent): void => {
    e.preventDefault();
  };

  private handleKeyDown = (e: KeyboardEvent): void => {
    const target = e.target;
    if (
      target instanceof HTMLInputElement ||
      target instanceof HTMLTextAreaElement ||
      target instanceof HTMLSelectElement
    ) {
      return;
    }

    const code = e.code;
    const isRepeat = this.keysHeld.has(code);
    this.keysHeld.add(code);
    if (isRepeat) return;

    const phase = this.callbacks.getPhase();

    if (code === 'KeyM') {
      e.preventDefault();
      this.callbacks.onToggleMute();
      return;
    }

    if (phase === 'TITLE' || phase === 'BRIEFING') {
      if (code === 'Enter' || code === 'Space') {
        e.preventDefault();
        this.callbacks.onStartOrConfirm();
      }
      return;
    }

    if (code === 'Escape' || code === 'KeyP') {
      if (phase === 'PLAYING' || phase === 'PAUSED') {
        e.preventDefault();
        this.callbacks.onTogglePause();
      }
      return;
    }

    if (phase !== 'PLAYING') return;

    if (code === 'Digit1') {
      this.callbacks.onSelectAbility('PING');
    } else if (code === 'Digit2') {
      this.callbacks.onSelectAbility('INTERCEPTOR');
    } else if (code === 'Digit3') {
      this.callbacks.onSelectAbility('LURE');
    } else if (code === 'Space') {
      e.preventDefault();
      this.callbacks.onFireInterceptor(this.lastRadarPos.x, this.lastRadarPos.y);
    } else if (code === 'KeyQ') {
      e.preventDefault();
      this.callbacks.onDeployLure(this.lastRadarPos.x, this.lastRadarPos.y);
    }
  };

  private handleKeyUp = (e: KeyboardEvent): void => {
    this.keysHeld.delete(e.code);
  };

  private handleBlur = (): void => {
    this.clearHeld();
  };

  private handleVisibilityChange = (): void => {
    if (document.hidden) {
      this.clearHeld();
    }
  };
}
