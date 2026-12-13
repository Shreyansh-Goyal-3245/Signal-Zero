import type {
  CustomScenarioConfig,
  EnvironmentalModifiers,
  ShiftDefinition,
  ShiftWaveEvent,
} from '../types/game';

const CUSTOM_SCENARIOS_STORAGE_KEY = 'signal_zero_custom_scenarios_v1';

export const DEFAULT_MODIFIERS: EnvironmentalModifiers = {
  thermoclineInterference: false,
  sweepSpeedMultiplier: 1.0,
  energyRegenMultiplier: 1.0,
  enemySpeedMultiplier: 1.0,
  blindSpot: null,
  seismicFaults: false,
};

export const PRESET_CUSTOM_SCENARIOS: CustomScenarioConfig[] = [
  {
    id: 'preset_siren_ambush',
    codeName: 'SIREN GAUNTLET',
    durationSec: 75,
    spawnIntervalSec: 5.5,
    weights: {
      STALKER: 0.4,
      LEVIATHAN: 0.18,
      DECOY: 0.22,
      FRIENDLY: 0.1,
      MIMIC: 0.1,
      MINE_LAYER: 0,
      MINE: 0,
    },
    scriptedEvents: [
      { timeSec: 2, archetype: 'STALKER', count: 2, bearingDeg: 45 },
      { timeSec: 14, archetype: 'DECOY', count: 2, bearingDeg: 210 },
      { timeSec: 28, archetype: 'FRIENDLY', count: 1, bearingDeg: 120 },
    ],
    bossId: 'SIREN_MATRIARCH',
    bossSpawnTimeSec: 10,
    modifiers: {
      thermoclineInterference: true,
      sweepSpeedMultiplier: 1.0,
      energyRegenMultiplier: 1.1,
      enemySpeedMultiplier: 1.0,
      blindSpot: null,
      seismicFaults: false,
    },
    notes: 'Immediate Matriarch Siren clash amidst thermocline ghost echoes.',
  },
  {
    id: 'preset_dredger_siege',
    codeName: 'DREDGER BLACKOUT',
    durationSec: 90,
    spawnIntervalSec: 5.0,
    weights: {
      STALKER: 0.36,
      LEVIATHAN: 0.26,
      DECOY: 0.18,
      FRIENDLY: 0.08,
      MIMIC: 0.06,
      MINE_LAYER: 0.06,
      MINE: 0,
    },
    scriptedEvents: [
      { timeSec: 3, archetype: 'LEVIATHAN', count: 1, bearingDeg: 0 },
      { timeSec: 18, archetype: 'STALKER', count: 3, bearingDeg: 180 },
    ],
    bossId: 'APEX_DREDGER',
    bossSpawnTimeSec: 12,
    modifiers: {
      thermoclineInterference: false,
      sweepSpeedMultiplier: 0.85,
      energyRegenMultiplier: 1.15,
      enemySpeedMultiplier: 1.05,
      blindSpot: { centerBearingDeg: 90, halfSpanDeg: 30, label: 'EASTERN SHADOW' },
      seismicFaults: true,
    },
    notes: 'Test your tactical counter-measures against the Omega Dredger.',
  },
  {
    id: 'preset_convoy_escort',
    codeName: 'CONVOY ESCORT',
    durationSec: 65,
    spawnIntervalSec: 4.5,
    weights: {
      STALKER: 0.42,
      LEVIATHAN: 0.14,
      DECOY: 0.1,
      FRIENDLY: 0.22,
      MIMIC: 0.06,
      MINE_LAYER: 0.06,
      MINE: 0,
    },
    scriptedEvents: [
      { timeSec: 2, archetype: 'FRIENDLY', count: 2, bearingDeg: 70 },
      { timeSec: 10, archetype: 'STALKER', count: 2, bearingDeg: 95 },
      { timeSec: 26, archetype: 'FRIENDLY', count: 1, bearingDeg: 250 },
      { timeSec: 38, archetype: 'LEVIATHAN', count: 1, bearingDeg: 310 },
    ],
    bossId: 'NONE',
    bossSpawnTimeSec: 30,
    modifiers: {
      thermoclineInterference: false,
      sweepSpeedMultiplier: 1.2,
      energyRegenMultiplier: 1.2,
      enemySpeedMultiplier: 1.15,
      blindSpot: null,
      seismicFaults: false,
    },
    notes: 'High-tempo escort watch with fast sweep and frequent friendly pods.',
  },
];

export function createBlankScenario(): CustomScenarioConfig {
  return {
    id: `custom_${Date.now()}`,
    codeName: 'CUSTOM WATCH 01',
    durationSec: 75,
    spawnIntervalSec: 5.5,
    weights: {
      STALKER: 0.4,
      LEVIATHAN: 0.18,
      DECOY: 0.16,
      FRIENDLY: 0.14,
      MIMIC: 0.07,
      MINE_LAYER: 0.05,
      MINE: 0,
    },
    scriptedEvents: [
      { timeSec: 3, archetype: 'STALKER', count: 2, bearingDeg: 45 },
      { timeSec: 18, archetype: 'LEVIATHAN', count: 1, bearingDeg: 225 },
    ],
    bossId: 'NONE',
    bossSpawnTimeSec: 25,
    modifiers: { ...DEFAULT_MODIFIERS },
    notes: 'Custom tactical trench scenario.',
  };
}

export function sanitizeScenarioConfig(raw: Partial<CustomScenarioConfig>): CustomScenarioConfig {
  const base = createBlankScenario();
  const durationSec = clampNumber(raw.durationSec ?? base.durationSec, 30, 180);
  const spawnIntervalSec = clampNumber(raw.spawnIntervalSec ?? base.spawnIntervalSec, 2, 12);
  const bossSpawnTimeSec = clampNumber(
    raw.bossSpawnTimeSec ?? base.bossSpawnTimeSec,
    3,
    Math.max(5, durationSec - 5)
  );

  const scriptedEvents: ShiftWaveEvent[] = Array.isArray(raw.scriptedEvents)
    ? raw.scriptedEvents
        .filter((ev) => ev && typeof ev.timeSec === 'number')
        .map((ev) => ({
          timeSec: clampNumber(ev.timeSec, 1, durationSec - 1),
          archetype:
            ev.archetype === 'LEVIATHAN' ||
            ev.archetype === 'STALKER' ||
            ev.archetype === 'DECOY' ||
            ev.archetype === 'FRIENDLY' ||
            ev.archetype === 'MIMIC' ||
            ev.archetype === 'MINE_LAYER' ||
            ev.archetype === 'MINE'
              ? ev.archetype
              : 'STALKER',
          count: Math.round(clampNumber(ev.count ?? 1, 1, 6)),
          bearingDeg:
            typeof ev.bearingDeg === 'number'
              ? ((Math.round(ev.bearingDeg) % 360) + 360) % 360
              : 0,
        }))
        .sort((a, b) => a.timeSec - b.timeSec)
    : base.scriptedEvents;

  const mod: EnvironmentalModifiers = {
    thermoclineInterference: Boolean(raw.modifiers?.thermoclineInterference),
    sweepSpeedMultiplier: Number(
      clampNumber(raw.modifiers?.sweepSpeedMultiplier ?? 1, 0.5, 1.6).toFixed(2)
    ),
    energyRegenMultiplier: Number(
      clampNumber(raw.modifiers?.energyRegenMultiplier ?? 1, 0.5, 1.6).toFixed(2)
    ),
    enemySpeedMultiplier: Number(
      clampNumber(raw.modifiers?.enemySpeedMultiplier ?? 1, 0.6, 1.6).toFixed(2)
    ),
    blindSpot: raw.modifiers?.blindSpot ?? null,
    seismicFaults: Boolean(raw.modifiers?.seismicFaults),
  };

  return {
    id: typeof raw.id === 'string' && raw.id.trim() ? raw.id.trim() : base.id,
    codeName:
      typeof raw.codeName === 'string' && raw.codeName.trim()
        ? raw.codeName.trim().toUpperCase().slice(0, 28)
        : base.codeName,
    durationSec: Math.round(durationSec),
    spawnIntervalSec: Number(spawnIntervalSec.toFixed(1)),
    weights: {
      STALKER: clampNumber(raw.weights?.STALKER ?? 0.4, 0, 1),
      LEVIATHAN: clampNumber(raw.weights?.LEVIATHAN ?? 0.18, 0, 1),
      DECOY: clampNumber(raw.weights?.DECOY ?? 0.16, 0, 1),
      FRIENDLY: clampNumber(raw.weights?.FRIENDLY ?? 0.14, 0, 1),
      MIMIC: clampNumber(raw.weights?.MIMIC ?? 0.07, 0, 1),
      MINE_LAYER: clampNumber(raw.weights?.MINE_LAYER ?? 0.05, 0, 1),
      MINE: clampNumber(raw.weights?.MINE ?? 0, 0, 1),
    },
    scriptedEvents,
    bossId:
      raw.bossId === 'SIREN_MATRIARCH' || raw.bossId === 'APEX_DREDGER'
        ? raw.bossId
        : 'NONE',
    bossSpawnTimeSec: Math.round(bossSpawnTimeSec),
    modifiers: mod,
    notes: typeof raw.notes === 'string' ? raw.notes.slice(0, 140) : base.notes,
  };
}

export function scenarioToShiftDefinition(config: CustomScenarioConfig): ShiftDefinition {
  const clean = sanitizeScenarioConfig(config);
  const weightSum =
    clean.weights.STALKER +
    clean.weights.LEVIATHAN +
    clean.weights.DECOY +
    clean.weights.FRIENDLY +
    clean.weights.MIMIC +
    clean.weights.MINE_LAYER +
    clean.weights.MINE;
  const normalizedWeights =
    weightSum > 0.01
      ? clean.weights
      : {
          STALKER: 0.45,
          LEVIATHAN: 0.2,
          DECOY: 0.15,
          FRIENDLY: 0.1,
          MIMIC: 0.05,
          MINE_LAYER: 0.05,
          MINE: 0,
        };

  const modSummary = [
    clean.modifiers.thermoclineInterference ? 'THERMOCLINE ECHOES' : null,
    clean.modifiers.seismicFaults ? 'SEISMIC FAULTS' : null,
    clean.modifiers.blindSpot ? 'THERMAL BLIND ZONE' : null,
    clean.modifiers.sweepSpeedMultiplier !== 1
      ? `SWEEP x${clean.modifiers.sweepSpeedMultiplier}`
      : null,
    clean.modifiers.energyRegenMultiplier !== 1
      ? `REACTOR x${clean.modifiers.energyRegenMultiplier}`
      : null,
    clean.modifiers.enemySpeedMultiplier !== 1
      ? `CURRENT x${clean.modifiers.enemySpeedMultiplier}`
      : null,
  ]
    .filter(Boolean)
    .join(' · ');

  return {
    shiftNumber: 99,
    codeName: clean.codeName,
    durationSec: clean.durationSec,
    transmissionLog: [
      `CUSTOM SCENARIO // ${clean.codeName} — Tactical simulation active.`,
      clean.notes || 'Custom wave configuration loaded from scenario terminal.',
      modSummary
        ? `ACTIVE MODIFIERS: ${modSummary}`
        : 'STANDARD ENVIRONMENTAL PARAMETERS ENGAGED.',
    ],
    threatBrief:
      clean.bossId !== 'NONE'
        ? `Custom Watch with Boss Encounter (${clean.bossId}) at T+${clean.bossSpawnTimeSec}s.`
        : `Custom Watch (${clean.scriptedEvents.length} scripted waves).`,
    spawnIntervalSec: clean.spawnIntervalSec,
    weights: normalizedWeights,
    scriptedEvents: clean.scriptedEvents,
    completionBonus: 120,
    bossEncounter:
      clean.bossId !== 'NONE'
        ? {
            bossId: clean.bossId,
            spawnTimeSec: clean.bossSpawnTimeSec,
            bearingDeg: 15,
          }
        : undefined,
    modifiers: clean.modifiers,
    isCustom: true,
  };
}

export function exportScenarioJson(config: CustomScenarioConfig): string {
  const clean = sanitizeScenarioConfig(config);
  return JSON.stringify(
    {
      format: 'SIGNAL_ZERO_SCENARIO_V1',
      scenario: clean,
      shiftDefinition: scenarioToShiftDefinition(clean),
    },
    null,
    2
  );
}

export function importScenarioJson(jsonText: string): CustomScenarioConfig {
  const parsed = JSON.parse(jsonText) as
    | { scenario?: Partial<CustomScenarioConfig> }
    | Partial<CustomScenarioConfig>;
  const candidate =
    parsed && typeof parsed === 'object' && 'scenario' in parsed && parsed.scenario
      ? parsed.scenario
      : (parsed as Partial<CustomScenarioConfig>);
  if (!candidate || typeof candidate !== 'object' || !candidate.codeName) {
    throw new Error('Invalid scenario JSON: missing codeName or scenario payload.');
  }
  return sanitizeScenarioConfig(candidate);
}

export function loadSavedScenarios(): CustomScenarioConfig[] {
  try {
    const raw = localStorage.getItem(CUSTOM_SCENARIOS_STORAGE_KEY);
    if (!raw) return [...PRESET_CUSTOM_SCENARIOS];
    const parsed = JSON.parse(raw) as Partial<CustomScenarioConfig>[];
    if (!Array.isArray(parsed) || parsed.length === 0) {
      return [...PRESET_CUSTOM_SCENARIOS];
    }
    return parsed.map(sanitizeScenarioConfig);
  } catch {
    return [...PRESET_CUSTOM_SCENARIOS];
  }
}

export function saveCustomScenarios(scenarios: CustomScenarioConfig[]): void {
  try {
    localStorage.setItem(CUSTOM_SCENARIOS_STORAGE_KEY, JSON.stringify(scenarios));
  } catch {
    // Ignore storage quota issues
  }
}

function clampNumber(val: number, min: number, max: number): number {
  if (!Number.isFinite(val)) return min;
  return Math.max(min, Math.min(max, val));
}
