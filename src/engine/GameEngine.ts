import { SoundEngine } from '../audio/SoundEngine';
import { BOSS_BLUEPRINTS } from '../data/bosses';
import {
  CYAN_PULSE,
  ENTITY_BLUEPRINTS,
  HAZARD_ORANGE,
  HOSTILE_CRIMSON,
  MIMIC_VIOLET,
  PHOSPHOR_GREEN,
  UNKNOWN_COLOR,
} from '../data/entities';
import {
  createEndlessWaveShift,
  generateShiftContracts,
  SHIFTS,
} from '../data/shifts';
import {
  computeStationStats,
  DEFAULT_UNLOCKED_SPECIALS,
  DEFAULT_UNLOCKED_TOOLS,
  DEFAULT_UPGRADES,
  getNextUpgradeCost,
  SPECIAL_ABILITY_CATALOG,
  TOOL_UNLOCK_CATALOG,
} from '../data/upgrades';
import { RaidClient } from '../network/RaidClient';
import { DEFAULT_MODIFIERS, scenarioToShiftDefinition } from '../ui/ScenarioManager';
import type {
  AbilityMode,
  AcousticLure,
  BestiaryStats,
  BodyDataState,
  BossEntity,
  CareerSaveData,
  CursorTelemetry,
  CustomScenarioConfig,
  CutsceneId,
  AccountMode,
  AccountProfile,
  EndRunSnapshot,
  EntityArchetype,
  EnvironmentalModifiers,
  FloatingCallout,
  GamePhase,
  HUDStateSnapshot,
  IncomingRaidAlert,
  InterceptorDrone,
  LogEntry,
  PooledParticle,
  RadarBlip,
  RaidOutcomeReport,
  RaidStateSnapshot,
  RailTorpedo,
  ShiftContract,
  ShiftDefinition,
  SonarBuoy,
  SonarWave,
  SpecialAbilityId,
  TurretBeam,
  UpgradeId,
  UpgradeLevels,
  PgLink,
  WifiPeerStation,
} from '../types/game';
import { accountService, mergeCareerSaves } from '../auth/AccountService';
import { supabaseRpc } from '../auth/supabaseRpc';
import { cycleWrappedIndex } from './gamepadMath';
import { InputHandler } from './InputHandler';
import {
  ABILITY_COOLDOWNS,
  ABILITY_COSTS,
  applySonarPing,
  cartesianToBearingDeg,
  createBlip,
  createBossEntity,
  didSweepCrossAngle,
  disruptBossWithLure,
  disruptBossWithPing,
  evaluateBlastHits,
  evaluateBossBlastHit,
  evaluateEmpShockwave,
  normalizeDeg,
  RADAR_MAX_KM,
  SPECIAL_COOLDOWNS,
  SPECIAL_COSTS,
  stepBlipMotion,
  stepBossEntity,
  stepRailTorpedo,
} from './radarMath';
import { RadarRenderer } from './RadarRenderer';

const STORAGE_KEY = 'signal_zero_career_v1';
const PARTICLE_POOL_SIZE = 220;
const MAX_LOGS = 50;

export class GameEngine {
  private canvas: HTMLCanvasElement;
  private renderer: RadarRenderer;
  private sound: SoundEngine;
  private input: InputHandler;
  private resizeObserver: ResizeObserver;
  private onSnapshot: (snap: HUDStateSnapshot) => void;
  private raidClient: RaidClient;

  private rafId: number | null = null;
  private lastTimestamp = 0;
  private lastRenderTimestamp = 0;
  private uiEmitTimer = 0;

  // Career & progression state
  private callsign = 'ABYSS-09';
  private phase: GamePhase = 'TITLE';
  private currentShiftIndex = 0;
  private highestShiftReached = 0;
  private salvageCredits = 0;
  private upgrades: UpgradeLevels = { ...DEFAULT_UPGRADES };
  private unlockedTools: AbilityMode[] = [...DEFAULT_UNLOCKED_TOOLS];
  private unlockedSpecials: SpecialAbilityId[] = [...DEFAULT_UNLOCKED_SPECIALS];
  private totalKills = 0;
  private totalFriendliesSpared = 0;
  private endlessBestWave = 0;
  private endlessBestKills = 0;
  private raidWins = 0;
  private raidDefenses = 0;
  private bestiary: Record<string, BestiaryStats> = {};
  private hasSavedCareer = false;
  // Planet Games integration (optional embedded deployment)
  private pgUserId: string | null = null;
  private pgDisplayName: string | null = null;
  private pgAvatarUrl: string | null = null;
  private pgReturnUrl: string | null = null;
  private pgSessionToken: string | null = null;
  private pgAutostart = false;
  private accountUnsubscribe: (() => void) | null = null;
  private remoteSaveTimer: number | null = null;
  private customShiftOverride: ShiftDefinition | null = null;
  private endlessMode = false;
  private endlessWave = 0;

  // Shift-local state
  private hull = 100;
  private hullGhost = 100;
  private shield = 0;
  private energy = 100;
  private shiftTimeRemaining = 75;
  private shiftElapsed = 0;
  private spawnTimer = 0;
  private thermoclineTimer = 11;
  private seismicTimer = 16;
  private turretCooldown = 0;
  private overclockRemaining = 0;
  private triggeredScripted = new Set<number>();
  private bossSpawned = false;
  private isBossOvertime = false;
  private shiftSalvageEarned = 0;
  private shiftKills = 0;
  private shiftFriendlyHits = 0;
  private shiftHullDamageTaken = 0;
  private contracts: ShiftContract[] = [];
  private endSnapshot: EndRunSnapshot | null = null;
  private defeatBeatTimer = 0;
  private activeCutscene: CutsceneId | null = null;
  private tutorialOpen = false;
  private seenPrologue = false;

  // Simulation entities
  private nextId = 1;
  private sweepDeg = 0;
  private blips: RadarBlip[] = [];
  private boss: BossEntity | null = null;
  private sonarWaves: SonarWave[] = [];
  private drones: InterceptorDrone[] = [];
  private torpedoes: RailTorpedo[] = [];
  private lures: AcousticLure[] = [];
  private buoys: SonarBuoy[] = [];
  private turretBeams: TurretBeam[] = [];
  private callouts: FloatingCallout[] = [];
  private particles: PooledParticle[] = [];
  private particleCursor = 0;
  private logs: LogEntry[] = [];

  // Ability & feel state
  private activeAbility: AbilityMode = 'PING';
  private cooldowns: Record<AbilityMode, number> = {
    PING: 0,
    INTERCEPTOR: 0,
    LURE: 0,
    BUOY: 0,
    TORPEDO: 0,
  };
  private specialCooldowns: Record<SpecialAbilityId, number> = {
    EMP_BURST: 0,
    OVERCLOCK: 0,
    NANITE_SEAL: 0,
  };
  private hitstopTimer = 0;
  private shakeTrauma = 0;
  private hullFlashAlpha = 0;
  private trailSampleTimer = 0;
  private lowEnergyWarned = false;

  // Wi-Fi Raid networking state
  private wifiConnected = false;
  private wifiNetworkTag = 'CONNECTING';
  private sectorFreq = 'AUTO';
  private wifiPeers: WifiPeerStation[] = [];
  private activeRaid: RaidStateSnapshot | null = null;
  private prevRaidState: RaidStateSnapshot | null = null;
  private raidUiEmitTimer = 0;
  private incomingRaidAlert: IncomingRaidAlert | null = null;
  private pendingIncomingRaidState: RaidStateSnapshot | null = null;
  private lastRaidOutcome: RaidOutcomeReport | null = null;
  private preRaidPhase: GamePhase = 'TITLE';
  private subModalOpen = false;
  private inputMode: 'MOUSE_KB' | 'GAMEPAD' = 'MOUSE_KB';
  private gamepadConnected = false;
  private gamepadName: string | null = null;

  private cursor: CursorTelemetry = {
    active: false,
    x: 0,
    y: -0.45,
    bearingDeg: 0,
    rangeKm: 2.25,
  };

  constructor(
    canvas: HTMLCanvasElement,
    container: HTMLElement,
    onSnapshot: (snap: HUDStateSnapshot) => void
  ) {
    this.canvas = canvas;
    this.onSnapshot = onSnapshot;
    this.renderer = new RadarRenderer(canvas);
    this.sound = new SoundEngine(false);

    for (let i = 0; i < PARTICLE_POOL_SIZE; i++) {
      this.particles.push({
        active: false,
        x: 0,
        y: 0,
        vx: 0,
        vy: 0,
        life: 0,
        maxLife: 1,
        size: 2,
        color: PHOSPHOR_GREEN,
      });
    }

    this.loadCareer();
    this.parsePlanetGamesParams();
    this.accountUnsubscribe = accountService.subscribe(() => this.emitSnapshot());
    void accountService.init().then(() => this.syncAccountOnStartup());
    this.seedIdleDemoBlips();

    this.raidClient = new RaidClient({
      onConnectionChange: (connected, wifiNetworkTag, sectorFreq) => {
        this.wifiConnected = connected;
        this.wifiNetworkTag = wifiNetworkTag;
        this.sectorFreq = sectorFreq;
        if (connected) this.syncStationWithServer();
        this.emitSnapshot();
      },
      onPeersUpdate: (peers, wifiNetworkTag, sectorFreq) => {
        this.wifiPeers = peers;
        this.wifiNetworkTag = wifiNetworkTag;
        this.sectorFreq = sectorFreq;
        this.emitSnapshot();
      },
      onRaidStarted: (state) => {
        this.sound.unlock();
        // Stealth raid: the defender gets no alarm and no log line — they
        // are put on defense duty without being told who (or that anyone)
        // is attacking. Only the attacker gets the engagement feedback.
        const isDefender = state.role === 'DEFENDER';
        if (!isDefender) this.sound.playAlarm(true);
        this.preRaidPhase = this.phase === 'RAIDING' ? 'TITLE' : this.phase;
        this.prevRaidState = null;
        this.activeRaid = state;
        this.incomingRaidAlert = null;
        this.pendingIncomingRaidState = null;
        this.lastRaidOutcome = null;
        if (!isDefender) {
          this.pushLog(`WI-FI RAID ENGAGED VS ${state.defenderCallsign}`, 'warn');
        }
        this.setPhase('RAIDING');
        this.emitSnapshot();
      },
      onIncomingRaid: (alert, state) => {
        this.sound.playAlarm(true);
        this.incomingRaidAlert = alert;
        this.pendingIncomingRaidState = state;
        this.pushLog(`ALERT: WI-FI RAID INCOMING FROM ${alert.attackerCallsign}!`, 'danger');
        this.emitSnapshot();
      },
      onRaidState: (state) => {
        if (this.pendingIncomingRaidState && this.incomingRaidAlert) {
          this.pendingIncomingRaidState = state;
        }
        if (this.phase === 'RAIDING') {
          const urgentChange = this.handleRaidStateEffects(state);
          this.activeRaid = state;
          if (urgentChange || this.raidUiEmitTimer <= 0) {
            this.raidUiEmitTimer = 0.08;
            this.emitSnapshot();
          }
        }
      },
      onRaidEnded: (report) => {
        this.activeRaid = null;
        this.prevRaidState = null;
        this.incomingRaidAlert = null;
        this.pendingIncomingRaidState = null;
        this.lastRaidOutcome = report;
        this.salvageCredits = Math.max(0, this.salvageCredits + report.salvageDelta);
        if (report.youWon) {
          if (report.winnerRole === 'ATTACKER') this.raidWins += 1;
          else this.raidDefenses += 1;
          this.sound.playShiftClear();
        } else {
          this.sound.playDetonation(true);
        }
        this.saveCareer();
        if (this.phase === 'RAIDING') {
          const fallback =
            this.preRaidPhase === 'PLAYING' || this.preRaidPhase === 'RAIDING'
              ? 'TITLE'
              : this.preRaidPhase;
          this.setPhase(fallback);
          if (fallback === 'TITLE') this.seedIdleDemoBlips();
        }
        this.syncStationWithServer();
        this.emitSnapshot();
      },
      onRaidError: (message) => {
        this.pushLog(`WI-FI RAID ERROR: ${message}`, 'warn');
        this.emitSnapshot();
      },
    });

    this.input = new InputHandler(canvas, {
      getPhase: () => this.phase,
      getRaidRole: () => (this.phase === 'RAIDING' ? this.activeRaid?.role ?? null : null),
      isCombatBlocked: () =>
        this.activeCutscene !== null ||
        this.tutorialOpen ||
        this.subModalOpen ||
        this.lastRaidOutcome !== null,
      isSubModalOpen: () => this.subModalOpen || this.lastRaidOutcome !== null,
      getMetrics: () => this.renderer.getMetrics(),
      onCursorMove: (telemetry) => {
        this.cursor = telemetry;
      },
      onPrimaryRadarAction: (x, y) => {
        if (this.activeAbility === 'PING') {
          this.triggerSonarPing(x, y);
        } else if (this.activeAbility === 'INTERCEPTOR') {
          this.launchInterceptor(x, y);
        } else if (this.activeAbility === 'LURE') {
          this.deployAcousticLure(x, y);
        } else if (this.activeAbility === 'BUOY') {
          this.deploySonarBuoy(x, y);
        } else if (this.activeAbility === 'TORPEDO') {
          this.fireRailTorpedo(x, y);
        }
      },
      onQuickSonarPing: (x, y) => this.triggerSonarPing(x, y),
      onFireInterceptor: (x, y) => this.launchInterceptor(x, y),
      onDeployLure: (x, y) => this.deployAcousticLure(x, y),
      onQuickBuoy: (x, y) => this.deploySonarBuoy(x, y),
      onQuickHeavyTool: (x, y) => this.triggerQuickHeavyTool(x, y),
      onSelectAbility: (mode) => this.setAbilityMode(mode),
      onCycleAbility: (dir) => this.cycleAbility(dir),
      onTriggerSpecial: (id) => this.triggerSpecialAbility(id),
      onRaidMove: (dx, dy) => {
        if (this.phase === 'RAIDING') {
          this.raidClient.sendMove(dx, dy);
        }
      },
      onTogglePause: () => {
        if (this.activeCutscene !== null || this.tutorialOpen || this.subModalOpen) return;
        this.togglePause();
      },
      onToggleTutorial: () => {
        if (this.activeCutscene !== null || this.subModalOpen || this.lastRaidOutcome !== null) return;
        this.setTutorialOpen(!this.tutorialOpen);
      },
      onToggleMute: () => this.toggleMute(),
      onStartOrConfirm: () => {
        if (this.activeCutscene !== null || this.tutorialOpen || this.subModalOpen) return;
        if (this.phase === 'TITLE') {
          this.startFromTitle();
        } else if (this.phase === 'BRIEFING') {
          this.beginShift();
        }
      },
      onInputStateChange: (state) => {
        const changed =
          this.inputMode !== state.inputMode ||
          this.gamepadConnected !== state.gamepadConnected ||
          this.gamepadName !== state.gamepadName;
        this.inputMode = state.inputMode;
        this.gamepadConnected = state.gamepadConnected;
        this.gamepadName = state.gamepadName;
        if (changed) {
          this.emitSnapshot();
        }
      },
    });

    this.resizeObserver = new ResizeObserver((entries) => {
      for (const entry of entries) {
        const { width, height } = entry.contentRect;
        if (width > 0 && height > 0) {
          this.renderer.resize(width, height);
        }
      }
    });
    this.resizeObserver.observe(container);

    if (
      typeof window !== 'undefined' &&
      (window.location.search.includes('autostart=1') || this.pgAutostart)
    ) {
      this.beginShift(false);
    } else {
      this.setPhase('TITLE');
    }

    this.startLoop();
  }

  public dispose(): void {
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
    if (this.remoteSaveTimer !== null) {
      window.clearTimeout(this.remoteSaveTimer);
      this.remoteSaveTimer = null;
    }
    if (this.accountUnsubscribe) {
      this.accountUnsubscribe();
      this.accountUnsubscribe = null;
    }
    this.raidClient.dispose();
    this.sound.stopAmbient();
    this.input.dispose();
    this.resizeObserver.disconnect();
  }

  // ==============================
  // WI-FI RAID ACTIONS
  // ==============================
  public setCallsign(name: string): void {
    const cleaned = name
      .toUpperCase()
      .replace(/[^A-Z0-9\- ]/g, '')
      .trim()
      .slice(0, 16);
    this.callsign = cleaned || 'ABYSS-09';
    this.saveCareer();
    this.syncStationWithServer();
    this.emitSnapshot();
  }

  public setSectorFreq(freq: string): void {
    const cleaned = freq
      .toUpperCase()
      .replace(/[^A-Z0-9\-]/g, '')
      .trim()
      .slice(0, 14);
    this.sectorFreq = cleaned || 'AUTO';
    this.syncStationWithServer();
    this.emitSnapshot();
  }

  public launchWifiRaid(targetStationId: string): void {
    this.sound.unlock();
    this.sound.playUiClick(1.25);
    this.raidClient.launchRaid(targetStationId);
  }

  public acceptIncomingRaid(): void {
    if (!this.pendingIncomingRaidState) return;
    this.sound.unlock();
    this.sound.playAlarm(true);
    this.preRaidPhase = this.phase === 'RAIDING' ? 'TITLE' : this.phase;
    this.prevRaidState = null;
    this.activeRaid = this.pendingIncomingRaidState;
    this.incomingRaidAlert = null;
    this.pendingIncomingRaidState = null;
    this.pushLog('BATTLE STATIONS MANNED — ENGAGING RAIDER!', 'warn');
    this.raidClient.acceptRaid();
    this.setPhase('RAIDING');
    this.emitSnapshot();
  }

  public dismissIncomingRaidAlert(): void {
    this.incomingRaidAlert = null;
    this.emitSnapshot();
  }

  public retreatRaid(): void {
    this.raidClient.retreatRaid();
  }

  public dismissRaidOutcome(): void {
    this.lastRaidOutcome = null;
    this.emitSnapshot();
  }

  private syncStationWithServer(): void {
    this.raidClient.syncStation({
      callsign: this.callsign,
      sectorFreq: this.sectorFreq,
      upgrades: this.upgrades,
      unlockedTools: this.unlockedTools,
      unlockedSpecials: this.unlockedSpecials,
      salvageCredits: this.salvageCredits,
      inWatch: this.phase === 'PLAYING',
      pgUserId: this.pgUserId,
      pgDisplayName: this.pgDisplayName,
      pgAvatarUrl: this.pgAvatarUrl,
    });
  }

  private parsePlanetGamesParams(): void {
    if (typeof window === 'undefined') return;
    const params = new URLSearchParams(window.location.search);
    const session = params.get('pg_session');
    if (session) {
      this.pgSessionToken = session;
      // Expect a JSON payload: {"userId":"...","displayName":"...","avatarUrl":"..."}
      try {
        const decoded = JSON.parse(decodeURIComponent(session));
        if (typeof decoded.userId === 'string') this.pgUserId = decoded.userId;
        if (typeof decoded.displayName === 'string') this.pgDisplayName = decoded.displayName;
        if (typeof decoded.avatarUrl === 'string') this.pgAvatarUrl = decoded.avatarUrl;
      } catch {
        // Opaque token: store as-is; Worker validates via JWKS.
        this.pgUserId = session.slice(0, 64);
      }
    }
    const returnUrl = params.get('pg_return_url');
    if (returnUrl) this.pgReturnUrl = returnUrl;
    if (params.get('pg_autostart') === '1') this.pgAutostart = true;
  }

  // ==============================
  // CAMPAIGN, ENDLESS & FLOW
  // ==============================
  public startFromTitle(): void {
    this.sound.unlock();
    this.sound.playUiClick(1.1);
    this.customShiftOverride = null;
    this.endlessMode = false;
    if (document.activeElement instanceof HTMLElement) {
      document.activeElement.blur();
    }
    if (this.currentShiftIndex === 0 && !this.seenPrologue) {
      this.seenPrologue = true;
      this.activeCutscene = 'prologue';
      this.setPhase('BRIEFING');
      this.emitSnapshot();
      return;
    }
    this.setPhase('BRIEFING');
    this.emitSnapshot();
  }

  public startEndlessMode(): void {
    this.sound.unlock();
    this.sound.playUiClick(1.2);
    this.customShiftOverride = null;
    this.endlessMode = true;
    this.endlessWave = 1;
    const stats = computeStationStats(this.upgrades);
    this.hull = stats.maxHull;
    this.hullGhost = stats.maxHull;
    this.setPhase('BRIEFING');
    this.emitSnapshot();
  }

  public startCampaignShift(shiftIndex: number): void {
    const clamped = Math.max(0, Math.min(SHIFTS.length - 1, shiftIndex));
    this.sound.unlock();
    this.sound.playUiClick(1.15);
    this.customShiftOverride = null;
    this.endlessMode = false;
    this.currentShiftIndex = clamped;
    const stats = computeStationStats(this.upgrades);
    this.hull = stats.maxHull;
    this.hullGhost = stats.maxHull;
    this.setPhase('BRIEFING');
    this.emitSnapshot();
  }

  public dismissCutscene(skipped: boolean): void {
    const current = this.activeCutscene;
    this.activeCutscene = null;
    this.sound.playUiClick(skipped ? 0.9 : 1.15);

    if (current === 'prologue') {
      this.tutorialOpen = true;
    } else if (current === 'boss_siren' || current === 'boss_dredger') {
      this.sound.startAmbient();
    }
    this.emitSnapshot();
  }

  public setSubModalOpen(open: boolean): void {
    this.subModalOpen = open;
  }

  public setTutorialOpen(open: boolean): void {
    this.tutorialOpen = open;
    this.sound.playUiClick(open ? 1.05 : 1.15);
    if (this.phase === 'PLAYING') {
      if (open) {
        this.sound.stopAmbient();
        this.input.clearHeld();
      } else {
        this.sound.startAmbient();
      }
    }
    this.emitSnapshot();
  }

  public playCutsceneTick(): void {
    this.sound.playUiClick(1.6);
  }

  public startCustomScenario(config: CustomScenarioConfig): void {
    this.sound.unlock();
    this.sound.playUiClick(1.25);
    this.endlessMode = false;
    this.customShiftOverride = scenarioToShiftDefinition(config);
    this.activeCutscene = null;
    this.tutorialOpen = false;
    const stats = computeStationStats(this.upgrades);
    this.hull = stats.maxHull;
    this.hullGhost = stats.maxHull;
    this.beginShift();
  }

  public beginShift(userGesture = true): void {
    if (userGesture) {
      this.sound.unlock();
    }
    this.sound.playUiClick(1.2);
    this.activeCutscene = null;
    this.tutorialOpen = false;
    if (document.activeElement instanceof HTMLElement) {
      document.activeElement.blur();
    }

    const shift = this.getActiveShift();
    const stats = computeStationStats(this.upgrades);

    this.hull = Math.min(stats.maxHull, Math.max(1, this.hull));
    this.hullGhost = this.hull;
    this.shield = stats.maxShield;
    this.energy = stats.maxEnergy;
    this.shiftTimeRemaining = shift.durationSec;
    this.shiftElapsed = 0;
    this.spawnTimer = 2.4;
    this.thermoclineTimer = 10;
    this.seismicTimer = 15;
    this.turretCooldown = 0.5;
    this.overclockRemaining = 0;
    this.triggeredScripted.clear();
    this.bossSpawned = false;
    this.isBossOvertime = false;
    this.boss = null;
    this.shiftSalvageEarned = 0;
    this.shiftKills = 0;
    this.shiftFriendlyHits = 0;
    this.shiftHullDamageTaken = 0;
    this.contracts = generateShiftContracts(shift);
    this.endSnapshot = null;
    this.defeatBeatTimer = 0;
    this.cooldowns = { PING: 0, INTERCEPTOR: 0, LURE: 0, BUOY: 0, TORPEDO: 0 };
    this.specialCooldowns = { EMP_BURST: 0, OVERCLOCK: 0, NANITE_SEAL: 0 };
    this.blips = [];
    this.sonarWaves = [];
    this.drones = [];
    this.torpedoes = [];
    this.lures = [];
    this.buoys = [];
    this.turretBeams = [];
    this.callouts = [];
    this.clearParticles();
    this.logs = [];
    this.input.clearHeld();

    const prefix = shift.isEndless
      ? `ENDLESS WAVE ${String(this.endlessWave).padStart(2, '0')}`
      : shift.isCustom
      ? `CUSTOM WATCH // ${shift.codeName}`
      : `NIGHT ${String(shift.shiftNumber).padStart(2, '0')} // ${shift.codeName}`;
    this.pushLog(`${prefix} — WATCH ACTIVE`, 'info');
    if (shift.bossEncounter) {
      const bp = BOSS_BLUEPRINTS[shift.bossEncounter.bossId];
      this.pushLog(
        `HYDROPHONE ALERT: ${bp.name} EXPECTED AT T+${shift.bossEncounter.spawnTimeSec}S`,
        'warn'
      );
    }

    this.setPhase('PLAYING');
    this.sound.startAmbient();
    this.syncStationWithServer();
    this.canvas.focus?.();
    this.emitSnapshot();
  }

  public togglePause(): void {
    if (this.phase === 'PLAYING') {
      this.sound.stopAmbient();
      this.sound.playUiClick(0.85);
      this.input.clearHeld();
      this.setPhase('PAUSED');
      this.emitSnapshot();
    } else if (this.phase === 'PAUSED') {
      this.sound.unlock();
      this.sound.playUiClick(1.1);
      this.sound.startAmbient();
      this.input.clearHeld();
      this.setPhase('PLAYING');
      this.emitSnapshot();
    }
  }

  public restartCurrentShift(): void {
    const stats = computeStationStats(this.upgrades);
    this.hull = stats.maxHull;
    this.beginShift();
  }

  public returnToTitle(): void {
    this.sound.stopAmbient();
    this.sound.playUiClick(0.85);
    this.customShiftOverride = null;
    this.endlessMode = false;
    this.boss = null;
    this.seedIdleDemoBlips();
    this.setPhase('TITLE');
    this.syncStationWithServer();
    this.emitSnapshot();
  }

  public returnToPlanetGames(): void {
    this.sound.stopAmbient();
    this.sound.playUiClick(0.85);
    if (this.pgReturnUrl) {
      window.location.href = this.pgReturnUrl;
    } else if (window.parent && window.parent !== window) {
      try {
        window.parent.postMessage({ type: 'pg:return' }, '*');
      } catch {
        // Ignore postMessage failures
      }
    } else {
      this.returnToTitle();
    }
  }

  public setAbilityMode(mode: AbilityMode): void {
    if (!this.unlockedTools.includes(mode)) {
      this.sound.playUiClick(0.5);
      return;
    }
    if (this.activeAbility === mode) return;
    this.activeAbility = mode;
    this.sound.playUiClick(1.0);
    this.emitSnapshot();
  }

  public cycleAbility(dir: -1 | 1): void {
    const ordered: AbilityMode[] = ['PING', 'INTERCEPTOR', 'LURE', 'BUOY', 'TORPEDO'].filter(
      (id): id is AbilityMode => this.unlockedTools.includes(id as AbilityMode)
    );
    if (ordered.length <= 1) return;
    const currentIdx = Math.max(0, ordered.indexOf(this.activeAbility));
    const nextIdx = cycleWrappedIndex(currentIdx, ordered.length, dir);
    this.setAbilityMode(ordered[nextIdx]);
  }

  public triggerQuickHeavyTool(x: number, y: number): boolean {
    if (this.unlockedTools.includes('TORPEDO')) {
      return this.fireRailTorpedo(x, y);
    }
    if (this.unlockedTools.includes('BUOY')) {
      return this.deploySonarBuoy(x, y);
    }
    return this.deployAcousticLure(x, y);
  }

  public toggleMute(): void {
    this.sound.unlock();
    this.sound.toggleMute();
    this.saveCareer();
    this.emitSnapshot();
  }

  // ==============================
  // ARMORY: UNLOCKS & UPGRADES
  // ==============================
  public unlockTool(id: AbilityMode): boolean {
    if (this.unlockedTools.includes(id)) return false;
    const def = TOOL_UNLOCK_CATALOG.find((t) => t.id === id);
    if (!def || this.salvageCredits < def.unlockCost) return false;
    this.salvageCredits -= def.unlockCost;
    this.unlockedTools = [...this.unlockedTools, id];
    this.activeAbility = id;
    this.sound.playUiClick(1.35);
    this.saveCareer();
    this.syncStationWithServer();
    this.emitSnapshot();
    return true;
  }

  public unlockSpecial(id: SpecialAbilityId): boolean {
    if (this.unlockedSpecials.includes(id)) return false;
    const def = SPECIAL_ABILITY_CATALOG.find((s) => s.id === id);
    if (!def || this.salvageCredits < def.unlockCost) return false;
    this.salvageCredits -= def.unlockCost;
    this.unlockedSpecials = [...this.unlockedSpecials, id];
    this.sound.playUiClick(1.35);
    this.saveCareer();
    this.syncStationWithServer();
    this.emitSnapshot();
    return true;
  }

  public buyUpgrade(id: UpgradeId): boolean {
    if (this.phase === 'PLAYING' || this.phase === 'RAIDING') return false;
    const currentTier = this.upgrades[id];
    const cost = getNextUpgradeCost(id, currentTier);
    if (cost === null || this.salvageCredits < cost) return false;

    this.salvageCredits -= cost;
    this.upgrades = {
      ...this.upgrades,
      [id]: currentTier + 1,
    };

    const stats = computeStationStats(this.upgrades);
    if (id === 'hull_reinforcement') {
      this.hull = Math.min(stats.maxHull, this.hull + 30);
      this.hullGhost = this.hull;
    }
    if (id === 'base_shield') {
      this.shield = stats.maxShield;
    }

    this.sound.playUiClick(1.3);
    this.saveCareer();
    this.syncStationWithServer();
    this.emitSnapshot();
    return true;
  }

  public proceedToNextShift(): void {
    if (this.endlessMode) {
      this.endlessWave += 1;
      this.saveCareer();
      this.setPhase('BRIEFING');
      this.emitSnapshot();
      return;
    }
    if (this.currentShiftIndex < SHIFTS.length - 1) {
      this.currentShiftIndex += 1;
      this.highestShiftReached = Math.max(this.highestShiftReached, this.currentShiftIndex);
      this.saveCareer();
      this.setPhase('BRIEFING');
      this.emitSnapshot();
    }
  }

  public playAgainFromEnd(): void {
    if (this.endlessMode) {
      this.startEndlessMode();
      return;
    }
    if (this.customShiftOverride) {
      const stats = computeStationStats(this.upgrades);
      this.hull = stats.maxHull;
      this.beginShift();
      return;
    }
    this.resetCareer(false);
    this.beginShift();
  }

  public resetCareer(goToTitle = true): void {
    this.currentShiftIndex = 0;
    this.highestShiftReached = 0;
    this.salvageCredits = 0;
    this.upgrades = { ...DEFAULT_UPGRADES };
    this.unlockedTools = [...DEFAULT_UNLOCKED_TOOLS];
    this.unlockedSpecials = [...DEFAULT_UNLOCKED_SPECIALS];
    this.activeAbility = 'PING';
    this.hull = 100;
    this.hullGhost = 100;
    this.shield = 0;
    this.totalKills = 0;
    this.totalFriendliesSpared = 0;
    this.hasSavedCareer = false;
    this.customShiftOverride = null;
    this.endlessMode = false;
    this.endlessWave = 0;
    this.boss = null;
    this.endSnapshot = null;

    try {
      localStorage.removeItem(STORAGE_KEY);
    } catch {
      // Ignore storage failures
    }

    this.sound.stopAmbient();
    if (goToTitle) {
      this.seedIdleDemoBlips();
      this.setPhase('TITLE');
    }
    this.syncStationWithServer();
    this.emitSnapshot();
  }

  private canActInRaid(actionKey: string, cost: number): boolean {
    if (!this.activeRaid) return false;
    const actor =
      this.activeRaid.role === 'ATTACKER'
        ? this.activeRaid.attackerSub
        : this.activeRaid.defenderBase;
    const cd = actor.cooldowns?.[actionKey] ?? 0;
    if (cd > 0.02 || actor.energy < cost) {
      this.sound.playUiClick(0.6);
      return false;
    }
    return true;
  }

  private handleRaidStateEffects(next: RaidStateSnapshot): boolean {
    const prev = this.prevRaidState;
    this.prevRaidState = next;
    if (!prev) return true;

    let urgent = false;
    const prevMy = prev.role === 'ATTACKER' ? prev.attackerSub : prev.defenderBase;
    const nextMy = next.role === 'ATTACKER' ? next.attackerSub : next.defenderBase;
    const prevOpp = prev.role === 'ATTACKER' ? prev.defenderBase : prev.attackerSub;
    const nextOpp = next.role === 'ATTACKER' ? next.defenderBase : next.attackerSub;

    const myHpDrop = prevMy.hp - nextMy.hp;
    const myShDrop = prevMy.shield - nextMy.shield;
    if (myHpDrop > 0.5) {
      urgent = true;
      this.hullFlashAlpha = 0.85;
      this.addShake(0.55);
      this.sound.playDetonation(true);
      const hitX = next.role === 'ATTACKER' ? next.attackerSub.x : 0;
      const hitY = next.role === 'ATTACKER' ? next.attackerSub.y : 0;
      this.spawnBurst(hitX, hitY, 18, HOSTILE_CRIMSON);
      this.addCallout(hitX, hitY, `-${Math.round(myHpDrop)} HP`, HOSTILE_CRIMSON);
    } else if (myShDrop > 1.0) {
      urgent = true;
      this.addShake(0.25);
      this.sound.playDetonation(false);
      const hitX = next.role === 'ATTACKER' ? next.attackerSub.x : 0;
      const hitY = next.role === 'ATTACKER' ? next.attackerSub.y : 0;
      this.spawnBurst(hitX, hitY, 10, CYAN_PULSE);
    }

    const oppHpDrop = prevOpp.hp - nextOpp.hp;
    if (oppHpDrop > 0.5) {
      urgent = true;
      this.sound.playDetonation(false);
      const ox = next.role === 'ATTACKER' ? 0 : next.attackerSub.x;
      const oy = next.role === 'ATTACKER' ? 0 : next.attackerSub.y;
      this.spawnBurst(ox, oy, 16, UNKNOWN_COLOR);
      this.addCallout(ox, oy, `-${Math.round(oppHpDrop)} HIT`, UNKNOWN_COLOR);
    }

    const prevTurretIds = new Set(
      prev.projectiles.filter((p) => p.kind === 'TURRET_BOLT').map((p) => p.id)
    );
    for (const p of next.projectiles) {
      if (p.kind === 'TURRET_BOLT' && !prevTurretIds.has(p.id)) {
        this.sound.playTurretShot();
        break;
      }
    }

    if (next.events[0] && next.events[0] !== prev.events[0]) {
      urgent = true;
      this.pushLog(
        next.events[0],
        next.events[0].includes('STRUCK') || next.events[0].includes('HIT') ? 'warn' : 'info'
      );
    }

    return urgent;
  }

  // ==============================
  // ACTIVE TOOLS & SPECIAL ABILITIES
  // ==============================
  public triggerSonarPing(x: number, y: number): boolean {
    if (this.phase === 'RAIDING') {
      this.sound.unlock();
      if (!this.canActInRaid('PING', ABILITY_COSTS.PING)) return false;
      this.sound.playSonarPing();
      this.raidClient.sendAction('PING', x, y);
      return true;
    }
    if (this.phase !== 'PLAYING') return false;
    const cost = ABILITY_COSTS.PING;
    if (this.cooldowns.PING > 0 || this.energy < cost) {
      this.sound.playUiClick(0.6);
      return false;
    }

    const stats = computeStationStats(this.upgrades);
    this.sound.unlock();
    this.energy -= cost;
    this.cooldowns.PING = ABILITY_COOLDOWNS.PING;
    this.sound.playSonarPing();
    this.input.rumble(45, 0.14, 0.04);

    this.sonarWaves.push({
      id: this.nextId++,
      x,
      y,
      radius: 0.02,
      maxRadius: stats.pingRadius,
      alpha: 1.0,
      color: CYAN_PULSE,
    });

    const result = applySonarPing(
      this.blips,
      x,
      y,
      stats.pingRadius,
      stats.pingStunSec,
      stats.pingMimicOneShot
    );

    for (const id of result.exposedMimicIds) {
      const blip = this.blips.find((b) => b.id === id);
      if (!blip) continue;
      this.sound.playEchoSignature('MIMIC');
      this.recordBestiary('MIMIC', false);
      this.addCallout(blip.x, blip.y, 'MIMIC UNMASKED!', MIMIC_VIOLET);
      this.pushLog('SCAN ALERT: SLEEPER MIMIC EXPOSED!', 'danger');
    }

    for (const id of result.identifiedIds) {
      if (result.exposedMimicIds.includes(id)) continue;
      const blip = this.blips.find((b) => b.id === id);
      if (!blip) continue;
      if (blip.archetype === 'MIMIC' && !blip.mimicExposed) {
        this.sound.playEchoSignature('FRIENDLY');
        this.addCallout(blip.x, blip.y, 'FRIENDLY? (PING AGAIN)', PHOSPHOR_GREEN);
        this.pushLog('SCAN: WEAK FRIENDLY RETURN — DOUBLE-PING TO VERIFY', 'warn');
        continue;
      }

      this.recordBestiary(blip.archetype, false);
      const bp = ENTITY_BLUEPRINTS[blip.archetype];
      this.sound.playEchoSignature(
        bp.classification === 'HOSTILE' || bp.classification === 'HAZARD'
          ? 'HOSTILE'
          : bp.classification === 'DECOY'
          ? 'DECOY'
          : 'FRIENDLY'
      );
      const brg = Math.round(cartesianToBearingDeg(blip.x, blip.y))
        .toString()
        .padStart(3, '0');
      this.addCallout(blip.x, blip.y, `${bp.classification}: ${bp.label}`, bp.color);
      this.pushLog(
        `SCAN CONFIRMED: ${bp.label} AT ${brg}° (${(Math.hypot(blip.x, blip.y) * RADAR_MAX_KM).toFixed(1)} KM)`,
        bp.classification === 'HOSTILE' || bp.classification === 'HAZARD'
          ? 'danger'
          : bp.classification === 'FRIENDLY'
          ? 'success'
          : 'warn'
      );
    }

    let bossAffected = false;
    if (this.boss && !this.boss.dying) {
      const bossRes = disruptBossWithPing(this.boss, x, y, stats.pingRadius);
      if (bossRes.illuminated) {
        bossAffected = true;
        this.recordBestiary(this.boss.bossId, false);
      }
      if (bossRes.shieldBroken) {
        this.sound.playDetonation(false);
        this.addShake(0.32);
        this.spawnBurst(this.boss.x, this.boss.y, 16, CYAN_PULSE);
        this.addCallout(this.boss.x, this.boss.y, 'SHIELD SHATTERED!', CYAN_PULSE);
        this.pushLog(
          `COUNTER-MEASURE SUCCESS: ${this.boss.name} SHIELD SHATTERED BY SONAR PING`,
          'success'
        );
      }
    }

    if (result.identifiedIds.length === 0 && result.revealedCount === 0 && !bossAffected) {
      const brg = Math.round(cartesianToBearingDeg(x, y)).toString().padStart(3, '0');
      this.pushLog(`SONAR PING AT ${brg}° — CLEAR`, 'info');
    }

    this.emitSnapshot();
    return true;
  }

  public launchInterceptor(x: number, y: number): boolean {
    if (this.phase === 'RAIDING') {
      this.sound.unlock();
      if (!this.canActInRaid('INTERCEPTOR', ABILITY_COSTS.INTERCEPTOR)) return false;
      this.sound.playInterceptorLaunch();
      this.raidClient.sendAction('INTERCEPTOR', x, y);
      return true;
    }
    if (this.phase !== 'PLAYING') return false;
    const cost = ABILITY_COSTS.INTERCEPTOR;
    if (this.cooldowns.INTERCEPTOR > 0 || this.energy < cost) {
      this.sound.playUiClick(0.6);
      return false;
    }

    this.sound.unlock();
    this.energy -= cost;
    this.cooldowns.INTERCEPTOR = ABILITY_COOLDOWNS.INTERCEPTOR;
    const stats = computeStationStats(this.upgrades);

    this.drones.push({
      id: this.nextId++,
      x: 0,
      y: 0,
      startX: 0,
      startY: 0,
      targetX: x,
      targetY: y,
      speed: stats.droneSpeed,
      blastRadius: stats.blastRadius,
      damage: stats.interceptorDamage,
      trail: [],
    });

    this.sound.playInterceptorLaunch();
    this.input.rumble(55, 0.22, 0.1);
    const brg = Math.round(cartesianToBearingDeg(x, y)).toString().padStart(3, '0');
    this.pushLog(`INTERCEPTOR LAUNCHED -> BEARING ${brg}°`, 'info');
    this.emitSnapshot();
    return true;
  }

  public deployAcousticLure(x: number, y: number): boolean {
    if (this.phase === 'RAIDING') {
      this.sound.unlock();
      if (!this.canActInRaid('LURE', ABILITY_COSTS.LURE)) return false;
      this.sound.playLureDeploy();
      this.raidClient.sendAction('LURE', x, y);
      return true;
    }
    if (this.phase !== 'PLAYING') return false;
    const cost = ABILITY_COSTS.LURE;
    if (this.cooldowns.LURE > 0 || this.energy < cost) {
      this.sound.playUiClick(0.6);
      return false;
    }

    const stats = computeStationStats(this.upgrades);
    this.sound.unlock();
    this.energy -= cost;
    this.cooldowns.LURE = ABILITY_COOLDOWNS.LURE;

    this.lures.push({
      id: this.nextId++,
      x,
      y,
      ttl: stats.lureDurationSec,
      maxTtl: stats.lureDurationSec,
      attractRadius: stats.lureRadius,
      pulsePhase: 0,
      slowPower: stats.lureSlowSec,
    });

    this.sound.playLureDeploy();
    this.addCallout(x, y, 'ACOUSTIC LURE ACTIVE', CYAN_PULSE);
    const brg = Math.round(cartesianToBearingDeg(x, y)).toString().padStart(3, '0');
    this.pushLog(`ACOUSTIC LURE DEPLOYED AT ${brg}° (${stats.lureDurationSec.toFixed(0)}S)`, 'info');

    if (this.boss && !this.boss.dying) {
      const lureRes = disruptBossWithLure(this.boss, x, y, stats.lureRadius);
      if (lureRes.shieldBroken) {
        this.sound.playDetonation(false);
        this.spawnBurst(this.boss.x, this.boss.y, 16, CYAN_PULSE);
        this.addCallout(this.boss.x, this.boss.y, 'DEFLECTOR OVERLOADED!', CYAN_PULSE);
        this.pushLog(
          `COUNTER-MEASURE: ACOUSTIC LURE OVERLOADED ${this.boss.name} SHIELD`,
          'success'
        );
      } else if (lureRes.diverted) {
        this.addCallout(this.boss.x, this.boss.y, 'BOSS DIVERTED', PHOSPHOR_GREEN);
      }
    }

    this.emitSnapshot();
    return true;
  }

  public deploySonarBuoy(x: number, y: number): boolean {
    if (!this.unlockedTools.includes('BUOY')) return false;
    if (this.phase === 'RAIDING') {
      this.sound.unlock();
      if (!this.canActInRaid('BUOY', ABILITY_COSTS.BUOY)) return false;
      this.sound.playLureDeploy();
      this.raidClient.sendAction('BUOY', x, y);
      return true;
    }
    if (this.phase !== 'PLAYING') return false;
    const cost = ABILITY_COSTS.BUOY;
    if (this.cooldowns.BUOY > 0 || this.energy < cost) {
      this.sound.playUiClick(0.6);
      return false;
    }

    const stats = computeStationStats(this.upgrades);
    this.sound.unlock();
    this.energy -= cost;
    this.cooldowns.BUOY = ABILITY_COOLDOWNS.BUOY;

    this.buoys.push({
      id: this.nextId++,
      x,
      y,
      ttl: stats.buoyDurationSec,
      maxTtl: stats.buoyDurationSec,
      revealRadius: stats.buoyRadius,
      pulsePhase: 0,
    });

    this.sound.playLureDeploy();
    this.addCallout(x, y, 'SONAR BUOY DEPLOYED', CYAN_PULSE);
    this.pushLog(`SONAR BUOY ACTIVE (${Math.round(stats.buoyDurationSec)}S ILLUMINATION)`, 'info');
    this.emitSnapshot();
    return true;
  }

  public fireRailTorpedo(x: number, y: number): boolean {
    if (!this.unlockedTools.includes('TORPEDO')) return false;
    if (this.phase === 'RAIDING') {
      this.sound.unlock();
      if (!this.canActInRaid('TORPEDO', ABILITY_COSTS.TORPEDO)) return false;
      this.sound.playTorpedoFire();
      this.raidClient.sendAction('TORPEDO', x, y);
      return true;
    }
    if (this.phase !== 'PLAYING') return false;
    const cost = ABILITY_COSTS.TORPEDO;
    if (this.cooldowns.TORPEDO > 0 || this.energy < cost) {
      this.sound.playUiClick(0.6);
      return false;
    }

    const dist = Math.hypot(x, y);
    if (dist < 0.01) return false;
    const stats = computeStationStats(this.upgrades);
    this.sound.unlock();
    this.energy -= cost;
    this.cooldowns.TORPEDO = ABILITY_COOLDOWNS.TORPEDO;

    this.torpedoes.push({
      id: this.nextId++,
      x: 0,
      y: 0,
      dirX: x / dist,
      dirY: y / dist,
      speed: stats.torpedoSpeed,
      damage: stats.torpedoDamage,
      hitRadius: 0.068,
      hitIds: [],
      trail: [],
      age: 0,
    });

    this.sound.playTorpedoFire();
    this.input.rumble(90, 0.35, 0.25);
    const brg = Math.round(cartesianToBearingDeg(x, y)).toString().padStart(3, '0');
    this.pushLog(`RAIL TORPEDO FIRED -> BEARING ${brg}° (${stats.torpedoDamage} DMG)`, 'info');
    this.emitSnapshot();
    return true;
  }

  public triggerSpecialAbility(id: SpecialAbilityId): boolean {
    if (!this.unlockedSpecials.includes(id)) return false;
    if (this.phase === 'RAIDING') {
      this.sound.unlock();
      if (!this.canActInRaid(id, SPECIAL_COSTS[id])) return false;
      this.raidClient.sendAction(id, this.cursor.x, this.cursor.y);
      if (id === 'EMP_BURST') this.sound.playEmpBurst();
      else this.sound.playUiClick(1.3);
      return true;
    }
    if (this.phase !== 'PLAYING') return false;

    const cost = SPECIAL_COSTS[id];
    if (this.specialCooldowns[id] > 0 || this.energy < cost) {
      this.sound.playUiClick(0.6);
      return false;
    }

    const stats = computeStationStats(this.upgrades);
    this.sound.unlock();
    this.energy -= cost;
    this.specialCooldowns[id] = SPECIAL_COOLDOWNS[id];

    if (id === 'EMP_BURST') {
      this.sound.playEmpBurst();
      this.input.rumble(210, 0.6, 0.55);
      this.addShake(0.55);
      this.sonarWaves.push({
        id: this.nextId++,
        x: 0,
        y: 0,
        radius: 0.05,
        maxRadius: stats.empRadius,
        alpha: 1,
        color: CYAN_PULSE,
      });

      const emp = evaluateEmpShockwave(
        this.blips,
        this.boss,
        stats.empRadius,
        stats.empDamage,
        stats.empStunSec
      );
      if (emp.killedIds.length > 0) {
        this.shiftKills += emp.killedIds.length;
        this.totalKills += emp.killedIds.length;
        this.salvageCredits += emp.salvageDelta;
        this.shiftSalvageEarned += emp.salvageDelta;
        for (const kid of emp.killedIds) {
          const kb = this.blips.find((b) => b.id === kid);
          if (kb) this.recordBestiary(kb.archetype, true);
        }
      }
      if (emp.bossShieldBroken && this.boss) {
        this.addCallout(this.boss.x, this.boss.y, 'EMP SHATTERED SHIELD!', CYAN_PULSE);
      }
      this.addCallout(0, -0.12, `EMP SHOCKWAVE (${emp.stunnedIds.length} STUNNED)`, CYAN_PULSE);
      this.pushLog(
        `SPECIAL: CAVITATION EMP BURST — ${emp.stunnedIds.length} STUNNED, ${emp.killedIds.length} DESTROYED`,
        'success'
      );
    } else if (id === 'OVERCLOCK') {
      this.overclockRemaining = stats.overclockDurationSec;
      this.sound.playShiftClear();
      this.addCallout(0, -0.1, 'REACTOR OVERCLOCKED!', UNKNOWN_COLOR);
      this.pushLog(
        `SPECIAL: OVERCLOCK SURGE ACTIVE (${stats.overclockDurationSec.toFixed(1)}S)`,
        'warn'
      );
    } else if (id === 'NANITE_SEAL') {
      const healed = Math.min(stats.maxHull - this.hull, stats.naniteHealAmount);
      this.hull = Math.min(stats.maxHull, this.hull + stats.naniteHealAmount);
      this.hullGhost = this.hull;
      this.sound.playShiftClear();
      this.addCallout(0, -0.1, `+${Math.round(healed)} HULL REPAIRED`, PHOSPHOR_GREEN);
      this.pushLog(`SPECIAL: NANITE HULL SEAL RESTORED +${Math.round(healed)} HP`, 'success');
    }

    this.updateContractsProgress();
    this.emitSnapshot();
    return true;
  }

  private getActiveShift(): ShiftDefinition {
    if (this.endlessMode) {
      return createEndlessWaveShift(Math.max(1, this.endlessWave));
    }
    if (this.customShiftOverride) return this.customShiftOverride;
    return SHIFTS[this.currentShiftIndex] ?? SHIFTS[0];
  }

  private getActiveModifiers(): EnvironmentalModifiers {
    return this.getActiveShift().modifiers ?? DEFAULT_MODIFIERS;
  }

  private startLoop(): void {
    const tick = (now: number) => {
      if (this.lastTimestamp === 0) {
        this.lastTimestamp = now;
      }
      const rawDt = (now - this.lastTimestamp) / 1000;
      this.lastTimestamp = now;
      const dt = Math.min(Math.max(rawDt, 0), 0.05);

      this.update(dt);
      const modalCoversRadar =
        this.activeCutscene !== null ||
        this.tutorialOpen ||
        this.phase === 'PAUSED' ||
        this.phase === 'UPGRADE' ||
        this.phase === 'VICTORY' ||
        this.phase === 'GAME_OVER';
      const isWebdriver =
        typeof navigator !== 'undefined' && navigator.webdriver;
      const shouldRender =
        !modalCoversRadar &&
        (typeof document === 'undefined' || !document.hidden) &&
        (!isWebdriver || now - this.lastRenderTimestamp >= 50);

      if (shouldRender) {
        this.lastRenderTimestamp = now;
        this.render();
      }

      this.rafId = requestAnimationFrame(tick);
    };
    this.rafId = requestAnimationFrame(tick);
  }

  private update(dt: number): void {
    this.input.pollGamepad(dt);
    const stats = computeStationStats(this.upgrades);
    const mods = this.getActiveModifiers();

    if (this.shakeTrauma > 0) this.shakeTrauma = Math.max(0, this.shakeTrauma - dt * 1.9);
    if (this.hullFlashAlpha > 0) this.hullFlashAlpha = Math.max(0, this.hullFlashAlpha - dt * 2.2);
    if (this.hullGhost > this.hull) {
      this.hullGhost = Math.max(this.hull, this.hullGhost - dt * 18);
    } else {
      this.hullGhost = this.hull;
    }

    this.updateParticles(dt);
    this.updateCallouts(dt);

    if (this.phase === 'RAIDING') {
      this.sweepDeg = normalizeDeg(this.sweepDeg + 110 * dt);
      if (this.raidUiEmitTimer > 0) {
        this.raidUiEmitTimer = Math.max(0, this.raidUiEmitTimer - dt);
      }
      return;
    }

    if (this.phase === 'TITLE' || this.phase === 'BRIEFING' || this.phase === 'UPGRADE') {
      this.sweepDeg = normalizeDeg(this.sweepDeg + 55 * dt);
      for (const blip of this.blips) {
        blip.age += dt;
        blip.timeSinceRevealed += dt;
        const brg = cartesianToBearingDeg(blip.x, blip.y);
        if (didSweepCrossAngle(this.sweepDeg - 55 * dt, 55 * dt, brg)) {
          blip.alpha = 1.0;
          blip.timeSinceRevealed = 0;
        } else {
          blip.alpha = Math.max(0.08, 1 - blip.timeSinceRevealed / 3.5);
        }
      }
      return;
    }

    if (this.phase !== 'PLAYING' || this.activeCutscene !== null || this.tutorialOpen) {
      return;
    }

    if (this.defeatBeatTimer > 0) {
      this.defeatBeatTimer -= dt;
      if (this.defeatBeatTimer <= 0) {
        this.finishGameOver();
      }
      return;
    }

    if (this.hitstopTimer > 0) {
      this.hitstopTimer = Math.max(0, this.hitstopTimer - dt);
      return;
    }

    if (this.overclockRemaining > 0) {
      this.overclockRemaining = Math.max(0, this.overclockRemaining - dt);
    }
    const ocMult = this.overclockRemaining > 0 ? 2.0 : 1.0;

    // 1. Shift timer, energy & shield regeneration
    this.shiftElapsed += dt;
    this.shiftTimeRemaining = Math.max(0, this.shiftTimeRemaining - dt);
    const regenRate = stats.energyRegenPerSec * mods.energyRegenMultiplier * ocMult;
    this.energy = Math.min(stats.maxEnergy, this.energy + regenRate * dt);

    if (stats.maxShield > 0 && this.shield < stats.maxShield) {
      this.shield = Math.min(stats.maxShield, this.shield + stats.shieldRegenPerSec * dt);
    }

    if (this.energy < stats.maxEnergy * 0.15) {
      if (!this.lowEnergyWarned) {
        this.lowEnergyWarned = true;
        this.sound.playAlarm(false);
        this.pushLog('WARNING: REACTOR ENERGY CRITICAL (<15%)', 'warn');
      }
    } else if (this.energy > stats.maxEnergy * 0.25) {
      this.lowEnergyWarned = false;
    }

    for (const k of Object.keys(this.cooldowns) as AbilityMode[]) {
      this.cooldowns[k] = Math.max(0, this.cooldowns[k] - dt * ocMult);
    }
    for (const k of Object.keys(this.specialCooldowns) as SpecialAbilityId[]) {
      this.specialCooldowns[k] = Math.max(0, this.specialCooldowns[k] - dt * ocMult);
    }

    // 2. Sweep rotation & illumination (slowed slightly if subsystem glitch)
    const glitchSweepFactor = this.hull < stats.maxHull * 0.35 ? 0.85 : 1.0;
    const prevSweep = this.sweepDeg;
    const sweepDelta =
      stats.sweepSpeedDegPerSec * mods.sweepSpeedMultiplier * ocMult * glitchSweepFactor * dt;
    this.sweepDeg = normalizeDeg(prevSweep + sweepDelta);

    if (didSweepCrossAngle(prevSweep, sweepDelta, 0)) {
      this.sound.playSweepTick();
    }

    for (const blip of this.blips) {
      if (blip.dying) continue;
      const brg = cartesianToBearingDeg(blip.x, blip.y);
      if (didSweepCrossAngle(prevSweep, sweepDelta, brg)) {
        const wasDim = blip.alpha < 0.35;
        blip.alpha = 1.0;
        blip.timeSinceRevealed = 0;
        if (wasDim) {
          this.sound.playBlipDetected(
            blip.identified && ENTITY_BLUEPRINTS[blip.archetype].classification === 'HOSTILE'
          );
          if (!blip.identified && Math.hypot(blip.x, blip.y) > 0.72) {
            this.pushLog(
              `ANOMALY DETECTED AT ${Math.round(brg).toString().padStart(3, '0')}°`,
              'warn'
            );
          }
        }
      }
    }

    if (this.boss && !this.boss.dying) {
      const bossBrg = cartesianToBearingDeg(this.boss.x, this.boss.y);
      if (didSweepCrossAngle(prevSweep, sweepDelta, bossBrg)) {
        const wasDim = this.boss.alpha < 0.45;
        this.boss.alpha = 1.0;
        this.boss.timeSinceRevealed = 0;
        if (wasDim) {
          this.sound.playBlipDetected(true);
        }
      }
    }

    // 3. Wave & Boss spawning + environmental hazards
    this.updateSpawning(dt);

    if (mods.thermoclineInterference && !this.isBossOvertime) {
      this.thermoclineTimer -= dt;
      if (this.thermoclineTimer <= 0) {
        this.thermoclineTimer = 11 + Math.random() * 5;
        this.spawnBlip('DECOY', Math.random() * 360);
      }
    }

    if (mods.seismicFaults) {
      this.seismicTimer -= dt;
      if (this.seismicTimer <= 0) {
        this.seismicTimer = 16 + Math.random() * 6;
        this.addShake(0.42);
        this.sound.playDetonation(false);
        this.sonarWaves.push({
          id: this.nextId++,
          x: 0,
          y: 0,
          radius: 0.08,
          maxRadius: 0.96,
          alpha: 0.8,
          color: HAZARD_ORANGE,
        });
        for (const b of this.blips) {
          if (!b.dying) {
            b.x += (Math.random() - 0.5) * 0.05;
            b.y += (Math.random() - 0.5) * 0.05;
          }
        }
        this.pushLog('SEISMIC FAULT TREMOR — CONTACT BEARINGS SHIFTED', 'warn');
      }
    }

    // 4. Sonar waves & Turret beams
    for (let i = this.sonarWaves.length - 1; i >= 0; i--) {
      const wave = this.sonarWaves[i];
      wave.radius += dt * 0.68;
      wave.alpha = Math.max(0, 1 - wave.radius / wave.maxRadius);
      if (wave.radius >= wave.maxRadius) {
        this.sonarWaves.splice(i, 1);
      }
    }
    for (let i = this.turretBeams.length - 1; i >= 0; i--) {
      this.turretBeams[i].ttl -= dt;
      if (this.turretBeams[i].ttl <= 0) this.turretBeams.splice(i, 1);
    }

    // 5. Acoustic lures & Sonar Buoys
    for (let i = this.lures.length - 1; i >= 0; i--) {
      const lure = this.lures[i];
      lure.ttl -= dt;
      lure.pulsePhase += dt * 1.4;
      if (lure.ttl <= 0) this.lures.splice(i, 1);
    }
    for (let i = this.buoys.length - 1; i >= 0; i--) {
      const buoy = this.buoys[i];
      buoy.ttl -= dt;
      buoy.pulsePhase += dt * 0.9;
      if (buoy.ttl <= 0) this.buoys.splice(i, 1);
    }

    // 6. Auto Point-Defense Base Turret
    if (stats.turretTier > 0) {
      this.turretCooldown = Math.max(0, this.turretCooldown - dt * ocMult);
      if (this.turretCooldown <= 0) {
        let bestBlip: RadarBlip | null = null;
        let bestDist = stats.turretRange;
        for (const b of this.blips) {
          if (b.dying) continue;
          if (b.archetype === 'FRIENDLY' || b.archetype === 'DECOY') continue;
          if (b.archetype === 'MIMIC' && !b.mimicExposed) continue;
          const d = Math.hypot(b.x, b.y);
          if (d <= bestDist) {
            bestDist = d;
            bestBlip = b;
          }
        }
        if (bestBlip) {
          this.turretCooldown = stats.turretIntervalSec;
          this.sound.playTurretShot();
          this.turretBeams.push({
            id: this.nextId++,
            fromX: 0,
            fromY: 0,
            toX: bestBlip.x,
            toY: bestBlip.y,
            ttl: 0.16,
            maxTtl: 0.16,
            color: PHOSPHOR_GREEN,
          });
          bestBlip.identified = true;
          bestBlip.alpha = 1.0;
          bestBlip.hitFlashTimer = 0.12;
          bestBlip.hp -= stats.turretDamage;
          if (bestBlip.hp <= 0) {
            bestBlip.hp = 0;
            bestBlip.dying = true;
            bestBlip.dyingTimer = 0.35;
            const rew = ENTITY_BLUEPRINTS[bestBlip.archetype].salvageReward;
            this.salvageCredits += rew;
            this.shiftSalvageEarned += rew;
            this.shiftKills += 1;
            this.totalKills += 1;
            this.recordBestiary(bestBlip.archetype, true);
            this.addCallout(bestBlip.x, bestBlip.y, `TURRET +${rew}`, PHOSPHOR_GREEN);
            this.updateContractsProgress();
          }
        } else if (
          this.boss &&
          !this.boss.dying &&
          !this.boss.shielded &&
          Math.hypot(this.boss.x, this.boss.y) <= stats.turretRange + 0.04
        ) {
          this.turretCooldown = stats.turretIntervalSec;
          this.sound.playTurretShot();
          this.turretBeams.push({
            id: this.nextId++,
            fromX: 0,
            fromY: 0,
            toX: this.boss.x,
            toY: this.boss.y,
            ttl: 0.16,
            maxTtl: 0.16,
            color: PHOSPHOR_GREEN,
          });
          const bossRes = evaluateBossBlastHit(
            this.boss,
            this.boss.x,
            this.boss.y,
            0.06,
            stats.turretDamage
          );
          if (bossRes.killed) {
            this.handleBossKilled(bossRes.salvageReward);
            this.updateContractsProgress();
          } else if (bossRes.phaseChanged) {
            this.addCallout(
              this.boss.x,
              this.boss.y,
              `PHASE ${this.boss.phase} — SHIELD UP!`,
              UNKNOWN_COLOR
            );
          }
        }
      }
    }

    // 7. Interceptor drones & Rail Torpedoes
    this.updateDrones(dt);
    this.updateTorpedoes(dt);

    // 8. Blips movement, mine collisions, trails, & impact
    this.trailSampleTimer += dt;
    const sampleTrail = this.trailSampleTimer >= 0.22;
    if (sampleTrail) {
      this.trailSampleTimer = 0;
    }

    const shiftSpeedScale =
      (1 +
        (this.endlessMode
          ? (this.endlessWave - 1) * 0.05
          : this.customShiftOverride
          ? 0.12
          : this.currentShiftIndex * 0.055)) *
      mods.enemySpeedMultiplier;

    for (let i = this.blips.length - 1; i >= 0; i--) {
      const blip = this.blips[i];
      if (sampleTrail && !blip.dying) {
        blip.trail.push({ x: blip.x, y: blip.y, alpha: blip.alpha });
        if (blip.trail.length > 7) {
          blip.trail.shift();
        }
      }

      const step = stepBlipMotion(blip, dt, this.lures, shiftSpeedScale, {
        buoys: this.buoys,
        blindSpot: mods.blindSpot,
        decayDurationSec: stats.blipDecayDurationSec,
      });

      if (step.shouldDropMine) {
        const mine = createBlip(this.nextId++, 'MINE', 0, Math.random(), {
          x: blip.x,
          y: blip.y,
        });
        this.blips.push(mine);
        this.addCallout(blip.x, blip.y, 'MINE DEPLOYED', HAZARD_ORANGE);
        this.pushLog('WARNING: TRENCH DRIFTER DEPLOYED ACOUSTIC MINE', 'warn');
      }

      if (step.mimicJustExposed) {
        this.sound.playEchoSignature('MIMIC');
        this.recordBestiary('MIMIC', false);
        this.addCallout(blip.x, blip.y, 'MIMIC UNMASKED!', MIMIC_VIOLET);
        this.pushLog('WARNING: SLEEPER MIMIC DROPPED DISGUISE NEAR PERIMETER!', 'danger');
      }

      if (blip.telegraphTimer > 0 && !blip.telegraphPlayed && !blip.dying) {
        blip.telegraphPlayed = true;
        this.sound.playAlarm(false);
      }

      if (step.friendlyEscaped) {
        this.salvageCredits += step.spareBonus;
        this.shiftSalvageEarned += step.spareBonus;
        this.totalFriendliesSpared += 1;
        this.addCallout(blip.x, blip.y, `+${step.spareBonus} ESCORT`, PHOSPHOR_GREEN);
        this.pushLog(`FRIENDLY TRANSIT COMPLETE: +${step.spareBonus} SALVAGE`, 'success');
        this.blips.splice(i, 1);
        continue;
      }

      if (step.vanishedHarmlessly) {
        if (blip.archetype === 'DECOY' && !blip.dying) {
          this.addCallout(blip.x, blip.y, 'ECHO DISSIPATED', '#93a39b');
          this.pushLog('THERMOCLINE DECOY DISSIPATED AT INNER RING', 'info');
        }
        this.blips.splice(i, 1);
        continue;
      }

      if (step.reachedStation) {
        this.blips.splice(i, 1);
        this.applyHullDamage(step.hullDamage, ENTITY_BLUEPRINTS[blip.archetype].label);
        if (this.defeatBeatTimer > 0) {
          return;
        }
      }
    }

    // Check Mine <-> Friendly collisions
    for (let mi = this.blips.length - 1; mi >= 0; mi--) {
      const mine = this.blips[mi];
      if (mine.dying || mine.archetype !== 'MINE') continue;
      for (let fi = this.blips.length - 1; fi >= 0; fi--) {
        const f = this.blips[fi];
        if (f.dying || f.archetype !== 'FRIENDLY') continue;
        if (Math.hypot(mine.x - f.x, mine.y - f.y) <= 0.055) {
          mine.dying = true;
          mine.dyingTimer = 0.25;
          f.dying = true;
          f.dyingTimer = 0.3;
          this.shiftFriendlyHits += 1;
          this.sound.playDetonation(false);
          this.spawnBurst(f.x, f.y, 16, HAZARD_ORANGE);
          this.addCallout(f.x, f.y, 'MINE HIT FRIENDLY!', HOSTILE_CRIMSON);
          this.pushLog('HAZARD: FRIENDLY VESSEL STRUCK AN ACOUSTIC MINE', 'danger');
          break;
        }
      }
    }

    // 9. Active Boss Encounter step
    if (this.boss) {
      if (sampleTrail && !this.boss.dying) {
        this.boss.trail.push({ x: this.boss.x, y: this.boss.y, alpha: this.boss.alpha });
        if (this.boss.trail.length > 10) {
          this.boss.trail.shift();
        }
      }

      const bossStep = stepBossEntity(
        this.boss,
        dt,
        this.lures,
        mods.enemySpeedMultiplier
      );

      if (bossStep.startedTelegraph) {
        this.sound.playAlarm(false);
        const actionLabel =
          bossStep.startedTelegraph === 'DECOY_BURST'
            ? 'DECOY BURST IMMINENT'
            : bossStep.startedTelegraph === 'SONAR_SCRAMBLE'
            ? 'SONAR SCRAMBLE PULSE'
            : bossStep.startedTelegraph === 'RADIAL_CHARGE'
            ? 'DREADNOUGHT CHARGE IMMINENT'
            : 'MINION SURGE TELEGRAPHED';
        this.addCallout(this.boss.x, this.boss.y, actionLabel, UNKNOWN_COLOR);
        this.pushLog(`BOSS TELEGRAPH: ${this.boss.name} — ${actionLabel}`, 'warn');
      }

      if (bossStep.triggeredAction) {
        this.executeBossSpecialAction(bossStep.triggeredAction);
      }

      if (bossStep.reachedStation) {
        this.applyHullDamage(bossStep.hullDamage, this.boss.name);
        if (this.defeatBeatTimer > 0) {
          return;
        }
      }

      if (bossStep.finishedDying) {
        this.boss = null;
        this.isBossOvertime = false;
      }
    }

    this.updateContractsProgress();

    // 10. Check shift completion
    if (this.shiftTimeRemaining <= 0) {
      if (this.boss && !this.boss.dying) {
        if (!this.isBossOvertime) {
          this.isBossOvertime = true;
          this.sound.playAlarm(true);
          this.pushLog(
            `WATCH TIMER EXPIRED — OVERTIME: NEUTRALIZE ${this.boss.name}`,
            'danger'
          );
        }
      } else {
        this.completeShift();
        return;
      }
    }

    this.uiEmitTimer += dt;
    if (this.uiEmitTimer >= 0.4) {
      this.uiEmitTimer = 0;
      this.emitSnapshot();
    }
  }

  private updateContractsProgress(): void {
    for (const c of this.contracts) {
      if (c.id === 'no_friendly_fire') {
        c.failed = this.shiftFriendlyHits > 0;
        c.completed = !c.failed;
        c.progressText = c.failed ? `${this.shiftFriendlyHits} HIT` : '0 HIT';
      } else if (c.id === 'no_hull_breach') {
        c.failed = this.shiftHullDamageTaken > 0;
        c.completed = !c.failed;
        c.progressText = c.failed ? `-${Math.round(this.shiftHullDamageTaken)} HP` : 'INTACT';
      } else if (c.id === 'kill_quota') {
        const match = /\d+/.exec(c.description);
        const quota = match ? Number(match[0]) : 6;
        c.completed = this.shiftKills >= quota;
        c.progressText = `${Math.min(quota, this.shiftKills)}/${quota}`;
      }
    }
  }

  private executeBossSpecialAction(
    action: 'DECOY_BURST' | 'SONAR_SCRAMBLE' | 'MINION_SURGE' | 'RADIAL_CHARGE'
  ): void {
    if (!this.boss) return;
    const bossBrg = cartesianToBearingDeg(this.boss.x, this.boss.y);

    if (action === 'DECOY_BURST') {
      this.spawnBlip('DECOY', normalizeDeg(bossBrg - 28));
      this.spawnBlip('DECOY', normalizeDeg(bossBrg + 28));
      this.spawnBlip('STALKER', normalizeDeg(bossBrg + 5));
      this.sound.playLureDeploy();
      this.pushLog(`${this.boss.name} RELEASED ECHO DECOY CLUSTER`, 'warn');
    } else if (action === 'MINION_SURGE') {
      const count = this.boss.phase >= 2 ? 2 : 1;
      for (let i = 0; i < count; i++) {
        this.spawnBlip('STALKER', normalizeDeg(bossBrg + (i === 0 ? -22 : 22)));
      }
      this.sound.playBlipDetected(true);
      this.pushLog(`${this.boss.name} DISPATCHED ${count} STALKER ESCORT(S)`, 'danger');
    } else if (action === 'SONAR_SCRAMBLE') {
      this.sonarWaves.push({
        id: this.nextId++,
        x: this.boss.x,
        y: this.boss.y,
        radius: 0.04,
        maxRadius: 0.55,
        alpha: 1,
        color: HOSTILE_CRIMSON,
      });
      for (const b of this.blips) {
        b.alpha = 0.08;
        b.timeSinceRevealed = 3.5;
      }
      this.sound.playAlarm(false);
      this.pushLog(`${this.boss.name} EMITTED ACOUSTIC SCRAMBLE PULSE`, 'danger');
    } else if (action === 'RADIAL_CHARGE') {
      this.sound.playInterceptorLaunch();
      this.addCallout(this.boss.x, this.boss.y, 'RAMMING SURGE!', HOSTILE_CRIMSON);
      this.pushLog(`${this.boss.name} INITIATED RADIAL CHARGE`, 'danger');
    }
  }

  private updateSpawning(dt: number): void {
    const shift = this.getActiveShift();

    shift.scriptedEvents.forEach((ev, idx) => {
      if (!this.triggeredScripted.has(idx) && this.shiftElapsed >= ev.timeSec) {
        this.triggeredScripted.add(idx);
        const baseBearing = ev.bearingDeg ?? Math.random() * 360;
        for (let c = 0; c < ev.count; c++) {
          const jitter = c === 0 ? 0 : (c - 0.5) * 26;
          this.spawnBlip(ev.archetype, normalizeDeg(baseBearing + jitter));
        }
      }
    });

    if (
      shift.bossEncounter &&
      !this.bossSpawned &&
      this.shiftElapsed >= shift.bossEncounter.spawnTimeSec
    ) {
      this.bossSpawned = true;
      const brg = shift.bossEncounter.bearingDeg ?? Math.random() * 360;
      this.boss = createBossEntity(this.nextId++, shift.bossEncounter.bossId, brg);
      this.recordBestiary(this.boss.bossId, false);
      this.sound.playAlarm(true);
      this.addShake(0.35);
      this.addCallout(this.boss.x, this.boss.y, `BOSS: ${this.boss.name}`, HOSTILE_CRIMSON);
      this.pushLog(
        `CRITICAL CONTACT: ${this.boss.name} (${this.boss.title}) DETECTED AT ${Math.round(brg)
          .toString()
          .padStart(3, '0')}°`,
        'danger'
      );
      if (!shift.isCustom && !shift.isEndless) {
        this.sound.stopAmbient();
        this.input.clearHeld();
        this.activeCutscene =
          shift.bossEncounter.bossId === 'SIREN_MATRIARCH'
            ? 'boss_siren'
            : 'boss_dredger';
      }
      this.emitSnapshot();
    }

    this.spawnTimer -= dt;
    if (this.spawnTimer <= 0 && (this.shiftTimeRemaining > 6 || this.isBossOvertime)) {
      const bossSlowdown = this.boss ? 1.45 : 1.0;
      this.spawnTimer =
        shift.spawnIntervalSec * bossSlowdown * (0.82 + Math.random() * 0.36);
      const archetype = this.pickWeightedArchetype(shift.weights);
      this.spawnBlip(archetype, Math.random() * 360);
    }
  }

  private pickWeightedArchetype(weights: Record<EntityArchetype, number>): EntityArchetype {
    const entries = Object.entries(weights) as [EntityArchetype, number][];
    const total = entries.reduce((sum, [, w]) => sum + w, 0);
    if (total <= 0) return 'STALKER';
    let roll = Math.random() * total;
    for (const [arch, w] of entries) {
      roll -= w;
      if (roll <= 0) return arch;
    }
    return 'STALKER';
  }

  private spawnBlip(archetype: EntityArchetype, bearingDeg: number): void {
    const blip = createBlip(this.nextId++, archetype, bearingDeg, Math.random());
    this.blips.push(blip);
  }

  private updateDrones(dt: number): void {
    for (let i = this.drones.length - 1; i >= 0; i--) {
      const drone = this.drones[i];
      drone.trail.push({ x: drone.x, y: drone.y, alpha: 1 });
      if (drone.trail.length > 8) drone.trail.shift();

      const dx = drone.targetX - drone.x;
      const dy = drone.targetY - drone.y;
      const dist = Math.hypot(dx, dy);
      const stepDist = drone.speed * dt;

      if (dist <= stepDist) {
        this.detonateDrone(drone);
        this.drones.splice(i, 1);
      } else {
        drone.x += (dx / dist) * stepDist;
        drone.y += (dy / dist) * stepDist;
      }
    }
  }

  private updateTorpedoes(dt: number): void {
    for (let i = this.torpedoes.length - 1; i >= 0; i--) {
      const torp = this.torpedoes[i];
      const res = stepRailTorpedo(torp, this.blips, this.boss, dt);
      if (res.outcome.killedIds.length > 0) {
        this.shiftKills += res.outcome.killedIds.length;
        this.totalKills += res.outcome.killedIds.length;
        this.salvageCredits += res.outcome.salvageDelta;
        this.shiftSalvageEarned += res.outcome.salvageDelta;
        for (const kid of res.outcome.killedIds) {
          const kb = this.blips.find((b) => b.id === kid);
          if (kb) this.recordBestiary(kb.archetype, true);
        }
        this.sound.playDetonation(true);
        this.spawnBurst(torp.x, torp.y, 16, UNKNOWN_COLOR);
        this.addCallout(torp.x, torp.y, `PIERCED +${res.outcome.salvageDelta}`, PHOSPHOR_GREEN);
      } else if (res.outcome.damagedIds.length > 0) {
        this.sound.playDetonation(false);
        this.addCallout(torp.x, torp.y, 'ARMOR PIERCED', UNKNOWN_COLOR);
      }

      if (res.bossHit?.hit && this.boss) {
        if (res.bossHit.deflected) {
          this.sound.playUiClick(0.5);
          this.addCallout(this.boss.x, this.boss.y, 'DEFLECTED — PING FIRST!', CYAN_PULSE);
        } else if (res.bossHit.killed) {
          this.handleBossKilled(res.bossHit.salvageReward);
        } else {
          this.sound.playDetonation(true);
          this.addCallout(
            this.boss.x,
            this.boss.y,
            `TORPEDO HIT (${this.boss.hp}/${this.boss.maxHp})`,
            UNKNOWN_COLOR
          );
        }
      }

      if (res.expired) {
        this.torpedoes.splice(i, 1);
      }
    }
  }

  private handleBossKilled(salvageReward: number): void {
    if (!this.boss) return;
    this.hitstopTimer = 0.075;
    this.addShake(0.85);
    this.input.rumble(300, 0.75, 0.85);
    this.spawnBurst(this.boss.x, this.boss.y, 44, HOSTILE_CRIMSON);
    this.salvageCredits += salvageReward;
    this.shiftSalvageEarned += salvageReward;
    this.shiftKills += 1;
    this.totalKills += 1;
    this.recordBestiary(this.boss.bossId, true);
    this.sound.playShiftClear();
    this.addCallout(this.boss.x, this.boss.y, `BOSS NEUTRALIZED +${salvageReward}`, PHOSPHOR_GREEN);
    this.pushLog(`${this.boss.name} DESTROYED! +${salvageReward} SALVAGE`, 'success');
  }

  private detonateDrone(drone: InterceptorDrone): void {
    const outcome = evaluateBlastHits(
      this.blips,
      drone.targetX,
      drone.targetY,
      drone.blastRadius,
      drone.damage
    );

    let bossHitOutcome: ReturnType<typeof evaluateBossBlastHit> | null = null;
    if (this.boss && !this.boss.dying) {
      bossHitOutcome = evaluateBossBlastHit(
        this.boss,
        drone.targetX,
        drone.targetY,
        drone.blastRadius,
        drone.damage
      );
    }

    const heavy =
      outcome.killedIds.length > 0 ||
      outcome.damagedIds.length > 0 ||
      Boolean(bossHitOutcome?.hit && !bossHitOutcome.deflected);
    this.sound.playDetonation(heavy);
    this.input.rumble(heavy ? 120 : 65, heavy ? 0.45 : 0.2, heavy ? 0.35 : 0.1);
    this.addShake(heavy ? 0.45 : 0.25);

    this.sonarWaves.push({
      id: this.nextId++,
      x: drone.targetX,
      y: drone.targetY,
      radius: 0.015,
      maxRadius: drone.blastRadius * 1.4,
      alpha: 1,
      color: heavy ? HOSTILE_CRIMSON : CYAN_PULSE,
    });

    this.spawnBurst(
      drone.targetX,
      drone.targetY,
      heavy ? 26 : 12,
      heavy ? HOSTILE_CRIMSON : UNKNOWN_COLOR
    );

    if (outcome.killedIds.length > 0) {
      this.hitstopTimer = 0.045;
      this.shiftKills += outcome.killedIds.length;
      this.totalKills += outcome.killedIds.length;
      for (const kid of outcome.killedIds) {
        const kb = this.blips.find((b) => b.id === kid);
        if (kb) this.recordBestiary(kb.archetype, true);
      }
    }

    if (outcome.friendlyHitIds.length > 0) {
      this.shiftFriendlyHits += outcome.friendlyHitIds.length;
    }

    if (outcome.salvageDelta !== 0) {
      this.salvageCredits = Math.max(0, this.salvageCredits + outcome.salvageDelta);
      if (outcome.salvageDelta > 0) {
        this.shiftSalvageEarned += outcome.salvageDelta;
      }
    }

    if (bossHitOutcome?.hit && this.boss) {
      if (bossHitOutcome.deflected) {
        this.sound.playUiClick(0.5);
        this.addCallout(this.boss.x, this.boss.y, 'DEFLECTED — PING FIRST!', CYAN_PULSE);
        this.pushLog(
          `${this.boss.name} SHIELD DEFLECTED WARHEAD! PING [1] OR LURE [Q] TO BREAK SHIELD`,
          'warn'
        );
      } else if (bossHitOutcome.killed) {
        this.handleBossKilled(bossHitOutcome.salvageReward);
      } else {
        this.hitstopTimer = 0.05;
        this.addCallout(
          this.boss.x,
          this.boss.y,
          bossHitOutcome.phaseChanged
            ? `PHASE ${this.boss.phase} — SHIELD UP!`
            : `BOSS HIT (${this.boss.hp}/${this.boss.maxHp})`,
          bossHitOutcome.phaseChanged ? UNKNOWN_COLOR : HOSTILE_CRIMSON
        );
        if (bossHitOutcome.phaseChanged) {
          this.sound.playAlarm(false);
          this.pushLog(
            `${this.boss.name} ENTERED PHASE ${this.boss.phase} — SHIELD ENGAGED`,
            'warn'
          );
        }
      }
    }

    if (outcome.killedIds.length > 0) {
      this.addCallout(
        drone.targetX,
        drone.targetY,
        `+${outcome.salvageDelta > 0 ? outcome.salvageDelta : 0} SALVAGE`,
        PHOSPHOR_GREEN
      );
      this.pushLog(
        `INTERCEPTOR IMPACT: ${outcome.killedIds.length} HOSTILE NEUTRALIZED (+${outcome.salvageDelta} SALVAGE)`,
        'success'
      );
    } else if (outcome.damagedIds.length > 0) {
      this.addCallout(drone.targetX, drone.targetY, 'ARMOR HIT', UNKNOWN_COLOR);
      this.pushLog('HEAVY ARMOR DAMAGED — FOLLOW-UP HIT REQUIRED', 'warn');
    } else if (outcome.friendlyHitIds.length > 0) {
      this.sound.playAlarm(true);
      this.addCallout(drone.targetX, drone.targetY, 'FRIENDLY FIRE -30', HOSTILE_CRIMSON);
      this.pushLog('PENALTY: FRIENDLY VESSEL DESTROYED (-30 SALVAGE)', 'danger');
    } else if (outcome.decoyHitIds.length > 0) {
      this.addCallout(drone.targetX, drone.targetY, 'DECOY WASTED', '#93a39b');
      this.pushLog('INTERCEPTOR DETONATED ON ECHO DECOY', 'warn');
    } else if (!bossHitOutcome?.hit) {
      this.addCallout(drone.targetX, drone.targetY, 'NO CONTACT', '#93a39b');
    }

    this.emitSnapshot();
  }

  private applyHullDamage(amount: number, sourceLabel: string): void {
    let remaining = amount;
    if (this.shield > 0) {
      const absorbed = Math.min(this.shield, remaining);
      this.shield -= absorbed;
      remaining -= absorbed;
      if (remaining <= 0) {
        this.sound.playDetonation(false);
        this.addShake(0.32);
        this.spawnBurst(0, 0, 14, CYAN_PULSE);
        this.addCallout(0, -0.08, `SHIELD ABSORBED -${Math.round(absorbed)}`, CYAN_PULSE);
        this.pushLog(`AEGIS SHIELD ABSORBED IMPACT FROM ${sourceLabel}`, 'info');
        this.emitSnapshot();
        return;
      }
    }

    this.shiftHullDamageTaken += remaining;
    this.hull = Math.max(0, this.hull - remaining);
    this.hullFlashAlpha = 1.0;
    this.addShake(0.72);
    this.hitstopTimer = 0.055;
    this.input.rumble(260, 0.85, 0.9);
    this.sound.playDetonation(true);
    this.sound.playAlarm(true);
    this.spawnBurst(0, 0, 26, HOSTILE_CRIMSON);
    this.addCallout(0, -0.08, `-${Math.round(remaining)} HULL BREACH`, HOSTILE_CRIMSON);
    this.pushLog(`WARNING: HULL BREACH BY ${sourceLabel} (-${Math.round(remaining)} HP)`, 'danger');

    if (this.hull <= 0) {
      this.sound.stopAmbient();
      this.defeatBeatTimer = 0.52;
    }
    this.emitSnapshot();
  }

  private completeShift(): void {
    this.sound.stopAmbient();
    this.sound.playShiftClear();
    this.updateContractsProgress();

    const shift = this.getActiveShift();
    let contractBonus = 0;
    let contractsDone = 0;
    for (const c of this.contracts) {
      if (c.completed && !c.failed) {
        contractBonus += c.rewardCredits;
        contractsDone += 1;
      }
    }

    const totalBonus = shift.completionBonus + contractBonus;
    this.salvageCredits += totalBonus;
    this.shiftSalvageEarned += totalBonus;
    const stats = computeStationStats(this.upgrades);

    if (this.endlessMode) {
      this.endlessBestWave = Math.max(this.endlessBestWave, this.endlessWave);
      this.endlessBestKills = Math.max(this.endlessBestKills, this.totalKills);
      this.pushLog(
        `ENDLESS WAVE ${this.endlessWave} CLEARED: +${totalBonus} SALVAGE (${contractsDone} CONTRACTS)`,
        'success'
      );
      this.saveCareer();
      this.setPhase('UPGRADE');
      this.syncStationWithServer();
      this.emitSnapshot();
      return;
    }

    if (shift.isCustom) {
      this.endSnapshot = {
        outcome: 'VICTORY',
        shiftReached: 1,
        totalShifts: 1,
        salvageEarned: this.shiftSalvageEarned,
        hostilesNeutralized: this.shiftKills,
        friendliesSpared: this.totalFriendliesSpared,
        hullRemaining: Math.round(this.hull),
        maxHull: stats.maxHull,
        isCustomScenario: true,
        contractsCompleted: contractsDone,
      };
      this.setPhase('VICTORY');
      this.emitSnapshot();
      return;
    }

    if (this.currentShiftIndex >= SHIFTS.length - 1) {
      this.endSnapshot = {
        outcome: 'VICTORY',
        shiftReached: shift.shiftNumber,
        totalShifts: SHIFTS.length,
        salvageEarned: this.salvageCredits,
        hostilesNeutralized: this.totalKills,
        friendliesSpared: this.totalFriendliesSpared,
        hullRemaining: Math.round(this.hull),
        maxHull: stats.maxHull,
        contractsCompleted: contractsDone,
      };
      this.activeCutscene = 'dawn_victory';
      this.setPhase('VICTORY');
      this.saveCareer();
      this.syncStationWithServer();
      this.emitSnapshot();
      return;
    }

    this.pushLog(
      `SHIFT ${String(shift.shiftNumber).padStart(2, '0')} COMPLETE: +${shift.completionBonus} SHIFT +${contractBonus} CONTRACTS`,
      'success'
    );
    this.saveCareer();
    this.setPhase('UPGRADE');
    this.syncStationWithServer();
    this.emitSnapshot();
  }

  private finishGameOver(): void {
    const shift = this.getActiveShift();
    const stats = computeStationStats(this.upgrades);
    if (this.endlessMode) {
      this.endlessBestWave = Math.max(this.endlessBestWave, this.endlessWave);
      this.endlessBestKills = Math.max(this.endlessBestKills, this.totalKills);
    }
    this.endSnapshot = {
      outcome: 'GAME_OVER',
      shiftReached: shift.isCustom ? 1 : shift.shiftNumber,
      totalShifts: shift.isCustom ? 1 : SHIFTS.length,
      salvageEarned: shift.isCustom ? this.shiftSalvageEarned : this.salvageCredits,
      hostilesNeutralized: shift.isCustom ? this.shiftKills : this.totalKills,
      friendliesSpared: this.totalFriendliesSpared,
      hullRemaining: 0,
      maxHull: stats.maxHull,
      isCustomScenario: Boolean(shift.isCustom),
      isEndless: this.endlessMode,
      endlessWave: this.endlessWave,
    };
    this.saveCareer();
    this.setPhase('GAME_OVER');
    this.syncStationWithServer();
    this.emitSnapshot();
  }

  private recordBestiary(key: string, killed: boolean): void {
    const prev = this.bestiary[key] ?? { seen: 0, killed: 0 };
    this.bestiary[key] = {
      seen: prev.seen + (killed ? 0 : 1),
      killed: prev.killed + (killed ? 1 : 0),
    };
  }

  private spawnBurst(x: number, y: number, count: number, color: string): void {
    for (let i = 0; i < count; i++) {
      const p = this.particles[this.particleCursor];
      this.particleCursor = (this.particleCursor + 1) % PARTICLE_POOL_SIZE;
      const angle = Math.random() * Math.PI * 2;
      const speed = 0.08 + Math.random() * 0.28;
      p.active = true;
      p.x = x;
      p.y = y;
      p.vx = Math.cos(angle) * speed;
      p.vy = Math.sin(angle) * speed;
      p.maxLife = 0.35 + Math.random() * 0.35;
      p.life = p.maxLife;
      p.size = 1.5 + Math.random() * 2.4;
      p.color = color;
    }
  }

  private updateParticles(dt: number): void {
    for (let i = 0; i < PARTICLE_POOL_SIZE; i++) {
      const p = this.particles[i];
      if (!p.active) continue;
      p.life -= dt;
      if (p.life <= 0) {
        p.active = false;
        continue;
      }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vx *= 0.94;
      p.vy *= 0.94;
    }
  }

  private clearParticles(): void {
    for (let i = 0; i < PARTICLE_POOL_SIZE; i++) {
      this.particles[i].active = false;
    }
  }

  private addCallout(x: number, y: number, text: string, color: string): void {
    this.callouts.push({
      id: this.nextId++,
      x,
      y,
      text,
      color,
      ttl: 1.4,
      maxTtl: 1.4,
    });
  }

  private updateCallouts(dt: number): void {
    for (let i = this.callouts.length - 1; i >= 0; i--) {
      const c = this.callouts[i];
      c.ttl -= dt;
      if (c.ttl <= 0) this.callouts.splice(i, 1);
    }
  }

  private addShake(amount: number): void {
    this.shakeTrauma = Math.min(1.0, this.shakeTrauma + amount);
  }

  private render(): void {
    const stats = computeStationStats(this.upgrades);
    const mods = this.getActiveModifiers();
    const shakeMag = this.shakeTrauma * this.shakeTrauma * 12;
    const shakeX = shakeMag > 0.1 ? (Math.random() * 2 - 1) * shakeMag : 0;
    const shakeY = shakeMag > 0.1 ? (Math.random() * 2 - 1) * shakeMag : 0;

    this.renderer.render({
      sweepDeg: this.sweepDeg,
      blips: this.blips,
      boss: this.boss,
      sonarWaves: this.sonarWaves,
      drones: this.drones,
      torpedoes: this.torpedoes,
      lures: this.lures,
      buoys: this.buoys,
      turretBeams: this.turretBeams,
      particles: this.particles,
      callouts: this.callouts,
      cursor: this.cursor,
      activeAbility: this.activeAbility,
      pingRadius: stats.pingRadius,
      blastRadius: stats.blastRadius,
      lureRadius: stats.lureRadius,
      buoyRadius: stats.buoyRadius,
      turretRange: stats.turretRange,
      hasShield: stats.maxShield > 0,
      shieldActive: this.shield > 0,
      blindSpot: this.phase === 'PLAYING' ? mods.blindSpot : null,
      shakeOffsetX: shakeX,
      shakeOffsetY: shakeY,
      isIdleDemo: this.phase !== 'PLAYING' && this.phase !== 'RAIDING',
      hullFlashAlpha: this.hullFlashAlpha,
      overclockActive: this.overclockRemaining > 0,
      subsystemGlitch: this.phase === 'PLAYING' && this.hull < stats.maxHull * 0.35,
      raidState: this.phase === 'RAIDING' ? this.activeRaid : null,
    });
  }

  private seedIdleDemoBlips(): void {
    this.blips = [
      createBlip(this.nextId++, 'STALKER', 42, 0.2),
      createBlip(this.nextId++, 'FRIENDLY', 156, 0.7),
      createBlip(this.nextId++, 'LEVIATHAN', 284, 0.4),
    ];
    this.blips[0].x = 0.42;
    this.blips[0].y = -0.45;
    this.blips[1].x = 0.25;
    this.blips[1].y = 0.62;
    this.blips[1].identified = true;
    this.blips[2].x = -0.58;
    this.blips[2].y = -0.18;
    this.boss = null;
    this.sonarWaves = [];
    this.drones = [];
    this.torpedoes = [];
    this.lures = [];
    this.buoys = [];
    this.turretBeams = [];
    this.callouts = [];
  }

  private pushLog(text: string, severity: LogEntry['severity']): void {
    const mins = Math.floor(this.shiftElapsed / 60)
      .toString()
      .padStart(2, '0');
    const secs = Math.floor(this.shiftElapsed % 60)
      .toString()
      .padStart(2, '0');
    this.logs.unshift({
      id: this.nextId++,
      timestamp: `${mins}:${secs}`,
      text,
      severity,
    });
    if (this.logs.length > MAX_LOGS) {
      this.logs.length = MAX_LOGS;
    }
  }

  private setPhase(next: GamePhase): void {
    this.phase = next;
    let bodyState: BodyDataState = 'title';
    if (next === 'PLAYING' || next === 'RAIDING') {
      bodyState = 'playing';
    } else if (next === 'PAUSED' || next === 'BRIEFING' || next === 'UPGRADE') {
      bodyState = 'paused';
    } else if (next === 'VICTORY' || next === 'GAME_OVER') {
      bodyState = 'gameover';
    }
    if (typeof document !== 'undefined') {
      document.body.dataset.state = bodyState;
    }
  }

  private buildSavePayload(): CareerSaveData {
    return {
      callsign: this.callsign,
      currentShiftIndex: this.currentShiftIndex,
      highestShiftReached: this.highestShiftReached,
      salvageCredits: this.salvageCredits,
      hull: Math.round(this.hull),
      upgrades: this.upgrades,
      unlockedTools: this.unlockedTools,
      unlockedSpecials: this.unlockedSpecials,
      totalKills: this.totalKills,
      totalFriendliesSpared: this.totalFriendliesSpared,
      endlessBestWave: this.endlessBestWave,
      endlessBestKills: this.endlessBestKills,
      raidWins: this.raidWins,
      raidDefenses: this.raidDefenses,
      bestiary: this.bestiary,
      muted: this.sound.isMuted(),
      pgUserId: this.pgUserId ?? undefined,
      pgDisplayName: this.pgDisplayName ?? undefined,
      pgAvatarUrl: this.pgAvatarUrl ?? undefined,
    };
  }

  private saveCareer(): void {
    if (this.customShiftOverride) return;
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(this.buildSavePayload()));
      this.hasSavedCareer = true;
    } catch {
      // Ignore storage quota errors
    }
    if (accountService.getStatus().account !== null) {
      if (this.remoteSaveTimer !== null) window.clearTimeout(this.remoteSaveTimer);
      this.remoteSaveTimer = window.setTimeout(() => {
        this.remoteSaveTimer = null;
        void accountService.saveRemoteSave(this.buildSavePayload());
      }, 2000);
    }
  }

  private readLocalSaveRaw(): CareerSaveData | null {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return null;
      return JSON.parse(raw) as CareerSaveData;
    } catch {
      return null;
    }
  }

  private applySavePayload(payload: Partial<CareerSaveData>): void {
    if (typeof payload.callsign === 'string' && payload.callsign.trim()) {
      this.callsign = payload.callsign.trim().slice(0, 16);
    }
    if (typeof payload.currentShiftIndex === 'number') {
      this.currentShiftIndex = Math.max(
        0,
        Math.min(SHIFTS.length - 1, payload.currentShiftIndex)
      );
    }
    if (typeof payload.highestShiftReached === 'number') {
      this.highestShiftReached = payload.highestShiftReached;
    }
    if (typeof payload.salvageCredits === 'number') {
      this.salvageCredits = Math.max(0, payload.salvageCredits);
    }
    if (payload.upgrades) {
      this.upgrades = { ...DEFAULT_UPGRADES, ...payload.upgrades };
    }
    if (Array.isArray(payload.unlockedTools)) {
      this.unlockedTools = Array.from(
        new Set<AbilityMode>([...DEFAULT_UNLOCKED_TOOLS, ...payload.unlockedTools])
      );
    }
    if (Array.isArray(payload.unlockedSpecials)) {
      this.unlockedSpecials = Array.from(new Set<SpecialAbilityId>(payload.unlockedSpecials));
    }
    const stats = computeStationStats(this.upgrades);
    if (typeof payload.hull === 'number') {
      this.hull = Math.max(20, Math.min(stats.maxHull, payload.hull));
      this.hullGhost = this.hull;
    }
    if (typeof payload.totalKills === 'number') this.totalKills = payload.totalKills;
    if (typeof payload.totalFriendliesSpared === 'number') {
      this.totalFriendliesSpared = payload.totalFriendliesSpared;
    }
    if (typeof payload.endlessBestWave === 'number') this.endlessBestWave = payload.endlessBestWave;
    if (typeof payload.endlessBestKills === 'number') this.endlessBestKills = payload.endlessBestKills;
    if (typeof payload.raidWins === 'number') this.raidWins = payload.raidWins;
    if (typeof payload.raidDefenses === 'number') this.raidDefenses = payload.raidDefenses;
    if (payload.bestiary && typeof payload.bestiary === 'object') {
      this.bestiary = payload.bestiary as Record<string, BestiaryStats>;
    }
    if (typeof payload.pgUserId === 'string') this.pgUserId = payload.pgUserId;
    if (typeof payload.pgDisplayName === 'string') this.pgDisplayName = payload.pgDisplayName;
    if (typeof payload.pgAvatarUrl === 'string') this.pgAvatarUrl = payload.pgAvatarUrl;
    if (typeof payload.muted === 'boolean') {
      this.sound.setMuted(payload.muted);
    }
  }

  private computeHasSavedCareer(): boolean {
    return (
      this.currentShiftIndex > 0 ||
      this.salvageCredits > 0 ||
      this.unlockedTools.length > 3 ||
      this.unlockedSpecials.length > 0 ||
      Object.values(this.upgrades).some((t) => t > 0)
    );
  }

  private loadCareer(): void {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return;
      const parsed = JSON.parse(raw) as Partial<CareerSaveData>;
      this.applySavePayload(parsed);
      this.hasSavedCareer = this.computeHasSavedCareer();
    } catch {
      // Ignore corrupt save data
    }
  }

  private syncPgIdentityFromLink(): void {
    const link = accountService.getStatus().pgLink;
    if (link) {
      this.pgUserId = link.pgUsernameKey;
      this.pgDisplayName = link.pgDisplayName;
      this.pgAvatarUrl = link.pgAvatar;
    } else if (!this.pgSessionToken) {
      this.pgUserId = null;
      this.pgDisplayName = null;
      this.pgAvatarUrl = null;
    }
  }

  private async syncAccountOnStartup(): Promise<void> {
    const status = accountService.getStatus();
    if (!status.account) {
      this.syncPgIdentityFromLink();
      this.emitSnapshot();
      return;
    }
    const remote = await accountService.loadRemoteSave();
    const local = this.readLocalSaveRaw();
    const merged = mergeCareerSaves(local, remote);
    if (merged) {
      this.applySavePayload(merged);
      this.saveCareer();
      if (!remote) {
        void accountService.saveRemoteSave(merged);
      }
    }
    this.syncPgIdentityFromLink();
    this.emitSnapshot();
  }

  public async accountSignUp(
    username: string,
    password: string,
    displayName?: string,
    avatar?: string
  ): Promise<{ ok: boolean; error?: string }> {
    const res = await accountService.signUp(username, password, displayName, avatar);
    if (res.ok) {
      const local = this.readLocalSaveRaw();
      if (local) await accountService.saveRemoteSave(local);
      this.syncPgIdentityFromLink();
      this.emitSnapshot();
    }
    return res;
  }

  public async accountSignIn(
    username: string,
    password: string
  ): Promise<{ ok: boolean; error?: string; save?: CareerSaveData | null }> {
    const res = await accountService.signIn(username, password);
    if (res.ok) {
      const local = this.readLocalSaveRaw();
      const merged = mergeCareerSaves(local, res.save ?? null);
      if (merged) {
        this.applySavePayload(merged);
        this.saveCareer();
      }
      this.syncPgIdentityFromLink();
      this.emitSnapshot();
    }
    return res;
  }

  public async accountLinkPlanet(
    pgUsernameKey: string,
    pgPassword?: string
  ): Promise<{ ok: boolean; error?: string; pgLink?: PgLink | null }> {
    const res = await accountService.linkPlanet(pgUsernameKey, pgPassword);
    if (res.ok) this.syncPgIdentityFromLink();
    this.emitSnapshot();
    return res;
  }

  public async accountUnlinkPlanet(): Promise<{ ok: boolean; error?: string }> {
    const res = await accountService.unlinkPlanet();
    if (res.ok) this.syncPgIdentityFromLink();
    this.emitSnapshot();
    return res;
  }

  public async accountUpdateProfile(
    displayName: string,
    avatar: string
  ): Promise<{ ok: boolean; error?: string }> {
    const res = await accountService.updateProfile(displayName, avatar);
    if (res.ok) this.syncPgIdentityFromLink();
    this.emitSnapshot();
    return res;
  }

  public async accountLogout(): Promise<void> {
    await accountService.logout();
    this.syncPgIdentityFromLink();
    this.emitSnapshot();
  }

  public async accountDelete(): Promise<{ ok: boolean; error?: string }> {
    const res = await accountService.deleteAccount();
    if (res.ok) {
      this.syncPgIdentityFromLink();
      this.emitSnapshot();
    }
    return res;
  }

  public async accountUploadLocal(): Promise<{ ok: boolean }> {
    const ok = await accountService.saveRemoteSave(this.buildSavePayload());
    return { ok };
  }

  public async accountPreviewPlanet(
    pgUsernameKey: string
  ): Promise<{
    ok: boolean;
    pg?: { pgUsernameKey: string; pgUsername: string; pgDisplayName: string; pgAvatar: string; role: string };
    error?: string;
  }> {
    try {
      const res = (await supabaseRpc<any>('signal_zero_pg_preview', {
        p_pg_username_key: pgUsernameKey,
      })) as any;
      if (!res || typeof res.pg_username_key !== 'string') {
        return { ok: false, error: 'Planet Games account not found' };
      }
      return {
        ok: true,
        pg: {
          pgUsernameKey: res.pg_username_key,
          pgUsername: res.pg_username ?? '',
          pgDisplayName: res.pg_display_name ?? res.pg_username ?? '',
          pgAvatar: res.pg_avatar ?? '',
          role: res.role ?? 'user',
        },
      };
    } catch (e) {
      return { ok: false, error: e instanceof Error ? e.message : String(e) };
    }
  }

  public getSnapshot(): HUDStateSnapshot {
    const shift = this.getActiveShift();
    const stats = computeStationStats(this.upgrades);
    const mods = this.getActiveModifiers();

    const raidActor =
      this.phase === 'RAIDING' && this.activeRaid
        ? this.activeRaid.role === 'ATTACKER'
          ? this.activeRaid.attackerSub
          : this.activeRaid.defenderBase
        : null;

    const liveHull = raidActor ? Math.round(raidActor.hp) : Math.round(this.hull);
    const liveMaxHull = raidActor ? Math.round(raidActor.maxHp) : stats.maxHull;
    const liveHullGhost = raidActor ? Math.round(raidActor.hp) : Math.round(this.hullGhost);
    const liveShield = raidActor ? Math.round(raidActor.shield) : Math.round(this.shield);
    const liveMaxShield = raidActor ? Math.round(raidActor.maxShield) : stats.maxShield;
    const liveEnergy = raidActor ? Math.round(raidActor.energy) : Math.round(this.energy);
    const liveMaxEnergy = raidActor ? Math.round(raidActor.maxEnergy) : stats.maxEnergy;
    const liveOverclock = raidActor ? raidActor.overclockTimer : this.overclockRemaining;
    const liveCooldowns: Record<AbilityMode, number> = raidActor
      ? {
          PING: raidActor.cooldowns?.PING ?? 0,
          INTERCEPTOR: raidActor.cooldowns?.INTERCEPTOR ?? 0,
          LURE: raidActor.cooldowns?.LURE ?? 0,
          BUOY: raidActor.cooldowns?.BUOY ?? 0,
          TORPEDO: raidActor.cooldowns?.TORPEDO ?? 0,
        }
      : { ...this.cooldowns };
    const liveSpecialCooldowns: Record<SpecialAbilityId, number> = raidActor
      ? {
          EMP_BURST: raidActor.cooldowns?.EMP_BURST ?? 0,
          OVERCLOCK: raidActor.cooldowns?.OVERCLOCK ?? 0,
          NANITE_SEAL: raidActor.cooldowns?.NANITE_SEAL ?? 0,
        }
      : { ...this.specialCooldowns };

    return {
      phase: this.phase,
      callsign: this.callsign,
      activeCutscene: this.activeCutscene,
      tutorialOpen: this.tutorialOpen,
      shiftNumber: shift.isCustom ? 0 : shift.shiftNumber,
      highestShiftReached: this.highestShiftReached,
      totalShifts: SHIFTS.length,
      shiftCodeName: shift.codeName,
      shiftTimeRemaining: Math.ceil(this.shiftTimeRemaining),
      shiftDuration: shift.durationSec,
      isBossOvertime: this.isBossOvertime,
      isCustomScenario: Boolean(shift.isCustom),
      isEndless: this.endlessMode,
      endlessWave: this.endlessWave,
      activeModifiers: mods,
      contracts: [...this.contracts],
      activeBoss:
        this.boss && !this.boss.dying
          ? {
              bossId: this.boss.bossId,
              name: this.boss.name,
              title: this.boss.title,
              hp: this.boss.hp,
              maxHp: this.boss.maxHp,
              phase: this.boss.phase,
              phaseThresholds: this.boss.phaseThresholds,
              shielded: this.boss.shielded,
              telegraphActive: this.boss.pendingAction !== null,
              pendingAction: this.boss.pendingAction,
              counterMeasureHint: BOSS_BLUEPRINTS[this.boss.bossId].counterMeasureHint,
            }
          : null,
      hull: liveHull,
      maxHull: liveMaxHull,
      hullGhost: liveHullGhost,
      shield: liveShield,
      maxShield: liveMaxShield,
      energy: liveEnergy,
      maxEnergy: liveMaxEnergy,
      energyRegen:
        stats.energyRegenPerSec *
        (raidActor ? (liveOverclock > 0 ? 2 : 1) : mods.energyRegenMultiplier),
      overclockRemaining: liveOverclock,
      subsystemGlitch:
        (this.phase === 'PLAYING' || this.phase === 'RAIDING') && liveHull < liveMaxHull * 0.35,
      salvageCredits: Math.round(this.salvageCredits),
      shiftSalvageEarned: Math.round(this.shiftSalvageEarned),
      shiftKills: this.shiftKills,
      activeAbility: this.activeAbility,
      unlockedTools: [...this.unlockedTools],
      unlockedSpecials: [...this.unlockedSpecials],
      cooldowns: liveCooldowns,
      maxCooldowns: { ...ABILITY_COOLDOWNS },
      specialCooldowns: liveSpecialCooldowns,
      maxSpecialCooldowns: { ...SPECIAL_COOLDOWNS },
      upgrades: { ...this.upgrades },
      muted: this.sound.isMuted(),
      cursor: { ...this.cursor },
      logs: [...this.logs],
      activeContactsCount:
        this.blips.filter((b) => !b.dying).length + (this.boss && !this.boss.dying ? 1 : 0),
      endSnapshot: this.endSnapshot,
      hasSavedCareer: this.hasSavedCareer,
      bestiary: { ...this.bestiary },
      endlessBestWave: this.endlessBestWave,
      endlessBestKills: this.endlessBestKills,
      raidWins: this.raidWins,
      raidDefenses: this.raidDefenses,
      inputMode: this.inputMode,
      gamepadConnected: this.gamepadConnected,
      gamepadName: this.gamepadName,
      wifiConnected: this.wifiConnected,
      wifiNetworkTag: this.wifiNetworkTag,
      sectorFreq: this.sectorFreq,
      wifiPeers: [...this.wifiPeers],
      activeRaid: this.activeRaid,
      incomingRaidAlert: this.incomingRaidAlert,
      lastRaidOutcome: this.lastRaidOutcome,
      pgUserId: this.pgUserId,
      pgDisplayName: this.pgDisplayName,
      pgAvatarUrl: this.pgAvatarUrl,
      pgReturnUrl: this.pgReturnUrl,
      pgSessionToken: this.pgSessionToken,
      accountMode: accountService.getStatus().mode,
      account: accountService.getStatus().account,
      pgLink: accountService.getStatus().pgLink,
      accountConfigured: accountService.getStatus().configured,
    };
  }

  private emitSnapshot(): void {
    this.onSnapshot(this.getSnapshot());
  }
}
