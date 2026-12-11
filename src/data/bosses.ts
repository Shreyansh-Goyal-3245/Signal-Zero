import type { BossBlueprint, BossId } from '../types/game';
import { HOSTILE_CRIMSON } from './entities';

export const BOSS_BLUEPRINTS: Record<BossId, BossBlueprint> = {
  SIREN_MATRIARCH: {
    bossId: 'SIREN_MATRIARCH',
    name: 'MATRIARCH SIREN',
    title: 'ACOUSTIC BROOD APEX',
    maxHp: 6,
    phaseThresholds: [4, 2],
    baseSpeed: 0.054,
    hullDamage: 30,
    salvageReward: 220,
    counterMeasureHint: 'Use ACTIVE SONAR PING [1] to shatter Acoustic Cloak; drop LURE [3/Q] to break orbit.',
    color: '#ff4d6d',
  },
  APEX_DREDGER: {
    bossId: 'APEX_DREDGER',
    name: 'OMEGA DREDGER',
    title: 'SIGNAL ZERO TITAN',
    maxHp: 10,
    phaseThresholds: [7, 3],
    baseSpeed: 0.044,
    hullDamage: 40,
    salvageReward: 400,
    counterMeasureHint: 'Overload Cavitation Deflector via SONAR PING [1] or ACOUSTIC LURE [Q] before striking.',
    color: HOSTILE_CRIMSON,
  },
};
