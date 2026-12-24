import { useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { AppShell } from "@/components/layout/app-shell";
import { NenoLogo } from "@/components/dashboard/neno-logo";
import { CustomSelect } from "@/components/shared/custom-select";

const STORAGE_KEY = "sl_tutor_me_sessions_v1";

function loadSessions() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function saveSessions(list) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(list));
  } catch {
    // ignore quota errors
  }
}

const SESSION_MODES = [
  { id: "voice", label: "Voice + Chat 1:1", badge: "bg-[#BFEEF7] text-[#141414]" },
  { id: "whiteboard", label: "Step-by-Step Walkthrough", badge: "bg-[#EFD9FB] text-[#141414]" },
  { id: "drill", label: "Exam Prep Drill", badge: "bg-[#FCF08E] text-[#141414]" },
];

export function TutorMeStudio({ data }) {
  const navigate = useNavigate();
  const [sessions, setSessions] = useState(loadSessions);
  const [selectedCourseId, setSelectedCourseId] = useState("all");
  const [viewMode, setViewMode] = useState("grid");
  const [query, setQuery] = useState("");
  const [createOpen, setCreateOpen] = useState(false);
  const [newTopic, setNewTopic] = useState("");
  const [newCourseId, setNewCourseId] = useState(data.courses[0]?.id || "");
  const [newMode, setNewMode] = useState("voice");

  const courseMap = useMemo(() => {
    const map = new Map();
    data.courses.forEach((c) => map.set(c.id, c));
    return map;
  }, [data.courses]);

  const filteredSessions = useMemo(() => {
    const q = query.trim().toLowerCase();
    return sessions.filter((s) => {
      if (selectedCourseId !== "all" && s.courseId !== selectedCourseId) return false;
      if (!q) return true;
      const courseTitle = courseMap.get(s.courseId)?.title?.toLowerCase() || "";
      return (
        s.topic.toLowerCase().includes(q) ||
        s.modeLabel.toLowerCase().includes(q) ||
        courseTitle.includes(q)
      );
    });
  }, [sessions, selectedCourseId, query, courseMap]);

  function handleCreateSession(e) {
    e.preventDefault();
    const topic = newTopic.trim() || "Guided 1:1 Concept Review";
    const modeObj = SESSION_MODES.find((m) => m.id === newMode) || SESSION_MODES[0];
    const courseId = newCourseId || data.courses[0]?.id || "";
    const created = {
      id: `tm-${Date.now()}`,
      topic,
      courseId,
      mode: modeObj.id,
      modeLabel: modeObj.label,
      badgeClass: modeObj.badge,
      createdAt: new Date().toISOString(),
    };
    const next = [created, ...sessions];
    setSessions(next);
    saveSessions(next);
    setNewTopic("");
    setCreateOpen(false);
    navigate(`/neno?prompt=${encodeURIComponent(`Start a 1:1 ${modeObj.label} tutoring session on: ${topic}`)}`);
  }

  function handleLaunchSession(session) {
    navigate(
      `/neno?prompt=${encodeURIComponent(`Resume my 1:1 ${session.modeLabel} tutoring session on: ${session.topic}`)}`,
    );
  }

  function handleDeleteSession(id) {
    const next = sessions.filter((s) => s.id !== id);
    setSessions(next);
    saveSessions(next);
  }

  return (
    <AppShell
      activeRoute="tutor-me"
      profile={data.profile}
      courses={data.courses}
      folders={data.folders}
      documents={data.documents}
      videos={data.videos}
      activities={data.activities}
      chatSessions={data.chatSessions}
    >
      <div className="mx-auto max-w-[1040px] px-5 py-7 sm:px-8">
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3.5">
            <NenoLogo size={46} mood="happy" />
            <div>
              <h1 className="m-0 font-serif text-[28px] font-semibold tracking-[-0.02em] text-ink">
                Tutor Me
              </h1>
              <p className="mt-0.5 mb-0 text-[13.5px] text-ink-muted">
                1:1 personalized tutoring with your course materials
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setCreateOpen(true)}
            className="inline-flex h-10 cursor-pointer items-center gap-2 rounded-full bg-[#141414] px-5 text-[13px] font-semibold text-white transition-all hover:-translate-y-0.5 hover:opacity-92"
          >
            <span>+ New Session</span>
          </button>
        </div>

        {/* Plan / Feature Banner */}
        <div className="mt-5 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-hairline bg-mist/70 px-5 py-3.5">
          <div className="flex items-center gap-2.5 text-[13.5px] text-ink">
            <span className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-[#EFD9FB] text-[12px]">
              ✨
            </span>
            <span>
              {data.profile.planTier === "plus"
                ? "Unlimited 1:1 Tutor Me sessions with Finn AI are active on your plan."
                : "Tutor Me unlocks unlimited 1:1 voice & whiteboard tutoring with Premium or Max."}
            </span>
          </div>
          {data.profile.planTier !== "plus" ? (
            <button
              type="button"
              onClick={() => navigate("/profile?tab=subscription")}
              className="inline-flex h-8 cursor-pointer items-center rounded-full bg-[#EFD9FB] px-4 text-[12.5px] font-semibold text-[#141414] transition-opacity hover:opacity-90"
            >
              Upgrade
            </button>
          ) : null}
        </div>

        {/* Filter Toolbar */}
        <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2.5">
            <div className="w-[210px]">
              <CustomSelect
                ariaLabel="Filter by study set"
                variant="paper"
                buttonClassName="h-9 rounded-xl text-[13px]"
                value={selectedCourseId}
                onChange={setSelectedCourseId}
                options={[
                  { value: "all", label: "All Study Sets" },
                  ...data.courses.map((c) => ({ value: c.id, label: c.title })),
                ]}
              />
            </div>

            <div className="inline-flex items-center rounded-xl border border-hairline bg-paper p-0.5">
              <button
                type="button"
                onClick={() => setViewMode("grid")}
                className={`cursor-pointer rounded-lg px-3 py-1.5 text-[12px] font-semibold transition-colors ${
                  viewMode === "grid"
                    ? "bg-[#141414] text-white"
                    : "bg-transparent text-ink-muted hover:text-ink"
                }`}
              >
                Grid View
              </button>
              <button
                type="button"
                onClick={() => setViewMode("list")}
                className={`cursor-pointer rounded-lg px-3 py-1.5 text-[12px] font-semibold transition-colors ${
                  viewMode === "list"
                    ? "bg-[#141414] text-white"
                    : "bg-transparent text-ink-muted hover:text-ink"
                }`}
              >
                List View
              </button>
            </div>
          </div>

          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search..."
            className="h-9 w-full rounded-xl border border-hairline bg-paper px-3.5 text-[13px] text-ink outline-none focus:border-ink sm:w-[230px]"
          />
        </div>

        {/* Empty State or Sessions */}
        {filteredSessions.length === 0 ? (
          <div className="mt-6 flex flex-col items-center justify-center rounded-[24px] border border-hairline bg-card px-6 py-14 text-center">
            <NenoLogo size={76} mood="calm" />
            <h2 className="mt-4 mb-1 font-serif text-[22px] font-semibold text-ink">
              No sessions yet
            </h2>
            <p className="m-0 max-w-[380px] text-[13.5px] leading-relaxed text-ink-muted">
              Start a 1:1 tutoring session with Finn using your course materials.
            </p>
            <button
              type="button"
              onClick={() => setCreateOpen(true)}
              className="mt-5 inline-flex h-10 cursor-pointer items-center rounded-full bg-[#141414] px-5 text-[13px] font-semibold text-white transition-all hover:-translate-y-0.5 hover:opacity-92"
            >
              + New Session
            </button>
          </div>
        ) : (
          <div
            className={
              viewMode === "grid"
                ? "mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3"
                : "mt-6 space-y-2.5"
            }
          >
            {filteredSessions.map((session) => {
              const courseTitle = courseMap.get(session.courseId)?.title || "General Study Set";
              return (
                <div
                  key={session.id}
                  className={`rounded-2xl border border-hairline bg-card p-4 transition-all hover:border-ink/25 hover:shadow-sm ${
                    viewMode === "list" ? "flex flex-wrap items-center justify-between gap-3" : ""
                  }`}
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <span className={`rounded-full px-2.5 py-0.5 text-[10.5px] font-semibold ${session.badgeClass}`}>
                        {session.modeLabel}
                      </span>
                      <span className="truncate text-[11.5px] text-ink-muted">
                        {courseTitle}
                      </span>
                    </div>
                    <h3 className="mt-2 mb-1 truncate text-[15px] font-semibold text-ink">
                      {session.topic}
                    </h3>
                    <p className="m-0 text-[11.5px] text-ink-subtle">
                      Created {new Date(session.createdAt).toLocaleDateString()}
                    </p>
                  </div>

                  <div className={`flex items-center gap-2 ${viewMode === "grid" ? "mt-4" : ""}`}>
                    <button
                      type="button"
                      onClick={() => handleLaunchSession(session)}
                      className="inline-flex h-8 cursor-pointer items-center rounded-full bg-[#141414] px-3.5 text-[12px] font-semibold text-white hover:opacity-90"
                    >
                      Resume 1:1 →
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDeleteSession(session.id)}
                      aria-label={`Delete ${session.topic}`}
                      className="inline-flex h-8 cursor-pointer items-center rounded-full border border-hairline bg-paper px-3 text-[12px] text-ink-muted hover:text-ink"
                    >
                      Remove
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* + New Session Modal */}
      {createOpen ? (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Start Tutor Me Session"
          onClick={(e) => {
            if (e.target === e.currentTarget) setCreateOpen(false);
          }}
          className="fixed inset-0 z-[130] flex items-end justify-center bg-black/50 p-4 backdrop-blur-[2px] sm:items-center"
        >
          <form
            onSubmit={handleCreateSession}
            className="animate-slide-up w-full max-w-[460px] rounded-[24px] border border-hairline bg-card p-6 text-ink shadow-2xl"
          >
            <div className="flex items-start justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <NenoLogo size={36} mood="happy" />
                <div>
                  <h2 className="m-0 font-serif text-[20px] font-semibold text-ink">
                    New Tutor Me Session
                  </h2>
                  <p className="m-0 text-[12.5px] text-ink-muted">
                    Start a 1:1 session with Finn AI
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setCreateOpen(false)}
                className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-full border border-hairline bg-paper text-ink-muted hover:text-ink"
              >
                ✕
              </button>
            </div>

            <div className="mt-5 space-y-4">
              <div>
                <label className="mb-1.5 block text-[12px] font-semibold text-ink">
                  What do you want to work on?
                </label>
                <input
                  type="text"
                  value={newTopic}
                  onChange={(e) => setNewTopic(e.target.value)}
                  placeholder="e.g. Recursion & Trees midterm prep"
                  className="h-10 w-full rounded-xl border border-hairline bg-paper px-3.5 text-[13.5px] text-ink outline-none focus:border-ink"
                />
              </div>

              {data.courses.length > 0 ? (
                <div>
                  <label className="mb-1.5 block text-[12px] font-semibold text-ink">
                    Study Set
                  </label>
                  <CustomSelect
                    ariaLabel="Study set"
                    variant="paper"
                    buttonClassName="h-10 rounded-xl text-[13px]"
                    value={newCourseId}
                    onChange={setNewCourseId}
                    options={data.courses.map((c) => ({ value: c.id, label: c.title }))}
                  />
                </div>
              ) : null}

              <div>
                <label className="mb-1.5 block text-[12px] font-semibold text-ink">
                  Tutoring Mode
                </label>
                <div className="grid gap-2 sm:grid-cols-3">
                  {SESSION_MODES.map((m) => (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => setNewMode(m.id)}
                      className={`cursor-pointer rounded-xl border px-3 py-2 text-left text-[12px] font-semibold transition-all ${
                        newMode === m.id
                          ? "border-[#141414] bg-[#FAF8F4] text-[#141414] shadow-xs"
                          : "border-hairline bg-paper text-ink-muted hover:text-ink"
                      }`}
                    >
                      {m.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div className="mt-6 flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setCreateOpen(false)}
                className="h-9 cursor-pointer rounded-full border border-hairline bg-paper px-4 text-[12.5px] font-medium text-ink hover:bg-mist"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="h-9 cursor-pointer rounded-full bg-[#141414] px-5 text-[12.5px] font-semibold text-white hover:opacity-90"
              >
                Start 1:1 Session →
              </button>
            </div>
          </form>
        </div>
      ) : null}
    </AppShell>
  );
}
