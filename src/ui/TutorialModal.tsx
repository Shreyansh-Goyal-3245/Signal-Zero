import { useEffect } from 'react';
import { FastForward, Play } from 'lucide-react';
import { TUTORIAL_STEPS } from '../data/cutscenes';

interface TutorialModalProps {
  primaryLabel: string;
  onStartOrClose: () => void;
  onSkip: () => void;
}

export function TutorialModal({
  primaryLabel,
  onStartOrClose,
  onSkip,
}: TutorialModalProps) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.code === 'Escape') {
        e.preventDefault();
        onSkip();
      } else if (e.code === 'Enter' || e.code === 'Space') {
        e.preventDefault();
        onStartOrClose();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onSkip, onStartOrClose]);

  return (
    <div
      className="stage-modal-overlay z-40 flex items-center justify-center p-4 md:p-6 bg-[#030806]/92 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-label="Field Manual & How To Play"
      data-testid="tutorial-modal"
    >
      <div className="w-full max-w-2xl crt-panel-box p-5 md:p-6 my-auto">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#33ff88]/25 pb-3">
          <div>
            <div className="text-xs tracking-widest text-[#00e5ff]">
              OPERATOR TRAINING BRIEF
            </div>
            <h2 className="mt-0.5 text-xl md:text-2xl tracking-wider text-[#33ff88] crt-glow-text">
              HOW TO OPERATE THE CONSOLE
            </h2>
          </div>
          <button
            type="button"
            data-testid="skip-tutorial-btn"
            onClick={onSkip}
            className="crt-btn px-3.5 py-1.5 text-xs tracking-wider text-[#ffb000] flex items-center gap-1.5 whitespace-nowrap"
          >
            <FastForward className="w-3.5 h-3.5" />
            SKIP GUIDE [ESC]
          </button>
        </div>

        <div className="mt-4 grid grid-cols-1 sm:grid-cols-2 gap-3">
          {TUTORIAL_STEPS.map((step) => (
            <div
              key={step.code}
              className="border border-[#33ff88]/25 bg-[#040c08] p-3.5 flex flex-col gap-1.5"
            >
              <div className="flex items-center justify-between text-[11px] tracking-wider">
                <span style={{ color: step.accent }} className="font-semibold">
                  {step.code}
                </span>
                <span className="text-[#76a68a]">{step.title}</span>
              </div>
              <div className="text-[11px] font-semibold text-[#d7f5e3]">
                {step.actionHint}
              </div>
              <p className="text-xs leading-relaxed text-[#9ac2aa]">
                {step.description}
              </p>
            </div>
          ))}
        </div>

        <div className="mt-5 flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-[#33ff88]/20">
          <div className="text-xs text-[#76a68a]">
            TIP: You can reopen this guide anytime from the Pause menu or Title screen.
          </div>

          <button
            type="button"
            data-testid="tutorial-continue-btn"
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
