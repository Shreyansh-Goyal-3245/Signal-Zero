import { useEffect, useState } from 'react';
import { Download, Play, Plus, Trash2, Upload, X } from 'lucide-react';
import {
  createBlankScenario,
  exportScenarioJson,
  importScenarioJson,
  loadSavedScenarios,
  PRESET_CUSTOM_SCENARIOS,
  sanitizeScenarioConfig,
  saveCustomScenarios,
} from './ScenarioManager';
import type { BossId, CustomScenarioConfig, EntityArchetype, ShiftWaveEvent } from '../types/game';

interface ScenarioEditorModalProps {
  onClose: () => void;
  onLaunchScenario: (scenario: CustomScenarioConfig) => void;
}

export function ScenarioEditorModal({ onClose, onLaunchScenario }: ScenarioEditorModalProps) {
  const [savedList, setSavedList] = useState<CustomScenarioConfig[]>(() => loadSavedScenarios());
  const [draft, setDraft] = useState<CustomScenarioConfig>(() => {
    const initial = loadSavedScenarios();
    return initial[0] ? { ...initial[0] } : createBlankScenario();
  });
  const [exportPreview, setExportPreview] = useState<string | null>(null);
  const [importText, setImportText] = useState<string>('');
  const [showImport, setShowImport] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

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

  const updateDraft = (patch: Partial<CustomScenarioConfig>) => {
    setDraft((prev) => sanitizeScenarioConfig({ ...prev, ...patch }));
  };

  const updateModifier = (
    key: keyof CustomScenarioConfig['modifiers'],
    value: boolean | number | CustomScenarioConfig['modifiers']['blindSpot']
  ) => {
    setDraft((prev) =>
      sanitizeScenarioConfig({
        ...prev,
        modifiers: {
          ...prev.modifiers,
          [key]: value,
        },
      })
    );
  };

  const addWaveEvent = () => {
    const nextTime = Math.min(
      draft.durationSec - 2,
      (draft.scriptedEvents[draft.scriptedEvents.length - 1]?.timeSec ?? 0) + 10
    );
    const nextEvents: ShiftWaveEvent[] = [
      ...draft.scriptedEvents,
      { timeSec: Math.max(2, nextTime), archetype: 'STALKER', count: 1, bearingDeg: 90 },
    ];
    updateDraft({ scriptedEvents: nextEvents });
  };

  const updateWaveEvent = (idx: number, patch: Partial<ShiftWaveEvent>) => {
    const nextEvents = draft.scriptedEvents.map((ev, i) =>
      i === idx ? { ...ev, ...patch } : ev
    );
    updateDraft({ scriptedEvents: nextEvents });
  };

  const removeWaveEvent = (idx: number) => {
    const nextEvents = draft.scriptedEvents.filter((_, i) => i !== idx);
    updateDraft({ scriptedEvents: nextEvents });
  };

  const persistCurrentDraft = (): CustomScenarioConfig => {
    const clean = sanitizeScenarioConfig(draft);
    const existingIdx = savedList.findIndex((s) => s.id === clean.id);
    const nextList =
      existingIdx >= 0
        ? savedList.map((s, i) => (i === existingIdx ? clean : s))
        : [clean, ...savedList];
    setSavedList(nextList);
    saveCustomScenarios(nextList);
    return clean;
  };

  const handleExport = () => {
    const clean = persistCurrentDraft();
    const json = exportScenarioJson(clean);
    setExportPreview(json);
    setShowImport(false);
    if (navigator.clipboard?.writeText) {
      navigator.clipboard.writeText(json).catch(() => {});
      setStatusMessage('Scenario JSON generated and copied to clipboard.');
    } else {
      setStatusMessage('Scenario JSON generated below.');
    }
  };

  const handleDownloadJson = () => {
    const clean = persistCurrentDraft();
    const json = exportScenarioJson(clean);
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${clean.codeName.toLowerCase().replace(/[^a-z0-9]+/g, '_')}.json`;
    a.click();
    URL.revokeObjectURL(url);
    setStatusMessage('Scenario JSON downloaded.');
  };

  const handleImport = () => {
    try {
      const imported = importScenarioJson(importText);
      const next = { ...imported, id: `custom_${Date.now()}` };
      setDraft(next);
      const nextList = [next, ...savedList];
      setSavedList(nextList);
      saveCustomScenarios(nextList);
      setShowImport(false);
      setImportText('');
      setStatusMessage(`Imported "${next.codeName}" successfully.`);
    } catch (err) {
      setStatusMessage(
        err instanceof Error ? err.message : 'Failed to parse scenario JSON.'
      );
    }
  };

  const handleTestScenario = () => {
    const clean = persistCurrentDraft();
    onLaunchScenario(clean);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#030806]/90 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-label="Custom Scenario Editor"
    >
      <div className="w-full max-w-4xl crt-panel-box p-5 md:p-6 my-auto max-h-[92vh] flex flex-col gap-4">
        {/* Header */}
        <div className="flex items-center justify-between gap-4 border-b border-[#33ff88]/25 pb-3">
          <div>
            <div className="text-xs tracking-widest text-[#00e5ff]">
              TACTICAL SIMULATION BUILDER
            </div>
            <h2 className="mt-0.5 text-xl md:text-2xl tracking-wider text-[#33ff88] crt-glow-text">
              CUSTOM SCENARIO EDITOR
            </h2>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                setDraft(createBlankScenario());
                setExportPreview(null);
                setStatusMessage('Initialized blank scenario.');
              }}
              className="crt-btn px-3 py-1.5 text-xs whitespace-nowrap"
            >
              NEW BLANK
            </button>
            <button
              type="button"
              aria-label="Close scenario editor"
              onClick={onClose}
              className="crt-btn w-9 h-9 flex items-center justify-center"
            >
              <X className="w-4 h-4 text-[#ffb000]" />
            </button>
          </div>
        </div>

        {/* Presets & Saved Strip */}
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <span className="text-[#76a68a] mr-1">PRESETS:</span>
          {PRESET_CUSTOM_SCENARIOS.map((preset) => (
            <button
              key={preset.id}
              type="button"
              onClick={() => {
                setDraft({ ...preset });
                setExportPreview(null);
                setStatusMessage(`Loaded preset: ${preset.codeName}`);
              }}
              className={`crt-btn px-2.5 py-1 whitespace-nowrap ${
                draft.id === preset.id ? 'crt-btn-ability-active' : ''
              }`}
            >
              {preset.codeName}
            </button>
          ))}
        </div>

        {/* Main Scrollable Body */}
        <div className="flex-1 min-h-0 overflow-y-auto pr-1 grid grid-cols-1 md:grid-cols-2 gap-4">
          {/* Left Column: Parameters & Modifiers */}
          <div className="space-y-3 border border-[#33ff88]/20 bg-[#040c08] p-3.5">
            <div className="text-xs font-semibold tracking-wider text-[#33ff88]">
              SHIFT PARAMETERS
            </div>

            <div className="grid grid-cols-2 gap-2.5 text-xs">
              <label className="col-span-2 flex flex-col gap-1">
                <span className="text-[#76a68a]">OPERATION CODENAME</span>
                <input
                  type="text"
                  value={draft.codeName}
                  onChange={(e) => updateDraft({ codeName: e.target.value })}
                  className="bg-[#030806] border border-[#33ff88]/30 px-2.5 py-1.5 text-[#d7f5e3] focus:outline-none focus:border-[#00e5ff]"
                />
              </label>

              <label className="flex flex-col gap-1">
                <span className="text-[#76a68a]">DURATION (30-180S)</span>
                <input
                  type="number"
                  min={30}
                  max={180}
                  value={draft.durationSec}
                  onChange={(e) =>
                    updateDraft({ durationSec: Number(e.target.value) || 60 })
                  }
                  className="bg-[#030806] border border-[#33ff88]/30 px-2.5 py-1.5 text-[#d7f5e3] tabular-nums"
                />
              </label>

              <label className="flex flex-col gap-1">
                <span className="text-[#76a68a]">SPAWN INTERVAL (S)</span>
                <input
                  type="number"
                  min={2}
                  max={12}
                  step={0.5}
                  value={draft.spawnIntervalSec}
                  onChange={(e) =>
                    updateDraft({ spawnIntervalSec: Number(e.target.value) || 5 })
                  }
                  className="bg-[#030806] border border-[#33ff88]/30 px-2.5 py-1.5 text-[#d7f5e3] tabular-nums"
                />
              </label>

              <label className="flex flex-col gap-1">
                <span className="text-[#76a68a]">BOSS ENCOUNTER</span>
                <select
                  value={draft.bossId}
                  onChange={(e) =>
                    updateDraft({ bossId: e.target.value as BossId | 'NONE' })
                  }
                  className="bg-[#030806] border border-[#33ff88]/30 px-2 py-1.5 text-[#d7f5e3]"
                >
                  <option value="NONE">NONE</option>
                  <option value="SIREN_MATRIARCH">MATRIARCH SIREN</option>
                  <option value="APEX_DREDGER">OMEGA DREDGER</option>
                </select>
              </label>

              <label className="flex flex-col gap-1">
                <span className="text-[#76a68a]">BOSS SPAWN (S)</span>
                <input
                  type="number"
                  min={3}
                  max={Math.max(5, draft.durationSec - 5)}
                  disabled={draft.bossId === 'NONE'}
                  value={draft.bossSpawnTimeSec}
                  onChange={(e) =>
                    updateDraft({ bossSpawnTimeSec: Number(e.target.value) || 15 })
                  }
                  className="bg-[#030806] border border-[#33ff88]/30 px-2.5 py-1.5 text-[#d7f5e3] tabular-nums disabled:opacity-40"
                />
              </label>
            </div>

            <div className="pt-2 border-t border-[#33ff88]/15 space-y-2.5 text-xs">
              <div className="text-xs font-semibold tracking-wider text-[#00e5ff]">
                ENVIRONMENTAL MODIFIERS
              </div>

              <label className="flex items-center justify-between gap-2 cursor-pointer">
                <span className="text-[#d7f5e3]">Thermocline Echo Interference</span>
                <input
                  type="checkbox"
                  checked={draft.modifiers.thermoclineInterference}
                  onChange={(e) =>
                    updateModifier('thermoclineInterference', e.target.checked)
                  }
                  className="accent-[#33ff88] w-4 h-4"
                />
              </label>

              <label className="flex flex-col gap-1">
                <div className="flex justify-between">
                  <span className="text-[#76a68a]">Sweep Rotor Multiplier</span>
                  <span className="text-[#33ff88] tabular-nums">
                    {draft.modifiers.sweepSpeedMultiplier.toFixed(2)}x
                  </span>
                </div>
                <input
                  type="range"
                  min={0.6}
                  max={1.5}
                  step={0.05}
                  value={draft.modifiers.sweepSpeedMultiplier}
                  onChange={(e) =>
                    updateModifier('sweepSpeedMultiplier', Number(e.target.value))
                  }
                  className="accent-[#33ff88]"
                />
              </label>

              <label className="flex flex-col gap-1">
                <div className="flex justify-between">
                  <span className="text-[#76a68a]">Reactor Recharge Multiplier</span>
                  <span className="text-[#00e5ff] tabular-nums">
                    {draft.modifiers.energyRegenMultiplier.toFixed(2)}x
                  </span>
                </div>
                <input
                  type="range"
                  min={0.6}
                  max={1.5}
                  step={0.05}
                  value={draft.modifiers.energyRegenMultiplier}
                  onChange={(e) =>
                    updateModifier('energyRegenMultiplier', Number(e.target.value))
                  }
                  className="accent-[#00e5ff]"
                />
              </label>

              <label className="flex flex-col gap-1">
                <div className="flex justify-between">
                  <span className="text-[#76a68a]">Abyssal Current (Enemy Speed)</span>
                  <span className="text-[#ffb000] tabular-nums">
                    {draft.modifiers.enemySpeedMultiplier.toFixed(2)}x
                  </span>
                </div>
                <input
                  type="range"
                  min={0.7}
                  max={1.5}
                  step={0.05}
                  value={draft.modifiers.enemySpeedMultiplier}
                  onChange={(e) =>
                    updateModifier('enemySpeedMultiplier', Number(e.target.value))
                  }
                  className="accent-[#ffb000]"
                />
              </label>
              <label className="flex items-center justify-between gap-2 cursor-pointer">
                <span className="text-[#d7f5e3]">Seismic Fault Shocks</span>
                <input
                  type="checkbox"
                  checked={Boolean(draft.modifiers.seismicFaults)}
                  onChange={(e) =>
                    updateModifier('seismicFaults', e.target.checked)
                  }
                  className="accent-[#ffb000] w-4 h-4"
                />
              </label>

              <div className="space-y-1.5 pt-1 border-t border-[#33ff88]/10">
                <label className="flex items-center justify-between gap-2 cursor-pointer">
                  <span className="text-[#d7f5e3]">Thermal Blind Spot Wedge</span>
                  <input
                    type="checkbox"
                    checked={Boolean(draft.modifiers.blindSpot)}
                    onChange={(e) =>
                      updateModifier(
                        'blindSpot',
                        e.target.checked
                          ? { centerBearingDeg: 45, halfSpanDeg: 32, label: 'THERMAL SHADOW' }
                          : null
                      )
                    }
                    className="accent-[#00e5ff] w-4 h-4"
                  />
                </label>

                {draft.modifiers.blindSpot && (
                  <label className="flex flex-col gap-1">
                    <div className="flex justify-between">
                      <span className="text-[#76a68a]">Blind Spot Center Bearing</span>
                      <span className="text-[#00e5ff] tabular-nums">
                        {draft.modifiers.blindSpot.centerBearingDeg}°
                      </span>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={355}
                      step={5}
                      value={draft.modifiers.blindSpot.centerBearingDeg}
                      onChange={(e) =>
                        updateModifier('blindSpot', {
                          ...draft.modifiers.blindSpot!,
                          centerBearingDeg: Number(e.target.value),
                        })
                      }
                      className="accent-[#00e5ff]"
                    />
                  </label>
                )}
              </div>
            </div>
          </div>

          {/* Right Column: Scripted Wave Timeline & Weights */}
          <div className="space-y-3 border border-[#33ff88]/20 bg-[#040c08] p-3.5 flex flex-col">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold tracking-wider text-[#33ff88]">
                WAVE SPAWN TIMELINE ({draft.scriptedEvents.length})
              </span>
              <button
                type="button"
                onClick={addWaveEvent}
                className="crt-btn px-2.5 py-1 text-xs flex items-center gap-1 whitespace-nowrap"
              >
                <Plus className="w-3.5 h-3.5" />
                ADD WAVE
              </button>
            </div>

            {draft.scriptedEvents.length > 0 && (
              <div className="grid grid-cols-[64px_1fr_54px_66px_30px] gap-1.5 px-1.5 text-[10px] tracking-wider text-[#76a68a]">
                <span>T (S)</span>
                <span>ARCHETYPE</span>
                <span>QTY</span>
                <span>BRG°</span>
                <span className="sr-only">ACTION</span>
              </div>
            )}

            <div className="space-y-2 max-h-[210px] overflow-y-auto pr-1 text-xs">
              {draft.scriptedEvents.length === 0 && (
                <div className="text-[#76a68a] py-3">
                  No scripted waves. Dynamic weighted spawns will still run.
                </div>
              )}
              {draft.scriptedEvents.map((ev, idx) => (
                <div
                  key={idx}
                  className="grid grid-cols-[64px_1fr_54px_66px_30px] items-center gap-1.5 border border-[#33ff88]/15 bg-[#030806] p-1.5"
                >
                  <input
                    type="number"
                    min={1}
                    max={draft.durationSec - 1}
                    aria-label={`Wave ${idx + 1} time in seconds`}
                    value={ev.timeSec}
                    onChange={(e) =>
                      updateWaveEvent(idx, { timeSec: Number(e.target.value) || 1 })
                    }
                    className="bg-[#06100c] border border-[#33ff88]/25 px-1.5 py-1 text-[#d7f5e3] tabular-nums"
                    title="Trigger Time (s)"
                  />

                  <select
                    aria-label={`Wave ${idx + 1} archetype`}
                    value={ev.archetype}
                    onChange={(e) =>
                      updateWaveEvent(idx, {
                        archetype: e.target.value as EntityArchetype,
                      })
                    }
                    className="bg-[#06100c] border border-[#33ff88]/25 px-1.5 py-1 text-[#d7f5e3]"
                  >
                    <option value="STALKER">STALKER</option>
                    <option value="LEVIATHAN">LEVIATHAN</option>
                    <option value="MIMIC">MIMIC</option>
                    <option value="MINE_LAYER">MINE LAYER</option>
                    <option value="MINE">ACOUSTIC MINE</option>
                    <option value="DECOY">DECOY</option>
                    <option value="FRIENDLY">FRIENDLY</option>
                  </select>

                  <input
                    type="number"
                    min={1}
                    max={6}
                    aria-label={`Wave ${idx + 1} count`}
                    value={ev.count}
                    onChange={(e) =>
                      updateWaveEvent(idx, { count: Number(e.target.value) || 1 })
                    }
                    className="bg-[#06100c] border border-[#33ff88]/25 px-1.5 py-1 text-[#d7f5e3] tabular-nums"
                    title="Count"
                  />

                  <input
                    type="number"
                    min={0}
                    max={359}
                    aria-label={`Wave ${idx + 1} bearing degrees`}
                    value={ev.bearingDeg ?? 0}
                    onChange={(e) =>
                      updateWaveEvent(idx, { bearingDeg: Number(e.target.value) || 0 })
                    }
                    className="bg-[#06100c] border border-[#33ff88]/25 px-1.5 py-1 text-[#d7f5e3] tabular-nums"
                    title="Bearing (°)"
                  />

                  <button
                    type="button"
                    aria-label={`Remove wave ${idx + 1}`}
                    onClick={() => removeWaveEvent(idx)}
                    className="crt-btn h-7 flex items-center justify-center text-[#ff3b3b]"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>

            {/* Dynamic Archetype Mix */}
            <div className="pt-2 border-t border-[#33ff88]/15 space-y-1.5 text-xs">
              <div className="text-[#76a68a]">AMBIENT SPAWN WEIGHTS</div>
              <div className="grid grid-cols-2 gap-2">
                {(
                  [
                    'STALKER',
                    'LEVIATHAN',
                    'MIMIC',
                    'MINE_LAYER',
                    'MINE',
                    'DECOY',
                    'FRIENDLY',
                  ] as EntityArchetype[]
                ).map((arch) => (
                  <label key={arch} className="flex items-center justify-between gap-2">
                    <span className="text-[#b9dec8]">{arch}</span>
                    <input
                      type="number"
                      min={0}
                      max={1}
                      step={0.05}
                      value={draft.weights[arch] ?? 0}
                      onChange={(e) =>
                        updateDraft({
                          weights: {
                            ...draft.weights,
                            [arch]: Number(e.target.value) || 0,
                          },
                        })
                      }
                      className="w-16 bg-[#030806] border border-[#33ff88]/25 px-1.5 py-1 text-right text-[#d7f5e3] tabular-nums"
                    />
                  </label>
                ))}
              </div>
            </div>

            {exportPreview && (
              <div className="pt-2 border-t border-[#33ff88]/15">
                <div className="flex items-center justify-between text-[11px] text-[#00e5ff] mb-1">
                  <span>EXPORTED SHIFT DEFINITION JSON</span>
                  <button
                    type="button"
                    onClick={handleDownloadJson}
                    className="underline text-[#33ff88]"
                  >
                    DOWNLOAD .JSON
                  </button>
                </div>
                <textarea
                  readOnly
                  value={exportPreview}
                  rows={5}
                  data-testid="exported-scenario-json"
                  className="w-full bg-[#030806] border border-[#33ff88]/30 p-2 text-[11px] text-[#b9dec8] font-mono"
                />
              </div>
            )}

            {showImport && (
              <div className="pt-2 border-t border-[#33ff88]/15 space-y-1.5">
                <div className="text-[11px] text-[#ffb000]">PASTE SCENARIO JSON</div>
                <textarea
                  value={importText}
                  onChange={(e) => setImportText(e.target.value)}
                  rows={4}
                  placeholder='{"scenario": {"codeName": "...", ...}}'
                  className="w-full bg-[#030806] border border-[#ffb000]/40 p-2 text-[11px] text-[#d7f5e3] font-mono"
                />
                <button
                  type="button"
                  onClick={handleImport}
                  className="crt-btn px-3 py-1 text-xs text-[#ffb000]"
                >
                  LOAD IMPORTED JSON
                </button>
              </div>
            )}
          </div>
        </div>

        {/* Footer Actions */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#33ff88]/25 pt-3">
          <div className="text-xs text-[#00e5ff] min-h-[1rem]">
            {statusMessage ?? 'Configure wave timings, modifiers, or boss encounters, then test or export.'}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => {
                setShowImport((v) => !v);
                setExportPreview(null);
              }}
              className="crt-btn px-3 py-2 text-xs flex items-center gap-1.5 whitespace-nowrap"
            >
              <Upload className="w-3.5 h-3.5" />
              IMPORT JSON
            </button>
            <button
              type="button"
              onClick={handleExport}
              className="crt-btn px-3 py-2 text-xs flex items-center gap-1.5 whitespace-nowrap"
            >
              <Download className="w-3.5 h-3.5" />
              EXPORT JSON
            </button>
            <button
              type="button"
              data-testid="test-scenario-btn"
              onClick={handleTestScenario}
              className="crt-btn crt-btn-primary px-5 py-2 text-xs tracking-widest font-semibold flex items-center gap-1.5 whitespace-nowrap"
            >
              <Play className="w-3.5 h-3.5" />
              TEST SCENARIO
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
