import { useEffect, useRef, useState } from "react";
import { AppShell } from "@/components/layout/app-shell";
import { CustomSelect } from "@/components/shared/custom-select";

const APPS = [
  { id: "gpa", title: "GPA Calculator", tag: "Math & Planning", desc: "Estimate your semester GPA quickly with credit hours.", tint: "bg-[#FCF08E]" },
  { id: "pomodoro", title: "Focus Sprint Lab", tag: "Productivity", desc: "Quick 15 / 25 / 50-minute deep study intervals.", tint: "bg-[#BFEEF7]" },
  { id: "citation", title: "Citation Formatter", tag: "Writing", desc: "Generate clean APA or MLA citations in one click.", tint: "bg-[#EFD9FB]" },
  { id: "feynman", title: "Feynman Check", tag: "Active Recall", desc: "Test if you can explain any concept simply.", tint: "bg-[#DFF8C8]" },
];

const GRADE_POINTS = { "A+": 4.0, A: 4.0, "A-": 3.7, "B+": 3.3, B: 3.0, "B-": 2.7, "C+": 2.3, C: 2.0, D: 1.0, F: 0.0 };

export function MiniAppsStudio({ data }) {
  const [activeApp, setActiveApp] = useState("gpa");
  const panelRef = useRef(null);
  const firstRenderRef = useRef(true);

  useEffect(() => {
    if (firstRenderRef.current) {
      firstRenderRef.current = false;
      return;
    }
    panelRef.current?.scrollIntoView({ behavior: "auto", block: "start" });
  }, [activeApp]);

  function selectApp(id) {
    setActiveApp(id);
  }

  const [rows, setRows] = useState([
    { name: "Calculus", credits: 3, grade: "A" },
    { name: "Physics", credits: 4, grade: "B+" },
  ]);
  const [author, setAuthor] = useState("");
  const [year, setYear] = useState("2026");
  const [sourceTitle, setSourceTitle] = useState("");
  const [citeStyle, setCiteStyle] = useState("APA");
  const [feynmanTopic, setFeynmanTopic] = useState("");
  const [feynmanExplain, setFeynmanExplain] = useState("");

  const totalCredits = rows.reduce((sum, r) => sum + Number(r.credits || 0), 0);
  const totalPoints = rows.reduce((sum, r) => sum + Number(r.credits || 0) * (GRADE_POINTS[r.grade] ?? 0), 0);
  const gpa = totalCredits > 0 ? (totalPoints / totalCredits).toFixed(2) : "0.00";

  const formattedCitation =
    author.trim() || sourceTitle.trim()
      ? citeStyle === "APA"
        ? `${author || "Author"}. (${year || "n.d."}). ${sourceTitle || "Title of work"}.`
        : `${author || "Author"}. "${sourceTitle || "Title of Work"}." ${year || "n.d."}.`
      : "";

  return (
    <AppShell
      activeRoute="mini-apps"
      profile={data.profile}
      courses={data.courses}
      folders={data.folders}
      documents={data.documents}
      videos={data.videos}
      activities={data.activities}
      chatSessions={data.chatSessions}
    >
      <div className="mx-auto flex h-full w-full max-w-[1080px] flex-col gap-6 overflow-y-auto px-5 py-7 sm:px-8">
        <div>
          <p className="m-0 text-[12px] font-semibold uppercase tracking-[0.08em] text-ink-subtle">
            Quick utilities
          </p>
          <h1 className="m-0 mt-1 font-serif text-[32px] font-medium tracking-[-0.02em] text-ink">
            Mini <em className="font-normal italic">Apps</em>
          </h1>
          <p className="m-0 mt-1 text-[14px] text-ink-muted">
            Interactive bite-sized study tools right inside your workspace.
          </p>
        </div>

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {APPS.map((app) => (
            <button
              key={app.id}
              type="button"
              onClick={() => selectApp(app.id)}
              className={`flex cursor-pointer flex-col items-start rounded-3xl border p-5 text-left text-[#141414] transition-all duration-200 hover:-translate-y-1 hover:shadow-[0_14px_26px_rgba(20,20,20,0.08)] ${app.tint} ${activeApp === app.id ? "border-[#141414] ring-2 ring-[#141414]/20" : "border-black/10"}`}
            >
              <span className="rounded-full bg-white/80 px-2.5 py-0.5 text-[11px] font-semibold">
                {app.tag}
              </span>
              <h2 className="m-0 mt-3 font-serif text-[20px] font-medium">{app.title}</h2>
              <p className="m-0 mt-1 text-[12.5px] leading-[1.45] text-[#141414]/75">{app.desc}</p>
            </button>
          ))}
        </div>

        <div ref={panelRef} className="scroll-mt-16 rounded-3xl border border-hairline bg-card p-6 sm:p-7">
          {activeApp === "gpa" ? (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h3 className="m-0 font-serif text-[24px] font-medium text-ink">GPA Calculator</h3>
                <span className="rounded-full bg-[#FCF08E] px-4 py-1.5 font-serif text-[22px] font-medium text-[#141414] tabular-nums">
                  {gpa} GPA
                </span>
              </div>
              <div className="space-y-2.5">
                {rows.map((r, idx) => (
                  <div key={idx} className="grid gap-2 rounded-2xl border border-hairline/70 bg-paper/50 p-2 sm:grid-cols-12 sm:rounded-none sm:border-0 sm:bg-transparent sm:p-0">
                    <input
                      type="text"
                      value={r.name}
                      onChange={(e) => setRows((prev) => prev.map((x, i) => (i === idx ? { ...x, name: e.target.value } : x)))}
                      placeholder="Course name"
                      aria-label="Course name"
                      className="h-10 w-full rounded-xl border border-hairline bg-paper px-3 text-[13px] text-ink sm:col-span-6"
                    />
                    <div className="flex items-center gap-2 sm:col-span-6">
                      <input
                        type="number"
                        min="1"
                        max="6"
                        value={r.credits}
                        onChange={(e) => setRows((prev) => prev.map((x, i) => (i === idx ? { ...x, credits: e.target.value } : x)))}
                        placeholder="Cr"
                        aria-label="Credit hours"
                        className="h-10 w-[4.5rem] shrink-0 rounded-xl border border-hairline bg-paper px-2 text-center text-[13px] text-ink"
                      />
                      <CustomSelect
                        ariaLabel="Course grade"
                        variant="paper"
                        className="min-w-0 flex-1"
                        buttonClassName="h-10 rounded-xl"
                        value={r.grade}
                        onChange={(val) => setRows((prev) => prev.map((x, i) => (i === idx ? { ...x, grade: val } : x)))}
                        options={Object.keys(GRADE_POINTS).map((g) => ({ value: g, label: g }))}
                      />
                      <button
                        type="button"
                        onClick={() => setRows((prev) => prev.filter((_, i) => i !== idx))}
                        aria-label="Remove course"
                        className="h-10 w-10 shrink-0 cursor-pointer rounded-xl border border-hairline bg-paper text-[15px] text-ink-muted hover:bg-alert hover:text-red-700"
                      >
                        ×
                      </button>
                    </div>
                  </div>
                ))}
              </div>
              <button
                type="button"
                onClick={() => setRows((prev) => [...prev, { name: "", credits: 3, grade: "A" }])}
                className="h-9 cursor-pointer rounded-full border border-hairline bg-paper px-4 text-[13px] font-medium text-ink hover:bg-mist"
              >
                + Add Course
              </button>
            </div>
          ) : activeApp === "citation" ? (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="m-0 font-serif text-[24px] font-medium text-ink">Citation Formatter</h3>
                <div className="flex gap-1.5">
                  {["APA", "MLA"].map((s) => (
                    <button
                      key={s}
                      type="button"
                      onClick={() => setCiteStyle(s)}
                      className={`h-8 cursor-pointer rounded-full px-4 text-[12px] font-semibold ${citeStyle === s ? "bg-ink text-paper" : "bg-paper text-ink-muted"}`}
                    >
                      {s}
                    </button>
                  ))}
                </div>
              </div>
              <div className="grid gap-3 sm:grid-cols-3">
                <input type="text" value={author} onChange={(e) => setAuthor(e.target.value)} placeholder="Author (Last, F.)" className="h-10 rounded-xl border border-hairline bg-paper px-3 text-[13px] text-ink" />
                <input type="text" value={year} onChange={(e) => setYear(e.target.value)} placeholder="Year" className="h-10 rounded-xl border border-hairline bg-paper px-3 text-[13px] text-ink" />
                <input type="text" value={sourceTitle} onChange={(e) => setSourceTitle(e.target.value)} placeholder="Book / Article title" className="h-10 rounded-xl border border-hairline bg-paper px-3 text-[13px] text-ink" />
              </div>
              {formattedCitation ? (
                <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-[#EFD9FB] p-4 text-[14px] text-[#141414]">
                  <span>{formattedCitation}</span>
                  <button
                    type="button"
                    onClick={() => void navigator.clipboard?.writeText(formattedCitation)}
                    className="h-8 cursor-pointer rounded-full bg-[#141414] px-4 text-[12px] font-semibold text-white"
                  >
                    Copy
                  </button>
                </div>
              ) : null}
            </div>
          ) : activeApp === "feynman" ? (
            <div className="space-y-4">
              <h3 className="m-0 font-serif text-[24px] font-medium text-ink">Feynman Active Recall Check</h3>
              <input
                type="text"
                value={feynmanTopic}
                onChange={(e) => setFeynmanTopic(e.target.value)}
                placeholder="Topic you are testing yourself on..."
                className="h-10 w-full rounded-xl border border-hairline bg-paper px-3.5 text-[14px] text-ink"
              />
              <textarea
                rows={4}
                value={feynmanExplain}
                onChange={(e) => setFeynmanExplain(e.target.value)}
                placeholder="Explain it as simply as if teaching a 12-year-old..."
                className="w-full rounded-xl border border-hairline bg-paper p-3.5 text-[14px] text-ink"
              />
              <p className="m-0 text-[13px] text-ink-muted">
                {feynmanExplain.trim().length >= 40
                  ? "Great — now ask Finn AI to spot any gaps or missing steps in your explanation!"
                  : "Write at least 2–3 sentences in plain words without looking at your notes."}
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              <h3 className="m-0 font-serif text-[24px] font-medium text-ink">Focus Sprint Lab</h3>
              <p className="m-0 text-[14px] text-ink-muted">
                Use the butter-yellow <strong>Study Timer</strong> in the top-right bar anytime to run <strong>10m / 25m / 50m</strong> deep work blocks with a soft completion chime.
              </p>
            </div>
          )}
        </div>
      </div>
    </AppShell>
  );
}
