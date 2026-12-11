export interface CutsceneBeat {
  speaker: string;
  location: string;
  text: string;
  tone: 'green' | 'amber' | 'crimson' | 'cyan';
  visualType: 'trench_comms' | 'sonar_contact' | 'defense_console' | 'boss_siren' | 'boss_dredger' | 'dawn_rescue';
}

export interface CutsceneSequence {
  id: string;
  title: string;
  beats: CutsceneBeat[];
}

export const PROLOGUE_CUTSCENE: CutsceneSequence = {
  id: 'prologue',
  title: 'TRANSMISSION // STATION ABYSS-09',
  beats: [
    {
      speaker: 'SURFACE RELAY [DISCONNECTED]',
      location: 'DEPTH 4,200M · 00:04 HRS',
      text: 'The surface tether snapped ten minutes ago during the trench quake. All automated buoys along the northern shelf have gone dark—you are alone on watch until dawn.',
      tone: 'amber',
      visualType: 'trench_comms',
    },
    {
      speaker: 'HYDROPHONE ARRAY',
      location: 'SECTOR NORTH · PASSIVE SWEEP',
      text: 'Unknown contacts are rising out of the basalt ridge. Between sweeps they vanish into the dark, and thermocline ghosts are mimicking real hulls.',
      tone: 'cyan',
      visualType: 'sonar_contact',
    },
    {
      speaker: 'WATCH COMMANDER NOTE',
      location: 'CONSOLE MANUAL · STANDBY',
      text: 'Ping every unknown diamond before you fire. Spare the supply sleds crossing the corridor, hold the hull together for seven shifts, and survive until rescue arrives.',
      tone: 'green',
      visualType: 'defense_console',
    },
  ],
};

export const SIREN_CUTSCENE: CutsceneSequence = {
  id: 'boss_siren',
  title: 'PRIORITY ALERT // SIREN SIGNATURE',
  beats: [
    {
      speaker: 'ACOUSTIC ANALYZER',
      location: 'NIGHT 04 · MID-TRENCH',
      text: 'A harmonic resonance is drowning out the passive hydrophones. A Matriarch Siren has entered the sector, surrounded by false echo decoys.',
      tone: 'crimson',
      visualType: 'boss_siren',
    },
    {
      speaker: 'TACTICAL COUNTER-MEASURE',
      location: 'WEAPONS ADVISORY',
      text: 'Its acoustic cloak will deflect interceptor drones. Shatter the shield with an Active Sonar Ping [1], or deploy an Acoustic Lure [Q] to pull it off-orbit.',
      tone: 'cyan',
      visualType: 'boss_siren',
    },
  ],
};

export const DREDGER_CUTSCENE: CutsceneSequence = {
  id: 'boss_dredger',
  title: 'SIGNAL ZERO // OMEGA DREDGER',
  beats: [
    {
      speaker: 'SEISMIC WARNING',
      location: 'NIGHT 07 · FINAL WATCH',
      text: 'The trench wall just buckled. The Omega Dredger—an armored abyssal titan—is surfacing directly toward Station Abyss-09 with cavitation deflectors online.',
      tone: 'crimson',
      visualType: 'boss_dredger',
    },
    {
      speaker: 'RESCUE SUBMERSIBLE',
      location: 'DESCENT ETA: DAWN',
      text: 'Overload its deflector with Sonar Pings or Acoustic Lures, watch for its radial charge telegraph, and bring it down before dawn relief can dock.',
      tone: 'amber',
      visualType: 'boss_dredger',
    },
  ],
};

export const DAWN_VICTORY_CUTSCENE: CutsceneSequence = {
  id: 'dawn_victory',
  title: 'DAWN RELIEF // SIGNAL RESTORED',
  beats: [
    {
      speaker: 'RESCUE VESSEL HELIOS-4',
      location: 'DEPTH 4,200M · 06:00 HRS',
      text: 'We have your beacon on visual, Abyss-09. The Omega Dredger signature has flatlined and the trench floor is quiet.',
      tone: 'green',
      visualType: 'dawn_rescue',
    },
    {
      speaker: 'STATION LOG ARCHIVE',
      location: 'WATCH COMPLETE',
      text: 'Hull locks sealed and rescue crew aboard. All seven night watches survived—logging final salvage and combat telemetry now.',
      tone: 'cyan',
      visualType: 'dawn_rescue',
    },
  ],
};

export interface TutorialStep {
  code: string;
  title: string;
  actionHint: string;
  description: string;
  accent: string;
}

export const TUTORIAL_STEPS: TutorialStep[] = [
  {
    code: '01 · TRACK',
    title: 'SWEEP & PERSISTENCE',
    actionHint: 'WATCH THE GREEN SWEEP BEAM',
    description:
      'Contacts only flash bright when the rotating sonar beam crosses them, then fade to dim ghosts over 3.5 seconds. Track their heading mentally between sweeps.',
    accent: '#33ff88',
  },
  {
    code: '02 · IDENTIFY',
    title: 'ACTIVE SONAR PING',
    actionHint: 'LEFT-CLICK RADAR  ·  KEY [1]  ·  -20 ENERGY',
    description:
      'Amber (?) diamonds can be Hostiles, harmless Echo Decoys (which fizzle at the inner 25% ring), or Friendly pods. Ping first to reveal true identities!',
    accent: '#00e5ff',
  },
  {
    code: '03 · DESTROY',
    title: 'INTERCEPTOR DRONES',
    actionHint: 'RIGHT-CLICK OR SPACE  ·  KEY [2]  ·  -35 ENERGY',
    description:
      'Launch guided blast drones at confirmed red Hostiles. Stalkers die in 1 hit; heavy Leviathans take 2 hits (or Tier 2+ warheads). Never hit green Friendlies!',
    accent: '#ff3b3b',
  },
  {
    code: '04 · COUNTER',
    title: 'ACOUSTIC LURES & BOSSES',
    actionHint: 'PRESS [Q] OR KEY [3]  ·  -30 ENERGY',
    description:
      'Drop Acoustic Lures to pull fast Stalkers away from your station. In Boss fights (Shifts 4 & 7), use Sonar Ping or Lures to shatter Boss shields before firing.',
    accent: '#ffb000',
  },
];
