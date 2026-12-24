import { useEffect, useState } from "react";

const LOGO_STORAGE_KEY = "studyloop_logo_variant_v1";

export const STUDY_LOOP_LOGOS = [
  {
    id: "ribbon",
    name: "01 · Ribbon Book Loop",
    tagline: "Single-stroke open folio folding into a study loop with focus bookmark",
    world: "Warm paper & quiet geometry",
  },
  {
    id: "crest",
    name: "02 · Shield Folio Crest",
    tagline: "Architectural shield split by a center stem, built for spin-to-reveal splash",
    world: "Academic crest & notebook spine",
  },
  {
    id: "mobius",
    name: "03 · Mobius Cycle",
    tagline: "Two interlocked study frames symbolizing active recall loops",
    world: "Clean repetition & precision",
  },
  {
    id: "monogram",
    name: "04 · SL Folded Monogram",
    tagline: "Architectural geometric S/L ribbon inside a clipped bookmark notch",
    world: "Editorial studio mark",
  },
  {
    id: "arch",
    name: "05 · Desk Archway",
    tagline: "Quiet library archway over an open book horizon and morning light dot",
    world: "Literary study sanctuary",
  },
];

export function getSavedLogoVariant() {
  return "ribbon";
}

export function setSavedLogoVariant() {
  if (typeof window === "undefined") return;
  window.localStorage.setItem(LOGO_STORAGE_KEY, "ribbon");
  window.dispatchEvent(new CustomEvent("studyloop:logo-change", { detail: "ribbon" }));
}

export function StudyLoopMark({ variant = "ribbon", size = 28, className = "" }) {
  switch (variant) {
    case "crest":
      return (
        <svg width={size} height={size} viewBox="0 0 32 32" fill="none" aria-hidden="true" className={`shrink-0 ${className}`}>
          <path
            d="M16 3.5L26 7.2V15.4C26 21.6 21.7 26.5 16 28.5C10.3 26.5 6 21.6 6 15.4V7.2L16 3.5Z"
            stroke="var(--teal)"
            strokeWidth="2.2"
            strokeLinejoin="round"
          />
          <path
            d="M16 4V28"
            stroke="var(--ink)"
            strokeWidth="1.75"
            strokeLinecap="round"
          />
          <path
            d="M10.5 11.5C12.3 10.6 14.1 10.8 16 12C17.9 10.8 19.7 10.6 21.5 11.5V19C19.7 18.1 17.9 18.3 16 19.5C14.1 18.3 12.3 18.1 10.5 19V11.5Z"
            stroke="var(--ink)"
            strokeWidth="1.7"
            strokeLinejoin="round"
          />
          <circle cx="23.5" cy="9.5" r="2.2" fill="var(--marigold)" />
        </svg>
      );

    case "mobius":
      return (
        <svg width={size} height={size} viewBox="0 0 32 32" fill="none" aria-hidden="true" className={`shrink-0 ${className}`}>
          <rect
            x="5"
            y="8.5"
            width="13.5"
            height="15"
            rx="4.5"
            stroke="var(--teal)"
            strokeWidth="2.2"
          />
          <rect
            x="13.5"
            y="8.5"
            width="13.5"
            height="15"
            rx="4.5"
            stroke="var(--ink)"
            strokeWidth="2.1"
          />
          <circle cx="16" cy="16" r="2.2" fill="var(--marigold)" />
        </svg>
      );

    case "monogram":
      return (
        <svg width={size} height={size} viewBox="0 0 32 32" fill="none" aria-hidden="true" className={`shrink-0 ${className}`}>
          <path
            d="M6.5 7.5C6.5 5.84 7.84 4.5 9.5 4.5H22.5C24.16 4.5 25.5 5.84 25.5 7.5V22.5C25.5 24.16 24.16 25.5 22.5 25.5H9.5C7.84 25.5 6.5 24.16 6.5 22.5V7.5Z"
            stroke="var(--teal)"
            strokeWidth="2.1"
          />
          <path
            d="M19.5 10.5H13.2C11.7 10.5 10.8 11.4 10.8 12.6C10.8 13.8 11.7 14.6 13.2 14.8L18.8 15.6C20.3 15.8 21.2 16.6 21.2 17.9C21.2 19.2 20.1 20.1 18.6 20.1H11.5"
            stroke="var(--ink)"
            strokeWidth="2.1"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path d="M12 20.1V23" stroke="var(--ink)" strokeWidth="2.1" strokeLinecap="round" />
          <circle cx="21.5" cy="9.5" r="2" fill="var(--marigold)" />
        </svg>
      );

    case "arch":
      return (
        <svg width={size} height={size} viewBox="0 0 32 32" fill="none" aria-hidden="true" className={`shrink-0 ${className}`}>
          <path
            d="M7 24V14.5C7 9.25 11.03 5 16 5C20.97 5 25 9.25 25 14.5V24"
            stroke="var(--teal)"
            strokeWidth="2.2"
            strokeLinecap="round"
          />
          <path
            d="M4.5 24H27.5"
            stroke="var(--ink)"
            strokeWidth="2"
            strokeLinecap="round"
          />
          <path
            d="M11 20.5C12.7 19.2 14.4 19.2 16 20.5C17.6 19.2 19.3 19.2 21 20.5"
            stroke="var(--ink)"
            strokeWidth="1.9"
            strokeLinecap="round"
          />
          <circle cx="16" cy="12" r="2.6" fill="var(--marigold)" />
        </svg>
      );

    case "ribbon":
    default:
      return (
        <svg width={size} height={size} viewBox="0 0 28 28" fill="none" aria-hidden="true" className={`shrink-0 ${className}`}>
          <path
            d="M6.5 8.5C6.5 6.84315 7.84315 5.5 9.5 5.5H18.5C20.1569 5.5 21.5 6.84315 21.5 8.5V14.5C21.5 18.6421 18.1421 22 14 22C9.85786 22 6.5 18.6421 6.5 14.5V8.5Z"
            stroke="var(--teal)"
            strokeWidth="2.2"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path d="M11 10.5H17M11 14H15" stroke="var(--ink)" strokeWidth="1.75" strokeLinecap="round" />
          <circle cx="19.5" cy="18.5" r="2.75" fill="var(--marigold)" />
        </svg>
      );
  }
}

export function StudyLoopLogo({ size = "default", showWordmark = true, variant }) {
  const [activeVariant, setActiveVariant] = useState(() => variant || getSavedLogoVariant());

  useEffect(() => {
    if (variant) {
      setActiveVariant(variant);
      return;
    }
    const handleSync = (e) => {
      setActiveVariant(e?.detail || getSavedLogoVariant());
    };
    window.addEventListener("studyloop:logo-change", handleSync);
    window.addEventListener("storage", handleSync);
    return () => {
      window.removeEventListener("studyloop:logo-change", handleSync);
      window.removeEventListener("storage", handleSync);
    };
  }, [variant]);

  const iconSize = size === "large" ? 34 : 27;

  return (
    <span className="group/logo inline-flex items-center gap-2.5">
      <StudyLoopMark
        variant={activeVariant}
        size={iconSize}
        className="transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover/logo:scale-105"
      />
      {showWordmark ? (
        <span
          className={
            size === "large"
              ? "font-serif text-[20px] font-medium leading-none tracking-[-0.01em] text-ink transition-colors duration-200 group-hover/logo:text-teal"
              : "font-serif text-[18px] font-medium leading-none tracking-[-0.01em] text-ink transition-colors duration-200 group-hover/logo:text-teal"
          }
        >
          Study Loop
        </span>
      ) : null}
    </span>
  );
}
