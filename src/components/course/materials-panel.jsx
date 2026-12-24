import { useRouter } from "@/lib/navigation";
import { useState } from "react";
import { createClient } from "@/lib/supabase/client";
const MAX_BYTES = 10 * 1024 * 1024;
const ALLOWED_EXTS = [".pdf", ".txt", ".md"];
const STATUS_BADGE = {
    uploaded: {
        label: "Uploaded",
        className: "border-hairline bg-paper text-ink-muted",
    },
    processing: {
        label: "Processing",
        className: "border-marigold/50 bg-marigold/15 text-ink",
    },
    ready: {
        label: "Ready",
        className: "border-teal/35 bg-mist text-ink",
    },
    failed: {
        label: "Failed",
        className: "border-hairline bg-alert text-ink",
    },
};
function sanitizeFileName(name) {
    const trimmed = name.trim().toLowerCase();
    return trimmed.replace(/[^a-z0-9._-]+/g, "-").replace(/^-+|-+$/g, "") || "notes.txt";
}
function hasAllowedExtension(name) {
    const lower = name.toLowerCase();
    return ALLOWED_EXTS.some((ext) => lower.endsWith(ext));
}
export function MaterialsPanel({ courseId, userId, isOwner, materials, }) {
    const router = useRouter();
    const [selectedFile, setSelectedFile] = useState(null);
    const [customTitle, setCustomTitle] = useState("");
    const [uploading, setUploading] = useState(false);
    const [processingId, setProcessingId] = useState(null);
    const [deletingId, setDeletingId] = useState(null);
    const [errorMsg, setErrorMsg] = useState("");
    const [statusMsg, setStatusMsg] = useState("");
    function handleFileChange(event) {
        setErrorMsg("");
        setStatusMsg("");
        const file = event.target.files?.[0] ?? null;
        if (!file) {
            setSelectedFile(null);
            return;
        }
        if (!hasAllowedExtension(file.name)) {
            setErrorMsg("Only PDF, TXT, and MD files are supported.");
            event.target.value = "";
            setSelectedFile(null);
            return;
        }
        if (file.size > MAX_BYTES) {
            setErrorMsg("File must be 10 MB or smaller.");
            event.target.value = "";
            setSelectedFile(null);
            return;
        }
        setSelectedFile(file);
        if (!customTitle.trim()) {
            setCustomTitle(file.name.replace(/\.(pdf|txt|md)$/i, ""));
        }
    }
    async function triggerProcess(materialId) {
        setProcessingId(materialId);
        try {
            const res = await fetch("/api/materials/process", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ materialId }),
            });
            const payload = (await res.json());
            if (!res.ok) {
                setErrorMsg(payload.error ?? "Could not process this material.");
                router.refresh();
                return;
            }
            setStatusMsg(`Processed cleanly (${payload.chunkCount ?? 0} indexed sections ready for Neon).`);
            router.refresh();
        }
        catch {
            setErrorMsg("Network error while processing file.");
            router.refresh();
        }
        finally {
            setProcessingId(null);
        }
    }
    async function handleUpload(event) {
        event.preventDefault();
        setErrorMsg("");
        setStatusMsg("");
        if (!selectedFile) {
            setErrorMsg("Choose a PDF, TXT, or MD file first.");
            return;
        }
        const title = customTitle.trim() || selectedFile.name;
        const supabase = createClient();
        if (!supabase) {
            setErrorMsg("Supabase keys are missing in .env.local.");
            return;
        }
        setUploading(true);
        try {
            const safeName = sanitizeFileName(selectedFile.name);
            const storagePath = `${userId}/${courseId}/${crypto.randomUUID()}-${safeName}`;
            const { error: uploadError } = await supabase.storage
                .from("materials")
                .upload(storagePath, selectedFile, {
                upsert: false,
                contentType: selectedFile.type || undefined,
            });
            if (uploadError) {
                setErrorMsg(uploadError.message);
                return;
            }
            const { data: inserted, error: insertError } = await supabase
                .from("materials")
                .insert({
                course_id: courseId,
                title,
                storage_path: storagePath,
            })
                .select("id")
                .single();
            if (insertError || !inserted) {
                await supabase.storage.from("materials").remove([storagePath]);
                setErrorMsg(insertError?.message ?? "Could not register material.");
                return;
            }
            setSelectedFile(null);
            setCustomTitle("");
            const input = event.currentTarget.querySelector('input[type="file"]');
            if (input)
                input.value = "";
            setStatusMsg("Uploaded file. Indexing pages now...");
            router.refresh();
            await triggerProcess(inserted.id);
        }
        finally {
            setUploading(false);
        }
    }
    async function handleDelete(item) {
        const supabase = createClient();
        if (!supabase)
            return;
        setErrorMsg("");
        setStatusMsg("");
        setDeletingId(item.id);
        try {
            await supabase.storage.from("materials").remove([item.storagePath]);
            const { error } = await supabase
                .from("materials")
                .delete()
                .eq("id", item.id);
            if (error) {
                setErrorMsg(error.message);
                return;
            }
            setStatusMsg(`Removed "${item.title}".`);
            router.refresh();
        }
        finally {
            setDeletingId(null);
        }
    }
    return (<div className="flex flex-col gap-6">
      {isOwner ? (<section aria-label="Upload study material" className="rounded-2xl border border-hairline bg-card p-6">
          <h2 className="m-0 font-serif text-[22px] font-medium text-ink">
            Upload course material
          </h2>
          <p className="mt-1 mb-5 text-[14px] text-ink-muted">
            Add PDF, TXT, or Markdown notes up to 10 MB. Pages are indexed
            privately so Neon can cite exact page numbers.
          </p>

          <form onSubmit={handleUpload} noValidate className="flex flex-col gap-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor="material-file" className="mb-1.5 block text-[13px] font-medium text-ink">
                  Choose file (.pdf, .txt, .md)
                </label>
                <input id="material-file" type="file" accept=".pdf,.txt,.md,application/pdf,text/plain,text/markdown" onChange={handleFileChange} className="block min-h-[44px] w-full cursor-pointer rounded-xl border border-hairline bg-paper px-3 py-2 text-[14px] text-ink file:mr-3 file:cursor-pointer file:rounded-full file:border-0 file:bg-mist file:px-3 file:py-1 file:text-[13px] file:font-medium file:text-ink"/>
              </div>

              <div>
                <label htmlFor="material-title" className="mb-1.5 block text-[13px] font-medium text-ink">
                  Display title
                </label>
                <input id="material-title" type="text" value={customTitle} onChange={(e) => setCustomTitle(e.target.value)} placeholder="e.g. Week 3 Graph BFS Notes" className="min-h-[44px] w-full rounded-xl border border-hairline bg-paper px-3.5 text-[15px] text-ink placeholder:text-ink-subtle focus:border-teal focus:outline-none"/>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3">
              <span className="text-[12px] text-ink-subtle">
                {selectedFile
                ? `${selectedFile.name} (${(selectedFile.size / 1024).toFixed(0)} KB)`
                : "Maximum 10 MB per file · Up to 60 indexed sections"}
              </span>

              <button type="submit" disabled={uploading || processingId !== null} className="min-h-[42px] cursor-pointer rounded-full bg-teal px-6 text-[14px] font-medium text-on transition-[transform,opacity] duration-150 hover:-translate-y-0.5 hover:opacity-95 active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-60">
                {uploading ? "Uploading & indexing..." : "Upload & process"}
              </button>
            </div>
          </form>
        </section>) : null}

      {statusMsg ? (<p role="status" className="m-0 rounded-xl border border-teal/30 bg-mist px-4 py-3 text-[14px] font-medium text-ink">
          {statusMsg}
        </p>) : null}

      {errorMsg ? (<p role="alert" className="m-0 rounded-xl border border-hairline bg-alert px-4 py-3 text-[14px] font-medium text-ink">
          {errorMsg}
        </p>) : null}

      <section aria-label="Course materials list" className="rounded-2xl border border-hairline bg-card p-6">
        <div className="mb-4 flex items-center justify-between gap-3">
          <h2 className="m-0 font-serif text-[22px] font-medium text-ink">
            Course materials
          </h2>
          <span className="text-[13px] font-medium text-ink-muted">
            {materials.length} {materials.length === 1 ? "file" : "files"}
          </span>
        </div>

        {materials.length === 0 ? (<p className="m-0 rounded-xl border border-dashed border-hairline bg-paper/70 p-6 text-center text-[14px] text-ink-muted">
            {isOwner
                ? "No materials uploaded yet. Add a PDF, TXT, or MD file above."
                : "No materials have been uploaded to this course yet."}
          </p>) : (<ul className="m-0 flex list-none flex-col gap-3 p-0">
            {materials.map((item) => {
                const badge = STATUS_BADGE[item.status] ?? STATUS_BADGE.uploaded;
                const isBusy = processingId === item.id || deletingId === item.id;
                return (<li key={item.id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-hairline bg-paper px-4 py-3.5">
                  <div className="min-w-0 flex-1">
                    <p className="m-0 truncate text-[15px] font-medium text-ink">
                      {item.title}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <span className={`inline-flex items-center rounded-full border px-3 py-0.5 text-[12px] font-medium ${badge.className}`}>
                      {processingId === item.id ? "Processing..." : badge.label}
                    </span>

                    {isOwner &&
                        (item.status === "failed" || item.status === "uploaded") ? (<button type="button" disabled={isBusy} onClick={() => triggerProcess(item.id)} className="cursor-pointer rounded-full border border-hairline bg-card px-3 py-1 text-[12px] font-medium text-ink hover:border-teal/40 hover:bg-mist disabled:opacity-50">
                        Retry
                      </button>) : null}

                    {isOwner ? (<button type="button" disabled={isBusy} onClick={() => handleDelete(item)} className="cursor-pointer rounded-full border border-hairline bg-card px-3 py-1 text-[12px] font-medium text-ink-muted hover:bg-alert hover:text-ink disabled:opacity-50">
                        {deletingId === item.id ? "Deleting..." : "Delete"}
                      </button>) : null}
                  </div>
                </li>);
            })}
          </ul>)}
      </section>
    </div>);
}
