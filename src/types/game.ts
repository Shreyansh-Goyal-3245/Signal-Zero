export type GamePhase =
  | 'TITLE'
  | 'BRIEFING'
  | 'PLAYING'
  | 'PAUSED'
  | 'UPGRADE'
  | 'VICTORY'
  | 'GAME_OVER';

export type BodyDataState = 'title' | 'playing' | 'paused' | 'gameover';

export type EntityArchetype =
  | 'LEVIATHAN'
  | 'STALKER'
  | 'DECOY'
  | 'FRIENDLY';

export type BossId = 'SIREN_MATRIARCH' | 'APEX_DREDGER';

export type BossPhase = 1 | 2 | 3;

export type BossPendingAction =
  | 'DECOY_BURST'
  | 'SONAR_SCRAMBLE'
  | 'MINION_SURGE'
  | 'RADIAL_CHARGE'
  | null;

export type AbilityMode = 'PING' | 'INTERCEPTOR' | 'LURE';

export type UpgradeId =
  | 'sweep_motor'
  | 'reactor_caps'
  | 'interceptor_thrusters'
  | 'hull_reinforcement';

export type UpgradeLevels = Record<UpgradeId, number>;

export interface EntityBlueprint {
  archetype: EntityArchetype;
  label: string;
  classification: 'HOSTILE' | 'DECOY' | 'FRIENDLY';
  baseSpeed: number;
  maxHp: number;
  hullDamage: number;
  salvageReward: number;
  erraticAmp: number;
  erraticFreq: number;
  color: string;
  description: string;
}

export interface BossBlueprint {
  bossId: BossId;
  name: string;
  title: string;
  maxHp: number;
  phaseThresholds: [number, number];
  baseSpeed: number;
  hullDamage: number;
  salvageReward: number;
  counterMeasureHint: string;
  color: string;
}

export interface TrailPoint {
  x: number;
  y: number;
  alpha: number;
}

export interface RadarBlip {
  id: number;
  archetype: EntityArchetype;
  x: number;
  y: number;
  vx: number;
  vy: number;
  hp: number;
  maxHp: number;
  alpha: number;
  timeSinceRevealed: number;
  identified: boolean;
  pingBoostTimer: number;
  hitFlashTimer: number;
  phaseOffset: number;
  age: number;
  headingDeg: number;
  chordTargetX: number;
  chordTargetY: number;
  telegraphTimer: number;
  telegraphPlayed: boolean;
  dying: boolean;
  dyingTimer: number;
  trail: TrailPoint[];
}

export interface BossEntity {
  id: number;
  bossId: BossId;
  name: string;
  title: string;
  x: number;
  y: number;
  vx: number;
  vy: number;
  headingDeg: number;
  hp: number;
  maxHp: number;
  phase: BossPhase;
  phaseThresholds: [number, number];
  alpha: number;
  timeSinceRevealed: number;
  identified: boolean;
  shielded: boolean;
  shieldTimer: number;
  stunTimer: number;
  actionTimer: number;
  telegraphTimer: number;
  pendingAction: BossPendingAction;
  orbitDirection: 1 | -1;
  hitFlashTimer: number;
  age: number;
  dying: boolean;
  dyingTimer: number;
  trail: TrailPoint[];
}

export interface SonarWave {
  id: number;
  x: number;
  y: number;
  radius: number;
  maxRadius: number;
  alpha: number;
  color: string;
}

export interface InterceptorDrone {
  id: number;
  x: number;
  y: number;
  startX: number;
  startY: number;
  targetX: number;
  targetY: number;
  speed: number;
  blastRadius: number;
  damage: number;
  trail: TrailPoint[];
}

export interface AcousticLure {
  id: number;
  x: number;
  y: number;
  ttl: number;
  maxTtl: number;
  attractRadius: number;
  pulsePhase: number;
}

export interface FloatingCallout {
  id: number;
  x: number;
  y: number;
  text: string;
  color: string;
  ttl: number;
  maxTtl: number;
}

export interface PooledParticle {
  active: boolean;
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  size: number;
  color: string;
}

export interface LogEntry {
  id: number;
  timestamp: string;
  text: string;
  severity: 'info' | 'warn' | 'danger' | 'success';
}

export interface UpgradeDefinition {
  id: UpgradeId;
  name: string;
  shortTag: string;
  description: string;
  maxTier: number;
  costs: number[];
  effectPerTier: string;
}

export interface EnvironmentalModifiers {
  thermoclineInterference: boolean;
  sweepSpeedMultiplier: number;
  energyRegenMultiplier: number;
  enemySpeedMultiplier: number;
}

export interface ShiftWaveEvent {
  timeSec: number;
  archetype: EntityArchetype;
  count: number;
  bearingDeg?: number;
}

export interface ShiftDefinition {
  shiftNumber: number;
  codeName: string;
  durationSec: number;
  transmissionLog: [string, string, string];
  threatBrief: string;
  spawnIntervalSec: number;
  weights: Record<EntityArchetype, number>;
  scriptedEvents: ShiftWaveEvent[];
  completionBonus: number;
  bossEncounter?: {
    bossId: BossId;
    spawnTimeSec: number;
    bearingDeg?: number;
  };
  modifiers?: EnvironmentalModifiers;
  isCustom?: boolean;
}

export interface CustomScenarioConfig {
  id: string;
  codeName: string;
  durationSec: number;
  spawnIntervalSec: number;
  weights: Record<EntityArchetype, number>;
  scriptedEvents: ShiftWaveEvent[];
  bossId: BossId | 'NONE';
  bossSpawnTimeSec: number;
  modifiers: EnvironmentalModifiers;
  notes: string;
}

export interface StationStats {
  sweepSpeedDegPerSec: number;
  maxEnergy: number;
  energyRegenPerSec: number;
  droneSpeed: number;
  blastRadius: number;
  interceptorDamage: number;
  maxHull: number;
}

export interface CareerSaveData {
  currentShiftIndex: number;
  highestShiftReached: number;
  salvageCredits: number;
  hull: number;
  upgrades: UpgradeLevels;
  totalKills: number;
  totalFriendliesSpared: number;
  muted: boolean;
}

export interface EndRunSnapshot {
  outcome: 'VICTORY' | 'GAME_OVER';
  shiftReached: number;
  totalShifts: number;
  salvageEarned: number;
  hostilesNeutralized: number;
  friendliesSpared: number;
  hullRemaining: number;
  maxHull: number;
  isCustomScenario?: boolean;
}

export interface CursorTelemetry {
  active: boolean;
  x: number;
  y: number;
  bearingDeg: number;
  rangeKm: number;
}

export interface BossHUDInfo {
  bossId: BossId;
  name: string;
  title: string;
  hp: number;
  maxHp: number;
  phase: BossPhase;
  phaseThresholds: [number, number];
  shielded: boolean;
  telegraphActive: boolean;
  pendingAction: BossPendingAction;
  counterMeasureHint: string;
}

export type CutsceneId = 'prologue' | 'boss_siren' | 'boss_dredger' | 'dawn_victory';

export interface HUDStateSnapshot {
  phase: GamePhase;
  activeCutscene: CutsceneId | null;
  tutorialOpen: boolean;
  shiftNumber: number;
  totalShifts: number;
  shiftCodeName: string;
  shiftTimeRemaining: number;
  shiftDuration: number;
  isBossOvertime: boolean;
  isCustomScenario: boolean;
  activeModifiers: EnvironmentalModifiers;
  activeBoss: BossHUDInfo | null;
  hull: number;
  maxHull: number;
  hullGhost: number;
  energy: number;
  maxEnergy: number;
  energyRegen: number;
  salvageCredits: number;
  shiftSalvageEarned: number;
  shiftKills: number;
  activeAbility: AbilityMode;
  cooldowns: {
    PING: number;
    INTERCEPTOR: number;
    LURE: number;
  };
  maxCooldowns: {
    PING: number;
    INTERCEPTOR: number;
    LURE: number;
  };
  upgrades: UpgradeLevels;
  muted: boolean;
  cursor: CursorTelemetry;
  logs: LogEntry[];
  activeContactsCount: number;
  endSnapshot: EndRunSnapshot | null;
  hasSavedCareer: boolean;
}
