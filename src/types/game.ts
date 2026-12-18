export type GamePhase =
  | 'TITLE'
  | 'BRIEFING'
  | 'PLAYING'
  | 'PAUSED'
  | 'UPGRADE'
  | 'VICTORY'
  | 'GAME_OVER'
  | 'RAIDING';

export type BodyDataState = 'title' | 'playing' | 'paused' | 'gameover';

export type EntityArchetype =
  | 'LEVIATHAN'
  | 'STALKER'
  | 'DECOY'
  | 'FRIENDLY'
  | 'MIMIC'
  | 'MINE_LAYER'
  | 'MINE';

export type BossId = 'SIREN_MATRIARCH' | 'APEX_DREDGER';

export type BossPhase = 1 | 2 | 3;

export type BossPendingAction =
  | 'DECOY_BURST'
  | 'SONAR_SCRAMBLE'
  | 'MINION_SURGE'
  | 'RADIAL_CHARGE'
  | null;

export type AbilityMode = 'PING' | 'INTERCEPTOR' | 'LURE' | 'BUOY' | 'TORPEDO';

export type SpecialAbilityId = 'EMP_BURST' | 'OVERCLOCK' | 'NANITE_SEAL';

export type UpgradeId =
  | 'sweep_motor'
  | 'radar_clarity'
  | 'reactor_caps'
  | 'hull_reinforcement'
  | 'base_turret'
  | 'base_shield'
  | 'ping_range'
  | 'ping_power'
  | 'interceptor_damage'
  | 'interceptor_radius'
  | 'interceptor_thrusters'
  | 'lure_potency'
  | 'buoy_array'
  | 'torpedo_launcher'
  | 'emp_burst'
  | 'overclock_surge'
  | 'nanite_seal';

export type UpgradeLevels = Record<UpgradeId, number>;

export type UpgradeCategory = 'TOOLS' | 'BASE_RADAR' | 'SPECIALS';

export interface EntityBlueprint {
  archetype: EntityArchetype;
  label: string;
  classification: 'HOSTILE' | 'DECOY' | 'FRIENDLY' | 'HAZARD';
  baseSpeed: number;
  maxHp: number;
  hullDamage: number;
  salvageReward: number;
  erraticAmp: number;
  erraticFreq: number;
  color: string;
  description: string;
  counterTip: string;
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
  /** For MIMIC: number of pings received; false disguise until revealed */
  mimicPingCount?: number;
  mimicExposed?: boolean;
  /** For MINE_LAYER: timer until next mine drop */
  mineDropTimer?: number;
  /** Temporary slow from upgraded Lure or EMP stun */
  stunTimer?: number;
  slowTimer?: number;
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

export interface RailTorpedo {
  id: number;
  x: number;
  y: number;
  dirX: number;
  dirY: number;
  speed: number;
  damage: number;
  hitRadius: number;
  hitIds: number[];
  trail: TrailPoint[];
  age: number;
}

export interface AcousticLure {
  id: number;
  x: number;
  y: number;
  ttl: number;
  maxTtl: number;
  attractRadius: number;
  pulsePhase: number;
  slowPower: number;
}

export interface SonarBuoy {
  id: number;
  x: number;
  y: number;
  ttl: number;
  maxTtl: number;
  revealRadius: number;
  pulsePhase: number;
}

export interface SectorBlindSpot {
  centerBearingDeg: number;
  halfSpanDeg: number;
  label: string;
}

export interface TurretBeam {
  id: number;
  fromX: number;
  fromY: number;
  toX: number;
  toY: number;
  ttl: number;
  maxTtl: number;
  color: string;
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
  category: UpgradeCategory;
  name: string;
  shortTag: string;
  description: string;
  maxTier: number;
  costs: number[];
  effectPerTier: string;
  requiresTool?: AbilityMode;
  requiresSpecial?: SpecialAbilityId;
}

export interface ToolUnlockDefinition {
  id: AbilityMode;
  keyLabel: string;
  name: string;
  unlockCost: number;
  energyCost: number;
  cooldownSec: number;
  description: string;
  accent: string;
}

export interface SpecialAbilityDefinition {
  id: SpecialAbilityId;
  keyLabel: string;
  name: string;
  unlockCost: number;
  energyCost: number;
  cooldownSec: number;
  description: string;
  accent: string;
}

export interface EnvironmentalModifiers {
  thermoclineInterference: boolean;
  sweepSpeedMultiplier: number;
  energyRegenMultiplier: number;
  enemySpeedMultiplier: number;
  blindSpot?: SectorBlindSpot | null;
  seismicFaults?: boolean;
}

export interface ShiftWaveEvent {
  timeSec: number;
  archetype: EntityArchetype;
  count: number;
  bearingDeg?: number;
}

export interface ShiftContract {
  id: string;
  label: string;
  description: string;
  rewardCredits: number;
  completed: boolean;
  failed: boolean;
  progressText: string;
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
  isEndless?: boolean;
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
  blipDecayDurationSec: number;
  maxEnergy: number;
  energyRegenPerSec: number;
  pingRadius: number;
  pingStunSec: number;
  pingMimicOneShot: boolean;
  droneSpeed: number;
  blastRadius: number;
  interceptorDamage: number;
  lureRadius: number;
  lureDurationSec: number;
  lureSlowSec: number;
  buoyRadius: number;
  buoyDurationSec: number;
  torpedoSpeed: number;
  torpedoDamage: number;
  maxHull: number;
  maxShield: number;
  shieldRegenPerSec: number;
  turretTier: number;
  turretRange: number;
  turretDamage: number;
  turretIntervalSec: number;
  empRadius: number;
  empDamage: number;
  empStunSec: number;
  overclockDurationSec: number;
  naniteHealAmount: number;
}

export interface BestiaryStats {
  seen: number;
  killed: number;
}

export interface CareerSaveData {
  callsign?: string;
  currentShiftIndex: number;
  highestShiftReached: number;
  salvageCredits: number;
  hull: number;
  upgrades: UpgradeLevels;
  unlockedTools?: AbilityMode[];
  unlockedSpecials?: SpecialAbilityId[];
  totalKills: number;
  totalFriendliesSpared: number;
  endlessBestWave?: number;
  endlessBestKills?: number;
  raidWins?: number;
  raidDefenses?: number;
  bestiary?: Partial<Record<EntityArchetype | BossId, BestiaryStats>>;
  muted: boolean;
  pgUserId?: string | null;
  pgDisplayName?: string | null;
  pgAvatarUrl?: string | null;
}

export type AccountMode = 'local' | 'independent' | 'planet';

export interface AccountProfile {
  id: string;
  username: string;
  displayName: string;
  avatar: string;
}

export interface PgLink {
  pgUsernameKey: string;
  pgUsername: string;
  pgDisplayName: string;
  pgAvatar: string;
  verified: boolean;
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
  isEndless?: boolean;
  endlessWave?: number;
  contractsCompleted?: number;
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

// ==========================================
// WI-FI SAME-NETWORK RAID MULTIPLAYER TYPES
// ==========================================

export type PeerStatus = 'IDLE' | 'IN_WATCH' | 'RAIDING' | 'UNDER_ATTACK';

export interface WifiPeerStation {
  stationId: string;
  callsign: string;
  pgDisplayName: string | null;
  powerRating: number;
  hull: number;
  maxHull: number;
  shield: number;
  maxShield: number;
  turretTier: number;
  salvageCredits: number;
  status: PeerStatus;
  sameWifi: boolean;
}

export interface RaidProjectile {
  id: number;
  owner: 'ATTACKER' | 'DEFENDER';
  kind: 'TORPEDO' | 'INTERCEPTOR' | 'TURRET_BOLT';
  x: number;
  y: number;
  vx: number;
  vy: number;
  targetX: number;
  targetY: number;
  damage: number;
  blastRadius: number;
}

export interface RaidDrone {
  id: number;
  owner: 'ATTACKER' | 'DEFENDER';
  kind: 'RAID_STALKER' | 'SONAR_BUOY';
  x: number;
  y: number;
  vx: number;
  vy: number;
  hp: number;
  maxHp: number;
  ttl: number;
  damage: number;
}

export interface RaidWavePing {
  id: number;
  x: number;
  y: number;
  radius: number;
  maxRadius: number;
  color: string;
  alpha: number;
}

export interface RaidStateSnapshot {
  raidId: string;
  role: 'ATTACKER' | 'DEFENDER';
  timeRemaining: number;
  attackerId: string;
  attackerCallsign: string;
  defenderId: string;
  defenderCallsign: string;
  attackerSub: {
    x: number;
    y: number;
    headingDeg: number;
    hp: number;
    maxHp: number;
    shield: number;
    maxShield: number;
    energy: number;
    maxEnergy: number;
    revealedTimer: number;
    overclockTimer: number;
    cooldowns: Record<string, number>;
  };
  defenderBase: {
    hp: number;
    maxHp: number;
    shield: number;
    maxShield: number;
    energy: number;
    maxEnergy: number;
    turretTier: number;
    turretRange: number;
    shieldBrokenTimer: number;
    overclockTimer: number;
    cooldowns: Record<string, number>;
  };
  projectiles: RaidProjectile[];
  drones: RaidDrone[];
  pings: RaidWavePing[];
  events: string[];
}

export interface RaidOutcomeReport {
  raidId: string;
  winnerRole: 'ATTACKER' | 'DEFENDER';
  youWon: boolean;
  salvageDelta: number;
  opponentCallsign: string;
  reason: string;
}

export interface IncomingRaidAlert {
  raidId: string;
  attackerCallsign: string;
  attackerPower: number;
}

export interface HUDStateSnapshot {
  phase: GamePhase;
  callsign: string;
  activeCutscene: CutsceneId | null;
  tutorialOpen: boolean;
  shiftNumber: number;
  highestShiftReached: number;
  totalShifts: number;
  shiftCodeName: string;
  shiftTimeRemaining: number;
  shiftDuration: number;
  isBossOvertime: boolean;
  isCustomScenario: boolean;
  isEndless: boolean;
  endlessWave: number;
  activeModifiers: EnvironmentalModifiers;
  contracts: ShiftContract[];
  activeBoss: BossHUDInfo | null;
  hull: number;
  maxHull: number;
  hullGhost: number;
  shield: number;
  maxShield: number;
  energy: number;
  maxEnergy: number;
  energyRegen: number;
  overclockRemaining: number;
  subsystemGlitch: boolean;
  salvageCredits: number;
  shiftSalvageEarned: number;
  shiftKills: number;
  activeAbility: AbilityMode;
  unlockedTools: AbilityMode[];
  unlockedSpecials: SpecialAbilityId[];
  cooldowns: Record<AbilityMode, number>;
  maxCooldowns: Record<AbilityMode, number>;
  specialCooldowns: Record<SpecialAbilityId, number>;
  maxSpecialCooldowns: Record<SpecialAbilityId, number>;
  upgrades: UpgradeLevels;
  muted: boolean;
  cursor: CursorTelemetry;
  logs: LogEntry[];
  activeContactsCount: number;
  endSnapshot: EndRunSnapshot | null;
  hasSavedCareer: boolean;
  bestiary: Record<string, BestiaryStats>;
  endlessBestWave: number;
  endlessBestKills: number;
  raidWins: number;
  raidDefenses: number;
  // Controller / input mode telemetry
  inputMode: 'MOUSE_KB' | 'GAMEPAD';
  gamepadConnected: boolean;
  gamepadName: string | null;
  // Wi-Fi Raid networking
  wifiConnected: boolean;
  wifiNetworkTag: string;
  sectorFreq: string;
  wifiPeers: WifiPeerStation[];
  activeRaid: RaidStateSnapshot | null;
  incomingRaidAlert: IncomingRaidAlert | null;
  lastRaidOutcome: RaidOutcomeReport | null;
  // Planet Games integration (optional, embedded deployment)
  pgUserId: string | null;
  pgDisplayName: string | null;
  pgAvatarUrl: string | null;
  pgReturnUrl: string | null;
  pgSessionToken: string | null;
  // Planet Games / Signal Zero account integration
  accountMode: AccountMode;
  account: AccountProfile | null;
  pgLink: PgLink | null;
  accountConfigured: boolean;
}
