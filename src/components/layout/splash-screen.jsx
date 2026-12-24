import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { NenoLogo } from "@/components/dashboard/neno-logo";
import { StudyLoopMark } from "@/components/home/study-loop-logo";

/**
 * SplashScreen renders full-viewport portaled to document.body:
 * 1) Solid warm-paper backdrop from frame 0 (zero white flash, zero bottom edge bleed)
 * 2) Bold bare Study Loop Shield Crest spins from right side into center
 * 3) Vertical shield stem extends cleanly
 * 4) Large serif "Study Loop" wordmark slides out with smooth shimmer
 */
export function SplashScreen({ ready = true, onDone }) {
  const [minElapsed, setMinElapsed] = useState(false);
  const [fading, setFading] = useState(false);
  const onDoneRef = useRef(onDone);
  onDoneRef.current = onDone;

  useEffect(() => {
    const t = setTimeout(() => setMinElapsed(true), 850);
    return () => clearTimeout(t);
  }, []);

  useEffect(() => {
    if (!minElapsed || !ready) return;
    setFading(true);
    const t = setTimeout(() => {
      onDoneRef.current?.();
    }, 300);
    return () => clearTimeout(t);
  }, [minElapsed, ready]);

  const node = (
    <div
      role="status"
      aria-label="Study Loop"
      onClick={() => setMinElapsed(true)}
      className={`fixed inset-0 z-[300] flex h-[100dvh] w-screen cursor-pointer items-center justify-center bg-paper px-6 transition-opacity duration-250 ${
        fading ? "pointer-events-none opacity-0" : "opacity-100"
      }`}
    >
      <div className="flex items-center gap-3.5 sm:gap-7">
        <div className="animate-splash-spin flex h-14 w-14 items-center justify-center sm:h-24 sm:w-24">
          <StudyLoopMark variant="ribbon" size={56} />
        </div>

        <span
          aria-hidden="true"
          className="animate-splash-line h-12 w-[3px] rounded-full bg-teal/70 sm:h-20"
        />

        <span className="animate-splash-shine font-serif text-[34px] font-semibold tracking-[-0.03em] sm:text-[72px]">
          Study Loop
        </span>
      </div>
    </div>
  );

  return typeof document !== "undefined" ? createPortal(node, document.body) : node;
}

/**
 * WelcomeOverlay renders full-viewport portaled to document.body so NO dark shell edges
 * ever peek out below, and dismisses cleanly with zero lingering ghost text.
 */
export function WelcomeOverlay({ mode, firstName, onDismiss }) {
  const [fading, setFading] = useState(false);
  const dismissRef = useRef(onDismiss);
  dismissRef.current = onDismiss;

  useEffect(() => {
    if (!mode) return;
    setFading(false);
    const holdMs =
      mode === "new" ? 2500 : mode === "long_absence" ? 2700 : 1650;
    const fadeTimer = setTimeout(() => setFading(true), holdMs);
    const doneTimer = setTimeout(() => dismissRef.current?.(), holdMs + 300);
    return () => {
      clearTimeout(fadeTimer);
      clearTimeout(doneTimer);
    };
  }, [mode]);

  if (!mode) return null;

  const content =
    mode === "new" ? (
      <div
        onClick={() => dismissRef.current?.()}
        className={`fixed inset-0 z-[300] flex h-[100dvh] w-screen cursor-pointer flex-col items-center justify-center bg-paper px-6 text-center transition-opacity duration-300 ${
          fading ? "pointer-events-none opacity-0" : "opacity-100"
        }`}
      >
        <p className="animate-welcome-rise m-0 text-[15px] font-medium tracking-[0.06em] text-teal uppercase">
          Welcome to Study Loop
        </p>
        <h1
          className="animate-welcome-rise m-0 mt-3 font-serif text-[44px] font-medium leading-[1.05] tracking-[-0.03em] text-ink sm:text-[64px]"
          style={{ animationDelay: "320ms" }}
        >
          Welcome, {firstName || "Student"}
        </h1>
      </div>
    ) : mode === "long_absence" ? (
      <div
        onClick={() => dismissRef.current?.()}
        className={`fixed inset-0 z-[300] flex h-[100dvh] w-screen cursor-pointer flex-col items-center justify-center bg-paper px-6 text-center transition-opacity duration-300 ${
          fading ? "pointer-events-none opacity-0" : "opacity-100"
        }`}
      >
        <div className="animate-welcome-rise flex flex-col items-center gap-3">
          <NenoLogo size={48} happy />
          <h1 className="m-0 font-serif text-[36px] font-medium leading-[1.1] tracking-[-0.02em] text-ink sm:text-[52px]">
            Long time no see, {firstName || "Student"}
          </h1>
          <p className="m-0 max-w-[460px] text-[15px] text-ink-muted">
            Welcome back to Study Loop — ready to pick up right where you left off.
          </p>
        </div>
      </div>
    ) : (
      <div
        onClick={() => dismissRef.current?.()}
        className={`fixed inset-0 z-[300] flex h-[100dvh] w-screen cursor-pointer flex-col items-center justify-center bg-paper px-6 text-center transition-opacity duration-300 ${
          fading ? "pointer-events-none opacity-0" : "opacity-100"
        }`}
      >
        <div className="animate-welcome-rise flex flex-col items-center gap-4">
          <div className="flex h-16 w-16 items-center justify-center rounded-full border border-hairline bg-mist/85">
            <NenoLogo size={40} happy />
          </div>
          <h1 className="m-0 font-serif text-[38px] font-medium leading-[1.08] tracking-[-0.025em] text-ink sm:text-[56px]">
            Welcome back, {firstName || "Student"}
          </h1>
        </div>
      </div>
    );

  return typeof document !== "undefined" ? createPortal(content, document.body) : content;
}
