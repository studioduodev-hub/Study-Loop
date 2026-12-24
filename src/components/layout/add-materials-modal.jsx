import Link from "@/lib/navigation";
import { useRouter } from "@/lib/navigation";
import { useRef, useState } from "react";
import { createPortal } from "react-dom";
import { CustomSelect } from "@/components/shared/custom-select";
import { MAX_FILE_BYTES } from "@/lib/materials/chunk";
import { logStudentActivity } from "@/lib/student/activity";
import { createClient } from "@/lib/supabase/client";
const ACCEPTED_EXTS = [
    ".pdf",
    ".docx",
    ".txt",
    ".ppt",
    ".pptx",
    ".py",
    ".cpp",
];
const PREVIEW_TEXT_EXTS = new Set(["txt", "py", "cpp"]);
const EDITABLE_EXTS = new Set(["txt"]);
function sanitizeSlug(name) {
    return (name
        .toLowerCase()
        .replace(/[^a-z0-9._-]+/g, "-")
        .replace(/^-+|-+$/g, "")
        .slice(0, 80) || "material");
}
export function AddMaterialsModal({ open, onClose, userId, courses, folders, defaultCourseId, defaultFolderId, }) {
    const router = useRouter();
    const fileInputRef = useRef(null);
    const [tab, setTab] = useState("file");
    const [courseId, setCourseId] = useState(defaultCourseId || courses[0]?.id || "");
    const [folderId, setFolderId] = useState(defaultFolderId || "");
    const [dragActive, setDragActive] = useState(false);
    const [selectedFile, setSelectedFile] = useState(null);
    const [uploading, setUploading] = useState(false);
    const [percent, setPercent] = useState(0);
    const [stage, setStage] = useState("");
    const [errorMsg, setErrorMsg] = useState("");
    const [successMsg, setSuccessMsg] = useState("");
    // YouTube state
    const [ytTitle, setYtTitle] = useState("");
    const [ytUrl, setYtUrl] = useState("");
    if (!open)
        return null;
    const scopedFolders = folders.filter((f) => !courseId || !f.courseId || f.courseId === courseId);
    function stageFile(file) {
        setErrorMsg("");
        setSuccessMsg("");
        if (!file) {
            setSelectedFile(null);
            return;
        }
        const lower = file.name.toLowerCase();
        if (!ACCEPTED_EXTS.some((ext) => lower.endsWith(ext))) {
            setErrorMsg("Supported documents only: PDF, DOCX, TXT, PPT, PPTX, PY, CPP (Excel is not supported).");
            setSelectedFile(null);
            return;
        }
        if (file.size === 0 || file.size > MAX_FILE_BYTES) {
            setErrorMsg("File must be between 1 byte and 10 MB.");
            setSelectedFile(null);
            return;
        }
        setSelectedFile(file);
    }
    function handleDrop(e) {
        e.preventDefault();
        setDragActive(false);
        const file = e.dataTransfer.files?.[0] ?? null;
        stageFile(file);
    }
    async function handleUploadFile(e) {
        e.preventDefault();
        if (!selectedFile)
            return;
        setErrorMsg("");
        setSuccessMsg("");
        const supabase = createClient();
        if (!supabase)
            return;
        setUploading(true);
        setPercent(12);
        setStage("Preparing Study Set...");
        try {
            let targetCourseId = courseId || courses[0]?.id;
            if (!targetCourseId) {
                const res = await fetch("/api/workspace/sets", {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({ title: "My First Study Set", subject: "General" }),
                });
                const body = (await res.json());
                targetCourseId = body.set?.id ?? "";
            }
            if (!targetCourseId) {
                setErrorMsg("Create or select a Study Set first.");
                return;
            }
            const ext = selectedFile.name.split(".").pop()?.toLowerCase() ?? "txt";
            const storagePath = `${userId}/${targetCourseId}/${Date.now()}-${sanitizeSlug(selectedFile.name)}`;
            const uploadContentType =
                ext === "pdf"
                    ? "application/pdf"
                    : ext === "py" || ext === "cpp" || ext === "txt"
                        ? "text/plain;charset=utf-8"
                        : selectedFile.type || "application/octet-stream";
            setPercent(42);
            setStage("Uploading to Study Loop Drive (42%)...");
            const { error: upErr } = await supabase.storage
                .from("materials")
                .upload(storagePath, selectedFile, { upsert: true, contentType: uploadContentType });
            if (upErr) {
                setErrorMsg(upErr.message || "Storage upload failed.");
                setPercent(0);
                return;
            }
            setPercent(76);
            setStage("Saving file record (76%)...");
            let textSeed = "";
            if (PREVIEW_TEXT_EXTS.has(ext)) {
                const raw = await selectedFile.text();
                textSeed =
                    ext === "py" || ext === "cpp"
                        ? raw
                        : `<p>${raw.replace(/</g, "&lt;").replace(/\n/g, "</p><p>")}</p>`;
            }
            const { data: matRow, error: insErr } = await supabase
                .from("materials")
                .insert({
                course_id: targetCourseId,
                folder_id: folderId || null,
                title: selectedFile.name,
                storage_path: storagePath,
                file_type: ext,
                editable: EDITABLE_EXTS.has(ext),
                rich_content: textSeed || null,
            })
                .select("id, title")
                .single();
            if (insErr || !matRow) {
                setErrorMsg(insErr?.message || "Failed to register file.");
                setPercent(0);
                return;
            }
            void logStudentActivity(supabase, "doc_upload", `Uploaded "${matRow.title}"`, ext.toUpperCase());
            setPercent(100);
            setStage("Upload complete (100%)");
            setSuccessMsg(`Saved "${matRow.title}"!`);
            setSelectedFile(null);
            if (fileInputRef.current)
                fileInputRef.current.value = "";
            router.refresh();
        }
        catch (err) {
            setErrorMsg(err instanceof Error ? err.message : "Upload failed.");
            setPercent(0);
        }
        finally {
            setUploading(false);
        }
    }
    async function handleSaveYoutube(e) {
        e.preventDefault();
        if (!ytTitle.trim() || !ytUrl.trim())
            return;
        setUploading(true);
        setErrorMsg("");
        setSuccessMsg("");
        try {
            const res = await fetch("/api/lectures", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    courseId: courseId || courses[0]?.id || null,
                    folderId: folderId || null,
                    title: ytTitle.trim(),
                    youtubeUrl: ytUrl.trim(),
                }),
            });
            const payload = (await res.json());
            if (!res.ok) {
                setErrorMsg(payload.error || "Could not save YouTube video.");
                return;
            }
            setYtTitle("");
            setYtUrl("");
            setSuccessMsg("YouTube lecture saved!");
            router.refresh();
        }
        finally {
            setUploading(false);
        }
    }
    const modalNode = (<div role="dialog" aria-modal="true" aria-label="Add materials" onClick={(e) => {
            if (e.target === e.currentTarget)
                onClose();
        }} className="fixed inset-0 z-[100] flex items-center justify-center bg-[#211B18]/50 p-4">
      <div className="animate-flyout w-full max-w-[600px] overflow-hidden rounded-2xl border border-hairline bg-card p-6 shadow-[0_28px_70px_rgba(43,35,32,0.3)]">
        <div className="flex items-center justify-between gap-3 border-b border-hairline pb-3.5">
          <div>
            <h2 className="m-0 font-serif text-[22px] font-medium text-ink">
              Add materials
            </h2>
            <p className="m-0 text-[12.5px] text-ink-muted">
              Upload files from your device or link a YouTube lecture directly into a Study Set.
            </p>
          </div>
          <button type="button" aria-label="Close add materials" onClick={onClose} className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg border border-hairline bg-paper text-ink hover:bg-mist">
            ✕
          </button>
        </div>

        {/* Set + Folder Destination Row matching video */}
        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          <div>
            <label className="mb-1 block text-[11.5px] font-semibold text-ink-muted">
              Study Set
            </label>
            <CustomSelect
              ariaLabel="Upload Study Set"
              variant="paper"
              value={courseId}
              onChange={(val) => {
                setCourseId(val);
                setFolderId("");
              }}
              options={courses.map((c) => ({ value: c.id, label: c.title }))}
            />
          </div>

          <div>
            <label className="mb-1 block text-[11.5px] font-semibold text-ink-muted">
              Folder (optional)
            </label>
            <CustomSelect
              ariaLabel="Upload Folder"
              variant="paper"
              value={folderId}
              onChange={(val) => setFolderId(val)}
              options={[
                { value: "", label: "Set Root" },
                ...scopedFolders.map((f) => ({ value: f.id, label: f.name })),
              ]}
            />
          </div>
        </div>

        {/* Mode Switcher */}
        <div className="mt-4 flex gap-2">
          <button type="button" onClick={() => setTab("file")} className={`cursor-pointer rounded-lg border px-3.5 py-1.5 text-[12.5px] font-semibold ${tab === "file"
            ? "border-teal bg-mist text-teal"
            : "border-hairline bg-paper text-ink-muted"}`}>
            Files (PDF, DOCX, TXT, PPT, Code)
          </button>
          <button type="button" onClick={() => setTab("youtube")} className={`cursor-pointer rounded-lg border px-3.5 py-1.5 text-[12.5px] font-semibold ${tab === "youtube"
            ? "border-teal bg-mist text-teal"
            : "border-hairline bg-paper text-ink-muted"}`}>
            YouTube Video
          </button>
        </div>

        {tab === "file" ? (<form onSubmit={handleUploadFile} className="mt-4 space-y-4">
            <input ref={fileInputRef} type="file" accept={ACCEPTED_EXTS.join(",")} onChange={(e) => stageFile(e.target.files?.[0] ?? null)} className="hidden"/>

            <div onDragOver={(e) => {
                e.preventDefault();
                setDragActive(true);
            }} onDragLeave={() => setDragActive(false)} onDrop={handleDrop} onClick={() => fileInputRef.current?.click()} className={`cursor-pointer rounded-xl border-2 border-dashed p-6 text-center transition ${dragActive
                ? "border-teal bg-mist/60"
                : "border-hairline bg-paper hover:border-teal/50"}`}>
              <p className="m-0 font-serif text-[18px] font-medium text-ink">
                {selectedFile
                ? `Selected: ${selectedFile.name}`
                : "Upload any study material from Class or PC"}
              </p>
              <p className="mt-1 mb-4 text-[12.5px] text-ink-muted">
                Drag and drop PDF, DOCX, TXT, PPT/PPTX, Python, or C++ files up to 10 MB
              </p>

              <div className="mx-auto grid max-w-[460px] grid-cols-2 gap-2 text-[11.5px] sm:grid-cols-3">
                {[
                "PDF (View)",
                "Word .docx (View)",
                "Notes .txt (Editable)",
                "Slides .ppt/.pptx",
                "Python (.py)",
                "C++ (.cpp)",
            ].map((label) => (<span key={label} className="rounded-lg border border-hairline bg-card px-2 py-1.5 font-medium text-ink">
                    {label}
                  </span>))}
              </div>
            </div>

            {percent > 0 ? (<div className="space-y-1">
                <div className="flex justify-between text-[12px] font-medium text-ink">
                  <span>{stage}</span>
                  <span>{percent}%</span>
                </div>
                <div className="h-2 overflow-hidden rounded-full bg-paper">
                  <div className="h-full bg-teal transition-all" style={{ width: `${percent}%` }}/>
                </div>
              </div>) : null}

            {errorMsg ? (<p role="alert" className="m-0 text-[12.5px] font-medium text-red-700">
                {errorMsg}
              </p>) : null}
            {successMsg ? (<p className="m-0 text-[12.5px] font-medium text-teal">
                {successMsg}
              </p>) : null}

            <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
              <Link href="/lectures" onClick={onClose} className="text-[12px] font-medium text-teal no-underline hover:underline">
                Open Video Lectures Studio →
              </Link>
              <div className="flex gap-2">
                <button type="button" onClick={onClose} className="h-9 cursor-pointer rounded-lg border border-hairline bg-paper px-4 text-[13px]">
                  Close
                </button>
                <button type="submit" disabled={!selectedFile || uploading} className="h-9 cursor-pointer rounded-lg bg-teal px-5 text-[13px] font-semibold text-on disabled:opacity-50">
                  {uploading ? "Uploading..." : percent === 100 && !selectedFile ? "Done ✓" : "Upload File"}
                </button>
              </div>
            </div>
          </form>) : (<form onSubmit={handleSaveYoutube} className="mt-4 space-y-3">
            <input type="text" required value={ytTitle} onChange={(e) => setYtTitle(e.target.value)} placeholder="Lecture Title (e.g. Calculus Chain Rule)" className="min-h-[42px] w-full rounded-lg border border-hairline bg-paper px-3.5 text-[13.5px] text-ink focus:border-teal focus:outline-none"/>
            <input type="url" required value={ytUrl} onChange={(e) => setYtUrl(e.target.value)} placeholder="https://www.youtube.com/watch?v=..." className="min-h-[42px] w-full rounded-lg border border-hairline bg-paper px-3.5 text-[13.5px] text-ink focus:border-teal focus:outline-none"/>

            {errorMsg ? (<p role="alert" className="m-0 text-[12.5px] font-medium text-red-700">
                {errorMsg}
              </p>) : null}
            {successMsg ? (<p className="m-0 text-[12.5px] font-medium text-teal">
                {successMsg}
              </p>) : null}

            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={onClose} className="h-9 cursor-pointer rounded-lg border border-hairline bg-paper px-4 text-[13px]">
                Close
              </button>
              <button type="submit" disabled={uploading} className="h-9 cursor-pointer rounded-lg bg-teal px-5 text-[13px] font-semibold text-on">
                {uploading ? "Saving..." : "Save YouTube Video"}
              </button>
            </div>
          </form>)}
      </div>
    </div>);
    return typeof document !== "undefined" ? createPortal(modalNode, document.body) : modalNode;
}
