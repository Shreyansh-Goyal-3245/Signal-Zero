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
      text: 'Unknown contacts are rising out of the basalt ridge. Between sweeps they vanish into the dark, and Sleeper Mimics and thermocline ghosts are mimicking real hulls.',
      tone: 'cyan',
      visualType: 'sonar_contact',
    },
    {
      speaker: 'WATCH COMMANDER NOTE',
      location: 'CONSOLE MANUAL · STANDBY',
      text: 'Ping every unknown diamond before you fire. Refit your tools, base turret, and special abilities between watches—or challenge nearby stations on your Wi-Fi.',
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
      text: 'Hull locks sealed and rescue crew aboard. Endless Abyss mode and full refit records remain unlocked for future deployments.',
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
    code: '01 · TRACK & PING',
    title: 'SWEEP, MIMICS & BLIND ZONES',
    actionHint: 'L-CLICK · KEY [1] · -20 ENERGY',
    description:
      'Amber (?) diamonds fade between sweeps (and faster inside Thermal Blind Zones). Ping to reveal identities—double-ping suspicious inward "Friendlies" to expose Sleeper Mimics.',
    accent: '#33ff88',
  },
  {
    code: '02 · INTERCEPT',
    title: 'DRONES, TORPEDOES & BUOYS',
    actionHint: 'R-CLICK / SPACE · KEYS [2] [4] [5]',
    description:
      'Blast confirmed red Hostiles and orange Mines with Interceptors [2]. Buy Sonar Buoys [4] to light up blind spots and Rail Torpedoes [5] to pierce whole lines of threats.',
    accent: '#ff3b3b',
  },
  {
    code: '03 · ARMORY & SPECIALS',
    title: 'TOOL, BASE & RADAR UPGRADES',
    actionHint: 'KEYS [E] EMP · [F] OVERCLOCK · [R] SEAL',
    description:
      'Spend Salvage Credits in the Armory to boost tool range, warhead damage, radar clarity, Base Shield, and your Auto Point-Defense Turret, or unlock special abilities.',
    accent: '#00e5ff',
  },
  {
    code: '04 · WI-FI RAID',
    title: 'RAID NEARBY WI-FI STATIONS',
    actionHint: 'WI-FI RAID CONSOLE · WASD + CLICK',
    description:
      'Anyone playing on the same Wi-Fi (or Sector Frequency) appears in the Wi-Fi Raid Console. Launch live raids to shoot their base with your upgraded arsenal—or defend your own!',
    accent: '#ffb000',
  },
];

export const XBOX_TUTORIAL_STEPS: TutorialStep[] = [
  {
    code: '01 · AIM & TRACK',
    title: 'ANALOG RADAR & SLEEPER MIMICS',
    actionHint: 'RS OR LS AIM · PRESS X TO PING (-20E)',
    description:
      'Steer your radar crosshair smoothly with Right Stick (or Left Stick in Watch mode). Press X anytime to fire a Sonar Ping—double-ping suspicious inward "Friendlies" to unmask Mimics.',
    accent: '#00e5ff',
  },
  {
    code: '02 · INTERCEPT & FIRE',
    title: 'TRIGGERS, QUICK TOOLS & CYCLING',
    actionHint: 'LT INTERCEPTOR · RT/A FIRE TOOL · LB/RB CYCLE',
    description:
      'Pull LT to launch an Interceptor Drone at your reticle, or pull RT / press A to fire your selected Active Tool. Tap LB or RB anytime to cycle between unlocked tools.',
    accent: '#ff3b3b',
  },
  {
    code: '03 · LURES, BUOYS & RAILGUN',
    title: 'TACTICAL GADGETS & SPECIALS',
    actionHint: 'B LURE · Y TORPEDO · D-DOWN BUOY · D-PAD SPECIALS',
    description:
      'Press B for Acoustic Lure, D-Pad Down for Sonar Buoy, and Y for Rail Torpedo. Trigger Specials instantly with D-Pad Left (EMP), D-Pad Up (Overclock), and D-Pad Right (Nanite Seal).',
    accent: '#33ff88',
  },
  {
    code: '04 · WI-FI TWIN-STICK RAID',
    title: 'TWIN-STICK SUBMARINE RAIDS',
    actionHint: 'LS STEER SUB · RS AIM · RT SHOOT · B RAID DRONE',
    description:
      'During a Wi-Fi Raid as Attacker, steer your Raider Sub with Left Stick while aiming your Rail Torpedo & Pings with Right Stick. In menus, use D-Pad/LS to move, A to select, B for back, and LB/RB for tabs.',
    accent: '#ffb000',
  },
];
