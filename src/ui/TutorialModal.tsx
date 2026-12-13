import { useEffect, useState } from 'react';
import { Gamepad2, Keyboard, Play, SkipForward } from 'lucide-react';
import { TUTORIAL_STEPS, XBOX_TUTORIAL_STEPS } from '../data/cutscenes';

interface TutorialModalProps {
  primaryLabel: string;
  gamepadConnected?: boolean;
  gamepadName?: string | null;
  onStartOrClose: () => void;
  onSkip: () => void;
}

function XboxControllerDiagram() {
  return (
    <div className="border border-[#00e5ff]/35 bg-[#040c0a] p-3 sm:p-4">
      <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
        <span className="text-[11px] tracking-widest text-[#00e5ff]">
          XBOX CONTROLLER TACTICAL LAYOUT
        </span>
        <span className="text-[11px] text-[#76a68a]">
          MENUS: D-PAD/LS MOVE · A SELECT · B BACK · LB/RB TABS · RS SCROLL
        </span>
      </div>

      <svg
        viewBox="0 0 760 250"
        className="w-full h-auto max-h-[210px]"
        role="img"
        aria-label="Xbox controller layout diagram showing radar aiming, quick ping, triggers, D-pad specials, and face buttons"
      >
        {/* Left & Right Bumper/Trigger callouts */}
        <g fontFamily="'Share Tech Mono', monospace" fontSize="11">
          {/* LT */}
          <text x="16" y="24" fill="#ff3b3b" fontWeight="bold">LT</text>
          <text x="38" y="24" fill="#d7f5e3">QUICK INTERCEPTOR</text>
          <line x1="168" y1="20" x2="270" y2="42" stroke="#ff3b3b" strokeOpacity="0.65" strokeDasharray="3 3" />

          {/* LB */}
          <text x="16" y="54" fill="#00e5ff" fontWeight="bold">LB</text>
          <text x="38" y="54" fill="#d7f5e3">PREV TOOL / TAB LEFT</text>
          <line x1="194" y1="50" x2="274" y2="62" stroke="#00e5ff" strokeOpacity="0.65" strokeDasharray="3 3" />

          {/* LS */}
          <text x="16" y="102" fill="#33ff88" fontWeight="bold">LS</text>
          <text x="38" y="102" fill="#d7f5e3">AIM RADAR / STEER RAID SUB</text>
          <line x1="226" y1="98" x2="292" y2="106" stroke="#33ff88" strokeOpacity="0.65" strokeDasharray="3 3" />

          {/* D-PAD */}
          <text x="16" y="156" fill="#ffb000" fontWeight="bold">D-PAD</text>
          <text x="58" y="156" fill="#d7f5e3">← EMP · ↑ SURGE · → SEAL · ↓ BUOY</text>
          <line x1="274" y1="152" x2="328" y2="152" stroke="#ffb000" strokeOpacity="0.65" strokeDasharray="3 3" />

          {/* VIEW */}
          <text x="16" y="214" fill="#76a68a" fontWeight="bold">VIEW</text>
          <text x="52" y="214" fill="#b9dec8">OPEN XBOX GUIDE</text>
          <line x1="176" y1="210" x2="348" y2="106" stroke="#76a68a" strokeOpacity="0.55" strokeDasharray="3 3" />

          {/* RT */}
          <text x="556" y="24" fill="#ff3b3b" fontWeight="bold">RT</text>
          <text x="578" y="24" fill="#d7f5e3">FIRE SELECTED TOOL</text>
          <line x1="548" y1="20" x2="492" y2="42" stroke="#ff3b3b" strokeOpacity="0.65" strokeDasharray="3 3" />

          {/* RB */}
          <text x="556" y="54" fill="#00e5ff" fontWeight="bold">RB</text>
          <text x="578" y="54" fill="#d7f5e3">NEXT TOOL / TAB RIGHT</text>
          <line x1="548" y1="50" x2="486" y2="62" stroke="#00e5ff" strokeOpacity="0.65" strokeDasharray="3 3" />

          {/* Y */}
          <text x="564" y="88" fill="#ffb000" fontWeight="bold">Y</text>
          <text x="580" y="88" fill="#d7f5e3">RAIL TORPEDO / BUOY</text>
          <line x1="556" y1="84" x2="464" y2="90" stroke="#ffb000" strokeOpacity="0.65" strokeDasharray="3 3" />

          {/* X */}
          <text x="564" y="114" fill="#00e5ff" fontWeight="bold">X</text>
          <text x="580" y="114" fill="#d7f5e3">QUICK SONAR PING</text>
          <line x1="556" y1="110" x2="444" y2="110" stroke="#00e5ff" strokeOpacity="0.65" strokeDasharray="3 3" />

          {/* B */}
          <text x="564" y="140" fill="#ff3b3b" fontWeight="bold">B</text>
          <text x="580" y="140" fill="#d7f5e3">LURE / RAID DRONE / BACK</text>
          <line x1="556" y1="136" x2="482" y2="112" stroke="#ff3b3b" strokeOpacity="0.65" strokeDasharray="3 3" />

          {/* A */}
          <text x="564" y="166" fill="#33ff88" fontWeight="bold">A</text>
          <text x="580" y="166" fill="#d7f5e3">FIRE TOOL / MENU SELECT</text>
          <line x1="556" y1="162" x2="464" y2="132" stroke="#33ff88" strokeOpacity="0.65" strokeDasharray="3 3" />

          {/* RS */}
          <text x="564" y="200" fill="#33ff88" fontWeight="bold">RS</text>
          <text x="584" y="200" fill="#d7f5e3">AIM RETICLE / SCROLL</text>
          <line x1="556" y1="196" x2="432" y2="152" stroke="#33ff88" strokeOpacity="0.65" strokeDasharray="3 3" />

          {/* MENU */}
          <text x="564" y="226" fill="#76a68a" fontWeight="bold">MENU</text>
          <text x="602" y="226" fill="#b9dec8">PAUSE / START</text>
          <line x1="556" y1="222" x2="412" y2="106" stroke="#76a68a" strokeOpacity="0.55" strokeDasharray="3 3" />
        </g>

        {/* Controller Silhouette */}
        <g transform="translate(248, 32)">
          {/* Triggers & Bumpers */}
          <rect x="22" y="4" width="38" height="12" rx="4" fill="#18080a" stroke="#ff3b3b" strokeWidth="1.5" />
          <rect x="204" y="4" width="38" height="12" rx="4" fill="#18080a" stroke="#ff3b3b" strokeWidth="1.5" />
          <path d="M18 22 Q44 12 72 22 L72 32 L18 32 Z" fill="#081a18" stroke="#00e5ff" strokeWidth="1.5" />
          <path d="M192 22 Q220 12 246 22 L246 32 L192 32 Z" fill="#081a18" stroke="#00e5ff" strokeWidth="1.5" />

          {/* Main Xbox Shell */}
          <path
            d="M28 32 Q132 20 236 32 Q258 70 256 144 Q252 178 224 182 Q204 182 184 142 L80 142 Q60 182 40 182 Q12 178 8 144 Q6 70 28 32 Z"
            fill="#06120d"
            stroke="#33ff88"
            strokeWidth="2"
          />

          {/* Xbox Guide Button */}
          <circle cx="132" cy="54" r="10" fill="#0a2419" stroke="#33ff88" strokeWidth="1.8" />
          <path d="M126 48 L138 60 M138 48 L126 60" stroke="#33ff88" strokeWidth="1.6" />

          {/* View & Menu */}
          <circle cx="102" cy="74" r="6" fill="#081611" stroke="#76a68a" strokeWidth="1.3" />
          <circle cx="162" cy="74" r="6" fill="#081611" stroke="#76a68a" strokeWidth="1.3" />

          {/* Left Stick (LS) */}
          <circle cx="62" cy="74" r="18" fill="#040c08" stroke="#33ff88" strokeWidth="1.8" />
          <circle cx="62" cy="74" r="10" fill="#0d291d" stroke="#33ff88" strokeWidth="1.2" />
          <text x="55" y="78" fill="#33ff88" fontSize="10" fontFamily="monospace" fontWeight="bold">LS</text>

          {/* D-Pad */}
          <path
            d="M84 102 H96 V114 H108 V126 H96 V138 H84 V126 H72 V114 H84 Z"
            fill="#0c1810"
            stroke="#ffb000"
            strokeWidth="1.6"
          />

          {/* Right Stick (RS) */}
          <circle cx="168" cy="118" r="18" fill="#040c08" stroke="#33ff88" strokeWidth="1.8" />
          <circle cx="168" cy="118" r="10" fill="#0d291d" stroke="#33ff88" strokeWidth="1.2" />
          <text x="161" y="122" fill="#33ff88" fontSize="10" fontFamily="monospace" fontWeight="bold">RS</text>

          {/* Face Buttons Y / X / B / A */}
          <circle cx="212" cy="56" r="8.5" fill="#171204" stroke="#ffb000" strokeWidth="1.6" />
          <text x="208" y="60" fill="#ffb000" fontSize="10" fontFamily="monospace" fontWeight="bold">Y</text>

          <circle cx="194" cy="74" r="8.5" fill="#04151a" stroke="#00e5ff" strokeWidth="1.6" />
          <text x="190" y="78" fill="#00e5ff" fontSize="10" fontFamily="monospace" fontWeight="bold">X</text>

          <circle cx="230" cy="74" r="8.5" fill="#1a0608" stroke="#ff3b3b" strokeWidth="1.6" />
          <text x="226" y="78" fill="#ff3b3b" fontSize="10" fontFamily="monospace" fontWeight="bold">B</text>

          <circle cx="212" cy="92" r="8.5" fill="#061a10" stroke="#33ff88" strokeWidth="1.6" />
          <text x="208" y="96" fill="#33ff88" fontSize="10" fontFamily="monospace" fontWeight="bold">A</text>
        </g>
      </svg>
    </div>
  );
}

export function TutorialModal({
  primaryLabel,
  gamepadConnected = false,
  gamepadName = null,
  onStartOrClose,
  onSkip,
}: TutorialModalProps) {
  const [guideTab, setGuideTab] = useState<'XBOX' | 'KEYBOARD'>('XBOX');

  useEffect(() => {
    const onTab = () => {
      setGuideTab((prev) => (prev === 'XBOX' ? 'KEYBOARD' : 'XBOX'));
    };
    const onBack = () => onSkip();
    const onStart = () => onStartOrClose();
    const onKey = (e: KeyboardEvent) => {
      if (e.code === 'Escape') {
        e.preventDefault();
        onSkip();
      } else if (e.code === 'Enter' || e.code === 'Space') {
        e.preventDefault();
        onStartOrClose();
      }
    };
    window.addEventListener('gamepad:tab', onTab);
    window.addEventListener('gamepad:back', onBack);
    window.addEventListener('gamepad:start', onStart);
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('gamepad:tab', onTab);
      window.removeEventListener('gamepad:back', onBack);
      window.removeEventListener('gamepad:start', onStart);
      window.removeEventListener('keydown', onKey);
    };
  }, [onStartOrClose, onSkip]);

  const activeSteps = guideTab === 'XBOX' ? XBOX_TUTORIAL_STEPS : TUTORIAL_STEPS;

  return (
    <div
      className="stage-modal-overlay z-40 flex items-center justify-center p-4 sm:p-6 bg-[#030806]/90 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-label="Xbox Controller & Tactical Field Manual"
      data-testid="tutorial-modal"
    >
      <div className="w-full max-w-4xl crt-panel-box p-4 sm:p-6 my-auto max-h-[92vh] flex flex-col gap-3.5">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#33ff88]/25 pb-3">
          <div>
            <div className="text-xs tracking-widest text-[#33ff88]">
              WATCH OFFICER FIELD MANUAL
            </div>
            <h2 className="mt-0.5 text-xl md:text-2xl tracking-wider text-[#d7f5e3]">
              {guideTab === 'XBOX'
                ? 'XBOX CONTROLLER BRIEFING & COMBAT GUIDE'
                : 'KEYBOARD & MOUSE TACTICAL BRIEFING'}
            </h2>
          </div>

          <div className="text-right text-[11px] tracking-wider">
            <div className={gamepadConnected ? 'text-[#33ff88]' : 'text-[#76a68a]'}>
              {gamepadConnected
                ? `${gamepadName || 'XBOX CONTROLLER'} CONNECTED`
                : 'PLUG IN ANY XBOX CONTROLLER FOR AUTO SUPPORT'}
            </div>
            <div className="text-[#00e5ff] mt-0.5">LB / RB SWITCH GUIDE</div>
          </div>
        </div>

        {/* Control Scheme Selector */}
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setGuideTab('XBOX')}
            className={`crt-btn px-3.5 py-2 text-xs tracking-wider flex items-center gap-1.5 whitespace-nowrap shrink-0 ${
              guideTab === 'XBOX' ? 'crt-btn-ability-active text-[#00e5ff]' : 'text-[#b9dec8]'
            }`}
          >
            <Gamepad2 className="w-3.5 h-3.5" />
            XBOX CONTROLLER
          </button>

          <button
            type="button"
            onClick={() => setGuideTab('KEYBOARD')}
            className={`crt-btn px-3.5 py-2 text-xs tracking-wider flex items-center gap-1.5 whitespace-nowrap shrink-0 ${
              guideTab === 'KEYBOARD' ? 'crt-btn-ability-active text-[#33ff88]' : 'text-[#b9dec8]'
            }`}
          >
            <Keyboard className="w-3.5 h-3.5" />
            KEYBOARD & MOUSE
          </button>
        </div>

        {/* Scrollable Content */}
        <div className="flex-1 min-h-0 overflow-y-auto pr-1 space-y-3">
          {guideTab === 'XBOX' && <XboxControllerDiagram />}

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {activeSteps.map((step) => (
              <div
                key={step.code}
                className="border border-[#33ff88]/25 bg-[#050e0a] p-3.5 flex flex-col gap-1.5"
              >
                <div className="flex items-center justify-between gap-2 text-xs">
                  <span className="font-semibold tracking-wider" style={{ color: step.accent }}>
                    {step.code}
                  </span>
                  <span className="text-[#76a68a] text-[10px] tracking-wider">
                    {step.actionHint}
                  </span>
                </div>
                <div className="text-sm font-semibold text-[#d7f5e3]">{step.title}</div>
                <p className="text-xs leading-relaxed text-[#b9dec8]">{step.description}</p>
              </div>
            ))}
          </div>

          {guideTab === 'KEYBOARD' && (
            <div className="border border-[#33ff88]/20 bg-[#040b08] p-3 text-xs text-[#9ac2aa] flex flex-wrap items-center gap-x-4 gap-y-1">
              <span><strong className="text-[#00e5ff]">L-CLICK</strong> Active Tool</span>
              <span><strong className="text-[#ff3b3b]">R-CLICK / SPACE</strong> Interceptor</span>
              <span><strong className="text-[#33ff88]">[1]-[5]</strong> Select Tool</span>
              <span><strong className="text-[#ffb000]">Q</strong> Acoustic Lure / Raid Drone</span>
              <span><strong className="text-[#00e5ff]">E / F / R</strong> Specials</span>
              <span><strong className="text-[#d7f5e3]">WASD</strong> Steer Raid Sub</span>
              <span><strong className="text-[#d7f5e3]">P / M</strong> Pause / Mute</span>
            </div>
          )}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-[#33ff88]/20">
          <button
            type="button"
            data-testid="skip-tutorial-btn"
            onClick={onSkip}
            className="crt-btn px-4 py-2 text-xs tracking-wider text-[#76a68a] flex items-center gap-1.5 whitespace-nowrap"
          >
            <SkipForward className="w-3.5 h-3.5" />
            CLOSE [ESC / B]
          </button>

          <button
            type="button"
            data-gamepad-default="true"
            data-start="true"
            data-testid="close-tutorial-btn"
            onClick={onStartOrClose}
            className="crt-btn crt-btn-primary px-6 py-2.5 text-xs tracking-widest font-semibold flex items-center gap-1.5 whitespace-nowrap"
          >
            <Play className="w-3.5 h-3.5" />
            {primaryLabel}
          </button>
        </div>
      </div>
    </div>
  );
}
