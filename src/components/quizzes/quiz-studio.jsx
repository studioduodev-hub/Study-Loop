import { useEffect, useRef, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { AppShell } from "@/components/layout/app-shell";
import { NenoLogo } from "@/components/dashboard/neno-logo";
import { CustomSelect } from "@/components/shared/custom-select";
import { useSyncedActiveSet } from "@/lib/student/activeSet";
import { triggerStudentRefresh } from "@/lib/student/StudentProvider";

const PAST_QUIZZES_KEY = "sl_past_quizzes_v1";

function loadSavedQuizzes() {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(PAST_QUIZZES_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function saveQuizzesList(list) {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(PAST_QUIZZES_KEY, JSON.stringify(list.slice(0, 20)));
  } catch {
    // Ignore storage quota issues
  }
}

const QUIZ_TYPES = [
  "Multiple Choice",
  "True / False",
  "Fill in the Blank",
  "Short Answer",
  "Concept Match",
  "Code Output",
  "Formula Recall",
  "Real-World Case",
  "Find the Bug",
  "Grand Test",
];

const COUNT_DELTAS = [-10, -5, -1, 1, 5, 10];
const CONFIDENCE_OPTIONS = [
  { id: "low", label: "Need Review", tone: "border-red-300 bg-[#FDECEA] text-[#9A2D25]" },
  { id: "medium", label: "Unsure", tone: "border-amber-300 bg-[#FEF6E0] text-[#8E5B08]" },
  { id: "high", label: "Confident", tone: "border-teal/40 bg-mist text-teal" },
];

function ConfidenceIcon({ id }) {
  if (id === "low") {
    return (
      <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1">
        <circle cx="12" cy="12" r="9" />
        <path d="M12 8v5M12 16h.01" />
      </svg>
    );
  }
  if (id === "medium") {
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

export function QuizStudio({ data }) {
  const [searchParams] = useSearchParams();
  const [practiceTab, setPracticeTab] = useState(() =>
    searchParams.get("mode") === "practice" ? "tests" : "quizfetch",
  );
  const [createMenuOpen, setCreateMenuOpen] = useState(false);
  const createMenuRef = useRef(null);
  const [listLayout, setListLayout] = useState("grid");

  useEffect(() => {
    if (!createMenuOpen) return;
    const close = (e) => {
      if (createMenuRef.current && !createMenuRef.current.contains(e.target)) {
        setCreateMenuOpen(false);
      }
    };
    const esc = (e) => {
      if (e.key === "Escape") setCreateMenuOpen(false);
    };
    document.addEventListener("mousedown", close);
    document.addEventListener("keydown", esc);
    return () => {
      document.removeEventListener("mousedown", close);
      document.removeEventListener("keydown", esc);
    };
  }, [createMenuOpen]);
  const [quizSearch, setQuizSearch] = useState("");
  const [viewMode, setViewMode] = useState("empty"); // empty | wizard | player
  const [wizardStep, setWizardStep] = useState(1);
  const [sourceMode, setSourceMode] = useState(data.courses.length > 0 ? "set" : "custom");
  const [selectedSetId, setSelectedSetId] = useSyncedActiveSet(data.courses, { allowAll: false });
  const [pastQuizzes, setPastQuizzes] = useState(() => loadSavedQuizzes());
  const [customTopic, setCustomTopic] = useState("");
  const [quizType, setQuizType] = useState(QUIZ_TYPES[0]);
  const [count, setCount] = useState(10);
  const [building, setBuilding] = useState(false);
  const [buildProgress, setBuildProgress] = useState(0);
  const [buildStage, setBuildStage] = useState("Analyzing study materials...");
  const [errorMsg, setErrorMsg] = useState("");

  // Active Quiz Runner state
  const [quizTitle, setQuizTitle] = useState("");
  const [questions, setQuestions] = useState([]);
  const [currentIdx, setCurrentIdx] = useState(0);
  const [answers, setAnswers] = useState({});
  const [confidenceByIdx, setConfidenceByIdx] = useState({});
  const [finished, setFinished] = useState(false);
  const [xpRewardMsg, setXpRewardMsg] = useState("");

  // Progressive typewriter stream for wrong-answer coaching
  const [streamText, setStreamText] = useState("");
  const streamTimerRef = useRef(null);

  useEffect(() => {
    return () => {
      if (streamTimerRef.current) window.clearInterval(streamTimerRef.current);
    };
  }, []);

  useEffect(() => {
    if (!building) {
      setBuildProgress(0);
      return;
    }
    setBuildProgress(14);
    setBuildStage("Analyzing your Study Set materials...");
    const id = window.setInterval(() => {
      setBuildProgress((p) => {
        const next = p < 92 ? p + Math.max(2, Math.round((94 - p) * 0.16)) : p;
        if (next >= 70) setBuildStage("Crafting distractors & Finn hints...");
        else if (next >= 40) setBuildStage(`Drafting ${count} ${quizType} questions...`);
        return next;
      });
    }, 360);
    return () => window.clearInterval(id);
  }, [building, count, quizType]);

  function startWrongExplanationStream(fullText) {
    if (streamTimerRef.current) window.clearInterval(streamTimerRef.current);
    setStreamText("");
    let pos = 0;
    streamTimerRef.current = window.setInterval(() => {
      pos += 3;
      setStreamText(fullText.slice(0, pos));
      if (pos >= fullText.length) {
        window.clearInterval(streamTimerRef.current);
      }
    }, 18);
  }

  function adjustCount(delta) {
    setCount((prev) => Math.max(5, Math.min(30, prev + delta)));
  }

  async function handleGenerateQuiz(e) {
    e?.preventDefault?.();
    if (sourceMode === "custom" && !customTopic.trim()) {
      setErrorMsg("Enter a topic or paste material first.");
      setWizardStep(1);
      return;
    }
    setErrorMsg("");
    setBuilding(true);
    setXpRewardMsg("");
    try {
      const res = await fetch("/api/quizzes", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          courseId: sourceMode === "set" ? selectedSetId || null : null,
          customTopic: sourceMode === "custom" ? customTopic.trim() : "",
          quizType,
          count,
        }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok || !json.questions) {
        setErrorMsg(json.error || "Could not build quiz.");
        return;
      }
      const nextTitle = json.title || `${quizType} Quiz`;
      setQuizTitle(nextTitle);
      setQuestions(json.questions);
      setCurrentIdx(0);
      setAnswers({});
      setConfidenceByIdx({});
      setFinished(false);
      setStreamText("");
      setViewMode("player");
      const savedEntry = {
        id: `quiz-${Date.now()}`,
        title: nextTitle,
        quizType,
        courseId: sourceMode === "set" ? selectedSetId || null : null,
        courseTitle: sourceMode === "set" ? (data.courses.find((c) => c.id === selectedSetId)?.title || "Study Set") : (customTopic.trim() || "Custom Topic"),
        questions: json.questions,
        createdAt: new Date().toISOString(),
      };
      setPastQuizzes((prev) => {
        const nextList = [savedEntry, ...prev].slice(0, 20);
        saveQuizzesList(nextList);
        return nextList;
      });
    } catch {
      setErrorMsg("Network error generating quiz.");
    } finally {
      setBuilding(false);
    }
  }

  function handleSelectOption(optIdx) {
    if (answers[currentIdx] !== undefined || finished) return;
    const q = questions[currentIdx];
    const nextAnswers = { ...answers, [currentIdx]: optIdx };
    setAnswers(nextAnswers);

    if (optIdx !== q.correctIndex) {
      startWrongExplanationStream(
        q.wrongExplanation ||
          `The correct answer is "${q.options[q.correctIndex]}". Re-check the core rule carefully and try a related card before moving on.`,
      );
    } else {
      if (streamTimerRef.current) window.clearInterval(streamTimerRef.current);
      setStreamText("");
    }
  }

  async function handleFinishQuiz() {
    setFinished(true);
    const score = questions.reduce(
      (sum, q, i) => (answers[i] === q.correctIndex ? sum + 1 : sum),
      0,
    );
    const res = await fetch("/api/quizzes", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        score,
        total: questions.length,
        quizType,
        courseId: sourceMode === "set" ? selectedSetId || null : null,
      }),
    });
    const json = await res.json().catch(() => ({}));
    if (res.ok && json.xpEarned) {
      setXpRewardMsg(
        json.passed
          ? `Passed! +${json.xpEarned} Weekly XP & +1 Test Passed counted.`
          : `Completed practice! +${json.xpEarned} Weekly XP earned.`,
      );
      triggerStudentRefresh();
    }
  }

  const activeQ = questions[currentIdx];
  const pickedIdx = answers[currentIdx];
  const isAnswered = pickedIdx !== undefined;
  const isCorrect = isAnswered && pickedIdx === activeQ?.correctIndex;

  return (
    <AppShell
      activeRoute="quizzes"
      profile={data.profile}
      courses={data.courses}
      folders={data.folders}
      documents={data.documents}
      videos={data.videos}
      activities={data.activities}
      chatSessions={data.chatSessions}
    >
      <div className="mx-auto max-w-[960px] space-y-6 pb-8">
        <section className="rounded-[24px] border border-hairline bg-card p-5 sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-[#FCF08E] text-[#141414] shadow-xs">
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9">
                  <path d="M22 10v6M2 10l10-5 10 5-10 5z" />
                  <path d="M6 12v5c3 3 9 3 12 0v-5" />
                </svg>
              </span>
              <div>
                <h1 className="m-0 font-serif text-[26px] font-semibold tracking-[-0.02em] text-ink sm:text-[30px]">
                  {viewMode === "player" && questions.length > 0 ? quizTitle : "Practice"}
                </h1>
                <p className="mt-0.5 mb-0 text-[12.5px] text-ink-muted">
                  10 Formats · Practice Tests &amp; Quiz Loop
                </p>
              </div>
            </div>
            <div ref={createMenuRef} className="relative flex items-center gap-2">
              {viewMode !== "wizard" ? (
                <>
                  <button
                    type="button"
                    onClick={() => setCreateMenuOpen((v) => !v)}
                    className="inline-flex h-10 cursor-pointer items-center gap-1.5 rounded-full bg-[#141414] px-4 text-[13px] font-semibold text-white transition-opacity hover:opacity-90"
                  >
                    <span>+ Create</span>
                    <span className="text-[11px] opacity-80">▾</span>
                  </button>
                  {createMenuOpen ? (
                    <div className="animate-flyout absolute top-12 right-0 z-30 w-52 rounded-2xl border border-hairline bg-card p-1.5 shadow-xl">
                      <button
                        type="button"
                        onClick={() => {
                          setCreateMenuOpen(false);
                          setPracticeTab("tests");
                          setQuizType("Grand Test");
                          setQuestions([]);
                          setFinished(false);
                          setWizardStep(1);
                          setViewMode("wizard");
                        }}
                        className="flex w-full cursor-pointer items-center gap-2.5 rounded-xl px-3 py-2 text-left text-[13px] font-medium text-ink hover:bg-mist"
                      >
                        <span className="rounded-md bg-[#BFEEF7] px-1.5 py-0.5 text-[10px] font-bold text-[#141414]">A+</span>
                        <span>Create a Test</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setCreateMenuOpen(false);
                          setPracticeTab("quizfetch");
                          setQuizType("Multiple Choice");
                          setQuestions([]);
                          setFinished(false);
                          setWizardStep(1);
                          setViewMode("wizard");
                        }}
                        className="flex w-full cursor-pointer items-center gap-2.5 rounded-xl px-3 py-2 text-left text-[13px] font-medium text-ink hover:bg-mist"
                      >
                        <span className="rounded-md bg-[#DFF8C8] px-1.5 py-0.5 text-[10px] font-bold text-[#141414]">✓</span>
                        <span>Create Quiz Loop</span>
                      </button>
                    </div>
                  ) : null}
                </>
              ) : (
                <button
                  type="button"
                  onClick={() => setViewMode(questions.length > 0 ? "player" : "empty")}
                  className="h-9 cursor-pointer rounded-full border border-hairline bg-paper px-4 text-[13px] font-medium text-ink"
                >
                  ← Back
                </button>
              )}
            </div>
          </div>

          {viewMode === "empty" ? (
            <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-hairline pt-4">
              <div className="flex items-center gap-4 border-b border-hairline">
                {[
                  { id: "all", label: "All" },
                  { id: "tests", label: "Tests" },
                  { id: "quizfetch", label: "Quiz Loop" },
                ].map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setPracticeTab(tab.id)}
                    className={`cursor-pointer border-b-2 px-1 pb-2 text-[13px] font-semibold transition-colors ${
                      practiceTab === tab.id
                        ? "border-ink text-ink"
                        : "border-transparent text-ink-muted hover:text-ink"
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>
              <div className="flex w-full flex-wrap items-center gap-2 sm:w-auto">
                <div className="inline-flex items-center rounded-xl border border-hairline bg-paper p-0.5">
                  <button
                    type="button"
                    onClick={() => setListLayout("grid")}
                    className={`cursor-pointer rounded-lg px-2.5 py-1 text-[11.5px] font-semibold ${
                      listLayout === "grid" ? "bg-[#141414] text-white" : "text-ink-muted"
                    }`}
                  >
                    Grid
                  </button>
                  <button
                    type="button"
                    onClick={() => setListLayout("list")}
                    className={`cursor-pointer rounded-lg px-2.5 py-1 text-[11.5px] font-semibold ${
                      listLayout === "list" ? "bg-[#141414] text-white" : "text-ink-muted"
                    }`}
                  >
                    List
                  </button>
                </div>
                <input
                  type="search"
                  value={quizSearch}
                  onChange={(e) => setQuizSearch(e.target.value)}
                  placeholder="Search..."
                  className="h-9 flex-1 rounded-xl border border-hairline bg-paper px-3 text-[12.5px] text-ink outline-none focus:border-ink sm:w-[190px]"
                />
              </div>
            </div>
          ) : null}
        </section>

        {errorMsg ? (
          <p role="alert" className="m-0 rounded-xl border border-hairline bg-alert px-4 py-3 text-[13.5px] text-ink">
            {errorMsg}
          </p>
        ) : null}

        {building ? (
          /* Animated Fan-Card Stage Loader ("Creating your quiz...") */
          <section className="flex min-h-[380px] flex-col items-center justify-center rounded-2xl border border-hairline bg-card p-8 text-center">
            <div className="relative mb-6 flex h-28 w-48 items-center justify-center">
              <div className="animate-fan-float absolute h-24 w-36 -rotate-12 rounded-xl border border-hairline bg-[#E8F3F0] shadow-xs" />
              <div className="animate-fan-float absolute h-24 w-36 rotate-10 rounded-xl border border-hairline bg-[#FBF4E4] shadow-xs [animation-delay:160ms]" />
              <div className="relative z-10 flex h-24 w-36 flex-col items-center justify-center rounded-xl border border-teal/40 bg-paper shadow-md">
                <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" className="text-teal">
                  <rect x="4" y="4" width="16" height="16" rx="2"/>
                  <path d="M8 9h8M8 13h6M8 17h4"/>
                </svg>
              </div>
            </div>
            <h2 className="m-0 font-serif text-[25px] font-medium text-ink">
              Creating your quiz...
            </h2>
            <p className="mt-1.5 mb-4 text-[13.5px] text-ink-muted">
              {buildStage} · <span className="font-mono font-semibold text-teal">{buildProgress}%</span>
            </p>
            <div className="h-2.5 w-64 overflow-hidden rounded-full bg-paper">
              <div className="h-full rounded-full bg-teal transition-all duration-300" style={{ width: `${buildProgress}%` }} />
            </div>
          </section>
        ) : viewMode === "empty" && questions.length === 0 ? (
          /* Dedicated Blank Empty State + Previously Generated Quizzes */
          <div className="space-y-6">
          <section className="flex min-h-[340px] flex-col items-center justify-center rounded-[24px] border border-hairline bg-card p-8 text-center">
            <div className="mb-4 flex h-20 w-24 items-center justify-center rounded-full bg-[#DFF8C8]/75">
              <NenoLogo size={62} mood="happy" />
            </div>
            <h2 className="m-0 font-serif text-[26px] font-semibold text-ink">
              Quiz yourself
            </h2>
            <p className="mt-2 mb-6 max-w-[440px] text-[14px] leading-relaxed text-ink-muted">
              Turn your materials into a quiz tailored to what you&apos;re learning. Find the gaps before they find you.
            </p>
            <div className="flex flex-wrap items-center justify-center gap-3">
              <button
                type="button"
                onClick={() => {
                  setWizardStep(1);
                  setViewMode("wizard");
                }}
                className="h-10 cursor-pointer rounded-full bg-[#141414] px-6 text-[13.5px] font-semibold text-white hover:opacity-90"
              >
                + Create New
              </button>
              <button
                type="button"
                onClick={() => void handleGenerateQuiz()}
                className="h-10 cursor-pointer rounded-full border border-hairline bg-paper px-5 text-[13px] font-medium text-ink hover:bg-mist"
              >
                Quick 10-Question Check
              </button>
            </div>
          </section>

          {pastQuizzes.length > 0 ? (
            <section className="space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="m-0 font-serif text-[20px] font-medium text-ink">
                  Previously Generated Quizzes
                </h3>
                <span className="text-[12px] font-medium text-ink-muted">
                  {pastQuizzes.length} saved
                </span>
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                {pastQuizzes.map((pq) => (
                  <div
                    key={pq.id}
                    className="flex flex-col justify-between rounded-xl border border-hairline bg-card p-4 transition-colors hover:border-teal/45"
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2">
                        <span className="rounded-md bg-mist px-2 py-0.5 text-[11px] font-semibold text-teal">
                          {pq.quizType} · {pq.questions?.length ?? 0}Q
                        </span>
                        <span className="text-[11px] text-ink-muted">
                          {new Date(pq.createdAt).toLocaleDateString()}
                        </span>
                      </div>
                      <p className="mt-2 mb-0.5 font-serif text-[16.5px] font-medium text-ink">
                        {pq.title}
                      </p>
                      <p className="m-0 text-[12px] text-ink-muted">{pq.courseTitle}</p>
                    </div>
                    <div className="mt-3 flex items-center justify-between border-t border-hairline pt-2.5">
                      <button
                        type="button"
                        onClick={() => {
                          setQuizTitle(pq.title);
                          setQuizType(pq.quizType || "Multiple Choice");
                          setQuestions(pq.questions || []);
                          setCurrentIdx(0);
                          setAnswers({});
                          setConfidenceByIdx({});
                          setFinished(false);
                          setStreamText("");
                          setViewMode("player");
                        }}
                        className="cursor-pointer rounded-lg bg-teal px-3.5 py-1.5 text-[12px] font-semibold text-on"
                      >
                        Retake Quiz →
                      </button>
                      <button
                        type="button"
                        aria-label="Delete saved quiz"
                        onClick={() => {
                          setPastQuizzes((prev) => {
                            const next = prev.filter((item) => item.id !== pq.id);
                            saveQuizzesList(next);
                            return next;
                          });
                        }}
                        className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-lg text-ink-muted hover:bg-alert hover:text-red-700"
                      >
                        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9">
                          <path d="M3 6h18M8 6V4h8v2M19 6l-1 14H6L5 6"/>
                        </svg>
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </section>
          ) : null}
          </div>
        ) : viewMode === "wizard" || questions.length === 0 ? (
          /* 3-Step Split Wizard */
          <form onSubmit={handleGenerateQuiz} className="overflow-hidden rounded-2xl border border-hairline bg-card">
            {/* Stepper Header */}
            <div className="flex flex-col gap-2 border-b border-hairline bg-paper/70 px-4 py-3 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between sm:px-6 sm:py-4">
              <div className="grid w-full grid-cols-3 gap-1.5 sm:flex sm:w-auto sm:items-center sm:gap-2">
                {[
                  { n: 1, title: "1. Materials" },
                  { n: 2, title: "2. Count & Format" },
                  { n: 3, title: "3. Review" },
                ].map((s) => (
                  <button
                    key={s.n}
                    type="button"
                    onClick={() => setWizardStep(s.n)}
                    className={`h-8 w-full cursor-pointer rounded-full px-2 text-[11px] font-semibold transition-colors sm:w-auto sm:px-3.5 sm:text-[12px] ${
                      wizardStep === s.n
                        ? "bg-teal text-on"
                        : wizardStep > s.n
                          ? "bg-mist text-teal"
                          : "border border-hairline bg-card text-ink-muted"
                    }`}
                  >
                    {s.title}
                  </button>
                ))}
              </div>
              <span className="text-center font-mono text-[11px] text-ink-muted sm:text-left sm:text-[11.5px]">
                Step {wizardStep} of 3
              </span>
            </div>

            <div className="space-y-6 p-6 sm:p-8">
              {wizardStep === 1 ? (
                <div className="space-y-5">
                  <div className="grid gap-4 sm:grid-cols-2">
                    <button
                      type="button"
                      onClick={() => setSourceMode("set")}
                      className={`cursor-pointer rounded-2xl border p-4 text-left transition ${
                        sourceMode === "set" ? "border-teal bg-mist" : "border-hairline bg-paper"
                      }`}
                    >
                      <p className="m-0 text-[15px] font-semibold text-ink">From My Study Set</p>
                      <p className="m-0 mt-1 text-[12.5px] text-ink-muted">
                        Reads your uploaded files, flashcards, syllabus, and notes.
                      </p>
                    </button>
                    <button
                      type="button"
                      onClick={() => setSourceMode("custom")}
                      className={`cursor-pointer rounded-2xl border p-4 text-left transition ${
                        sourceMode === "custom" ? "border-teal bg-mist" : "border-hairline bg-paper"
                      }`}
                    >
                      <p className="m-0 text-[15px] font-semibold text-ink">From Any Custom Topic</p>
                      <p className="m-0 mt-1 text-[12.5px] text-ink-muted">
                        Enter Trigonometry, Physics Kinematics, or C++ Loops.
                      </p>
                    </button>
                  </div>

                  {sourceMode === "set" ? (
                    <div>
                      <label className="mb-1.5 block text-[13px] font-semibold text-ink">
                        Choose Study Set
                      </label>
                      <CustomSelect
                        ariaLabel="Choose Study Set"
                        variant="paper"
                        buttonClassName="min-h-[44px]"
                        value={selectedSetId}
                        onChange={(val) => setSelectedSetId(val)}
                        options={
                          data.courses.length === 0
                            ? [{ value: "", label: "General Foundations" }]
                            : data.courses.map((c) => ({ value: c.id, label: c.title }))
                        }
                      />
                    </div>
                  ) : (
                    <div>
                      <label className="mb-1.5 block text-[13px] font-semibold text-ink">
                        Topic or Pasted Material
                      </label>
                      <textarea
                        rows={3}
                        value={customTopic}
                        onChange={(e) => setCustomTopic(e.target.value)}
                        placeholder="e.g. 9th Class Physics Kinematics, Trigonometry Sin/Cos identities, or C++ for-loops..."
                        className="w-full rounded-xl border border-hairline bg-paper p-3.5 text-[14px] text-ink"
                      />
                    </div>
                  )}

                  <div className="flex justify-end">
                    <button
                      type="button"
                      onClick={() => setWizardStep(2)}
                      className="h-10 w-full cursor-pointer rounded-xl bg-ink px-4 text-[13px] font-semibold whitespace-nowrap text-paper sm:w-auto sm:px-6 sm:text-[13.5px]"
                    >
                      Next: Question Count &amp; Format →
                    </button>
                  </div>
                </div>
              ) : null}

              {wizardStep === 2 ? (
                <div className="space-y-6">
                  <div>
                    <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                      <p className="m-0 text-[13px] font-semibold text-ink">
                        Adjust Question Count
                      </p>
                      <span className="rounded-lg bg-mist px-3 py-1 font-mono text-[13px] font-semibold text-teal tabular-nums sm:text-[14px]">
                        {count} Questions
                      </span>
                    </div>
                    <div className="grid grid-cols-3 gap-2 sm:grid-cols-6">
                      {COUNT_DELTAS.map((d) => (
                        <button
                          key={d}
                          type="button"
                          onClick={() => adjustCount(d)}
                          className="h-10 w-full cursor-pointer rounded-xl border border-hairline bg-paper font-mono text-[13px] font-semibold text-ink transition hover:border-teal hover:bg-mist"
                        >
                          {d > 0 ? `+${d}` : d}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div>
                    <p className="mb-2 text-[13px] font-semibold text-ink">
                      Select Quiz Type (10 Modes)
                    </p>
                    <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">
                      {QUIZ_TYPES.map((qt) => (
                        <button
                          key={qt}
                          type="button"
                          onClick={() => setQuizType(qt)}
                          className={`cursor-pointer rounded-xl border px-3 py-2.5 text-[12.5px] font-medium transition ${
                            quizType === qt
                              ? "border-teal bg-mist font-semibold text-teal"
                              : "border-hairline bg-paper text-ink-muted hover:text-ink"
                          }`}
                        >
                          {qt}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-2 sm:flex sm:items-center sm:justify-between">
                    <button
                      type="button"
                      onClick={() => setWizardStep(1)}
                      className="h-10 cursor-pointer rounded-xl border border-hairline bg-paper px-4 text-[13px] font-medium whitespace-nowrap text-ink sm:px-5 sm:text-[13.5px]"
                    >
                      ← Back
                    </button>
                    <button
                      type="button"
                      onClick={() => setWizardStep(3)}
                      className="h-10 cursor-pointer rounded-xl bg-ink px-4 text-[13px] font-semibold whitespace-nowrap text-paper sm:px-6 sm:text-[13.5px]"
                    >
                      Next: Review Setup →
                    </button>
                  </div>
                </div>
              ) : null}

              {wizardStep === 3 ? (
                <div className="space-y-5">
                  <div className="grid gap-3 rounded-xl border border-hairline bg-paper p-5 sm:grid-cols-3">
                    <div>
                      <p className="m-0 text-[11px] font-semibold text-ink-muted uppercase">Source</p>
                      <p className="mt-1 mb-0 text-[14px] font-semibold text-ink">
                        {sourceMode === "set"
                          ? data.courses.find((c) => c.id === selectedSetId)?.title || "General Study Set"
                          : customTopic.trim() || "Custom Topic"}
                      </p>
                    </div>
                    <div>
                      <p className="m-0 text-[11px] font-semibold text-ink-muted uppercase">Format</p>
                      <p className="mt-1 mb-0 text-[14px] font-semibold text-ink">{quizType}</p>
                    </div>
                    <div>
                      <p className="m-0 text-[11px] font-semibold text-ink-muted uppercase">Length</p>
                      <p className="mt-1 mb-0 font-mono text-[14px] font-semibold text-teal">{count} Questions</p>
                    </div>
                  </div>

                  <div className="flex flex-col-reverse gap-2 sm:flex-row sm:items-center sm:justify-between">
                    <button
                      type="button"
                      onClick={() => setWizardStep(2)}
                      className="h-10 w-full cursor-pointer rounded-xl border border-hairline bg-paper px-5 text-[13.5px] font-medium text-ink sm:w-auto"
                    >
                      ← Back
                    </button>
                    <button
                      type="submit"
                      disabled={building}
                      className="h-11 w-full cursor-pointer rounded-xl bg-teal px-5 text-[13.5px] font-semibold whitespace-nowrap text-on hover:opacity-95 disabled:opacity-60 sm:w-auto sm:px-7 sm:text-[14px]"
                    >
                      <span className="sm:hidden">Generate Quiz ({count})</span>
                      <span className="hidden sm:inline">Generate {count}-Question Quiz</span>
                    </button>
                  </div>
                </div>
              ) : null}
            </div>
          </form>
        ) : finished ? (
          <div className="space-y-5 rounded-2xl border border-hairline bg-card p-8 text-center">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-mist text-teal">
              <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"/>
                <polyline points="22 4 12 14.01 9 11.01"/>
              </svg>
            </div>
            <div>
              <p className="m-0 text-[13px] font-semibold text-teal uppercase">Quiz Results</p>
              <h2 className="m-0 mt-1 font-serif text-[34px] font-medium text-ink">
                {questions.filter((q, i) => answers[i] === q.correctIndex).length} / {questions.length} Correct
              </h2>
              {xpRewardMsg ? (
                <p className="m-0 mt-2 text-[14px] font-semibold text-teal">{xpRewardMsg}</p>
              ) : null}
            </div>
            <div className="flex justify-center gap-3 pt-2">
              <button
                type="button"
                onClick={() => {
                  setFinished(false);
                  setCurrentIdx(0);
                  setAnswers({});
                  setConfidenceByIdx({});
                  setStreamText("");
                }}
                className="h-10 cursor-pointer rounded-xl border border-hairline bg-paper px-5 text-[13.5px] font-medium text-ink"
              >
                Retry Same Quiz
              </button>
              <button
                type="button"
                onClick={() => {
                  setQuestions([]);
                  setWizardStep(1);
                  setViewMode("wizard");
                }}
                className="h-10 cursor-pointer rounded-xl bg-teal px-5 text-[13.5px] font-semibold text-on"
              >
                Build Another Quiz
              </button>
            </div>
          </div>
        ) : (
          /* Active Quiz Question Runner */
          <div className="space-y-5 rounded-2xl border border-hairline bg-card p-6 sm:p-8">
            <div className="flex items-center justify-between border-b border-hairline pb-3 text-[13px]">
              <span className="rounded-lg bg-mist px-2.5 py-1 font-semibold text-teal">
                {quizType} · Q{currentIdx + 1} of {questions.length}
              </span>
              <span className="font-mono text-ink-muted">
                Answered: {Object.keys(answers).length}/{questions.length}
              </span>
            </div>

            <h2 className="m-0 font-serif text-[22px] font-medium leading-snug text-ink sm:text-[25px]">
              {activeQ.prompt}
            </h2>

            <div className="grid gap-3">
              {activeQ.options.map((opt, idx) => {
                const chosen = pickedIdx === idx;
                const rightOpt = idx === activeQ.correctIndex;
                let cls = "border-hairline bg-paper text-ink hover:border-teal/50";
                if (isAnswered) {
                  if (rightOpt) cls = "border-teal bg-mist font-semibold text-ink";
                  else if (chosen) cls = "border-red-400 bg-alert text-ink";
                  else cls = "border-hairline bg-paper/60 text-ink-muted";
                }
                return (
                  <button
                    key={idx}
                    type="button"
                    disabled={isAnswered}
                    onClick={() => handleSelectOption(idx)}
                    className={`flex cursor-pointer items-center justify-between gap-3 rounded-xl border px-4 py-3.5 text-left text-[14.5px] transition ${cls}`}
                  >
                    <span>
                      <strong className="mr-2.5 font-mono text-teal">
                        {String.fromCharCode(65 + idx)}.
                      </strong>
                      {opt}
                    </span>
                    {isAnswered && rightOpt ? (
                      <span className="text-[12px] font-bold text-teal">✓</span>
                    ) : isAnswered && chosen && !rightOpt ? (
                      <span className="text-[12px] font-bold text-red-700">✕</span>
                    ) : null}
                  </button>
                );
              })}
            </div>

            {/* Confidence Pill Bar + Keep Practicing Wrong-Answer AI Tutor */}
            {isAnswered ? (
              <div className="space-y-4">
                {isCorrect ? (
                  <div className="inline-flex items-center gap-2 rounded-xl border border-teal/35 bg-mist/60 px-4 py-2 text-[13.5px] font-semibold text-teal">
                    ✓ Correct!
                  </div>
                ) : (
                  <div className="rounded-xl border border-red-300/60 bg-alert/75 p-4">
                    <div className="mb-1.5 flex flex-wrap items-center justify-between gap-x-2 gap-y-1.5">
                      <div className="flex items-center gap-2 text-[12.5px] font-semibold text-ink">
                        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="text-teal">
                          <circle cx="12" cy="12" r="10"/>
                          <path d="M12 16v-4M12 8h.01"/>
                        </svg>
                        <span>Keep Practicing — Concept Explanation:</span>
                      </div>
                      <span className="shrink-0 rounded-full border border-red-300 bg-card px-2.5 py-0.5 text-[11px] font-semibold text-[#9A2D25]">
                        Review Concept
                      </span>
                    </div>
                    <p className="m-0 text-[13.5px] leading-relaxed text-ink">
                      {streamText || activeQ.wrongExplanation}
                    </p>
                  </div>
                )}

                <div className="rounded-xl border border-hairline bg-paper px-3 py-2.5">
                  <span className="mb-1.5 block text-[11.5px] font-semibold text-ink-muted">
                    Confidence
                  </span>
                  <div className="grid grid-cols-3 gap-1.5">
                    {CONFIDENCE_OPTIONS.map((conf) => (
                      <button
                        key={conf.id}
                        type="button"
                        onClick={() =>
                          setConfidenceByIdx((p) => ({ ...p, [currentIdx]: conf.id }))
                        }
                        className={`inline-flex h-8 w-full cursor-pointer items-center justify-center gap-1 rounded-lg border px-1 text-[11px] font-semibold transition sm:text-[11.5px] ${
                          confidenceByIdx[currentIdx] === conf.id
                            ? `${conf.tone} ring-2 ring-teal/35`
                            : "border-hairline bg-card text-ink-muted hover:text-ink"
                        }`}
                      >
                        <ConfidenceIcon id={conf.id} />
                        <span>{conf.label}</span>
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            ) : null}

            {/* Left / Right Arrow Question Controls */}
            <div className="flex items-center justify-between border-t border-hairline pt-4">
              <button
                type="button"
                disabled={currentIdx === 0}
                onClick={() => {
                  if (streamTimerRef.current) window.clearInterval(streamTimerRef.current);
                  setStreamText("");
                  setCurrentIdx((i) => Math.max(0, i - 1));
                }}
                className="h-10 cursor-pointer rounded-xl border border-hairline bg-paper px-5 text-[13.5px] font-medium text-ink disabled:opacity-40"
              >
                ← Previous
              </button>

              {currentIdx + 1 < questions.length ? (
                <button
                  type="button"
                  onClick={() => {
                    if (streamTimerRef.current) window.clearInterval(streamTimerRef.current);
                    setStreamText("");
                    setCurrentIdx((i) => Math.min(questions.length - 1, i + 1));
                  }}
                  className="h-10 cursor-pointer rounded-xl bg-ink px-5 text-[13.5px] font-semibold text-paper hover:opacity-90"
                >
                  Next →
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => void handleFinishQuiz()}
                  className="h-10 cursor-pointer rounded-xl bg-teal px-6 text-[13.5px] font-semibold text-on hover:opacity-95"
                >
                  Finish Quiz ✓
                </button>
              )}
            </div>
          </div>
        )}
      </div>
    </AppShell>
  );
}
