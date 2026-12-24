import { useRouter } from "@/lib/navigation";
import { useEffect, useMemo, useState } from "react";
import { createPortal } from "react-dom";
import { NenoLogo } from "@/components/dashboard/neno-logo";
import { AppShell } from "@/components/layout/app-shell";
import { CustomSelect } from "@/components/shared/custom-select";
import {
  CheckIcon,
  CopyIcon,
  DownloadIcon,
  SoundOnIcon,
  SoundStopIcon,
} from "@/components/neno/finn-icons";
import { useSyncedActiveSet } from "@/lib/student/activeSet";
import { triggerStudentRefresh } from "@/lib/student/StudentProvider";
import { setActiveSpeechRate, speakReplyText, stopReplySpeech } from "@/lib/student/voice";

const STARTER_RECAPS = [
  {
    id: "starter-active-recall",
    courseId: null,
    courseTitle: "Study Loop Core",
    title: "Active Recall & Spaced Repetition in 2 Minutes",
    durationSeconds: 95,
    script:
      "Welcome to Study Loop Audio Recaps. Instead of passively re-reading textbook pages, active recall forces your brain to retrieve formulas and concepts from memory. Pair short 25-minute focus blocks with 3D flashcards and wrong-answer quiz explanations to lock in high-yield topics before exam week.",
    createdAt: "2026-12-01T00:00:00Z",
    starter: true,
  },
  {
    id: "starter-trigonometry",
    courseId: null,
    courseTitle: "Math Foundations",
    title: "Trigonometry Essentials: SOH-CAH-TOA & Identities",
    durationSeconds: 110,
    script:
      "Start with a right triangle: Sine equals Opposite over Hypotenuse, Cosine equals Adjacent over Hypotenuse, and Tangent equals Opposite over Adjacent. Always remember the core identity: sin squared theta plus cos squared theta equals 1. From this single equation you can derive almost every Matric and FSc trig proof.",
    createdAt: "2026-12-01T00:00:00Z",
    starter: true,
  },
  {
    id: "starter-cpp-python",
    courseId: null,
    courseTitle: "Computer Science",
    title: "9th/Matric C++ & Python Loops Quick Recap",
    durationSeconds: 105,
    script:
      "In C++, start cleanly with iostream and use a for loop when you already know how many repetitions you need, or a while loop while a condition remains true. In Python, indentation defines blocks instead of curly braces, and range(n) makes iterating simple and readable.",
    createdAt: "2026-12-01T00:00:00Z",
    starter: true,
  },
];

const RECAP_LANG_KEY = "sl_recap_lang_v1";

function loadRecapLangs() {
  if (typeof window === "undefined") return {};
  try {
    const raw = window.localStorage.getItem(RECAP_LANG_KEY);
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
}

function saveRecapLang(id, language) {
  if (typeof window === "undefined" || !id || !language) return;
  try {
    const map = loadRecapLangs();
    map[id] = language;
    window.localStorage.setItem(RECAP_LANG_KEY, JSON.stringify(map));
  } catch {
    // ignore storage errors
  }
}

const RECAP_LANGUAGE_OPTIONS = [
  { value: "English (United States)", label: "English" },
  { value: "Roman Urdu / Hinglish", label: "Roman Urdu / Hinglish (English script)" },
  { value: "Urdu", label: "Urdu (اردو)" },
  { value: "French", label: "French (Français)" },
  { value: "Arabic", label: "Arabic (العربية)" },
  { value: "Japanese", label: "Japanese (日本語)" },
];

function toFriendlyError(raw, fallback) {
  const text = typeof raw === "string" ? raw : raw ? JSON.stringify(raw) : "";
  if (!text) return fallback;
  if (/high demand|UNAVAILABLE|"code"\s*:\s*5\d\d/i.test(text)) {
    return "Finn AI is busy right now. Please try again in a minute.";
  }
  try {
    const parsed = JSON.parse(text);
    const msg = parsed?.error?.message || parsed?.message;
    if (typeof msg === "string" && msg.trim()) return msg.trim();
  } catch {
    // Plain text error
  }
  return text.replace(/^\{\s*"error"\s*:\s*"?/, "").replace(/"?\s*\}$/, "") || fallback;
}

function formatDuration(sec) {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${m}:${String(s).padStart(2, "0")}`;
}

export function AudioRecapsStudio({ data }) {
  const router = useRouter();
  const [selectedSetId, setSelectedSetId] = useSyncedActiveSet(data.courses);
  const [deletedIds, setDeletedIds] = useState([]);
  const [searchQuery, setSearchQuery] = useState("");
  const [generating, setGenerating] = useState(false);
  const [genProgress, setGenProgress] = useState(0);
  const [playbackRate, setPlaybackRate] = useState(1);
  const [playingId, setPlayingId] = useState(null);
  const [openSheetRecap, setOpenSheetRecap] = useState(null);
  const [copiedId, setCopiedId] = useState(null);
  const [builderOpen, setBuilderOpen] = useState(false);
  const [customTitle, setCustomTitle] = useState("");
  const [customPrompt, setCustomPrompt] = useState("");
  const [recapStyle, setRecapStyle] = useState("humor");
  const [lengthMode, setLengthMode] = useState("medium");
  const [languageOverride, setLanguageOverride] = useState("");
  const [errorMsg, setErrorMsg] = useState("");

  useEffect(() => {
    if (!generating) {
      setGenProgress(0);
      return;
    }
    setGenProgress(15);
    const id = window.setInterval(() => {
      setGenProgress((p) => (p < 92 ? p + Math.max(2, Math.round((94 - p) * 0.16)) : p));
    }, 360);
    return () => window.clearInterval(id);
  }, [generating]);

  const filteredRecaps = useMemo(() => {
    const dbRecaps = (data.audioRecaps ?? []).filter((r) => !deletedIds.includes(r.id));
    const recaps = [...dbRecaps, ...STARTER_RECAPS.filter((r) => !deletedIds.includes(r.id))];
    const q = searchQuery.trim().toLowerCase();
    return recaps.filter((r) => {
      if (selectedSetId && r.courseId && r.courseId !== selectedSetId) {
        return false;
      }
      if (q && !r.title.toLowerCase().includes(q) && !r.script.toLowerCase().includes(q)) {
        return false;
      }
      return true;
    });
  }, [data.audioRecaps, deletedIds, selectedSetId, searchQuery]);

  async function handleGenerateRecap(e) {
    if (e) e.preventDefault();
    setErrorMsg("");
    setBuilderOpen(false);
    setGenerating(true);
    try {
      const res = await fetch("/api/audio-recaps", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          courseId: selectedSetId || null,
          title: customTitle.trim() || undefined,
          customPrompt: customPrompt.trim() || undefined,
          style: recapStyle,
          lengthMode,
          languageOverride: languageOverride || undefined,
        }),
      });
      const payload = await res.json().catch(() => ({}));
      if (!res.ok || !payload.recap) {
        setErrorMsg(toFriendlyError(payload.error, "Could not generate audio recap."));
        return;
      }
      setCustomTitle("");
      setCustomPrompt("");
      const usedLanguage = payload.recap.language || languageOverride || data.profile?.language || "English (United States)";
      saveRecapLang(payload.recap.id, usedLanguage);
      const created = {
        id: payload.recap.id,
        courseId: payload.recap.course_id,
        courseTitle: data.courses.find((c) => c.id === payload.recap.course_id)?.title || "My Study Set",
        title: payload.recap.title,
        script: payload.recap.script,
        durationSeconds: payload.recap.duration_seconds,
        createdAt: payload.recap.created_at,
        language: usedLanguage,
      };
      setOpenSheetRecap(created);
      router.refresh();
    } catch {
      setErrorMsg("Network error generating audio recap.");
    } finally {
      setGenerating(false);
    }
  }

  function handleDownloadRecap(recap) {
    const blob = new Blob([`${recap.title}\n(${recap.courseTitle})\n\n${recap.script}`], {
      type: "text/plain;charset=utf-8",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${recap.title.toLowerCase().replace(/[^a-z0-9]+/g, "-").slice(0, 48) || "audio-recap"}.txt`;
    a.click();
    URL.revokeObjectURL(url);
  }

  async function handleDeleteRecap(id) {
    if (playingId === id) {
      stopReplySpeech();
      setPlayingId(null);
    }
    if (openSheetRecap?.id === id) {
      setOpenSheetRecap(null);
    }
    setDeletedIds((prev) => (prev.includes(id) ? prev : [...prev, id]));
    if (!id.startsWith("starter-")) {
      const res = await fetch(`/api/audio-recaps?id=${encodeURIComponent(id)}`, {
        method: "DELETE",
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        setErrorMsg(toFriendlyError(err.error, "Could not delete audio recap."));
        setDeletedIds((prev) => prev.filter((x) => x !== id));
        return;
      }
      triggerStudentRefresh();
      router.refresh();
    }
  }

  function handleTogglePlay(recap) {
    if (playingId === recap.id) {
      stopReplySpeech();
      setPlayingId(null);
      return;
    }
    const recapLanguage =
      recap.language ||
      (recap.starter
        ? "English (United States)"
        : loadRecapLangs()[recap.id] || languageOverride || data.profile?.language || "English (United States)");
    void speakReplyText(
      recap.script,
      (playing) => {
        setPlayingId(playing ? recap.id : null);
      },
      { rate: playbackRate, language: recapLanguage },
    );
  }

  function handleSpeedChange(rate) {
    setPlaybackRate(rate);
    setActiveSpeechRate(rate);
  }

  return (
    <AppShell
      activeRoute="audio-recaps"
      profile={data.profile}
      courses={data.courses}
      folders={data.folders}
      documents={data.documents}
      videos={data.videos}
      activities={data.activities}
      chatSessions={data.chatSessions}
    >
      {openSheetRecap ? (
        /* Full Dedicated Audio Recap Sheet Reader Page */
        <div className="mx-auto max-w-[780px] space-y-6 pb-8">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <button
              type="button"
              onClick={() => setOpenSheetRecap(null)}
              className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-full border border-hairline bg-card px-4 text-[12.5px] font-medium text-ink transition-colors hover:bg-mist"
            >
              ← Back to Audio Recaps
            </button>

            <div className="flex flex-wrap items-center gap-2">
              <div className="inline-flex items-center rounded-full border border-hairline bg-card p-0.5" role="group" aria-label="Sheet playback speed">
                {[0.5, 1, 1.5, 2].map((rate) => (
                  <button
                    key={rate}
                    type="button"
                    onClick={() => handleSpeedChange(rate)}
                    className={`h-7 cursor-pointer rounded-full px-2.5 font-mono text-[11px] font-semibold transition-colors ${
                      playbackRate === rate ? "bg-teal text-on" : "text-ink-muted hover:text-ink"
                    }`}
                  >
                    {rate}x
                  </button>
                ))}
              </div>
              <button
                type="button"
                onClick={() => {
                  void navigator.clipboard?.writeText(openSheetRecap.script);
                  setCopiedId(openSheetRecap.id);
                  window.setTimeout(() => setCopiedId((c) => (c === openSheetRecap.id ? null : c)), 1400);
                }}
                className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-full border border-hairline bg-card px-3.5 text-xs font-medium text-ink hover:bg-mist"
              >
                {copiedId === openSheetRecap.id ? <CheckIcon size={14} /> : <CopyIcon size={14} />}
                <span>{copiedId === openSheetRecap.id ? "Copied" : "Copy"}</span>
              </button>
              <button
                type="button"
                onClick={() => handleDownloadRecap(openSheetRecap)}
                className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-full border border-hairline bg-card px-3.5 text-xs font-medium text-ink hover:bg-mist"
              >
                <DownloadIcon size={14} />
                <span>Download .txt</span>
              </button>
            </div>
          </div>

          <article className="rounded-2xl border border-hairline bg-card p-6 shadow-xs sm:p-9">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-hairline pb-5">
              <div className="space-y-1.5">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="rounded-full bg-mist px-3 py-0.5 text-[11.5px] font-semibold text-teal">
                    {openSheetRecap.courseTitle}
                  </span>
                  <span className="font-mono text-[11.5px] text-ink-muted tabular-nums">
                    {formatDuration(openSheetRecap.durationSeconds)} · Audio Recap Sheet
                  </span>
                </div>
                <h1 className="m-0 font-serif text-[26px] font-medium leading-tight text-ink sm:text-[32px]">
                  {openSheetRecap.title}
                </h1>
              </div>

              <button
                type="button"
                onClick={() => handleTogglePlay(openSheetRecap)}
                className={`inline-flex h-11 cursor-pointer items-center gap-2 rounded-full px-5 text-[13px] font-semibold transition-all ${
                  playingId === openSheetRecap.id
                    ? "bg-ink text-paper"
                    : "bg-teal text-on hover:opacity-95"
                }`}
              >
                {playingId === openSheetRecap.id ? <SoundStopIcon size={15} /> : <SoundOnIcon size={16} />}
                <span>{playingId === openSheetRecap.id ? "Stop Audio" : "Play Full Recap"}</span>
              </button>
            </div>

            <div className="mt-6 space-y-4">
              {openSheetRecap.script
                .split(/\n{2,}/)
                .filter((p) => p.trim())
                .map((para, idx) => (
                  <p key={idx} className="m-0 text-[15.5px] leading-[1.78] text-ink">
                    {para.trim()}
                  </p>
                ))}
            </div>
          </article>
        </div>
      ) : (
      <div className="mx-auto max-w-[1000px] space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <span className="flex h-10 w-10 items-center justify-center rounded-xl border border-hairline bg-[#ECE3F7] text-[#4C2F73]">
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75">
                <path d="M4 12v-1a8 8 0 0 1 16 0v1" />
                <path d="M4 15v-2a2 2 0 0 1 2-2h1v6H6a2 2 0 0 1-2-2Zm14 2h-1v-6h1a2 2 0 0 1 2 2v2a2 2 0 0 1-2 2Z" />
              </svg>
            </span>
            <div>
              <h1 className="m-0 font-serif text-[28px] font-medium text-ink">
                Audio Recaps
              </h1>
              <p className="m-0 text-[13px] text-ink-muted">
                Prompt your own custom spoken recap · Double-click any card to open the full sheet
              </p>
            </div>
          </div>

          <button
            type="button"
            disabled={generating}
            onClick={() => setBuilderOpen(true)}
            className="h-10 cursor-pointer rounded-full bg-ink px-5 text-[13px] font-medium text-paper transition-opacity hover:opacity-90 disabled:opacity-60"
          >
            {generating ? `Creating (${genProgress}%)...` : "+ Create Custom Recap"}
          </button>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <CustomSelect
              ariaLabel="Filter Audio Recaps by Study Set"
              className="min-w-[165px]"
              value={selectedSetId}
              onChange={(val) => setSelectedSetId(val)}
              options={[
                { value: "", label: "All Study Sets" },
                ...data.courses.map((c) => ({ value: c.id, label: c.title })),
              ]}
            />

            <div className="inline-flex items-center rounded-lg border border-hairline bg-card p-0.5" role="group" aria-label="Playback speed">
              {[0.5, 1, 1.5, 2].map((rate) => (
                <button
                  key={rate}
                  type="button"
                  onClick={() => handleSpeedChange(rate)}
                  className={`h-7 cursor-pointer rounded-md px-2 font-mono text-[11px] font-semibold transition-colors ${
                    playbackRate === rate
                      ? "bg-teal text-on"
                      : "text-ink-muted hover:text-ink"
                  }`}
                >
                  {rate}x
                </button>
              ))}
            </div>
          </div>

          <input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search"
            className="h-9 w-full max-w-none rounded-lg border border-hairline bg-card px-3 text-xs text-ink placeholder:text-ink-muted focus:border-teal focus:outline-none sm:max-w-[240px]"
          />
        </div>

        {errorMsg ? (
          <p role="alert" className="m-0 rounded-lg bg-alert px-4 py-3 text-sm text-ink">
            {errorMsg}
          </p>
        ) : null}

        {generating ? (
          <div className="flex min-h-[340px] flex-col items-center justify-center rounded-2xl border border-hairline bg-card p-8 text-center">
            <div className="relative mb-5 flex h-24 w-24 items-center justify-center rounded-full border-2 border-teal/40 bg-[#211B18] shadow-lg">
              <div className="animate-spin [animation-duration:4s] flex h-16 w-16 items-center justify-center rounded-full border border-white/15 bg-card">
                <NenoLogo size={38} thinking />
              </div>
            </div>
            <h2 className="m-0 font-serif text-[23px] font-medium text-ink">
              Creating your audio recap...
            </h2>
            <p className="mt-1.5 mb-4 text-[13.5px] text-ink-muted">
              Hello, I&apos;m Finn — scripting key takeaways · <span className="font-mono font-semibold text-teal">{genProgress}%</span>
            </p>
            <div className="h-2 w-56 overflow-hidden rounded-full bg-paper">
              <div className="h-full rounded-full bg-teal transition-all duration-300" style={{ width: `${genProgress}%` }} />
            </div>
          </div>
        ) : filteredRecaps.length === 0 ? (
          <div className="flex min-h-[340px] flex-col items-center justify-center rounded-2xl border border-dashed border-hairline bg-card p-8 text-center">
            <NenoLogo size={48} happy />
            <h2 className="mt-4 mb-1 font-serif text-[22px] font-medium text-ink">
              Listen back to what you learned
            </h2>
            <p className="mt-0 mb-5 max-w-[400px] text-sm text-ink-muted">
              Turn your materials into a spoken recap you can listen to away from your desk.
            </p>
            <button
              type="button"
              disabled={generating}
              onClick={() => setBuilderOpen(true)}
              className="h-10 cursor-pointer rounded-full bg-ink px-5 text-[13px] font-medium text-paper disabled:opacity-60"
            >
              + Create Custom Recap
            </button>
          </div>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2">
            {filteredRecaps.map((recap) => {
              const isPlaying = playingId === recap.id;
              return (
                <article
                  key={recap.id}
                  onDoubleClick={() => setOpenSheetRecap(recap)}
                  title="Double-click to open full Audio Recap Sheet"
                  className="flex cursor-pointer flex-col justify-between rounded-xl border border-hairline bg-card p-5 transition-colors hover:border-teal/45 hover:bg-mist/20"
                >
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <span className="rounded-md bg-paper px-2 py-0.5 text-[11px] font-medium text-teal">
                        {recap.courseTitle}
                      </span>
                      <span className="font-mono text-[11px] text-ink-muted tabular-nums">
                        {formatDuration(recap.durationSeconds)}
                      </span>
                    </div>
                    <h3 className="mt-2.5 mb-2 font-serif text-[18px] font-medium text-ink">
                      {recap.title}
                    </h3>
                    <p className="m-0 line-clamp-3 text-[13px] leading-relaxed text-ink-muted">
                      {recap.script}
                    </p>
                  </div>

                  <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-hairline pt-3">
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleTogglePlay(recap);
                        }}
                        className={`inline-flex cursor-pointer items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-medium transition-colors ${
                          isPlaying
                            ? "bg-teal text-on"
                            : "border border-hairline bg-paper text-ink hover:bg-mist"
                        }`}
                      >
                        {isPlaying ? <SoundStopIcon size={12} /> : <SoundOnIcon size={13} />}
                        <span>{isPlaying ? "Stop" : "Listen"}</span>
                      </button>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setOpenSheetRecap(recap);
                        }}
                        className="cursor-pointer rounded-full border border-hairline bg-paper px-3 py-1.5 text-xs font-medium text-ink-muted hover:text-ink"
                      >
                        Open Sheet →
                      </button>
                    </div>
                      <button
                        type="button"
                        title="Delete audio recap"
                        aria-label="Delete audio recap"
                        onClick={(e) => {
                          e.stopPropagation();
                          void handleDeleteRecap(recap.id);
                        }}
                        className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-lg text-ink-subtle transition-colors hover:bg-alert hover:text-red-700"
                      >
                        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9">
                          <path d="M3 6h18M8 6V4h8v2M19 6l-1 14H6L5 6"/>
                        </svg>
                      </button>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </div>
      )}

      {/* Custom Audio Recap Prompt Builder Modal (Portaled to document.body) */}
      {builderOpen && typeof document !== "undefined" ? createPortal(
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Create Custom Audio Recap"
          onClick={(e) => {
            if (e.target === e.currentTarget) setBuilderOpen(false);
          }}
          className="fixed inset-0 z-[100] flex items-center justify-center bg-[#211B18]/50 p-4"
        >
          <form onSubmit={handleGenerateRecap} className="animate-flyout max-h-[90vh] w-full max-w-[520px] space-y-4 overflow-y-auto rounded-2xl border border-hairline bg-card p-6 text-ink shadow-2xl">
            <div className="flex items-start justify-between gap-2">
              <div>
                <h2 className="m-0 font-serif text-[22px] font-medium text-ink">
                  Customize Your Audio Recap
                </h2>
                <p className="mt-1 mb-0 text-[12.5px] text-ink-muted">
                  Tell Finn what to cover, what tone/humor to use, and how detailed the sheet should be.
                </p>
              </div>
              <button type="button" aria-label="Close" onClick={() => setBuilderOpen(false)} className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg text-ink-muted hover:bg-mist hover:text-ink">
                ✕
              </button>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-[11.5px] font-semibold text-ink-muted">Study Set</label>
                <CustomSelect
                  ariaLabel="Audio Recap Study Set"
                  variant="paper"
                  value={selectedSetId}
                  onChange={(val) => setSelectedSetId(val)}
                  options={[
                    { value: "", label: "All Study Sets" },
                    ...data.courses.map((c) => ({ value: c.id, label: c.title })),
                  ]}
                />
              </div>
              <div>
                <label className="mb-1 block text-[11.5px] font-semibold text-ink-muted">Language</label>
                <CustomSelect
                  ariaLabel="Audio Recap Language"
                  variant="paper"
                  value={languageOverride}
                  onChange={(val) => setLanguageOverride(val)}
                  options={[
                    { value: "", label: `Match Profile (${data.profile?.language || "English"})` },
                    ...RECAP_LANGUAGE_OPTIONS,
                  ]}
                />
              </div>
            </div>

            <div>
              <label className="mb-1 block text-[11.5px] font-semibold text-ink-muted">Recap Title (optional)</label>
              <input
                type="text"
                value={customTitle}
                onChange={(e) => setCustomTitle(e.target.value)}
                placeholder="e.g. Trigonometry Identities with Funny Memory Tricks"
                className="h-9 w-full rounded-lg border border-hairline bg-paper px-3 text-[13px] text-ink focus:border-teal focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1 block text-[11.5px] font-semibold text-ink-muted">Your Custom Prompt / Instructions</label>
              <textarea
                rows={5}
                value={customPrompt}
                onChange={(e) => setCustomPrompt(e.target.value)}
                placeholder="What should be included in this audio recap? e.g. Explain C++ loops with relatable real-life jokes, highlight common exam mistakes..."
                className="min-h-[120px] w-full resize-y rounded-xl border border-hairline bg-paper p-3 text-[13px] leading-relaxed text-ink focus:border-teal focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1.5 block text-[11.5px] font-semibold text-ink-muted">Voice &amp; Script Style</label>
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                {[
                  { id: "humor", label: "Humor & Fun" },
                  { id: "storyteller", label: "Storyteller" },
                  { id: "exam", label: "Exam Fast" },
                  { id: "tutor", label: "Clear Tutor" },
                ].map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setRecapStyle(opt.id)}
                    className={`h-8 cursor-pointer rounded-lg border px-2 text-[11.5px] font-medium transition-colors ${
                      recapStyle === opt.id ? "border-teal bg-mist text-teal" : "border-hairline bg-paper text-ink-muted hover:text-ink"
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="mb-1.5 block text-[11.5px] font-semibold text-ink-muted">Duration &amp; Sheet Depth</label>
              <div className="grid grid-cols-3 gap-2">
                {[
                  { id: "short", label: "Quick (1–2m)" },
                  { id: "medium", label: "Standard (3m)" },
                  { id: "deep", label: "Full Sheet (5m)" },
                ].map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setLengthMode(opt.id)}
                    className={`h-8 cursor-pointer rounded-lg border px-2 text-[11.5px] font-medium transition-colors ${
                      lengthMode === opt.id ? "border-teal bg-mist text-teal" : "border-hairline bg-paper text-ink-muted hover:text-ink"
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setBuilderOpen(false)} className="h-9 cursor-pointer rounded-lg border border-hairline bg-paper px-4 text-[13px] font-medium text-ink">
                Cancel
              </button>
              <button type="submit" disabled={generating} className="h-9 cursor-pointer rounded-lg bg-teal px-5 text-[13px] font-semibold text-on">
                Generate Recap
              </button>
            </div>
          </form>
        </div>,
        document.body,
      ) : null}
    </AppShell>
  );
}
