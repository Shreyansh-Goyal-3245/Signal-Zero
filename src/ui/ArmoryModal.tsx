import { useEffect, useState } from 'react';
import { Shield, Wrench, Zap, X, Lock, Check } from 'lucide-react';
import { cycleWrappedIndex } from '../engine/gamepadMath';
import {
  computeStationStats,
  getNextUpgradeCost,
  SPECIAL_ABILITY_CATALOG,
  TOOL_UNLOCK_CATALOG,
  UPGRADE_CATALOG,
} from '../data/upgrades';
import type {
  AbilityMode,
  HUDStateSnapshot,
  SpecialAbilityId,
  UpgradeCategory,
  UpgradeId,
} from '../types/game';

interface ArmoryPanelProps {
  snap: HUDStateSnapshot;
  embedded?: boolean;
  headerEyebrow?: string;
  headerTitle?: string;
  onUnlockTool: (id: AbilityMode) => void;
  onUnlockSpecial: (id: SpecialAbilityId) => void;
  onBuyUpgrade: (id: UpgradeId) => void;
  onClose?: () => void;
  footerActions?: React.ReactNode;
}

function getUpgradeStatPreview(
  id: UpgradeId,
  upgrades: HUDStateSnapshot['upgrades'],
  currentTier: number,
  maxTier: number
): string {
  const cur = computeStationStats(upgrades);
  const next =
    currentTier < maxTier
      ? computeStationStats({ ...upgrades, [id]: currentTier + 1 })
      : null;

  const fmt = (curVal: string, nextVal: string | null) =>
    nextVal ? `${curVal} → ${nextVal}` : `${curVal} (MAX)`;

  switch (id) {
    case 'sweep_motor':
      return fmt(`${cur.sweepSpeedDegPerSec}°/S`, next ? `${next.sweepSpeedDegPerSec}°/S` : null);
    case 'radar_clarity':
      return fmt(
        `${cur.blipDecayDurationSec.toFixed(1)}S`,
        next ? `${next.blipDecayDurationSec.toFixed(1)}S` : null
      );
    case 'reactor_caps':
      return fmt(
        `${cur.maxEnergy}E (+${cur.energyRegenPerSec.toFixed(1)}/S)`,
        next ? `${next.maxEnergy}E (+${next.energyRegenPerSec.toFixed(1)}/S)` : null
      );
    case 'hull_reinforcement':
      return fmt(`${cur.maxHull} MAX HP`, next ? `${next.maxHull} MAX HP (+30 PATCH)` : null);
    case 'base_turret':
      return fmt(
        cur.turretTier > 0
          ? `T${cur.turretTier} (${(cur.turretRange * 5).toFixed(1)}KM · ${cur.turretIntervalSec.toFixed(1)}S)`
          : 'OFFLINE',
        next
          ? `T${next.turretTier} (${(next.turretRange * 5).toFixed(1)}KM · ${next.turretIntervalSec.toFixed(1)}S)`
          : null
      );
    case 'base_shield':
      return fmt(
        cur.maxShield > 0 ? `${cur.maxShield} SH (+${cur.shieldRegenPerSec.toFixed(1)}/S)` : '0 SHIELD',
        next ? `${next.maxShield} SH (+${next.shieldRegenPerSec.toFixed(1)}/S)` : null
      );
    case 'ping_range':
      return fmt(
        `${(cur.pingRadius * 5).toFixed(2)}KM`,
        next ? `${(next.pingRadius * 5).toFixed(2)}KM` : null
      );
    case 'ping_power':
      return fmt(
        cur.pingStunSec > 0
          ? `${cur.pingStunSec.toFixed(1)}S STUN${cur.pingMimicOneShot ? ' · 1-PING MIMIC' : ''}`
          : 'NO STUN',
        next
          ? `${next.pingStunSec.toFixed(1)}S STUN${next.pingMimicOneShot ? ' · 1-PING MIMIC' : ''}`
          : null
      );
    case 'interceptor_damage':
      return fmt(`${cur.interceptorDamage} DMG`, next ? `${next.interceptorDamage} DMG` : null);
    case 'interceptor_radius':
    case 'interceptor_thrusters':
      return fmt(
        `${(cur.blastRadius * 5).toFixed(2)}KM · ${cur.droneSpeed.toFixed(2)}X`,
        next ? `${(next.blastRadius * 5).toFixed(2)}KM · ${next.droneSpeed.toFixed(2)}X` : null
      );
    case 'lure_potency':
      return fmt(
        `${(cur.lureRadius * 5).toFixed(2)}KM · ${cur.lureDurationSec.toFixed(1)}S`,
        next ? `${(next.lureRadius * 5).toFixed(2)}KM · ${next.lureDurationSec.toFixed(1)}S` : null
      );
    case 'buoy_array':
      return fmt(
        `${(cur.buoyRadius * 5).toFixed(2)}KM · ${Math.round(cur.buoyDurationSec)}S`,
        next ? `${(next.buoyRadius * 5).toFixed(2)}KM · ${Math.round(next.buoyDurationSec)}S` : null
      );
    case 'torpedo_launcher':
      return fmt(
        `${cur.torpedoDamage} DMG · ${cur.torpedoSpeed.toFixed(2)}X`,
        next ? `${next.torpedoDamage} DMG · ${next.torpedoSpeed.toFixed(2)}X` : null
      );
    case 'emp_burst':
      return fmt(
        `${(cur.empRadius * 5).toFixed(2)}KM · ${cur.empStunSec.toFixed(1)}S`,
        next ? `${(next.empRadius * 5).toFixed(2)}KM · ${next.empStunSec.toFixed(1)}S` : null
      );
    case 'overclock_surge':
      return fmt(
        `${cur.overclockDurationSec.toFixed(1)}S SURGE`,
        next ? `${next.overclockDurationSec.toFixed(1)}S SURGE` : null
      );
    case 'nanite_seal':
      return fmt(`+${cur.naniteHealAmount} HP`, next ? `+${next.naniteHealAmount} HP` : null);
  }
}

const ARMORY_TABS: UpgradeCategory[] = ['TOOLS', 'BASE_RADAR', 'SPECIALS'];

export function ArmoryPanel({
  snap,
  embedded = false,
  headerEyebrow = 'STATION REFIT & ARMORY',
  headerTitle = 'TOOLS, BASE, RADAR & SPECIALS',
  onUnlockTool,
  onUnlockSpecial,
  onBuyUpgrade,
  onClose,
  footerActions,
}: ArmoryPanelProps) {
  const [tab, setTab] = useState<UpgradeCategory>('TOOLS');
  const stats = computeStationStats(snap.upgrades);

  useEffect(() => {
    const onTab = (e: Event) => {
      const dir = (e as CustomEvent<{ dir?: -1 | 1 }>).detail?.dir ?? 1;
      setTab((prev) => ARMORY_TABS[cycleWrappedIndex(ARMORY_TABS.indexOf(prev), ARMORY_TABS.length, dir)]);
    };
    const onBack = () => {
      onClose?.();
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.code === 'Escape' && onClose) {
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

  const visibleUpgrades = UPGRADE_CATALOG.filter((u) => u.category === tab);
  const newToolsToUnlock = TOOL_UNLOCK_CATALOG.filter((t) => t.unlockCost > 0);

  return (
    <div
      className={
        embedded
          ? 'w-full max-w-4xl crt-panel-box p-4 sm:p-6 my-auto max-h-[92vh] flex flex-col gap-3.5'
          : 'w-full max-w-4xl crt-panel-box p-4 sm:p-6 my-auto max-h-[92vh] flex flex-col gap-3.5'
      }
      data-testid="armory-panel"
    >
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#33ff88]/25 pb-3">
        <div>
          <div className="text-xs tracking-widest text-[#33ff88]">{headerEyebrow}</div>
          <h2 className="mt-0.5 text-xl md:text-2xl tracking-wider text-[#d7f5e3]">
            {headerTitle}
          </h2>
        </div>

        <div className="flex items-center gap-4">
          <div className="text-right">
            <div className="text-[11px] text-[#76a68a]">AVAILABLE SALVAGE</div>
            <div
              className="text-xl font-bold text-[#ffb000] tabular-nums"
              data-testid="upgrade-salvage"
            >
              {snap.salvageCredits} CR
            </div>
          </div>

          {onClose && (
            <button
              type="button"
              aria-label="Close armory"
              onClick={onClose}
              className="crt-btn w-9 h-9 flex items-center justify-center shrink-0"
            >
              <X className="w-4 h-4 text-[#ffb000]" />
            </button>
          )}
        </div>
      </div>

      {/* Category Tabs */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setTab('TOOLS')}
            className={`crt-btn px-3.5 py-2 text-xs tracking-wider flex items-center gap-1.5 whitespace-nowrap shrink-0 ${
              tab === 'TOOLS' ? 'crt-btn-ability-active text-[#00e5ff]' : 'text-[#b9dec8]'
            }`}
          >
            <Wrench className="w-3.5 h-3.5" />
            TOOLS & WEAPONS
          </button>

          <button
            type="button"
            onClick={() => setTab('BASE_RADAR')}
            className={`crt-btn px-3.5 py-2 text-xs tracking-wider flex items-center gap-1.5 whitespace-nowrap shrink-0 ${
              tab === 'BASE_RADAR' ? 'crt-btn-ability-active text-[#33ff88]' : 'text-[#b9dec8]'
            }`}
          >
            <Shield className="w-3.5 h-3.5" />
            BASE & RADAR
          </button>

          <button
            type="button"
            onClick={() => setTab('SPECIALS')}
            className={`crt-btn px-3.5 py-2 text-xs tracking-wider flex items-center gap-1.5 whitespace-nowrap shrink-0 ${
              tab === 'SPECIALS' ? 'crt-btn-ability-active text-[#ffb000]' : 'text-[#b9dec8]'
            }`}
          >
            <Zap className="w-3.5 h-3.5" />
            SPECIAL ABILITIES
          </button>
        </div>

        <div className="text-[11px] text-[#76a68a]">
          {snap.gamepadConnected || snap.inputMode === 'GAMEPAD'
            ? 'LB/RB: TABS · A: INSTALL · RS: SCROLL · B: BACK'
            : snap.salvageCredits < 65
            ? 'Earn Salvage via Night Watches, Contracts, & Wi-Fi Raids'
            : 'LB/RB OR CLICK TABS TO BROWSE REFITS'}
        </div>
      </div>

      {/* Scrollable Catalog */}
      <div className="flex-1 min-h-0 overflow-y-auto pr-1 space-y-4">
        {/* New Active Tools to Buy */}
        {tab === 'TOOLS' && (
          <div className="space-y-2">
            <div className="text-[11px] tracking-widest text-[#00e5ff]">
              BUY NEW ACTIVE TOOLS
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {newToolsToUnlock.map((tool) => {
                const owned = snap.unlockedTools.includes(tool.id);
                const canAfford = !owned && snap.salvageCredits >= tool.unlockCost;
                return (
                  <div
                    key={tool.id}
                    className="border border-[#00e5ff]/35 bg-[#051012] p-3.5 flex flex-col justify-between gap-2.5"
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2">
                        <span
                          className="text-sm font-semibold tracking-wider"
                          style={{ color: tool.accent }}
                        >
                          {tool.keyLabel} {tool.name}
                        </span>
                        <span className="text-[11px] text-[#76a68a] tabular-nums">
                          -{tool.energyCost}E · CD {tool.cooldownSec}S
                        </span>
                      </div>
                      <p className="mt-1 text-xs text-[#b9dec8] leading-snug">
                        {tool.description}
                      </p>
                    </div>

                    <div className="flex items-center justify-between gap-2 pt-1">
                      <span className="text-[11px] text-[#76a68a]">
                        {owned ? 'STATUS: INSTALLED IN CONSOLE' : 'NEW ACTIVE SLOT'}
                      </span>
                      <button
                        type="button"
                        disabled={owned || !canAfford}
                        onClick={() => onUnlockTool(tool.id)}
                        className="crt-btn crt-btn-primary px-3 py-1.5 text-xs tracking-wider whitespace-nowrap shrink-0 flex items-center gap-1"
                      >
                        {owned ? (
                          <>
                            <Check className="w-3.5 h-3.5" />
                            OWNED
                          </>
                        ) : (
                          `BUY TOOL (${tool.unlockCost} CR)`
                        )}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* Buy Special Abilities */}
        {tab === 'SPECIALS' && (
          <div className="space-y-2">
            <div className="text-[11px] tracking-widest text-[#ffb000]">
              BUY SPECIAL COMMAND ABILITIES
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              {SPECIAL_ABILITY_CATALOG.map((spec) => {
                const owned = snap.unlockedSpecials.includes(spec.id);
                const canAfford = !owned && snap.salvageCredits >= spec.unlockCost;
                return (
                  <div
                    key={spec.id}
                    className="border border-[#ffb000]/35 bg-[#0b1008] p-3.5 flex flex-col justify-between gap-2.5"
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2">
                        <span
                          className="text-xs sm:text-sm font-semibold tracking-wider"
                          style={{ color: spec.accent }}
                        >
                          {spec.keyLabel} {spec.name}
                        </span>
                      </div>
                      <div className="mt-0.5 text-[11px] text-[#76a68a] tabular-nums">
                        COST -{spec.energyCost}E · CD {spec.cooldownSec}S
                      </div>
                      <p className="mt-1.5 text-xs text-[#b9dec8] leading-snug">
                        {spec.description}
                      </p>
                    </div>

                    <button
                      type="button"
                      disabled={owned || !canAfford}
                      onClick={() => onUnlockSpecial(spec.id)}
                      className="crt-btn crt-btn-primary w-full py-1.5 px-3 text-xs tracking-wider whitespace-nowrap flex items-center justify-center gap-1"
                    >
                      {owned ? (
                        <>
                          <Check className="w-3.5 h-3.5" />
                          EQUIPPED
                        </>
                      ) : (
                        `UNLOCK (${spec.unlockCost} CR)`
                      )}
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* Upgrades Grid */}
        <div className="space-y-2">
          <div className="text-[11px] tracking-widest text-[#33ff88]">
            {tab === 'TOOLS'
              ? 'UPGRADE TOOL RANGE, DAMAGE & EFFECTIVENESS'
              : tab === 'BASE_RADAR'
              ? 'UPGRADE STATION HULL, RADAR & AUTOMATED DEFENSES'
              : 'AMPLIFY SPECIAL ABILITY SYSTEMS'}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {visibleUpgrades.map((u) => {
              const tier = snap.upgrades[u.id];
              const nextCost = getNextUpgradeCost(u.id, tier);
              const maxed = nextCost === null;
              const missingTool = u.requiresTool && !snap.unlockedTools.includes(u.requiresTool);
              const missingSpec =
                u.requiresSpecial && !snap.unlockedSpecials.includes(u.requiresSpecial);
              const locked = Boolean(missingTool || missingSpec);
              const canAfford = !locked && !maxed && snap.salvageCredits >= nextCost;
              const statPreview = getUpgradeStatPreview(u.id, snap.upgrades, tier, u.maxTier);

              return (
                <div
                  key={u.id}
                  className={`border p-3.5 flex flex-col justify-between gap-2.5 ${
                    locked
                      ? 'border-[#33ff88]/15 bg-[#040a07] opacity-70'
                      : 'border-[#33ff88]/25 bg-[#050e0a]'
                  }`}
                >
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-sm font-semibold text-[#33ff88]">{u.name}</span>
                      <span className="text-xs text-[#76a68a] tabular-nums shrink-0">
                        TIER {tier}/{u.maxTier}
                      </span>
                    </div>
                    <p className="mt-1 text-xs text-[#9ac2aa] leading-snug">{u.description}</p>
                    <div className="mt-1.5 text-[11px] text-[#00e5ff]">{u.effectPerTier}</div>
                    <div className="mt-1 text-[11px] text-[#ffb000] tabular-nums font-medium">
                      {statPreview}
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
                      onClick={() => onBuyUpgrade(u.id)}
                      className="crt-btn px-3 py-1.5 text-xs tracking-wider whitespace-nowrap shrink-0 flex items-center gap-1"
                    >
                      {locked ? (
                        <>
                          <Lock className="w-3 h-3" />
                          {u.requiresTool ? `BUY ${u.requiresTool} FIRST` : 'UNLOCK ABILITY FIRST'}
                        </>
                      ) : maxed ? (
                        'MAXED'
                      ) : (
                        `INSTALL (${nextCost} CR)`
                      )}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Live Spec Telemetry Strip + Footer */}
      <div className="border-t border-[#33ff88]/20 pt-3 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] text-[#76a68a] tabular-nums">
          <span>HULL {snap.hull}/{stats.maxHull}</span>
          <span>SHIELD {stats.maxShield}</span>
          <span>TURRET T{stats.turretTier}</span>
          <span>SWEEP {stats.sweepSpeedDegPerSec}°/S</span>
          <span>CLARITY {stats.blipDecayDurationSec.toFixed(1)}S</span>
          <span>DRONE {stats.interceptorDamage} DMG</span>
          <span>TORP {stats.torpedoDamage} DMG</span>
        </div>

        <div className="flex items-center gap-2.5 ml-auto">{footerActions}</div>
      </div>
    </div>
  );
}

interface ArmoryModalProps {
  snap: HUDStateSnapshot;
  onUnlockTool: (id: AbilityMode) => void;
  onUnlockSpecial: (id: SpecialAbilityId) => void;
  onBuyUpgrade: (id: UpgradeId) => void;
  onClose: () => void;
}

export function ArmoryModal({
  snap,
  onUnlockTool,
  onUnlockSpecial,
  onBuyUpgrade,
  onClose,
}: ArmoryModalProps) {
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#030806]/90 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-label="Station Armory & Upgrades"
    >
      <ArmoryPanel
        snap={snap}
        onUnlockTool={onUnlockTool}
        onUnlockSpecial={onUnlockSpecial}
        onBuyUpgrade={onBuyUpgrade}
        onClose={onClose}
        footerActions={
          <button
            type="button"
            onClick={onClose}
            className="crt-btn crt-btn-primary px-5 py-2 text-xs tracking-widest font-semibold whitespace-nowrap shrink-0"
          >
            DONE
          </button>
        }
      />
    </div>
  );
}
