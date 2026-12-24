import { useEffect, useState } from "react";
import { AppShell } from "@/components/layout/app-shell";
import { CustomSelect } from "@/components/shared/custom-select";
import { MarkdownProse } from "@/components/shared/markdown-prose";
import { createClient } from "@/lib/supabase/client";

const HISTORY_KEY = "sl_graded_essays_v1";

function loadHistory() {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(HISTORY_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

function quickLocalScore(text) {
  const words = text.trim().split(/\s+/).filter(Boolean).length;
  const sentences = text.split(/[.!?]+/).filter((s) => s.trim().length > 0).length;
  const avgLen = sentences > 0 ? Math.round(words / sentences) : 0;
  const paragraphs = text.split(/\n\s*\n/).filter((p) => p.trim().length > 0).length;
  const score = Math.min(96, Math.max(58, 62 + Math.min(20, Math.floor(words / 25)) + (paragraphs >= 3 ? 10 : 4) + (avgLen >= 10 && avgLen <= 24 ? 6 : 0)));
  return {
    score,
    words,
    sentences,
    paragraphs,
    feedback: `### Quick Rubric Review (${score}/100)\n\n- **Word Count:** ${words} words across ${paragraphs} paragraph(s) (${sentences} sentences, ~${avgLen} words/sentence).\n- **Structure:** ${paragraphs >= 3 ? "Good multi-paragraph flow with room to sharpen topic sentences." : "Consider splitting into Introduction, Body paragraphs, and Conclusion."}\n- **Next Step:** Strengthen your thesis statement with one concrete example or citation per body paragraph.`,
  };
}

export function EssayGraderStudio({ data }) {
  const [title, setTitle] = useState("");
  const [essay, setEssay] = useState("");
  const [level, setLevel] = useState("University");
  const [focus, setFocus] = useState("Clarity, Structure & Evidence");
  const [grading, setGrading] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");
  const [result, setResult] = useState(null);
  const [history, setHistory] = useState(loadHistory);

  useEffect(() => {
    let cancelled = false;
    async function loadFromCloud() {
      const supabase = createClient();
      if (!supabase) return;
      const { data: rows, error } = await supabase
        .from("graded_essays")
        .select("id, title, level, focus, score, words, feedback, created_at")
        .order("created_at", { ascending: false })
        .limit(20);
      if (cancelled || error || !rows || rows.length === 0) return;
      const mapped = rows.map((r) => ({
        id: r.id,
        title: r.title,
        level: r.level,
        focus: r.focus,
        score: r.score,
        words: r.words,
        feedback: r.feedback,
        createdAt: new Date(r.created_at).toLocaleDateString("en-US", { month: "short", day: "numeric" }),
      }));
      setHistory(mapped);
      try {
        window.localStorage.setItem(HISTORY_KEY, JSON.stringify(mapped.slice(0, 12)));
      } catch {
        // ignore
      }
    }
    void loadFromCloud();
    return () => {
      cancelled = true;
    };
  }, []);

  function saveHistory(next) {
    setHistory(next);
    try {
      window.localStorage.setItem(HISTORY_KEY, JSON.stringify(next.slice(0, 12)));
    } catch {
      // ignore storage errors
    }
  }

  async function handleFileUpload(e) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    if (!/\.(txt|md)$/i.test(file.name)) {
      setErrorMsg("Upload a .txt or .md draft, or paste your essay below.");
      return;
    }
    const text = await file.text();
    setTitle((prev) => prev || file.name.replace(/\.(txt|md)$/i, ""));
    setEssay(text.slice(0, 20000));
    setErrorMsg("");
  }

  async function handleGrade(e) {
    e.preventDefault();
    if (essay.trim().length < 25) {
      setErrorMsg("Paste at least a short paragraph (25+ characters) to grade.");
      return;
    }
    setErrorMsg("");
    setGrading(true);
    const local = quickLocalScore(essay);
    let feedbackText = local.feedback;
    let finalScore = local.score;

    try {
      const res = await fetch("/api/neon", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          message: `You are an expert ${level} essay grader focusing on ${focus}. Grade the following draft titled "${title || "Untitled Assignment"}" out of 100. Return a crisp Markdown review with: **Estimated Score (X/100)**, **Strengths (3 bullets)**, **Areas to Improve (3 bullets)**, and **One Rewritten Strongest Sentence**.\n\nDraft:\n${essay.slice(0, 6000)}`,
          mode: "chat",
          sideMode: false,
          history: [],
        }),
      });
      if (res.ok) {
        const payload = await res.json();
        if (payload?.reply) {
          feedbackText = payload.reply;
          const match = payload.reply.match(/\b([5-9][0-9]|100)\s*\/\s*100\b/);
          if (match) finalScore = Number(match[1]);
        }
      }
    } catch {
      // Keep clean local rubric fallback
    } finally {
      const entry = {
        id: `gr-${Date.now()}`,
        title: title.trim() || "Untitled Assignment",
        level,
        focus,
        score: finalScore,
        words: local.words,
        feedback: feedbackText,
        createdAt: new Date().toLocaleDateString("en-US", { month: "short", day: "numeric" }),
      };
      setResult(entry);
      saveHistory([entry, ...history]);
      const supabase = createClient();
      if (supabase && data.profile?.id) {
        void supabase
          .from("graded_essays")
          .insert({
            user_id: data.profile.id,
            title: entry.title,
            level: entry.level,
            focus: entry.focus,
            score: entry.score,
            words: entry.words,
            feedback: entry.feedback,
          })
          .select("id")
          .single()
          .then(({ data: inserted }) => {
            if (inserted?.id) {
              setHistory((prev) => prev.map((it) => (it.id === entry.id ? { ...it, id: inserted.id } : it)));
            }
          });
      }
      setGrading(false);
    }
  }

  return (
    <AppShell
      activeRoute="grader"
      profile={data.profile}
      courses={data.courses}
      folders={data.folders}
      documents={data.documents}
      videos={data.videos}
      activities={data.activities}
      chatSessions={data.chatSessions}
    >
      <div className="mx-auto flex h-full w-full max-w-[1080px] flex-col gap-6 overflow-y-auto px-5 py-7 sm:px-8">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="m-0 text-[12px] font-semibold uppercase tracking-[0.08em] text-ink-subtle">
              Writing feedback
            </p>
            <h1 className="m-0 mt-1 font-serif text-[32px] font-medium tracking-[-0.02em] text-ink">
              Assignment <em className="font-normal italic">Grader</em>
            </h1>
            <p className="m-0 mt-1 text-[14px] text-ink-muted">
              Paste your draft or upload a `.txt`/`.md` file for instant rubric feedback and a score out of 100.
            </p>
          </div>
          <label className="inline-flex h-10 cursor-pointer items-center rounded-full border border-hairline bg-card px-4 text-[13px] font-medium text-ink transition-colors hover:bg-[#DFF8C8]">
            + Upload Draft (.txt/.md)
            <input type="file" accept=".txt,.md" onChange={(e) => void handleFileUpload(e)} className="hidden" />
          </label>
        </div>

        <div className="grid gap-6 lg:grid-cols-12">
          <form onSubmit={handleGrade} className="space-y-4 rounded-3xl border border-hairline bg-card p-6 lg:col-span-7">
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Assignment title (e.g. Macroeconomics Essay #2)"
              className="h-11 w-full rounded-xl border border-hairline bg-paper px-3.5 text-[14px] text-ink placeholder:text-ink-subtle focus:border-teal focus:outline-none"
            />
            <div className="grid gap-3 sm:grid-cols-2">
              <CustomSelect
                ariaLabel="Academic level"
                variant="paper"
                buttonClassName="h-10 rounded-xl"
                value={level}
                onChange={setLevel}
                options={[
                  { value: "High School", label: "High School" },
                  { value: "University", label: "University" },
                  { value: "Graduate / Research", label: "Graduate / Research" },
                ]}
              />
              <CustomSelect
                ariaLabel="Grading focus"
                variant="paper"
                buttonClassName="h-10 rounded-xl"
                value={focus}
                onChange={setFocus}
                options={[
                  { value: "Clarity, Structure & Evidence", label: "Clarity, Structure & Evidence" },
                  { value: "Grammar & Academic Tone", label: "Grammar & Academic Tone" },
                  { value: "Thesis & Argument Depth", label: "Thesis & Argument Depth" },
                  { value: "Exam Rubric Strict Grading", label: "Exam Rubric Strict Grading" },
                ]}
              />
            </div>
            <textarea
              rows={10}
              value={essay}
              onChange={(e) => setEssay(e.target.value)}
              placeholder="Paste your essay or assignment draft here..."
              className="w-full rounded-2xl border border-hairline bg-paper p-4 text-[14px] leading-[1.6] text-ink placeholder:text-ink-subtle focus:border-teal focus:outline-none"
            />
            {errorMsg ? <p className="m-0 text-[13px] font-medium text-red-700">{errorMsg}</p> : null}
            <div className="flex items-center justify-between gap-3">
              <span className="text-[12px] text-ink-muted tabular-nums">
                {essay.trim() ? essay.trim().split(/\s+/).length : 0} words
              </span>
              <button
                type="submit"
                disabled={grading}
                className="inline-flex h-11 cursor-pointer items-center rounded-full bg-ink px-6 text-[14px] font-semibold text-paper transition-transform hover:-translate-y-0.5 disabled:opacity-50"
              >
                {grading ? "Grading..." : "Grade Assignment →"}
              </button>
            </div>
          </form>

          <div className="space-y-4 lg:col-span-5">
            {result ? (
              <div className="animate-finn-msg rounded-3xl border border-black/10 bg-[#DFF8C8] p-6 text-[#141414]">
                <div className="flex items-baseline justify-between gap-2 border-b border-black/10 pb-3">
                  <div>
                    <p className="m-0 text-[11.5px] font-semibold uppercase tracking-[0.06em] text-[#141414]/65">
                      {result.level} · {result.words} words
                    </p>
                    <h2 className="m-0 mt-0.5 font-serif text-[22px] font-medium">{result.title}</h2>
                  </div>
                  <span className="font-serif text-[40px] font-medium leading-none tabular-nums">
                    {result.score}
                  </span>
                </div>
                <div className="mt-4 max-h-[380px] overflow-y-auto text-[13.5px]">
                  <MarkdownProse content={result.feedback} />
                </div>
              </div>
            ) : (
              <div className="rounded-3xl border border-dashed border-hairline bg-card p-8 text-center">
                <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-[#DFF8C8] text-[20px] text-[#141414]">
                  A+
                </span>
                <p className="m-0 mt-3 font-serif text-[20px] text-ink">No assignment graded yet</p>
                <p className="m-0 mt-1.5 text-[13px] text-ink-muted">
                  Submit a draft on the left to get an estimated score, strengths, and concrete revisions.
                </p>
              </div>
            )}

            {history.length > 0 ? (
              <div className="rounded-3xl border border-hairline bg-card p-5">
                <p className="m-0 mb-3 text-[12px] font-semibold uppercase tracking-[0.06em] text-ink-subtle">
                  Recent Reviews
                </p>
                <div className="space-y-2">
                  {history.slice(0, 5).map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => setResult(item)}
                      className="flex w-full cursor-pointer items-center justify-between gap-2 rounded-xl border border-hairline bg-paper px-3.5 py-2.5 text-left transition-colors hover:bg-mist"
                    >
                      <div className="min-w-0">
                        <p className="m-0 truncate text-[13px] font-semibold text-ink">{item.title}</p>
                        <p className="m-0 text-[11px] text-ink-muted">{item.createdAt} · {item.words} words</p>
                      </div>
                      <span className="shrink-0 rounded-full bg-[#DFF8C8] px-2.5 py-0.5 text-[12px] font-bold text-[#141414] tabular-nums">
                        {item.score}/100
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            ) : null}
          </div>
        </div>
      </div>
    </AppShell>
  );
}
