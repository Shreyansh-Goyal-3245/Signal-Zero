import { useEffect, useState } from 'react';
import { ChevronRight, FastForward } from 'lucide-react';
import type { CutsceneBeat, CutsceneSequence } from '../data/cutscenes';

interface CutsceneOverlayProps {
  sequence: CutsceneSequence;
  onComplete: () => void;
  onSkip: () => void;
  onTickSound?: () => void;
}

function CutsceneVisual({ beat }: { beat: CutsceneBeat }) {
  const color =
    beat.tone === 'crimson'
      ? '#ff3b3b'
      : beat.tone === 'amber'
      ? '#ffb000'
      : beat.tone === 'cyan'
      ? '#00e5ff'
      : '#33ff88';

  return (
    <div className="relative w-full h-36 border border-[#33ff88]/25 bg-[#030806] flex items-center justify-center overflow-hidden">
      <svg viewBox="0 0 420 120" className="w-full h-full" aria-hidden="true">
        {/* Background sonar grid lines */}
        <g stroke="#33ff88" strokeOpacity="0.12" strokeWidth="1">
          <line x1="0" y1="30" x2="420" y2="30" />
          <line x1="0" y1="60" x2="420" y2="60" />
          <line x1="0" y1="90" x2="420" y2="90" />
          <line x1="70" y1="0" x2="70" y2="120" />
          <line x1="140" y1="0" x2="140" y2="120" />
          <line x1="210" y1="0" x2="210" y2="120" />
          <line x1="280" y1="0" x2="280" y2="120" />
          <line x1="350" y1="0" x2="350" y2="120" />
        </g>

        {beat.visualType === 'trench_comms' && (
          <g stroke={color} fill="none" strokeWidth="2">
            <path d="M20 60 L120 60 L138 35 L154 88 L172 22 L190 95 L206 60 L255 60" />
            <line x1="268" y1="48" x2="288" y2="72" stroke="#ff3b3b" strokeWidth="2.5" />
            <line x1="288" y1="48" x2="268" y2="72" stroke="#ff3b3b" strokeWidth="2.5" />
            <path d="M300 60 L400 60" strokeDasharray="5 5" strokeOpacity="0.5" />
          </g>
        )}

        {beat.visualType === 'sonar_contact' && (
          <g transform="translate(210, 60)" fill="none">
            <circle cx="0" cy="0" r="18" stroke={color} strokeOpacity="0.85" strokeWidth="1.8" />
            <circle cx="0" cy="0" r="36" stroke={color} strokeOpacity="0.5" strokeWidth="1.5" />
            <circle cx="0" cy="0" r="54" stroke={color} strokeOpacity="0.25" strokeWidth="1.2" />
            <polygon points="75,-20 83,-12 75,-4 67,-12" stroke="#ffb000" strokeWidth="2" />
            <polygon points="-92,16 -84,24 -92,32 -100,24" stroke="#ff3b3b" strokeWidth="2" />
            <circle cx="0" cy="0" r="3.5" fill="#33ff88" />
          </g>
        )}

        {beat.visualType === 'defense_console' && (
          <g stroke={color} fill="none" strokeWidth="1.8">
            <circle cx="95" cy="60" r="36" strokeOpacity="0.4" />
            <circle cx="95" cy="60" r="18" stroke="#00e5ff" strokeDasharray="4 3" />
            <circle cx="95" cy="60" r="4" fill="#33ff88" />
            <line x1="160" y1="60" x2="285" y2="60" stroke="#00e5ff" strokeDasharray="6 4" />
            <polygon points="310,48 324,60 310,72 296,60" stroke="#ff3b3b" fill="rgba(255,59,59,0.2)" />
            <text x="172" y="45" fill="#76a68a" stroke="none" fontSize="10" fontFamily="monospace">
              PING -&gt; CONFIRM -&gt; INTERCEPT
            </text>
          </g>
        )}

        {beat.visualType === 'boss_siren' && (
          <g transform="translate(210, 60)" fill="none">
            <circle cx="0" cy="0" r="44" stroke="#00e5ff" strokeDasharray="7 5" strokeWidth="2" />
            <circle cx="0" cy="0" r="24" stroke={color} strokeWidth="2.5" />
            <circle cx="0" cy="0" r="9" fill={color} />
            <circle cx="24" cy="0" r="4" fill={color} />
            <circle cx="-12" cy="21" r="4" fill={color} />
            <circle cx="-12" cy="-21" r="4" fill={color} />
          </g>
        )}

        {beat.visualType === 'boss_dredger' && (
          <g transform="translate(210, 60)" fill="none">
            <circle cx="0" cy="0" r="46" stroke="#00e5ff" strokeDasharray="8 4" strokeWidth="2" />
            <polygon
              points="0,-30 12,-12 30,0 12,12 0,30 -12,12 -30,0 -12,-12"
              stroke="#ff3b3b"
              strokeWidth="2.5"
              fill="rgba(255,59,59,0.16)"
            />
            <circle cx="0" cy="0" r="7" fill="#ffb000" />
          </g>
        )}

        {beat.visualType === 'dawn_rescue' && (
          <g fill="none">
            <path d="M0 90 Q105 70 210 86 T420 80" stroke="#00e5ff" strokeOpacity="0.45" strokeWidth="2" />
            <circle cx="210" cy="48" r="24" stroke="#33ff88" strokeWidth="2" />
            <path d="M180 48 L240 48 M210 18 L210 78" stroke="#33ff88" strokeOpacity="0.45" strokeWidth="1.5" />
            <circle cx="210" cy="48" r="6" fill="#33ff88" />
          </g>
        )}
      </svg>

      <div
        className="absolute top-2 left-3 text-[10px] tracking-widest uppercase"
        style={{ color }}
      >
        {beat.location}
      </div>
    </div>
  );
}

export function CutsceneOverlay({
  sequence,
  onComplete,
  onSkip,
  onTickSound,
}: CutsceneOverlayProps) {
  const [beatIndex, setBeatIndex] = useState(0);
  const [charCount, setCharCount] = useState(0);

  const beat = sequence.beats[beatIndex] ?? sequence.beats[0];
  const isLastBeat = beatIndex >= sequence.beats.length - 1;
  const isFullyTyped = charCount >= beat.text.length;

  useEffect(() => {
    setBeatIndex(0);
    setCharCount(0);
  }, [sequence.id]);

  useEffect(() => {
    if (charCount >= beat.text.length) return;
    const timer = window.setTimeout(() => {
      setCharCount((c) => Math.min(beat.text.length, c + 2));
      if (charCount % 10 === 0) {
        onTickSound?.();
      }
    }, 18);
    return () => window.clearTimeout(timer);
  }, [charCount, beat.text.length, onTickSound]);

  const handleAdvance = () => {
    if (!isFullyTyped) {
      setCharCount(beat.text.length);
      return;
    }
    if (!isLastBeat) {
      setBeatIndex((idx) => idx + 1);
      setCharCount(0);
      return;
    }
    onComplete();
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.code === 'Escape') {
        e.preventDefault();
        onSkip();
      } else if (e.code === 'Space' || e.code === 'Enter') {
        e.preventDefault();
        handleAdvance();
      }
    };
    const onBack = () => onSkip();
    const onStart = () => onComplete();
    window.addEventListener('keydown', onKey);
    window.addEventListener('gamepad:back', onBack);
    window.addEventListener('gamepad:x', onBack);
    window.addEventListener('gamepad:start', onStart);
    return () => {
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('gamepad:back', onBack);
      window.removeEventListener('gamepad:x', onBack);
      window.removeEventListener('gamepad:start', onStart);
    };
  });

  const speakerColor =
    beat.tone === 'crimson'
      ? '#ff3b3b'
      : beat.tone === 'amber'
      ? '#ffb000'
      : beat.tone === 'cyan'
      ? '#00e5ff'
      : '#33ff88';

  return (
    <div
      className="stage-modal-overlay z-40 flex items-center justify-center p-4 sm:p-5 md:p-8 bg-[#030806]/92"
      role="dialog"
      aria-modal="true"
      aria-label={sequence.title}
      data-testid="cutscene-overlay"
    >
      <div className="w-full max-w-2xl crt-panel-box p-5 md:p-7 flex flex-col gap-4">
        <div className="flex items-center justify-between gap-3 border-b border-[#33ff88]/25 pb-2.5">
          <div className="text-xs tracking-widest text-[#76a68a]">
            {sequence.title}
          </div>
          <div className="text-xs text-[#33ff88] tabular-nums">
            LOG {(beatIndex + 1).toString().padStart(2, '0')}/
            {sequence.beats.length.toString().padStart(2, '0')}
          </div>
        </div>

        <CutsceneVisual beat={beat} />

        {/* Written Dialogue / Caption Box */}
        <div className="border border-[#33ff88]/25 bg-[#040c08] p-4 min-h-[116px] flex flex-col justify-between gap-2">
          <div className="text-xs font-semibold tracking-wider" style={{ color: speakerColor }}>
            {beat.speaker}
          </div>
          <p
            className="text-sm md:text-base leading-relaxed text-[#e2f8eb]"
            data-testid="cutscene-text"
          >
            {beat.text.slice(0, charCount)}
            {!isFullyTyped && <span className="inline-block w-2 h-4 ml-1 bg-[#33ff88] align-middle" />}
          </p>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
          <button
            type="button"
            data-testid="skip-cutscene-btn"
            onClick={onSkip}
            className="crt-btn px-4 py-2 text-xs tracking-wider text-[#ffb000] flex items-center gap-1.5 whitespace-nowrap"
          >
            <FastForward className="w-3.5 h-3.5" />
            SKIP [ESC / B / X]
          </button>

          <button
            type="button"
            data-gamepad-default="true"
            data-testid="next-cutscene-btn"
            onClick={handleAdvance}
            className="crt-btn crt-btn-primary px-5 py-2 text-xs tracking-widest font-semibold flex items-center gap-1.5 whitespace-nowrap"
          >
            {!isFullyTyped ? 'REVEAL [A]' : isLastBeat ? 'CONTINUE [A]' : 'NEXT [A]'}
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>
      </div>
    </div>
  );
}
