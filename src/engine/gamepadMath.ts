export interface StickVector {
  x: number;
  y: number;
}

export interface SpatialRect {
  left: number;
  top: number;
  right: number;
  bottom: number;
  width: number;
  height: number;
}

export type NavDirection = 'UP' | 'DOWN' | 'LEFT' | 'RIGHT';

export const DEFAULT_STICK_DEADZONE = 0.16;
export const DEFAULT_STICK_EXPONENT = 1.65;
export const TRIGGER_PRESS_THRESHOLD = 0.35;

export function applyRadialDeadzone(
  rawX: number,
  rawY: number,
  deadzone = DEFAULT_STICK_DEADZONE,
  exponent = DEFAULT_STICK_EXPONENT
): StickVector {
  const mag = Math.hypot(rawX, rawY);
  if (!Number.isFinite(mag) || mag <= deadzone) {
    return { x: 0, y: 0 };
  }
  const clampedMag = Math.min(1, mag);
  const normalized = (clampedMag - deadzone) / Math.max(0.0001, 1 - deadzone);
  const curved = Math.pow(Math.max(0, Math.min(1, normalized)), exponent);
  return {
    x: (rawX / mag) * curved,
    y: (rawY / mag) * curved,
  };
}

export function stepRadarCursor(
  curX: number,
  curY: number,
  stickX: number,
  stickY: number,
  dt: number,
  speed = 1.18,
  maxRadius = 0.98
): { x: number; y: number; moved: boolean } {
  if (Math.abs(stickX) < 1e-4 && Math.abs(stickY) < 1e-4) {
    return { x: curX, y: curY, moved: false };
  }

  let nextX = curX + stickX * speed * dt;
  let nextY = curY + stickY * speed * dt;
  const dist = Math.hypot(nextX, nextY);
  if (dist > maxRadius && dist > 1e-6) {
    const scale = maxRadius / dist;
    nextX *= scale;
    nextY *= scale;
  }

  return {
    x: nextX,
    y: nextY,
    moved: Math.hypot(nextX - curX, nextY - curY) > 1e-5,
  };
}

export function cycleWrappedIndex(current: number, length: number, delta: -1 | 1): number {
  if (length <= 0) return 0;
  return ((current + delta) % length + length) % length;
}

/**
 * Scores a candidate bounding rect from an origin bounding rect along a 4-way
 * directional input. Lower score = better match. Returns null if the candidate
 * is not in the requested half-plane.
 */
export function scoreSpatialFocusCandidate(
  origin: SpatialRect,
  candidate: SpatialRect,
  direction: NavDirection
): number | null {
  const ox = origin.left + origin.width * 0.5;
  const oy = origin.top + origin.height * 0.5;
  const cx = candidate.left + candidate.width * 0.5;
  const cy = candidate.top + candidate.height * 0.5;

  const dx = cx - ox;
  const dy = cy - oy;

  let primary = 0;
  let secondary = 0;
  const minStep = 4;

  switch (direction) {
    case 'UP':
      if (dy >= -minStep) return null;
      primary = -dy;
      secondary = Math.abs(dx);
      break;
    case 'DOWN':
      if (dy <= minStep) return null;
      primary = dy;
      secondary = Math.abs(dx);
      break;
    case 'LEFT':
      if (dx >= -minStep) return null;
      primary = -dx;
      secondary = Math.abs(dy);
      break;
    case 'RIGHT':
      if (dx <= minStep) return null;
      primary = dx;
      secondary = Math.abs(dy);
      break;
  }

  // Strongly prefer aligned elements along the axis of movement
  return primary + secondary * 2.25;
}

export function formatGamepadDisplayName(rawId: string | null | undefined): string {
  if (!rawId) return 'XBOX CONTROLLER';
  const upper = rawId.toUpperCase();
  if (upper.includes('XBOX') || upper.includes('045E') || upper.includes('XINPUT')) {
    if (upper.includes('SERIES')) return 'XBOX SERIES CONTROLLER';
    if (upper.includes('360')) return 'XBOX 360 CONTROLLER';
    return 'XBOX WIRELESS CONTROLLER';
  }
  const cleaned = rawId.replace(/\s*\([^)]*\)\s*/g, '').trim();
  return (cleaned || 'GAMEPAD CONTROLLER').toUpperCase().slice(0, 28);
}
