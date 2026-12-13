import { useEffect, useState } from 'react';
import { BookOpen, Compass, Flame, Lock, Play, X } from 'lucide-react';
import { BOSS_BLUEPRINTS } from '../data/bosses';
import { ENTITY_BLUEPRINTS } from '../data/entities';
import { SHIFTS } from '../data/shifts';
import type { EntityArchetype, HUDStateSnapshot } from '../types/game';

interface BestiaryAndShiftsModalProps {
  snap: HUDStateSnapshot;
  initialTab?: 'BESTIARY' | 'SHIFTS';
  onStartShift: (shiftIndex: number) => void;
  onStartEndless: () => void;
  onClose: () => void;
}

function ArchetypeGlyph({ archetype, color }: { archetype: string; color: string }) {
  switch (archetype) {
    case 'LEVIATHAN':
      return (
        <svg viewBox="0 0 40 40" className="w-9 h-9 shrink-0" aria-hidden="true">
          <polygon
            points="20,4 34,12 34,28 20,36 6,28 6,12"
            fill={`${color}22`}
            stroke={color}
            strokeWidth="2"
          />
          <circle cx="20" cy="20" r="4" fill={color} />
        </svg>
      );
    case 'STALKER':
      return (
        <svg viewBox="0 0 40 40" className="w-9 h-9 shrink-0" aria-hidden="true">
          <polygon
            points="34,20 10,8 15,20 10,32"
            fill={`${color}22`}
            stroke={color}
            strokeWidth="2"
          />
        </svg>
      );
    case 'MIMIC':
      return (
        <svg viewBox="0 0 40 40" className="w-9 h-9 shrink-0" aria-hidden="true">
          <circle cx="20" cy="20" r="13" fill="none" stroke={color} strokeWidth="2" strokeDasharray="4 3" />
          <polygon points="20,10 29,20 20,30 11,20" fill={`${color}30`} stroke={color} strokeWidth="1.5" />
        </svg>
      );
    case 'MINE_LAYER':
      return (
        <svg viewBox="0 0 40 40" className="w-9 h-9 shrink-0" aria-hidden="true">
          <rect x="9" y="9" width="22" height="22" fill={`${color}22`} stroke={color} strokeWidth="2" />
          <line x1="20" y1="4" x2="20" y2="36" stroke={color} strokeWidth="1.5" />
          <line x1="4" y1="20" x2="36" y2="20" stroke={color} strokeWidth="1.5" />
        </svg>
      );
    case 'MINE':
      return (
        <svg viewBox="0 0 40 40" className="w-9 h-9 shrink-0" aria-hidden="true">
          <circle cx="20" cy="20" r="7" fill={`${color}35`} stroke={color} strokeWidth="2" />
          <line x1="20" y1="6" x2="20" y2="34" stroke={color} strokeWidth="1.5" />
          <line x1="6" y1="20" x2="34" y2="20" stroke={color} strokeWidth="1.5" />
          <line x1="10" y1="10" x2="30" y2="30" stroke={color} strokeWidth="1.5" />
          <line x1="30" y1="10" x2="10" y2="30" stroke={color} strokeWidth="1.5" />
        </svg>
      );
    case 'DECOY':
      return (
        <svg viewBox="0 0 40 40" className="w-9 h-9 shrink-0" aria-hidden="true">
          <circle cx="20" cy="20" r="12" fill="none" stroke={color} strokeWidth="1.8" strokeDasharray="3 3" />
          <circle cx="20" cy="20" r="4" fill="none" stroke={color} strokeWidth="1.5" />
        </svg>
      );
    default:
      return (
        <svg viewBox="0 0 40 40" className="w-9 h-9 shrink-0" aria-hidden="true">
          <circle cx="20" cy="20" r="12" fill={`${color}18`} stroke={color} strokeWidth="2" />
          <circle cx="20" cy="20" r="4" fill={color} />
        </svg>
      );
  }
}

export function BestiaryAndShiftsModal({
  snap,
  initialTab = 'BESTIARY',
  onStartShift,
  onStartEndless,
  onClose,
}: BestiaryAndShiftsModalProps) {
  const [tab, setTab] = useState<'BESTIARY' | 'SHIFTS'>(initialTab);
  const archetypes = Object.keys(ENTITY_BLUEPRINTS) as EntityArchetype[];
  const bosses = Object.values(BOSS_BLUEPRINTS);

  useEffect(() => {
    const onTab = () => {
      setTab((prev) => (prev === 'BESTIARY' ? 'SHIFTS' : 'BESTIARY'));
    };
    const onBack = () => onClose();
    const onKey = (e: KeyboardEvent) => {
      if (e.code === 'Escape') {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener('gamepad:tab', onTab);
    window.addEventListener('gamepad:back', onBack);
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('gamepad:tab', onTab);
      window.removeEventListener('gamepad:back', onBack);
      window.removeEventListener('keydown', onKey);
    };
  }, [onClose]);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#030806]/90 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-label="Hydrophone Archive and Watch Select"
    >
      <div className="w-full max-w-4xl crt-panel-box p-5 md:p-6 my-auto max-h-[92vh] flex flex-col gap-4">
        {/* Header */}
        <div className="flex items-start justify-between gap-4 border-b border-[#33ff88]/25 pb-3">
          <div>
            <div className="text-xs tracking-widest text-[#00e5ff]">
              ABYSS-09 OPERATIONS ARCHIVE
            </div>
            <h2 className="mt-0.5 text-xl md:text-2xl tracking-wider text-[#33ff88] crt-glow-text">
              HYDROPHONE BESTIARY & WATCH SELECT
            </h2>
          </div>

          <button
            type="button"
            aria-label="Close Archive"
            onClick={onClose}
            className="crt-btn w-9 h-9 flex items-center justify-center shrink-0"
          >
            <X className="w-4 h-4 text-[#ffb000]" />
          </button>
        </div>

        {/* Tabs */}
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setTab('BESTIARY')}
            className={`crt-btn px-3.5 py-2 text-xs tracking-wider flex items-center gap-1.5 whitespace-nowrap ${
              tab === 'BESTIARY' ? 'crt-btn-ability-active text-[#00e5ff]' : 'text-[#b9dec8]'
            }`}
          >
            <BookOpen className="w-3.5 h-3.5" />
            HYDROPHONE BESTIARY
          </button>

          <button
            type="button"
            onClick={() => setTab('SHIFTS')}
            className={`crt-btn px-3.5 py-2 text-xs tracking-wider flex items-center gap-1.5 whitespace-nowrap ${
              tab === 'SHIFTS' ? 'crt-btn-ability-active text-[#33ff88]' : 'text-[#b9dec8]'
            }`}
          >
            <Compass className="w-3.5 h-3.5" />
            NIGHT WATCHES & ENDLESS
          </button>

          <span className="ml-auto text-[11px] text-[#76a68a]">
            {snap.gamepadConnected || snap.inputMode === 'GAMEPAD'
              ? 'LB/RB: SWITCH TAB · RS: SCROLL · A: DEPLOY · B: BACK'
              : 'LB/RB: SWITCH TAB · ESC: CLOSE'}
          </span>
        </div>

        {/* Body */}
        <div className="flex-1 min-h-0 overflow-y-auto pr-1 space-y-4">
          {tab === 'BESTIARY' ? (
            <>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {archetypes.map((arch) => {
                  const bp = ENTITY_BLUEPRINTS[arch];
                  const stats = snap.bestiary[arch] ?? { seen: 0, killed: 0 };
                  return (
                    <div
                      key={arch}
                      className="border border-[#33ff88]/25 bg-[#050e0a] p-3.5 flex gap-3"
                    >
                      <ArchetypeGlyph archetype={arch} color={bp.color} />
                      <div className="min-w-0 flex-1 space-y-1">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-sm font-semibold" style={{ color: bp.color }}>
                            {bp.label}
                          </span>
                          <span className="text-[11px] text-[#76a68a] tabular-nums">
                            {bp.classification}
                          </span>
                        </div>
                        <p className="text-xs text-[#9ac2aa] leading-snug">{bp.description}</p>
                        <div className="text-[11px] text-[#00e5ff]">COUNTER: {bp.counterTip}</div>
                        <div className="flex items-center gap-3 pt-1 text-[11px] text-[#76a68a] tabular-nums">
                          <span>HP {bp.maxHp}</span>
                          <span>DMG {bp.hullDamage}</span>
                          <span>SEEN {stats.seen}</span>
                          <span>NEUTRALIZED {stats.killed}</span>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>

              <div className="space-y-2">
                <div className="text-[11px] tracking-widest text-[#ff3b3b]">
                  APEX BOSS SIGNATURES
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {bosses.map((boss) => {
                    const stats = snap.bestiary[boss.bossId] ?? { seen: 0, killed: 0 };
                    return (
                      <div
                        key={boss.bossId}
                        className="border border-[#ff3b3b]/35 bg-[#120709] p-3.5 space-y-1.5"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-sm font-bold text-[#ff3b3b]">{boss.name}</span>
                          <span className="text-[11px] text-[#ffb000] tabular-nums">
                            {boss.maxHp} HP · +{boss.salvageReward} CR
                          </span>
                        </div>
                        <div className="text-[11px] text-[#76a68a]">{boss.title}</div>
                        <div className="text-xs text-[#00e5ff]">{boss.counterMeasureHint}</div>
                        <div className="flex items-center gap-3 text-[11px] text-[#9ac2aa] tabular-nums">
                          <span>ENCOUNTERS {stats.seen}</span>
                          <span>DEFEATED {stats.killed}</span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </>
          ) : (
            <div className="space-y-4">
              {/* Endless Mode Banner */}
              <div className="border border-[#ffb000]/45 bg-[#120c05] p-4 flex flex-wrap items-center justify-between gap-3">
                <div className="space-y-1">
                  <div className="flex items-center gap-2 text-xs tracking-widest text-[#ffb000]">
                    <Flame className="w-3.5 h-3.5" />
                    INFINITE SCALING SURVIVAL
                  </div>
                  <div className="text-lg font-bold text-[#d7f5e3]">
                    ENDLESS ABYSS WATCH
                  </div>
                  <div className="text-xs text-[#b9dec8] tabular-nums">
                    Best Wave: {snap.endlessBestWave} · Best Kills: {snap.endlessBestKills} · Boss every 3 waves
                  </div>
                </div>
                <button
                  type="button"
                  onClick={onStartEndless}
                  className="crt-btn crt-btn-primary px-5 py-2.5 text-xs tracking-widest font-semibold flex items-center gap-1.5 whitespace-nowrap shrink-0"
                >
                  <Play className="w-3.5 h-3.5" />
                  LAUNCH ENDLESS
                </button>
              </div>

              {/* Campaign Nights 1..7 */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {SHIFTS.map((shift, idx) => {
                  const unlocked = idx <= snap.highestShiftReached;
                  return (
                    <div
                      key={shift.shiftNumber}
                      className={`border p-3.5 flex flex-col justify-between gap-2.5 ${
                        unlocked
                          ? 'border-[#33ff88]/25 bg-[#050e0a]'
                          : 'border-[#33ff88]/12 bg-[#040906] opacity-60'
                      }`}
                    >
                      <div>
                        <div className="flex items-center justify-between gap-2 text-xs">
                          <span className="text-[#33ff88] font-semibold">
                            NIGHT {String(shift.shiftNumber).padStart(2, '0')} · {shift.codeName}
                          </span>
                          <span className="text-[#ffb000] tabular-nums">
                            {shift.durationSec}S
                          </span>
                        </div>
                        <p className="mt-1 text-xs text-[#9ac2aa] leading-snug">
                          {shift.threatBrief}
                        </p>
                      </div>

                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[11px] text-[#76a68a] tabular-nums">
                          BONUS +{shift.completionBonus} CR
                        </span>
                        <button
                          type="button"
                          disabled={!unlocked}
                          onClick={() => onStartShift(idx)}
                          className="crt-btn px-3 py-1.5 text-xs tracking-wider whitespace-nowrap flex items-center gap-1"
                        >
                          {unlocked ? (
                            <>
                              <Play className="w-3 h-3 text-[#33ff88]" />
                              DEPLOY
                            </>
                          ) : (
                            <>
                              <Lock className="w-3 h-3" />
                              LOCKED
                            </>
                          )}
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
