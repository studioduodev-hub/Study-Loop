import Link from "@/lib/navigation";
import { useRouter } from "@/lib/navigation";
import { useMemo, useState } from "react";
import { CustomSelect } from "@/components/shared/custom-select";
function stripTags(html) {
    return html
        .replace(/<[^>]+>/g, " ")
        .replace(/\s+/g, " ")
        .trim();
}
function scoreMatch(text, q) {
    const lower = text.toLowerCase();
    if (lower === q)
        return 0;
    if (lower.startsWith(q))
        return 1;
    const idx = lower.indexOf(q);
    return idx >= 0 ? 2 + Math.min(idx / 100, 0.9) : 99;
}
function buildExcerpt(plain, q) {
    if (!q || !plain)
        return undefined;
    const idx = plain.toLowerCase().indexOf(q.toLowerCase());
    if (idx < 0)
        return undefined;
    const start = Math.max(0, idx - 36);
    const end = Math.min(plain.length, idx + q.length + 72);
    return `${start > 0 ? "…" : ""}${plain.slice(start, end)}${end < plain.length ? "…" : ""}`;
}
const COMMANDS = [
    { label: "Open Tutor Me", hint: "Go to AI Tutor", href: "/neno" },
    { label: "Create Flashcards", hint: "Go to deck", href: "/flashcards" },
    { label: "Open Study Plan", hint: "Tasks & quizzes", href: "/study-plan" },
    { label: "Open Messages", hint: "Student chat", href: "/messages" },
    { label: "Play Arcade / Chess", hint: "Chess · Word · IQ", href: "/games" },
    { label: "Open Settings", hint: "Profile & AI prefs", href: "/profile" },
];
export function SpotlightSearchModal({ open, onClose, courses, folders, documents, videos, chatSessions = [], }) {
    const router = useRouter();
    const [query, setQuery] = useState("");
    const [tab, setTab] = useState("all");
    const [setScope, setSetScope] = useState("all");
    const [activeIdx, setActiveIdx] = useState(0);
    const hits = useMemo(() => {
        const q = query.trim().toLowerCase();
        const list = [];
        if (tab === "all" || tab === "sets") {
            for (const c of courses) {
                if (setScope !== "all" && c.id !== setScope)
                    continue;
                const s = q ? scoreMatch(`${c.title} ${c.subject}`, q) : 5;
                if (!q || s < 90) {
                    list.push({
                        id: `set-${c.id}`,
                        kind: "Set",
                        title: c.title,
                        subtitle: `${c.subject || "Study Set"} · Study Set`,
                        href: `/courses/${c.id}`,
                        score: s,
                    });
                }
            }
        }
        if (tab === "all" || tab === "folders") {
            for (const f of folders) {
                if (setScope !== "all" && f.courseId !== setScope)
                    continue;
                const s = q ? scoreMatch(f.name, q) : 6;
                if (!q || s < 90) {
                    list.push({
                        id: `folder-${f.id}`,
                        kind: "Folder",
                        title: f.name,
                        subtitle: "Study Folder",
                        href: `/documents?folder=${f.id}`,
                        score: s,
                    });
                }
            }
        }
        if (tab === "all" || tab === "materials") {
            for (const d of documents) {
                if (setScope !== "all" && d.courseId !== setScope)
                    continue;
                const plain = stripTags(d.richContent || "");
                const titleScore = q ? scoreMatch(`${d.title} ${d.courseTitle}`, q) : 7;
                const snippet = buildExcerpt(plain, q);
                const s = titleScore < 90 ? titleScore : snippet ? 15 : 99;
                if (!q || s < 90) {
                    list.push({
                        id: `doc-${d.id}`,
                        kind: "Material",
                        title: d.title,
                        subtitle: `${d.courseTitle} · ${d.fileType.toUpperCase()}`,
                        snippet,
                        href: `/documents/${d.id}`,
                        score: s,
                    });
                }
            }
            for (const v of videos) {
                if (setScope !== "all" && v.courseId !== setScope)
                    continue;
                const s = q ? scoreMatch(`${v.title} ${v.notes}`, q) : 8;
                if (!q || s < 90) {
                    list.push({
                        id: `vid-${v.id}`,
                        kind: "Lecture",
                        title: v.title,
                        subtitle: "YouTube Lecture",
                        href: "/lectures",
                        score: s,
                    });
                }
            }
        }
        if (tab === "all" || tab === "chats") {
            for (const ch of chatSessions) {
                if (setScope !== "all" && ch.courseId !== setScope)
                    continue;
                const s = q ? scoreMatch(ch.title, q) : 9;
                if (!q || s < 90) {
                    list.push({
                        id: `chat-${ch.id}`,
                        kind: "Chat",
                        title: ch.title,
                        subtitle: ch.mode === "side" ? "Side Finn · Chat" : "Finn AI · Chat",
                        href: "/neno",
                        score: s,
                    });
                }
            }
        }
        return list.sort((a, b) => a.score - b.score).slice(0, 16);
    }, [query, tab, setScope, courses, folders, documents, videos, chatSessions]);
    const contentHits = hits.filter((h) => Boolean(h.snippet));
    const titleHits = hits.filter((h) => !h.snippet);
    const flatHits = [...titleHits, ...contentHits];
    if (!open)
        return null;
    return (<div role="dialog" aria-modal="true" aria-label="Search study space" onClick={(e) => {
            if (e.target === e.currentTarget)
                onClose();
        }} className="fixed inset-0 z-50 flex items-start justify-center bg-[#211B18]/45 px-4 pt-12 backdrop-blur-[2px] sm:pt-16">
      <div className="animate-slide-up w-full max-w-[660px] overflow-hidden rounded-2xl border border-hairline bg-card shadow-[0_28px_70px_rgba(43,35,32,0.3)]">
        {/* Search Input Row */}
        <div className="flex items-center gap-2.5 border-b border-hairline px-4 py-3">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="shrink-0 text-ink-muted">
            <circle cx="11" cy="11" r="7"/>
            <path d="M21 21l-4.35-4.35"/>
          </svg>

          <input type="text" autoFocus value={query} onChange={(e) => {
            setQuery(e.target.value);
            setActiveIdx(0);
        }} onKeyDown={(e) => {
            if (e.key === "ArrowDown" && flatHits.length > 0) {
                e.preventDefault();
                setActiveIdx((i) => (i + 1) % flatHits.length);
            }
            else if (e.key === "ArrowUp" && flatHits.length > 0) {
                e.preventDefault();
                setActiveIdx((i) => (i - 1 + flatHits.length) % flatHits.length);
            }
            else if (e.key === "Enter" && flatHits[activeIdx]) {
                e.preventDefault();
                onClose();
                router.push(flatHits[activeIdx].href);
            }
        }} placeholder="Search anything in your study space..." className="h-9 flex-1 bg-transparent text-[15px] text-ink placeholder:text-ink-muted focus:outline-none"/>

          {query ? (<button type="button" onClick={() => setQuery("")} className="cursor-pointer rounded px-1.5 text-xs text-ink-muted hover:text-ink">
              ×
            </button>) : null}

          <button type="button" onClick={onClose} className="cursor-pointer rounded-md border border-hairline bg-paper px-2 py-0.5 font-mono text-[11px] text-ink-muted hover:text-ink">
            esc
          </button>
        </div>

        {/* Filter Tabs & Study Set Scope Row */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-hairline bg-paper/70 px-4 py-2">
          <div className="flex flex-wrap items-center gap-1">
            {[
            { id: "all", label: "All" },
            { id: "materials", label: "Materials" },
            { id: "sets", label: "Study Sets" },
            { id: "folders", label: "Folders" },
            { id: "chats", label: "Chats" },
        ].map((t) => (<button key={t.id} type="button" onClick={() => {
                setTab(t.id);
                setActiveIdx(0);
            }} className={`cursor-pointer rounded-full px-3 py-1 text-[12px] font-medium transition ${tab === t.id
                ? "border border-hairline bg-card font-semibold text-ink shadow-xs"
                : "text-ink-muted hover:text-ink"}`}>
                {t.label}
              </button>))}
          </div>

          <CustomSelect
            ariaLabel="Filter search by Study Set"
            className="min-w-[140px]"
            buttonClassName="h-7 rounded-lg px-2.5 text-[11.5px]"
            align="right"
            value={setScope}
            onChange={(val) => setSetScope(val)}
            options={[
              { value: "all", label: "All study sets" },
              ...courses.map((c) => ({ value: c.id, label: c.title })),
            ]}
          />
        </div>

        {/* Results Feed */}
        <div className="max-h-[420px] space-y-3 overflow-y-auto p-3.5">
          {/* Quick Commands */}
          {!query ? (<div>
              <p className="mt-0 mb-1.5 px-2 text-[11px] font-semibold uppercase tracking-wide text-ink-muted">
                Commands
              </p>
              <div className="grid gap-1 sm:grid-cols-2">
                {COMMANDS.map((cmd) => (<Link key={cmd.href} href={cmd.href} onClick={onClose} className="flex items-center justify-between rounded-xl px-3 py-2 text-[13px] font-medium text-ink no-underline hover:bg-mist/70">
                    <span>{cmd.label}</span>
                    <span className="text-[11px] text-ink-muted">{cmd.hint}</span>
                  </Link>))}
              </div>
            </div>) : null}

          {/* Title Matches */}
          <div>
            <p className="mt-0 mb-1.5 px-2 text-[11px] font-semibold uppercase tracking-wide text-ink-muted">
              {query ? "Top results" : "Recent items"}
            </p>
            {titleHits.length === 0 && contentHits.length === 0 ? (<p className="m-0 py-6 text-center text-[13px] text-ink-muted">
                No matching sets, folders, documents, or chats found.
              </p>) : (<div className="space-y-1">
                {titleHits.map((item, idx) => (<Link key={item.id} href={item.href} onClick={onClose} className={`flex items-center justify-between gap-3 rounded-xl px-3 py-2.5 no-underline transition ${idx === activeIdx ? "bg-[#EFECE3]" : "hover:bg-mist/60"}`}>
                    <div className="min-w-0">
                      <p className="m-0 truncate text-[13.5px] font-semibold text-ink">
                        {item.title}
                      </p>
                      <p className="m-0 truncate text-[11.5px] text-ink-muted">
                        {item.subtitle}
                      </p>
                    </div>
                    <span className="shrink-0 rounded-md border border-hairline bg-card px-2 py-0.5 text-[10.5px] font-semibold text-teal">
                      {item.kind}
                    </span>
                  </Link>))}
              </div>)}
          </div>

          {/* Content Excerpt Matches ("Inside your content") */}
          {contentHits.length > 0 ? (<div className="border-t border-hairline pt-2.5">
              <div className="mb-1.5 flex items-center justify-between px-2 text-[11px] font-semibold text-ink-muted">
                <span>Inside your content</span>
                <span>Matching passages</span>
              </div>
              <div className="space-y-1">
                {contentHits.map((item) => (<Link key={item.id} href={item.href} onClick={onClose} className="block rounded-xl px-3 py-2.5 no-underline hover:bg-mist/60">
                    <p className="m-0 text-[13px] font-semibold text-ink">
                      {item.title}
                    </p>
                    <p className="mt-0.5 mb-0 text-[11.5px] text-ink-muted">
                      {item.subtitle} · Matching excerpt
                    </p>
                    {item.snippet ? (<p className="mt-1 mb-0 line-clamp-2 text-[12px] text-ink-subtle">
                        {item.snippet}
                      </p>) : null}
                  </Link>))}
              </div>
            </div>) : null}
        </div>

        {/* Footer Hints */}
        <div className="flex items-center justify-between border-t border-hairline bg-paper/70 px-4 py-2 text-[11px] text-ink-muted">
          <span>↑↓ Navigate · ↵ Open</span>
          <span>Click any item to jump directly</span>
        </div>
      </div>
    </div>);
}
