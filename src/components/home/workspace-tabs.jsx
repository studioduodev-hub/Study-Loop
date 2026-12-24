import Link from "@/lib/navigation";
import { useState } from "react";

const DECK_CARDS = [
  {
    id: "plan",
    label: "Study Plan",
    eyebrow: "Study Plan",
    headline: "Know exactly what comes next",
    copy: "Study Loop builds a personalized study schedule around your materials and deadlines, breaking everything into clear milestones to help you focus.",
    bgClass: "bg-[#EFD9FB]",
    href: "/study-plan",
    previewTitle: "Computer Science · Block 2",
    previewItems: [
      { text: "Recursion & base cases", done: true },
      { text: "Binary trees & traversals", done: false },
      { text: "Graph BFS vs DFS", done: false },
      { text: "Dynamic programming basics", done: false },
    ],
    sources: ["CS Syllabus", "Lecture Notes.pdf"],
  },
  {
    id: "tutor",
    label: "Tutor Me",
    eyebrow: "Tutor Me",
    headline: "Meet your 1:1 grounded AI tutor",
    copy: "Ask in English or Roman Urdu. Tutor Me gives a hint first, explains step by step, cites exact pages, and checks your understanding.",
    bgClass: "bg-[#FCF08E]",
    href: "/neno",
    previewTitle: "Tutor Me · Grounded Answer",
    previewItems: [
      { text: "Explained with page citations", done: true },
      { text: "Step-by-step guided hints", done: true },
      { text: "Quick recall check ready", done: false },
    ],
    sources: ["Bio Ch 4.pdf", "Class Notes.txt"],
  },
  {
    id: "lecture",
    label: "Live Lecture",
    eyebrow: "Live Lecture",
    headline: "Turn lectures into clean notes",
    copy: "Record live class sessions, capture transcripts in real time, and turn them into summaries or flashcards with one click.",
    bgClass: "bg-[#BFEEF7]",
    href: "/lectures",
    previewTitle: "Live Lecture · Session Notes",
    previewItems: [
      { text: "Real-time audio transcript", done: true },
      { text: "Key formulas & takeaways", done: true },
      { text: "1-click Tutor Me summary", done: false },
    ],
    sources: ["Physics Week 3", "Audio Transcript"],
  },
  {
    id: "flashcards",
    label: "Flashcards",
    eyebrow: "Flashcards",
    headline: "Remember more in less time",
    copy: "Turn any study set or highlight into spaced-repetition flashcards with confidence tracking and Anki/CSV import.",
    bgClass: "bg-[#DFF8C8]",
    href: "/flashcards",
    previewTitle: "Spaced Learning · Active Deck",
    previewItems: [
      { text: "In 1 day · 12 cards due", done: true },
      { text: "In 3 days · 8 cards mastered", done: true },
      { text: "In 7 days · Exam ready", done: false },
    ],
    sources: ["Active Recall", "Deck.csv"],
  },
  {
    id: "quizzes",
    label: "Quizzes",
    eyebrow: "Quiz Loop",
    headline: "Find weak topics before finals",
    copy: "Generate 10-format practice tests and diagnostic quizzes with instant explanations and automatic weak-topic tracking.",
    bgClass: "bg-[#F9D9C8]",
    href: "/quizzes",
    previewTitle: "Diagnostic Quiz · 10 Formats",
    previewItems: [
      { text: "Multiple Choice & True/False", done: true },
      { text: "Code Output & Find the Bug", done: true },
      { text: "Instant explanation feedback", done: false },
    ],
    sources: ["Practice Test", "Study Set"],
  },
];

export function WorkspaceTabs() {
  const [activeIndex, setActiveIndex] = useState(0);

  function selectCard(nextIndex) {
    setActiveIndex(nextIndex);
  }

  return (
    <div className="w-full min-w-0 space-y-8 overflow-x-clip">
      {/* Centered Pill Navigation */}
      <div className="flex justify-center">
        <div
          role="tablist"
          aria-label="Study Loop features"
          className="grid w-full grid-cols-3 items-center gap-1 rounded-2xl border border-hairline bg-card p-1.5 shadow-xs sm:inline-flex sm:w-auto sm:max-w-full sm:flex-wrap sm:justify-center sm:rounded-full"
        >
          {DECK_CARDS.map((card, idx) => {
            const isActive = idx === activeIndex;
            return (
              <button
                key={card.id}
                type="button"
                role="tab"
                aria-selected={isActive}
                onClick={() => selectCard(idx)}
                className={`w-full min-w-0 cursor-pointer rounded-full px-2 py-1.5 text-center text-[12px] font-semibold transition-colors sm:w-auto sm:shrink-0 sm:px-5 sm:py-2 sm:text-[13px] ${
                  isActive
                    ? "bg-[#EFECE6] text-[#141414]"
                    : "bg-transparent text-ink-muted hover:text-ink"
                }`}
              >
                {card.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Fanned Stacked-Card Deck (wider open fan on desktop, instant crisp card flip) */}
      <div className="mx-auto max-w-[920px] pb-4 md:pr-28 md:pb-8">
        <div className="grid grid-cols-1">
          {DECK_CARDS.map((card, idx) => {
            const n = DECK_CARDS.length;
            const offset = (idx - activeIndex + n) % n;
            const isFront = offset === 0;

            const stepX = offset * 28;
            const stepY = offset * 8;
            const rot = offset * 2.1;
            const scale = Math.max(0.88, 1 - offset * 0.03);
            const transformValue = isFront
              ? "translate3d(0px, 0px, 0) rotate(0deg) scale(1)"
              : `translate3d(${stepX}px, ${stepY}px, 0) rotate(${rot}deg) scale(${scale})`;
            const zIndex = isFront ? 30 : 20 - offset;

            return (
              <div
                key={card.id}
                onClick={!isFront ? () => selectCard(idx) : undefined}
                style={{
                  gridArea: "1 / 1",
                  transform: transformValue,
                  zIndex,
                }}
                className={`rounded-[24px] border border-black/10 p-6 text-[#141414] shadow-[0_18px_46px_rgba(20,20,20,0.09)] transition-transform duration-200 ease-out sm:p-8 ${card.bgClass} ${
                  isFront
                    ? "pointer-events-auto"
                    : "hidden cursor-pointer md:block"
                }`}
              >
                <div className="grid gap-6 md:grid-cols-[1fr_1.15fr] md:items-center">
                  {/* Left Copy & CTAs */}
                  <div className="min-w-0 space-y-4">
                    <p className="m-0 font-serif text-[14px] italic text-[#141414]/75">
                      {card.eyebrow}
                    </p>
                    <h3 className="m-0 font-serif text-[28px] leading-[1.12] font-semibold tracking-[-0.02em] sm:text-[34px]">
                      {card.headline}
                    </h3>
                    <p className="m-0 text-[14.5px] leading-relaxed text-[#141414]/80">
                      {card.copy}
                    </p>
                    <div className="flex flex-wrap items-center gap-2.5 pt-2">
                      <Link
                        href={card.href}
                        className="inline-flex h-10 items-center rounded-full bg-[#141414] px-5 text-[13px] font-semibold text-white no-underline transition-opacity hover:opacity-90"
                      >
                        Get started
                      </Link>
                      <button
                        type="button"
                        onClick={() => selectCard((activeIndex + 1) % n)}
                        className="inline-flex h-10 cursor-pointer items-center rounded-full border border-black/20 bg-white/60 px-5 text-[13px] font-semibold text-[#141414] transition-colors hover:bg-white"
                      >
                        Next tool →
                      </button>
                    </div>
                  </div>

                  {/* Right White Interactive Preview Card */}
                  <div className="min-w-0 rounded-2xl border border-black/8 bg-white/95 p-5 shadow-sm">
                    <div className="mb-3 flex items-center justify-between gap-2 border-b border-black/8 pb-2.5">
                      <span className="truncate text-[13px] font-semibold text-[#141414]">
                        {card.previewTitle}
                      </span>
                      <span className="shrink-0 rounded-full bg-[#FAF8F4] px-2.5 py-0.5 text-[10.5px] font-semibold text-[#5c5a55]">
                        Live
                      </span>
                    </div>
                    <ul className="m-0 list-none space-y-2.5 p-0">
                      {card.previewItems.map((item) => (
                        <li key={item.text} className="flex items-center gap-2.5 text-[13px] text-[#141414]">
                          <span
                            className={`h-3 w-3 shrink-0 rounded-full ${
                              item.done ? "bg-[#7B3FD3]" : "bg-[#E6E2DA]"
                            }`}
                          />
                          <span className="truncate">{item.text}</span>
                        </li>
                      ))}
                    </ul>
                    <div className="mt-4 flex flex-wrap items-center gap-1.5 border-t border-black/8 pt-3 text-[11px] text-[#5c5a55]">
                      <span className="font-semibold">Sources:</span>
                      {card.sources.map((src) => (
                        <span key={src} className="rounded-md bg-[#FAF8F4] px-2 py-0.5 font-medium text-[#141414]">
                          {src}
                        </span>
                      ))}
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
