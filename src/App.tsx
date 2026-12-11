import { useEffect, useRef, useState } from 'react';
import { Volume2, VolumeX, Pause, Play, RotateCcw, SlidersHorizontal, HelpCircle } from 'lucide-react';
import {
  DAWN_VICTORY_CUTSCENE,
  DREDGER_CUTSCENE,
  PROLOGUE_CUTSCENE,
  SIREN_CUTSCENE,
} from './data/cutscenes';
import { SHIFTS } from './data/shifts';
import { UPGRADE_CATALOG, getNextUpgradeCost, computeStationStats } from './data/upgrades';
import { GameEngine } from './engine/GameEngine';
import { ABILITY_COSTS } from './engine/radarMath';
import {
  formatCountdown,
  formatCursorTelemetry,
  getEnergyStatusLabel,
  getFilledSegmentCount,
  getHullStatusLabel,
  HUD_SEGMENTS,
} from './ui/HUDManager';
import { CutsceneOverlay } from './ui/CutsceneOverlay';
import { ScenarioEditorModal } from './ui/ScenarioEditorModal';
import { TutorialModal } from './ui/TutorialModal';
import type {
  AbilityMode,
  CustomScenarioConfig,
  CutsceneId,
  HUDStateSnapshot,
  UpgradeId,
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
        return (
          <div
            key={idx}
            className="segment-cell"
            style={{ backgroundColor: bg }}
          />
        );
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

  const currentShift =
    snap && snap.shiftNumber > 0 ? SHIFTS[snap.shiftNumber - 1] ?? SHIFTS[0] : SHIFTS[0];
  const stats = snap
    ? computeStationStats(snap.upgrades)
    : computeStationStats({
        sweep_motor: 0,
        reactor_caps: 0,
        interceptor_thrusters: 0,
        hull_reinforcement: 0,
      });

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

  const handleLaunchCustomScenario = (scenario: CustomScenarioConfig) => {
    setScenarioEditorOpen(false);
    engineRef.current?.startCustomScenario(scenario);
  };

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

        {/* Non-blocking telemetry & Boss health bar overlay */}
        {snap && snap.phase === 'PLAYING' && (
          <div className="pointer-events-none absolute inset-0 flex flex-col justify-between p-2.5 sm:p-4">
            <div className="flex flex-wrap items-start justify-between gap-2 sm:gap-4">
              <div className="px-2.5 py-1.5 bg-[#030806]/90 border border-[#33ff88]/30 text-xs tracking-wider text-[#33ff88]">
                <div className="text-[10px] sm:text-[11px] text-[#76a68a]">SECTOR TELEMETRY</div>
                <div className="text-xs sm:text-sm font-semibold tabular-nums" data-testid="cursor-readout">
                  {formatCursorTelemetry(snap)}
                </div>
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

                  {/* Multi-phase segmented bar with threshold dividers */}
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
                      ? 'SHIELD ACTIVE — HIT WITH SONAR PING [1] OR LURE [Q] TO BREAK'
                      : snap.activeBoss.counterMeasureHint}
                  </div>
                </div>
              )}

              <div className="px-2.5 py-1.5 bg-[#030806]/90 border border-[#33ff88]/30 text-xs text-right">
                <div className="text-[10px] sm:text-[11px] text-[#76a68a]">ACTIVE CONTACTS</div>
                <div className="text-xs sm:text-sm font-semibold tabular-nums text-[#ffb000]">
                  {snap.activeContactsCount.toString().padStart(2, '0')} TRACKED
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 text-[10px] sm:text-[11px] text-[#76a68a]">
              <div className="flex flex-wrap items-center gap-2 sm:gap-3 px-2 sm:px-2.5 py-1 bg-[#030806]/90 border border-[#33ff88]/20">
                <span className="text-[#ffb000]">◆ ? UNKNOWN</span>
                <span aria-hidden="true">·</span>
                <span className="text-[#ff3b3b]">⬢ HOSTILE</span>
                <span aria-hidden="true">·</span>
                <span className="text-[#93a39b]">◌ ECHO DECOY</span>
                <span aria-hidden="true">·</span>
                <span className="text-[#33ff88]">◎ FRIENDLY</span>
              </div>
              <div className="hidden sm:block px-2.5 py-1 bg-[#030806]/90 border border-[#33ff88]/20">
                L-CLICK: ACTIVE TOOL · R-CLICK / SPACE: INTERCEPTOR · Q: LURE
              </div>
            </div>
          </div>
        )}

        {/* TITLE SCREEN OVERLAY */}
        {snap && snap.phase === 'TITLE' && (
          <div
            className="stage-modal-overlay z-20 flex flex-col justify-between p-4 sm:p-6 md:p-10 bg-[#030806]/95 md:bg-[#030806]/78"
            role="dialog"
            aria-label="SIGNAL // ZERO Title Screen"
          >
            <div className="max-w-xl mt-4 md:mt-8 crt-panel-box p-6 md:p-7">
              <SignalZeroLogo />
              <p className="mt-4 text-sm leading-relaxed text-[#b9dec8]">
                Man the abyssal hydrophone console across seven escalating night watches.
                Sweep contacts fade in the dark—ping signatures with active sonar to separate
                hostiles from thermocline decoys and friendly pods before launching interceptors.
              </p>

              <div className="mt-6 flex flex-wrap items-center gap-3">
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
                  data-testid="open-tutorial-title"
                  onClick={() => engineRef.current?.setTutorialOpen(true)}
                  className="crt-btn px-4 py-3 text-xs tracking-wider text-[#33ff88] whitespace-nowrap shrink-0 flex items-center gap-1.5"
                >
                  <HelpCircle className="w-3.5 h-3.5" />
                  HOW TO PLAY
                </button>

                <button
                  type="button"
                  data-testid="open-scenario-editor"
                  onClick={() => setScenarioEditorOpen(true)}
                  className="crt-btn px-4 py-3 text-xs tracking-wider text-[#00e5ff] whitespace-nowrap shrink-0 flex items-center gap-1.5"
                >
                  <SlidersHorizontal className="w-3.5 h-3.5" />
                  SCENARIO EDITOR
                </button>

                {snap.hasSavedCareer && (
                  <button
                    type="button"
                    onClick={() => engineRef.current?.resetCareer(true)}
                    className="crt-btn px-4 py-3 text-xs tracking-wider text-[#ffb000] whitespace-nowrap shrink-0 flex items-center gap-1.5"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    RESET CAREER
                  </button>
                )}
              </div>
            </div>

            <div className="hidden md:block text-xs tracking-wider text-[#76a68a]">
              L-Click Sonar Ping · R-Click / Space Interceptor · Q Acoustic Lure · P Pause · M Mute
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
                    TERMINAL DISPATCH · NIGHT {snap.shiftNumber.toString().padStart(2, '0')}/
                    {snap.totalShifts.toString().padStart(2, '0')}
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

              <div className="mt-6 flex items-center justify-between gap-4">
                <div className="text-xs text-[#76a68a] tabular-nums">
                  HULL: {snap.hull}/{snap.maxHull} · SALVAGE: {snap.salvageCredits} CR
                </div>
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
        )}

        {/* BETWEEN-SHIFT UPGRADE TERMINAL */}
        {snap && snap.phase === 'UPGRADE' && (
          <div
            className="stage-modal-overlay z-30 flex items-center justify-center p-4 md:p-6 bg-[#030806]/90 overflow-y-auto"
            role="dialog"
            aria-modal="true"
            aria-label="Between-Shift Upgrade Terminal"
          >
            <div className="w-full max-w-2xl crt-panel-box p-5 md:p-6 my-auto">
              <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#33ff88]/25 pb-3">
                <div>
                  <div className="text-xs tracking-widest text-[#33ff88]">
                    NIGHT {snap.shiftNumber.toString().padStart(2, '0')} SURVIVED · +{currentShift.completionBonus} CR BONUS
                  </div>
                  <h2 className="mt-0.5 text-xl md:text-2xl tracking-wider text-[#d7f5e3]">
                    STATION REFIT & UPGRADE TERMINAL
                  </h2>
                </div>
                <div className="text-right">
                  <div className="text-xs text-[#76a68a]">AVAILABLE SALVAGE</div>
                  <div className="text-xl font-bold text-[#ffb000] tabular-nums" data-testid="upgrade-salvage">
                    {snap.salvageCredits} CR
                  </div>
                </div>
              </div>

              <div className="mt-4 grid grid-cols-1 sm:grid-cols-2 gap-3">
                {UPGRADE_CATALOG.map((u) => {
                  const tier = snap.upgrades[u.id];
                  const nextCost = getNextUpgradeCost(u.id, tier);
                  const maxed = nextCost === null;
                  const canAfford = !maxed && snap.salvageCredits >= nextCost;

                  return (
                    <div
                      key={u.id}
                      className="border border-[#33ff88]/25 bg-[#050e0a] p-3.5 flex flex-col justify-between gap-3"
                    >
                      <div>
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-sm font-semibold text-[#33ff88]">
                            {u.name}
                          </span>
                          <span className="text-xs text-[#76a68a] tabular-nums">
                            TIER {tier}/{u.maxTier}
                          </span>
                        </div>
                        <p className="mt-1 text-xs text-[#9ac2aa] leading-snug">
                          {u.description}
                        </p>
                        <div className="mt-1.5 text-[11px] text-[#00e5ff]">
                          {u.effectPerTier}
                        </div>
                      </div>

                      <div className="flex items-center justify-between gap-3 pt-1">
                        <div className="flex items-center gap-1" aria-hidden="true">
                          {Array.from({ length: u.maxTier }).map((_, i) => (
                            <span
                              key={i}
                              className="w-4 h-2 border border-[#33ff88]/40"
                              style={{
                                backgroundColor:
                                  i < tier ? '#33ff88' : 'rgba(51, 255, 136, 0.08)',
                              }}
                            />
                          ))}
                        </div>

                        <button
                          type="button"
                          disabled={!canAfford}
                          onClick={() => engineRef.current?.buyUpgrade(u.id as UpgradeId)}
                          className="crt-btn px-3 py-1.5 text-xs tracking-wider whitespace-nowrap shrink-0"
                        >
                          {maxed ? 'MAXED' : `INSTALL (${nextCost} CR)`}
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>

              <div className="mt-5 flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-[#33ff88]/20">
                <div className="flex items-center gap-4 text-xs text-[#76a68a] tabular-nums">
                  <span>
                    HULL: {snap.hull}/{snap.maxHull}
                  </span>
                  <span>SWEEP: {Math.round(stats.sweepSpeedDegPerSec)}°/S</span>
                  <span>
                    ENERGY: {stats.maxEnergy} (+{stats.energyRegenPerSec.toFixed(1)}/S)
                  </span>
                </div>

                <div className="flex items-center gap-2.5">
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
                    NEXT SHIFT ({(snap.shiftNumber + 1).toString().padStart(2, '0')}/07)
                  </button>
                </div>
              </div>
            </div>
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
              <div className="text-xs tracking-widest text-[#76a68a]">
                CONSOLE SUSPENDED
              </div>
              <h2 className="mt-1 text-2xl tracking-widest text-[#33ff88] crt-glow-text">
                WATCH PAUSED
              </h2>
              <div className="mt-4 flex justify-center gap-6 text-xs text-[#b9dec8] tabular-nums">
                <span>
                  {snap.isCustomScenario
                    ? 'CUSTOM WATCH'
                    : `NIGHT ${snap.shiftNumber.toString().padStart(2, '0')}/07`}
                </span>
                <span>T-{formatCountdown(snap.shiftTimeRemaining)}</span>
              </div>

              <div className="mt-6 flex flex-col gap-2.5">
                <button
                  type="button"
                  onClick={() => engineRef.current?.togglePause()}
                  className="crt-btn crt-btn-primary py-2.5 px-4 text-sm tracking-widest whitespace-nowrap"
                >
                  RESUME WATCH
                </button>
                <button
                  type="button"
                  onClick={() => engineRef.current?.restartCurrentShift()}
                  className="crt-btn py-2.5 px-4 text-xs tracking-widest whitespace-nowrap"
                >
                  RESTART SHIFT
                </button>
                <button
                  type="button"
                  onClick={() => engineRef.current?.setTutorialOpen(true)}
                  className="crt-btn py-2.5 px-4 text-xs tracking-widest text-[#33ff88] whitespace-nowrap"
                >
                  HOW TO PLAY
                </button>
                <button
                  type="button"
                  onClick={() => setScenarioEditorOpen(true)}
                  className="crt-btn py-2.5 px-4 text-xs tracking-widest text-[#00e5ff] whitespace-nowrap"
                >
                  SCENARIO EDITOR
                </button>
                <button
                  type="button"
                  onClick={() => engineRef.current?.returnToTitle()}
                  className="crt-btn py-2.5 px-4 text-xs tracking-widest text-[#76a68a] whitespace-nowrap"
                >
                  RETURN TO TITLE
                </button>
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
                    {snap.endSnapshot.isCustomScenario ? 'SCENARIO' : 'SHIFT'}
                  </div>
                  <div className="mt-1 text-lg text-[#d7f5e3] tabular-nums">
                    {snap.endSnapshot.isCustomScenario
                      ? 'CUSTOM'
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
              </div>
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
            onStartOrClose={() => engineRef.current?.setTutorialOpen(false)}
            onSkip={() => engineRef.current?.setTutorialOpen(false)}
          />
        )}
      </main>

      {/* RIGHT SIDEBAR: 30% COMMAND CONSOLE */}
      <aside className="hud-sidebar" aria-label="Station Command Console">
        {/* Header */}
        <div className="flex items-start justify-between gap-3 border-b border-[#33ff88]/25 pb-3">
          <div>
            <h1 className="text-xl tracking-widest text-[#33ff88] crt-glow-text leading-none">
              SIGNAL // ZERO
            </h1>
            <div className="mt-1.5 flex items-center gap-2 text-xs text-[#76a68a]">
              <span>
                {snap?.isCustomScenario
                  ? 'CUSTOM'
                  : `NIGHT ${snap ? snap.shiftNumber.toString().padStart(2, '0') : '01'}/07`}
              </span>
              <span aria-hidden="true">·</span>
              <span className="text-[#d7f5e3] truncate max-w-[130px]">
                {snap ? snap.shiftCodeName : 'TRENCH CALM'}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <div className="text-right mr-1">
              <div className="text-[10px] text-[#76a68a]">
                {snap?.isBossOvertime ? 'OVERTIME' : 'SHIFT TIMER'}
              </div>
              <div
                className={`text-base font-bold tabular-nums ${
                  snap?.isBossOvertime ? 'text-[#ff3b3b]' : 'text-[#33ff88]'
                }`}
                data-testid="shift-timer"
              >
                {snap?.isBossOvertime
                  ? 'BOSS'
                  : snap
                  ? formatCountdown(snap.shiftTimeRemaining)
                  : '01:15'}
              </div>
            </div>

            <button
              type="button"
              tabIndex={-1}
              aria-label="How to play"
              title="How to Play Guide"
              onClick={(e) => {
                e.currentTarget.blur();
                engineRef.current?.setTutorialOpen(true);
              }}
              className="crt-btn w-9 h-9 flex items-center justify-center shrink-0"
            >
              <HelpCircle className="w-4 h-4 text-[#00e5ff]" />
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
              className="crt-btn w-9 h-9 flex items-center justify-center shrink-0"
            >
              {snap?.muted ? (
                <VolumeX className="w-4 h-4 text-[#ffb000]" />
              ) : (
                <Volume2 className="w-4 h-4 text-[#33ff88]" />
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
              className="crt-btn w-9 h-9 flex items-center justify-center shrink-0"
            >
              {snap?.phase === 'PAUSED' ? (
                <Play className="w-4 h-4 text-[#33ff88]" />
              ) : (
                <Pause className="w-4 h-4 text-[#33ff88]" />
              )}
            </button>
          </div>
        </div>

        {/* Status Bars */}
        <div className="space-y-3 border-b border-[#33ff88]/20 pb-3">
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

          <div>
            <div className="flex items-center justify-between text-xs mb-1">
              <span className="text-[#76a68a] tracking-wider">
                REACTOR ENERGY (+{snap ? snap.energyRegen.toFixed(1) : '6.0'}/S)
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

        {/* Active Controls / Mode Selector */}
        <div className="space-y-2 border-b border-[#33ff88]/20 pb-3">
          <div className="flex items-center justify-between text-[11px] text-[#76a68a] tracking-wider">
            <span>ACTIVE SYSTEMS</span>
            <span>KEYBINDS [1] [2] [3]</span>
          </div>

          {(
            [
              {
                mode: 'PING' as AbilityMode,
                keyLabel: '[1]',
                name: 'SONAR PING',
                cost: ABILITY_COSTS.PING,
                desc: 'L-Click · Reveals blips & breaks shields',
                accent: '#00e5ff',
              },
              {
                mode: 'INTERCEPTOR' as AbilityMode,
                keyLabel: '[2]',
                name: 'INTERCEPTOR',
                cost: ABILITY_COSTS.INTERCEPTOR,
                desc: 'R-Click / Space · Guided blast drone',
                accent: '#ff3b3b',
              },
              {
                mode: 'LURE' as AbilityMode,
                keyLabel: '[3]',
                name: 'ACOUSTIC LURE',
                cost: ABILITY_COSTS.LURE,
                desc: 'Q · Diverts Stalkers & overloads deflectors',
                accent: '#33ff88',
              },
            ] as const
          ).map((ab) => {
            const cd = snap ? snap.cooldowns[ab.mode] : 0;
            const maxCd = snap ? snap.maxCooldowns[ab.mode] : 1;
            const cdPct = maxCd > 0 ? Math.min(100, (cd / maxCd) * 100) : 0;
            const isActive = snap?.activeAbility === ab.mode;
            const lowEnergy = snap ? snap.energy < ab.cost : false;

            return (
              <button
                key={ab.mode}
                type="button"
                onClick={() => selectAbility(ab.mode)}
                className={`crt-btn w-full text-left px-3 py-2 flex flex-col gap-0.5 ${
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
                  <span className="text-xs font-semibold tracking-wider whitespace-nowrap" style={{ color: ab.accent }}>
                    {ab.keyLabel} {ab.name}
                  </span>
                  <span className={`text-xs tabular-nums whitespace-nowrap ${lowEnergy ? 'text-[#ff3b3b]' : 'text-[#d7f5e3]'}`}>
                    {cd > 0 ? `CD ${cd.toFixed(1)}S` : `-${ab.cost}E`}
                  </span>
                </div>
                <div className="relative text-[11px] text-[#76a68a] truncate">
                  {ab.desc}
                </div>
              </button>
            );
          })}
        </div>

        {/* Live Event Log */}
        <div className="flex-1 min-h-0 flex flex-col">
          <div className="flex items-center justify-between text-[11px] text-[#76a68a] tracking-wider mb-1.5">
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
