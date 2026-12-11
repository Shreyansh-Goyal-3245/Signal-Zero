import type { EntityArchetype, EntityBlueprint } from '../types/game';

export const UNKNOWN_COLOR = '#ffb000';
export const PHOSPHOR_GREEN = '#33ff88';
export const HOSTILE_CRIMSON = '#ff3b3b';
export const CYAN_PULSE = '#00e5ff';
export const DEEP_ABYSS = '#030806';

export const ENTITY_BLUEPRINTS: Record<EntityArchetype, EntityBlueprint> = {
  LEVIATHAN: {
    archetype: 'LEVIATHAN',
    label: 'LEVIATHAN',
    classification: 'HOSTILE',
    baseSpeed: 0.042,
    maxHp: 2,
    hullDamage: 35,
    salvageReward: 65,
    erraticAmp: 0.004,
    erraticFreq: 0.9,
    color: HOSTILE_CRIMSON,
    description: 'Armored abyssal hull-crusher. Slow steady inward vector. Requires 2 hits (or Tier 2+ warhead).',
  },
  STALKER: {
    archetype: 'STALKER',
    label: 'STALKER',
    classification: 'HOSTILE',
    baseSpeed: 0.072,
    maxHp: 1,
    hullDamage: 20,
    salvageReward: 40,
    erraticAmp: 0.036,
    erraticFreq: 3.1,
    color: HOSTILE_CRIMSON,
    description: 'Agile pelagic predator. Weaves laterally, surges when pinged, and chases Acoustic Lures.',
  },
  DECOY: {
    archetype: 'DECOY',
    label: 'ECHO DECOY',
    classification: 'DECOY',
    baseSpeed: 0.056,
    maxHp: 1,
    hullDamage: 0,
    salvageReward: 0,
    erraticAmp: 0.012,
    erraticFreq: 1.6,
    color: '#93a39b',
    description: 'Thermocline ghost echo. Drifts inward and dissipates harmlessly at the inner 25% ring.',
  },
  FRIENDLY: {
    archetype: 'FRIENDLY',
    label: 'SUPPLY / POD',
    classification: 'FRIENDLY',
    baseSpeed: 0.048,
    maxHp: 1,
    hullDamage: 0,
    salvageReward: -30,
    erraticAmp: 0.006,
    erraticFreq: 0.7,
    color: PHOSPHOR_GREEN,
    description: 'Automated cargo sled or baleen pod crossing sector chords. Do not engage; spares yield +15 salvage.',
  },
};

export const FRIENDLY_SPARE_BONUS = 15;
export const FRIENDLY_PENALTY = 30;
