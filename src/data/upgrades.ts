import type { StationStats, UpgradeDefinition, UpgradeId, UpgradeLevels } from '../types/game';

export const DEFAULT_UPGRADES: UpgradeLevels = {
  sweep_motor: 0,
  reactor_caps: 0,
  interceptor_thrusters: 0,
  hull_reinforcement: 0,
};

export const UPGRADE_CATALOG: UpgradeDefinition[] = [
  {
    id: 'sweep_motor',
    name: 'Sweep Motor RPM',
    shortTag: 'SWEEP',
    description: 'Overclocks hydrophone rotor assembly to refresh contact bearings faster.',
    maxTier: 4,
    costs: [75, 130, 210, 320],
    effectPerTier: '+20% sweep rotation speed per tier',
  },
  {
    id: 'reactor_caps',
    name: 'Reactor Capacitors',
    shortTag: 'POWER',
    description: 'Expands reserve banks and bus voltage for sustained ping & drone salvos.',
    maxTier: 4,
    costs: [80, 140, 220, 340],
    effectPerTier: '+25 max energy & +1.5/s recharge per tier',
  },
  {
    id: 'interceptor_thrusters',
    name: 'Interceptor Thrusters',
    shortTag: 'DRONE',
    description: 'Upgrades cavitation jets and shaped charges; Tier 2+ one-shots Leviathans.',
    maxTier: 4,
    costs: [90, 160, 250, 380],
    effectPerTier: '+22% drone speed, +15% blast radius; Tier 2+ deals 2 DMG',
  },
  {
    id: 'hull_reinforcement',
    name: 'Hull Reinforcement & Repair',
    shortTag: 'HULL',
    description: 'Welds titanium pressure ribs and immediately patches +30 Hull Integrity.',
    maxTier: 4,
    costs: [70, 125, 200, 300],
    effectPerTier: '+20 max hull & restores +30 Hull HP on purchase',
  },
];

export function computeStationStats(upgrades: UpgradeLevels): StationStats {
  const sweepTier = clampTier(upgrades.sweep_motor);
  const reactorTier = clampTier(upgrades.reactor_caps);
  const thrusterTier = clampTier(upgrades.interceptor_thrusters);
  const hullTier = clampTier(upgrades.hull_reinforcement);

  return {
    sweepSpeedDegPerSec: Math.round(90 * (1 + 0.2 * sweepTier)),
    maxEnergy: 100 + 25 * reactorTier,
    energyRegenPerSec: 6 + 1.5 * reactorTier,
    droneSpeed: 0.72 * (1 + 0.22 * thrusterTier),
    blastRadius: 0.088 * (1 + 0.15 * thrusterTier),
    interceptorDamage: thrusterTier >= 2 ? 2 : 1,
    maxHull: 100 + 20 * hullTier,
  };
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
