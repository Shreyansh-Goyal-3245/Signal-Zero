import type { HUDStateSnapshot } from '../types/game';

export const HUD_SEGMENTS = 16;

export function formatCountdown(seconds: number): string {
  const clamped = Math.max(0, Math.ceil(seconds));
  const mins = Math.floor(clamped / 60)
    .toString()
    .padStart(2, '0');
  const secs = (clamped % 60).toString().padStart(2, '0');
  return `${mins}:${secs}`;
}

export function getHullStatusLabel(hull: number, maxHull: number): {
  label: string;
  tone: 'nominal' | 'caution' | 'critical';
} {
  const ratio = maxHull > 0 ? hull / maxHull : 0;
  if (ratio <= 0.3) return { label: 'BREACH RISK', tone: 'critical' };
  if (ratio <= 0.6) return { label: 'STRESSED', tone: 'caution' };
  return { label: 'NOMINAL', tone: 'nominal' };
}

export function getEnergyStatusLabel(energy: number, maxEnergy: number): {
  label: string;
  tone: 'nominal' | 'caution' | 'critical';
} {
  const ratio = maxEnergy > 0 ? energy / maxEnergy : 0;
  if (ratio < 0.15) return { label: 'LOW POWER', tone: 'critical' };
  if (ratio < 0.35) return { label: 'RESERVE', tone: 'caution' };
  return { label: 'CHARGED', tone: 'nominal' };
}

export function getFilledSegmentCount(value: number, max: number, segments = HUD_SEGMENTS): number {
  if (max <= 0) return 0;
  return Math.max(0, Math.min(segments, Math.round((value / max) * segments)));
}

export function formatCursorTelemetry(snap: HUDStateSnapshot): string {
  const brg = snap.cursor.bearingDeg.toString().padStart(3, '0');
  const rng = snap.cursor.rangeKm.toFixed(1);
  return `BRG: ${brg}° | RNG: ${rng} KM`;
}
