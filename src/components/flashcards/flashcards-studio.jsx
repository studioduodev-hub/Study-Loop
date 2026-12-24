import { useEffect, useRef, useState } from "react";
import { NenoLogo } from "@/components/dashboard/neno-logo";
import { AppShell } from "@/components/layout/app-shell";
import { CustomSelect } from "@/components/shared/custom-select";
import { useSyncedActiveSet } from "@/lib/student/activeSet";
import { logStudentActivity } from "@/lib/student/activity";
import { createClient } from "@/lib/supabase/client";

const STARTER_DECK = [
  {
    front: "Why does Breadth-First Search (BFS) use a FIFO queue?",
    back: "Because processing vertices in first-in, first-out order guarantees every node at distance d is visited before any node at distance d + 1.",
  },
  {
    front: "What makes active recall stronger than re-reading notes?",
    back: "Retrieving an answer from memory strengthens neural pathways, whereas passive re-reading only trains familiarity.",
  },
  {
    front: "How should weak topics be prioritized in Study Loop?",
    back: "Any quiz topic scoring under 70% should be reviewed first through spaced flashcards and short practice sets.",
  },
  {
    front: "When is binary search faster than linear scan?",
    back: "Whenever items are already sorted — halving the search space each step achieves O(log n) lookup time.",
  },
];

const CONFIDENCE_LEVELS = [
  { id: "hard", label: "Need Review", tone: "border-red-300 bg-[#FDECEA] text-[#9A2D25]" },
  { id: "unsure", label: "Getting There", tone: "border-amber-300 bg-[#FEF6E0] text-[#8E5B08]" },
  { id: "easy", label: "Got It", tone: "border-teal/40 bg-mist text-teal" },
];

function FlashConfidenceIcon({ id }) {
  if (id === "hard") {
    return (
      <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1">
        <circle cx="12" cy="12" r="9" />
        <path d="M12 8v5M12 16h.01" />
      </svg>
    );
  }
  if (id === "unsure") {
    return (
      <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1">
        <circle cx="12" cy="12" r="9" />
        <path d="M9.5 9.5a2.5 2.5 0 0 1 4.8.8c0 1.6-2.3 2.1-2.3 3.2M12 17h.01" />
      </svg>
    );
  }
  return (
    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1">
      <circle cx="12" cy="12" r="9" />
      <path d="M8.5 12.5l2.5 2.5 4.8-5" />
    </svg>
  );
}

export function FlashcardsStudio({ data }) {
  const [cards, setCards] = useState([]);
  const [index, setIndex] = useState(0);
  const [flipped, setFlipped] = useState(false);
  const [rotatePhase, setRotatePhase] = useState("idle");
  const timerRef = useRef(null);

  const [topicInput, setTopicInput] = useState("");
  const [selectedCourseId, setSelectedCourseId] = useSyncedActiveSet(data.courses);
  const [selectedDocId, setSelectedDocId] = useState("");
  const [generating, setGenerating] = useState(false);
  const [genProgress, setGenProgress] = useState(0);
  const [errorMsg, setErrorMsg] = useState("");

  const [cardConfidence, setCardConfidence] = useState({});
  const [bookmarked, setBookmarked] = useState({});
  const [liked, setLiked] = useState({});
  const [shuffleConfirmOpen, setShuffleConfirmOpen] = useState(false);
  const [hubOpen, setHubOpen] = useState(false);
  const [showSpacedBanner, setShowSpacedBanner] = useState(true);
  const [showAnkiBanner, setShowAnkiBanner] = useState(true);
  const [wizardOpen, setWizardOpen] = useState(false);
  const [wizardStep, setWizardStep] = useState(1);
  const [wizardSource, setWizardSource] = useState("materials");
  const [cardFormatCounts, setCardFormatCounts] = useState({
    termDef: 10,
    mcq: 0,
    fillBlank: 0,
    cloze: 0,
  });
  const [deckName, setDeckName] = useState("");
  const [scratchFront, setScratchFront] = useState("");
  const [scratchBack, setScratchBack] = useState("");

  async function handleImportDeck(e) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = text
        .split(/\r?\n/)
        .map((line) => line.trim())
        .filter((line) => line && !line.startsWith("#"))
        .map((line) => {
          const parts = line.includes("\t") ? line.split("\t") : line.split(",");
          if (parts.length < 2) return null;
          const front = parts[0].replace(/^"|"$/g, "").trim();
          const back = parts.slice(1).join(", ").replace(/^"|"$/g, "").trim();
          return front && back ? { front, back } : null;
        })
        .filter(Boolean);
      if (parsed.length === 0) {
        setErrorMsg("No valid Front/Back cards found. Use CSV or tab-separated (.tsv/.txt) format.");
        return;
      }
      setCards(parsed.slice(0, 100));
      setIndex(0);
      setFlipped(false);
      setCardConfidence({});
      setErrorMsg("");
    } catch {
      setErrorMsg("Could not read deck file.");
    }
  }

  // Keyboard shortcuts: SPACE Flip, ArrowLeft Prev, ArrowRight Next
  useEffect(() => {
    function onKey(e) {
      if (cards.length === 0 || shuffleConfirmOpen) return;
      const tag = e.target?.tagName?.toLowerCase();
      if (tag === "input" || tag === "textarea" || tag === "select") return;
      if (e.code === "Space") {
        e.preventDefault();
        setFlipped((f) => !f);
      } else if (e.code === "ArrowRight") {
        e.preventDefault();
        stepCard("next");
      } else if (e.code === "ArrowLeft") {
        e.preventDefault();
        stepCard("prev");
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  useEffect(() => {
    if (!generating) {
      setGenProgress(0);
      return;
    }
    setGenProgress(18);
    const id = window.setInterval(() => {
      setGenProgress((p) => (p < 91 ? p + Math.max(2, Math.round((92 - p) * 0.18)) : p));
    }, 380);
    return () => window.clearInterval(id);
  }, [generating]);

  function stepCard(dir) {
    if (rotatePhase !== "idle" || cards.length === 0) return;
    if (timerRef.current) window.clearTimeout(timerRef.current);
    setFlipped(false);
    setRotatePhase(dir === "next" ? "out-next" : "out-prev");
    timerRef.current = window.setTimeout(() => {
      setIndex((i) =>
        dir === "next"
          ? (i + 1) % cards.length
          : (i - 1 + cards.length) % cards.length,
      );
      setRotatePhase("in");
      timerRef.current = window.setTimeout(() => {
        setRotatePhase("idle");
      }, 240);
    }, 200);
  }

  function handleShuffleDeck() {
    const copy = [...cards];
    for (let i = copy.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [copy[i], copy[j]] = [copy[j], copy[i]];
    }
    setCards(copy);
    setIndex(0);
    setFlipped(false);
    setShuffleConfirmOpen(false);
  }

  async function handleGenerateFlashcards(event) {
    event.preventDefault();
    setErrorMsg("");
    setGenerating(true);
    try {
      const doc = data.documents.find((d) => d.id === selectedDocId);
      const prompt = topicInput.trim()
        ? `Generate 8 study flashcards on: ${topicInput.trim()}`
        : doc
          ? `Generate 8 flashcards from "${doc.title}"`
          : "Generate 8 high-yield study flashcards from my active study materials.";
      const res = await fetch("/api/neon", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          message: prompt,
          mode: "flashcards",
          materialId: selectedDocId || null,
          courseId: doc?.courseId ?? selectedCourseId ?? data.courses[0]?.id ?? null,
        }),
      });
      const payload = await res.json();
      if (!res.ok || !payload.flashcards || payload.flashcards.length === 0) {
        setErrorMsg(payload.error ?? "Finn could not generate flashcards.");
        return;
      }
      const supabase = createClient();
      if (supabase) {
        void logStudentActivity(
          supabase,
          "flashcard_study",
          `Generated ${payload.flashcards.length} flashcards`,
          topicInput.trim() || doc?.title || "Active recall deck",
        );
      }
      setCards(payload.flashcards);
      setCardConfidence({});
      setBookmarked({});
      setLiked({});
      setIndex(0);
      setFlipped(false);
      setTopicInput("");
    } catch {
      setErrorMsg("Network error while generating flashcards.");
    } finally {
      setGenerating(false);
    }
  }

  const activeCard = cards[index] ?? STARTER_DECK[0];
  const outerMotionClass =
    rotatePhase === "out-next"
      ? "opacity-0 -translate-x-8 -rotate-3 scale-95"
      : rotatePhase === "out-prev"
        ? "opacity-0 translate-x-8 rotate-3 scale-95"
        : "opacity-100 translate-x-0 rotate-0 scale-100";

  return (
    <AppShell
      activeRoute="flashcards"
      profile={data.profile}
      courses={data.courses}
      folders={data.folders}
      documents={data.documents}
      videos={data.videos}
      activities={data.activities}
      chatSessions={data.chatSessions}
    >
      <div className="mx-auto max-w-[960px] space-y-6 pb-8">
        {/* StudyFetch-style Header */}
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-[#DFF8C8] text-[#141414] shadow-xs">
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9">
                <rect x="3" y="6" width="14" height="13" rx="2" />
                <path d="M7 3h13v13" />
              </svg>
            </span>
            <div>
              <h1 className="m-0 font-serif text-[28px] font-semibold tracking-[-0.02em] text-ink sm:text-[32px]">
                Flashcards
              </h1>
              <p className="mt-0.5 mb-0 text-[13px] text-ink-muted">
                Active recall decks with spaced repetition &amp; Anki/CSV import
              </p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setHubOpen((v) => !v)}
              className={`inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-full border px-4 text-[12.5px] font-semibold transition-colors ${
                hubOpen
                  ? "border-[#141414] bg-[#FCF08E] text-[#141414]"
                  : "border-hairline bg-[#F1ECE2] text-[#141414] hover:bg-[#e8e1d4]"
              }`}
            >
              <span>Spaced Learning</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setWizardStep(1);
                setWizardOpen(true);
              }}
              className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-full bg-[#141414] px-4 text-[12.5px] font-semibold text-white transition-opacity hover:opacity-90"
            >
              <span>+ Create Flashcard Set</span>
            </button>
            {cards.length > 0 ? (
              <>
                <button
                  type="button"
                  onClick={() => setShuffleConfirmOpen(true)}
                  className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-full border border-hairline bg-card px-3.5 text-[12.5px] font-medium text-ink hover:bg-mist"
                >
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75">
                    <polyline points="16 3 21 3 21 8" />
                    <line x1="4" y1="20" x2="21" y2="3" />
                    <polyline points="21 16 21 21 16 21" />
                    <line x1="15" y1="15" x2="21" y2="21" />
                    <line x1="4" y1="4" x2="9" y2="9" />
                  </svg>
                  <span>Shuffle</span>
                </button>
                <button
                  type="button"
                  onClick={() => setCards([])}
                  className="h-9 cursor-pointer rounded-full border border-hairline bg-paper px-3.5 text-[12.5px] font-medium text-ink hover:bg-mist"
                >
                  Exit Deck
                </button>
              </>
            ) : null}
          </div>
        </div>

        {/* Spaced Learning Hub Panel (when toggled open) */}
        {hubOpen ? (
          <section className="space-y-4 rounded-[24px] border border-hairline bg-card p-5 sm:p-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="m-0 font-serif text-[22px] font-semibold text-ink">
                  Spaced Learning Hub
                </h2>
                <p className="mt-0.5 mb-0 text-[13px] text-ink-muted">
                  Track reviewed cards, due intervals, and daily recall consistency across sets.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setHubOpen(false)}
                className="h-8 cursor-pointer rounded-full border border-hairline bg-paper px-3.5 text-[12px] font-semibold text-ink hover:bg-mist"
              >
                ← Back to Flashcards
              </button>
            </div>
            <div className="grid gap-3 sm:grid-cols-3">
              <div className="rounded-2xl border border-hairline bg-paper p-4">
                <p className="m-0 text-[11.5px] font-semibold text-ink-muted uppercase">Progress</p>
                <p className="mt-1 mb-2 font-serif text-[24px] font-semibold text-ink">
                  {Object.keys(cardConfidence).length} / {cards.length || 0}
                </p>
                <div className="h-2 w-full overflow-hidden rounded-full bg-mist">
                  <div
                    className="h-full rounded-full bg-[#141414]"
                    style={{
                      width: `${cards.length ? Math.round((Object.keys(cardConfidence).length / cards.length) * 100) : 0}%`,
                    }}
                  />
                </div>
                <p className="mt-1.5 mb-0 text-[11.5px] text-ink-subtle">Reviewed in active session</p>
              </div>
              <div className="rounded-2xl border border-hairline bg-paper p-4">
                <p className="m-0 text-[11.5px] font-semibold text-ink-muted uppercase">New Cards</p>
                <p className="mt-1 mb-2 font-serif text-[24px] font-semibold text-ink">
                  {Math.max(0, (cards.length || 0) - Object.keys(cardConfidence).length)}
                </p>
                <p className="m-0 text-[11.5px] text-ink-subtle">Cards not yet rated</p>
              </div>
              <div className="rounded-2xl border border-hairline bg-paper p-4">
                <p className="m-0 text-[11.5px] font-semibold text-ink-muted uppercase">Need Review</p>
                <p className="mt-1 mb-2 font-serif text-[24px] font-semibold text-ink">
                  {Object.values(cardConfidence).filter((v) => v !== "easy").length}
                </p>
                <p className="m-0 text-[11.5px] text-ink-subtle">Flagged for spaced review</p>
              </div>
            </div>
          </section>
        ) : null}

        {/* Dismissible StudyFetch Promo Banners */}
        {!hubOpen && (showSpacedBanner || showAnkiBanner) && cards.length === 0 ? (
          <div className="grid gap-3 md:grid-cols-2">
            {showSpacedBanner ? (
              <div className="relative flex flex-col justify-between rounded-2xl border border-hairline bg-[#FAF8F4] p-4 text-[#141414]">
                <button
                  type="button"
                  onClick={() => setShowSpacedBanner(false)}
                  aria-label="Dismiss spaced learning banner"
                  className="absolute top-3 right-3 flex h-6 w-6 cursor-pointer items-center justify-center rounded-full text-[12px] text-[#5c5a55] hover:bg-black/5"
                >
                  ✕
                </button>
                <div>
                  <div className="flex flex-wrap items-center gap-1.5 pr-6">
                    <span className="rounded-full bg-[#DFF8C8] px-2 py-0.5 text-[10.5px] font-semibold">In 1 day</span>
                    <span className="rounded-full bg-[#BFEEF7] px-2 py-0.5 text-[10.5px] font-semibold">In 3 days</span>
                    <span className="rounded-full bg-[#EFD9FB] px-2 py-0.5 text-[10.5px] font-semibold">In 7 days</span>
                  </div>
                  <h2 className="mt-2.5 mb-1 font-serif text-[18px] font-semibold">Spaced Learning Hub</h2>
                  <p className="m-0 text-[12.5px] leading-relaxed text-[#5c5a55]">
                    Review a little every day. See what&apos;s due across all your sets and study in one spaced-repetition session.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setHubOpen(true)}
                  className="mt-3 w-fit cursor-pointer rounded-full bg-[#141414] px-3.5 py-1.5 text-[12px] font-semibold text-white hover:opacity-90"
                >
                  Open the hub
                </button>
              </div>
            ) : null}

            {showAnkiBanner ? (
              <div className="relative flex flex-col justify-between rounded-2xl border border-hairline bg-[#FAF8F4] p-4 text-[#141414]">
                <button
                  type="button"
                  onClick={() => setShowAnkiBanner(false)}
                  aria-label="Dismiss Anki import banner"
                  className="absolute top-3 right-3 flex h-6 w-6 cursor-pointer items-center justify-center rounded-full text-[12px] text-[#5c5a55] hover:bg-black/5"
                >
                  ✕
                </button>
                <div>
                  <span className="inline-block rounded-full bg-[#DFF8C8] px-2.5 py-0.5 text-[10.5px] font-semibold">
                    CSV / TSV / Anki Export
                  </span>
                  <h2 className="mt-2.5 mb-1 font-serif text-[18px] font-semibold">Import your Anki deck</h2>
                  <p className="m-0 text-[12.5px] leading-relaxed text-[#5c5a55]">
                    Already using Anki? Export your deck as tab-separated or CSV and study it here with confidence tracking.
                  </p>
                </div>
                <label className="mt-3 inline-flex w-fit cursor-pointer items-center rounded-full border border-black/15 bg-white px-3.5 py-1.5 text-[12px] font-semibold text-[#141414] hover:bg-[#DFF8C8]/40">
                  <span>Import Anki / CSV set</span>
                  <input type="file" accept=".csv,.tsv,.txt" onChange={(e) => void handleImportDeck(e)} className="hidden" />
                </label>
              </div>
            ) : null}
          </div>
        ) : null}

        {/* AI Generator Bar */}
        <form onSubmit={handleGenerateFlashcards} className="flex flex-col gap-2.5 rounded-2xl border border-hairline bg-card p-4 sm:flex-row sm:flex-wrap sm:items-center">
          <input
            type="text"
            value={topicInput}
            onChange={(e) => setTopicInput(e.target.value)}
            placeholder="Topic (e.g. Trigonometry Identities, Binary Trees)..."
            className="h-11 w-full rounded-xl border border-hairline bg-paper px-4 text-[14px] text-ink focus:border-teal focus:outline-none sm:min-w-[200px] sm:flex-1"
          />
          {data.courses.length > 0 ? (
            <CustomSelect
              ariaLabel="Pick study set"
              variant="paper"
              className="w-full sm:min-w-[140px] sm:max-w-[190px]"
              buttonClassName="min-h-[42px]"
              value={selectedCourseId}
              onChange={(val) => setSelectedCourseId(val)}
              options={[
                { value: "", label: "All Sets" },
                ...data.courses.map((c) => ({ value: c.id, label: c.title })),
              ]}
            />
          ) : null}
          {data.documents.length > 0 ? (
            <CustomSelect
              ariaLabel="Pick uploaded document"
              variant="paper"
              className="w-full sm:min-w-[155px] sm:max-w-[210px]"
              buttonClassName="min-h-[42px]"
              value={selectedDocId}
              onChange={(val) => setSelectedDocId(val)}
              options={[
                { value: "", label: "All uploaded docs" },
                ...data.documents
                  .filter((d) => !selectedCourseId || d.courseId === selectedCourseId)
                  .map((d) => ({ value: d.id, label: d.title })),
              ]}
            />
          ) : null}
          <button
            type="submit"
            disabled={generating}
            className="min-h-[42px] w-full cursor-pointer rounded-xl bg-teal px-5 text-[14px] font-semibold text-on disabled:opacity-60 sm:w-auto"
          >
            {generating ? "Finn is creating..." : "Generate with Finn"}
          </button>
        </form>

        {errorMsg ? (
          <p role="alert" className="m-0 rounded-xl border border-hairline bg-alert px-4 py-3 text-[14px] text-ink">
            {errorMsg}
          </p>
        ) : null}

        {generating ? (
          /* Animated Stacked Card Loader ("Creating your flashcards...") */
          <div className="flex min-h-[380px] flex-col items-center justify-center rounded-2xl border border-hairline bg-card p-8 text-center">
            <div className="relative mb-6 flex h-28 w-44 items-center justify-center">
              <div className="animate-fan-float absolute h-24 w-36 -rotate-12 rounded-xl border border-hairline bg-[#E8F3F0] shadow-sm" />
              <div className="animate-fan-float absolute h-24 w-36 rotate-6 rounded-xl border border-hairline bg-[#FBF4E4] shadow-sm [animation-delay:180ms]" />
              <div className="relative z-10 flex h-24 w-36 flex-col items-center justify-center rounded-xl border border-teal/40 bg-paper shadow-md">
                <NenoLogo size={36} thinking />
              </div>
            </div>
            <h2 className="m-0 font-serif text-[24px] font-medium text-ink">
              Creating your flashcards...
            </h2>
            <p className="mt-1.5 mb-4 text-[13.5px] text-ink-muted">
              Distilling key definitions and formulas · {genProgress}%
            </p>
            <div className="h-2 w-56 overflow-hidden rounded-full bg-paper">
              <div className="h-full rounded-full bg-teal transition-all duration-300" style={{ width: `${genProgress}%` }} />
            </div>
          </div>
        ) : cards.length === 0 ? (
          /* Dedicated Empty State: "Spin up a flashcard set" */
          <div className="flex min-h-[380px] flex-col items-center justify-center rounded-2xl border border-dashed border-hairline bg-card p-8 text-center">
            <div className="mb-4 flex h-20 w-24 items-center justify-center rounded-2xl border border-hairline bg-paper shadow-xs">
              <NenoLogo size={46} happy />
            </div>
            <h2 className="m-0 font-serif text-[26px] font-medium text-ink">
              Spin up a flashcard set
            </h2>
            <p className="mt-2 mb-6 max-w-[440px] text-[14px] leading-relaxed text-ink-muted">
              Pick a Study Set or document above for Finn to build a deck with confidence tracking and 3D active recall.
            </p>
            <div className="flex flex-wrap items-center justify-center gap-3">
              <button
                type="button"
                onClick={() => void handleGenerateFlashcards({ preventDefault() {} })}
                className="h-10 cursor-pointer rounded-full bg-teal px-6 text-[13.5px] font-semibold text-on"
              >
                + Create Flashcards with Finn
              </button>
            </div>
          </div>
        ) : (
          /* 3D Flip Player + Dot Stepper + Confidence + Thumbs/Bookmark */
          <div className="mx-auto max-w-[640px] space-y-5">
            {/* Top Stepper Dots & Counter */}
            <div className="flex flex-wrap items-center justify-between gap-3 px-1">
              <div className="flex flex-wrap items-center gap-1.5">
                {cards.map((_, i) => (
                  <button
                    key={i}
                    type="button"
                    aria-label={`Card ${i + 1}`}
                    onClick={() => {
                      setFlipped(false);
                      setIndex(i);
                    }}
                    className={`h-2.5 cursor-pointer rounded-full transition-all ${
                      i === index
                        ? "w-6 bg-teal"
                        : cardConfidence[i]
                          ? "w-2.5 bg-teal/45"
                          : "w-2.5 bg-hairline hover:bg-ink-muted"
                    }`}
                  />
                ))}
              </div>
              <span className="font-mono text-[12px] font-semibold text-ink-muted tabular-nums">
                {index + 1} / {cards.length}
              </span>
            </div>

            <div style={{ perspective: "1200px" }}>
              <div
                className={`transition-all duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] ${outerMotionClass}`}
                style={{ perspective: "1200px" }}
              >
                <button
                  type="button"
                  onClick={() => setFlipped((f) => !f)}
                  aria-label="Flip flashcard"
                  className="relative block h-[290px] w-full cursor-pointer border-0 bg-transparent p-0 text-center focus:outline-none sm:h-[320px]"
                  style={{
                    transformStyle: "preserve-3d",
                    transition: "transform 520ms cubic-bezier(0.22, 1, 0.36, 1)",
                    transform: flipped ? "rotateY(180deg)" : "rotateY(0deg)",
                  }}
                >
                  {/* Front Face */}
                  <div
                    className="absolute inset-0 flex flex-col items-center justify-center rounded-2xl border border-hairline bg-card p-8 shadow-[0_14px_34px_rgba(43,35,32,0.08)]"
                    style={{ backfaceVisibility: "hidden" }}
                  >
                    <span className="mb-3 rounded-md bg-[#E3F5F1] px-2.5 py-1 text-[11px] font-semibold tracking-wide text-[#141414] uppercase">
                      Question · {index + 1} / {cards.length}
                    </span>
                    <p className="m-0 font-serif text-[22px] font-medium leading-[1.35] text-ink sm:text-[25px]">
                      {activeCard.front}
                    </p>
                    <span className="mt-6 inline-flex items-center gap-1.5 text-[12px] text-ink-subtle">
                      <kbd className="rounded border border-hairline bg-paper px-1.5 py-0.5 font-mono text-[10px]">
                        SPACE
                      </kbd>
                      <span>or click card to flip</span>
                    </span>
                  </div>

                  {/* Back Face */}
                  <div
                    className="absolute inset-0 flex flex-col items-center justify-center rounded-2xl border border-teal/40 bg-[#F2FAF8] p-8 shadow-[0_14px_34px_rgba(180,78,45,0.12)]"
                    style={{
                      backfaceVisibility: "hidden",
                      transform: "rotateY(180deg)",
                    }}
                  >
                    <span className="mb-3 rounded-md bg-teal px-2.5 py-1 text-[11px] font-semibold tracking-wide text-on uppercase">
                      Answer
                    </span>
                    <p className="m-0 text-[16px] font-medium leading-[1.6] text-ink sm:text-[17.5px]">
                      {activeCard.back}
                    </p>
                    <span className="mt-6 text-[12px] text-ink-muted">
                      Rate your confidence below
                    </span>
                  </div>
                </button>
              </div>
            </div>

            {/* Confidence + Feedback + Previous / Next Row */}
            <div className="space-y-3 rounded-2xl border border-hairline bg-card p-4">
              <div className="space-y-2">
                <div className="grid grid-cols-3 gap-1.5">
                  <span className="col-span-3 text-[11.5px] font-semibold text-ink-muted">
                    Confidence
                  </span>
                  {CONFIDENCE_LEVELS.map((conf) => (
                    <button
                      key={conf.id}
                      type="button"
                      onClick={() => {
                        setCardConfidence((prev) => ({ ...prev, [index]: conf.id }));
                        if (index + 1 < cards.length) {
                          window.setTimeout(() => stepCard("next"), 220);
                        }
                      }}
                      className={`inline-flex h-9 w-full cursor-pointer items-center justify-center gap-1.5 rounded-lg border px-1.5 text-[11px] font-semibold transition sm:text-[12px] ${
                        cardConfidence[index] === conf.id
                          ? `${conf.tone} ring-2 ring-teal/35`
                          : "border-hairline bg-paper text-ink-muted hover:text-ink"
                      }`}
                    >
                      <FlashConfidenceIcon id={conf.id} />
                      <span>{conf.label}</span>
                    </button>
                  ))}
                </div>

                <div className="flex items-center justify-end gap-1.5">
                  <button
                    type="button"
                    title="Helpful card"
                    aria-label="Mark card helpful"
                    onClick={() => setLiked((p) => ({ ...p, [index]: !p[index] }))}
                    className={`flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg border transition-colors ${
                      liked[index]
                        ? "border-teal bg-mist text-teal"
                        : "border-hairline bg-paper text-ink-muted hover:text-ink"
                    }`}
                  >
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
                      <path d="M14 9V5a3 3 0 0 0-3-3l-4 9v11h11.28a2 2 0 0 0 2-1.7l1.38-9a2 2 0 0 0-2-2.3zM7 22H4a2 2 0 0 1-2-2v-7a2 2 0 0 1 2-2h3" />
                    </svg>
                  </button>
                  <button
                    type="button"
                    title="Bookmark card"
                    aria-label="Bookmark card"
                    onClick={() => setBookmarked((p) => ({ ...p, [index]: !p[index] }))}
                    className={`flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg border transition-colors ${
                      bookmarked[index]
                        ? "border-teal bg-mist text-teal"
                        : "border-hairline bg-paper text-ink-muted hover:text-ink"
                    }`}
                  >
                    <svg width="14" height="14" viewBox="0 0 24 24" fill={bookmarked[index] ? "currentColor" : "none"} stroke="currentColor" strokeWidth="1.8">
                      <path d="M19 21l-7-5-7 5V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z" />
                    </svg>
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-3 items-center gap-2 border-t border-hairline pt-3">
                <button
                  type="button"
                  onClick={() => stepCard("prev")}
                  className="h-10 w-full cursor-pointer rounded-xl border border-hairline bg-paper px-2 text-[12px] font-medium text-ink transition-colors hover:border-teal/40 hover:bg-mist sm:px-5 sm:text-[13.5px]"
                >
                  ← Previous
                </button>
                <button
                  type="button"
                  onClick={() => setFlipped((f) => !f)}
                  className="h-10 w-full cursor-pointer rounded-xl border border-teal/35 bg-mist px-2 text-[12px] font-medium text-ink sm:px-5 sm:text-[13.5px]"
                >
                  <span className="sm:hidden">{flipped ? "Question" : "Flip Card"}</span>
                  <span className="hidden sm:inline">{flipped ? "Show Question" : "Flip Card (Space)"}</span>
                </button>
                <button
                  type="button"
                  onClick={() => stepCard("next")}
                  className="h-10 w-full cursor-pointer rounded-xl bg-ink px-2 text-[12px] font-medium text-paper transition-opacity hover:opacity-90 sm:px-5 sm:text-[13.5px]"
                >
                  Next →
                </button>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Shuffle Confirm Modal */}
      {shuffleConfirmOpen ? (
        <div
          role="dialog"
          aria-modal="true"
          onClick={(e) => {
            if (e.target === e.currentTarget) setShuffleConfirmOpen(false);
          }}
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#211B18]/45 p-4 backdrop-blur-[2px]"
        >
          <div className="animate-slide-up w-full max-w-[380px] space-y-4 rounded-2xl border border-hairline bg-card p-6 shadow-2xl">
            <h2 className="m-0 font-serif text-[21px] font-medium text-ink">
              Shuffle Flashcards?
            </h2>
            <p className="m-0 text-[13.5px] text-ink-muted">
              Randomizes the order of all {cards.length} cards and jumps back to card 1.
            </p>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShuffleConfirmOpen(false)}
                className="h-9 cursor-pointer rounded-lg border border-hairline bg-paper px-4 text-[13px] font-medium text-ink"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleShuffleDeck}
                className="h-9 cursor-pointer rounded-lg bg-teal px-5 text-[13px] font-semibold text-on"
              >
                Shuffle Deck
              </button>
            </div>
          </div>
        </div>
      ) : null}

      {/* StudyFetch-style 4-Step Flashcard Creation Wizard */}
      {wizardOpen ? (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Create Flashcard Set"
          onClick={(e) => {
            if (e.target === e.currentTarget) setWizardOpen(false);
          }}
          className="fixed inset-0 z-[130] flex items-end justify-center bg-black/50 p-3 backdrop-blur-[2px] sm:items-center sm:p-5"
        >
          <div className="animate-slide-up flex max-h-[90vh] w-full max-w-[660px] flex-col overflow-hidden rounded-[24px] border border-hairline bg-card text-ink shadow-2xl">
            <div className="flex items-center justify-between border-b border-hairline px-6 py-4">
              <div className="flex items-center gap-2.5">
                <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#DFF8C8] text-[#141414]">
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9">
                    <rect x="3" y="6" width="14" height="13" rx="2" />
                    <path d="M7 3h13v13" />
                  </svg>
                </span>
                <div>
                  <h2 className="m-0 font-serif text-[19px] font-semibold text-ink">
                    Create Flashcards
                  </h2>
                  <p className="m-0 text-[11.5px] text-ink-muted">Step {wizardStep} of 4</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setWizardOpen(false)}
                className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-full border border-hairline bg-paper text-ink-muted hover:text-ink"
              >
                ✕
              </button>
            </div>

            <div className="flex-1 overflow-y-auto px-6 py-5">
              {wizardStep === 1 ? (
                <div className="space-y-4">
                  <h3 className="m-0 font-serif text-[21px] font-semibold text-ink">
                    How would you like to create your flashcards?
                  </h3>
                  <div className="grid gap-3 sm:grid-cols-2">
                    {[
                      { id: "materials", title: "Create from Materials", desc: "Generate from study materials", tint: "bg-[#BFEEF7]" },
                      { id: "topic", title: "Create from Topic", desc: "Generate cards from any topic", tint: "bg-[#EFD9FB]" },
                      { id: "scratch", title: "Create from Scratch", desc: "Build a set card-by-card", tint: "bg-[#FCF08E]" },
                      { id: "starter", title: "Starter Recall Deck", desc: "Load curated active-recall examples", tint: "bg-[#DFF8C8]" },
                    ].map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => {
                          if (opt.id === "starter") {
                            setCards(STARTER_DECK);
                            setIndex(0);
                            setFlipped(false);
                            setCardConfidence({});
                            setWizardOpen(false);
                            return;
                          }
                          setWizardSource(opt.id);
                          setWizardStep(2);
                        }}
                        className="flex cursor-pointer items-start gap-3 rounded-2xl border border-hairline bg-paper p-4 text-left transition-all hover:-translate-y-0.5 hover:border-ink/30 hover:bg-card"
                      >
                        <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-[13px] font-bold text-[#141414] ${opt.tint}`}>
                          ✦
                        </span>
                        <div>
                          <p className="m-0 text-[14px] font-semibold text-ink">{opt.title}</p>
                          <p className="mt-0.5 mb-0 text-[12px] text-ink-muted">{opt.desc}</p>
                        </div>
                      </button>
                    ))}
                  </div>
                </div>
              ) : wizardStep === 2 ? (
                <div className="space-y-4">
                  <h3 className="m-0 font-serif text-[21px] font-semibold text-ink">
                    {wizardSource === "scratch"
                      ? "Add your first card"
                      : wizardSource === "topic"
                        ? "Enter a topic"
                        : "Select your study set or material"}
                  </h3>
                  {wizardSource === "scratch" ? (
                    <div className="space-y-3">
                      <input
                        type="text"
                        value={scratchFront}
                        onChange={(e) => setScratchFront(e.target.value)}
                        placeholder="Front (Question or Term)"
                        className="h-10 w-full rounded-xl border border-hairline bg-paper px-3.5 text-[13.5px] text-ink outline-none focus:border-ink"
                      />
                      <textarea
                        rows={3}
                        value={scratchBack}
                        onChange={(e) => setScratchBack(e.target.value)}
                        placeholder="Back (Definition or Answer)"
                        className="w-full rounded-xl border border-hairline bg-paper p-3 text-[13.5px] text-ink outline-none focus:border-ink"
                      />
                    </div>
                  ) : wizardSource === "topic" ? (
                    <input
                      type="text"
                      value={topicInput}
                      onChange={(e) => setTopicInput(e.target.value)}
                      placeholder="e.g. Recursion & Trees, Organic Chemistry"
                      className="h-11 w-full rounded-xl border border-hairline bg-paper px-4 text-[14px] text-ink outline-none focus:border-ink"
                    />
                  ) : (
                    <div className="space-y-3">
                      {data.courses.length > 0 ? (
                        <CustomSelect
                          ariaLabel="Wizard study set"
                          variant="paper"
                          buttonClassName="h-10 rounded-xl"
                          value={selectedCourseId}
                          onChange={(val) => setSelectedCourseId(val)}
                          options={[
                            { value: "", label: "All Sets" },
                            ...data.courses.map((c) => ({ value: c.id, label: c.title })),
                          ]}
                        />
                      ) : null}
                      {data.documents.length > 0 ? (
                        <CustomSelect
                          ariaLabel="Wizard document"
                          variant="paper"
                          buttonClassName="h-10 rounded-xl"
                          value={selectedDocId}
                          onChange={(val) => setSelectedDocId(val)}
                          options={[
                            { value: "", label: "All uploaded docs" },
                            ...data.documents
                              .filter((d) => !selectedCourseId || d.courseId === selectedCourseId)
                              .map((d) => ({ value: d.id, label: d.title })),
                          ]}
                        />
                      ) : null}
                    </div>
                  )}
                </div>
              ) : wizardStep === 3 ? (
                <div className="space-y-4">
                  <div className="flex items-center justify-between">
                    <h3 className="m-0 font-serif text-[21px] font-semibold text-ink">
                      How many flashcards of each type?
                    </h3>
                    <span className="rounded-full bg-[#DFF8C8] px-3 py-1 text-[12px] font-semibold text-[#141414]">
                      Total: {cardFormatCounts.termDef + cardFormatCounts.mcq + cardFormatCounts.fillBlank + cardFormatCounts.cloze}
                    </span>
                  </div>
                  <div className="space-y-2.5">
                    {[
                      { key: "termDef", label: "Term & Definition", desc: "Classic flashcard with term on front and definition on back" },
                      { key: "mcq", label: "Multiple Choice", desc: "Select the correct definition from options" },
                      { key: "fillBlank", label: "Fill in the Blank", desc: "Complete the definition with the missing word" },
                      { key: "cloze", label: "Cloze Deletion", desc: "Fill in blanks within context for better retention" },
                    ].map((row) => (
                      <div key={row.key} className="flex items-center justify-between gap-3 rounded-2xl border border-hairline bg-paper p-3.5">
                        <div>
                          <p className="m-0 text-[13.5px] font-semibold text-ink">{row.label}</p>
                          <p className="m-0 text-[11.5px] text-ink-muted">{row.desc}</p>
                        </div>
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() =>
                              setCardFormatCounts((prev) => ({
                                ...prev,
                                [row.key]: Math.max(0, prev[row.key] - 2),
                              }))
                            }
                            className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-full border border-hairline bg-card font-bold text-ink"
                          >
                            −
                          </button>
                          <span className="w-7 text-center font-mono text-[13px] font-semibold text-ink">
                            {cardFormatCounts[row.key]}
                          </span>
                          <button
                            type="button"
                            onClick={() =>
                              setCardFormatCounts((prev) => ({
                                ...prev,
                                [row.key]: Math.min(50, prev[row.key] + 2),
                              }))
                            }
                            className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-full border border-hairline bg-card font-bold text-ink"
                          >
                            +
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              ) : (
                <div className="space-y-4">
                  <h3 className="m-0 font-serif text-[21px] font-semibold text-ink">
                    Additional Settings
                  </h3>
                  <div>
                    <label className="mb-1.5 block text-[12px] font-semibold text-ink">
                      Flashcard Set Name
                    </label>
                    <input
                      type="text"
                      value={deckName}
                      onChange={(e) => setDeckName(e.target.value)}
                      placeholder="Enter flashcards name"
                      className="h-10 w-full rounded-xl border border-hairline bg-paper px-3.5 text-[13.5px] text-ink outline-none focus:border-ink"
                    />
                  </div>
                </div>
              )}
            </div>

            {wizardStep > 1 ? (
              <div className="flex items-center justify-between border-t border-hairline bg-paper/70 px-6 py-4">
                <button
                  type="button"
                  onClick={() => setWizardStep((s) => Math.max(1, s - 1))}
                  className="h-9 cursor-pointer rounded-full border border-hairline bg-card px-4 text-[12.5px] font-semibold text-ink"
                >
                  ← Back
                </button>
                {wizardStep < 4 ? (
                  <button
                    type="button"
                    onClick={() => setWizardStep((s) => s + 1)}
                    className="h-9 cursor-pointer rounded-full bg-[#141414] px-5 text-[12.5px] font-semibold text-white"
                  >
                    Continue →
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => {
                      if (wizardSource === "scratch" && scratchFront.trim() && scratchBack.trim()) {
                        setCards([{ front: scratchFront.trim(), back: scratchBack.trim() }]);
                        setIndex(0);
                        setFlipped(false);
                        setWizardOpen(false);
                        return;
                      }
                      if (deckName.trim() && !topicInput.trim()) {
                        setTopicInput(deckName.trim());
                      }
                      setWizardOpen(false);
                      void handleGenerateFlashcards({ preventDefault() {} });
                    }}
                    className="h-9 cursor-pointer rounded-full bg-[#141414] px-5 text-[12.5px] font-semibold text-white"
                  >
                    Create flashcards
                  </button>
                )}
              </div>
            ) : null}
          </div>
        </div>
      ) : null}
    </AppShell>
  );
}
