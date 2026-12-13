import {
  applyRadialDeadzone,
  formatGamepadDisplayName,
  stepRadarCursor,
  TRIGGER_PRESS_THRESHOLD,
} from './gamepadMath';
import { GamepadMenuNavigator } from './GamepadMenuNavigator';
import { cartesianToBearingDeg, RADAR_MAX_KM } from './radarMath';
import type { RadarViewportMetrics } from './RadarRenderer';
import type { AbilityMode, CursorTelemetry, GamePhase, SpecialAbilityId } from '../types/game';

export interface InputCallbacks {
  getPhase: () => GamePhase;
  getRaidRole: () => 'ATTACKER' | 'DEFENDER' | null;
  isCombatBlocked: () => boolean;
  isSubModalOpen: () => boolean;
  getMetrics: () => RadarViewportMetrics;
  onCursorMove: (telemetry: CursorTelemetry) => void;
  onPrimaryRadarAction: (x: number, y: number) => void;
  onQuickSonarPing: (x: number, y: number) => void;
  onFireInterceptor: (x: number, y: number) => void;
  onDeployLure: (x: number, y: number) => void;
  onQuickBuoy: (x: number, y: number) => void;
  onQuickHeavyTool: (x: number, y: number) => void;
  onSelectAbility: (mode: AbilityMode) => void;
  onCycleAbility: (dir: -1 | 1) => void;
  onTriggerSpecial: (id: SpecialAbilityId) => void;
  onRaidMove: (dx: number, dy: number) => void;
  onTogglePause: () => void;
  onToggleTutorial: () => void;
  onToggleMute: () => void;
  onStartOrConfirm: () => void;
  onInputStateChange?: (state: {
    inputMode: 'MOUSE_KB' | 'GAMEPAD';
    gamepadConnected: boolean;
    gamepadName: string | null;
  }) => void;
}

export class InputHandler {
  private canvas: HTMLCanvasElement;
  private callbacks: InputCallbacks;
  private menuNav = new GamepadMenuNavigator();
  private keysHeld = new Set<string>();
  private lastRadarPos: { x: number; y: number } = { x: 0, y: -0.45 };
  private disposed = false;

  private inputMode: 'MOUSE_KB' | 'GAMEPAD' = 'MOUSE_KB';
  private gamepadConnected = false;
  private gamepadName: string | null = null;
  private prevGamepadButtons: boolean[] = new Array(18).fill(false);
  private lastSentRaidMove: { dx: number; dy: number } = { dx: 0, dy: 0 };
  private lastGamepadSubMoving = false;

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
    window.addEventListener('gamepadconnected', this.handleGamepadConnected);
    window.addEventListener('gamepaddisconnected', this.handleGamepadDisconnected);
    document.addEventListener('visibilitychange', this.handleVisibilityChange);

    this.refreshConnectedGamepadState();
  }

  public dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    this.menuNav.clearHighlight();
    this.canvas.removeEventListener('mousemove', this.handleMouseMove);
    this.canvas.removeEventListener('mouseleave', this.handleMouseLeave);
    this.canvas.removeEventListener('mousedown', this.handleMouseDown);
    this.canvas.removeEventListener('contextmenu', this.handleContextMenu);

    window.removeEventListener('keydown', this.handleKeyDown);
    window.removeEventListener('keyup', this.handleKeyUp);
    window.removeEventListener('blur', this.handleBlur);
    window.removeEventListener('gamepadconnected', this.handleGamepadConnected);
    window.removeEventListener('gamepaddisconnected', this.handleGamepadDisconnected);
    document.removeEventListener('visibilitychange', this.handleVisibilityChange);
  }

  public clearHeld(): void {
    this.keysHeld.clear();
    this.lastGamepadSubMoving = false;
    this.sendRaidMoveIfChanged(0, 0);
  }

  public rumble(durationMs: number, weakMagnitude: number, strongMagnitude: number): void {
    if (this.inputMode !== 'GAMEPAD') return;
    const gp = this.getActiveGamepad();
    if (!gp) return;
    try {
      const actuator = (gp as Gamepad & {
        vibrationActuator?: {
          playEffect?: (
            type: string,
            params: { duration: number; weakMagnitude: number; strongMagnitude: number }
          ) => Promise<void>;
        };
      }).vibrationActuator;
      if (actuator && typeof actuator.playEffect === 'function') {
        void actuator.playEffect('dual-rumble', {
          duration: durationMs,
          weakMagnitude: Math.max(0, Math.min(1, weakMagnitude)),
          strongMagnitude: Math.max(0, Math.min(1, strongMagnitude)),
        });
      }
    } catch {
      // Ignore browsers/controllers that do not support dual-rumble
    }
  }

  public pollGamepad(dt: number): void {
    const gp = this.getActiveGamepad();
    const connected = Boolean(gp);
    const nextName = gp ? formatGamepadDisplayName(gp.id) : null;

    if (connected !== this.gamepadConnected || nextName !== this.gamepadName) {
      this.gamepadConnected = connected;
      this.gamepadName = nextName;
      if (!connected && this.inputMode === 'GAMEPAD') {
        this.inputMode = 'MOUSE_KB';
        this.menuNav.clearHighlight();
      }
      this.notifyInputState();
    }

    if (!gp) {
      this.prevGamepadButtons.fill(false);
      if (this.lastGamepadSubMoving) {
        this.lastGamepadSubMoving = false;
        this.emitKeyboardRaidMoveVector();
      }
      return;
    }

    const buttonCount = Math.min(18, gp.buttons.length);
    const pressed: boolean[] = new Array(18).fill(false);
    const newlyPressed: boolean[] = new Array(18).fill(false);
    let anyControllerInput = false;

    for (let i = 0; i < buttonCount; i++) {
      const btn = gp.buttons[i];
      const isTrigger = i === 6 || i === 7;
      const down = isTrigger
        ? btn.value > TRIGGER_PRESS_THRESHOLD || btn.pressed
        : btn.pressed || btn.value > 0.5;
      pressed[i] = down;
      newlyPressed[i] = down && !this.prevGamepadButtons[i];
      this.prevGamepadButtons[i] = down;
      if (down) anyControllerInput = true;
    }

    const leftStick = applyRadialDeadzone(gp.axes[0] ?? 0, gp.axes[1] ?? 0, 0.16, 1.5);
    const rightStick = applyRadialDeadzone(gp.axes[2] ?? 0, gp.axes[3] ?? 0, 0.16, 1.65);

    if (
      Math.hypot(leftStick.x, leftStick.y) > 0.01 ||
      Math.hypot(rightStick.x, rightStick.y) > 0.01
    ) {
      anyControllerInput = true;
    }

    if (anyControllerInput && this.inputMode !== 'GAMEPAD') {
      this.inputMode = 'GAMEPAD';
      this.notifyInputState();
    }

    const phase = this.callbacks.getPhase();
    const combatPhase = phase === 'PLAYING' || phase === 'RAIDING';
    const domModalCovers = this.menuNav.getTopmostDialog() !== null;
    const combatActive = combatPhase && !this.callbacks.isCombatBlocked() && !domModalCovers;

    if (!combatActive) {
      if (this.lastGamepadSubMoving) {
        this.lastGamepadSubMoving = false;
        this.sendRaidMoveIfChanged(0, 0);
      }
      this.menuNav.step(
        dt,
        { lx: leftStick.x, ly: leftStick.y, rx: rightStick.x, ry: rightStick.y },
        pressed,
        newlyPressed,
        this.inputMode === 'GAMEPAD'
      );
      return;
    }

    // Active combat on Radar
    this.menuNav.clearHighlight();

    // View (8) -> Open Xbox Field Manual / Tutorial
    if (newlyPressed[8]) {
      this.callbacks.onToggleTutorial();
      return;
    }

    // Menu / Start (9) -> Toggle Pause
    if (newlyPressed[9]) {
      this.callbacks.onTogglePause();
      return;
    }

    const raidRole = phase === 'RAIDING' ? this.callbacks.getRaidRole() : null;

    // 1. Sub movement in Wi-Fi Raid Attacker mode uses Left Stick; otherwise both sticks can aim reticle
    let aimX = rightStick.x;
    let aimY = rightStick.y;

    if (phase === 'RAIDING' && raidRole === 'ATTACKER') {
      if (Math.hypot(leftStick.x, leftStick.y) > 0.01) {
        this.lastGamepadSubMoving = true;
        this.sendRaidMoveIfChanged(
          Number(leftStick.x.toFixed(2)),
          Number(leftStick.y.toFixed(2))
        );
      } else if (this.lastGamepadSubMoving) {
        this.lastGamepadSubMoving = false;
        this.emitKeyboardRaidMoveVector();
      }
    } else {
      if (this.lastGamepadSubMoving) {
        this.lastGamepadSubMoving = false;
        this.emitKeyboardRaidMoveVector();
      }
      if (Math.hypot(leftStick.x, leftStick.y) > Math.hypot(rightStick.x, rightStick.y)) {
        aimX = leftStick.x;
        aimY = leftStick.y;
      }
    }

    // 2. Smoothly move aiming reticle & keep reticle visible while in Gamepad mode
    const stepped = stepRadarCursor(
      this.lastRadarPos.x,
      this.lastRadarPos.y,
      aimX,
      aimY,
      dt,
      1.18,
      0.98
    );

    if (stepped.moved || this.inputMode === 'GAMEPAD') {
      this.lastRadarPos = { x: stepped.x, y: stepped.y };
      const dist = Math.min(1, Math.hypot(stepped.x, stepped.y));
      this.callbacks.onCursorMove({
        active: true,
        x: stepped.x,
        y: stepped.y,
        bearingDeg: Math.round(cartesianToBearingDeg(stepped.x, stepped.y)) % 360,
        rangeKm: Number((dist * RADAR_MAX_KM).toFixed(2)),
      });
    }

    const cx = this.lastRadarPos.x;
    const cy = this.lastRadarPos.y;

    // 3. Tool cycling: LB (4) / RB (5)
    if (newlyPressed[4]) {
      this.callbacks.onCycleAbility(-1);
    } else if (newlyPressed[5]) {
      this.callbacks.onCycleAbility(1);
    }

    // 4. Primary fire: RT (7) or A (0) fires active selected tool
    if (newlyPressed[7] || newlyPressed[0]) {
      this.callbacks.onPrimaryRadarAction(cx, cy);
    }

    // 5. Quick-cast Xbox buttons for natural effortless control
    if (newlyPressed[6]) {
      // LT -> Quick Interceptor Drone
      this.callbacks.onFireInterceptor(cx, cy);
    }
    if (newlyPressed[2]) {
      // X -> Quick Sonar Ping
      this.callbacks.onQuickSonarPing(cx, cy);
    }
    if (newlyPressed[1]) {
      // B -> Quick Acoustic Lure / Raid Drone
      this.callbacks.onDeployLure(cx, cy);
    }
    if (newlyPressed[3]) {
      // Y -> Rail Torpedo (if unlocked) else Sonar Buoy (if unlocked) else Lure
      this.callbacks.onQuickHeavyTool(cx, cy);
    }

    // 6. D-Pad Special Abilities & Buoy
    if (newlyPressed[14]) {
      this.callbacks.onTriggerSpecial('EMP_BURST');
    } else if (newlyPressed[12]) {
      this.callbacks.onTriggerSpecial('OVERCLOCK');
    } else if (newlyPressed[15]) {
      this.callbacks.onTriggerSpecial('NANITE_SEAL');
    } else if (newlyPressed[13]) {
      this.callbacks.onQuickBuoy(cx, cy);
    }
  }

  private getActiveGamepad(): Gamepad | null {
    if (typeof navigator === 'undefined' || typeof navigator.getGamepads !== 'function') {
      return null;
    }
    const pads = navigator.getGamepads();
    let fallback: Gamepad | null = null;
    for (const pad of pads) {
      if (!pad || !pad.connected) continue;
      if (pad.mapping === 'standard') return pad;
      if (!fallback) fallback = pad;
    }
    return fallback;
  }

  private refreshConnectedGamepadState(): void {
    const gp = this.getActiveGamepad();
    const connected = Boolean(gp);
    const nextName = gp ? formatGamepadDisplayName(gp.id) : null;
    if (connected !== this.gamepadConnected || nextName !== this.gamepadName) {
      this.gamepadConnected = connected;
      this.gamepadName = nextName;
      this.notifyInputState();
    }
  }

  private handleGamepadConnected = (): void => {
    this.refreshConnectedGamepadState();
  };

  private handleGamepadDisconnected = (): void => {
    this.refreshConnectedGamepadState();
  };

  private notifyInputState(): void {
    this.callbacks.onInputStateChange?.({
      inputMode: this.inputMode,
      gamepadConnected: this.gamepadConnected,
      gamepadName: this.gamepadName,
    });
  }

  private setMouseKbMode(): void {
    if (this.inputMode !== 'MOUSE_KB') {
      this.inputMode = 'MOUSE_KB';
      this.menuNav.clearHighlight();
      this.notifyInputState();
    }
  }

  private sendRaidMoveIfChanged(dx: number, dy: number): void {
    const eps = 0.04;
    const isZero = dx === 0 && dy === 0;
    const wasZero = this.lastSentRaidMove.dx === 0 && this.lastSentRaidMove.dy === 0;
    if (
      Math.abs(dx - this.lastSentRaidMove.dx) > eps ||
      Math.abs(dy - this.lastSentRaidMove.dy) > eps ||
      (isZero && !wasZero)
    ) {
      this.lastSentRaidMove = { dx, dy };
      this.callbacks.onRaidMove(dx, dy);
    }
  }

  private emitKeyboardRaidMoveVector(): void {
    let dx = 0;
    let dy = 0;
    if (this.keysHeld.has('KeyA') || this.keysHeld.has('ArrowLeft')) dx -= 1;
    if (this.keysHeld.has('KeyD') || this.keysHeld.has('ArrowRight')) dx += 1;
    if (this.keysHeld.has('KeyW') || this.keysHeld.has('ArrowUp')) dy -= 1;
    if (this.keysHeld.has('KeyS') || this.keysHeld.has('ArrowDown')) dy += 1;
    this.sendRaidMoveIfChanged(dx, dy);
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
    this.setMouseKbMode();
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
    if (this.inputMode === 'GAMEPAD') return;
    this.callbacks.onCursorMove({
      active: false,
      x: this.lastRadarPos.x,
      y: this.lastRadarPos.y,
      bearingDeg:
        Math.round(cartesianToBearingDeg(this.lastRadarPos.x, this.lastRadarPos.y)) % 360,
      rangeKm: Number(
        (Math.hypot(this.lastRadarPos.x, this.lastRadarPos.y) * RADAR_MAX_KM).toFixed(2)
      ),
    });
  };

  private handleMouseDown = (e: MouseEvent): void => {
    this.setMouseKbMode();
    const phase = this.callbacks.getPhase();
    if (phase !== 'PLAYING' && phase !== 'RAIDING') return;
    if (this.callbacks.isCombatBlocked()) return;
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
    this.setMouseKbMode();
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

    const phase = this.callbacks.getPhase();
    if (phase === 'RAIDING' && !this.callbacks.isCombatBlocked()) {
      if (
        code === 'KeyW' ||
        code === 'KeyA' ||
        code === 'KeyS' ||
        code === 'KeyD' ||
        code === 'ArrowUp' ||
        code === 'ArrowDown' ||
        code === 'ArrowLeft' ||
        code === 'ArrowRight'
      ) {
        this.emitKeyboardRaidMoveVector();
      }
    }

    if (isRepeat) return;

    if (code === 'KeyM') {
      e.preventDefault();
      this.callbacks.onToggleMute();
      return;
    }

    if (phase === 'TITLE' || phase === 'BRIEFING') {
      if (
        (code === 'Enter' || code === 'Space') &&
        !this.callbacks.isCombatBlocked() &&
        !this.callbacks.isSubModalOpen()
      ) {
        e.preventDefault();
        this.callbacks.onStartOrConfirm();
      }
      return;
    }

    if (code === 'Escape' || code === 'KeyP') {
      if (
        (phase === 'PLAYING' || phase === 'PAUSED') &&
        !this.callbacks.isSubModalOpen() &&
        !(code === 'Escape' && this.callbacks.isCombatBlocked())
      ) {
        e.preventDefault();
        this.callbacks.onTogglePause();
      }
      return;
    }

    if ((phase !== 'PLAYING' && phase !== 'RAIDING') || this.callbacks.isCombatBlocked()) return;

    if (code === 'Digit1') {
      this.callbacks.onSelectAbility('PING');
    } else if (code === 'Digit2') {
      this.callbacks.onSelectAbility('INTERCEPTOR');
    } else if (code === 'Digit3') {
      this.callbacks.onSelectAbility('LURE');
    } else if (code === 'Digit4') {
      this.callbacks.onSelectAbility('BUOY');
    } else if (code === 'Digit5') {
      this.callbacks.onSelectAbility('TORPEDO');
    } else if (code === 'KeyE') {
      e.preventDefault();
      this.callbacks.onTriggerSpecial('EMP_BURST');
    } else if (code === 'KeyF') {
      e.preventDefault();
      this.callbacks.onTriggerSpecial('OVERCLOCK');
    } else if (code === 'KeyR') {
      e.preventDefault();
      this.callbacks.onTriggerSpecial('NANITE_SEAL');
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
    if (this.callbacks.getPhase() === 'RAIDING') {
      this.emitKeyboardRaidMoveVector();
    }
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
