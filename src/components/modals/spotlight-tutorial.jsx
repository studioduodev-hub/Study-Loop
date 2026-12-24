import { useEffect, useState } from "react";

const TOUR_STEPS = [
  {
    selector: '[data-tour="rail"]',
    title: "1. Workspace Navigation Rail",
    desc: "Jump quickly between Home, Search (Ctrl+K), Sets, Messages, Calendar, and Account Settings.",
    placement: "right",
  },
  {
    selector: '[data-tour="drawer"]',
    title: "2. Active Study Set & Tools",
    desc: "Switch your active Study Set and open Study Plan, Tutor Me, Record Lecture, Flashcards, or Quizzes.",
    placement: "right",
  },
  {
    selector: '[data-tour="topbar"]',
    title: "3. Streak, Plans & Study Timer",
    desc: "Track your daily study streak, upgrade plans, view notifications, or run a 25m focus timer.",
    placement: "bottom",
  },
  {
    selector: '[data-tour="avatar"]',
    title: "4. Your Profile & Theme Switcher",
    desc: "Switch Light / Dark / System theme, open Your Profile for XP & Daily Objectives, or check Leaderboards.",
    placement: "right",
  },
];

export function SpotlightTutorial({ step, onStepChange }) {
  const [rect, setRect] = useState(null);

  useEffect(() => {
    if (step < 0 || step >= TOUR_STEPS.length) {
      setRect(null);
      return;
    }

    function measure() {
      const target = document.querySelector(TOUR_STEPS[step].selector);
      if (!target) {
        setRect(null);
        return;
      }
      const r = target.getBoundingClientRect();
      if (r.width === 0 && r.height === 0) {
        setRect(null);
        return;
      }
      setRect({
        top: Math.max(8, r.top - 6),
        left: Math.max(8, r.left - 6),
        width: r.width + 12,
        height: r.height + 12,
      });
    }

    measure();
    window.addEventListener("resize", measure);
    window.addEventListener("scroll", measure, true);
    return () => {
      window.removeEventListener("resize", measure);
      window.removeEventListener("scroll", measure, true);
    };
  }, [step]);

  if (step < 0 || step >= TOUR_STEPS.length) return null;

  const current = TOUR_STEPS[step];

  // Position tooltip cleanly inside viewport near the spotlighted element
  let tooltipStyle = {
    top: "50%",
    left: "50%",
    transform: "translate(-50%, -50%)",
  };
  if (rect && typeof window !== "undefined") {
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    if (vw < 640) {
      tooltipStyle = {
        bottom: "16px",
        left: "16px",
        right: "16px",
      };
    } else if (current.placement === "bottom") {
      tooltipStyle = {
        top: `${Math.min(vh - 250, rect.top + rect.height + 16)}px`,
        right: "24px",
      };
    } else {
      const preferLeft = rect.left + rect.width + 18;
      tooltipStyle = {
        top: `${Math.max(24, Math.min(vh - 250, rect.top))}px`,
        left: `${Math.min(vw - 380, preferLeft)}px`,
      };
    }
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Interactive Study Loop Tutorial"
      className="fixed inset-0 z-[140]"
    >
      {/* Dimmed backdrop if no rect */}
      {!rect ? <div className="fixed inset-0 bg-black/50 backdrop-blur-[1px]" /> : null}

      {/* Smoothly animating spotlight cutout */}
      {rect ? (
        <div
          aria-hidden="true"
          style={{
            top: rect.top,
            left: rect.left,
            width: rect.width,
            height: rect.height,
            boxShadow: "0 0 0 9999px rgba(15, 15, 15, 0.56)",
          }}
          className="pointer-events-none fixed rounded-2xl ring-2 ring-[#FCF08E] transition-all duration-300 ease-out"
        />
      ) : null}

      {/* Floating Tooltip Card */}
      <div
        style={tooltipStyle}
        className="fixed z-10 w-[min(360px,calc(100vw-32px))] rounded-[22px] border border-hairline bg-card p-5 text-ink shadow-2xl transition-all duration-300 ease-out"
      >
        <div className="flex items-center justify-between gap-2">
          <span className="rounded-full bg-[#FCF08E] px-2.5 py-0.5 font-mono text-[11px] font-semibold text-[#141414]">
            Step {step + 1} of {TOUR_STEPS.length}
          </span>
          <button
            type="button"
            onClick={() => onStepChange(-1)}
            className="cursor-pointer border-0 bg-transparent text-[12px] font-medium text-ink-muted hover:text-ink"
          >
            Skip
          </button>
        </div>

        <h3 className="mt-3 mb-1.5 font-serif text-[20px] font-semibold text-ink">
          {current.title}
        </h3>
        <p className="m-0 text-[13px] leading-relaxed text-ink-muted">
          {current.desc}
        </p>

        <div className="mt-4 flex gap-1.5">
          {TOUR_STEPS.map((t, i) => (
            <span
              key={t.title}
              className={`h-1.5 flex-1 rounded-full transition-all duration-300 ${
                i <= step ? "bg-[#141414]" : "bg-mist"
              }`}
            />
          ))}
        </div>

        <div className="mt-4 flex items-center justify-between gap-2">
          <button
            type="button"
            disabled={step === 0}
            onClick={() => onStepChange(Math.max(0, step - 1))}
            className="h-8 cursor-pointer rounded-full border border-hairline bg-paper px-3.5 text-[12px] font-semibold text-ink disabled:opacity-40"
          >
            ← Back
          </button>
          <button
            type="button"
            onClick={() => (step >= TOUR_STEPS.length - 1 ? onStepChange(-1) : onStepChange(step + 1))}
            className="h-8 cursor-pointer rounded-full bg-[#141414] px-4 text-[12px] font-semibold text-white hover:opacity-90"
          >
            {step >= TOUR_STEPS.length - 1 ? "Finish ✓" : "Next →"}
          </button>
        </div>
      </div>
    </div>
  );
}
