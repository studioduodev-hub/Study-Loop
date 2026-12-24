import Link from "@/lib/navigation";
import { useRouter } from "@/lib/navigation";
import { useEffect, useRef, useState } from "react";
import { AppShell } from "@/components/layout/app-shell";
import { SoundOnIcon, SoundStopIcon } from "@/components/neno/finn-icons";
import { CustomSelect } from "@/components/shared/custom-select";
import { MarkdownProse, sanitizeRichHtml, } from "@/components/shared/markdown-prose";
import { logStudentActivity } from "@/lib/student/activity";
import { speakReplyText, stopReplySpeech } from "@/lib/student/voice";
import { createClient } from "@/lib/supabase/client";
const SQUARE_EMOJIS = [
    "😀", "😄", "😂", "🥰", "😎", "🤔", "🤯",
    "🥳", "🙌", "👍", "👏", "🔥", "✨", "💡",
    "📌", "✅", "❌", "⭐", "🎯", "📚", "📝",
    "✏️", "📐", "🧠", "⚡", "🏆", "🚀", "❤️",
    "💬", "👀", "🎓", "🔍", "📊", "📈", "🧩",
    "🎵", "☕", "🌙", "🌟", "📅", "🗂️", "🔔",
];
const EDITOR_FONTS = [
    { label: "Editorial Serif", value: "var(--font-serif), Georgia, serif" },
    { label: "Inter / Sans", value: "var(--font-sans), system-ui, sans-serif" },
    { label: "Bitter", value: "Georgia, serif" },
    { label: "JetBrains Mono", value: "var(--font-mono), monospace" },
];
export function DocumentDetail({ data, document: doc, }) {
    const router = useRouter();
    const editorRef = useRef(null);
    const [loading, setLoading] = useState(true);
    const [errorMsg, setErrorMsg] = useState("");
    const [docText, setDocText] = useState("");
    const [docPages, setDocPages] = useState([]);
    const [mediaKind, setMediaKind] = useState(null);
    const [mediaUrl, setMediaUrl] = useState("");
    const [pdfUrl, setPdfUrl] = useState("");
    const [pdfViewMode, setPdfViewMode] = useState("pdf"); // pdf | text
    const [docFont, setDocFont] = useState(EDITOR_FONTS[0].value);
    const [docFontSize, setDocFontSize] = useState("15px");
    const [emojiMenuOpen, setEmojiMenuOpen] = useState(false);
    const [savingRich, setSavingRich] = useState(false);
    const [saveMsg, setSaveMsg] = useState("");
    const [nenoEdited, setNenoEdited] = useState("");
    const [nenoLoading, setNenoLoading] = useState(false);
    const [speakingDoc, setSpeakingDoc] = useState(false);
    const isCodeFile = doc.fileType === "py" || doc.fileType === "cpp";
    const isEditableTxt = doc.fileType === "txt" && Boolean(doc.editable);
    const [codeContent, setCodeContent] = useState(doc.richContent || "");
    useEffect(() => {
        let active = true;
        async function load() {
            setLoading(true);
            setErrorMsg("");
            try {
                const res = await fetch("/api/documents/analyze", {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({ materialId: doc.id }),
                });
                const payload = (await res.json());
                if (!active)
                    return;
                if (!res.ok) {
                    setErrorMsg(payload.error ?? "Could not open this document.");
                    return;
                }
                if (payload.mediaKind && payload.mediaUrl) {
                    setMediaKind(payload.mediaKind);
                    setMediaUrl(payload.mediaUrl);
                    return;
                }
                if (payload.pdfUrl) {
                    setPdfUrl(payload.pdfUrl);
                    setPdfViewMode("pdf");
                }
                const text = payload.fullText ?? "";
                setDocText(text);
                setDocPages(payload.pages ?? []);
                if (isCodeFile) {
                    setCodeContent(payload.richContent || text || "");
                }
                else if (isEditableTxt && editorRef.current) {
                    const initialHtml = payload.richContent && payload.richContent.trim()
                        ? sanitizeRichHtml(payload.richContent)
                        : text
                            ? `<p>${text.replace(/</g, "&lt;").replace(/\n/g, "</p><p>")}</p>`
                            : "<p>Write your notes here...</p>";
                    editorRef.current.innerHTML = initialHtml;
                }
            }
            catch {
                if (active)
                    setErrorMsg("Network error while reading file.");
            }
            finally {
                if (active)
                    setLoading(false);
            }
        }
        void load();
        return () => {
            active = false;
        };
    }, [doc.id, isEditableTxt, isCodeFile]);
    useEffect(() => {
        if (!isCodeFile &&
            doc.editable &&
            !loading &&
            editorRef.current &&
            !editorRef.current.innerHTML) {
            const html = doc.richContent && doc.richContent.trim()
                ? sanitizeRichHtml(doc.richContent)
                : docText
                    ? `<p>${docText.replace(/</g, "&lt;").replace(/\n/g, "</p><p>")}</p>`
                    : "<p>Write your notes here...</p>";
            editorRef.current.innerHTML = html;
        }
    }, [doc.editable, doc.richContent, docText, loading, isCodeFile]);
    useEffect(() => {
        function dismiss() {
            setEmojiMenuOpen(false);
        }
        window.addEventListener("click", dismiss);
        return () => window.removeEventListener("click", dismiss);
    }, []);
    function execRichCommand(command, value) {
        if (!editorRef.current)
            return;
        editorRef.current.focus();
        window.document.execCommand(command, false, value);
    }
    function insertEmoji(emoji) {
        if (!editorRef.current)
            return;
        editorRef.current.focus();
        window.document.execCommand("insertText", false, emoji);
        setEmojiMenuOpen(false);
    }
    async function handleSaveNotes() {
        if (!isCodeFile && !editorRef.current)
            return;
        const supabase = createClient();
        if (!supabase)
            return;
        setSavingRich(true);
        setSaveMsg("");
        try {
            const cleanedHtml = editorRef.current.innerHTML.replace(/background(?:-color)?:\s*[^;"]+;?/gi, "");
            const nextContent = isCodeFile
                ? codeContent
                : sanitizeRichHtml(cleanedHtml);
            const { error } = await supabase
                .from("materials")
                .update({
                rich_content: nextContent,
                updated_at: new Date().toISOString(),
            })
                .eq("id", doc.id);
            if (error) {
                setErrorMsg(error.message);
                return;
            }
            await logStudentActivity(supabase, "doc_edit", `Edited "${doc.title}"`);
            setSaveMsg("Saved cleanly.");
            router.refresh();
        }
        finally {
            setSavingRich(false);
        }
    }
    async function handleImproveWithNeno() {
        if (nenoLoading)
            return;
        setNenoLoading(true);
        setErrorMsg("");
        try {
            const res = await fetch("/api/neon", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    message: `Improve and organize clear study notes for "${doc.title}".`,
                    courseId: doc.courseId,
                    materialId: doc.id,
                    mode: "edit-doc",
                }),
            });
            const payload = (await res.json());
            if (!res.ok) {
                setErrorMsg(payload.error ?? "Finn could not improve this document.");
                return;
            }
            setNenoEdited(payload.editedDocument || payload.reply || "");
        }
        catch {
            setErrorMsg("Network error while reaching Finn.");
        }
        finally {
            setNenoLoading(false);
        }
    }
    useEffect(() => {
        return () => stopReplySpeech();
    }, []);
    function handleToggleListen() {
        if (speakingDoc) {
            stopReplySpeech();
            setSpeakingDoc(false);
            return;
        }
        const liveEditorText = editorRef.current?.innerText?.trim() || "";
        const speechSource = (docPages.length > 0 ? docPages.map((p) => p.text).join("\n\n") : "") ||
            docText ||
            codeContent ||
            liveEditorText ||
            doc.title;
        void speakReplyText(speechSource.slice(0, 4500), (playing) => setSpeakingDoc(playing));
    }
    const backHref = doc.folderId
        ? `/documents?folder=${doc.folderId}`
        : `/documents?set=${doc.courseId}`;
    return (<AppShell activeRoute="documents" profile={data.profile} courses={data.courses} folders={data.folders} documents={data.documents} videos={data.videos} activities={data.activities}>
      <div className="mx-auto max-w-[960px] space-y-5">
        {/* Clean Dedicated Page Top Bar */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-hairline pb-4">
          <div className="space-y-1">
            <Link href={backHref} className="inline-flex items-center gap-1.5 text-[13px] font-medium text-teal no-underline hover:underline">
              ← Back to {doc.courseTitle}
            </Link>
            <div className="flex flex-wrap items-center gap-2.5">
              <h1 className="m-0 font-serif text-[28px] font-medium text-ink sm:text-[32px]">
                {doc.title}
              </h1>
              <span className="rounded bg-mist px-2 py-0.5 font-mono text-[11px] font-semibold uppercase text-teal">
                {doc.fileType}
              </span>
              <span className="rounded border border-hairline bg-card px-2 py-0.5 text-[11px] font-medium text-ink-muted">
                {doc.editable ? "Editable" : "Read-Only"}
              </span>
            </div>
          </div>

          <div className="flex flex-wrap gap-2">
            {isEditableTxt ? (<button type="button" onClick={handleSaveNotes} disabled={savingRich} className="h-9 cursor-pointer rounded-lg bg-teal px-4 text-[13px] font-medium text-on disabled:opacity-60">
                {savingRich ? "Saving..." : "Save Notes"}
              </button>) : null}

            {!mediaKind ? (
              <button
                type="button"
                onClick={handleToggleListen}
                disabled={loading}
                className={`inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-lg border px-3.5 text-[13px] font-medium transition-colors disabled:opacity-50 ${speakingDoc ? "border-teal bg-mist text-teal" : "border-hairline bg-card text-ink hover:bg-mist"}`}
              >
                {speakingDoc ? <SoundStopIcon size={13}/> : <SoundOnIcon size={14}/>}
                <span>{speakingDoc ? "Stop" : "Listen"}</span>
              </button>
            ) : null}

            {!mediaKind ? (<button type="button" onClick={handleImproveWithNeno} disabled={loading || nenoLoading} className="h-9 cursor-pointer rounded-lg border border-hairline bg-card px-3.5 text-[13px] font-medium text-ink hover:bg-mist disabled:opacity-50">
                {nenoLoading ? "Working..." : "Improve with Finn"}
              </button>) : null}

            <Link href={`/neno?doc=${doc.id}`} className="inline-flex h-9 items-center rounded-lg bg-ink px-4 text-[13px] font-medium text-paper no-underline">
              Ask Finn →
            </Link>
          </div>
        </div>

        {saveMsg ? (<p className="m-0 text-[13px] font-medium text-teal">{saveMsg}</p>) : null}

        {loading ? (<div className="rounded-xl border border-hairline bg-card p-12 text-center text-[14px] text-ink-muted">
            Loading {doc.title}...
          </div>) : errorMsg ? (<div role="alert" className="rounded-xl border border-hairline bg-alert p-4 text-[14px] text-ink">
            {errorMsg}
          </div>) : mediaKind === "image" && mediaUrl ? (<div className="overflow-hidden rounded-xl border border-hairline bg-card p-4 text-center">
            <img src={mediaUrl} alt={doc.title} className="mx-auto block h-auto max-h-[75vh] w-auto max-w-full rounded-lg object-contain"/>
          </div>) : mediaKind === "video" && mediaUrl ? (<div className="overflow-hidden rounded-xl border border-hairline bg-card p-4">
            <video src={mediaUrl} controls className="max-h-[75vh] w-full rounded-lg bg-black"/>
          </div>) : pdfUrl && doc.fileType === "pdf" ? (<div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-hairline bg-card px-4 py-2.5">
              <div className="inline-flex rounded-lg border border-hairline bg-paper p-0.5 text-[12px] font-medium">
                <button type="button" onClick={() => setPdfViewMode("pdf")} className={`cursor-pointer rounded-md px-3 py-1 transition-colors ${pdfViewMode === "pdf" ? "bg-teal text-on" : "text-ink-muted hover:text-ink"}`}>
                  Original PDF View
                </button>
                <button type="button" onClick={() => setPdfViewMode("text")} className={`cursor-pointer rounded-md px-3 py-1 transition-colors ${pdfViewMode === "text" ? "bg-teal text-on" : "text-ink-muted hover:text-ink"}`}>
                  Extracted Notes
                </button>
              </div>
              <a href={pdfUrl} target="_blank" rel="noopener noreferrer" download={doc.title} className="inline-flex h-8 items-center rounded-lg border border-hairline bg-paper px-3 text-[12px] font-medium text-ink no-underline hover:bg-mist">
                Open / Download PDF ↗
              </a>
            </div>
            {pdfViewMode === "pdf" ? (<div className="overflow-hidden rounded-xl border border-hairline bg-white shadow-sm">
                <iframe src={pdfUrl} title={doc.title} className="h-[78vh] w-full border-0"/>
              </div>) : (<div className="space-y-4">
                {docPages.length > 0 ? (docPages.map((p) => (<div key={p.page} className="rounded-xl border border-hairline bg-card p-6">
                      {docPages.length > 1 ? (<p className="mt-0 mb-2 text-[11px] font-semibold uppercase tracking-wide text-teal">
                          Page {p.page}
                        </p>) : null}
                      <MarkdownProse content={p.text}/>
                    </div>))) : (<div className="rounded-xl border border-hairline bg-card p-6">
                    <MarkdownProse content={docText || "Scanned PDF — switch to Original PDF View above to read every page clearly."}/>
                  </div>)}
              </div>)}
          </div>) : isCodeFile ? (<div className="overflow-hidden rounded-xl border border-hairline bg-[#211B18] text-[#F1ECE2] shadow-lg">
            <div className="flex items-center justify-between border-b border-white/10 bg-[#1C2422] px-4 py-2.5 text-xs">
              <span className="font-mono font-semibold uppercase tracking-wider text-[#E08968]">
                {doc.fileType === "py" ? "Python (.py)" : "C++ (.cpp)"} · Read-Only ·{" "}
                {codeContent.split("\n").length} lines
              </span>
              <button type="button" onClick={() => void navigator.clipboard?.writeText(codeContent)} className="cursor-pointer rounded border border-white/15 bg-white/5 px-2.5 py-1 text-[11px] font-medium text-[#F1ECE2] hover:bg-white/10">
                Copy Code
              </button>
            </div>
            <pre className="m-0 max-h-[540px] overflow-auto bg-[#211B18] p-5 font-mono text-[13px] leading-[1.65] text-[#F1ECE2]">{codeContent}</pre>
          </div>) : isEditableTxt ? (<div className="space-y-4">
            {/* StudyFetch-style Centered Floating Note Toolbar */}
            <div className="sticky top-2 z-20 mx-auto flex w-fit max-w-full flex-wrap items-center justify-center gap-1 rounded-2xl border border-hairline bg-card px-2.5 py-1.5 shadow-[0_8px_24px_rgba(20,20,20,0.08)]">
              <CustomSelect
                ariaLabel="Font family"
                className="min-w-[138px]"
                buttonClassName="h-8 rounded-lg border-transparent bg-transparent text-[12.5px] hover:bg-mist/60"
                value={docFont}
                onChange={(val) => setDocFont(val)}
                options={EDITOR_FONTS.map((f) => ({ value: f.value, label: f.label }))}
              />

              <CustomSelect
                ariaLabel="Font size"
                className="min-w-[74px]"
                buttonClassName="h-8 rounded-lg border-transparent bg-transparent text-[12.5px] hover:bg-mist/60"
                value={docFontSize}
                onChange={(val) => setDocFontSize(val)}
                options={[
                  { value: "12px", label: "12px" },
                  { value: "14px", label: "14px" },
                  { value: "15px", label: "15px" },
                  { value: "18px", label: "18px" },
                  { value: "21px", label: "21px" },
                  { value: "24px", label: "24px" },
                ]}
              />

              <span className="mx-1 h-5 w-px bg-hairline"/>

              <button type="button" title="Bold" aria-label="Bold" onClick={() => execRichCommand("bold")} className="h-8 w-8 cursor-pointer rounded-lg border border-transparent bg-transparent font-bold text-ink hover:bg-mist">
                B
              </button>
              <button type="button" title="Italic" aria-label="Italic" onClick={() => execRichCommand("italic")} className="h-8 w-8 cursor-pointer rounded-lg border border-transparent bg-transparent italic text-ink hover:bg-mist">
                I
              </button>
              <button type="button" title="Underline" aria-label="Underline" onClick={() => execRichCommand("underline")} className="h-8 w-8 cursor-pointer rounded-lg border border-transparent bg-transparent underline text-ink hover:bg-mist">
                U
              </button>
              <button type="button" title="Strikethrough" aria-label="Strikethrough" onClick={() => execRichCommand("strikeThrough")} className="h-8 w-8 cursor-pointer rounded-lg border border-transparent bg-transparent line-through text-ink hover:bg-mist">
                S
              </button>

              <span className="mx-1 h-5 w-px bg-hairline"/>

              <button type="button" title="Align left" aria-label="Align left" onClick={() => execRichCommand("justifyLeft")} className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg text-ink hover:bg-mist">
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><line x1="3" y1="6" x2="21" y2="6"/><line x1="3" y1="12" x2="15" y2="12"/><line x1="3" y1="18" x2="18" y2="18"/></svg>
              </button>
              <button type="button" title="Align center" aria-label="Align center" onClick={() => execRichCommand("justifyCenter")} className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg text-ink hover:bg-mist">
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><line x1="3" y1="6" x2="21" y2="6"/><line x1="6" y1="12" x2="18" y2="12"/><line x1="4" y1="18" x2="20" y2="18"/></svg>
              </button>

              <span className="mx-1 h-5 w-px bg-hairline"/>

              <button type="button" title="Numbered list" aria-label="Numbered list" onClick={() => execRichCommand("insertOrderedList")} className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg text-[12px] font-semibold text-ink hover:bg-mist">
                1.
              </button>
              <button type="button" title="Bullet list" aria-label="Bullet list" onClick={() => execRichCommand("insertUnorderedList")} className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg text-ink hover:bg-mist">
                <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <line x1="9" y1="6" x2="20" y2="6"/>
                  <line x1="9" y1="12" x2="20" y2="12"/>
                  <line x1="9" y1="18" x2="20" y2="18"/>
                  <circle cx="4.5" cy="6" r="1.2" fill="currentColor"/>
                  <circle cx="4.5" cy="12" r="1.2" fill="currentColor"/>
                  <circle cx="4.5" cy="18" r="1.2" fill="currentColor"/>
                </svg>
              </button>

              <span className="mx-1 h-5 w-px bg-hairline"/>

              <button type="button" title="Undo" aria-label="Undo" onClick={() => execRichCommand("undo")} className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg text-ink hover:bg-mist">
                ↺
              </button>
              <button type="button" title="Redo" aria-label="Redo" onClick={() => execRichCommand("redo")} className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg text-ink hover:bg-mist">
                ↻
              </button>

              {/* Square 7x6 Emoji Popover */}
              <div className="relative">
                <button type="button" onClick={(e) => {
                e.stopPropagation();
                setEmojiMenuOpen((prev) => !prev);
            }} className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-lg px-2.5 text-[12px] font-medium text-ink hover:bg-mist">
                  <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
                    <circle cx="12" cy="12" r="10"/>
                    <path d="M8 14s1.5 2 4 2 4-2 4-2"/>
                    <line x1="9" y1="9" x2="9.01" y2="9"/>
                    <line x1="15" y1="9" x2="15.01" y2="9"/>
                  </svg>
                  <span>Emoji</span>
                </button>
                {emojiMenuOpen ? (<div onClick={(e) => e.stopPropagation()} className="absolute top-full right-0 z-40 mt-1.5 grid w-[276px] grid-cols-7 gap-1 rounded-2xl border border-hairline bg-card p-2.5 shadow-[0_16px_38px_rgba(43,35,32,0.18)] sm:left-0 sm:right-auto">
                    {SQUARE_EMOJIS.map((em) => (<button key={em} type="button" onClick={() => insertEmoji(em)} className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-md text-[17px] transition-colors hover:bg-mist">
                        {em}
                      </button>))}
                  </div>) : null}
              </div>

              <button type="button" title="Print" aria-label="Print note" onClick={() => window.print()} className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg text-ink hover:bg-mist">
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9"><polyline points="6 9 6 2 18 2 18 9"/><path d="M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2"/><rect x="6" y="14" width="12" height="8"/></svg>
              </button>
            </div>

            {/* StudyFetch-style Continuous Clean Note Sheet (no boxed paragraph backgrounds) */}
            <div className="mx-auto max-w-[840px] rounded-[24px] border border-hairline bg-card px-6 py-8 shadow-xs sm:px-10 sm:py-10">
              <div
                ref={editorRef}
                contentEditable
                suppressContentEditableWarning
                onPaste={(e) => {
                  e.preventDefault();
                  const plain = e.clipboardData.getData("text/plain");
                  window.document.execCommand("insertText", false, plain);
                }}
                className="min-h-[460px] w-full bg-transparent leading-[1.8] text-ink outline-none [&_*]:!bg-transparent [&>p]:my-3 [&>h1]:my-4 [&>h1]:font-serif [&>h1]:text-2xl [&>h2]:my-3 [&>h2]:font-serif [&>h2]:text-xl [&>ul]:list-disc [&>ul]:pl-6 [&>ol]:list-decimal [&>ol]:pl-6"
                style={{ fontFamily: docFont, fontSize: docFontSize }}
              />
            </div>
          </div>) : (<div className="space-y-4">
            {docPages.length > 0 ? (docPages.map((p) => (<div key={p.page} className="rounded-xl border border-hairline bg-card p-6">
                  {docPages.length > 1 ? (<p className="mt-0 mb-2 text-[11px] font-semibold uppercase tracking-wide text-teal">
                      Section {p.page}
                    </p>) : null}
                  <MarkdownProse content={p.text}/>
                </div>))) : (<div className="rounded-xl border border-hairline bg-card p-6">
                <MarkdownProse content={docText}/>
              </div>)}
          </div>)}

        {nenoEdited ? (<div className="rounded-xl border border-teal/35 bg-[#F3FAF8] p-6">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <p className="m-0 text-[13px] font-semibold text-teal">
                Finn Improved Version
              </p>
              <button type="button" onClick={() => {
                const blob = new Blob([nenoEdited], {
                    type: "text/markdown;charset=utf-8",
                });
                const url = URL.createObjectURL(blob);
                const a = window.document.createElement("a");
                a.href = url;
                a.download = `${doc.title.replace(/[^a-z0-9-_]+/gi, "-")}-notes.md`;
                a.click();
                URL.revokeObjectURL(url);
            }} className="h-8 cursor-pointer rounded-lg border border-teal/40 bg-card px-3 text-[12px] font-medium text-ink">
                Download .md
              </button>
            </div>
            <MarkdownProse content={nenoEdited}/>
          </div>) : null}
      </div>
    </AppShell>);
}
