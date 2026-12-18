import { useEffect, useState } from 'react';
import { Radio, Swords, Wifi, WifiOff, X } from 'lucide-react';
import { computeBasePowerRating } from '../data/upgrades';
import type { HUDStateSnapshot } from '../types/game';

interface WifiRaidModalProps {
  snap: HUDStateSnapshot;
  onSetCallsign: (name: string) => void;
  onSetSectorFreq: (freq: string) => void;
  onLaunchRaid: (targetStationId: string) => void;
  onClose: () => void;
}

export function WifiRaidModal({
  snap,
  onSetCallsign,
  onSetSectorFreq,
  onLaunchRaid,
  onClose,
}: WifiRaidModalProps) {
  const [callsignDraft, setCallsignDraft] = useState(snap.callsign);
  const [freqDraft, setFreqDraft] = useState(snap.sectorFreq);

  useEffect(() => {
    const onBack = () => onClose();
    const onKey = (e: KeyboardEvent) => {
      if (e.code === 'Escape') {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener('gamepad:back', onBack);
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('gamepad:back', onBack);
      window.removeEventListener('keydown', onKey);
    };
  }, [onClose]);

  const myPower = computeBasePowerRating(
    snap.upgrades,
    snap.unlockedTools,
    snap.unlockedSpecials
  );

  const handleSaveIdentity = (e: React.FormEvent) => {
    e.preventDefault();
    onSetCallsign(callsignDraft);
    onSetSectorFreq(freqDraft);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#030806]/90 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-label="Same-Wi-Fi Base Raiding Console"
      data-testid="wifi-raid-modal"
    >
      <div className="w-full max-w-3xl crt-panel-box p-5 md:p-6 my-auto max-h-[92vh] flex flex-col gap-4">
        {/* Header */}
        <div className="flex items-start justify-between gap-4 border-b border-[#33ff88]/25 pb-3">
          <div>
            <div className="flex items-center gap-2 text-xs tracking-widest text-[#00e5ff]">
              {snap.wifiConnected ? (
                <Wifi className="w-3.5 h-3.5 text-[#33ff88]" />
              ) : (
                <WifiOff className="w-3.5 h-3.5 text-[#ff3b3b]" />
              )}
              <span>
                {snap.wifiConnected
                  ? `HYDROPHONE RELAY ONLINE · ${snap.wifiNetworkTag}`
                  : 'CONNECTING TO LOCAL WI-FI RELAY...'}
              </span>
            </div>
            <h2 className="mt-0.5 text-xl md:text-2xl tracking-wider text-[#33ff88] crt-glow-text">
              SAME WI-FI BASE RAIDING
            </h2>
          </div>

          <button
            type="button"
            aria-label="Close Wi-Fi Raid Console"
            onClick={onClose}
            className="crt-btn w-9 h-9 flex items-center justify-center shrink-0"
          >
            <X className="w-4 h-4 text-[#ffb000]" />
          </button>
        </div>

        {/* Station Identity + Frequency Controls */}
        <form
          onSubmit={handleSaveIdentity}
          className="grid grid-cols-1 sm:grid-cols-[1fr_1fr_auto] gap-3 border border-[#33ff88]/20 bg-[#040c08] p-3.5 items-end text-xs"
        >
          <label className="flex flex-col gap-1">
            <span className="text-[#76a68a]">YOUR STATION CALLSIGN</span>
            <input
              type="text"
              maxLength={16}
              value={callsignDraft}
              onChange={(e) => setCallsignDraft(e.target.value.toUpperCase())}
              className="bg-[#030806] border border-[#33ff88]/30 px-2.5 py-1.5 text-[#d7f5e3] tracking-wider"
            />
          </label>

          <label className="flex flex-col gap-1">
            <span className="text-[#76a68a]">SECTOR FREQ (AUTO = SAME WI-FI)</span>
            <input
              type="text"
              maxLength={14}
              value={freqDraft}
              onChange={(e) => setFreqDraft(e.target.value.toUpperCase())}
              placeholder="AUTO"
              className="bg-[#030806] border border-[#00e5ff]/35 px-2.5 py-1.5 text-[#00e5ff] tracking-wider"
            />
          </label>

          <button
            type="submit"
            className="crt-btn px-4 py-1.5 text-xs tracking-wider text-[#33ff88] whitespace-nowrap h-[32px]"
          >
            APPLY SIGNAL
          </button>
        </form>

        {/* My Station Summary */}
        <div className="flex flex-wrap items-center justify-between gap-3 px-3 py-2 border border-[#33ff88]/20 bg-[#05100b] text-xs tabular-nums">
          <div className="flex flex-wrap items-center gap-3">
            <span className="text-[#33ff88] font-semibold">{snap.callsign}</span>
            <span aria-hidden="true">·</span>
            <span className="text-[#ffb000]">POWER {myPower}</span>
            <span aria-hidden="true">·</span>
            <span className="text-[#b9dec8]">
              HULL {snap.maxHull} / SHIELD {snap.maxShield} / TURRET T{snap.upgrades.base_turret}
            </span>
          </div>
          <div className="text-[#76a68a]">
            RAIDS WON: {snap.raidWins} · DEFENDED: {snap.raidDefenses}
          </div>
        </div>

        {/* Peer Stations List */}
        <div className="flex-1 min-h-0 overflow-y-auto space-y-2.5 pr-1">
          <div className="flex items-center justify-between text-[11px] tracking-widest text-[#ffb000]">
            <span>DETECTED STATIONS ({snap.wifiPeers.length})</span>
            <span className="text-[#76a68a]">LIVE PVP COMBAT · WASD + TOOLS</span>
          </div>

          {snap.wifiPeers.length === 0 ? (
            <div className="border border-[#33ff88]/20 bg-[#040c08] p-6 text-center space-y-2">
              <Radio className="w-7 h-7 text-[#00e5ff] mx-auto opacity-80" />
              <div className="text-sm font-semibold text-[#d7f5e3]">
                NO NEARBY STATIONS DETECTED ON THIS WI-FI
              </div>
              <p className="text-xs text-[#9ac2aa] max-w-md mx-auto leading-relaxed">
                Open SIGNAL // ZERO on another phone or computer connected to the same Wi-Fi
                (or open a second browser tab here) and it will appear automatically. You can
                also set matching Sector Frequency codes to link directly.
              </p>
            </div>
          ) : (
            <div className="space-y-2.5">
              {snap.wifiPeers.map((peer) => {
                const busy = peer.status === 'RAIDING' || peer.status === 'UNDER_ATTACK';
                return (
                  <div
                    key={peer.stationId}
                    className="border border-[#33ff88]/25 bg-[#050e0a] p-3.5 flex flex-wrap items-center justify-between gap-3"
                  >
                    <div className="space-y-1 min-w-0">
                      <div className="flex flex-wrap items-center gap-2 text-sm">
                        <span className="font-bold tracking-wider text-[#33ff88]">
                          {peer.pgDisplayName || peer.callsign}
                        </span>
                        {peer.pgDisplayName && peer.pgDisplayName !== peer.callsign && (
                          <span className="text-xs text-[#9ac2aa] tabular-nums">{peer.callsign}</span>
                        )}
                        <span aria-hidden="true" className="text-[#5d856d]">·</span>
                        <span className="text-xs text-[#00e5ff]">
                          {peer.sameWifi ? 'Same Wi-Fi' : 'Freq Link'}
                        </span>
                        <span aria-hidden="true" className="text-[#5d856d]">·</span>
                        <span className="text-xs text-[#ffb000] tabular-nums">
                          PWR {peer.powerRating}
                        </span>
                      </div>

                      <div className="flex flex-wrap items-center gap-3 text-xs text-[#9ac2aa] tabular-nums">
                        <span>HULL {peer.maxHull}</span>
                        <span>SHIELD {peer.maxShield}</span>
                        <span>TURRET T{peer.turretTier}</span>
                        <span>SALVAGE {peer.salvageCredits} CR</span>
                        <span
                          className={
                            busy
                              ? 'text-[#ff3b3b]'
                              : peer.status === 'IN_WATCH'
                              ? 'text-[#ffb000]'
                              : 'text-[#33ff88]'
                          }
                        >
                          {peer.status.replace('_', ' ')}
                        </span>
                      </div>
                    </div>

                    <button
                      type="button"
                      disabled={!snap.wifiConnected || busy}
                      onClick={() => onLaunchRaid(peer.stationId)}
                      className="crt-btn crt-btn-primary px-4 py-2 text-xs tracking-widest font-semibold flex items-center gap-1.5 whitespace-nowrap shrink-0"
                    >
                      <Swords className="w-3.5 h-3.5" />
                      {busy ? 'IN COMBAT' : 'RAID BASE'}
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Footer Tip */}
        <div className="border-t border-[#33ff88]/20 pt-3 flex flex-wrap items-center justify-between gap-2 text-xs text-[#76a68a]">
          <span>
            {snap.gamepadConnected || snap.inputMode === 'GAMEPAD'
              ? 'Xbox Raid: LS Steer Sub · RS Aim · RT/A Fire · X Ping · B Raid Drone · Y Torpedo · D-Pad Specials · B Back'
              : 'Controls: WASD/LS Steer · Click/RT Fire · Q/B Drone · E/F/R or D-Pad Specials'}
          </span>
          <span className="text-[#ffb000] tabular-nums">
            Spoils: +120–200 CR Win · +110 CR Defend
          </span>
        </div>
      </div>
    </div>
  );
}
