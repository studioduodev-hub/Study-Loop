import { useState } from "react";
import { useNavigate } from "react-router-dom";

const TUTORIAL_CARDS = [
  {
    id: "finn-chat",
    title: "Finn AI Chat",
    description: "Ask questions and get answers grounded in your study materials.",
    href: "/neno",
    badge: "AI Tutor",
    tint: "bg-[#EFD9FB] text-[#141414]",
    videoSrc: "/videos/neon-ai.mp4",
  },
  {
    id: "live-lecture",
    title: "Live Lecture",
    description: "Record lectures and turn them into organized notes in real time.",
    href: "/lectures",
    badge: "Notes",
    tint: "bg-[#BFEEF7] text-[#141414]",
    videoSrc: "/videos/neon-ai.mp4",
  },
  {
    id: "practice-tests",
    title: "Practice Tests",
    description: "Build realistic practice tests from your course materials.",
    href: "/study-plan",
    badge: "Exams",
    tint: "bg-[#FCF08E] text-[#141414]",
    videoSrc: "/videos/neon-ai.mp4",
  },
  {
    id: "quiz-loop",
    title: "Quiz Loop",
    description: "Generate quick quizzes and learn as you answer.",
    href: "/quizzes",
    badge: "Quizzes",
    tint: "bg-[#DFF8C8] text-[#141414]",
    videoSrc: "/videos/neon-ai.mp4",
  },
  {
    id: "essay-grading",
    title: "Essay Grading",
    description: "Get instant grades, feedback, and suggestions for your writing.",
    href: "/assignment-grader",
    badge: "Writing",
    tint: "bg-[#EFD9FB] text-[#141414]",
    videoSrc: "/videos/neon-ai.mp4",
  },
  {
    id: "audio-recap",
    title: "Audio Recap",
    description: "Turn your materials into a podcast, lecture, or audio summary.",
    href: "/audio-recaps",
    badge: "Audio",
    tint: "bg-[#BFEEF7] text-[#141414]",
    videoSrc: "/videos/neon-ai.mp4",
  },
  {
    id: "arcade",
    title: "Arcade",
    description: "Transform study materials into interactive learning games.",
    href: "/games",
    badge: "Games",
    tint: "bg-[#FCF08E] text-[#141414]",
    videoSrc: "/videos/neon-ai.mp4",
  },
  {
    id: "flashcards",
    title: "Flashcards",
    description: "Create focused flashcards from your course materials in one click.",
    href: "/flashcards",
    badge: "Recall",
    tint: "bg-[#DFF8C8] text-[#141414]",
    videoSrc: "/videos/neon-ai.mp4",
  },
];

export function TutorialsModal({ open, onClose }) {
  const navigate = useNavigate();
  const [selected, setSelected] = useState(null);

  if (!open) return null;

  function handleClose() {
    setSelected(null);
    onClose();
  }

  function handleOpenTool(href) {
    setSelected(null);
    onClose();
    navigate(href);
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Study Loop Tutorials"
      onClick={(e) => {
        if (e.target === e.currentTarget) handleClose();
      }}
      className="fixed inset-0 z-[130] flex items-end justify-center bg-black/50 p-3 backdrop-blur-[2px] sm:items-center sm:p-5"
    >
      <div className="animate-slide-up flex max-h-[90vh] w-full max-w-[780px] flex-col overflow-hidden rounded-[24px] border border-hairline bg-card text-ink shadow-2xl">
        {/* Header */}
        <div className="flex items-start justify-between gap-4 border-b border-hairline px-6 py-5">
          <div>
            <h2 className="m-0 font-serif text-[24px] font-semibold tracking-[-0.02em] text-ink">
              Study Loop Tutorials
            </h2>
            <p className="mt-1 mb-0 text-[13.5px] text-ink-muted">
              Learn how to use our platform to its full potential using our tutorials.
            </p>
          </div>
          <button
            type="button"
            onClick={handleClose}
            aria-label="Close tutorials"
            className="flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-full border border-hairline bg-paper text-[14px] text-ink-muted transition-colors hover:bg-mist hover:text-ink"
          >
            ✕
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto px-6 py-5">
          {selected ? (
            <div>
              <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={() => setSelected(null)}
                  className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-full border border-hairline bg-paper px-3.5 text-[12.5px] font-medium text-ink transition-colors hover:bg-mist"
                >
                  ← Back to tutorials
                </button>
                <button
                  type="button"
                  onClick={() => handleOpenTool(selected.href)}
                  className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-full bg-[#141414] px-4 text-[12.5px] font-semibold text-white transition-opacity hover:opacity-90"
                >
                  Open {selected.title} →
                </button>
              </div>
              <div className="overflow-hidden rounded-2xl border border-hairline bg-[#141414] shadow-sm">
                <video
                  key={selected.id}
                  src={selected.videoSrc}
                  controls
                  autoPlay
                  playsInline
                  className="aspect-video w-full object-cover"
                />
              </div>
              <div className="mt-4 flex items-start justify-between gap-3">
                <div>
                  <span className={`inline-block rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${selected.tint}`}>
                    {selected.badge}
                  </span>
                  <h3 className="mt-2 mb-1 text-[17px] font-semibold text-ink">
                    {selected.title}
                  </h3>
                  <p className="m-0 text-[13.5px] text-ink-muted">
                    {selected.description}
                  </p>
                </div>
              </div>
            </div>
          ) : (
            <div className="grid gap-3.5 sm:grid-cols-2">
              {TUTORIAL_CARDS.map((card) => (
                <button
                  key={card.id}
                  type="button"
                  onClick={() => setSelected(card)}
                  className="group flex cursor-pointer items-start gap-3.5 rounded-2xl border border-hairline bg-paper p-4 text-left transition-all duration-200 hover:-translate-y-0.5 hover:border-ink/25 hover:bg-card hover:shadow-md"
                >
                  <div className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-[12px] font-bold shadow-xs ${card.tint}`}>
                    ▶
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[14.5px] font-semibold text-ink group-hover:underline">
                        {card.title}
                      </span>
                      <span className={`shrink-0 rounded-full px-2 py-0.5 text-[10.5px] font-semibold ${card.tint}`}>
                        {card.badge}
                      </span>
                    </div>
                    <p className="mt-1 mb-0 text-[12.5px] leading-snug text-ink-muted">
                      {card.description}
                    </p>
                  </div>
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-hairline bg-paper/70 px-6 py-4">
          <p className="m-0 text-[12.5px] text-ink-muted">
            Need more help? Reach out to our support team at{" "}
            <a href="mailto:support@studyloop.app" className="font-medium text-ink underline">
              support@studyloop.app
            </a>
          </p>
          <button
            type="button"
            onClick={() => handleOpenTool("/tutor-me")}
            className="inline-flex h-9 cursor-pointer items-center rounded-full bg-[#141414] px-4 text-[12.5px] font-semibold text-white transition-opacity hover:opacity-90"
          >
            Try Tutor Me →
          </button>
        </div>
      </div>
    </div>
  );
}
