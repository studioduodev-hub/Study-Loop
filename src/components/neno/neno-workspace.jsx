import Link, { useRouter, useSearchParams } from "@/lib/navigation";
import { useEffect, useMemo, useRef, useState, } from "react";
import { NenoLogo } from "@/components/dashboard/neno-logo";
import { AppShell } from "@/components/layout/app-shell";
import {
  CheckIcon,
  CompassIcon,
  CopyIcon,
  FolderDotIcon,
  HelpCircleIcon,
  HistoryClockIcon,
  PlusIcon,
  RetryIcon,
  ShareIcon,
  SoundOnIcon,
  SoundStopIcon,
  ThumbsDownIcon,
  ThumbsUpIcon,
} from "@/components/neno/finn-icons";
import { ScreenCaptureModal } from "@/components/neno/screen-capture-modal";
import { MarkdownProse } from "@/components/shared/markdown-prose";
import { ToggleSwitch } from "@/components/shared/toggle-switch";
import { createVoiceRecognizer, speakReplyText, stopReplySpeech, } from "@/lib/student/voice";
import { createClient } from "@/lib/supabase/client";
function getExtIcon(fileType) {
    const ext = fileType.toLowerCase();
    if (ext === "py")
        return "PY";
    if (ext === "cpp")
        return "C++";
    if (ext === "pdf")
        return "PDF";
    if (ext === "docx")
        return "DOC";
    if (ext === "ppt" || ext === "pptx")
        return "PPT";
    return "TXT";
}
const TEXT_UPLOAD_EXTS = new Set(["py", "cpp", "txt"]);
const ALL_UPLOAD_EXTS = new Set([
    "py",
    "cpp",
    "txt",
    "pdf",
    "docx",
    "ppt",
    "pptx",
]);
export function NenoWorkspace({ data, initialDocId, initialQuestion, }) {
    const router = useRouter();
    const searchParams = useSearchParams();
    const isGuidedParam = searchParams.get("mode") === "guided";
    const isAutoAsk = searchParams.get("auto") === "1";
    const isCallParam = searchParams.get("call") === "1";
    const [selectedCourseId, setSelectedCourseId] = useState(searchParams.get("set") || data.courses[0]?.id || "");
    const [selectedFolderId, setSelectedFolderId] = useState("");
    const [selectedDocId, setSelectedDocId] = useState(initialDocId || "");
    const [activeSessionId, setActiveSessionId] = useState(null);
    const [sessions, setSessions] = useState(data.chatSessions ?? []);
    const [messages, setMessages] = useState([]);
    const [input, setInput] = useState("");
    const [phase, setPhase] = useState("idle");
    const [streamingMsgId, setStreamingMsgId] = useState(null);
    const [streamedChars, setStreamedChars] = useState(0);
    const [errorMsg, setErrorMsg] = useState("");
    const [statusNote, setStatusNote] = useState("");
    const [sidebarOpen, setSidebarOpen] = useState(false);
    const [chatSearchOpen, setChatSearchOpen] = useState(false);
    const [chatSearch, setChatSearch] = useState("");
    const [composerHistoryOpen, setComposerHistoryOpen] = useState(false);
    const [composerSetOpen, setComposerSetOpen] = useState(false);
    const [composerSetSearch, setComposerSetSearch] = useState("");
    const [showMorePrompts, setShowMorePrompts] = useState(false);
    const [webSearchOn, setWebSearchOn] = useState(false);
    const [voiceCallActive] = useState(isCallParam);
    const [shareToast, setShareToast] = useState(false);
    const [slashTab, setSlashTab] = useState(null);
    const [plusMenuOpen, setPlusMenuOpen] = useState(false);
    const [plusSubmenu, setPlusSubmenu] = useState(null);
    const [prefs, setPrefs] = useState({
        personalIntelligence: true,
        developerMode: true,
        activeTool: isGuidedParam ? "guided" : "standard",
        chatMode: "chat",
    });
    const [attachedFile, setAttachedFile] = useState(null);
    const [capturedImage, setCapturedImage] = useState(null);
    const [captureOpen, setCaptureOpen] = useState(false);
    const [uploadingAttach, setUploadingAttach] = useState(false);
    const [listening, setListening] = useState(false);
    const [speakingMsgId, setSpeakingMsgId] = useState(null);
    const [ttsLoadingMsgId, setTtsLoadingMsgId] = useState(null);
    const [typedGreeting, setTypedGreeting] = useState("");
    const [guidedConfirmOpen, setGuidedConfirmOpen] = useState(false);
    const [showJumpLatest, setShowJumpLatest] = useState(false);
    const [copiedMsgId, setCopiedMsgId] = useState(null);
    const [reactions, setReactions] = useState({});
    const streamTimerRef = useRef(null);
    const abortRef = useRef(null);
    const shareTimerRef = useRef(null);
    const textareaRef = useRef(null);
    const feedRef = useRef(null);
    const bottomRef = useRef(null);
    const fileInputRef = useRef(null);
    const plusRef = useRef(null);
    const recognitionRef = useRef(null);
    const autoAskedRef = useRef(false);
    useEffect(() => {
        const raf = requestAnimationFrame(() => {
            if (initialQuestion) {
                if (isAutoAsk && !autoAskedRef.current) {
                    autoAskedRef.current = true;
                    void sendToNeno(initialQuestion);
                } else {
                    setInput(initialQuestion);
                }
            }
        });
        return () => cancelAnimationFrame(raf);
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [initialQuestion]);
    useEffect(() => {
        function handleOutside(e) {
            if (plusRef.current && !plusRef.current.contains(e.target)) {
                setPlusMenuOpen(false);
                setPlusSubmenu(null);
                setComposerSetOpen(false);
                setComposerHistoryOpen(false);
            }
        }
        function handleKey(e) {
            if ((e.ctrlKey || e.metaKey) && e.key === "/") {
                e.preventDefault();
                setSlashTab("root");
            }
        if (e.key === "Escape") {
                setPlusMenuOpen(false);
                setPlusSubmenu(null);
                setSlashTab(null);
                setComposerSetOpen(false);
                setComposerHistoryOpen(false);
            }
        }
        document.addEventListener("mousedown", handleOutside);
        document.addEventListener("keydown", handleKey);
        return () => {
            document.removeEventListener("mousedown", handleOutside);
            document.removeEventListener("keydown", handleKey);
        };
    }, []);
    useEffect(() => {
        if (messages.length > 0)
            return;
        const full = prefs.activeTool === "guided"
            ? "What should we walk through?"
            : "How can I help you learn?";
        let idx = 0;
        setTypedGreeting("");
        const id = window.setInterval(() => {
            idx += 1;
            setTypedGreeting(full.slice(0, idx));
            if (idx >= full.length) {
                window.clearInterval(id);
            }
        }, 32);
        return () => window.clearInterval(id);
    }, [messages.length, prefs.activeTool]);
    useEffect(() => {
        const timerId = shareTimerRef.current;
        return () => {
            if (streamTimerRef.current)
                window.clearInterval(streamTimerRef.current);
            if (timerId)
                window.clearTimeout(timerId);
            abortRef.current?.abort();
            recognitionRef.current?.stop();
        };
    }, []);
    useEffect(() => {
        const el = feedRef.current;
        if (!el) {
            bottomRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
            return;
        }
        const distFromBottom = el.scrollHeight - el.scrollTop - el.clientHeight;
        if (distFromBottom < 180 || phase === "thinking") {
            bottomRef.current?.scrollIntoView({ behavior: phase === "working" ? "auto" : "smooth", block: "end" });
        }
    }, [messages, phase, streamedChars]);
    const scopedFolders = useMemo(() => {
        if (!selectedCourseId)
            return data.folders;
        return data.folders.filter((f) => !f.courseId || f.courseId === selectedCourseId);
    }, [data.folders, selectedCourseId]);
    const scopedDocs = useMemo(() => {
        return data.documents.filter((d) => {
            if (selectedCourseId && d.courseId !== selectedCourseId)
                return false;
            if (selectedFolderId && d.folderId !== selectedFolderId)
                return false;
            return true;
        });
    }, [data.documents, selectedCourseId, selectedFolderId]);
    const filteredSessions = useMemo(() => {
        const q = chatSearch.trim().toLowerCase();
        if (!q)
            return sessions;
        return sessions.filter((s) => s.title.toLowerCase().includes(q));
    }, [sessions, chatSearch]);
    const activeFolderObj = useMemo(() => data.folders.find((f) => f.id === selectedFolderId) ?? null, [data.folders, selectedFolderId]);
    const activeDocObj = useMemo(() => data.documents.find((d) => d.id === selectedDocId) ?? null, [data.documents, selectedDocId]);
    function startProgressiveWrite(msgId, fullText, autoSpeak = false) {
        if (streamTimerRef.current)
            window.clearInterval(streamTimerRef.current);
        setStreamingMsgId(msgId);
        setStreamedChars(0);
        setPhase("working");
        const step = Math.max(8, Math.ceil(fullText.length / 40));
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
        }, 24);
    }
    async function refreshSessionList() {
        try {
            const res = await fetch("/api/chat-sessions", { cache: "no-store" });
            if (!res.ok)
                return;
            const body = (await res.json());
            if (body.sessions) {
                setSessions(body.sessions.map((s) => ({
                    id: s.id,
                    courseId: s.course_id,
                    title: s.title,
                    mode: s.mode,
                    updatedAt: s.updated_at,
                })));
            }
        }
        catch {
            // Ignore transient refresh failure
        }
    }
    async function loadSession(sessionId) {
        setErrorMsg("");
        setStatusNote("");
        try {
            const res = await fetch(`/api/chat-sessions?id=${encodeURIComponent(sessionId)}`, {
                cache: "no-store",
            });
            if (!res.ok) {
                setErrorMsg("Could not load chat history.");
                return;
            }
            const body = (await res.json());
            if (body.session) {
                setActiveSessionId(body.session.id);
                if (body.session.course_id) {
                    setSelectedCourseId(body.session.course_id);
                }
            }
            setMessages((body.messages ?? []).map((m) => ({
                id: String(m.id),
                sender: m.sender,
                content: m.content,
                sources: m.sources ?? undefined,
            })));
        }
        catch {
            setErrorMsg("Could not load chat history.");
        }
    }
    async function deleteSession(sessionId) {
        try {
            const res = await fetch(`/api/chat-sessions?id=${encodeURIComponent(sessionId)}`, {
                method: "DELETE",
            });
            if (!res.ok) {
                setErrorMsg("Could not delete chat session. Please try again.");
                return;
            }
            setSessions((prev) => prev.filter((s) => s.id !== sessionId));
            if (activeSessionId === sessionId) {
                handleNewChat();
            }
        }
        catch {
            setErrorMsg("Network error deleting chat session.");
        }
    }
    function stopGeneration() {
        abortRef.current?.abort();
        abortRef.current = null;
        if (streamTimerRef.current) {
            window.clearInterval(streamTimerRef.current);
            streamTimerRef.current = null;
        }
        setStreamingMsgId(null);
        setPhase("idle");
        setStatusNote("Stopped generating.");
    }
    function handleNewChat() {
        abortRef.current?.abort();
        abortRef.current = null;
        if (streamTimerRef.current)
            window.clearInterval(streamTimerRef.current);
        setActiveSessionId(null);
        setMessages([]);
        setStreamingMsgId(null);
        setPhase("idle");
        setErrorMsg("");
        setStatusNote("");
    }
    function handleInputChange(value) {
        setInput(value);
        const trimmed = value.trimStart();
        if (trimmed === "/" || trimmed === "\\") {
            setSlashTab("root");
        }
        else if (/^[\\/]folder\b/i.test(trimmed)) {
            setSlashTab("folder");
        }
        else if (/^[\\/]file\b/i.test(trimmed)) {
            setSlashTab("file");
        }
        else {
            setSlashTab(null);
        }
    }
    function pickFolderCommand(folderId, name) {
        setSelectedFolderId(folderId);
        setSlashTab(null);
        setPlusMenuOpen(false);
        setInput(`/folder "${name}" `);
    }
    function pickFileCommand(docId, title) {
        setSelectedDocId(docId);
        setSlashTab(null);
        setPlusMenuOpen(false);
        setInput(`/file "${title}" `);
    }
    async function handleFileAttach(event) {
        const file = event.target.files?.[0];
        event.target.value = "";
        setPlusMenuOpen(false);
        setPlusSubmenu(null);
        if (!file)
            return;
        const ext = file.name.split(".").pop()?.toLowerCase() ?? "";
        if (!ALL_UPLOAD_EXTS.has(ext)) {
            setErrorMsg("Supported chat files: .py, .cpp, .txt, .pdf, .docx, .ppt, .pptx");
            return;
        }
        setErrorMsg("");
        setUploadingAttach(true);
        try {
            if (TEXT_UPLOAD_EXTS.has(ext)) {
                const rawText = await file.text();
                setAttachedFile({
                    name: file.name,
                    text: rawText.slice(0, 40000),
                });
                setStatusNote(`Attached ${file.name} (${rawText.split("\n").length} lines)`);
                setUploadingAttach(false);
                return;
            }
            const supabase = createClient();
            const targetCourseId = selectedCourseId || data.courses[0]?.id;
            if (!supabase || !targetCourseId) {
                setErrorMsg("Select a Study Set first to attach PDF or Office files.");
                setUploadingAttach(false);
                return;
            }
            const safeSlug = file.name
                .toLowerCase()
                .replace(/[^a-z0-9.]+/g, "-")
                .slice(0, 50);
            const storagePath = `${data.profile.id}/${targetCourseId}/${Date.now()}-${safeSlug}`;
            const { error: upErr } = await supabase.storage
                .from("materials")
                .upload(storagePath, file, { upsert: true });
            if (upErr) {
                setErrorMsg(upErr.message || "Could not upload attached file.");
                setUploadingAttach(false);
                return;
            }
            const { data: matRow, error: insErr } = await supabase
                .from("materials")
                .insert({
                course_id: targetCourseId,
                folder_id: selectedFolderId || null,
                title: file.name,
                storage_path: storagePath,
                file_type: ext,
                editable: false,
            })
                .select("id, title")
                .single();
            if (insErr || !matRow) {
                setErrorMsg("File uploaded, but failed to register in workspace.");
                setUploadingAttach(false);
                return;
            }
            const analyzeRes = await fetch("/api/documents/analyze", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ materialId: matRow.id }),
            });
            let extractedPreview = "";
            if (analyzeRes.ok) {
                const aData = (await analyzeRes.json());
                extractedPreview = aData.extractedText ?? "";
            }
            setSelectedDocId(matRow.id);
            setAttachedFile({
                name: file.name,
                materialId: matRow.id,
                text: extractedPreview.slice(0, 40000),
            });
            setStatusNote(`Attached & indexed ${file.name} into your Study Set.`);
            router.refresh();
        }
        catch {
            setErrorMsg("Could not read attached file.");
        }
        finally {
            setUploadingAttach(false);
        }
    }
    function toggleVoiceMic() {
        if (listening) {
            recognitionRef.current?.stop();
            setListening(false);
            return;
        }
        const rec = createVoiceRecognizer({
            language: data.profile.language,
            onTranscript: (spoken) => setInput(spoken),
            onEnd: () => setListening(false),
            onError: () => setErrorMsg("Voice microphone was denied or is unavailable in this browser."),
        });
        if (!rec) {
            setErrorMsg("Voice input requires Chrome or Edge SpeechRecognition support.");
            return;
        }
        setErrorMsg("");
        recognitionRef.current = rec;
        setListening(true);
        rec.start();
    }
    async function handleSaveCodeToFiles(lang, code) {
        const targetCourseId = selectedCourseId || data.courses[0]?.id;
        if (!targetCourseId) {
            setErrorMsg("Select a Study Set first to save code.");
            return;
        }
        try {
            const res = await fetch("/api/materials/save-code", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    courseId: targetCourseId,
                    folderId: selectedFolderId || null,
                    lang,
                    code,
                }),
            });
            const payload = (await res.json());
            if (!res.ok || !payload.doc) {
                setErrorMsg(payload.error || "Could not save code snippet to Files.");
                return;
            }
            setStatusNote(`Saved "${payload.doc.title}" to Documents!`);
            router.refresh();
        }
        catch {
            setErrorMsg("Network error saving code snippet.");
        }
    }
    async function sendToNeno(text, options = {}) {
        const trimmed = text.trim();
        if (!trimmed || phase !== "idle")
            return;
        setSlashTab(null);
        setPlusMenuOpen(false);
        setErrorMsg("");
        setStatusNote("");
        if (textareaRef.current) {
            textareaRef.current.style.height = "auto";
        }
        const modeHint = prefs.activeTool === "canvas"
            ? "[Tool: Canvas — isolate complete code/document cleanly] "
            : prefs.activeTool === "deep-study"
                ? "[Tool: Deep Study — give thorough step-by-step analysis] "
                : prefs.activeTool === "guided"
                    ? "[Tool: Guided Learning — teach step by step with check question] "
                    : "";
        const effectivePrompt = `${modeHint}${trimmed}`;
        const historySource = options.historyOverride ?? messages;
        if (!options.skipUserAppend) {
            const userMsg = {
                id: `u-${Date.now()}`,
                sender: "student",
                content: trimmed,
            };
            setMessages((prev) => [...prev, userMsg]);
        }
        setInput("");
        setPhase("thinking");
        const controller = new AbortController();
        abortRef.current = controller;
        try {
            const response = await fetch("/api/neon", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                signal: controller.signal,
                body: JSON.stringify({
                    message: effectivePrompt,
                    courseId: selectedCourseId || null,
                    folderId: selectedFolderId || null,
                    materialId: attachedFile?.materialId || selectedDocId || null,
                    sessionId: activeSessionId,
                    mode: prefs.chatMode === "task" ? "plan" : "chat",
                    sideMode: false,
                    webSearch: webSearchOn,
                    documentText: attachedFile?.text || undefined,
                    documentTitle: attachedFile?.name || undefined,
                    imageBase64: capturedImage || undefined,
                    history: historySource.slice(-8).map((m) => ({
                        sender: m.sender,
                        content: m.content,
                    })),
                }),
            });
            const payload = (await response.json());
            if (!response.ok || !payload.reply) {
                setPhase("idle");
                setErrorMsg(payload.error || "Finn did not respond. Please retry.");
                return;
            }
            if (payload.sessionId) {
                setActiveSessionId(payload.sessionId);
                void refreshSessionList();
            }
            if (payload.createdFolder || payload.updatedDocument) {
                router.refresh();
            }
            setCapturedImage(null);
            const aiMsgId = `n-${Date.now()}`;
            const aiMsg = {
                id: aiMsgId,
                sender: "neon",
                content: payload.reply,
                sources: payload.sources,
                planSummary: payload.planSummary ?? null,
                humorMood: Boolean(payload.humorMood),
                createdFolder: payload.createdFolder ?? null,
                updatedDocument: payload.updatedDocument ?? null,
            };
            setMessages((prev) => [...prev, aiMsg]);
            startProgressiveWrite(aiMsgId, payload.reply, voiceCallActive);
        }
        catch (err) {
            if (err?.name === "AbortError") {
                setPhase("idle");
                return;
            }
            setPhase("idle");
            setErrorMsg("Network error reaching Finn AI.");
        }
        finally {
            if (abortRef.current === controller) {
                abortRef.current = null;
            }
        }
    }
    function handleFeedScroll() {
        const el = feedRef.current;
        if (!el)
            return;
        const distFromBottom = el.scrollHeight - el.scrollTop - el.clientHeight;
        setShowJumpLatest(distFromBottom > 140);
    }
    function handleRetryFromMsg(aiIdx) {
        if (phase !== "idle")
            return;
        for (let j = aiIdx - 1; j >= 0; j--) {
            if (messages[j]?.sender === "student") {
                const retryPrompt = messages[j].content;
                const trimmedHistory = messages.slice(0, j);
                setMessages((prev) => prev.filter((_, idx) => idx !== aiIdx));
                void sendToNeno(retryPrompt, {
                    skipUserAppend: true,
                    historyOverride: trimmedHistory,
                });
                return;
            }
        }
    }
    function handleSubmit(e) {
        e.preventDefault();
        void sendToNeno(input);
    }
    return (<AppShell activeRoute="neno" profile={data.profile} courses={data.courses} folders={data.folders} documents={data.documents} videos={data.videos} activities={data.activities} chatSessions={data.chatSessions}>
      <div className="relative flex h-full min-h-[560px] w-full min-w-0 overflow-hidden bg-card">
        {/* Mobile Drawer Backdrop */}
        {sidebarOpen ? (<div onClick={() => setSidebarOpen(false)} className="fixed inset-0 z-40 bg-black/35 lg:hidden"/>) : null}

        {/* Gemini Desktop Left Sidebar / Mobile Slide-Over Drawer */}
        {sidebarOpen ? (<aside className="fixed inset-y-0 left-0 z-50 flex w-[264px] shrink-0 flex-col border-r border-hairline bg-paper lg:static lg:z-auto">
            {/* Top Brand Row + Search & Collapse */}
            <div className="flex items-center justify-between px-3.5 pt-3.5 pb-2">
              <div className="flex items-center gap-2">
                <NenoLogo size={24}/>
                <span className="font-serif text-[17px] font-semibold text-ink">
                  Tutor Me
                </span>
              </div>
              <div className="flex items-center gap-1">
                <button type="button" onClick={() => setChatSearchOpen((v) => !v)} title="Search recent chats" aria-label="Search recent chats" className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-lg text-ink-muted hover:bg-mist hover:text-ink">
                  <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                    <circle cx="11" cy="11" r="7"/>
                    <path d="M21 21l-4.35-4.35"/>
                  </svg>
                </button>
                <button type="button" onClick={() => setSidebarOpen(false)} title="Collapse sidebar" aria-label="Collapse sidebar" className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-lg text-ink-muted hover:bg-mist hover:text-ink">
                  <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                    <rect x="3" y="3" width="18" height="18" rx="2"/>
                    <line x1="9" y1="3" x2="9" y2="21"/>
                  </svg>
                </button>
              </div>
            </div>

            {chatSearchOpen ? (<div className="px-3 pb-2">
                <input type="search" value={chatSearch} onChange={(e) => setChatSearch(e.target.value)} placeholder="Filter chats..." className="h-8 w-full rounded-lg border border-hairline bg-card px-2.5 text-xs text-ink focus:border-teal focus:outline-none"/>
              </div>) : null}

            {/* Clean Chat Action: New chat only (no extra project/nav clutter) */}
            <div className="px-2.5">
              <button type="button" onClick={handleNewChat} className="flex w-full cursor-pointer items-center gap-2.5 rounded-xl bg-mist px-3 py-2 text-[13.5px] font-semibold text-teal transition hover:opacity-90">
                <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <path d="M12 20h9M16.5 3.5a2.12 2.12 0 1 1 3 3L7 19l-4 1 1-4Z"/>
                </svg>
                New chat
              </button>
            </div>

            {/* Recent Saved Chats */}
            <div className="mt-2 border-t border-hairline px-3.5 pt-2.5 pb-1">
              <p className="m-0 text-[11px] font-semibold uppercase tracking-[0.12em] text-ink-muted">
                Recent Chats
              </p>
            </div>

            <div className="flex-1 space-y-0.5 overflow-y-auto px-2.5 pb-2">
              {filteredSessions.length === 0 ? (<p className="px-2 py-3 text-xs text-ink-muted">
                  No matching saved chats yet.
                </p>) : (filteredSessions.map((sess) => {
                const isActive = activeSessionId === sess.id;
                return (<div key={sess.id} className={`group flex items-center justify-between gap-1.5 rounded-lg px-2.5 py-1.5 text-[12.5px] transition ${isActive
                        ? "bg-mist font-semibold text-teal"
                        : "text-ink hover:bg-black/5"}`}>
                      <button type="button" onClick={() => void loadSession(sess.id)} className="flex min-w-0 flex-1 cursor-pointer items-center gap-2 text-left">
                        <span className="truncate">{sess.title}</span>
                        {sess.mode === "side" ? (<span className="shrink-0 rounded bg-black/5 px-1 py-0.5 text-[9px] font-medium text-ink-muted">
                            Side
                          </span>) : null}
                      </button>
                      <button type="button" aria-label="Delete chat session" onClick={() => void deleteSession(sess.id)} className="shrink-0 cursor-pointer rounded p-1 text-ink-muted opacity-0 transition hover:bg-alert hover:text-red-700 group-hover:opacity-100">
                        <svg className="h-3 w-3" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                          <path d="M3 6h18M8 6V4h8v2M19 6l-1 14H6L5 6"/>
                        </svg>
                      </button>
                    </div>);
            }))}
            </div>
          </aside>) : null}

        {/* Main Right Canvas */}
        <div className="flex min-w-0 w-full flex-1 flex-col overflow-x-hidden bg-card">
          {/* Top Header matching StudyFetch Chat Breadcrumb + Controls */}
          <div className="flex flex-wrap items-center justify-between gap-2 bg-card px-4 pt-3 pb-2">
            <div className="flex min-w-0 flex-wrap items-center gap-2">
              {!sidebarOpen ? (<button type="button" onClick={() => setSidebarOpen(true)} aria-label="Open chat sidebar" className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg border border-hairline bg-paper text-ink transition hover:bg-mist">
                  <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9">
                    <path d="M4 6h16M4 12h16M4 18h16"/>
                  </svg>
                </button>) : null}

              <div className="flex min-w-0 items-center gap-1.5 text-[13px]">
                <span className="max-w-[160px] truncate font-semibold text-ink">
                  {data.courses.find((c) => c.id === selectedCourseId)?.title || "All Study Sets"}
                </span>
                <span className="text-ink-muted">&gt;</span>
                <span className="max-w-[180px] truncate font-medium text-ink-muted">
                  {sessions.find((s) => s.id === activeSessionId)?.title || "New Chat"}
                </span>
              </div>

              {activeFolderObj ? (<span className="inline-flex items-center gap-1 rounded-full bg-mist px-2.5 py-0.5 text-[11px] font-medium text-teal">
                  /folder {activeFolderObj.name}
                  <button type="button" onClick={() => setSelectedFolderId("")} className="ml-1 cursor-pointer text-ink-muted hover:text-ink">
                    ×
                  </button>
                </span>) : null}

              {activeDocObj ? (<span className="inline-flex items-center gap-1 rounded-full border border-hairline bg-paper px-2.5 py-0.5 text-[11px] font-medium text-ink">
                  /file {activeDocObj.title}
                  <button type="button" onClick={() => setSelectedDocId("")} className="ml-1 cursor-pointer text-ink-muted hover:text-ink">
                    ×
                  </button>
                </span>) : null}

              {prefs.activeTool !== "standard" ? (<span className="inline-flex items-center gap-1 rounded-full bg-mist px-2.5 py-0.5 text-[11px] font-semibold text-teal">
                  {prefs.activeTool === "canvas"
                ? "Canvas Mode"
                : prefs.activeTool === "deep-study"
                    ? "Deep Study"
                    : "Guided Session"}
                  <button type="button" onClick={() => setPrefs((p) => ({ ...p, activeTool: "standard" }))} className="ml-1 cursor-pointer">
                    ×
                  </button>
                </span>) : null}
            </div>

            <div className="flex items-center gap-1 text-ink-muted">
              <button type="button" title={shareToast ? "Link copied" : "Share chat link"} aria-label="Share chat" onClick={() => {
                setShareToast(true);
                void navigator.clipboard?.writeText(window.location.href);
                window.setTimeout(() => setShareToast(false), 1600);
              }} className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-lg px-2.5 text-[12px] font-medium text-ink-muted transition-colors hover:bg-mist hover:text-ink">
                {shareToast ? <CheckIcon /> : <ShareIcon />}
                <span className="hidden sm:inline">{shareToast ? "Copied" : "Share"}</span>
              </button>
              <button type="button" title="Chat History" aria-label="Toggle chat history" onClick={() => setSidebarOpen((v) => !v)} className={`inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-lg px-2.5 text-[12px] font-medium transition-colors ${sidebarOpen ? "bg-mist text-teal" : "text-ink-muted hover:bg-mist hover:text-ink"}`}>
                <HistoryClockIcon />
                <span className="hidden sm:inline">History</span>
              </button>
              <button type="button" onClick={handleNewChat} title="New Chat" aria-label="New Chat" className="inline-flex h-8 cursor-pointer items-center gap-1 rounded-lg px-2.5 text-[12px] font-medium text-ink-muted transition-colors hover:bg-mist hover:text-ink">
                <PlusIcon />
                <span className="hidden sm:inline">New</span>
              </button>
            </div>
          </div>

          {/* Feed or Clean Video-Style Start Screen */}
          <div ref={feedRef} onScroll={handleFeedScroll} className="relative flex-1 overflow-y-auto px-4 py-8 sm:px-8">
            {messages.length === 0 ? (<div className="relative mx-auto flex min-h-full max-w-[640px] flex-col items-center justify-center py-4 text-center">
                <div className="animate-hero-enter flex flex-col items-center gap-3">
                  <div className={`flex h-20 w-20 items-center justify-center rounded-full border border-black/10 bg-[#EFD9FB] shadow-[0_10px_28px_rgba(20,20,20,0.08)] transition-transform duration-300 hover:scale-105 ${voiceCallActive ? "animate-finn-pulse" : ""}`}>
                    <NenoLogo size={68} happy/>
                  </div>
                  <p className="m-0 rounded-full border border-hairline bg-paper px-3 py-1 text-[11px] font-semibold tracking-[0.04em] text-ink-muted uppercase">
                    Tutor Me · Grounded in your notes
                  </p>
                  <h1 aria-live="polite" className="m-0 min-h-[42px] font-serif text-[2rem] font-normal tracking-[-0.02em] text-ink sm:text-[2.35rem]">
                    {typedGreeting || (prefs.activeTool === "guided" ? "What should we walk through?" : "How can I help you learn?")}
                    {typedGreeting.length < (prefs.activeTool === "guided" ? 28 : 25) ? (
                      <span className="animate-caret ml-0.5 inline-block h-7 w-[2px] bg-ink align-middle"/>
                    ) : null}
                  </h1>
                </div>

                {/* Sparky-style 2-Row Compact Prompt Pills with Grayscale -> Color Badges */}
                <div className="mt-7 flex w-full max-w-[620px] flex-wrap items-center justify-center gap-2 opacity-80 transition-opacity duration-200 hover:opacity-100 focus-within:opacity-100">
                  {(prefs.activeTool === "guided"
                ? [
                    { text: "Guide me step by step through my weakest topic", emoji: "🧭", tint: "bg-[#EFD9FB]" },
                    { text: "Test my understanding with one question at a time", emoji: "📝", tint: "bg-[#BFEEF7]" },
                    { text: "Break down the hardest concept in this set", emoji: "💡", tint: "bg-[#FCF08E]" },
                    { text: "Build a focused study session for today", emoji: "🎯", tint: "bg-[#DFF8C8]" },
                ]
                : showMorePrompts
                    ? [
                        { text: "Summarize key points from my set", emoji: "✨", tint: "bg-[#EFD9FB]" },
                        { text: "How do these topics connect?", emoji: "🔗", tint: "bg-[#BFEEF7]" },
                        { text: "Create a study plan for me", emoji: "🗓️", tint: "bg-[#FCF08E]" },
                        { text: "Quiz me on this study set", emoji: "📝", tint: "bg-[#BFEEF7]" },
                        { text: "Write clean Python code in a code box", emoji: "💻", tint: "bg-[#DFF8C8]" },
                        { text: "Write a clean C++ program example", emoji: "⚡", tint: "bg-[#DFF8C8]" },
                        { text: "Make flashcards from my notes", emoji: "🃏", tint: "bg-[#DFF8C8]" },
                        { text: "What should I learn first from start to finish?", emoji: "🎯", tint: "bg-[#FCF08E]" },
                    ]
                    : [
                        { text: "Summarize key points from my set", emoji: "✨", tint: "bg-[#EFD9FB]" },
                        { text: "How do these topics connect?", emoji: "🔗", tint: "bg-[#BFEEF7]" },
                        { text: "Create a study plan for me", emoji: "🗓️", tint: "bg-[#FCF08E]" },
                        { text: "Quiz me on this study set", emoji: "📝", tint: "bg-[#BFEEF7]" },
                        { text: "Write clean Python code in a code box", emoji: "💻", tint: "bg-[#DFF8C8]" },
                        { text: "What should I learn first from start to finish?", emoji: "🎯", tint: "bg-[#FCF08E]" },
                    ]).map((item, idx) => (<button key={item.text} type="button" style={{ animationDelay: `${idx * 20}ms` }} onClick={() => void sendToNeno(item.text)} className="group animate-hero-enter inline-flex cursor-pointer items-center gap-2 rounded-2xl border border-hairline bg-card px-3 py-1.5 text-[12.5px] font-medium text-ink transition-all duration-200 hover:-translate-y-0.5 hover:border-ink/40 hover:shadow-[0_6px_16px_rgba(20,20,20,0.08)] active:translate-y-0 active:scale-[0.98]">
                      <span aria-hidden="true" className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[11px] grayscale transition-[filter] duration-200 group-hover:grayscale-0 ${item.tint}`}>
                        {item.emoji}
                      </span>
                      <span>{item.text}</span>
                    </button>))}
                </div>

                {prefs.activeTool !== "guided" ? (<button type="button" onClick={() => setShowMorePrompts((v) => !v)} className="mt-2.5 cursor-pointer text-[11.5px] font-medium text-ink-muted hover:text-ink">
                    {showMorePrompts ? "Show Less" : "View More"}
                  </button>) : null}

                <button type="button" onClick={() => setPrefs((p) => ({
                ...p,
                activeTool: p.activeTool === "guided" ? "standard" : "guided",
            }))} className={`mt-5 inline-flex cursor-pointer items-center gap-1.5 rounded-full border px-4 py-1.5 text-xs font-semibold transition-colors ${prefs.activeTool === "guided"
                ? "border-teal bg-teal text-on"
                : "border-hairline bg-paper text-ink hover:border-ink/30 hover:bg-mist"}`}>
                  <CompassIcon size={14} />
                  <span>{prefs.activeTool === "guided" ? "Guided Session Active" : "Start a Guided Session →"}</span>
                </button>
              </div>) : (<div className="mx-auto w-full max-w-[760px] min-w-0 space-y-6">
                {messages.map((msg, msgIdx) => {
                const isStreaming = streamingMsgId === msg.id;
                const shownText = isStreaming
                    ? msg.content.slice(0, streamedChars)
                    : msg.content;
                return (<div key={msg.id} className={`animate-finn-msg flex min-w-0 flex-col gap-2 ${msg.sender === "student" ? "items-end" : "items-start"}`}>
                      {msg.sender === "student" ? (
                        <div className="max-w-[min(480px,86%)] rounded-2xl border border-hairline bg-paper px-4 py-2.5 font-serif text-[15.5px] leading-snug text-ink">
                          <p className="m-0 whitespace-pre-wrap break-words">{msg.content}</p>
                        </div>
                      ) : (
                        <div className="flex w-full min-w-0 items-start gap-3 py-0.5 font-serif text-[15.5px] leading-[1.7] text-ink">
                          <span className="mt-0.5 shrink-0">
                            <NenoLogo size={32} happy={speakingMsgId === msg.id}/>
                          </span>
                          <div className="min-w-0 flex-1 space-y-2.5">
                          {/* Inline Study Progress Inspection Card matching part_01.mp4 */}
                          {msg.planSummary ? (
                            <div className="rounded-xl border border-hairline bg-paper/80 px-4 py-3 text-[12.5px]">
                              <div className="flex flex-wrap items-center justify-between gap-2">
                                <span className="font-semibold text-ink">
                                  Study progress · {msg.planSummary.setTitle}
                                </span>
                                <span className="font-mono text-[11px] text-ink-muted">
                                  {msg.planSummary.totalTopics > 0
                                    ? `${msg.planSummary.completedTopics} of ${msg.planSummary.totalTopics} topics complete`
                                    : `${msg.planSummary.materialCount} materials indexed`}
                                </span>
                              </div>
                              {msg.planSummary.upNext ? (
                                <p className="m-0 mt-1 text-[12px] text-ink-muted">
                                  Up Next: <strong className="font-medium text-ink">{msg.planSummary.upNext}</strong>
                                </p>
                              ) : null}
                            </div>
                          ) : null}

                          <div className="min-w-0 w-full">
                            <MarkdownProse content={shownText} onSaveCode={(lang, code) => void handleSaveCodeToFiles(lang, code)}/>
                            {isStreaming ? (<span className="animate-caret ml-1 inline-block h-4 w-[2px] rounded-full bg-teal align-middle"/>) : null}
                          </div>

                          {!isStreaming && Array.isArray(msg.sources) && msg.sources.length > 0 ? (
                            <div className="flex flex-wrap items-center gap-1.5 pt-1">
                              <span className="text-[11px] font-semibold uppercase tracking-[0.06em] text-ink-subtle">Sources:</span>
                              {msg.sources.slice(0, 5).map((src, sIdx) => {
                                const label = typeof src === "string" ? src : `${src.title || src.file || "Material"}${src.page ? ` · p.${src.page}` : ""}`;
                                return (
                                  <span key={`${msg.id}-src-${sIdx}`} className="inline-flex items-center gap-1 rounded-full border border-hairline bg-paper px-2.5 py-0.5 text-[11px] font-medium text-ink-muted transition-colors hover:border-teal/40 hover:bg-mist hover:text-ink">
                                    {label}
                                  </span>
                                );
                              })}
                            </div>
                          ) : null}

                          {!isStreaming ? (<div className="flex flex-wrap items-center gap-0.5 pt-0.5 font-sans text-[11.5px] text-ink-muted">
                              <button type="button" title="Copy response" aria-label="Copy response" onClick={() => {
                                void navigator.clipboard?.writeText(msg.content);
                                setCopiedMsgId(msg.id);
                                window.setTimeout(() => setCopiedMsgId((c) => (c === msg.id ? null : c)), 1400);
                            }} className={`inline-flex h-7 cursor-pointer items-center gap-1 rounded-md px-2 transition-all duration-150 hover:bg-paper hover:text-ink active:scale-95 ${copiedMsgId === msg.id ? "animate-finn-pop text-ink" : ""}`}>
                                {copiedMsgId === msg.id ? <CheckIcon size={13} /> : <CopyIcon size={13} />}
                                {copiedMsgId === msg.id ? <span>Copied</span> : null}
                              </button>
                              <button type="button" title="Helpful" aria-label="Like response" onClick={() => setReactions((r) => ({ ...r, [msg.id]: r[msg.id] === "up" ? null : "up" }))} className={`inline-flex h-7 w-7 cursor-pointer items-center justify-center rounded-md transition-all duration-150 hover:bg-paper active:scale-90 ${reactions[msg.id] === "up" ? "animate-finn-pop text-emerald-600" : "hover:text-emerald-600"}`}>
                                <ThumbsUpIcon size={13} filled={reactions[msg.id] === "up"} />
                              </button>
                              <button type="button" title="Not helpful" aria-label="Dislike response" onClick={() => setReactions((r) => ({ ...r, [msg.id]: r[msg.id] === "down" ? null : "down" }))} className={`inline-flex h-7 w-7 cursor-pointer items-center justify-center rounded-md transition-all duration-150 hover:bg-paper active:scale-90 ${reactions[msg.id] === "down" ? "animate-finn-pop text-red-600" : "hover:text-red-600"}`}>
                                <ThumbsDownIcon size={13} filled={reactions[msg.id] === "down"} />
                              </button>
                              <button type="button" title="Regenerate response" aria-label="Retry response" onClick={() => handleRetryFromMsg(msgIdx)} disabled={phase !== "idle"} className="inline-flex h-7 w-7 cursor-pointer items-center justify-center rounded-md transition-colors hover:bg-paper hover:text-sky-600 disabled:opacity-45">
                                <RetryIcon size={13} />
                              </button>
                              <button type="button" aria-busy={ttsLoadingMsgId === msg.id} title={speakingMsgId === msg.id ? "Stop speaking" : "Speak aloud"} aria-label={speakingMsgId === msg.id || ttsLoadingMsgId === msg.id ? "Stop speaking" : "Speak aloud"} onClick={() => {
                                if (speakingMsgId === msg.id || ttsLoadingMsgId === msg.id) {
                                    stopReplySpeech();
                                    setTtsLoadingMsgId(null);
                                    setSpeakingMsgId(null);
                                }
                                else {
                                    setTtsLoadingMsgId(msg.id);
                                    void speakReplyText(msg.content, (playing) => {
                                        setTtsLoadingMsgId(null);
                                        setSpeakingMsgId(playing ? msg.id : null);
                                    });
                                }
                            }} className={`inline-flex h-7 cursor-pointer items-center gap-1 rounded-md px-2 transition-colors ${speakingMsgId === msg.id || ttsLoadingMsgId === msg.id
                                ? "bg-[#BFEEF7]/65 font-semibold text-[#141414]"
                                : "hover:bg-paper hover:text-sky-600"}`}>
                                {ttsLoadingMsgId === msg.id ? (
                                  <span className="inline-block h-3 w-3 animate-spin rounded-full border-2 border-current border-t-transparent" />
                                ) : speakingMsgId === msg.id ? (
                                  <SoundStopIcon size={13} />
                                ) : (
                                  <SoundOnIcon size={13} />
                                )}
                                {speakingMsgId === msg.id ? <span>Stop</span> : null}
                              </button>
                              <button type="button" disabled={phase !== "idle"} onClick={() => void sendToNeno("I don't understand this part yet — break it down much more simply with an example.")} className="inline-flex h-7 cursor-pointer items-center gap-1 rounded-md px-2 transition-colors hover:bg-paper hover:text-amber-600 disabled:opacity-45">
                                <HelpCircleIcon size={13} />
                                <span>I don&apos;t understand</span>
                              </button>

                              {msg.createdFolder ? (<Link href="/documents" className="ml-1 rounded-md bg-mist px-2.5 py-0.5 text-[11px] font-medium text-teal">
                                  Created Folder: {msg.createdFolder.name} →
                                </Link>) : null}

                              {msg.updatedDocument ? (<Link href={`/documents/${msg.updatedDocument.id}`} className="ml-1 rounded-md bg-mist px-2.5 py-0.5 text-[11px] font-medium text-teal">
                                  Saved File: {msg.updatedDocument.title} →
                                </Link>) : null}
                            </div>) : null}
                          </div>
                        </div>
                      )}
                    </div>);
            })}

                {phase === "thinking" ? (<div role="status" aria-live="polite" className="animate-finn-msg flex items-center gap-3 py-1.5 text-[14px]">
                    <span className="animate-finn-pulse flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-black/10 bg-[#EFD9FB]">
                      <NenoLogo size={24} working/>
                    </span>
                    <span className="font-serif italic">
                      <span className="finn-thinking-text font-medium">Thinking</span>
                      <span className="animate-dot-loading text-ink" style={{ animationDelay: "0ms" }}>.</span>
                      <span className="animate-dot-loading text-ink" style={{ animationDelay: "200ms" }}>.</span>
                      <span className="animate-dot-loading text-ink" style={{ animationDelay: "400ms" }}>.</span>
                    </span>
                  </div>) : null}

                <div ref={bottomRef}/>
              </div>)}

            {showJumpLatest ? (<button type="button" onClick={() => bottomRef.current?.scrollIntoView({ behavior: "smooth" })} className="sticky bottom-3 left-1/2 -translate-x-1/2 cursor-pointer rounded-full border border-hairline bg-ink px-4 py-1.5 text-[12px] font-semibold text-paper shadow-lg transition hover:opacity-95">
                ↓ Jump to latest
              </button>) : null}
          </div>

          {/* Seamless Composer Footer */}
          <div className="relative bg-card px-4 pt-1.5 pb-3.5 sm:px-8">
            <div className="mx-auto max-w-[780px]">
              {/* Slash Command Popup (/folder & /file) */}
              {slashTab ? (<div className="mb-2.5 rounded-2xl border border-hairline bg-card p-2.5 shadow-xl">
                  {slashTab === "root" ? (<div className="space-y-1">
                      <p className="px-2 py-1 text-[11px] font-semibold uppercase tracking-[0.14em] text-ink-muted">
                        Slash Commands
                      </p>
                      <button type="button" onClick={() => setSlashTab("folder")} className="flex w-full cursor-pointer items-center justify-between rounded-xl px-3 py-2 text-left text-sm transition hover:bg-mist">
                        <span>
                          <strong className="font-mono text-teal">/folder</strong>{" "}
                          — Run an action inside a study folder
                        </span>
                        <span className="text-xs text-ink-muted">
                          {scopedFolders.length} folders
                        </span>
                      </button>
                      <button type="button" onClick={() => setSlashTab("file")} className="flex w-full cursor-pointer items-center justify-between rounded-xl px-3 py-2 text-left text-sm transition hover:bg-mist">
                        <span>
                          <strong className="font-mono text-teal">/file</strong>{" "}
                          — Read, edit, or analyze a document or code file
                        </span>
                        <span className="text-xs text-ink-muted">
                          {scopedDocs.length} files
                        </span>
                      </button>
                    </div>) : slashTab === "folder" ? (<div className="max-h-48 space-y-1 overflow-y-auto">
                      <div className="flex items-center justify-between px-2 py-1">
                        <span className="text-[11px] font-semibold uppercase tracking-[0.14em] text-ink-muted">
                          Pick Folder
                        </span>
                        <button type="button" onClick={() => setSlashTab(null)} className="cursor-pointer text-xs text-ink-muted">
                          Close
                        </button>
                      </div>
                      {scopedFolders.length === 0 ? (<p className="px-2 py-2 text-xs text-ink-muted">
                          No folders in this Study Set yet.
                        </p>) : (scopedFolders.map((folder) => (<button key={folder.id} type="button" onClick={() => pickFolderCommand(folder.id, folder.name)} className="flex w-full cursor-pointer items-center justify-between rounded-xl px-3 py-1.5 text-left text-sm transition hover:bg-mist">
                            <span className="font-medium text-ink">
                              /folder {folder.name}
                            </span>
                          </button>)))}
                    </div>) : (<div className="max-h-48 space-y-1 overflow-y-auto">
                      <div className="flex items-center justify-between px-2 py-1">
                        <span className="text-[11px] font-semibold uppercase tracking-[0.14em] text-ink-muted">
                          Pick File
                        </span>
                        <button type="button" onClick={() => setSlashTab(null)} className="cursor-pointer text-xs text-ink-muted">
                          Close
                        </button>
                      </div>
                      {scopedDocs.length === 0 ? (<p className="px-2 py-2 text-xs text-ink-muted">
                          No files in this Study Set yet.
                        </p>) : (scopedDocs.map((doc) => (<button key={doc.id} type="button" onClick={() => pickFileCommand(doc.id, doc.title)} className="flex w-full cursor-pointer items-center justify-between gap-2 rounded-xl px-3 py-1.5 text-left text-sm transition hover:bg-mist">
                            <span className="truncate font-medium text-ink">
                              {doc.title}
                            </span>
                            <span className="shrink-0 rounded bg-black/5 px-1.5 py-0.5 text-[10px] font-semibold text-ink-muted">
                              {getExtIcon(doc.fileType)}
                            </span>
                          </button>)))}
                    </div>)}
                </div>) : null}

              {errorMsg ? (<p className="mb-2 text-xs font-medium text-red-700">{errorMsg}</p>) : null}
              {statusNote ? (<p className="mb-2 text-xs font-medium text-teal">{statusNote}</p>) : null}

              {attachedFile ? (<div className="mb-2 mr-2 inline-flex items-center gap-2 rounded-full border border-hairline bg-card px-3 py-1 text-xs font-medium text-ink">
                  <span>Attached: {attachedFile.name}</span>
                  <button type="button" onClick={() => setAttachedFile(null)} className="cursor-pointer text-ink-muted hover:text-ink">
                    ×
                  </button>
                </div>) : null}

              {capturedImage ? (<div className="mb-2 inline-flex items-center gap-2 rounded-full border border-teal/40 bg-mist px-3 py-1 text-xs font-medium text-teal">
                  <span>Screen Area Captured</span>
                  <button type="button" onClick={() => setCapturedImage(null)} className="cursor-pointer text-teal hover:opacity-75">
                    ×
                  </button>
                </div>) : null}

              <form onSubmit={handleSubmit}>
                <input ref={fileInputRef} type="file" accept=".py,.cpp,.txt,.pdf,.docx,.ppt,.pptx" onChange={(e) => void handleFileAttach(e)} className="hidden"/>

                <div ref={plusRef} className="relative">
                  {/* Searchable Set Picker + History Strip right above Composer matching part_00.mp4 / part_01.mp4 */}
                  <div className="mb-1.5 flex items-center justify-between gap-2 px-1">
                    <div className="relative flex items-center gap-1.5">
                      <button type="button" onClick={() => {
                        setComposerSetOpen((v) => !v);
                        setComposerHistoryOpen(false);
                      }} className="inline-flex h-7 cursor-pointer items-center gap-1.5 rounded-lg px-2 text-[12px] font-medium text-ink hover:bg-mist/70">
                        <FolderDotIcon size={13} />
                        <span className="max-w-[180px] truncate">
                          {data.courses.find((c) => c.id === selectedCourseId)?.title || "All Study Sets"}
                        </span>
                        <span className="text-[10px] text-ink-muted">↻</span>
                      </button>

                      {composerSetOpen ? (<div className="animate-flyout absolute bottom-full left-0 z-40 mb-1.5 w-64 rounded-2xl border border-hairline bg-card p-2 shadow-2xl">
                          <input type="search" value={composerSetSearch} onChange={(e) => setComposerSetSearch(e.target.value)} placeholder="Search study sets..." className="mb-1.5 h-8 w-full rounded-lg border border-hairline bg-paper px-2.5 text-xs text-ink focus:border-teal focus:outline-none"/>
                          <div className="max-h-48 space-y-0.5 overflow-y-auto">
                            <button type="button" onClick={() => {
                              setSelectedCourseId("");
                              setSelectedFolderId("");
                              setSelectedDocId("");
                              setComposerSetOpen(false);
                            }} className={`flex w-full cursor-pointer items-center justify-between rounded-lg px-2.5 py-1.5 text-left text-xs font-medium ${!selectedCourseId ? "bg-mist text-teal" : "text-ink hover:bg-mist/60"}`}>
                              <span>All Study Sets</span>
                              {!selectedCourseId ? <span>✓</span> : null}
                            </button>
                            {data.courses
                              .filter((c) => !composerSetSearch.trim() || c.title.toLowerCase().includes(composerSetSearch.toLowerCase()))
                              .map((course) => (<button key={course.id} type="button" onClick={() => {
                                setSelectedCourseId(course.id);
                                setSelectedFolderId("");
                                setSelectedDocId("");
                                setComposerSetOpen(false);
                              }} className={`flex w-full cursor-pointer items-center justify-between rounded-lg px-2.5 py-1.5 text-left text-xs font-medium ${selectedCourseId === course.id ? "bg-mist text-teal" : "text-ink hover:bg-mist/60"}`}>
                                <span className="truncate">{course.title}</span>
                                {selectedCourseId === course.id ? <span>✓</span> : null}
                              </button>))}
                          </div>
                          <div className="mt-1.5 border-t border-hairline pt-1.5">
                            <button type="button" onClick={() => {
                              setComposerSetOpen(false);
                              setSlashTab("file");
                            }} className="block w-full cursor-pointer rounded-lg px-2.5 py-1.5 text-left text-[11.5px] font-medium text-ink-muted hover:bg-mist hover:text-ink">
                              Find a material to attach...
                            </button>
                          </div>
                        </div>) : null}
                    </div>

                    <div className="relative">
                      <button type="button" onClick={() => {
                        setComposerHistoryOpen((v) => !v);
                        setComposerSetOpen(false);
                      }} className="inline-flex h-7 cursor-pointer items-center gap-1.5 rounded-lg px-2 text-[12px] font-medium text-ink-muted hover:bg-mist/70 hover:text-ink">
                        <HistoryClockIcon size={13} />
                        <span>History</span>
                      </button>

                      {composerHistoryOpen ? (<div className="animate-flyout absolute right-0 bottom-full z-40 mb-1.5 w-72 rounded-2xl border border-hairline bg-card p-2.5 shadow-2xl">
                          <input type="search" value={chatSearch} onChange={(e) => setChatSearch(e.target.value)} placeholder="Search..." className="mb-2 h-8 w-full rounded-lg border border-hairline bg-paper px-2.5 text-xs text-ink focus:border-teal focus:outline-none"/>
                          <div className="max-h-52 space-y-0.5 overflow-y-auto">
                            {filteredSessions.length === 0 ? (<p className="py-3 text-center text-xs text-ink-muted">No saved chats yet.</p>) : (filteredSessions.slice(0, 10).map((sess) => (<button key={sess.id} type="button" onClick={() => {
                              setComposerHistoryOpen(false);
                              void loadSession(sess.id);
                            }} className={`block w-full cursor-pointer truncate rounded-lg px-2.5 py-1.5 text-left text-xs font-medium ${activeSessionId === sess.id ? "bg-mist text-teal" : "text-ink hover:bg-mist/60"}`}>
                                {sess.title}
                              </button>)))}
                          </div>
                        </div>) : null}
                    </div>
                  </div>

                  {/* StudyFetch-style "+" Floating Tools & Upload Menu */}
                  {plusMenuOpen ? (<div className="animate-hero-enter absolute bottom-full left-0 z-40 mb-2 flex flex-wrap items-end gap-2">
                      <div className="w-56 rounded-2xl border border-hairline bg-card p-1.5 text-[12.5px] shadow-[0_18px_40px_rgba(43,35,32,0.18)]">
                        <button type="button" onClick={() => {
                          setPlusMenuOpen(false);
                          setCaptureOpen(true);
                        }} className="flex w-full cursor-pointer items-center gap-2 rounded-xl px-3 py-2 text-left font-medium text-ink hover:bg-mist">
                          <span>Add Image / Screen</span>
                        </button>
                        <button type="button" onClick={() => {
                          setWebSearchOn((v) => !v);
                          setPlusMenuOpen(false);
                        }} className={`flex w-full cursor-pointer items-center justify-between rounded-xl px-3 py-2 text-left font-medium hover:bg-mist ${webSearchOn ? "text-teal" : "text-ink"}`}>
                          <span>Web Search</span>
                          {webSearchOn ? <span>On ✓</span> : null}
                        </button>
                        <button type="button" onClick={() => setPlusSubmenu((s) => (s === "prompts" ? null : "prompts"))} className="flex w-full cursor-pointer items-center justify-between rounded-xl px-3 py-2 text-left font-medium text-ink hover:bg-mist">
                          <span>Prompts</span>
                          <span className="text-ink-muted">›</span>
                        </button>
                        <button type="button" onClick={() => setPlusSubmenu((s) => (s === "uploads" ? null : "uploads"))} className="flex w-full cursor-pointer items-center justify-between rounded-xl px-3 py-2 text-left font-medium text-ink hover:bg-mist">
                          <span>Select Materials</span>
                          <span className="text-ink-muted">›</span>
                        </button>
                        <button type="button" onClick={() => fileInputRef.current?.click()} className="flex w-full cursor-pointer items-center gap-2 rounded-xl px-3 py-2 text-left font-medium text-ink hover:bg-mist">
                          <span>Upload Materials (.py, .cpp, PDF)</span>
                        </button>
                        <button type="button" onClick={() => setPlusSubmenu((s) => (s === "tools" ? null : "tools"))} className="flex w-full cursor-pointer items-center justify-between rounded-xl px-3 py-2 text-left font-medium text-ink hover:bg-mist">
                          <span>Study Modes</span>
                          <span className="text-ink-muted">›</span>
                        </button>
                      </div>

                      {plusSubmenu === "prompts" ? (<div className="w-60 rounded-2xl border border-hairline bg-card p-1.5 text-[12.5px] shadow-xl">
                          {[
                            "Give me a start-to-end roadmap for this set",
                            "Quiz me with 5 hard conceptual questions",
                            "Write clean Python/C++ starter code for this topic",
                          ].map((tpl) => (<button key={tpl} type="button" onClick={() => {
                              setPlusMenuOpen(false);
                              setPlusSubmenu(null);
                              void sendToNeno(tpl);
                            }} className="block w-full cursor-pointer rounded-xl px-3 py-2 text-left font-medium text-ink hover:bg-mist">
                              {tpl}
                            </button>))}
                        </div>) : null}

                      {plusSubmenu === "uploads" ? (<div className="w-52 rounded-2xl border border-hairline bg-card p-1.5 text-[12.5px] shadow-xl">
                          <button type="button" onClick={() => {
                    setPlusMenuOpen(false);
                    setSlashTab("folder");
                }} className="flex w-full cursor-pointer items-center gap-2 rounded-xl px-3 py-2 text-left font-medium text-ink hover:bg-mist">
                            Folder (/folder)
                          </button>
                          <button type="button" onClick={() => {
                    setPlusMenuOpen(false);
                    setSlashTab("file");
                }} className="flex w-full cursor-pointer items-center gap-2 rounded-xl px-3 py-2 text-left font-medium text-ink hover:bg-mist">
                            Workspace File (/file)
                          </button>
                          <button type="button" onClick={() => fileInputRef.current?.click()} className="flex w-full cursor-pointer items-center gap-2 rounded-xl px-3 py-2 text-left font-medium text-ink hover:bg-mist">
                            Import code (.py / .cpp)
                          </button>
                        </div>) : null}

                      {plusSubmenu === "tools" ? (<div className="w-56 rounded-2xl border border-hairline bg-card p-1.5 text-[12.5px] shadow-xl">
                          {[
                    { id: "canvas", label: "Canvas (Code & Docs)" },
                    { id: "deep-study", label: "Deep study" },
                    { id: "guided", label: "Guided learning" },
                ].map((tool) => (<button key={tool.id} type="button" onClick={() => {
                        setPrefs((p) => ({
                            ...p,
                            activeTool: tool.id,
                        }));
                        setPlusMenuOpen(false);
                        setPlusSubmenu(null);
                    }} className={`flex w-full cursor-pointer items-center justify-between rounded-xl px-3 py-2 text-left font-medium ${prefs.activeTool === tool.id
                        ? "bg-mist text-teal"
                        : "text-ink hover:bg-mist"}`}>
                              <span>{tool.label}</span>
                            </button>))}
                          <div className="mt-1 flex items-center justify-between rounded-xl border-t border-hairline px-3 py-2 text-ink hover:bg-mist">
                            <span className="font-medium">Personal Intelligence</span>
                            <ToggleSwitch
                              label="Personal Intelligence"
                              checked={prefs.personalIntelligence}
                              onChange={(checked) => setPrefs((p) => ({
                                ...p,
                                personalIntelligence: checked,
                              }))}
                            />
                          </div>
                        </div>) : null}
                    </div>) : null}

                  <div className="rounded-2xl border border-hairline bg-paper/75 px-3.5 py-2.5 shadow-[0_2px_12px_rgba(43,35,32,0.03)] focus-within:border-teal/55 focus-within:bg-card">
                    <textarea
                      ref={textareaRef}
                      rows={1}
                      value={input}
                      onChange={(e) => {
                        handleInputChange(e.target.value);
                        e.target.style.height = "auto";
                        e.target.style.height = `${Math.min(e.target.scrollHeight, 144)}px`;
                      }}
                      onKeyDown={(e) => {
                        if (e.key === "Enter" && !e.shiftKey) {
                          e.preventDefault();
                          e.currentTarget.style.height = "auto";
                          void sendToNeno(input);
                        }
                      }}
                      placeholder="Ask your AI tutor anything, or type /folder or /file..."
                      className="min-h-[36px] max-h-[144px] w-full resize-none overflow-y-auto bg-transparent px-1 py-1 text-[14px] leading-relaxed text-ink placeholder:text-ink-muted focus:outline-none"
                    />

                    <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-1">
                        <button type="button" title="Attach, search, prompts & tools" aria-label="Open Finn plus menu" disabled={uploadingAttach} onClick={() => setPlusMenuOpen((v) => !v)} className="flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-lg text-[16px] font-medium text-ink-muted transition hover:bg-mist hover:text-ink disabled:opacity-50">
                          {uploadingAttach ? "…" : plusMenuOpen ? "×" : "+"}
                        </button>
                        <button type="button" onClick={() => {
                          if (messages.length > 0 && prefs.activeTool !== "guided") {
                              setGuidedConfirmOpen(true);
                          } else {
                              setPrefs((p) => ({ ...p, activeTool: p.activeTool === "guided" ? "standard" : "guided" }));
                          }
                        }} aria-pressed={prefs.activeTool === "guided"} className={`inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-lg px-2.5 text-[12px] font-medium transition ${prefs.activeTool === "guided" ? "bg-[#EFD9FB] text-[#141414]" : "text-ink-muted hover:bg-mist hover:text-ink"}`}>
                          <CompassIcon size={14} />
                          <span>Guided</span>
                        </button>
                        {webSearchOn ? (<button type="button" onClick={() => setWebSearchOn(false)} className="inline-flex h-8 cursor-pointer items-center gap-1 rounded-lg bg-mist px-2.5 text-[11.5px] font-medium text-teal">
                            Web ×
                          </button>) : null}
                      </div>

                      <div className="flex items-center gap-1.5">
                        <button type="button" onClick={toggleVoiceMic} aria-label={listening ? "Stop voice input" : "Start voice input"} title="Voice input" className={`flex h-8 shrink-0 cursor-pointer items-center justify-center rounded-lg transition ${listening
                ? "gap-1 bg-mist px-2.5 text-teal"
                : "w-8 text-ink-muted hover:bg-mist hover:text-ink"}`}>
                          {listening ? (
                            <span className="flex h-3.5 items-end gap-0.5" aria-hidden="true">
                              <span className="animate-sound-bar h-3 w-1 rounded-full bg-teal"/>
                              <span className="animate-sound-bar h-3.5 w-1 rounded-full bg-teal" style={{ animationDelay: "150ms" }}/>
                              <span className="animate-sound-bar h-2 w-1 rounded-full bg-teal" style={{ animationDelay: "300ms" }}/>
                            </span>
                          ) : (
                            <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                              <path d="M12 2a3 3 0 0 0-3 3v7a3 3 0 0 0 6 0V5a3 3 0 0 0-3-3Z"/>
                              <path d="M19 10v2a7 7 0 0 1-14 0v-2"/>
                              <line x1="12" y1="19" x2="12" y2="22"/>
                            </svg>
                          )}
                        </button>

                        {phase !== "idle" ? (
                          <button type="button" onClick={stopGeneration} aria-label="Stop generating" title="Stop generating" className="flex h-8 shrink-0 cursor-pointer items-center gap-1.5 rounded-lg bg-teal px-2.5 text-[12px] font-semibold text-on transition-all duration-200 hover:-translate-y-0.5 hover:opacity-95 active:scale-95">
                            <span className="h-2.5 w-2.5 rounded-[2px] bg-on"/>
                            <span>Stop</span>
                          </button>
                        ) : (
                          <button type="submit" disabled={!input.trim()} aria-label="Send to Finn" className="flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-lg bg-ink text-paper transition-all duration-200 hover:-translate-y-0.5 hover:bg-teal disabled:translate-y-0 disabled:opacity-35 disabled:hover:bg-ink active:scale-95">
                            <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                              <path d="M12 19V5M6 11l6-6 6 6"/>
                            </svg>
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                </div>
              </form>
            </div>
          </div>
        </div>
      </div>

      <ScreenCaptureModal open={captureOpen} onClose={() => setCaptureOpen(false)} onCapture={(url) => {
            setCapturedImage(url);
            setStatusNote("Screen area attached — ask Finn what's on your screen.");
        }}/>
      {guidedConfirmOpen ? (
        <div role="dialog" aria-modal="true" onClick={(e) => { if (e.target === e.currentTarget) setGuidedConfirmOpen(false); }} className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4 backdrop-blur-[2px]">
          <div className="animate-slide-up w-full max-w-[380px] space-y-4 rounded-3xl border border-hairline bg-card p-6 shadow-2xl">
            <h2 className="m-0 font-serif text-[20px] font-medium text-ink">Start a Guided session?</h2>
            <p className="m-0 text-[13.5px] leading-relaxed text-ink-muted">
              Your current chat stays saved in History, and Finn will start a fresh step-by-step Guided session.
            </p>
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setGuidedConfirmOpen(false)} className="h-9 cursor-pointer rounded-full border border-hairline bg-paper px-4 text-[12.5px] font-medium text-ink">
                Cancel
              </button>
              <button type="button" onClick={() => {
                setGuidedConfirmOpen(false);
                setPrefs((p) => ({ ...p, activeTool: "guided" }));
                handleNewChat();
              }} className="h-9 cursor-pointer rounded-full bg-ink px-5 text-[12.5px] font-semibold text-paper">
                Start Guided
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </AppShell>);
}
