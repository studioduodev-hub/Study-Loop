import Link from "@/lib/navigation";
import { usePathname, useSearchParams } from "@/lib/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { NenoLogo } from "@/components/dashboard/neno-logo";
import {
  CheckIcon,
  CompassIcon,
  CopyIcon,
  FolderDotIcon,
  HelpCircleIcon,
  HistoryClockIcon,
  PlusIcon,
  RetryIcon,
  SoundOnIcon,
  SoundStopIcon,
  ThumbsDownIcon,
  ThumbsUpIcon,
} from "@/components/neno/finn-icons";
import { MarkdownProse } from "@/components/shared/markdown-prose";
import { createVoiceRecognizer, speakReplyText, stopReplySpeech, } from "@/lib/student/voice";
const SIDE_SESSION_KEY = "studyloop_side_neno_session_v1";
const SIDE_CLEARED_KEY = "studyloop_side_neno_cleared_v1";
export function RightNenoSidebar({ open, onOpen, onClose, courses, folders, documents, language, }) {
    const pathname = usePathname();
    const searchParams = useSearchParams();
    const [mobileDrawerOpen, setMobileDrawerOpen] = useState(false);
    const [sessionId, setSessionId] = useState(null);
    const [messages, setMessages] = useState([]);
    const [input, setInput] = useState("");
    const [phase, setPhase] = useState("idle");
    const [errorMsg, setErrorMsg] = useState("");
    const [listening, setListening] = useState(false);
    const [speakingMsgId, setSpeakingMsgId] = useState(null);
    const [manualCourseId, setManualCourseId] = useState("");
    const [guidedMode, setGuidedMode] = useState(false);
    const [voiceCallActive, setVoiceCallActive] = useState(false);
    const [chatMenuOpen, setChatMenuOpen] = useState(false);
    const [setPickerOpen, setSetPickerOpen] = useState(false);
    const [setSearchQuery, setSetSearchQuery] = useState("");
    const [showMorePrompts, setShowMorePrompts] = useState(false);
    const [plusOpen, setPlusOpen] = useState(false);
    const [historyOpen, setHistoryOpen] = useState(false);
    const [historySearch, setHistorySearch] = useState("");
    const [historyList, setHistoryList] = useState([]);
    const [streamingMsgId, setStreamingMsgId] = useState(null);
    const [streamedChars, setStreamedChars] = useState(0);
    const [copiedMsgId, setCopiedMsgId] = useState(null);
    const [reactions, setReactions] = useState({});
    const [showJumpLatest, setShowJumpLatest] = useState(false);
    const streamTimerRef = useRef(null);
    const recognitionRef = useRef(null);
    const feedRef = useRef(null);
    const feedBottomRef = useRef(null);
    const contextState = useMemo(() => {
        const paramCourse = searchParams.get("set") || "";
        const paramFolder = searchParams.get("folder") || "";
        const paramDoc = searchParams.get("doc") || "";
        const pathDocMatch = /^\/documents\/([^/]+)$/.exec(pathname);
        const activeDocId = pathDocMatch?.[1] || paramDoc || "";
        const docObj = documents.find((d) => d.id === activeDocId) ?? null;
        const folderObj = folders.find((f) => f.id === (paramFolder || docObj?.folderId || "")) ??
            null;
        const courseObj = courses.find((c) => c.id === (manualCourseId || paramCourse || docObj?.courseId || folderObj?.courseId || "")) ??
            courses[0] ??
            null;
        return {
            courseId: courseObj?.id || "",
            courseTitle: courseObj?.title || "Workspace",
            folderId: folderObj?.id || "",
            folderName: folderObj?.name || "",
            materialId: docObj?.id || "",
            materialTitle: docObj?.title || "",
        };
    }, [pathname, searchParams, courses, folders, documents, manualCourseId]);
    async function toggleHistoryPanel() {
        const next = !historyOpen;
        setHistoryOpen(next);
        if (next) {
            try {
                const res = await fetch("/api/chat-sessions", { cache: "no-store" });
                if (res.ok) {
                    const body = await res.json();
                    setHistoryList(body.sessions ?? []);
                }
            }
            catch {
                // Ignore transient list fetch
            }
        }
    }
    async function loadSideSession(id) {
        try {
            const res = await fetch(`/api/chat-sessions?id=${encodeURIComponent(id)}`, { cache: "no-store" });
            if (!res.ok)
                return;
            const body = await res.json();
            if (body.session?.id) {
                setSessionId(body.session.id);
                setMessages((body.messages ?? []).map((m) => ({
                    id: String(m.id),
                    sender: m.sender,
                    content: m.content,
                    sources: m.sources ?? undefined,
                })));
                setHistoryOpen(false);
            }
        }
        catch {
            // Ignore transient load error
        }
    }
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
                else if (typeof window !== "undefined") {
                    window.localStorage.removeItem(SIDE_SESSION_KEY);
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
            if (streamTimerRef.current)
                window.clearInterval(streamTimerRef.current);
            recognitionRef.current?.stop();
            stopReplySpeech();
        };
    }, []);
    useEffect(() => {
        feedBottomRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
    }, [messages, phase, streamedChars]);
    function startProgressiveWrite(msgId, fullText, autoSpeak) {
        if (streamTimerRef.current)
            window.clearInterval(streamTimerRef.current);
        setStreamingMsgId(msgId);
        setStreamedChars(0);
        setPhase("working");
        const step = Math.max(10, Math.ceil(fullText.length / 36));
        streamTimerRef.current = window.setInterval(() => {
            setStreamedChars((prev) => {
                const next = prev + step;
                if (next >= fullText.length) {
                    if (streamTimerRef.current)
                        window.clearInterval(streamTimerRef.current);
                    setStreamingMsgId(null);
                    setPhase("idle");
                    if (autoSpeak) {
                        void speakReplyText(fullText, (playing) => {
                            setSpeakingMsgId(playing ? msgId : null);
                        });
                    }
                    return fullText.length;
                }
                return next;
            });
        }, 22);
    }
    function handleResetSideChat() {
        stopReplySpeech();
        setSpeakingMsgId(null);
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
    function handleToggleSpeak(msgId, text) {
        if (speakingMsgId === msgId) {
            stopReplySpeech();
            setSpeakingMsgId(null);
            return;
        }
        void speakReplyText(text, (playing) => {
            setSpeakingMsgId(playing ? msgId : null);
        });
    }
    async function sendQuestion(text) {
        const trimmed = text.trim();
        if (!trimmed || phase !== "idle")
            return;
        setErrorMsg("");
        const userMsg = {
            id: `su-${crypto.randomUUID()}`,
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
                    message: guidedMode ? `[Tool: Guided Learning — teach step by step] ${trimmed}` : trimmed,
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
                setErrorMsg(payload.error || "Finn could not answer right now.");
                return;
            }
            if (payload.sessionId) {
                setSessionId(payload.sessionId);
                if (typeof window !== "undefined") {
                    window.localStorage.setItem(SIDE_SESSION_KEY, payload.sessionId);
                    window.localStorage.removeItem(SIDE_CLEARED_KEY);
                }
            }
            const nextId = `sn-${crypto.randomUUID()}`;
            setMessages((prev) => [
                ...prev,
                {
                    id: nextId,
                    sender: "neon",
                    content: payload.reply,
                    sources: payload.sources,
                    planSummary: payload.planSummary ?? null,
                },
            ]);
            startProgressiveWrite(nextId, payload.reply, voiceCallActive);
        }
        catch {
            setPhase("idle");
            setErrorMsg("Network error connecting to Side Finn.");
        }
    }
    function handleAskSideNeno(e) {
        e.preventDefault();
        void sendQuestion(input);
    }
    function renderPanelBody(isMobile) {
        return (<div onClick={() => { setChatMenuOpen(false); setSetPickerOpen(false); setPlusOpen(false); }} className="flex h-full min-h-0 flex-col bg-card">
        {/* Minimal Reference Top Bar: "Chat ▾" left + "+" and panel toggle right */}
        <div className="relative flex items-center justify-between px-4 pt-3 pb-2">
          <div className="relative" onClick={(e) => e.stopPropagation()}>
            <button type="button" onClick={() => setChatMenuOpen((v) => !v)} className="inline-flex cursor-pointer items-center gap-1 rounded-lg px-1.5 py-1 text-[13.5px] font-medium text-ink transition-colors hover:bg-mist/70">
              <span>{guidedMode ? "Guided" : "Chat"}</span>
              <span className="text-[10px] text-ink-muted">▾</span>
            </button>
            {chatMenuOpen ? (
              <div className="animate-flyout absolute top-full left-0 z-50 mt-1 w-48 rounded-xl border border-hairline bg-card p-1 text-[12px] shadow-xl">
                <button type="button" onClick={() => { setGuidedMode(false); setChatMenuOpen(false); }} className={`block w-full cursor-pointer rounded-lg px-2.5 py-1.5 text-left font-medium ${!guidedMode ? "bg-mist text-teal" : "text-ink hover:bg-mist/60"}`}>
                  Chat
                </button>
                <button type="button" onClick={() => { setGuidedMode(true); setChatMenuOpen(false); }} className={`block w-full cursor-pointer rounded-lg px-2.5 py-1.5 text-left font-medium ${guidedMode ? "bg-mist text-teal" : "text-ink hover:bg-mist/60"}`}>
                  Guided Session
                </button>
                <div className="my-1 border-t border-hairline"/>
                <Link href="/neno" onClick={() => { setChatMenuOpen(false); if (isMobile) setMobileDrawerOpen(false); }} className="block rounded-lg px-2.5 py-1.5 font-medium text-teal no-underline hover:bg-mist/60">
                  Open Finn Workspace →
                </Link>
              </div>
            ) : null}
          </div>

          <div className="flex items-center gap-1">
            <button type="button" title="New chat" aria-label="New or refresh side chat" onClick={handleResetSideChat} className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-lg text-ink-muted transition-colors hover:bg-mist hover:text-ink">
              <PlusIcon size={15} />
            </button>
            <button type="button" title="Collapse Side Finn" aria-label="Close Side Finn" onClick={() => (isMobile ? setMobileDrawerOpen(false) : onClose())} className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-lg text-ink-muted transition-colors hover:bg-mist hover:text-ink">
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                <rect x="3" y="4" width="18" height="16" rx="2"/>
                <path d="M15 4v16"/>
              </svg>
            </button>
          </div>
        </div>

        {/* Messages Feed */}
        <div ref={feedRef} onScroll={() => {
          const el = feedRef.current;
          if (!el) return;
          setShowJumpLatest(el.scrollHeight - el.scrollTop - el.clientHeight > 120);
        }} className="relative min-h-0 flex-1 space-y-4 overflow-y-auto px-4 py-3">
          {messages.length === 0 ? (<div className="flex h-full flex-col items-center justify-center px-2 text-center">
              <div className="flex h-14 w-14 items-center justify-center rounded-full border border-hairline/70 bg-mist/85">
                <NenoLogo size={36}/>
              </div>
              <p className="mt-3.5 mb-4 font-serif text-[20px] font-medium tracking-[-0.01em] text-ink">
                How can I help?
              </p>

              <div className="flex flex-col items-center gap-2">
                {(showMorePrompts
                    ? [
                        "What does this study set cover?",
                        "What's next on my plan?",
                        "Adjust my plan for my exam",
                        "Explain the tricky parts simply",
                        "Summarize key points for review",
                    ]
                    : [
                        "What does this study set cover?",
                        "What's next on my plan?",
                        "Adjust my plan for my exam",
                    ]).map((q) => (<button key={q} type="button" onClick={() => void sendQuestion(q)} className="w-fit max-w-full cursor-pointer rounded-full border border-hairline bg-paper/70 px-3.5 py-1.5 text-[12px] font-medium text-ink transition-colors hover:border-ink/25 hover:bg-mist">
                    {q}
                  </button>))}
              </div>

              <button type="button" onClick={() => setShowMorePrompts((v) => !v)} className="mt-2.5 cursor-pointer text-[11px] font-medium text-ink-muted hover:text-ink">
                {showMorePrompts ? "Show Less" : "View More"}
              </button>

              <button type="button" onClick={() => {
                    setGuidedMode((v) => !v);
                    if (!guidedMode) void sendQuestion("Start a guided study session step by step for my current set.");
                }} className={`mt-4 inline-flex cursor-pointer items-center gap-1.5 rounded-full border px-4 py-1.5 text-[12px] font-medium transition-colors ${guidedMode ? "border-teal bg-mist text-teal" : "border-hairline bg-paper/90 text-ink hover:bg-mist"}`}>
                <CompassIcon size={14} />
                <span>{guidedMode ? "Guided Session Active" : "Start a Guided Session →"}</span>
              </button>
            </div>) : (messages.map((m, idx) => {
                const isStreaming = streamingMsgId === m.id;
                const shown = isStreaming ? m.content.slice(0, streamedChars) : m.content;
                return (
                <div key={m.id} className={`flex flex-col text-[12.5px] leading-relaxed ${m.sender === "student" ? "items-end" : "items-start"}`}>
                  {m.sender === "student" ? (
                    <div className="max-w-[85%] rounded-2xl bg-[#EFECE6] px-3.5 py-2 text-[#2B2320] dark:bg-white/10 dark:text-ink">
                      <p className="m-0 whitespace-pre-wrap">{m.content}</p>
                    </div>
                  ) : (
                    <div className="w-full space-y-2 px-0.5 text-ink">
                      {m.planSummary ? (
                        <div className="rounded-xl border border-hairline bg-paper/85 px-3 py-2 text-[11px]">
                          <div className="flex items-center justify-between gap-2 font-medium text-ink">
                            <span>Study progress · {m.planSummary.setTitle}</span>
                            <span className="text-ink-muted">
                              {m.planSummary.totalTopics > 0
                                ? `${m.planSummary.completedTopics}/${m.planSummary.totalTopics} topics`
                                : `${m.planSummary.materialCount} materials`}
                            </span>
                          </div>
                          {m.planSummary.upNext ? (
                            <p className="m-0 mt-0.5 truncate text-[10.5px] text-ink-muted">
                              Up Next: {m.planSummary.upNext}
                            </p>
                          ) : null}
                        </div>
                      ) : null}
                      <MarkdownProse content={shown}/>
                      {!isStreaming ? (
                        <div className="flex flex-wrap items-center gap-0.5 pt-0.5 text-[10.5px] text-ink-muted">
                          <button type="button" title="Copy" aria-label="Copy response" onClick={() => {
                            void navigator.clipboard?.writeText(m.content);
                            setCopiedMsgId(m.id);
                            window.setTimeout(() => setCopiedMsgId((c) => (c === m.id ? null : c)), 1400);
                          }} className="inline-flex h-6 cursor-pointer items-center gap-1 rounded px-1.5 hover:bg-mist hover:text-ink">
                            {copiedMsgId === m.id ? <CheckIcon size={13} /> : <CopyIcon size={13} />}
                            {copiedMsgId === m.id ? <span>Copied</span> : null}
                          </button>
                          <button type="button" title="Helpful" aria-label="Like response" onClick={() => setReactions((r) => ({ ...r, [m.id]: r[m.id] === "up" ? null : "up" }))} className={`inline-flex h-6 w-6 cursor-pointer items-center justify-center rounded hover:bg-mist ${reactions[m.id] === "up" ? "text-teal" : "hover:text-ink"}`}>
                            <ThumbsUpIcon size={13} filled={reactions[m.id] === "up"} />
                          </button>
                          <button type="button" title="Not helpful" aria-label="Dislike response" onClick={() => setReactions((r) => ({ ...r, [m.id]: r[m.id] === "down" ? null : "down" }))} className={`inline-flex h-6 w-6 cursor-pointer items-center justify-center rounded hover:bg-mist ${reactions[m.id] === "down" ? "text-red-700" : "hover:text-ink"}`}>
                            <ThumbsDownIcon size={13} filled={reactions[m.id] === "down"} />
                          </button>
                          <button type="button" title="Retry" aria-label="Retry response" disabled={phase !== "idle"} onClick={() => {
                            for (let j = idx - 1; j >= 0; j--) {
                              if (messages[j]?.sender === "student") {
                                void sendQuestion(messages[j].content);
                                break;
                              }
                            }
                          }} className="inline-flex h-6 w-6 cursor-pointer items-center justify-center rounded hover:bg-mist hover:text-ink disabled:opacity-40">
                            <RetryIcon size={13} />
                          </button>
                          <button type="button" title={speakingMsgId === m.id ? "Stop" : "Listen"} aria-label={speakingMsgId === m.id ? "Stop audio" : "Listen"} onClick={() => handleToggleSpeak(m.id, m.content)} className={`inline-flex h-6 cursor-pointer items-center gap-1 rounded px-1.5 hover:bg-mist ${speakingMsgId === m.id ? "font-semibold text-teal" : "hover:text-ink"}`}>
                            {speakingMsgId === m.id ? <SoundStopIcon size={12} /> : <SoundOnIcon size={13} />}
                            {speakingMsgId === m.id ? <span>Stop</span> : null}
                          </button>
                          <button type="button" disabled={phase !== "idle"} onClick={() => void sendQuestion("I don't understand this yet — explain more simply with a concrete example.")} className="inline-flex h-6 cursor-pointer items-center gap-1 rounded px-1.5 hover:bg-mist hover:text-ink disabled:opacity-40">
                            <HelpCircleIcon size={13} />
                            <span>Explain simpler</span>
                          </button>
                        </div>
                      ) : null}
                    </div>
                  )}
                </div>
                );
            }))}

          {phase === "thinking" ? (<div className="inline-flex items-center gap-2 text-xs font-medium text-ink-muted">
              <span className="inline-block h-3.5 w-3.5 animate-spin rounded-full border-2 border-hairline border-t-ink"/>
              <span>Thinking...</span>
            </div>) : null}

          <div ref={feedBottomRef}/>

          {showJumpLatest ? (
            <button
              type="button"
              onClick={() => feedBottomRef.current?.scrollIntoView({ behavior: "smooth" })}
              className="sticky bottom-2 left-1/2 -translate-x-1/2 cursor-pointer rounded-full border border-hairline bg-ink px-3.5 py-1 text-[11px] font-semibold text-paper shadow-md hover:opacity-95"
            >
              ↓ Jump to latest
            </button>
          ) : null}
        </div>

        {/* Seamless Study Set Switcher + Searchable History + Bordered Composer */}
        <div className="relative bg-card px-3 pt-1 pb-3">
          {historyOpen ? (<div onClick={(e) => e.stopPropagation()} className="animate-flyout absolute right-3 bottom-full left-3 z-40 mb-1.5 max-h-56 space-y-1.5 overflow-y-auto rounded-2xl border border-hairline bg-card p-2.5 shadow-2xl">
              <div className="flex items-center justify-between gap-2">
                <input type="search" value={historySearch} onChange={(e) => setHistorySearch(e.target.value)} placeholder="Search..." className="h-7 flex-1 rounded-lg border border-hairline bg-paper px-2 text-[11px] text-ink focus:border-teal focus:outline-none"/>
                <button type="button" onClick={() => setHistoryOpen(false)} className="cursor-pointer text-[11px] text-ink-muted hover:text-ink">
                  Close
                </button>
              </div>
              {historyList.filter((s) => !historySearch.trim() || (s.title || "").toLowerCase().includes(historySearch.toLowerCase())).length === 0 ? (<p className="m-0 px-1 py-2 text-[11.5px] text-ink-muted">
                  No saved chats yet
                </p>) : (historyList
                  .filter((s) => !historySearch.trim() || (s.title || "").toLowerCase().includes(historySearch.toLowerCase()))
                  .slice(0, 8)
                  .map((s) => (<button key={s.id} type="button" onClick={() => void loadSideSession(s.id)} className="block w-full cursor-pointer truncate rounded-lg px-2 py-1.5 text-left text-[11.5px] font-medium text-ink hover:bg-mist">
                    {s.title || "Untitled Chat"}
                  </button>)))}
            </div>) : null}

          {plusOpen ? (
            <div onClick={(e) => e.stopPropagation()} className="animate-flyout absolute bottom-full left-3 z-40 mb-1.5 w-60 rounded-2xl border border-hairline bg-card p-1.5 text-[12px] shadow-2xl">
              {[
                "Give me a start-to-end roadmap for this set",
                "Quiz me with 3 conceptual questions",
                "Write clean Python/C++ starter code",
                "Explain the hardest topic step by step",
              ].map((tpl) => (
                <button key={tpl} type="button" onClick={() => { setPlusOpen(false); void sendQuestion(tpl); }} className="block w-full cursor-pointer rounded-xl px-2.5 py-1.5 text-left font-medium text-ink hover:bg-mist">
                  {tpl}
                </button>
              ))}
            </div>
          ) : null}

          <div className="mb-1.5 flex items-center justify-between gap-2 px-0.5">
            <div className="relative" onClick={(e) => e.stopPropagation()}>
              <button type="button" onClick={() => setSetPickerOpen((v) => !v)} aria-label="Side Finn Study Set" className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg px-1.5 py-0.5 text-[11.5px] font-medium text-ink hover:bg-mist/70">
                <FolderDotIcon size={13} />
                <span className="max-w-[165px] truncate">{contextState.courseTitle}</span>
                <span className="text-[10px] text-ink-muted">↻</span>
              </button>

              {setPickerOpen ? (
                <div className="animate-flyout absolute bottom-full left-0 z-40 mb-1.5 w-56 rounded-2xl border border-hairline bg-card p-2 shadow-2xl">
                  <input type="search" value={setSearchQuery} onChange={(e) => setSetSearchQuery(e.target.value)} placeholder="Search study sets..." className="mb-1.5 h-7 w-full rounded-lg border border-hairline bg-paper px-2 text-[11px] text-ink focus:border-teal focus:outline-none"/>
                  <div className="max-h-40 space-y-0.5 overflow-y-auto">
                    {courses.filter((c) => !setSearchQuery.trim() || c.title.toLowerCase().includes(setSearchQuery.toLowerCase())).map((c) => (
                      <button key={c.id} type="button" onClick={() => { setManualCourseId(c.id); setSetPickerOpen(false); }} className={`flex w-full cursor-pointer items-center justify-between rounded-lg px-2 py-1 text-left text-[11.5px] font-medium ${contextState.courseId === c.id ? "bg-mist text-teal" : "text-ink hover:bg-mist/60"}`}>
                        <span className="truncate">{c.title}</span>
                        {contextState.courseId === c.id ? <span>✓</span> : null}
                      </button>
                    ))}
                  </div>
                </div>
              ) : null}
            </div>

            <button type="button" onClick={(e) => { e.stopPropagation(); void toggleHistoryPanel(); }} className={`inline-flex cursor-pointer items-center gap-1 rounded-md px-1.5 py-0.5 text-[11.5px] font-medium transition-colors ${historyOpen ? "bg-mist text-teal" : "text-ink-muted hover:text-ink"}`}>
              <HistoryClockIcon size={13} />
              <span>History</span>
            </button>
          </div>

          <form onSubmit={handleAskSideNeno}>
            {errorMsg ? (<p className="mb-1.5 text-[11px] font-medium text-red-700">
                {errorMsg}
              </p>) : null}
            <div className="rounded-2xl border border-hairline bg-paper/75 p-2.5 shadow-[0_2px_10px_rgba(43,35,32,0.03)] focus-within:border-teal/55 focus-within:bg-card">
              <textarea
                rows={1}
                value={input}
                onChange={(e) => {
                  setInput(e.target.value);
                  e.target.style.height = "auto";
                  e.target.style.height = `${Math.min(e.target.scrollHeight, 120)}px`;
                }}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && !e.shiftKey) {
                    e.preventDefault();
                    e.currentTarget.style.height = "auto";
                    void sendQuestion(input);
                  }
                }}
                placeholder="Ask your AI tutor anything..."
                className="min-h-[28px] max-h-[120px] w-full resize-none overflow-y-auto bg-transparent px-1 py-0.5 text-[13px] leading-relaxed text-ink placeholder:text-ink-muted focus:outline-none"
              />
              <div className="mt-2 flex items-center justify-between gap-1.5">
                <div className="flex items-center gap-1">
                  <button type="button" onClick={(e) => { e.stopPropagation(); setPlusOpen((v) => !v); }} title="Prompts & shortcuts" aria-label="Prompts and shortcuts" className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-lg text-ink-muted hover:bg-mist hover:text-ink">
                    <PlusIcon size={15} />
                  </button>
                  <button type="button" onClick={() => setGuidedMode((v) => !v)} className={`inline-flex cursor-pointer items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-medium transition-colors ${guidedMode ? "bg-mist text-teal" : "text-ink-muted hover:bg-mist hover:text-ink"}`}>
                    <CompassIcon size={13} />
                    <span>{guidedMode ? "Guided On" : "Guided"}</span>
                  </button>
                </div>
                <div className="flex items-center gap-1">
                  <button type="button" onClick={() => {
                    const next = !voiceCallActive;
                    setVoiceCallActive(next);
                    if (!next) {
                      stopReplySpeech();
                      setSpeakingMsgId(null);
                    }
                  }} title="Toggle Finn voice call readback" className={`inline-flex h-7 cursor-pointer items-center gap-1 rounded-lg px-2.5 text-[11px] font-medium transition-colors ${voiceCallActive ? "bg-mist text-teal" : "bg-[#F3EFE6] text-ink hover:bg-mist dark:bg-white/10"}`}>
                    <svg className="h-3 w-3" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                      <path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z"/>
                    </svg>
                    <span>{voiceCallActive ? "Call On" : "Call"}</span>
                  </button>
                  <button type="button" onClick={toggleVoiceMic} title="Voice input" aria-label="Side Finn voice input" className={`flex h-7 w-7 shrink-0 cursor-pointer items-center justify-center rounded-lg ${listening
                ? "bg-red-50 text-red-600"
                : "text-ink-muted hover:bg-mist hover:text-ink"}`}>
                    <svg className="h-3.5 w-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                      <path d="M12 2a3 3 0 0 0-3 3v7a3 3 0 0 0 6 0V5a3 3 0 0 0-3-3Z"/>
                      <path d="M19 10v2a7 7 0 0 1-14 0v-2"/>
                    </svg>
                  </button>
                  <button type="submit" disabled={phase !== "idle" || !input.trim()} aria-label="Send to Side Finn" className="flex h-7 w-7 shrink-0 cursor-pointer items-center justify-center rounded-lg bg-ink text-paper transition hover:opacity-90 disabled:opacity-35">
                    <svg className="h-3.5 w-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                      <path d="M12 19V5M6 11l6-6 6 6"/>
                    </svg>
                  </button>
                </div>
              </div>
            </div>
          </form>
        </div>
      </div>);
    }
    return (<>
      {/* Desktop Detached Curved RIGHT Side Panel with smooth open/close transition */}
      <aside
        aria-label="Right Side Finn Companion"
        aria-hidden={!open}
        className={`hidden lg:flex lg:h-full lg:shrink-0 lg:flex-col lg:overflow-hidden lg:rounded-[22px] lg:border lg:bg-card lg:shadow-2xl lg:transition-[width,opacity,transform,border-color] lg:duration-300 lg:ease-[cubic-bezier(0.22,1,0.36,1)] ${
          open
            ? "lg:w-[356px] xl:w-[376px] lg:translate-x-0 lg:border-hairline lg:opacity-100"
            : "lg:pointer-events-none lg:w-0 lg:translate-x-4 lg:border-transparent lg:opacity-0"
        }`}
      >
        <div className="flex h-full w-[356px] xl:w-[376px] min-h-0 flex-col">
          {renderPanelBody(false)}
        </div>
      </aside>

      {!open ? (
        <div className="fixed right-6 bottom-6 z-40 hidden lg:block">
          <button
            type="button"
            onClick={onOpen}
            aria-label="Open Side Finn"
            className="animate-hero-enter flex h-12 w-12 cursor-pointer items-center justify-center rounded-full border border-hairline bg-card shadow-[0_12px_30px_rgba(43,35,32,0.24)] transition-transform duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] hover:-translate-y-0.5 hover:border-teal active:scale-95"
          >
            <NenoLogo size={26}/>
          </button>
        </div>
      ) : null}

      {/* Mobile / Tablet: ONLY floating clickable Ghost icon button -> slide-over drawer (NEVER stacks over page!) */}
      {!pathname?.startsWith("/messages") ? (
        <div className="fixed right-4 bottom-[calc(5rem+env(safe-area-inset-bottom))] z-40 lg:hidden">
          <button type="button" onClick={() => setMobileDrawerOpen(true)} aria-label="Open Finn Companion" className="flex h-13 w-13 cursor-pointer items-center justify-center rounded-full border border-teal/35 bg-card shadow-[0_12px_30px_rgba(180,78,45,0.25)] transition active:scale-95">
            <NenoLogo size={28}/>
          </button>
        </div>
      ) : null}

      {mobileDrawerOpen ? (<div role="dialog" aria-modal="true" aria-label="Mobile Finn Companion" onClick={(e) => {
                if (e.target === e.currentTarget)
                    setMobileDrawerOpen(false);
            }} className="fixed inset-0 z-50 flex justify-end bg-[#211B18]/45 backdrop-blur-[1px] lg:hidden">
          <div className="h-full w-[min(372px,92vw)] border-l border-hairline bg-card shadow-2xl">
            {renderPanelBody(true)}
          </div>
        </div>) : null}
    </>);
}
