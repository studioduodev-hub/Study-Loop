import Link from "@/lib/navigation";
import { usePathname, useSearchParams } from "@/lib/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { NenoLogo } from "@/components/dashboard/neno-logo";
import { MarkdownProse } from "@/components/shared/markdown-prose";
import { createVoiceRecognizer, speakReplyText, } from "@/lib/student/voice";
const SIDE_SESSION_KEY = "studyloop_side_neno_session_v1";
const SIDE_CLEARED_KEY = "studyloop_side_neno_cleared_v1";
export function LeftNenoSidebar({ courses, folders, documents, language, }) {
    const pathname = usePathname();
    const searchParams = useSearchParams();
    const [open, setOpen] = useState(true);
    const [sessionId, setSessionId] = useState(null);
    const [messages, setMessages] = useState([]);
    const [input, setInput] = useState("");
    const [phase, setPhase] = useState("idle");
    const [errorMsg, setErrorMsg] = useState("");
    const [listening, setListening] = useState(false);
    const recognitionRef = useRef(null);
    const feedBottomRef = useRef(null);
    // Derive live active Study Set, Folder, or Document from URL
    const contextState = useMemo(() => {
        const paramCourse = searchParams.get("set") || "";
        const paramFolder = searchParams.get("folder") || "";
        const paramDoc = searchParams.get("doc") || "";
        const pathDocMatch = /^\/documents\/([^/]+)$/.exec(pathname);
        const activeDocId = pathDocMatch?.[1] || paramDoc || "";
        const docObj = documents.find((d) => d.id === activeDocId) ?? null;
        const folderObj = folders.find((f) => f.id === (paramFolder || docObj?.folderId || "")) ??
            null;
        const courseObj = courses.find((c) => c.id === (paramCourse || docObj?.courseId || folderObj?.courseId || "")) ?? courses[0] ?? null;
        return {
            courseId: courseObj?.id || "",
            courseTitle: courseObj?.title || "Workspace",
            folderId: folderObj?.id || "",
            folderName: folderObj?.name || "",
            materialId: docObj?.id || "",
            materialTitle: docObj?.title || "",
        };
    }, [pathname, searchParams, courses, folders, documents]);
    // Restore saved Side Neno session across navigation without resetting
    useEffect(() => {
        let active = true;
        async function restoreSideSession() {
            try {
                const isCleared = typeof window !== "undefined" &&
                    window.localStorage.getItem(SIDE_CLEARED_KEY) === "1";
                if (isCleared)
                    return;
                const storedId = typeof window !== "undefined"
                    ? window.localStorage.getItem(SIDE_SESSION_KEY)
                    : null;
                const url = storedId
                    ? `/api/chat-sessions?id=${encodeURIComponent(storedId)}`
                    : "/api/chat-sessions?mode=side";
                const res = await fetch(url, { cache: "no-store" });
                if (!res.ok || !active)
                    return;
                const body = (await res.json());
                if (body.session?.id && active) {
                    setSessionId(body.session.id);
                    if (typeof window !== "undefined") {
                        window.localStorage.setItem(SIDE_SESSION_KEY, body.session.id);
                    }
                    setMessages((body.messages ?? []).map((m) => ({
                        id: String(m.id),
                        sender: m.sender,
                        content: m.content,
                        sources: m.sources ?? undefined,
                    })));
                }
            }
            catch {
                // Ignore transient restore errors
            }
        }
        void restoreSideSession();
        return () => {
            active = false;
        };
    }, []);
    useEffect(() => {
        return () => {
            recognitionRef.current?.stop();
        };
    }, []);
    useEffect(() => {
        feedBottomRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
    }, [messages, phase]);
    function handleResetSideChat() {
        setSessionId(null);
        setMessages([]);
        setErrorMsg("");
        if (typeof window !== "undefined") {
            window.localStorage.removeItem(SIDE_SESSION_KEY);
            window.localStorage.setItem(SIDE_CLEARED_KEY, "1");
        }
    }
    function toggleVoiceMic() {
        if (listening) {
            recognitionRef.current?.stop();
            setListening(false);
            return;
        }
        const rec = createVoiceRecognizer({
            language,
            onTranscript: (spoken) => setInput(spoken),
            onEnd: () => setListening(false),
            onError: () => setErrorMsg("Microphone unavailable in this browser context."),
        });
        if (!rec) {
            setErrorMsg("Voice input requires Chrome or Edge speech support.");
            return;
        }
        setErrorMsg("");
        recognitionRef.current = rec;
        setListening(true);
        rec.start();
    }
    async function handleAskSideNeno(e) {
        e.preventDefault();
        const trimmed = input.trim();
        if (!trimmed || phase !== "idle")
            return;
        setErrorMsg("");
        const userMsg = {
            id: `su-${Date.now()}`,
            sender: "student",
            content: trimmed,
        };
        setMessages((prev) => [...prev, userMsg]);
        setInput("");
        setPhase("thinking");
        try {
            const res = await fetch("/api/neon", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    message: trimmed,
                    courseId: contextState.courseId || null,
                    folderId: contextState.folderId || null,
                    materialId: contextState.materialId || null,
                    sessionId,
                    mode: "tutor",
                    sideMode: true,
                    history: messages.slice(-8).map((m) => ({
                        sender: m.sender,
                        content: m.content,
                    })),
                }),
            });
            const payload = (await res.json());
            if (!res.ok || !payload.reply) {
                setPhase("idle");
                setErrorMsg(payload.error || "Side Finn could not answer right now.");
                return;
            }
            if (payload.sessionId) {
                setSessionId(payload.sessionId);
                if (typeof window !== "undefined") {
                    window.localStorage.setItem(SIDE_SESSION_KEY, payload.sessionId);
                    window.localStorage.removeItem(SIDE_CLEARED_KEY);
                }
            }
            setMessages((prev) => [
                ...prev,
                {
                    id: `sn-${Date.now()}`,
                    sender: "neon",
                    content: payload.reply,
                    sources: payload.sources,
                },
            ]);
            setPhase("idle");
        }
        catch {
            setPhase("idle");
            setErrorMsg("Network error connecting to Side Finn.");
        }
    }
    if (!open) {
        return (<div className="fixed bottom-5 left-5 z-40">
        <button type="button" onClick={() => setOpen(true)} className="inline-flex cursor-pointer items-center gap-2 rounded-full border border-hairline bg-card px-3.5 py-2 text-[13px] font-semibold text-ink shadow-[0_10px_28px_rgba(43,35,32,0.14)] transition hover:border-teal hover:bg-mist">
          <NenoLogo size={20}/>
          <span>Side Finn</span>
        </button>
      </div>);
    }
    return (<aside aria-label="Side Panel Finn Study Companion" className="flex w-full flex-col border-b border-hairline bg-card lg:sticky lg:top-[61px] lg:h-[calc(100vh-61px)] lg:w-[310px] lg:shrink-0 lg:border-r lg:border-b-0">
      {/* Top Bar */}
      <div className="flex items-center justify-between border-b border-hairline bg-paper px-3.5 py-2.5">
        <div className="flex items-center gap-2">
          <NenoLogo size={22}/>
          <div>
            <p className="m-0 font-serif text-[15px] font-semibold leading-tight text-ink">
              Finn Companion
            </p>
            <p className="m-0 text-[11px] text-ink-muted">
              Reads active folder &amp; answers questions
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1">
          <button type="button" title="New / Refresh Side Chat" aria-label="New or refresh side chat" onClick={handleResetSideChat} className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-lg border border-hairline bg-card text-ink-muted transition hover:bg-mist hover:text-ink">
            <svg className="h-3.5 w-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M23 4v6h-6"/>
              <path d="M20.49 15a9 9 0 1 1-2.12-9.36L23 10"/>
            </svg>
          </button>
          <button type="button" title="Minimize Side Finn" aria-label="Minimize Side Finn" onClick={() => setOpen(false)} className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-lg border border-hairline bg-card text-ink-muted transition hover:bg-mist hover:text-ink">
            ×
          </button>
        </div>
      </div>

      {/* Live Context Pill */}
      <div className="border-b border-hairline bg-mist/40 px-3.5 py-2">
        <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
          <span className="rounded bg-card px-2 py-0.5 font-medium text-teal border border-hairline">
            {contextState.courseTitle}
          </span>
          {contextState.folderName ? (<span className="rounded bg-card px-2 py-0.5 font-medium text-ink border border-hairline">
              {contextState.folderName}
            </span>) : null}
          {contextState.materialTitle ? (<span className="max-w-full truncate rounded bg-card px-2 py-0.5 font-medium text-ink-muted border border-hairline">
              {contextState.materialTitle}
            </span>) : null}
        </div>
      </div>

      {/* Chat Messages */}
      <div className="max-h-[280px] flex-1 space-y-3 overflow-y-auto px-3.5 py-3 lg:max-h-none">
        {messages.length === 0 ? (<div className="rounded-xl border border-dashed border-hairline bg-paper p-3.5 text-center">
            <p className="m-0 text-xs font-medium text-ink">
              Stuck on a concept in this folder?
            </p>
            <p className="mt-1 mb-2 text-[11px] leading-relaxed text-ink-muted">
              Ask any question while reading your PDFs or notes. Your chat stays saved across folders until you click Refresh.
            </p>
            <Link href="/neno" className="inline-block text-[11px] font-semibold text-teal no-underline hover:underline">
              Open Full Chat Finn to create files →
            </Link>
          </div>) : (messages.map((m) => (<div key={m.id} className={`text-[12.5px] leading-relaxed ${m.sender === "student"
                ? "ml-6 rounded-2xl bg-teal px-3.5 py-2 text-on"
                : "px-1 py-1 text-ink"}`}>
              {m.sender === "student" ? (<p className="m-0 whitespace-pre-wrap">{m.content}</p>) : (<div>
                  <MarkdownProse content={m.content}/>
                  <div className="mt-1.5 flex items-center justify-between gap-2 pt-1">
                    <button type="button" onClick={() => speakReplyText(m.content)} className="cursor-pointer rounded bg-paper px-2 py-0.5 text-[10px] font-medium text-ink-muted border border-hairline hover:text-ink">
                      Listen
                    </button>
                    {m.sources && m.sources.length > 0 ? (<span className="truncate text-[10px] text-ink-muted">
                        {m.sources[0].title}
                      </span>) : null}
                  </div>
                </div>)}
            </div>)))}

        {phase === "thinking" ? (<div className="inline-flex items-center gap-2 rounded-xl border border-hairline bg-paper px-3 py-2 text-xs text-ink-muted">
            <span className="neno-orbit-dot h-1.5 w-1.5 rounded-full bg-teal"/>
            <span className="neno-orbit-dot h-1.5 w-1.5 rounded-full bg-teal"/>
            <span className="neno-orbit-dot h-1.5 w-1.5 rounded-full bg-teal"/>
            <span>Thinking</span>
          </div>) : null}

        <div ref={feedBottomRef}/>
      </div>

      {/* Composer */}
      <form onSubmit={(e) => void handleAskSideNeno(e)} className="border-t border-hairline bg-paper p-2.5">
        {errorMsg ? (<p className="mb-1.5 text-[11px] font-medium text-red-700">
            {errorMsg}
          </p>) : null}
        <div className="flex items-center gap-1.5 rounded-full border border-hairline bg-card px-2.5 py-1.5 focus-within:border-teal">
          <input type="text" value={input} onChange={(e) => setInput(e.target.value)} placeholder="Ask about this page..." className="h-7 min-w-0 flex-1 bg-transparent text-xs text-ink placeholder:text-ink-muted focus:outline-none"/>
          <button type="button" onClick={toggleVoiceMic} title="Voice input" aria-label="Side Finn voice input" className={`flex h-7 w-7 shrink-0 cursor-pointer items-center justify-center rounded-full ${listening
            ? "bg-red-50 text-red-600"
            : "text-ink-muted hover:bg-mist hover:text-ink"}`}>
            <svg className="h-3.5 w-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M12 2a3 3 0 0 0-3 3v7a3 3 0 0 0 6 0V5a3 3 0 0 0-3-3Z"/>
              <path d="M19 10v2a7 7 0 0 1-14 0v-2"/>
            </svg>
          </button>
          <button type="submit" disabled={phase !== "idle" || !input.trim()} aria-label="Send to Side Neno" className="flex h-7 w-7 shrink-0 cursor-pointer items-center justify-center rounded-full bg-teal text-on transition hover:opacity-95 disabled:opacity-45">
            <svg className="h-3.5 w-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <line x1="22" y1="2" x2="11" y2="13"/>
              <polygon points="22 2 15 22 11 13 2 9 22 2"/>
            </svg>
          </button>
        </div>
      </form>
    </aside>);
}
