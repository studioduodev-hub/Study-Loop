import Link from "@/lib/navigation";
import { useEffect, useMemo, useState } from "react";
import { AppShell } from "@/components/layout/app-shell";
import { CustomSelect } from "@/components/shared/custom-select";
import { createClient } from "@/lib/supabase/client";

const STORAGE_KEY = "sl_highlights_v1";

const COLORS = [
  { id: "yellow", label: "Key Idea", cls: "bg-[#FCF08E] border-black/10 text-[#141414]" },
  { id: "mint", label: "Definition", cls: "bg-[#DFF8C8] border-black/10 text-[#141414]" },
  { id: "sky", label: "Exam Hint", cls: "bg-[#BFEEF7] border-black/10 text-[#141414]" },
  { id: "lilac", label: "Review Later", cls: "bg-[#EFD9FB] border-black/10 text-[#141414]" },
];

const SAMPLE_HIGHLIGHTS = [
  {
    id: "sample-1",
    color: "yellow",
    text: "Active recall beats passive re-reading because retrieving an idea strengthens the memory trace each time.",
    source: "Study Loop Starter Guide",
    courseId: "",
    createdAt: "Starter note",
  },
  {
    id: "sample-2",
    color: "sky",
    text: "Always summarize each chapter into 3 exam-style questions before moving to the next unit.",
    source: "Exam Strategy Notes",
    courseId: "",
    createdAt: "Starter note",
  },
];

function loadHighlights() {
  if (typeof window === "undefined") return SAMPLE_HIGHLIGHTS;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return SAMPLE_HIGHLIGHTS;
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) && parsed.length > 0 ? parsed : SAMPLE_HIGHLIGHTS;
  } catch {
    return SAMPLE_HIGHLIGHTS;
  }
}

export function HighlightsStudio({ data }) {
  const [items, setItems] = useState(loadHighlights);
  const [filterColor, setFilterColor] = useState("all");
  const [search, setSearch] = useState("");
  const [showAdd, setShowAdd] = useState(false);
  const [draftText, setDraftText] = useState("");
  const [draftSource, setDraftSource] = useState("");
  const [draftColor, setDraftColor] = useState("yellow");
  const [draftCourseId, setDraftCourseId] = useState(data.courses[0]?.id || "");
  const [syncLabel, setSyncLabel] = useState("Cloud");

  useEffect(() => {
    let cancelled = false;
    async function loadFromCloud() {
      const supabase = createClient();
      if (!supabase) return;
      const { data: rows, error } = await supabase
        .from("highlights")
        .select("id, color, text, source, course_id, created_at")
        .order("created_at", { ascending: false })
        .limit(100);
      if (cancelled || error || !rows) return;
      if (rows.length > 0) {
        const mapped = rows.map((r) => ({
          id: r.id,
          color: r.color,
          text: r.text,
          source: r.source,
          courseId: r.course_id || "",
          createdAt: new Date(r.created_at).toLocaleDateString("en-US", { month: "short", day: "numeric" }),
        }));
        setItems(mapped);
        try {
          window.localStorage.setItem(STORAGE_KEY, JSON.stringify(mapped));
        } catch {
          // ignore
        }
      }
      setSyncLabel("Synced");
    }
    void loadFromCloud();
    return () => {
      cancelled = true;
    };
  }, []);

  function persist(next) {
    setItems(next);
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    } catch {
      // ignore storage errors
    }
  }

  async function handleAdd(e) {
    e.preventDefault();
    const clean = draftText.trim();
    if (!clean) return;
    const tempId = `hl-${Date.now()}`;
    const sourceLabel = draftSource.trim() || "Personal note";
    const nextItem = {
      id: tempId,
      color: draftColor,
      text: clean,
      source: sourceLabel,
      courseId: draftCourseId,
      createdAt: new Date().toLocaleDateString("en-US", { month: "short", day: "numeric" }),
    };
    persist([nextItem, ...items]);
    setDraftText("");
    setDraftSource("");
    setShowAdd(false);

    const supabase = createClient();
    if (supabase && data.profile?.id) {
      const { data: inserted } = await supabase
        .from("highlights")
        .insert({
          user_id: data.profile.id,
          course_id: draftCourseId || null,
          color: draftColor,
          text: clean,
          source: sourceLabel,
        })
        .select("id")
        .single();
      if (inserted?.id) {
        setItems((prev) => prev.map((it) => (it.id === tempId ? { ...it, id: inserted.id } : it)));
        setSyncLabel("Synced");
      }
    }
  }

  async function handleDelete(id) {
    persist(items.filter((i) => i.id !== id));
    const supabase = createClient();
    if (supabase && !String(id).startsWith("hl-") && !String(id).startsWith("sample-")) {
      await supabase.from("highlights").delete().eq("id", id);
    }
  }

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return items.filter((item) => {
      if (filterColor !== "all" && item.color !== filterColor) return false;
      if (!q) return true;
      return item.text.toLowerCase().includes(q) || item.source.toLowerCase().includes(q);
    });
  }, [items, filterColor, search]);

  return (
    <AppShell
      activeRoute="highlights"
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
              Saved excerpts · {syncLabel}
            </p>
            <h1 className="m-0 mt-1 font-serif text-[32px] font-medium tracking-[-0.02em] text-ink">
              Your <em className="font-normal italic">Highlights</em>
            </h1>
            <p className="m-0 mt-1 text-[14px] text-ink-muted">
              Color-code key ideas, definitions, and exam hints in one calm review board.
            </p>
          </div>
          <div className="flex w-full items-center gap-2 sm:w-auto">
            <Link
              href="/documents"
              className="inline-flex h-10 flex-1 items-center justify-center rounded-full border border-hairline bg-card px-4 text-[13px] font-medium whitespace-nowrap text-ink no-underline transition-colors hover:bg-mist sm:flex-none"
            >
              View Materials
            </Link>
            <button
              type="button"
              onClick={() => setShowAdd((v) => !v)}
              className="inline-flex h-10 flex-1 cursor-pointer items-center justify-center rounded-full bg-ink px-5 text-[13px] font-medium whitespace-nowrap text-paper transition-transform hover:-translate-y-0.5 active:scale-95 sm:flex-none"
            >
              {showAdd ? "Close" : "+ New Highlight"}
            </button>
          </div>
        </div>

        {showAdd ? (
          <form onSubmit={handleAdd} className="animate-flyout space-y-4 rounded-3xl border border-hairline bg-card p-6 shadow-sm">
            <textarea
              rows={3}
              value={draftText}
              onChange={(e) => setDraftText(e.target.value)}
              placeholder="Paste a key quote, definition, or exam point..."
              className="w-full rounded-xl border border-hairline bg-paper p-3.5 text-[14px] text-ink placeholder:text-ink-subtle focus:border-teal focus:outline-none"
            />
            <div className="grid gap-3 sm:grid-cols-3">
              <input
                type="text"
                value={draftSource}
                onChange={(e) => setDraftSource(e.target.value)}
                placeholder="Source (e.g. Bio Ch. 3, p.14)"
                className="h-10 rounded-xl border border-hairline bg-paper px-3 text-[13px] text-ink placeholder:text-ink-subtle focus:border-teal focus:outline-none"
              />
              <CustomSelect
                ariaLabel="Highlight study set"
                variant="paper"
                buttonClassName="h-10 rounded-xl"
                value={draftCourseId}
                onChange={setDraftCourseId}
                options={[
                  { value: "", label: "All Study Sets" },
                  ...data.courses.map((c) => ({ value: c.id, label: c.title })),
                ]}
              />
              <div className="flex items-center gap-1.5">
                {COLORS.map((c) => (
                  <button
                    key={c.id}
                    type="button"
                    title={c.label}
                    onClick={() => setDraftColor(c.id)}
                    className={`h-8 flex-1 cursor-pointer rounded-full border text-[11px] font-semibold transition-transform hover:scale-105 ${c.cls} ${draftColor === c.id ? "ring-2 ring-[#141414]/40" : ""}`}
                  >
                    {c.label.split(" ")[0]}
                  </button>
                ))}
              </div>
            </div>
            <div className="flex justify-end">
              <button
                type="submit"
                className="inline-flex h-10 cursor-pointer items-center rounded-full bg-ink px-6 text-[13px] font-semibold text-paper hover:opacity-90"
              >
                Save Highlight
              </button>
            </div>
          </form>
        ) : null}

        <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between">
          <div className="-mx-1 flex items-center gap-1.5 overflow-x-auto px-1 pb-1 sm:flex-wrap sm:overflow-visible sm:pb-0">
            <button
              type="button"
              onClick={() => setFilterColor("all")}
              className={`h-8 shrink-0 cursor-pointer rounded-full border px-3.5 text-[12px] font-medium transition-colors ${filterColor === "all" ? "border-ink bg-ink text-paper" : "border-hairline bg-card text-ink-muted hover:text-ink"}`}
            >
              All ({items.length})
            </button>
            {COLORS.map((c) => (
              <button
                key={c.id}
                type="button"
                onClick={() => setFilterColor(c.id)}
                className={`h-8 shrink-0 cursor-pointer rounded-full border px-3.5 text-[12px] font-semibold whitespace-nowrap transition-all hover:-translate-y-0.5 ${c.cls} ${filterColor === c.id ? "ring-2 ring-[#141414]/35" : "opacity-80 hover:opacity-100"}`}
              >
                {c.label}
              </button>
            ))}
          </div>
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search highlights..."
            className="h-9 w-full rounded-full border border-hairline bg-card px-4 text-[13px] text-ink placeholder:text-ink-subtle focus:border-teal focus:outline-none sm:max-w-[240px]"
          />
        </div>

        {filtered.length === 0 ? (
          <div className="rounded-3xl border border-dashed border-hairline bg-card p-12 text-center">
            <p className="m-0 font-serif text-[22px] text-ink">No matching highlights yet</p>
            <p className="m-0 mt-2 text-[14px] text-ink-muted">
              Click “+ New Highlight” to save quotes, definitions, and exam tips.
            </p>
          </div>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {filtered.map((item) => {
              const colorObj = COLORS.find((c) => c.id === item.color) || COLORS[0];
              const setTitle = data.courses.find((c) => c.id === item.courseId)?.title;
              return (
                <article
                  key={item.id}
                  className={`flex flex-col justify-between rounded-3xl border p-5 transition-all duration-200 hover:-translate-y-1 hover:shadow-[0_14px_28px_rgba(20,20,20,0.08)] ${colorObj.cls}`}
                >
                  <div>
                    <div className="mb-3 flex items-center justify-between gap-2">
                      <span className="rounded-full bg-white/75 px-2.5 py-0.5 text-[11px] font-semibold">
                        {colorObj.label}
                      </span>
                      <button
                        type="button"
                        onClick={() => handleDelete(item.id)}
                        aria-label="Delete highlight"
                        className="cursor-pointer rounded-full px-2 py-0.5 text-[12px] text-[#141414]/60 hover:bg-black/10 hover:text-[#141414]"
                      >
                        ×
                      </button>
                    </div>
                    <p className="m-0 font-serif text-[16px] leading-[1.55]">“{item.text}”</p>
                  </div>
                  <div className="mt-4 flex items-center justify-between gap-2 border-t border-black/10 pt-3 text-[11.5px] text-[#141414]/70">
                    <span className="truncate font-medium">{item.source}</span>
                    <span className="shrink-0">{setTitle || item.createdAt}</span>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </div>
    </AppShell>
  );
}
