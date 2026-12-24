import Link from "@/lib/navigation";
import { useRouter } from "@/lib/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { z } from "zod";
import { AppShell } from "@/components/layout/app-shell";
import { NenoLogo } from "@/components/dashboard/neno-logo";
import { CustomSelect } from "@/components/shared/custom-select";

const LIVE_STORAGE_KEY = "sl_live_lecture_sessions_v1";

const youtubeSchema = z.object({
  title: z.string().trim().min(2, "Enter a lecture title.").max(140),
  youtubeUrl: z.string().trim().url("Enter a valid YouTube URL."),
  notes: z.string().trim().max(1000).optional(),
});

function extractYouTubeId(rawUrl) {
  try {
    const parsed = new URL(rawUrl);
    const host = parsed.hostname.replace(/^www\./, "");
    let id = null;
    if (host === "youtu.be") {
      id = parsed.pathname.slice(1).split("/")[0] || null;
    } else if (
      host === "youtube.com" ||
      host === "m.youtube.com" ||
      host === "music.youtube.com"
    ) {
      if (parsed.pathname === "/watch") {
        id = parsed.searchParams.get("v");
      } else if (parsed.pathname.startsWith("/embed/")) {
        id = parsed.pathname.split("/embed/")[1]?.split("/")[0] || null;
      } else if (parsed.pathname.startsWith("/shorts/")) {
        id = parsed.pathname.split("/shorts/")[1]?.split("/")[0] || null;
      } else if (parsed.pathname.startsWith("/live/")) {
        id = parsed.pathname.split("/live/")[1]?.split("/")[0] || null;
      }
    }
    return id && /^[a-zA-Z0-9_-]{11}$/.test(id) ? id : null;
  } catch {
    return null;
  }
}

function loadLiveSessions() {
  try {
    const raw = localStorage.getItem(LIVE_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function saveLiveSessions(list) {
  try {
    localStorage.setItem(LIVE_STORAGE_KEY, JSON.stringify(list));
  } catch {
    // ignore storage quota errors
  }
}

function formatDuration(totalSeconds) {
  const mins = Math.floor(totalSeconds / 60);
  const secs = totalSeconds % 60;
  return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
}

export function LecturesStudio({ data }) {
  const router = useRouter();
  const navigate = useNavigate();

  // Tabs: "live" (StudyFetch Live Lecture List) | "videos" (YouTube & Uploaded Videos)
  const [activeTab, setActiveTab] = useState("live");

  // Live Lecture states
  const [liveSessions, setLiveSessions] = useState(loadLiveSessions);
  const [liveCourseFilter, setLiveCourseFilter] = useState("all");
  const [sessionSearch, setSessionSearch] = useState("");
  const [consentOpen, setConsentOpen] = useState(false);

  // Active Recording Workspace state
  const [recordingOpen, setRecordingOpen] = useState(false);
  const [isRecording, setIsRecording] = useState(false);
  const [isPaused, setIsPaused] = useState(false);
  const [elapsedSec, setElapsedSec] = useState(0);
  const [recTitle, setRecTitle] = useState("");
  const [recCourseId, setRecCourseId] = useState(data.courses[0]?.id ?? "");
  const [recTranscript, setRecTranscript] = useState("");
  const [recNotes, setRecNotes] = useState("");
  const [recStatus, setRecStatus] = useState("");
  const [micWarning, setMicWarning] = useState("");

  const mediaRecorderRef = useRef(null);
  const mediaStreamRef = useRef(null);
  const recognitionRef = useRef(null);
  const timerRef = useRef(null);

  // YouTube & Uploaded Videos states
  const [selectedCourseId, setSelectedCourseId] = useState(data.courses[0]?.id ?? "");
  const [selectedFolderId, setSelectedFolderId] = useState("");
  const [filterCourseId, setFilterCourseId] = useState(null);
  const [filterFolderId, setFilterFolderId] = useState(null);
  const [addModalOpen, setAddModalOpen] = useState(false);
  const [title, setTitle] = useState("");
  const [youtubeUrl, setYoutubeUrl] = useState("");
  const [notes, setNotes] = useState("");
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");

  const courseNameMap = useMemo(
    () => new Map(data.courses.map((c) => [c.id, c.title])),
    [data.courses],
  );
  const folderNameMap = useMemo(
    () => new Map(data.folders.map((f) => [f.id, f.name])),
    [data.folders],
  );

  useEffect(() => {
    return () => {
      if (timerRef.current) window.clearInterval(timerRef.current);
      recognitionRef.current?.stop?.();
      mediaStreamRef.current?.getTracks().forEach((t) => t.stop());
    };
  }, []);

  const filteredLiveSessions = useMemo(() => {
    const q = sessionSearch.trim().toLowerCase();
    return liveSessions.filter((s) => {
      if (liveCourseFilter !== "all" && s.courseId !== liveCourseFilter) return false;
      if (!q) return true;
      const courseName = courseNameMap.get(s.courseId)?.toLowerCase() || "";
      return (
        s.title.toLowerCase().includes(q) ||
        (s.transcript || "").toLowerCase().includes(q) ||
        (s.notes || "").toLowerCase().includes(q) ||
        courseName.includes(q)
      );
    });
  }, [liveSessions, liveCourseFilter, sessionSearch, courseNameMap]);

  function stopHardwareCapture() {
    if (timerRef.current) {
      window.clearInterval(timerRef.current);
      timerRef.current = null;
    }
    try {
      recognitionRef.current?.stop?.();
    } catch {
      // ignore
    }
    recognitionRef.current = null;
    try {
      if (mediaRecorderRef.current && mediaRecorderRef.current.state !== "inactive") {
        mediaRecorderRef.current.stop();
      }
    } catch {
      // ignore
    }
    mediaRecorderRef.current = null;
    mediaStreamRef.current?.getTracks().forEach((t) => t.stop());
    mediaStreamRef.current = null;
    setIsRecording(false);
    setIsPaused(false);
  }

  async function startLiveLecture() {
    setConsentOpen(false);
    setRecordingOpen(true);
    setElapsedSec(0);
    setRecTitle(`Lecture ${new Date().toLocaleDateString()} ${new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}`);
    setRecTranscript("");
    setRecNotes("");
    setMicWarning("");
    setRecStatus("Listening & recording...");
    setIsRecording(true);
    setIsPaused(false);

    if (timerRef.current) window.clearInterval(timerRef.current);
    timerRef.current = window.setInterval(() => {
      setElapsedSec((prev) => prev + 1);
    }, 1000);

    // Try real microphone capture
    if (typeof navigator !== "undefined" && navigator.mediaDevices?.getUserMedia) {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        mediaStreamRef.current = stream;
        if (typeof MediaRecorder !== "undefined") {
          const recorder = new MediaRecorder(stream);
          mediaRecorderRef.current = recorder;
          recorder.start();
        }
      } catch {
        setMicWarning("Microphone access unavailable — type or paste live notes & transcript below.");
        setRecStatus("Note-taking mode active");
      }
    } else {
      setMicWarning("Browser microphone API unavailable — type or paste live notes below.");
      setRecStatus("Note-taking mode active");
    }

    // Try SpeechRecognition for real-time live transcript
    const SpeechRec =
      typeof window !== "undefined"
        ? window.SpeechRecognition || window.webkitSpeechRecognition
        : null;
    if (SpeechRec) {
      try {
        const rec = new SpeechRec();
        rec.continuous = true;
        rec.interimResults = true;
        rec.lang = "en-US";
        rec.onresult = (event) => {
          let finalChunk = "";
          for (let i = event.resultIndex; i < event.results.length; i += 1) {
            if (event.results[i].isFinal) {
              finalChunk += `${event.results[i][0].transcript.trim()} `;
            }
          }
          if (finalChunk) {
            setRecTranscript((prev) => (prev ? `${prev}\n${finalChunk.trim()}` : finalChunk.trim()));
          }
        };
        rec.onerror = () => {
          // keep manual editing working silently
        };
        rec.start();
        recognitionRef.current = rec;
      } catch {
        // ignore speech recognition errors
      }
    }
  }

  function handleTogglePause() {
    if (!isRecording) return;
    if (isPaused) {
      timerRef.current = window.setInterval(() => {
        setElapsedSec((prev) => prev + 1);
      }, 1000);
      try {
        mediaRecorderRef.current?.resume?.();
      } catch {
        // ignore
      }
      setIsPaused(false);
      setRecStatus("Recording resumed");
    } else {
      if (timerRef.current) {
        window.clearInterval(timerRef.current);
        timerRef.current = null;
      }
      try {
        mediaRecorderRef.current?.pause?.();
      } catch {
        // ignore
      }
      setIsPaused(true);
      setRecStatus("Paused");
    }
  }

  function handleSaveLiveSession() {
    stopHardwareCapture();
    const session = {
      id: `live-${Date.now()}`,
      title: recTitle.trim() || "Untitled Live Lecture",
      courseId: recCourseId || data.courses[0]?.id || "",
      durationSec: elapsedSec,
      transcript: recTranscript.trim(),
      notes: recNotes.trim(),
      createdAt: new Date().toISOString(),
    };
    const next = [session, ...liveSessions];
    setLiveSessions(next);
    saveLiveSessions(next);
    setRecordingOpen(false);
  }

  function handleDiscardRecording() {
    stopHardwareCapture();
    setRecordingOpen(false);
  }

  function handleDeleteLiveSession(id) {
    const next = liveSessions.filter((s) => s.id !== id);
    setLiveSessions(next);
    saveLiveSessions(next);
  }

  function handleSendToFinn(session) {
    const content = [session.notes, session.transcript].filter(Boolean).join("\n\n");
    const prompt = content
      ? `Summarize this recorded lecture "${session.title}" into key bullet points and 3 quiz questions:\n\n${content.slice(0, 1500)}`
      : `Help me organize study notes for my recorded lecture "${session.title}".`;
    navigate(`/neno?prompt=${encodeURIComponent(prompt)}`);
  }

  async function handleAdd(e) {
    e.preventDefault();
    setErrorMsg("");
    const parsed = youtubeSchema.safeParse({ title, youtubeUrl, notes });
    if (!parsed.success) {
      setErrorMsg(parsed.error.issues[0]?.message ?? "Check lecture details.");
      return;
    }
    if (!extractYouTubeId(parsed.data.youtubeUrl)) {
      setErrorMsg("Paste a valid YouTube video URL (youtube.com or youtu.be).");
      return;
    }
    setSaving(true);
    try {
      const targetCourseId = selectedCourseId || data.courses[0]?.id || null;
      const res = await fetch("/api/lectures", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          courseId: targetCourseId,
          folderId: selectedFolderId || null,
          title: parsed.data.title,
          youtubeUrl: parsed.data.youtubeUrl,
          notes: parsed.data.notes || null,
        }),
      });
      const payload = await res.json();
      if (!res.ok) {
        setErrorMsg(payload.error || "Could not save lecture.");
        return;
      }
      setTitle("");
      setYoutubeUrl("");
      setNotes("");
      setAddModalOpen(false);
      router.refresh();
    } catch {
      setErrorMsg("Network error saving lecture.");
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(id) {
    await fetch(`/api/lectures?id=${encodeURIComponent(id)}`, {
      method: "DELETE",
    });
    router.refresh();
  }

  const modalFolders = data.folders.filter(
    (f) => !selectedCourseId || !f.courseId || f.courseId === selectedCourseId,
  );
  const visibleFolders = data.folders.filter(
    (f) => !filterCourseId || f.courseId === filterCourseId,
  );
  const visibleVideos = data.videos.filter((v) => {
    if (filterCourseId && v.courseId !== filterCourseId) return false;
    if (filterFolderId && v.folderId !== filterFolderId) return false;
    return true;
  });
  const uploadedVideos = data.documents.filter((d) =>
    ["mp4", "webm", "mov"].includes(d.fileType),
  );

  return (
    <AppShell
      activeRoute="lectures"
      profile={data.profile}
      courses={data.courses}
      folders={data.folders}
      documents={data.documents}
      videos={data.videos}
      activities={data.activities}
    >
      <div className="mx-auto max-w-[1040px] space-y-6">
        {/* StudyFetch-style Header Row */}
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-[#FCF08E] text-[#141414] shadow-xs">
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
                <path d="M12 2a3 3 0 0 0-3 3v7a3 3 0 0 0 6 0V5a3 3 0 0 0-3-3z" />
                <path d="M19 10v2a7 7 0 0 1-14 0v-2M12 19v3" />
              </svg>
            </span>
            <div>
              <h1 className="m-0 font-serif text-[26px] font-semibold tracking-[-0.02em] text-ink sm:text-[30px]">
                {activeTab === "live" ? "Previous Sessions" : "YouTube & Video Lectures"}
              </h1>
              <p className="mt-0.5 mb-0 text-[13px] text-ink-muted">
                Record live lectures, capture transcripts, or attach study videos
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setConsentOpen(true)}
              className="inline-flex h-10 cursor-pointer items-center gap-2 rounded-full bg-[#141414] px-4 text-[13px] font-semibold text-white transition-all hover:-translate-y-0.5 hover:opacity-92"
            >
              <span>+ Create Live Lecture</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setErrorMsg("");
                setAddModalOpen(true);
              }}
              className="inline-flex h-10 cursor-pointer items-center rounded-full border border-hairline bg-card px-4 text-[13px] font-medium text-ink transition-colors hover:border-ink/35"
            >
              + Add YouTube
            </button>
          </div>
        </div>

        {/* Mode Switcher Tabs */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-hairline pb-4">
          <div className="inline-flex items-center rounded-full border border-hairline bg-paper p-1">
            <button
              type="button"
              onClick={() => setActiveTab("live")}
              className={`cursor-pointer rounded-full px-4 py-1.5 text-[12.5px] font-semibold transition-colors ${
                activeTab === "live"
                  ? "bg-[#141414] text-white"
                  : "bg-transparent text-ink-muted hover:text-ink"
              }`}
            >
              Live Lecture List ({liveSessions.length})
            </button>
            <button
              type="button"
              onClick={() => setActiveTab("videos")}
              className={`cursor-pointer rounded-full px-4 py-1.5 text-[12.5px] font-semibold transition-colors ${
                activeTab === "videos"
                  ? "bg-[#141414] text-white"
                  : "bg-transparent text-ink-muted hover:text-ink"
              }`}
            >
              YouTube &amp; Files ({data.videos.length + uploadedVideos.length})
            </button>
          </div>

          {activeTab === "live" ? (
            <div className="flex w-full flex-wrap items-center gap-2.5 sm:w-auto">
              <div className="w-full sm:w-[200px]">
                <CustomSelect
                  ariaLabel="Filter live lectures by study set"
                  variant="paper"
                  buttonClassName="h-9 rounded-xl text-[13px]"
                  value={liveCourseFilter}
                  onChange={setLiveCourseFilter}
                  options={[
                    { value: "all", label: "All Study Sets" },
                    ...data.courses.map((c) => ({ value: c.id, label: c.title })),
                  ]}
                />
              </div>
              <input
                type="search"
                value={sessionSearch}
                onChange={(e) => setSessionSearch(e.target.value)}
                placeholder="Search sessions..."
                className="h-9 w-full rounded-xl border border-hairline bg-paper px-3.5 text-[13px] text-ink outline-none focus:border-ink sm:w-[210px]"
              />
            </div>
          ) : null}
        </div>

        {/* Active Live Recorder Panel (Post-Consent) */}
        {recordingOpen ? (
          <section className="rounded-[24px] border border-ink/15 bg-card p-5 shadow-md sm:p-6">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-hairline pb-4">
              <div className="flex items-center gap-3">
                <span
                  className={`inline-flex h-3 w-3 rounded-full ${
                    isRecording && !isPaused ? "animate-pulse bg-red-500" : "bg-amber-400"
                  }`}
                />
                <div>
                  <p className="m-0 text-[12px] font-semibold text-teal">{recStatus}</p>
                  <p className="m-0 font-mono text-[22px] font-semibold text-ink">
                    {formatDuration(elapsedSec)}
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={handleTogglePause}
                  className="h-9 cursor-pointer rounded-full border border-hairline bg-paper px-4 text-[12.5px] font-semibold text-ink hover:bg-mist"
                >
                  {isPaused ? "Resume" : "Pause"}
                </button>
                <button
                  type="button"
                  onClick={handleDiscardRecording}
                  className="h-9 cursor-pointer rounded-full border border-hairline bg-paper px-4 text-[12.5px] font-medium text-ink-muted hover:text-ink"
                >
                  Discard
                </button>
                <button
                  type="button"
                  onClick={handleSaveLiveSession}
                  className="h-9 cursor-pointer rounded-full bg-[#141414] px-4 text-[12.5px] font-semibold text-white hover:opacity-90"
                >
                  Save Session
                </button>
              </div>
            </div>

            {micWarning ? (
              <p className="mt-3 mb-0 rounded-xl bg-[#FCF08E]/55 px-3.5 py-2 text-[12.5px] font-medium text-[#141414]">
                {micWarning}
              </p>
            ) : null}

            <div className="mt-4 grid gap-4 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-[12px] font-semibold text-ink">
                  Session Title
                </label>
                <input
                  type="text"
                  value={recTitle}
                  onChange={(e) => setRecTitle(e.target.value)}
                  className="h-10 w-full rounded-xl border border-hairline bg-paper px-3.5 text-[13.5px] text-ink outline-none focus:border-ink"
                />
              </div>
              {data.courses.length > 0 ? (
                <div>
                  <label className="mb-1 block text-[12px] font-semibold text-ink">
                    Study Set
                  </label>
                  <CustomSelect
                    ariaLabel="Recording study set"
                    variant="paper"
                    buttonClassName="h-10 rounded-xl text-[13px]"
                    value={recCourseId}
                    onChange={setRecCourseId}
                    options={data.courses.map((c) => ({ value: c.id, label: c.title }))}
                  />
                </div>
              ) : null}
            </div>

            <div className="mt-4 grid gap-4 lg:grid-cols-2">
              <div>
                <label className="mb-1.5 block text-[12px] font-semibold text-ink">
                  Live Transcript
                </label>
                <textarea
                  rows={6}
                  value={recTranscript}
                  onChange={(e) => setRecTranscript(e.target.value)}
                  placeholder="Spoken words appear here automatically (or type/paste transcript)..."
                  className="w-full rounded-xl border border-hairline bg-paper p-3 text-[13px] leading-relaxed text-ink outline-none focus:border-ink"
                />
              </div>
              <div>
                <label className="mb-1.5 block text-[12px] font-semibold text-ink">
                  Key Lecture Notes
                </label>
                <textarea
                  rows={6}
                  value={recNotes}
                  onChange={(e) => setRecNotes(e.target.value)}
                  placeholder="Jot down formulas, definitions, or exam hints while listening..."
                  className="w-full rounded-xl border border-hairline bg-paper p-3 text-[13px] leading-relaxed text-ink outline-none focus:border-ink"
                />
              </div>
            </div>
          </section>
        ) : null}

        {activeTab === "live" ? (
          filteredLiveSessions.length === 0 ? (
            <div className="flex flex-col items-center justify-center rounded-[24px] border border-hairline bg-card px-6 py-14 text-center">
              <div className="flex h-20 w-24 items-center justify-center rounded-full bg-[#DFF8C8]/75">
                <NenoLogo size={64} mood="happy" />
              </div>
              <h2 className="mt-4 mb-1 font-serif text-[22px] font-semibold text-ink">
                No recording sessions yet
              </h2>
              <p className="m-0 max-w-[360px] text-[13.5px] leading-relaxed text-ink-muted">
                Open a material or start recording your lectures in real time
              </p>
              <button
                type="button"
                onClick={() => setConsentOpen(true)}
                className="mt-5 inline-flex h-10 cursor-pointer items-center rounded-full bg-[#141414] px-5 text-[13px] font-semibold text-white transition-all hover:-translate-y-0.5 hover:opacity-92"
              >
                + Create New
              </button>
            </div>
          ) : (
            <div className="grid gap-4 md:grid-cols-2">
              {filteredLiveSessions.map((session) => (
                <article
                  key={session.id}
                  className="flex flex-col justify-between rounded-2xl border border-hairline bg-card p-5 transition-all hover:border-ink/25 hover:shadow-sm"
                >
                  <div>
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="rounded-full bg-[#FCF08E] px-2.5 py-0.5 font-mono text-[11px] font-semibold text-[#141414]">
                        {formatDuration(session.durationSec || 0)}
                      </span>
                      <span className="text-[11.5px] text-ink-muted">
                        {courseNameMap.get(session.courseId) || "General"} ·{" "}
                        {new Date(session.createdAt).toLocaleDateString()}
                      </span>
                    </div>
                    <h2 className="mt-2.5 mb-1 font-serif text-[19px] font-semibold text-ink">
                      {session.title}
                    </h2>
                    <p className="m-0 line-clamp-3 text-[13px] leading-relaxed text-ink-muted">
                      {session.notes || session.transcript || "Recorded session saved."}
                    </p>
                  </div>

                  <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-hairline pt-3">
                    <button
                      type="button"
                      onClick={() => handleSendToFinn(session)}
                      className="inline-flex h-8 cursor-pointer items-center rounded-full bg-[#141414] px-3.5 text-[12px] font-semibold text-white hover:opacity-90"
                    >
                      Summarize with Finn AI →
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDeleteLiveSession(session.id)}
                      className="inline-flex h-8 cursor-pointer items-center rounded-full border border-hairline bg-paper px-3 text-[12px] text-ink-muted hover:text-ink"
                    >
                      Remove
                    </button>
                  </div>
                </article>
              ))}
            </div>
          )
        ) : (
          <div className="space-y-7">
            {/* Study Set Folder Strip */}
            <section>
              <p className="mb-3 text-[12px] font-semibold tracking-wide text-ink-muted">
                Lecture Sets ({data.courses.length})
              </p>
              <div className="grid gap-3.5 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4">
                <button
                  type="button"
                  onClick={() => {
                    setFilterCourseId(null);
                    setFilterFolderId(null);
                  }}
                  className={`flex min-h-[112px] cursor-pointer flex-col justify-between rounded-xl border p-4 text-left transition-colors ${
                    filterCourseId === null
                      ? "border-teal bg-mist/60"
                      : "border-hairline bg-card hover:border-ink/35"
                  }`}
                >
                  <span className="text-[12px] font-semibold text-teal">All</span>
                  <div>
                    <p className="m-0 font-serif text-[17px] font-medium text-ink">
                      All Lectures
                    </p>
                    <p className="mt-0.5 mb-0 text-[12px] text-ink-muted">
                      {data.videos.length} YouTube · {uploadedVideos.length} files
                    </p>
                  </div>
                </button>

                {data.courses.map((c) => {
                  const count = data.videos.filter((v) => v.courseId === c.id).length;
                  return (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() => {
                        setFilterCourseId(c.id);
                        setFilterFolderId(null);
                      }}
                      className={`flex min-h-[112px] cursor-pointer flex-col justify-between rounded-xl rounded-tr-[20px] border p-4 text-left transition-colors ${
                        filterCourseId === c.id
                          ? "border-teal bg-mist/60"
                          : "border-hairline bg-card hover:border-ink/35"
                      }`}
                    >
                      <span className="inline-flex h-7 w-7 items-center justify-center rounded-md bg-paper text-ink-muted">
                        <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7">
                          <path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z" />
                        </svg>
                      </span>
                      <div>
                        <p className="m-0 truncate font-serif text-[16px] font-medium text-ink">
                          {c.title}
                        </p>
                        <p className="mt-0.5 mb-0 text-[12px] text-ink-muted">
                          {count} {count === 1 ? "lecture" : "lectures"}
                        </p>
                      </div>
                    </button>
                  );
                })}
              </div>
            </section>

            {/* Folder Filter Bar */}
            {visibleFolders.length > 0 ? (
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-xs font-semibold text-ink-muted">Folders:</span>
                <button
                  type="button"
                  onClick={() => setFilterFolderId(null)}
                  className={`cursor-pointer rounded-full border px-3 py-1 text-xs font-medium ${
                    filterFolderId === null
                      ? "border-teal bg-mist text-teal"
                      : "border-hairline bg-card text-ink-muted hover:text-ink"
                  }`}
                >
                  All Folders
                </button>
                {visibleFolders.map((f) => (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => setFilterFolderId(f.id)}
                    className={`cursor-pointer rounded-full border px-3 py-1 text-xs font-medium ${
                      filterFolderId === f.id
                        ? "border-teal bg-mist text-teal"
                        : "border-hairline bg-card text-ink-muted hover:text-ink"
                    }`}
                  >
                    {f.name}
                  </button>
                ))}
              </div>
            ) : null}

            {/* Uploaded Recorded Videos */}
            {uploadedVideos.length > 0 ? (
              <section>
                <p className="mb-3 text-[12px] font-semibold tracking-wide text-ink-muted">
                  Uploaded Video Files ({uploadedVideos.length})
                </p>
                <div className="grid gap-4 sm:grid-cols-2 md:grid-cols-4">
                  {uploadedVideos.map((vid) => (
                    <Link
                      key={vid.id}
                      href={`/documents/${vid.id}`}
                      className="flex flex-col justify-between rounded-xl border border-hairline bg-card p-4 no-underline transition-colors hover:border-ink/35"
                    >
                      <span className="w-fit rounded bg-paper px-2 py-0.5 font-mono text-[10px] font-semibold uppercase text-teal">
                        {vid.fileType}
                      </span>
                      <p className="mt-3 mb-0 text-[15px] font-semibold text-ink">{vid.title}</p>
                      <span className="mt-2 text-[12px] font-medium text-teal">Open Player →</span>
                    </Link>
                  ))}
                </div>
              </section>
            ) : null}

            {/* YouTube Lectures */}
            <section>
              <p className="mb-3 text-[12px] font-semibold tracking-wide text-ink-muted">
                YouTube Lectures ({visibleVideos.length})
              </p>

              {visibleVideos.length === 0 ? (
                <div className="rounded-xl border border-dashed border-hairline bg-card p-10 text-center">
                  <p className="mt-0 mb-3 text-[15px] text-ink-muted">
                    No YouTube lectures in this set yet — add one into a Study Set folder.
                  </p>
                  <button
                    type="button"
                    onClick={() => setAddModalOpen(true)}
                    className="cursor-pointer rounded-full bg-[#141414] px-4 py-2 text-[13px] font-semibold text-white"
                  >
                    + Add YouTube Lecture
                  </button>
                </div>
              ) : (
                <div className="grid gap-6 md:grid-cols-2">
                  {visibleVideos.map((v) => {
                    const ytId = extractYouTubeId(v.youtubeUrl);
                    return (
                      <article
                        key={v.id}
                        className="overflow-hidden rounded-xl border border-hairline bg-card"
                      >
                        {ytId ? (
                          <div className="relative aspect-video w-full bg-[#211B18]">
                            <iframe
                              title={v.title}
                              src={`https://www.youtube.com/embed/${ytId}?rel=0`}
                              allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                              referrerPolicy="strict-origin-when-cross-origin"
                              allowFullScreen
                              className="h-full w-full border-0"
                            />
                          </div>
                        ) : null}
                        <div className="p-5">
                          <div className="flex flex-wrap items-start justify-between gap-2">
                            <div>
                              <div className="mb-1 flex flex-wrap items-center gap-1.5">
                                {v.courseId && courseNameMap.get(v.courseId) ? (
                                  <span className="inline-block rounded bg-paper px-2 py-0.5 text-[11px] font-medium text-teal">
                                    {courseNameMap.get(v.courseId)}
                                  </span>
                                ) : null}
                                {v.folderId && folderNameMap.get(v.folderId) ? (
                                  <span className="inline-block rounded bg-mist px-2 py-0.5 text-[11px] font-medium text-ink">
                                    {folderNameMap.get(v.folderId)}
                                  </span>
                                ) : null}
                              </div>
                              <h2 className="m-0 font-serif text-[20px] font-medium text-ink">
                                {v.title}
                              </h2>
                            </div>
                            <div className="flex items-center gap-1.5">
                              <a
                                href={v.youtubeUrl}
                                target="_blank"
                                rel="noreferrer"
                                className="rounded-lg border border-hairline bg-paper px-2.5 py-1 text-[11px] font-medium text-teal no-underline hover:bg-mist"
                              >
                                Open Video ↗
                              </a>
                              <button
                                type="button"
                                onClick={() => void handleDelete(v.id)}
                                className="cursor-pointer rounded-lg px-2.5 py-1 text-[12px] text-ink-subtle hover:bg-alert hover:text-ink"
                              >
                                Remove
                              </button>
                            </div>
                          </div>
                          {v.notes ? (
                            <p className="mt-2 mb-0 text-[14px] text-ink-muted">{v.notes}</p>
                          ) : null}
                        </div>
                      </article>
                    );
                  })}
                </div>
              )}
            </section>
          </div>
        )}
      </div>

      {/* StudyFetch-style Recording Consent Modal */}
      {consentOpen ? (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Recording Consent"
          onClick={(e) => {
            if (e.target === e.currentTarget) setConsentOpen(false);
          }}
          className="fixed inset-0 z-[130] flex items-end justify-center bg-black/50 p-4 backdrop-blur-[2px] sm:items-center"
        >
          <div className="animate-slide-up w-full max-w-[400px] rounded-[24px] border border-hairline bg-card p-6 text-center text-ink shadow-2xl">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-[#FCF08E] text-[#141414]">
              <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
                <path d="M12 2a3 3 0 0 0-3 3v7a3 3 0 0 0 6 0V5a3 3 0 0 0-3-3z" />
                <path d="M19 10v2a7 7 0 0 1-14 0v-2M12 19v3" />
              </svg>
            </div>
            <h2 className="mt-4 mb-1.5 font-serif text-[22px] font-semibold text-ink">
              Recording Consent
            </h2>
            <p className="m-0 text-[13.5px] leading-relaxed text-ink-muted">
              Ensure all participants consent to being recorded
            </p>
            <div className="mt-6 grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => setConsentOpen(false)}
                className="h-10 cursor-pointer rounded-full border border-hairline bg-paper text-[13px] font-semibold text-ink hover:bg-mist"
              >
                No
              </button>
              <button
                type="button"
                onClick={() => void startLiveLecture()}
                className="h-10 cursor-pointer rounded-full bg-[#141414] text-[13px] font-semibold text-white hover:opacity-90"
              >
                Yes, record now
              </button>
            </div>
          </div>
        </div>
      ) : null}

      {/* Add YouTube Lecture Modal */}
      {addModalOpen ? (
        <div
          role="dialog"
          aria-modal="true"
          onClick={(e) => {
            if (e.target === e.currentTarget) setAddModalOpen(false);
          }}
          className="fixed inset-0 z-[130] flex items-end justify-center bg-[#211B18]/45 p-4 backdrop-blur-[2px] sm:items-center"
        >
          <form
            onSubmit={handleAdd}
            className="animate-slide-up w-full max-w-[480px] space-y-4 rounded-[24px] border border-hairline bg-card p-6 shadow-2xl"
          >
            <div className="flex items-center justify-between border-b border-hairline pb-3">
              <h2 className="m-0 font-serif text-[22px] font-medium text-ink">
                Add YouTube Lecture
              </h2>
              <button
                type="button"
                onClick={() => setAddModalOpen(false)}
                className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-full border border-hairline bg-paper text-ink"
              >
                ✕
              </button>
            </div>

            {data.courses.length > 0 ? (
              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-[12px] font-medium text-ink">
                    Save Inside Study Set
                  </label>
                  <CustomSelect
                    ariaLabel="Save Inside Study Set"
                    variant="paper"
                    buttonClassName="min-h-[40px]"
                    value={selectedCourseId}
                    onChange={(val) => {
                      setSelectedCourseId(val);
                      setSelectedFolderId("");
                    }}
                    options={data.courses.map((c) => ({ value: c.id, label: c.title }))}
                  />
                </div>

                <div>
                  <label className="mb-1 block text-[12px] font-medium text-ink">
                    Folder (optional)
                  </label>
                  <CustomSelect
                    ariaLabel="Lecture Folder"
                    variant="paper"
                    buttonClassName="min-h-[40px]"
                    value={selectedFolderId}
                    onChange={(val) => setSelectedFolderId(val)}
                    options={[
                      { value: "", label: "Root of Study Set" },
                      ...modalFolders.map((f) => ({ value: f.id, label: f.name })),
                    ]}
                  />
                </div>
              </div>
            ) : null}

            <div>
              <label htmlFor="lec-title" className="mb-1 block text-[12px] font-medium text-ink">
                Lecture Title
              </label>
              <input
                id="lec-title"
                type="text"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g. Trigonometry Graphs Part 1"
                className="min-h-[40px] w-full rounded-xl border border-hairline bg-paper px-3.5 text-[14px] text-ink focus:border-teal focus:outline-none"
              />
            </div>

            <div>
              <label htmlFor="lec-url" className="mb-1 block text-[12px] font-medium text-ink">
                YouTube Video URL
              </label>
              <input
                id="lec-url"
                type="url"
                required
                value={youtubeUrl}
                onChange={(e) => setYoutubeUrl(e.target.value)}
                placeholder="https://www.youtube.com/watch?v=..."
                className="min-h-[40px] w-full rounded-xl border border-hairline bg-paper px-3.5 text-[14px] text-ink focus:border-teal focus:outline-none"
              />
            </div>

            <div>
              <label htmlFor="lec-notes" className="mb-1 block text-[12px] font-medium text-ink">
                Lecture Notes (optional)
              </label>
              <input
                id="lec-notes"
                type="text"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Key timestamps or takeaways..."
                className="min-h-[40px] w-full rounded-xl border border-hairline bg-paper px-3.5 text-[14px] text-ink focus:border-teal focus:outline-none"
              />
            </div>

            {errorMsg ? (
              <p role="alert" className="m-0 text-[13px] font-medium text-ink">
                {errorMsg}
              </p>
            ) : null}

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setAddModalOpen(false)}
                className="h-9 cursor-pointer rounded-full border border-hairline bg-paper px-4 text-[13px]"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={saving}
                className="h-9 cursor-pointer rounded-full bg-[#141414] px-5 text-[13px] font-semibold text-white"
              >
                {saving ? "Saving..." : "Save Lecture"}
              </button>
            </div>
          </form>
        </div>
      ) : null}
    </AppShell>
  );
}
