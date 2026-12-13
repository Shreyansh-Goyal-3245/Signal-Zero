import type {
  AbilityMode,
  SpecialAbilityDefinition,
  SpecialAbilityId,
  StationStats,
  ToolUnlockDefinition,
  UpgradeDefinition,
  UpgradeId,
  UpgradeLevels,
} from '../types/game';

export const DEFAULT_UPGRADES: UpgradeLevels = {
  sweep_motor: 0,
  radar_clarity: 0,
  reactor_caps: 0,
  hull_reinforcement: 0,
  base_turret: 0,
  base_shield: 0,
  ping_range: 0,
  ping_power: 0,
  interceptor_damage: 0,
  interceptor_radius: 0,
  interceptor_thrusters: 0,
  lure_potency: 0,
  buoy_array: 0,
  torpedo_launcher: 0,
  emp_burst: 0,
  overclock_surge: 0,
  nanite_seal: 0,
};

export const DEFAULT_UNLOCKED_TOOLS: AbilityMode[] = ['PING', 'INTERCEPTOR', 'LURE'];
export const DEFAULT_UNLOCKED_SPECIALS: SpecialAbilityId[] = [];

export const TOOL_UNLOCK_CATALOG: ToolUnlockDefinition[] = [
  {
    id: 'PING',
    keyLabel: '[1]',
    name: 'SONAR PING',
    unlockCost: 0,
    energyCost: 20,
    cooldownSec: 1.5,
    description: 'Reveals unknown blips, unmasks Mimics, & shatters Boss/Base shields.',
    accent: '#00e5ff',
  },
  {
    id: 'INTERCEPTOR',
    keyLabel: '[2]',
    name: 'INTERCEPTOR',
    unlockCost: 0,
    energyCost: 35,
    cooldownSec: 3.0,
    description: 'Guided blast drone that detonates at target coordinates.',
    accent: '#ff3b3b',
  },
  {
    id: 'LURE',
    keyLabel: '[3]',
    name: 'ACOUSTIC LURE',
    unlockCost: 0,
    energyCost: 30,
    cooldownSec: 8.0,
    description: 'Diverts Stalkers, slows hostiles, & overloads Boss deflectors.',
    accent: '#33ff88',
  },
  {
    id: 'BUOY',
    keyLabel: '[4]',
    name: 'SONAR BUOY',
    unlockCost: 110,
    energyCost: 25,
    cooldownSec: 7.0,
    description: 'Stationary sensor relay that keeps blind spots & flanks illuminated.',
    accent: '#00e5ff',
  },
  {
    id: 'TORPEDO',
    keyLabel: '[5]',
    name: 'RAIL TORPEDO',
    unlockCost: 160,
    energyCost: 42,
    cooldownSec: 4.5,
    description: 'Hyper-velocity lance piercing every hostile & mine along a bearing.',
    accent: '#ffb000',
  },
];

export const SPECIAL_ABILITY_CATALOG: SpecialAbilityDefinition[] = [
  {
    id: 'EMP_BURST',
    keyLabel: '[E]',
    name: 'CAVITATION EMP',
    unlockCost: 140,
    energyCost: 45,
    cooldownSec: 16.0,
    description: 'Radial shockwave around base: stuns hostiles, clears mines, & damages raiders.',
    accent: '#00e5ff',
  },
  {
    id: 'OVERCLOCK',
    keyLabel: '[F]',
    name: 'OVERCLOCK SURGE',
    unlockCost: 150,
    energyCost: 35,
    cooldownSec: 22.0,
    description: 'Doubles sweep speed, energy recharge, & halves tool cooldowns briefly.',
    accent: '#ffb000',
  },
  {
    id: 'NANITE_SEAL',
    keyLabel: '[R]',
    name: 'NANITE HULL SEAL',
    unlockCost: 130,
    energyCost: 50,
    cooldownSec: 24.0,
    description: 'Emergency mid-watch foam & nanite weld restoring base Hull Integrity.',
    accent: '#33ff88',
  },
];

export const UPGRADE_CATALOG: UpgradeDefinition[] = [
  // TOOLS
  {
    id: 'ping_range',
    category: 'TOOLS',
    name: 'Sonar Ping Aperture',
    shortTag: 'PING RNG',
    description: 'Widens active sonar wave radius to scan broader corridors in one pulse.',
    maxTier: 4,
    costs: [65, 115, 185, 270],
    effectPerTier: '+16% Sonar Ping radius per tier',
  },
  {
    id: 'ping_power',
    category: 'TOOLS',
    name: 'Ping Resonance Amplifier',
    shortTag: 'PING PWR',
    description: 'Adds brief stun to pinged threats; Tier 2+ unmasks Mimics in 1 ping.',
    maxTier: 4,
    costs: [80, 145, 230, 330],
    effectPerTier: '+0.4s stun on hostiles; Tier 2+ 1-ping Mimic reveal',
  },
  {
    id: 'interceptor_damage',
    category: 'TOOLS',
    name: 'Warhead Shaped Charge',
    shortTag: 'DRONE DMG',
    description: 'Increases direct detonation damage per Interceptor drone.',
    maxTier: 4,
    costs: [95, 175, 280, 410],
    effectPerTier: '+1 Interceptor DMG per tier (1 -> 5 DMG)',
  },
  {
    id: 'interceptor_radius',
    category: 'TOOLS',
    name: 'Blast Fragmentation',
    shortTag: 'DRONE AOE',
    description: 'Expands Interceptor blast radius for multi-kills and mine clearing.',
    maxTier: 4,
    costs: [75, 135, 215, 315],
    effectPerTier: '+16% blast radius per tier',
  },
  {
    id: 'interceptor_thrusters',
    category: 'TOOLS',
    name: 'Interceptor Thrusters',
    shortTag: 'DRONE SPD',
    description: 'Upgrades cavitation jets; Tier 2+ also boosts warhead damage if Warhead is Tier 0.',
    maxTier: 4,
    costs: [90, 160, 250, 380],
    effectPerTier: '+22% drone flight speed & +15% blast radius per tier',
  },
  {
    id: 'lure_potency',
    category: 'TOOLS',
    name: 'Lure Harmonic Array',
    shortTag: 'LURE',
    description: 'Extends Acoustic Lure attract radius, battery life, and slowing drag.',
    maxTier: 4,
    costs: [70, 125, 195, 290],
    effectPerTier: '+14% range, +1.5s duration, +0.8s hostile slow',
  },
  {
    id: 'buoy_array',
    category: 'TOOLS',
    name: 'Sonar Buoy Optics',
    shortTag: 'BUOY',
    description: 'Boosts deployed Sonar Buoy illumination radius and battery lifetime.',
    maxTier: 4,
    costs: [80, 140, 220, 320],
    effectPerTier: '+18% illumination radius & +5s duration per tier',
    requiresTool: 'BUOY',
  },
  {
    id: 'torpedo_launcher',
    category: 'TOOLS',
    name: 'Rail Torpedo Coils',
    shortTag: 'TORPEDO',
    description: 'Accelerates Rail Torpedo slugs and amplifies armor-piercing damage.',
    maxTier: 4,
    costs: [100, 180, 285, 420],
    effectPerTier: '+1 Torpedo DMG & +18% velocity per tier',
    requiresTool: 'TORPEDO',
  },

  // BASE & RADAR
  {
    id: 'sweep_motor',
    category: 'BASE_RADAR',
    name: 'Sweep Motor RPM',
    shortTag: 'SWEEP',
    description: 'Overclocks hydrophone rotor assembly to refresh contact bearings faster.',
    maxTier: 4,
    costs: [75, 130, 210, 320],
    effectPerTier: '+20% sweep rotation speed per tier',
  },
  {
    id: 'radar_clarity',
    category: 'BASE_RADAR',
    name: 'Phosphor & Radar Array',
    shortTag: 'RADAR',
    description: 'Upgrades screen phosphor persistence so contacts stay visible longer between sweeps.',
    maxTier: 4,
    costs: [70, 130, 205, 300],
    effectPerTier: '+0.8s blip persistence duration per tier (3.5s -> 6.7s)',
  },
  {
    id: 'reactor_caps',
    category: 'BASE_RADAR',
    name: 'Reactor Capacitors',
    shortTag: 'POWER',
    description: 'Expands reserve banks and bus voltage for sustained ping & drone salvos.',
    maxTier: 4,
    costs: [80, 140, 220, 340],
    effectPerTier: '+25 max energy & +1.5/s recharge per tier',
  },
  {
    id: 'hull_reinforcement',
    category: 'BASE_RADAR',
    name: 'Hull Reinforcement & Repair',
    shortTag: 'HULL',
    description: 'Welds titanium pressure ribs and immediately patches +30 Hull Integrity.',
    maxTier: 4,
    costs: [70, 125, 200, 300],
    effectPerTier: '+20 max hull & restores +30 Hull HP on purchase',
  },
  {
    id: 'base_turret',
    category: 'BASE_RADAR',
    name: 'Auto Point-Defense Turret',
    shortTag: 'TURRET',
    description: 'Mounts an automated perimeter turret on the station core to shoot close threats & raiders.',
    maxTier: 4,
    costs: [120, 190, 280, 400],
    effectPerTier: 'Auto-fires inside perimeter; faster cadence, wider range, higher DMG',
  },
  {
    id: 'base_shield',
    category: 'BASE_RADAR',
    name: 'Aegis Cavitation Shield',
    shortTag: 'SHIELD',
    description: 'Projects a regenerating acoustic barrier over the station against breaches & Wi-Fi raids.',
    maxTier: 4,
    costs: [115, 185, 275, 390],
    effectPerTier: '+25 max Base Shield & faster shield recharge per tier',
  },

  // SPECIAL ABILITIES
  {
    id: 'emp_burst',
    category: 'SPECIALS',
    name: 'EMP Capacitor Banks',
    shortTag: 'EMP+',
    description: 'Expands Cavitation EMP shockwave reach, stun duration, and blast damage.',
    maxTier: 4,
    costs: [90, 160, 240, 350],
    effectPerTier: '+0.06 radius, +0.6s stun, +1 DMG at T2/T4',
    requiresSpecial: 'EMP_BURST',
  },
  {
    id: 'overclock_surge',
    category: 'SPECIALS',
    name: 'Thermal Coolant Loops',
    shortTag: 'SURGE+',
    description: 'Extends Overclock Surge duration without tripping reactor breakers.',
    maxTier: 4,
    costs: [85, 150, 230, 340],
    effectPerTier: '+1.5s Overclock Surge duration per tier',
    requiresSpecial: 'OVERCLOCK',
  },
  {
    id: 'nanite_seal',
    category: 'SPECIALS',
    name: 'Nanite Reservoir Vats',
    shortTag: 'SEAL+',
    description: 'Increases emergency hull repair yield per Nanite Hull Seal activation.',
    maxTier: 4,
    costs: [85, 145, 225, 330],
    effectPerTier: '+8 Hull HP repaired per tier',
    requiresSpecial: 'NANITE_SEAL',
  },
];

export function computeStationStats(upgrades: Partial<UpgradeLevels>): StationStats {
  const u: UpgradeLevels = { ...DEFAULT_UPGRADES, ...upgrades };
  const sweepTier = clampTier(u.sweep_motor);
  const clarityTier = clampTier(u.radar_clarity);
  const reactorTier = clampTier(u.reactor_caps);
  const thrusterTier = clampTier(u.interceptor_thrusters);
  const dmgTier = clampTier(u.interceptor_damage);
  const radiusTier = clampTier(u.interceptor_radius);
  const hullTier = clampTier(u.hull_reinforcement);
  const pingRngTier = clampTier(u.ping_range);
  const pingPwrTier = clampTier(u.ping_power);
  const lureTier = clampTier(u.lure_potency);
  const buoyTier = clampTier(u.buoy_array);
  const torpedoTier = clampTier(u.torpedo_launcher);
  const turretTier = clampTier(u.base_turret);
  const shieldTier = clampTier(u.base_shield);
  const empTier = clampTier(u.emp_burst);
  const overclockTier = clampTier(u.overclock_surge);
  const naniteTier = clampTier(u.nanite_seal);

  // Preserve original Tier 2 thruster damage rule while stacking with explicit Warhead Damage
  const legacyThrusterBonusDmg = thrusterTier >= 2 && dmgTier === 0 ? 1 : 0;

  return {
    sweepSpeedDegPerSec: Math.round(90 * (1 + 0.2 * sweepTier)),
    blipDecayDurationSec: 3.5 + 0.8 * clarityTier,
    maxEnergy: 100 + 25 * reactorTier,
    energyRegenPerSec: 6 + 1.5 * reactorTier,
    pingRadius: 0.32 * (1 + 0.16 * pingRngTier),
    pingStunSec: pingPwrTier * 0.4,
    pingMimicOneShot: pingPwrTier >= 2,
    droneSpeed: 0.72 * (1 + 0.22 * thrusterTier),
    blastRadius: 0.088 * (1 + 0.15 * thrusterTier + 0.16 * radiusTier),
    interceptorDamage: 1 + dmgTier + legacyThrusterBonusDmg,
    lureRadius: 0.45 * (1 + 0.14 * lureTier),
    lureDurationSec: 7.0 + 1.5 * lureTier,
    lureSlowSec: 0.8 * lureTier,
    buoyRadius: 0.24 * (1 + 0.18 * buoyTier),
    buoyDurationSec: 22 + 5 * buoyTier,
    torpedoSpeed: 1.45 * (1 + 0.18 * torpedoTier),
    torpedoDamage: 2 + torpedoTier,
    maxHull: 100 + 20 * hullTier,
    maxShield: 25 * shieldTier,
    shieldRegenPerSec: shieldTier > 0 ? 1.5 + 0.8 * shieldTier : 0,
    turretTier,
    turretRange: turretTier > 0 ? 0.2 + 0.045 * turretTier : 0,
    turretDamage: turretTier >= 3 ? 2 : turretTier > 0 ? 1 : 0,
    turretIntervalSec: turretTier > 0 ? Math.max(1.1, 3.2 - 0.45 * turretTier) : 99,
    empRadius: 0.42 + 0.06 * empTier,
    empDamage: 1 + Math.floor(empTier / 2),
    empStunSec: 1.8 + 0.6 * empTier,
    overclockDurationSec: 6.0 + 1.5 * overclockTier,
    naniteHealAmount: 26 + 8 * naniteTier,
  };
}

export function computeBasePowerRating(
  upgrades: Partial<UpgradeLevels>,
  unlockedTools: AbilityMode[],
  unlockedSpecials: SpecialAbilityId[]
): number {
  const u = { ...DEFAULT_UPGRADES, ...upgrades };
  const tierSum = Object.values(u).reduce((a, b) => a + clampTier(b), 0);
  return 100 + tierSum * 25 + Math.max(0, unlockedTools.length - 3) * 40 + unlockedSpecials.length * 45;
}

export function getNextUpgradeCost(id: UpgradeId, currentTier: number): number | null {
  const def = UPGRADE_CATALOG.find((u) => u.id === id);
  if (!def || currentTier >= def.maxTier) {
    return null;
  }
  return def.costs[currentTier] ?? null;
}

function clampTier(tier: number): number {
  return Math.max(0, Math.min(4, Math.floor(tier)));
}
