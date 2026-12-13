import type { EntityArchetype, EntityBlueprint } from '../types/game';

export const UNKNOWN_COLOR = '#ffb000';
export const PHOSPHOR_GREEN = '#33ff88';
export const HOSTILE_CRIMSON = '#ff3b3b';
export const CYAN_PULSE = '#00e5ff';
export const DEEP_ABYSS = '#030806';
export const MIMIC_VIOLET = '#e879f9';
export const HAZARD_ORANGE = '#ff8c24';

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
    description:
      'Armored abyssal hull-crusher. Slow steady inward vector. Requires multiple hits or upgraded warheads.',
    counterTip: 'Upgrade Interceptor Damage or pierce with a Rail Torpedo [5].',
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
    description:
      'Agile pelagic predator. Weaves laterally, surges when pinged, and chases Acoustic Lures.',
    counterTip: 'Pull swarms together with Acoustic Lures [3/Q] before striking.',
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
    description:
      'Thermocline ghost echo. Drifts inward and dissipates harmlessly at the inner 25% ring.',
    counterTip: 'Ping to verify, then hold fire to save reactor energy.',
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
    description:
      'Automated cargo sled or baleen pod crossing sector chords. Do not engage; spares yield +15 salvage.',
    counterTip: 'Keep Acoustic Mines clear of friendly lanes.',
  },
  MIMIC: {
    archetype: 'MIMIC',
    label: 'SLEEPER MIMIC',
    classification: 'HOSTILE',
    baseSpeed: 0.058,
    maxHp: 2,
    hullDamage: 28,
    salvageReward: 85,
    erraticAmp: 0.02,
    erraticFreq: 2.2,
    color: MIMIC_VIOLET,
    description:
      'Bio-acoustic impostor that spoofs a Friendly signature on initial scan. Unmasks on a second Sonar Ping (or Tier 2+ Ping Power) or inside 48% range.',
    counterTip: 'Double-ping suspicious inward-turning "Friendlies" or upgrade Ping Resonance.',
  },
  MINE_LAYER: {
    archetype: 'MINE_LAYER',
    label: 'TRENCH DRIFTER',
    classification: 'HOSTILE',
    baseSpeed: 0.032,
    maxHp: 3,
    hullDamage: 25,
    salvageReward: 95,
    erraticAmp: 0.008,
    erraticFreq: 1.1,
    color: HAZARD_ORANGE,
    description:
      'Armored benthic minelayer patrolling mid-range orbits while seeding live Acoustic Mines into transit corridors.',
    counterTip: 'Eliminate early with Rail Torpedo [5] or upgraded Interceptors.',
  },
  MINE: {
    archetype: 'MINE',
    label: 'ACOUSTIC MINE',
    classification: 'HAZARD',
    baseSpeed: 0.009,
    maxHp: 1,
    hullDamage: 18,
    salvageReward: 20,
    erraticAmp: 0.002,
    erraticFreq: 0.8,
    color: HAZARD_ORANGE,
    description:
      'Tethered proximity mine drifting inward slowly. Threatens both station hull and passing Friendly pods.',
    counterTip: 'Clear clusters with Interceptors [2], EMP Burst [E], or Base Auto-Turret.',
  },
};

export const FRIENDLY_SPARE_BONUS = 15;
export const FRIENDLY_PENALTY = 30;
