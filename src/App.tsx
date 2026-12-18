import { useEffect, useRef, useState } from 'react';
import {
  BookOpen,
  Flame,
  Gamepad2,
  HelpCircle,
  Pause,
  Play,
  RotateCcw,
  ShieldAlert,
  SlidersHorizontal,
  Swords,
  User,
  Volume2,
  VolumeX,
  Wifi,
  Wrench,
} from 'lucide-react';
import {
  DAWN_VICTORY_CUTSCENE,
  DREDGER_CUTSCENE,
  PROLOGUE_CUTSCENE,
  SIREN_CUTSCENE,
} from './data/cutscenes';
import { createEndlessWaveShift, SHIFTS } from './data/shifts';
import {
  SPECIAL_ABILITY_CATALOG,
  TOOL_UNLOCK_CATALOG,
} from './data/upgrades';
import { GameEngine } from './engine/GameEngine';
import {
  formatCountdown,
  formatCursorTelemetry,
  getEnergyStatusLabel,
  getFilledSegmentCount,
  getHullStatusLabel,
  HUD_SEGMENTS,
} from './ui/HUDManager';
import { ArmoryModal, ArmoryPanel } from './ui/ArmoryModal';
import { AccountModal } from './ui/AccountModal';
import { BestiaryAndShiftsModal } from './ui/BestiaryAndShiftsModal';
import { CutsceneOverlay } from './ui/CutsceneOverlay';
import { ScenarioEditorModal } from './ui/ScenarioEditorModal';
import { TutorialModal } from './ui/TutorialModal';
import { WifiRaidModal } from './ui/WifiRaidModal';
import type {
  AbilityMode,
  CustomScenarioConfig,
  CutsceneId,
  HUDStateSnapshot,
  SpecialAbilityId,
} from './types/game';

function SegmentedMeter({
  value,
  max,
  ghostValue,
  fillColor,
  ghostColor = 'rgba(255, 176, 0, 0.45)',
}: {
  value: number;
  max: number;
  ghostValue?: number;
  fillColor: string;
  ghostColor?: string;
}) {
  const filled = getFilledSegmentCount(value, max, HUD_SEGMENTS);
  const ghostFilled =
    ghostValue !== undefined ? getFilledSegmentCount(ghostValue, max, HUD_SEGMENTS) : filled;

  return (
    <div className="segment-track" aria-hidden="true">
      {Array.from({ length: HUD_SEGMENTS }).map((_, idx) => {
        let bg = 'rgba(51, 255, 136, 0.08)';
        if (idx < filled) {
          bg = fillColor;
        } else if (idx < ghostFilled) {
          bg = ghostColor;
        }
        return <div key={idx} className="segment-cell" style={{ backgroundColor: bg }} />;
      })}
    </div>
  );
}

function SignalZeroLogo() {
  return (
    <svg
      viewBox="0 0 420 96"
      className="w-full max-w-[390px] h-auto"
      role="img"
      aria-label="SIGNAL // ZERO"
    >
      <defs>
        <filter id="crt-phosphor" x="-10%" y="-10%" width="120%" height="120%">
          <feGaussianBlur stdDeviation="2.2" result="blur" />
          <feMerge>
            <feMergeNode in="blur" />
            <feMergeNode in="SourceGraphic" />
          </feMerge>
        </filter>
      </defs>
      <g transform="translate(46, 48)" stroke="#33ff88" fill="none">
        <circle cx="0" cy="0" r="34" strokeOpacity="0.35" strokeWidth="1.5" />
        <circle cx="0" cy="0" r="22" strokeOpacity="0.6" strokeWidth="1.5" />
        <circle cx="0" cy="0" r="10" strokeOpacity="0.85" strokeWidth="1.5" />
        <line x1="-38" y1="0" x2="38" y2="0" strokeOpacity="0.28" strokeWidth="1" />
        <line x1="0" y1="-38" x2="0" y2="38" strokeOpacity="0.28" strokeWidth="1" />
        <line
          x1="0"
          y1="0"
          x2="24"
          y2="-24"
          stroke="#00e5ff"
          strokeWidth="2.4"
          filter="url(#crt-phosphor)"
        />
        <circle cx="0" cy="0" r="3.5" fill="#33ff88" />
        <circle cx="15" cy="-14" r="3" fill="#ffb000" />
      </g>

      <text
        x="100"
        y="46"
        fill="#33ff88"
        fontFamily="'Share Tech Mono', 'Courier New', monospace"
        fontSize="36"
        letterSpacing="3"
        filter="url(#crt-phosphor)"
      >
        SIGNAL // ZERO
      </text>
      <line x1="100" y1="58" x2="404" y2="58" stroke="#33ff88" strokeOpacity="0.38" strokeWidth="1" />
      <text
        x="100"
        y="76"
        fill="#76a68a"
        fontFamily="'IBM Plex Mono', 'Courier New', monospace"
        fontSize="12"
        letterSpacing="2.4"
      >
        ABYSSAL ACOUSTIC DEFENSE CONSOLE
      </text>
    </svg>
  );
}

export default function App() {
  const radarMountRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const engineRef = useRef<GameEngine | null>(null);
  const [snap, setSnap] = useState<HUDStateSnapshot | null>(null);

  const [scenarioEditorOpen, setScenarioEditorOpen] = useState(false);
  const [armoryOpen, setArmoryOpen] = useState(false);
  const [wifiRaidOpen, setWifiRaidOpen] = useState(false);
  const [accountOpen, setAccountOpen] = useState(false);
  const [archiveTab, setArchiveTab] = useState<'BESTIARY' | 'SHIFTS' | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    const mount = radarMountRef.current;
    if (!canvas || !mount) return;

    const engine = new GameEngine(canvas, mount, (nextSnap) => {
      setSnap(nextSnap);
    });
    engineRef.current = engine;
    setSnap(engine.getSnapshot());

    return () => {
      engine.dispose();
      engineRef.current = null;
    };
  }, []);

  // Sync sub-modal blocking state to GameEngine so controller & Escape navigation stay scoped
  useEffect(() => {
    engineRef.current?.setSubModalOpen(
      armoryOpen || wifiRaidOpen || Boolean(archiveTab) || scenarioEditorOpen
    );
  }, [armoryOpen, wifiRaidOpen, archiveTab, scenarioEditorOpen]);

  // Close secondary modals automatically if entering live combat/raid
  useEffect(() => {
    if (snap?.phase === 'RAIDING' || snap?.phase === 'PLAYING') {
      setArmoryOpen(false);
      setWifiRaidOpen(false);
      setArchiveTab(null);
      setScenarioEditorOpen(false);
    }
  }, [snap?.phase]);

  // Global Xbox controller back/start/view handlers for App-level overlays
  useEffect(() => {
    const anySubModal = armoryOpen || wifiRaidOpen || Boolean(archiveTab) || scenarioEditorOpen;

    const onBack = () => {
      if (anySubModal || snap?.activeCutscene || snap?.tutorialOpen) return;
      if (snap?.lastRaidOutcome) {
        engineRef.current?.dismissRaidOutcome();
        return;
      }
      if (snap?.incomingRaidAlert && snap.phase !== 'RAIDING') {
        engineRef.current?.dismissIncomingRaidAlert();
        return;
      }
      if (snap?.phase === 'PAUSED') {
        engineRef.current?.togglePause();
      }
    };

    const onStart = () => {
      if (anySubModal || snap?.activeCutscene || snap?.tutorialOpen) return;
      if (snap?.lastRaidOutcome) {
        engineRef.current?.dismissRaidOutcome();
        return;
      }
      if (snap?.phase === 'PAUSED') {
        engineRef.current?.togglePause();
      }
    };

    const onView = () => {
      if (anySubModal || snap?.activeCutscene || snap?.lastRaidOutcome) return;
      engineRef.current?.setTutorialOpen(!snap?.tutorialOpen);
    };

    const onKey = (e: KeyboardEvent) => {
      if (e.code === 'Escape' && snap?.lastRaidOutcome) {
        e.preventDefault();
        engineRef.current?.dismissRaidOutcome();
      }
    };

    window.addEventListener('gamepad:back', onBack);
    window.addEventListener('gamepad:start', onStart);
    window.addEventListener('gamepad:view', onView);
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('gamepad:back', onBack);
      window.removeEventListener('gamepad:start', onStart);
      window.removeEventListener('gamepad:view', onView);
      window.removeEventListener('keydown', onKey);
    };
  }, [
    armoryOpen,
    wifiRaidOpen,
    archiveTab,
    scenarioEditorOpen,
    snap?.activeCutscene,
    snap?.tutorialOpen,
    snap?.lastRaidOutcome,
    snap?.incomingRaidAlert,
    snap?.phase,
  ]);

  const currentShift = snap?.isEndless
    ? createEndlessWaveShift(Math.max(1, snap.endlessWave))
    : snap && snap.shiftNumber > 0
    ? SHIFTS[snap.shiftNumber - 1] ?? SHIFTS[0]
    : SHIFTS[0];

  const hullStatus = snap
    ? getHullStatusLabel(snap.hull, snap.maxHull)
    : { label: 'NOMINAL', tone: 'nominal' as const };
  const energyStatus = snap
    ? getEnergyStatusLabel(snap.energy, snap.maxEnergy)
    : { label: 'CHARGED', tone: 'nominal' as const };

  const hullColor =
    hullStatus.tone === 'critical'
      ? '#ff3b3b'
      : hullStatus.tone === 'caution'
      ? '#ffb000'
      : '#33ff88';

  const energyColor =
    energyStatus.tone === 'critical'
      ? '#ff3b3b'
      : energyStatus.tone === 'caution'
      ? '#ffb000'
      : '#00e5ff';

  const selectAbility = (mode: AbilityMode) => {
    engineRef.current?.setAbilityMode(mode);
  };

  const triggerSpecial = (id: SpecialAbilityId) => {
    engineRef.current?.triggerSpecialAbility(id);
  };

  const handleLaunchCustomScenario = (scenario: CustomScenarioConfig) => {
    setScenarioEditorOpen(false);
    engineRef.current?.startCustomScenario(scenario);
  };

  const visibleTools = TOOL_UNLOCK_CATALOG.filter(
    (t) => !snap || snap.unlockedTools.includes(t.id)
  );
  const visibleSpecials = SPECIAL_ABILITY_CATALOG.filter(
    (s) => snap && snap.unlockedSpecials.includes(s.id)
  );

  const xboxActive = Boolean(snap?.gamepadConnected || snap?.inputMode === 'GAMEPAD');
  const xboxToolButton: Record<AbilityMode, string> = {
    PING: 'X',
    INTERCEPTOR: 'LT',
    LURE: 'B',
    BUOY: 'D↓',
    TORPEDO: 'Y',
  };
  const xboxSpecialButton: Record<SpecialAbilityId, string> = {
    EMP_BURST: 'D←',
    OVERCLOCK: 'D↑',
    NANITE_SEAL: 'D→',
  };

  const activeAlerts: string[] = [];
  if (snap?.phase === 'PLAYING') {
    if (snap.activeModifiers.blindSpot) activeAlerts.push(snap.activeModifiers.blindSpot.label);
    if (snap.activeModifiers.seismicFaults) activeAlerts.push('SEISMIC FAULTS');
    if (snap.activeModifiers.thermoclineInterference) activeAlerts.push('THERMOCLINE');
    if (snap.overclockRemaining > 0) activeAlerts.push(`OVERCLOCK ${snap.overclockRemaining.toFixed(1)}S`);
    if (snap.subsystemGlitch) activeAlerts.push('LOW HULL GLITCH');
  }

  return (
    <div className="crt-shell">
      <div className="crt-scanlines" />

      {/* LEFT / CENTER: 70% RADAR VIEWPORT */}
      <main className="radar-stage">
        <div ref={radarMountRef} className="radar-mount">
          <canvas
            ref={canvasRef}
            data-testid="radar-canvas"
            tabIndex={0}
            aria-label="Deep-sea sonar radar scope"
            className="radar-canvas"
          />
        </div>

        {/* Non-blocking telemetry, contracts & Boss health bar overlay */}
        {snap && snap.phase === 'PLAYING' && (
          <div className="pointer-events-none absolute inset-0 flex flex-col justify-between p-2.5 sm:p-4">
            <div className="flex flex-wrap items-start justify-between gap-2 sm:gap-4">
              <div className="px-2.5 py-1.5 bg-[#030806]/90 border border-[#33ff88]/30 text-xs tracking-wider text-[#33ff88]">
                <div className="text-[10px] sm:text-[11px] text-[#76a68a]">SECTOR TELEMETRY</div>
                <div className="text-xs sm:text-sm font-semibold tabular-nums" data-testid="cursor-readout">
                  {formatCursorTelemetry(snap)}
                </div>
                {activeAlerts.length > 0 && (
                  <div className="mt-0.5 text-[10px] text-[#ffb000]">
                    {activeAlerts.join(' · ')}
                  </div>
                )}
              </div>

              {/* Multi-Phase Boss Health Bar */}
              {snap.activeBoss && (
                <div
                  className="order-last w-full sm:order-none sm:w-auto sm:flex-1 max-w-md mx-auto px-3 py-1.5 sm:px-3.5 sm:py-2 bg-[#030806]/95 border border-[#ff3b3b]/65"
                  data-testid="boss-health-bar"
                >
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="font-bold tracking-wider text-[#ff3b3b] crt-glow-crimson truncate">
                      {snap.activeBoss.name} · PHASE {snap.activeBoss.phase}/3
                    </span>
                    <span className="tabular-nums text-[#d7f5e3] shrink-0">
                      {snap.activeBoss.shielded
                        ? 'SHIELDED'
                        : `${snap.activeBoss.hp}/${snap.activeBoss.maxHp} HP`}
                    </span>
                  </div>

                  <div
                    className="mt-1.5 grid gap-1"
                    style={{
                      gridTemplateColumns: `repeat(${snap.activeBoss.maxHp}, minmax(0, 1fr))`,
                    }}
                  >
                    {Array.from({ length: snap.activeBoss.maxHp }).map((_, i) => {
                      const active = i < snap.activeBoss!.hp;
                      const isPhaseBoundary =
                        i + 1 === snap.activeBoss!.phaseThresholds[0] ||
                        i + 1 === snap.activeBoss!.phaseThresholds[1];
                      return (
                        <div
                          key={i}
                          className="h-2.5"
                          style={{
                            backgroundColor: active
                              ? snap.activeBoss!.shielded
                                ? '#00e5ff'
                                : '#ff3b3b'
                              : 'rgba(255, 59, 59, 0.14)',
                            borderRight: isPhaseBoundary ? '2px solid #ffb000' : undefined,
                          }}
                        />
                      );
                    })}
                  </div>

                  <div className="mt-1 text-[10px] text-[#00e5ff] truncate">
                    {snap.activeBoss.shielded
                      ? xboxActive
                        ? 'SHIELD ACTIVE — PRESS [X] PING OR [B] LURE TO BREAK'
                        : 'SHIELD ACTIVE — HIT WITH SONAR PING [1/X] OR LURE [Q/B] TO BREAK'
                      : snap.activeBoss.counterMeasureHint}
                  </div>
                </div>
              )}

              <div className="flex flex-col items-end gap-1.5">
                <div className="px-2.5 py-1.5 bg-[#030806]/90 border border-[#33ff88]/30 text-xs text-right">
                  <div className="text-[10px] sm:text-[11px] text-[#76a68a]">ACTIVE CONTACTS</div>
                  <div className="text-xs sm:text-sm font-semibold tabular-nums text-[#ffb000]">
                    {snap.activeContactsCount.toString().padStart(2, '0')} TRACKED
                  </div>
                </div>

                {snap.contracts.length > 0 && (
                  <div className="hidden sm:block px-2.5 py-1.5 bg-[#030806]/90 border border-[#00e5ff]/30 text-[10px] text-right space-y-0.5 max-w-[230px]">
                    <div className="text-[#00e5ff] tracking-wider">BONUS CONTRACTS</div>
                    {snap.contracts.map((c) => (
                      <div
                        key={c.id}
                        className="flex items-center justify-between gap-2 tabular-nums"
                        style={{
                          color: c.completed ? '#33ff88' : c.failed ? '#ff3b3b' : '#b9dec8',
                        }}
                      >
                        <span className="truncate">{c.label}</span>
                        <span className="shrink-0">
                          {c.completed ? `+${c.rewardCredits}` : c.failed ? 'FAILED' : c.progressText}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 text-[10px] sm:text-[11px] text-[#76a68a]">
              <div className="flex flex-wrap items-center gap-2 sm:gap-3 px-2 sm:px-2.5 py-1 bg-[#030806]/90 border border-[#33ff88]/20">
                <span className="text-[#ffb000]">◆ ? UNKNOWN</span>
                <span aria-hidden="true">·</span>
                <span className="text-[#ff3b3b]">⬢ HOSTILE</span>
                <span aria-hidden="true">·</span>
                <span className="text-[#e879f9]">◈ MIMIC</span>
                <span aria-hidden="true">·</span>
                <span className="text-[#ff8c24]">✕ MINE</span>
                <span aria-hidden="true">·</span>
                <span className="text-[#93a39b]">◌ DECOY</span>
                <span aria-hidden="true">·</span>
                <span className="text-[#33ff88]">◎ FRIENDLY</span>
              </div>
              <div className="hidden sm:block px-2.5 py-1 bg-[#030806]/90 border border-[#33ff88]/20">
                {xboxActive
                  ? 'RS/LS: AIM · RT/A: FIRE TOOL · X: PING · LT: DRONE · B: LURE · Y: TORPEDO · LB/RB: CYCLE · D-PAD: SPECIALS · MENU: PAUSE'
                  : 'L-CLICK/RT: TOOL · R-CLICK/LT: DRONE · X: PING · Q/B: LURE · E/F/R OR D-PAD: SPECIALS'}
              </div>
            </div>
          </div>
        )}

        {/* LIVE WI-FI BASE RAID OVERLAY */}
        {snap && snap.phase === 'RAIDING' && snap.activeRaid && (
          <div className="pointer-events-none absolute inset-0 flex flex-col justify-between p-2.5 sm:p-4">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div className="px-3 py-2 bg-[#030806]/95 border border-[#ff3b3b]/55 text-xs space-y-1 min-w-[200px]">
                <div className="text-[10px] tracking-widest text-[#ffb000]">
                  {snap.activeRaid.role === 'ATTACKER'
                    ? `RAIDING ${snap.activeRaid.defenderCallsign}`
                    : `DEFENDING AGAINST ${snap.activeRaid.attackerCallsign}`}
                </div>
                <div className="flex justify-between gap-4 tabular-nums">
                  <span className="text-[#33ff88]">RAIDER SUB</span>
                  <span className="text-[#d7f5e3]">
                    HP {Math.round(snap.activeRaid.attackerSub.hp)}/{snap.activeRaid.attackerSub.maxHp}
                    {snap.activeRaid.attackerSub.maxShield > 0
                      ? ` · SH ${Math.round(snap.activeRaid.attackerSub.shield)}`
                      : ''}
                  </span>
                </div>
                <div className="flex justify-between gap-4 tabular-nums">
                  <span className="text-[#00e5ff]">
                    DEFENDER BASE
                    {snap.activeRaid.defenderBase.turretTier > 0
                      ? ` (T${snap.activeRaid.defenderBase.turretTier} TURRET)`
                      : ''}
                  </span>
                  <span className="text-[#d7f5e3]">
                    HP {Math.round(snap.activeRaid.defenderBase.hp)}/{snap.activeRaid.defenderBase.maxHp}
                    {snap.activeRaid.defenderBase.maxShield > 0
                      ? ` · SH ${Math.round(snap.activeRaid.defenderBase.shield)}`
                      : ''}
                  </span>
                </div>
              </div>

              <div className="pointer-events-auto flex items-center gap-2">
                <div className="px-3 py-1.5 bg-[#030806]/95 border border-[#ffb000]/50 text-xs text-right tabular-nums">
                  <div className="text-[10px] text-[#76a68a]">RAID TIMER</div>
                  <div className="text-sm font-bold text-[#ffb000]">
                    {formatCountdown(snap.activeRaid.timeRemaining)}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => engineRef.current?.retreatRaid()}
                  className="crt-btn px-3.5 py-2 text-xs tracking-wider text-[#ff3b3b] whitespace-nowrap"
                >
                  RETREAT
                </button>
              </div>
            </div>

            <div className="flex flex-wrap items-end justify-between gap-2 text-[11px]">
              <div className="px-2.5 py-1.5 bg-[#030806]/90 border border-[#33ff88]/25 text-[#9ac2aa] max-w-md space-y-0.5">
                {snap.activeRaid.events.slice(-3).map((ev, idx) => (
                  <div key={idx} className="truncate">
                    {'> '}
                    {ev}
                  </div>
                ))}
              </div>
              <div className="px-2.5 py-1 bg-[#030806]/90 border border-[#33ff88]/25 text-[#00e5ff]">
                {snap.activeRaid.role === 'ATTACKER'
                  ? xboxActive
                    ? 'LS: STEER SUB · RS: AIM · RT/A: SHOOT · X: PING · B: RAID DRONE · Y: TORPEDO · D-PAD: SPECIALS'
                    : 'WASD/LS: STEER SUB · CLICK/RT: SHOOT · Q/B: RAID DRONE · E/F/R: SPECIALS'
                  : xboxActive
                  ? 'RS/LS: AIM · RT/A: FIRE · X: PING · LT: INTERCEPTOR · B: LURE · Y: TORPEDO · D-PAD: SPECIALS'
                  : 'CLICK/RT: PING / DRONE / TORPEDO · Q/B: COUNTER-LURE · E/F/R: BASE SPECIALS'}
              </div>
            </div>
          </div>
        )}

        {/* TITLE SCREEN OVERLAY */}
        {snap && snap.phase === 'TITLE' && (
          <div
            className="stage-modal-overlay z-20 flex flex-col justify-between p-4 sm:p-6 md:p-10 bg-[#030806]/95 md:bg-[#030806]/78 overflow-y-auto"
            role="dialog"
            aria-label="SIGNAL // ZERO Title Screen"
          >
            <div className="max-w-2xl mt-2 md:mt-6 crt-panel-box p-5 md:p-7">
              <SignalZeroLogo />
              <p className="mt-4 text-sm leading-relaxed text-[#b9dec8]">
                Man the abyssal hydrophone console across seven night watches or Endless Abyss.
                Upgrade your tools, base turret, shield, radar clarity, and special abilities—or
                raid nearby players on the same Wi-Fi in live sonar combat.
              </p>

              <div className="mt-5 space-y-3">
                {/* Primary Focal CTA */}
                <div className="flex flex-wrap items-center gap-3">
                  <button
                    type="button"
                    data-start="true"
                    onClick={() => engineRef.current?.startFromTitle()}
                    className="crt-btn crt-btn-primary px-6 py-3 text-sm tracking-widest font-semibold whitespace-nowrap shrink-0 flex items-center gap-2"
                  >
                    <Play className="w-4 h-4" />
                    {snap.hasSavedCareer
                      ? `RESUME WATCH (NIGHT ${snap.shiftNumber.toString().padStart(2, '0')})`
                      : 'BEGIN WATCH'}
                  </button>

                  <button
                    type="button"
                    onClick={() => engineRef.current?.startEndlessMode()}
                    className="crt-btn px-4 py-3 text-xs tracking-wider text-[#ffb000] whitespace-nowrap shrink-0 flex items-center gap-1.5"
                  >
                    <Flame className="w-3.5 h-3.5" />
                    ENDLESS ABYSS
                  </button>
                </div>

                {/* Secondary Station Actions */}
                <div className="flex flex-wrap items-center gap-2 pt-1 border-t border-[#33ff88]/15">
                  <button
                    type="button"
                    data-testid="open-armory-title"
                    onClick={() => setArmoryOpen(true)}
                    className="crt-btn px-3.5 py-2 text-xs tracking-wider text-[#33ff88] whitespace-nowrap shrink-0 flex items-center gap-1.5"
                  >
                    <Wrench className="w-3.5 h-3.5" />
                    ARMORY ({snap.salvageCredits} CR)
                  </button>

                  <button
                    type="button"
                    data-testid="open-wifi-raid-title"
                    onClick={() => setWifiRaidOpen(true)}
                    className="crt-btn px-3.5 py-2 text-xs tracking-wider text-[#00e5ff] whitespace-nowrap shrink-0 flex items-center gap-1.5"
                  >
                    <Swords className="w-3.5 h-3.5" />
                    WI-FI RAID
                    {snap.wifiPeers.length > 0 ? ` (${snap.wifiPeers.length})` : ''}
                  </button>

                  <button
                    type="button"
                    onClick={() => setArchiveTab('BESTIARY')}
                    className="crt-btn px-3.5 py-2 text-xs tracking-wider text-[#d7f5e3] whitespace-nowrap shrink-0 flex items-center gap-1.5"
                  >
                    <BookOpen className="w-3.5 h-3.5" />
                    BESTIARY & NIGHTS
                  </button>
                </div>

                {/* Utility Strip */}
                <div className="flex flex-wrap items-center gap-2 text-xs">
                  <button
                    type="button"
                    data-testid="open-account"
                    onClick={() => setAccountOpen(true)}
                    className="crt-btn px-3 py-1.5 text-xs tracking-wider text-[#ffb000] whitespace-nowrap shrink-0 flex items-center gap-1.5"
                  >
                    <User className="w-3.5 h-3.5" />
                    ACCOUNT
                  </button>

                  <button
                    type="button"
                    data-testid="open-scenario-editor"
                    onClick={() => setScenarioEditorOpen(true)}
                    className="crt-btn px-3 py-1.5 text-xs tracking-wider text-[#00e5ff] whitespace-nowrap shrink-0 flex items-center gap-1.5"
                  >
                    <SlidersHorizontal className="w-3.5 h-3.5" />
                    SCENARIO EDITOR
                  </button>

                  <button
                    type="button"
                    data-testid="open-tutorial-title"
                    onClick={() => engineRef.current?.setTutorialOpen(true)}
                    className="crt-btn px-3 py-1.5 text-xs tracking-wider text-[#33ff88] whitespace-nowrap shrink-0 flex items-center gap-1.5"
                  >
                    <HelpCircle className="w-3.5 h-3.5" />
                    HOW TO PLAY · XBOX
                  </button>

                  {snap.hasSavedCareer && (
                    <button
                      type="button"
                      onClick={() => engineRef.current?.resetCareer(true)}
                      className="crt-btn px-3 py-1.5 text-xs tracking-wider text-[#ffb000] whitespace-nowrap shrink-0 flex items-center gap-1.5"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                      RESET CAREER
                    </button>
                  )}

                  {snap?.pgReturnUrl && (
                    <button
                      type="button"
                      onClick={() => engineRef.current?.returnToPlanetGames()}
                      className="crt-btn px-3 py-1.5 text-xs tracking-wider text-[#00e5ff] whitespace-nowrap shrink-0 flex items-center gap-1.5"
                    >
                      <Wifi className="w-3.5 h-3.5" />
                      RETURN TO PLANET GAMES
                    </button>
                  )}
                </div>
              </div>
            </div>

            <div className="hidden md:flex items-center justify-between gap-4 text-xs tracking-wider text-[#76a68a] mt-4">
              <span className="flex items-center gap-2">
                <Gamepad2 className={`w-3.5 h-3.5 shrink-0 ${snap.gamepadConnected ? 'text-[#33ff88]' : 'text-[#76a68a]'}`} />
                {snap.gamepadConnected
                  ? `${snap.gamepadName || 'XBOX CONTROLLER'} · D-PAD/LS NAV · A SELECT · B BACK · VIEW XBOX GUIDE`
                  : 'XBOX CONTROLLER READY · D-PAD/LS NAV · A SELECT · RS AIM · RT/LT FIRE · VIEW XBOX GUIDE'}
              </span>
              <span className="text-[#00e5ff] shrink-0">
                WI-FI: {snap.wifiConnected ? snap.wifiNetworkTag : 'CONNECTING'} · {snap.wifiPeers.length} PEERS
              </span>
            </div>
          </div>
        )}

        {/* SHIFT BRIEFING MODAL */}
        {snap && snap.phase === 'BRIEFING' && !snap.activeCutscene && !snap.tutorialOpen && (
          <div
            className="stage-modal-overlay z-30 flex items-center justify-center p-4 sm:p-6 bg-[#030806]/88"
            role="dialog"
            aria-modal="true"
            aria-label="Shift Briefing"
          >
            <div className="w-full max-w-xl crt-panel-box p-6 md:p-7">
              <div className="flex items-center justify-between border-b border-[#33ff88]/25 pb-3">
                <div>
                  <div className="text-xs tracking-widest text-[#76a68a]">
                    {snap.isEndless
                      ? `ENDLESS ABYSS · WAVE ${snap.endlessWave.toString().padStart(2, '0')}`
                      : `TERMINAL DISPATCH · NIGHT ${snap.shiftNumber.toString().padStart(2, '0')}/${snap.totalShifts
                          .toString()
                          .padStart(2, '0')}`}
                  </div>
                  <h2 className="mt-1 text-2xl tracking-wider text-[#33ff88] crt-glow-text">
                    {currentShift.codeName}
                  </h2>
                </div>
                <div className="text-right text-xs text-[#ffb000]">
                  <div>WATCH DURATION</div>
                  <div className="text-base tabular-nums">{currentShift.durationSec}S</div>
                </div>
              </div>

              <div className="mt-4 space-y-2.5 text-sm leading-relaxed text-[#d7f5e3]">
                {currentShift.transmissionLog.map((line, i) => (
                  <p key={i} className="text-[#bce2cc]">
                    {'> '}
                    {line}
                  </p>
                ))}
              </div>

              <div className="mt-4 p-3 border border-[#ffb000]/35 bg-[#ffb000]/5 text-xs text-[#ffb000]">
                THREAT ADVISORY: {currentShift.threatBrief}
              </div>

              <div className="mt-6 flex flex-wrap items-center justify-between gap-3">
                <div className="text-xs text-[#76a68a] tabular-nums">
                  HULL: {snap.hull}/{snap.maxHull} · SALVAGE: {snap.salvageCredits} CR
                </div>
                <div className="flex items-center gap-2.5">
                  <button
                    type="button"
                    onClick={() => setArmoryOpen(true)}
                    className="crt-btn px-4 py-2.5 text-xs tracking-wider text-[#33ff88] whitespace-nowrap shrink-0 flex items-center gap-1.5"
                  >
                    <Wrench className="w-3.5 h-3.5" />
                    ARMORY
                  </button>
                  <button
                    type="button"
                    data-start="true"
                    onClick={() => engineRef.current?.beginShift()}
                    className="crt-btn crt-btn-primary px-6 py-2.5 text-sm tracking-widest font-semibold whitespace-nowrap shrink-0"
                  >
                    BEGIN SHIFT
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* BETWEEN-SHIFT UPGRADE TERMINAL */}
        {snap && snap.phase === 'UPGRADE' && (
          <div
            className="stage-modal-overlay z-30 flex items-center justify-center p-4 md:p-6 bg-[#030806]/90 overflow-y-auto"
            role="dialog"
            aria-modal="true"
            aria-label="Between-Shift Upgrade Terminal"
          >
            <ArmoryPanel
              snap={snap}
              embedded
              headerEyebrow={
                snap.isEndless
                  ? `ENDLESS WAVE ${snap.endlessWave.toString().padStart(2, '0')} CLEARED · +${currentShift.completionBonus} CR`
                  : `NIGHT ${snap.shiftNumber.toString().padStart(2, '0')} SURVIVED · +${currentShift.completionBonus} CR BONUS`
              }
              headerTitle="STATION REFIT & ARMORY TERMINAL"
              onUnlockTool={(id) => engineRef.current?.unlockTool(id)}
              onUnlockSpecial={(id) => engineRef.current?.unlockSpecial(id)}
              onBuyUpgrade={(id) => engineRef.current?.buyUpgrade(id)}
              footerActions={
                <>
                  <button
                    type="button"
                    onClick={() => setWifiRaidOpen(true)}
                    className="crt-btn px-3.5 py-2 text-xs text-[#00e5ff] whitespace-nowrap shrink-0"
                  >
                    WI-FI RAID ({snap.wifiPeers.length})
                  </button>
                  <button
                    type="button"
                    onClick={() => engineRef.current?.resetCareer(true)}
                    className="crt-btn px-3.5 py-2 text-xs text-[#ffb000] whitespace-nowrap shrink-0"
                  >
                    RESET CAREER
                  </button>
                  <button
                    type="button"
                    data-start="true"
                    onClick={() => engineRef.current?.proceedToNextShift()}
                    className="crt-btn crt-btn-primary px-5 py-2 text-xs tracking-widest font-semibold whitespace-nowrap shrink-0"
                  >
                    {snap.isEndless
                      ? `NEXT WAVE (${(snap.endlessWave + 1).toString().padStart(2, '0')})`
                      : `NEXT SHIFT (${(snap.shiftNumber + 1).toString().padStart(2, '0')}/07)`}
                  </button>
                </>
              }
            />
          </div>
        )}

        {/* PAUSE MODAL */}
        {snap && snap.phase === 'PAUSED' && (
          <div
            className="stage-modal-overlay z-30 flex items-center justify-center p-4 sm:p-6 bg-[#030806]/88"
            role="dialog"
            aria-modal="true"
            aria-label="Watch Paused"
          >
            <div className="w-full max-w-sm crt-panel-box p-6 text-center">
              <div className="text-xs tracking-widest text-[#76a68a]">CONSOLE SUSPENDED</div>
              <h2 className="mt-1 text-2xl tracking-widest text-[#33ff88] crt-glow-text">
                WATCH PAUSED
              </h2>
              <div className="mt-4 flex justify-center gap-6 text-xs text-[#b9dec8] tabular-nums">
                <span>
                  {snap.isCustomScenario
                    ? 'CUSTOM WATCH'
                    : snap.isEndless
                    ? `ENDLESS WAVE ${snap.endlessWave.toString().padStart(2, '0')}`
                    : `NIGHT ${snap.shiftNumber.toString().padStart(2, '0')}/07`}
                </span>
                <span>T-{formatCountdown(snap.shiftTimeRemaining)}</span>
              </div>

              <div className="mt-6 flex flex-col gap-2">
                <button
                  type="button"
                  data-gamepad-default="true"
                  data-start="true"
                  onClick={() => engineRef.current?.togglePause()}
                  className="crt-btn crt-btn-primary py-2.5 px-4 text-sm tracking-widest whitespace-nowrap"
                >
                  RESUME WATCH
                </button>
                <button
                  type="button"
                  onClick={() => engineRef.current?.restartCurrentShift()}
                  className="crt-btn py-2 px-4 text-xs tracking-widest whitespace-nowrap"
                >
                  RESTART SHIFT
                </button>
                <button
                  type="button"
                  onClick={() => setArmoryOpen(true)}
                  className="crt-btn py-2 px-4 text-xs tracking-widest text-[#33ff88] whitespace-nowrap"
                >
                  ARMORY & UPGRADES ({snap.salvageCredits} CR)
                </button>
                <button
                  type="button"
                  onClick={() => setWifiRaidOpen(true)}
                  className="crt-btn py-2 px-4 text-xs tracking-widest text-[#00e5ff] whitespace-nowrap"
                >
                  WI-FI BASE RAIDING ({snap.wifiPeers.length})
                </button>
                <button
                  type="button"
                  onClick={() => setArchiveTab('BESTIARY')}
                  className="crt-btn py-2 px-4 text-xs tracking-widest text-[#d7f5e3] whitespace-nowrap"
                >
                  HYDROPHONE BESTIARY
                </button>
                <button
                  type="button"
                  onClick={() => engineRef.current?.setTutorialOpen(true)}
                  className="crt-btn py-2 px-4 text-xs tracking-widest text-[#33ff88] whitespace-nowrap"
                >
                  HOW TO PLAY
                </button>
                <button
                  type="button"
                  onClick={() => setScenarioEditorOpen(true)}
                  className="crt-btn py-2 px-4 text-xs tracking-widest text-[#00e5ff] whitespace-nowrap"
                >
                  SCENARIO EDITOR
                </button>
                <button
                  type="button"
                  onClick={() => engineRef.current?.returnToTitle()}
                  className="crt-btn py-2 px-4 text-xs tracking-wider text-[#76a68a] whitespace-nowrap"
                >
                  RETURN TO TITLE
                </button>
                {snap?.pgReturnUrl && (
                  <button
                    type="button"
                    onClick={() => engineRef.current?.returnToPlanetGames()}
                    className="crt-btn py-2 px-4 text-xs tracking-wider text-[#00e5ff] whitespace-nowrap"
                  >
                    RETURN TO PLANET GAMES
                  </button>
                )}
              </div>
              <div className="mt-3 text-[10px] tracking-wider text-[#76a68a]">
                D-PAD / LS MOVE · A SELECT · B / MENU RESUME
              </div>
            </div>
          </div>
        )}

        {/* VICTORY / GAME OVER MODAL */}
        {snap && (snap.phase === 'VICTORY' || snap.phase === 'GAME_OVER') && snap.endSnapshot && (
          <div
            className="stage-modal-overlay z-30 flex items-center justify-center p-4 sm:p-6 bg-[#030806]/90"
            role="dialog"
            aria-modal="true"
            aria-label={snap.phase === 'VICTORY' ? 'Campaign Victory' : 'Station Lost'}
          >
            <div className="w-full max-w-md crt-panel-box p-6 md:p-7">
              <div
                className={`text-xs tracking-widest ${
                  snap.phase === 'VICTORY' ? 'text-[#33ff88]' : 'text-[#ff3b3b]'
                }`}
              >
                {snap.phase === 'VICTORY'
                  ? snap.endSnapshot.isCustomScenario
                    ? 'CUSTOM SIMULATION CLEARED'
                    : 'DAWN RELIEF ARRIVED · ALL 7 NIGHTS CLEARED'
                  : snap.endSnapshot.isEndless
                  ? `ENDLESS ABYSS ENDED AT WAVE ${snap.endSnapshot.endlessWave ?? 1}`
                  : 'CATASTROPHIC HULL FAILURE · SIGNAL LOST'}
              </div>
              <h2
                className={`mt-1 text-2xl md:text-3xl tracking-wider ${
                  snap.phase === 'VICTORY'
                    ? 'text-[#33ff88] crt-glow-text'
                    : 'text-[#ff3b3b] crt-glow-crimson'
                }`}
              >
                {snap.phase === 'VICTORY' ? 'STATION SURVIVED' : 'HULL BREACHED'}
              </h2>

              <div className="mt-5 grid grid-cols-3 gap-2.5 text-center">
                <div className="border border-[#33ff88]/25 bg-[#050e0a] p-2.5">
                  <div className="text-[10px] text-[#76a68a]">
                    {snap.endSnapshot.isCustomScenario
                      ? 'SCENARIO'
                      : snap.endSnapshot.isEndless
                      ? 'WAVE'
                      : 'SHIFT'}
                  </div>
                  <div className="mt-1 text-lg text-[#d7f5e3] tabular-nums">
                    {snap.endSnapshot.isCustomScenario
                      ? 'CUSTOM'
                      : snap.endSnapshot.isEndless
                      ? `W-${(snap.endSnapshot.endlessWave ?? 1).toString().padStart(2, '0')}`
                      : `${snap.endSnapshot.shiftReached.toString().padStart(2, '0')}/${snap.endSnapshot.totalShifts
                          .toString()
                          .padStart(2, '0')}`}
                  </div>
                </div>
                <div className="border border-[#33ff88]/25 bg-[#050e0a] p-2.5">
                  <div className="text-[10px] text-[#76a68a]">HOSTILES</div>
                  <div className="mt-1 text-lg text-[#ff3b3b] tabular-nums">
                    {snap.endSnapshot.hostilesNeutralized}
                  </div>
                </div>
                <div className="border border-[#33ff88]/25 bg-[#050e0a] p-2.5">
                  <div className="text-[10px] text-[#76a68a]">SALVAGE</div>
                  <div className="mt-1 text-lg text-[#ffb000] tabular-nums">
                    {snap.endSnapshot.salvageEarned}
                  </div>
                </div>
              </div>

              <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
                <button
                  type="button"
                  onClick={() => engineRef.current?.returnToTitle()}
                  className="crt-btn px-4 py-2.5 text-xs tracking-wider text-[#76a68a] whitespace-nowrap shrink-0"
                >
                  TITLE SCREEN
                </button>
                <button
                  type="button"
                  data-start="true"
                  onClick={() => engineRef.current?.playAgainFromEnd()}
                  className="crt-btn crt-btn-primary px-6 py-2.5 text-sm tracking-widest font-semibold whitespace-nowrap shrink-0"
                >
                  PLAY AGAIN
                </button>
                {snap?.pgReturnUrl && (
                  <button
                    type="button"
                    onClick={() => engineRef.current?.returnToPlanetGames()}
                    className="crt-btn px-4 py-2.5 text-xs tracking-wider text-[#00e5ff] whitespace-nowrap shrink-0"
                  >
                    RETURN TO PLANET GAMES
                  </button>
                )}
              </div>
            </div>
          </div>
        )}

        {/* INCOMING WI-FI RAID ALERT */}
        {snap && snap.incomingRaidAlert && snap.phase !== 'RAIDING' && (
          <div
            className="fixed top-4 left-1/2 -translate-x-1/2 z-50 w-[min(92vw,480px)] crt-panel-box border-[#ff3b3b] bg-[#160608]/95 p-4"
            role="alertdialog"
            aria-label="Incoming Wi-Fi Base Raid"
          >
            <div className="flex items-start gap-3">
              <ShieldAlert className="w-6 h-6 text-[#ff3b3b] shrink-0 mt-0.5" />
              <div className="flex-1 min-w-0">
                <div className="text-xs tracking-widest text-[#ffb000]">
                  INCOMING WI-FI BASE RAID
                </div>
                <div className="mt-0.5 text-sm font-bold text-[#d7f5e3]">
                  {snap.incomingRaidAlert.attackerCallsign} (PWR {snap.incomingRaidAlert.attackerPower}) IS ATTACKING YOUR STATION
                </div>
                <div className="mt-3 flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    data-gamepad-default="true"
                    onClick={() => engineRef.current?.acceptIncomingRaid()}
                    className="crt-btn crt-btn-primary px-4 py-1.5 text-xs tracking-wider font-semibold whitespace-nowrap"
                  >
                    MAN BATTLE STATIONS
                  </button>
                  <button
                    type="button"
                    onClick={() => engineRef.current?.dismissIncomingRaidAlert()}
                    className="crt-btn px-3 py-1.5 text-xs text-[#9ac2aa] whitespace-nowrap"
                  >
                    LET AUTO-DEFENSE HANDLE [B]
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* RAID OUTCOME MODAL */}
        {snap && snap.lastRaidOutcome && (
          <div
            className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#030806]/85"
            role="dialog"
            aria-modal="true"
            aria-label="Wi-Fi Raid Outcome"
          >
            <div className="w-full max-w-md crt-panel-box p-6 space-y-4">
              <div
                className={`text-xs tracking-widest ${
                  snap.lastRaidOutcome.youWon ? 'text-[#33ff88]' : 'text-[#ff3b3b]'
                }`}
              >
                WI-FI RAID CONCLUDED
              </div>
              <h2
                className={`text-2xl tracking-wider ${
                  snap.lastRaidOutcome.youWon
                    ? 'text-[#33ff88] crt-glow-text'
                    : 'text-[#ff3b3b] crt-glow-crimson'
                }`}
              >
                {snap.lastRaidOutcome.youWon ? 'RAID VICTORY' : 'BASE RAID LOST'}
              </h2>
              <p className="text-xs text-[#b9dec8] leading-relaxed">
                {snap.lastRaidOutcome.reason} Opponent: {snap.lastRaidOutcome.opponentCallsign}.
              </p>
              <div className="border border-[#33ff88]/25 bg-[#050e0a] p-3 flex items-center justify-between text-xs">
                <span className="text-[#76a68a]">SALVAGE SPOILS</span>
                <span
                  className={`text-base font-bold tabular-nums ${
                    snap.lastRaidOutcome.salvageDelta >= 0 ? 'text-[#33ff88]' : 'text-[#ff3b3b]'
                  }`}
                >
                  {snap.lastRaidOutcome.salvageDelta >= 0 ? '+' : ''}
                  {snap.lastRaidOutcome.salvageDelta} CR
                </span>
              </div>
              <button
                type="button"
                data-gamepad-default="true"
                onClick={() => engineRef.current?.dismissRaidOutcome()}
                className="crt-btn crt-btn-primary w-full py-2 text-xs tracking-widest font-semibold"
              >
                CONTINUE [A / B]
              </button>
            </div>
          </div>
        )}

        {/* SKIPPABLE CUTSCENE OVERLAY */}
        {snap && snap.activeCutscene && (
          <CutsceneOverlay
            sequence={
              (
                {
                  prologue: PROLOGUE_CUTSCENE,
                  boss_siren: SIREN_CUTSCENE,
                  boss_dredger: DREDGER_CUTSCENE,
                  dawn_victory: DAWN_VICTORY_CUTSCENE,
                } as Record<CutsceneId, typeof PROLOGUE_CUTSCENE>
              )[snap.activeCutscene]
            }
            onTickSound={() => engineRef.current?.playCutsceneTick()}
            onComplete={() => engineRef.current?.dismissCutscene(false)}
            onSkip={() => engineRef.current?.dismissCutscene(true)}
          />
        )}

        {/* SKIPPABLE HOW TO PLAY / TUTORIAL MODAL */}
        {snap && snap.tutorialOpen && !snap.activeCutscene && (
          <TutorialModal
            primaryLabel={
              snap.phase === 'BRIEFING'
                ? 'CONTINUE TO BRIEFING'
                : snap.phase === 'PLAYING'
                ? 'RESUME WATCH'
                : 'GOT IT'
            }
            gamepadConnected={snap.gamepadConnected}
            gamepadName={snap.gamepadName}
            onStartOrClose={() => engineRef.current?.setTutorialOpen(false)}
            onSkip={() => engineRef.current?.setTutorialOpen(false)}
          />
        )}
      </main>

      {/* RIGHT SIDEBAR: 30% COMMAND CONSOLE */}
      <aside className="hud-sidebar" aria-label="Station Command Console">
        {/* Header */}
        <div className="flex items-start justify-between gap-2 border-b border-[#33ff88]/25 pb-2.5">
          <div className="min-w-0">
            <h1 className="text-xl tracking-widest text-[#33ff88] crt-glow-text leading-none">
              SIGNAL // ZERO
            </h1>
            <div className="mt-1.5 flex items-center gap-1.5 text-xs text-[#76a68a]">
              <span className="shrink-0">
                {snap?.phase === 'RAIDING'
                  ? 'WI-FI RAID'
                  : snap?.isCustomScenario
                  ? 'CUSTOM'
                  : snap?.isEndless
                  ? `WAVE ${snap.endlessWave.toString().padStart(2, '0')}`
                  : `NIGHT ${snap ? snap.shiftNumber.toString().padStart(2, '0') : '01'}/07`}
              </span>
              <span aria-hidden="true">·</span>
              <span className="text-[#d7f5e3] truncate">
                {snap?.phase === 'RAIDING'
                  ? snap.callsign
                  : snap
                  ? snap.shiftCodeName
                  : 'TRENCH CALM'}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <div className="text-right mr-1">
              <div className="text-[10px] text-[#76a68a]">
                {snap?.phase === 'RAIDING'
                  ? 'RAID'
                  : snap?.isBossOvertime
                  ? 'OVERTIME'
                  : 'TIMER'}
              </div>
              <div
                className={`text-sm font-bold tabular-nums ${
                  snap?.isBossOvertime ? 'text-[#ff3b3b]' : 'text-[#33ff88]'
                }`}
                data-testid="shift-timer"
              >
                {snap?.phase === 'RAIDING' && snap.activeRaid
                  ? formatCountdown(snap.activeRaid.timeRemaining)
                  : snap?.isBossOvertime
                  ? 'BOSS'
                  : snap
                  ? formatCountdown(snap.shiftTimeRemaining)
                  : '01:15'}
              </div>
            </div>

            <button
              type="button"
              tabIndex={-1}
              aria-label="Wi-Fi Base Raid"
              title="Wi-Fi Base Raiding"
              disabled={snap?.phase === 'PLAYING' || snap?.phase === 'RAIDING'}
              onClick={(e) => {
                e.currentTarget.blur();
                setWifiRaidOpen(true);
              }}
              className="crt-btn w-8 h-8 flex items-center justify-center shrink-0"
            >
              <Wifi className={`w-3.5 h-3.5 ${snap?.wifiPeers.length ? 'text-[#33ff88]' : 'text-[#00e5ff]'}`} />
            </button>

            <button
              type="button"
              tabIndex={-1}
              aria-label="How to play"
              title="How to Play Guide"
              onClick={(e) => {
                e.currentTarget.blur();
                engineRef.current?.setTutorialOpen(true);
              }}
              className="crt-btn w-8 h-8 flex items-center justify-center shrink-0"
            >
              <HelpCircle className="w-3.5 h-3.5 text-[#00e5ff]" />
            </button>

            <button
              type="button"
              tabIndex={-1}
              aria-label={snap?.muted ? 'Unmute audio' : 'Mute audio'}
              title="Toggle Mute [M]"
              onClick={(e) => {
                e.currentTarget.blur();
                engineRef.current?.toggleMute();
              }}
              className="crt-btn w-8 h-8 flex items-center justify-center shrink-0"
            >
              {snap?.muted ? (
                <VolumeX className="w-3.5 h-3.5 text-[#ffb000]" />
              ) : (
                <Volume2 className="w-3.5 h-3.5 text-[#33ff88]" />
              )}
            </button>

            <button
              type="button"
              tabIndex={-1}
              disabled={!snap || (snap.phase !== 'PLAYING' && snap.phase !== 'PAUSED')}
              aria-label={snap?.phase === 'PAUSED' ? 'Resume watch' : 'Pause watch'}
              title="Pause Watch [P]"
              onClick={(e) => {
                e.currentTarget.blur();
                engineRef.current?.togglePause();
              }}
              className="crt-btn w-8 h-8 flex items-center justify-center shrink-0"
            >
              {snap?.phase === 'PAUSED' ? (
                <Play className="w-3.5 h-3.5 text-[#33ff88]" />
              ) : (
                <Pause className="w-3.5 h-3.5 text-[#33ff88]" />
              )}
            </button>
          </div>
        </div>

        {/* Status Bars */}
        <div className="space-y-2 border-b border-[#33ff88]/20 pb-2.5">
          <div>
            <div className="flex items-center justify-between text-xs mb-1">
              <span className="text-[#76a68a] tracking-wider">HULL INTEGRITY</span>
              <span className="tabular-nums font-semibold" style={{ color: hullColor }}>
                {snap ? `${snap.hull}/${snap.maxHull}` : '100/100'} · {hullStatus.label}
              </span>
            </div>
            <SegmentedMeter
              value={snap?.hull ?? 100}
              max={snap?.maxHull ?? 100}
              ghostValue={snap?.hullGhost ?? 100}
              fillColor={hullColor}
            />
          </div>

          {snap && snap.maxShield > 0 && (
            <div>
              <div className="flex items-center justify-between text-xs mb-1">
                <span className="text-[#76a68a] tracking-wider">AEGIS SHIELD</span>
                <span className="tabular-nums font-semibold text-[#00e5ff]">
                  {snap.shield}/{snap.maxShield}
                </span>
              </div>
              <SegmentedMeter value={snap.shield} max={snap.maxShield} fillColor="#00e5ff" />
            </div>
          )}

          <div>
            <div className="flex items-center justify-between text-xs mb-1">
              <span className="text-[#76a68a] tracking-wider">
                REACTOR (+{snap ? snap.energyRegen.toFixed(1) : '6.0'}/S)
              </span>
              <span className="tabular-nums font-semibold" style={{ color: energyColor }}>
                {snap ? `${snap.energy}/${snap.maxEnergy}` : '100/100'} · {energyStatus.label}
              </span>
            </div>
            <SegmentedMeter
              value={snap?.energy ?? 100}
              max={snap?.maxEnergy ?? 100}
              fillColor={energyColor}
            />
          </div>

          <div className="flex items-center justify-between text-xs pt-0.5">
            <span className="text-[#76a68a]">SALVAGE CREDITS</span>
            <span className="text-sm font-bold text-[#ffb000] tabular-nums" data-testid="salvage-credits">
              {snap?.salvageCredits ?? 0} CR
            </span>
          </div>
        </div>

        {/* Active Tools & Special Abilities */}
        <div className="space-y-1.5 border-b border-[#33ff88]/20 pb-2.5">
          <div className="flex items-center justify-between text-[11px] text-[#76a68a] tracking-wider">
            <span>ACTIVE TOOLS</span>
            <span>
              {xboxActive
                ? 'LB / RB CYCLE · RT FIRE'
                : visibleTools.map((t) => t.keyLabel).join(' ')}
            </span>
          </div>

          <div className="space-y-1.5">
            {visibleTools.map((ab) => {
              const cd = snap ? snap.cooldowns[ab.id] : 0;
              const maxCd = snap ? snap.maxCooldowns[ab.id] : 1;
              const cdPct = maxCd > 0 ? Math.min(100, (cd / maxCd) * 100) : 0;
              const isActive = snap?.activeAbility === ab.id;
              const lowEnergy = snap ? snap.energy < ab.energyCost : false;
              const padBtn = xboxToolButton[ab.id];

              return (
                <button
                  key={ab.id}
                  type="button"
                  onClick={() => selectAbility(ab.id)}
                  className={`crt-btn w-full text-left px-2.5 py-1.5 flex flex-col gap-0.5 ${
                    isActive ? 'crt-btn-ability-active' : ''
                  }`}
                >
                  {cd > 0 && (
                    <div
                      className="pointer-events-none absolute inset-y-0 left-0 bg-[#33ff88]/15"
                      style={{ width: `${cdPct}%` }}
                    />
                  )}
                  <div className="relative flex items-center justify-between gap-2 w-full">
                    <span
                      className="text-xs font-semibold tracking-wider whitespace-nowrap"
                      style={{ color: ab.accent }}
                    >
                      {xboxActive ? `[${padBtn}]` : `${ab.keyLabel}/${padBtn}`} {ab.name}
                    </span>
                    <span
                      className={`text-xs tabular-nums whitespace-nowrap ${
                        lowEnergy ? 'text-[#ff3b3b]' : 'text-[#d7f5e3]'
                      }`}
                    >
                      {cd > 0 ? `CD ${cd.toFixed(1)}S` : `-${ab.energyCost}E`}
                    </span>
                  </div>
                  <div className="relative text-[10px] text-[#76a68a] truncate">
                    {ab.description}
                  </div>
                </button>
              );
            })}
          </div>

          {visibleSpecials.length > 0 && (
            <div className="pt-1 space-y-1">
              <div className="text-[10px] tracking-wider text-[#ffb000]">SPECIAL ABILITIES</div>
              <div className="grid grid-cols-3 gap-1.5">
                {visibleSpecials.map((sp) => {
                  const cd = snap ? snap.specialCooldowns[sp.id] : 0;
                  const lowE = snap ? snap.energy < sp.energyCost : false;
                  const padKey = xboxSpecialButton[sp.id];
                  return (
                    <button
                      key={sp.id}
                      type="button"
                      disabled={cd > 0 || lowE}
                      onClick={() => triggerSpecial(sp.id)}
                      title={`${sp.name} (${sp.keyLabel} / ${padKey}) -${sp.energyCost}E`}
                      className="crt-btn px-2 py-1.5 text-center flex flex-col items-center gap-0.5"
                    >
                      <span
                        className="text-[10px] font-semibold whitespace-nowrap"
                        style={{ color: sp.accent }}
                      >
                        {xboxActive ? `[${padKey}]` : `${sp.keyLabel}/${padKey}`}{' '}
                        {sp.id === 'EMP_BURST' ? 'EMP' : sp.id === 'OVERCLOCK' ? 'SURGE' : 'SEAL'}
                      </span>
                      <span className="text-[10px] tabular-nums text-[#d7f5e3]">
                        {cd > 0 ? `${cd.toFixed(0)}S` : `-${sp.energyCost}E`}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        {/* Live Event Log */}
        <div className="flex-1 min-h-0 flex flex-col">
          <div className="flex items-center justify-between text-[11px] text-[#76a68a] tracking-wider mb-1">
            <span>HYDROPHONE EVENT LOG</span>
            <span className="tabular-nums">{snap?.logs.length ?? 0} ENTRIES</span>
          </div>
          <div
            className="event-log-scroll border border-[#33ff88]/20 bg-[#030806] p-2.5 space-y-1.5 text-xs"
            data-testid="event-log"
            aria-live="polite"
          >
            {(!snap || snap.logs.length === 0) && (
              <div className="text-[#76a68a]">
                {'> '}AWAITING SHIFT COMMENCEMENT...
              </div>
            )}
            {snap?.logs.map((entry) => {
              const color =
                entry.severity === 'danger'
                  ? '#ff3b3b'
                  : entry.severity === 'warn'
                  ? '#ffb000'
                  : entry.severity === 'success'
                  ? '#33ff88'
                  : '#9dc6ae';
              return (
                <div key={entry.id} className="leading-snug" style={{ color }}>
                  <span className="text-[#5d856d] mr-1.5 tabular-nums">[{entry.timestamp}]</span>
                  <span>{entry.text}</span>
                </div>
              );
            })}
          </div>
        </div>
      </aside>

      {/* STANDALONE ARMORY MODAL */}
      {armoryOpen && snap && (
        <ArmoryModal
          snap={snap}
          onUnlockTool={(id) => engineRef.current?.unlockTool(id)}
          onUnlockSpecial={(id) => engineRef.current?.unlockSpecial(id)}
          onBuyUpgrade={(id) => engineRef.current?.buyUpgrade(id)}
          onClose={() => setArmoryOpen(false)}
        />
      )}

      {/* SAME-WI-FI RAID CONSOLE MODAL */}
      {wifiRaidOpen && snap && (
        <WifiRaidModal
          snap={snap}
          onSetCallsign={(name) => engineRef.current?.setCallsign(name)}
          onSetSectorFreq={(freq) => engineRef.current?.setSectorFreq(freq)}
          onLaunchRaid={(targetId) => engineRef.current?.launchWifiRaid(targetId)}
          onClose={() => setWifiRaidOpen(false)}
        />
      )}

      {/* ACCOUNT LINKING MODAL */}
      {accountOpen && snap && (
        <AccountModal
          snap={snap}
          onClose={() => setAccountOpen(false)}
          onSignUp={(u, p, d, a) => engineRef.current?.accountSignUp(u, p, d, a) ?? Promise.resolve({ ok: false, error: 'Engine unavailable' })}
          onSignIn={(u, p) => engineRef.current?.accountSignIn(u, p) ?? Promise.resolve({ ok: false, error: 'Engine unavailable', save: null })}
          onLinkPlanet={(key, pw) => engineRef.current?.accountLinkPlanet(key, pw) ?? Promise.resolve({ ok: false, error: 'Engine unavailable' })}
          onUnlinkPlanet={() => engineRef.current?.accountUnlinkPlanet() ?? Promise.resolve({ ok: false, error: 'Engine unavailable' })}
          onUpdateProfile={(name, avatar) => engineRef.current?.accountUpdateProfile(name, avatar) ?? Promise.resolve({ ok: false, error: 'Engine unavailable' })}
          onLogout={() => engineRef.current?.accountLogout() ?? Promise.resolve()}
          onDelete={() => engineRef.current?.accountDelete() ?? Promise.resolve({ ok: false, error: 'Engine unavailable' })}
          onUploadLocal={() => engineRef.current?.accountUploadLocal() ?? Promise.resolve({ ok: false })}
          onPreviewPlanet={(key) => engineRef.current?.accountPreviewPlanet(key) ?? Promise.resolve({ ok: false })}
        />
      )}

      {/* BESTIARY & WATCH SELECT MODAL */}
      {archiveTab && snap && (
        <BestiaryAndShiftsModal
          snap={snap}
          initialTab={archiveTab}
          onStartShift={(shiftIndex) => {
            setArchiveTab(null);
            engineRef.current?.startCampaignShift(shiftIndex);
          }}
          onStartEndless={() => {
            setArchiveTab(null);
            engineRef.current?.startEndlessMode();
          }}
          onClose={() => setArchiveTab(null)}
        />
      )}

      {/* CUSTOM SCENARIO EDITOR MODAL */}
      {scenarioEditorOpen && (
        <ScenarioEditorModal
          onClose={() => setScenarioEditorOpen(false)}
          onLaunchScenario={handleLaunchCustomScenario}
        />
      )}
    </div>
  );
}
