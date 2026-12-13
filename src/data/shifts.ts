import type { ShiftContract, ShiftDefinition } from '../types/game';

export const SHIFTS: ShiftDefinition[] = [
  {
    shiftNumber: 1,
    codeName: 'TRENCH CALM',
    durationSec: 75,
    transmissionLog: [
      'WATCH LOG 01 // DEPTH 4,200M — Surface comms snapped during the midnight barometric drop.',
      'Passive hydrophones are registering slow inward returns along the northern shelf.',
      'Ping targets before firing; supply sleds still cross the outer trench corridor.',
    ],
    threatBrief: 'Light Stalker probes and occasional Echo Decoys. Supply sleds active.',
    spawnIntervalSec: 6.8,
    weights: {
      STALKER: 0.48,
      DECOY: 0.27,
      FRIENDLY: 0.25,
      LEVIATHAN: 0,
      MIMIC: 0,
      MINE_LAYER: 0,
      MINE: 0,
    },
    scriptedEvents: [
      { timeSec: 2, archetype: 'STALKER', count: 1, bearingDeg: 35 },
      { timeSec: 12, archetype: 'FRIENDLY', count: 1, bearingDeg: 280 },
      { timeSec: 26, archetype: 'DECOY', count: 1, bearingDeg: 145 },
      { timeSec: 44, archetype: 'STALKER', count: 2, bearingDeg: 210 },
      { timeSec: 60, archetype: 'STALKER', count: 1, bearingDeg: 315 },
    ],
    completionBonus: 75,
  },
  {
    shiftNumber: 2,
    codeName: 'THERMOCLINE DRIFT',
    durationSec: 80,
    transmissionLog: [
      'WATCH LOG 02 // THERMAL LAYER — Warm brine plumes are bending our passive sonar returns.',
      'Bio-acoustic Sleeper Mimics have been spotted impersonating Friendly sleds on initial pings.',
      'Double-ping any suspicious inward-drifting "Friendly" before trusting its bearing.',
    ],
    threatBrief: 'Echo Decoys, Stalker flanks, and initial Sleeper Mimic sightings.',
    spawnIntervalSec: 6.0,
    weights: {
      STALKER: 0.4,
      DECOY: 0.26,
      FRIENDLY: 0.18,
      LEVIATHAN: 0.06,
      MIMIC: 0.1,
      MINE_LAYER: 0,
      MINE: 0,
    },
    scriptedEvents: [
      { timeSec: 2, archetype: 'DECOY', count: 1, bearingDeg: 95 },
      { timeSec: 9, archetype: 'STALKER', count: 1, bearingDeg: 190 },
      { timeSec: 22, archetype: 'MIMIC', count: 1, bearingDeg: 45 },
      { timeSec: 38, archetype: 'LEVIATHAN', count: 1, bearingDeg: 300 },
      { timeSec: 56, archetype: 'STALKER', count: 2, bearingDeg: 120 },
    ],
    completionBonus: 95,
    modifiers: {
      thermoclineInterference: true,
      sweepSpeedMultiplier: 1,
      energyRegenMultiplier: 1,
      enemySpeedMultiplier: 1,
    },
  },
  {
    shiftNumber: 3,
    codeName: 'HEAVY DISPLACEMENT',
    durationSec: 85,
    transmissionLog: [
      'WATCH LOG 03 // BASALT RIDGE — Seismographs spiked three minutes before watch changeover.',
      'A thermal blind spot in the northeast quadrant is masking Trench Drifter minelayers.',
      'Deploy Sonar Buoys or ping blind-spot wedges early to clear mines before supply sleds arrive.',
    ],
    threatBrief: 'Leviathans, Trench Drifter minelayers, and Northeast Thermal Blind Spot.',
    spawnIntervalSec: 5.5,
    weights: {
      STALKER: 0.36,
      LEVIATHAN: 0.2,
      DECOY: 0.16,
      FRIENDLY: 0.14,
      MIMIC: 0.08,
      MINE_LAYER: 0.06,
      MINE: 0,
    },
    scriptedEvents: [
      { timeSec: 3, archetype: 'LEVIATHAN', count: 1, bearingDeg: 15 },
      { timeSec: 15, archetype: 'MINE_LAYER', count: 1, bearingDeg: 55 },
      { timeSec: 32, archetype: 'FRIENDLY', count: 1, bearingDeg: 250 },
      { timeSec: 46, archetype: 'LEVIATHAN', count: 1, bearingDeg: 230 },
      { timeSec: 64, archetype: 'STALKER', count: 2, bearingDeg: 75 },
    ],
    completionBonus: 120,
    modifiers: {
      thermoclineInterference: false,
      sweepSpeedMultiplier: 1,
      energyRegenMultiplier: 1,
      enemySpeedMultiplier: 1,
      blindSpot: {
        centerBearingDeg: 55,
        halfSpanDeg: 32,
        label: 'THERMAL BLIND ZONE',
      },
    },
  },
  {
    shiftNumber: 4,
    codeName: 'SIREN CORRIDOR',
    durationSec: 90,
    transmissionLog: [
      'WATCH LOG 04 // SILENT RUNNING — Acoustic anomalies are converging around a Matriarch Siren signature.',
      'Expect multi-phase acoustic cloaking, Mimic infiltrators, and decoy mimicry.',
      'Shatter its acoustic shield with Active Sonar Ping [1] before committing interceptors.',
    ],
    threatBrief: 'BOSS ENCOUNTER: MATRIARCH SIREN (3 Phases). Acoustic Cloak shattered by Sonar Ping.',
    spawnIntervalSec: 5.2,
    weights: {
      STALKER: 0.38,
      LEVIATHAN: 0.16,
      DECOY: 0.2,
      FRIENDLY: 0.14,
      MIMIC: 0.12,
      MINE_LAYER: 0,
      MINE: 0,
    },
    scriptedEvents: [
      { timeSec: 2, archetype: 'FRIENDLY', count: 1, bearingDeg: 110 },
      { timeSec: 7, archetype: 'STALKER', count: 2, bearingDeg: 290 },
      { timeSec: 24, archetype: 'MIMIC', count: 1, bearingDeg: 150 },
      { timeSec: 36, archetype: 'LEVIATHAN', count: 1, bearingDeg: 50 },
    ],
    bossEncounter: {
      bossId: 'SIREN_MATRIARCH',
      spawnTimeSec: 48,
      bearingDeg: 320,
    },
    completionBonus: 165,
  },
  {
    shiftNumber: 5,
    codeName: 'PRESSURE SURGE',
    durationSec: 100,
    transmissionLog: [
      'WATCH LOG 05 // ABYSSAL PLAIN — Hull struts are groaning under seismic fault tremors.',
      'Trench Drifters are laying minefields while Stalker shoals converge from opposite bearings.',
      'Use EMP Burst [E] or Rail Torpedoes [5] to punch through dense lanes.',
    ],
    threatBrief: 'Seismic fault tremors, Stalker swarms, and Trench Drifter minefields.',
    spawnIntervalSec: 4.6,
    weights: {
      STALKER: 0.4,
      LEVIATHAN: 0.2,
      DECOY: 0.14,
      FRIENDLY: 0.1,
      MIMIC: 0.08,
      MINE_LAYER: 0.08,
      MINE: 0,
    },
    scriptedEvents: [
      { timeSec: 2, archetype: 'STALKER', count: 2, bearingDeg: 0 },
      { timeSec: 16, archetype: 'MINE_LAYER', count: 1, bearingDeg: 185 },
      { timeSec: 34, archetype: 'STALKER', count: 3, bearingDeg: 90 },
      { timeSec: 52, archetype: 'FRIENDLY', count: 1, bearingDeg: 225 },
      { timeSec: 66, archetype: 'LEVIATHAN', count: 2, bearingDeg: 300 },
      { timeSec: 82, archetype: 'MIMIC', count: 1, bearingDeg: 45 },
    ],
    completionBonus: 175,
    modifiers: {
      thermoclineInterference: false,
      sweepSpeedMultiplier: 1,
      energyRegenMultiplier: 1,
      enemySpeedMultiplier: 1.1,
      seismicFaults: true,
    },
  },
  {
    shiftNumber: 6,
    codeName: 'ECHO CHAMBER',
    durationSec: 110,
    transmissionLog: [
      'WATCH LOG 06 // HYDROTHERMAL VENT — Vent acoustics are saturating the low-frequency band.',
      'Dense decoys, Sleeper Mimics, and a southern blind zone conceal Leviathan pushes.',
      'Keep Sonar Buoys deployed in blind sectors and watch capacitor reserves.',
    ],
    threatBrief: 'Southern Blind Zone, thermocline decoys, Mimics, and Leviathan vanguard pushes.',
    spawnIntervalSec: 4.2,
    weights: {
      STALKER: 0.34,
      LEVIATHAN: 0.22,
      DECOY: 0.2,
      FRIENDLY: 0.08,
      MIMIC: 0.09,
      MINE_LAYER: 0.07,
      MINE: 0,
    },
    scriptedEvents: [
      { timeSec: 3, archetype: 'DECOY', count: 2, bearingDeg: 60 },
      { timeSec: 11, archetype: 'LEVIATHAN', count: 1, bearingDeg: 175 },
      { timeSec: 28, archetype: 'MINE_LAYER', count: 1, bearingDeg: 210 },
      { timeSec: 48, archetype: 'MIMIC', count: 2, bearingDeg: 150 },
      { timeSec: 72, archetype: 'FRIENDLY', count: 1, bearingDeg: 320 },
      { timeSec: 86, archetype: 'STALKER', count: 3, bearingDeg: 10 },
    ],
    completionBonus: 205,
    modifiers: {
      thermoclineInterference: true,
      sweepSpeedMultiplier: 1,
      energyRegenMultiplier: 0.95,
      enemySpeedMultiplier: 1.05,
      blindSpot: {
        centerBearingDeg: 190,
        halfSpanDeg: 36,
        label: 'VENT PLUME BLIND ZONE',
      },
    },
  },
  {
    shiftNumber: 7,
    codeName: 'SIGNAL ZERO',
    durationSec: 120,
    transmissionLog: [
      'WATCH LOG 07 // FINAL WATCH — Rescue submersible descends at dawn if the hull holds.',
      'Omega Dredger has breached the trench wall with active cavitation deflectors.',
      'Overload its deflector with Sonar Pings or Acoustic Lures and finish it before dawn.',
    ],
    threatBrief:
      'FINAL BOSS: OMEGA DREDGER (3 Phases). Overload deflectors with Ping/Lure; survive radial charges.',
    spawnIntervalSec: 4.0,
    weights: {
      STALKER: 0.36,
      LEVIATHAN: 0.24,
      DECOY: 0.14,
      FRIENDLY: 0.08,
      MIMIC: 0.1,
      MINE_LAYER: 0.08,
      MINE: 0,
    },
    scriptedEvents: [
      { timeSec: 2, archetype: 'LEVIATHAN', count: 1, bearingDeg: 20 },
      { timeSec: 14, archetype: 'STALKER', count: 3, bearingDeg: 135 },
      { timeSec: 30, archetype: 'MINE_LAYER', count: 1, bearingDeg: 265 },
      { timeSec: 46, archetype: 'FRIENDLY', count: 1, bearingDeg: 95 },
    ],
    bossEncounter: {
      bossId: 'APEX_DREDGER',
      spawnTimeSec: 56,
      bearingDeg: 185,
    },
    completionBonus: 320,
    modifiers: {
      thermoclineInterference: false,
      sweepSpeedMultiplier: 1,
      energyRegenMultiplier: 1,
      enemySpeedMultiplier: 1,
      seismicFaults: true,
    },
  },
];

export function createEndlessWaveShift(wave: number): ShiftDefinition {
  const hasBoss = wave % 3 === 0;
  const bossId = wave % 6 === 0 ? 'APEX_DREDGER' : 'SIREN_MATRIARCH';
  const durationSec = Math.min(115, 62 + wave * 4);
  const spawnIntervalSec = Math.max(2.3, 5.2 - wave * 0.22);
  const enemySpeedMultiplier = Number(Math.min(1.48, 1.0 + (wave - 1) * 0.06).toFixed(2));
  const hasBlindSpot = wave % 2 === 0;
  const blindCenter = (wave * 73) % 360;

  return {
    shiftNumber: wave,
    codeName: `ABYSS WAVE ${String(wave).padStart(2, '0')}`,
    durationSec,
    transmissionLog: [
      `ENDLESS WATCH // DEPTH ${(4200 + wave * 180).toLocaleString()}M — Pressure rising.`,
      hasBoss
        ? `PRIORITY CONTACT: ${bossId === 'APEX_DREDGER' ? 'OMEGA DREDGER' : 'MATRIARCH SIREN'} inbound mid-wave.`
        : 'Mixed abyssal vanguard detected across multiple corridors.',
      'Complete bonus contracts for extra Salvage Credits to refit between waves.',
    ],
    threatBrief: hasBoss
      ? `Endless Wave ${wave} + Boss Encounter (${bossId}).`
      : `Endless Wave ${wave}: escalated speed (${enemySpeedMultiplier}x) & mixed threats.`,
    spawnIntervalSec,
    weights: {
      STALKER: 0.36,
      LEVIATHAN: Math.min(0.28, 0.14 + wave * 0.015),
      DECOY: 0.14,
      FRIENDLY: 0.1,
      MIMIC: Math.min(0.16, 0.06 + wave * 0.01),
      MINE_LAYER: wave >= 2 ? 0.09 : 0,
      MINE: 0,
    },
    scriptedEvents: [
      { timeSec: 2, archetype: 'STALKER', count: Math.min(4, 1 + Math.floor(wave / 2)), bearingDeg: 40 },
      { timeSec: 18, archetype: wave >= 2 ? 'MIMIC' : 'LEVIATHAN', count: 1, bearingDeg: 205 },
      ...(wave >= 2
        ? [{ timeSec: 34, archetype: 'MINE_LAYER' as const, count: 1, bearingDeg: 310 }]
        : []),
    ],
    completionBonus: 90 + wave * 25,
    bossEncounter: hasBoss
      ? {
          bossId,
          spawnTimeSec: Math.round(durationSec * 0.46),
          bearingDeg: (wave * 115) % 360,
        }
      : undefined,
    modifiers: {
      thermoclineInterference: wave % 3 === 1,
      sweepSpeedMultiplier: 1,
      energyRegenMultiplier: 1,
      enemySpeedMultiplier,
      seismicFaults: wave >= 4 && wave % 2 === 1,
      blindSpot: hasBlindSpot
        ? {
            centerBearingDeg: blindCenter,
            halfSpanDeg: 34,
            label: 'DEEP THERMAL SHADOW',
          }
        : null,
    },
    isEndless: true,
  };
}

export function generateShiftContracts(shift: ShiftDefinition): ShiftContract[] {
  const killTarget = Math.max(4, Math.min(12, Math.round(shift.durationSec / 14) + 2));
  const contracts: ShiftContract[] = [
    {
      id: 'no_friendly_fire',
      label: 'CLEAN CORRIDORS',
      description: 'Zero Friendly casualties this watch',
      rewardCredits: 45,
      completed: true,
      failed: false,
      progressText: '0 HIT',
    },
    {
      id: 'kill_quota',
      label: 'HUNTER QUOTA',
      description: `Neutralize ${killTarget}+ hostile contacts`,
      rewardCredits: 55,
      completed: false,
      failed: false,
      progressText: `0/${killTarget}`,
    },
  ];

  if (shift.shiftNumber >= 2 || shift.isEndless) {
    contracts.push({
      id: 'no_hull_breach',
      label: 'UNBROKEN HULL',
      description: 'Take zero direct Hull damage',
      rewardCredits: 65,
      completed: true,
      failed: false,
      progressText: 'INTACT',
    });
  }

  return contracts;
}
