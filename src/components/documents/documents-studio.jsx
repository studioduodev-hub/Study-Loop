import Link from "@/lib/navigation";
import { useRouter } from "@/lib/navigation";
import { useEffect, useMemo, useRef, useState, } from "react";
import { AnimalSticker, FunBadgeSeal, SetBadgeIcon, getSetTheme } from "@/components/dashboard/set-customization";
import { FilePreviewCard } from "@/components/documents/file-preview-card";
import { AppShell } from "@/components/layout/app-shell";
import { CustomSelect } from "@/components/shared/custom-select";
import { MAX_FILE_BYTES } from "@/lib/materials/chunk";
import { logStudentActivity } from "@/lib/student/activity";
import { useStudent } from "@/lib/student/StudentProvider";
import { createClient } from "@/lib/supabase/client";
import { getSupabaseEnv } from "@/lib/supabase/env";
const ALLOWED_EXTS = [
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
const IMAGE_EXTS = new Set(["png", "jpg", "jpeg", "webp"]);
const VIDEO_EXTS = new Set(["mp4", "webm"]);
function sanitizeSlug(name) {
    return (name
        .toLowerCase()
        .replace(/[^a-z0-9._-]+/g, "-")
        .replace(/^-+|-+$/g, "")
        .slice(0, 80) || "document");
}
function WindowsFolderArt({ filled, previewExts = [] }) {
    const firstTag = (previewExts[0] || "DOC").toUpperCase().slice(0, 4);
    const secondTag = (previewExts[1] || "").toUpperCase().slice(0, 4);
    return (<svg width="64" height="52" viewBox="0 0 64 52" fill="none" aria-hidden="true" className="shrink-0 drop-shadow-[0_3px_6px_rgba(43,35,32,0.1)]">
        {/* Backplate + StudyFetch butter yellow top tab */}
        <path d="M4 10C4 6.686 6.686 4 10 4H22.2C24.1 4 25.9 4.9 27.05 6.4L30.2 10.5H54C57.314 10.5 60 13.186 60 16.5V42C60 45.314 57.314 48 54 48H10C6.686 48 4 45.314 4 42V10Z" fill="#E3CE4A"/>
        {filled ? (<g>
            {/* Inner preview sheets */}
            <rect x="28" y="8" width="24" height="24" rx="3" transform="rotate(4 28 8)" fill="#EFD9FB" stroke="#CBB0DB" strokeWidth="1"/>
            {secondTag ? (
              <text x="41" y="18" fontSize="6" fontWeight="700" fill="#141414" textAnchor="middle">{secondTag}</text>
            ) : null}
            <rect x="11" y="10" width="28" height="24" rx="3" transform="rotate(-3 11 10)" fill="#FFFFFF" stroke="#E5E1D8" strokeWidth="1"/>
            <text x="24" y="19" fontSize="6.5" fontWeight="700" fill="#141414" textAnchor="middle">{firstTag}</text>
            <line x1="15" y1="23" x2="33" y2="23" stroke="#BDB8AE" strokeWidth="1.4" strokeLinecap="round"/>
          </g>) : null}
        {/* Front StudyFetch butter-yellow plate */}
        <path d={filled
            ? "M4 23C4 20.239 6.239 18 9 18H24.5C26.1 18 27.6 17.25 28.55 15.97L30.45 13.43C31.4 12.15 32.9 11.4 34.5 11.4H55C57.761 11.4 60 13.639 60 16.4V42C60 45.314 57.314 48 54 48H10C6.686 48 4 45.314 4 42V23Z"
            : "M4 17C4 14.239 6.239 12 9 12H55C57.761 12 60 14.239 60 17V42C60 45.314 57.314 48 54 48H10C6.686 48 4 45.314 4 42V17Z"} fill="#FCF08E"/>
        <path d={filled ? "M31 13H55" : "M8 13.5H56"} stroke="#FFF8C4" strokeWidth="1.4" strokeLinecap="round" opacity="0.9"/>
      </svg>);
}
function getFileExtension(name) {
    return name.split(".").pop()?.toLowerCase() ?? "txt";
}
function rankText(text, q) {
    const lower = text.toLowerCase();
    if (lower === q)
        return 0;
    if (lower.startsWith(q))
        return 1;
    const word = new RegExp(`\\b${q.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}`, "i");
    if (word.test(lower))
        return 2;
    const idx = lower.indexOf(q);
    return idx >= 0 ? 3 + Math.min(idx / 100, 0.9) : 99;
}
export function DocumentsStudio({ data, initialDocId, initialSetId, initialFolderId, }) {
    const router = useRouter();
    const { refreshStudentData } = useStudent();
    const fileInputRef = useRef(null);
    useEffect(() => {
        if (initialDocId) {
            router.replace(`/documents/${initialDocId}`);
        }
    }, [initialDocId, router]);
    const resolvedInitFolder = initialFolderId
        ? data.folders.find((f) => f.id === initialFolderId)
        : undefined;
    const [activeCourseId, setActiveCourseId] = useState(initialSetId ?? resolvedInitFolder?.courseId ?? null);
    const [activeFolderId, setActiveFolderId] = useState(initialFolderId ?? null);
    // Filter & search controls (Grid view only)
    const [searchQuery, setSearchQuery] = useState("");
    const [typeFilter, setTypeFilter] = useState("all");
    const [sortBy, setSortBy] = useState("recent");
    // Rename / Delete modal state
    const [renameTarget, setRenameTarget] = useState(null);
    const [renameValue, setRenameValue] = useState("");
    const [renaming, setRenaming] = useState(false);
    const [actionError, setActionError] = useState("");
    // Menus & popups
    const [plusMenuOpen, setPlusMenuOpen] = useState(false);
    const [contextMenu, setContextMenu] = useState(null);
    const [newSetModalOpen, setNewSetModalOpen] = useState(false);
    const [newFolderModalOpen, setNewFolderModalOpen] = useState(false);
    const [newDocModalOpen, setNewDocModalOpen] = useState(false);
    const [newYoutubeModalOpen, setNewYoutubeModalOpen] = useState(false);
    const [uploadPanelOpen, setUploadPanelOpen] = useState(false);
    // Form states
    const [setTitle, setSetTitle] = useState("");
    const [setSubject, setSetSubject] = useState("");
    const [creatingSet, setCreatingSet] = useState(false);
    const [folderName, setFolderName] = useState("");
    const [folderCourseId, setFolderCourseId] = useState(data.courses[0]?.id ?? "");
    const [creatingFolder, setCreatingFolder] = useState(false);
    const [newDocTitle, setNewDocTitle] = useState("");
    const [newDocExt, setNewDocExt] = useState("txt");
    const [creatingDoc, setCreatingDoc] = useState(false);
    const [ytTitle, setYtTitle] = useState("");
    const [ytUrl, setYtUrl] = useState("");
    const [addingYt, setAddingYt] = useState(false);
    // Upload & real percent progress bar state
    const [uploadCourseId, setUploadCourseId] = useState(data.courses[0]?.id ?? "");
    const [dragActive, setDragActive] = useState(false);
    const [selectedFile, setSelectedFile] = useState(null);
    const [uploading, setUploading] = useState(false);
    const [uploadPercent, setUploadPercent] = useState(0);
    const [uploadStage, setUploadStage] = useState("");
    const [uploadError, setUploadError] = useState("");
    const [uploadSuccess, setUploadSuccess] = useState("");
    const [openMenuKey, setOpenMenuKey] = useState(null);
    const [deleteConfirmSet, setDeleteConfirmSet] = useState(null);
    useEffect(() => {
        function dismissMenus() {
            setContextMenu(null);
            setPlusMenuOpen(false);
            setOpenMenuKey(null);
        }
        window.addEventListener("click", dismissMenus);
        return () => window.removeEventListener("click", dismissMenus);
    }, []);
    const folderPath = useMemo(() => {
        const chain = [];
        let currentId = activeFolderId;
        while (currentId) {
            const f = data.folders.find((item) => item.id === currentId);
            if (!f)
                break;
            chain.unshift(f);
            currentId = f.parentId;
        }
        return chain;
    }, [activeFolderId, data.folders]);
    const activeCourse = useMemo(() => data.courses.find((c) => c.id === activeCourseId) ?? null, [activeCourseId, data.courses]);
    const visibleSets = useMemo(() => {
        const q = searchQuery.trim().toLowerCase();
        const list = [...data.courses];
        if (q) {
            return list
                .map((c) => ({ c, s: rankText(`${c.title} ${c.subject}`, q) }))
                .filter((x) => x.s < 90)
                .sort((a, b) => a.s - b.s)
                .map((x) => x.c);
        }
        if (sortBy === "az") {
            return list.sort((a, b) => a.title.localeCompare(b.title));
        }
        return list;
    }, [data.courses, searchQuery, sortBy]);
    const visibleFolders = useMemo(() => {
        const q = searchQuery.trim().toLowerCase();
        const scoped = data.folders.filter((f) => {
            if (activeFolderId)
                return f.parentId === activeFolderId;
            if (activeCourseId)
                return f.courseId === activeCourseId && f.parentId === null;
            return f.parentId === null;
        });
        if (q) {
            return scoped
                .map((f) => ({ f, s: rankText(f.name, q) }))
                .filter((x) => x.s < 90)
                .sort((a, b) => a.s - b.s)
                .map((x) => x.f);
        }
        if (sortBy === "az") {
            return [...scoped].sort((a, b) => a.name.localeCompare(b.name));
        }
        return scoped;
    }, [data.folders, activeFolderId, activeCourseId, searchQuery, sortBy]);
    const visibleDocuments = useMemo(() => {
        const q = searchQuery.trim().toLowerCase();
        const scoped = data.documents.filter((d) => {
            if (q)
                return true;
            if (activeFolderId)
                return d.folderId === activeFolderId;
            if (activeCourseId)
                return d.courseId === activeCourseId && d.folderId === null;
            return true;
        });
        const typed = scoped.filter((d) => {
            if (typeFilter === "all")
                return true;
            if (typeFilter === "notes")
                return d.fileType === "txt" || d.editable;
            if (typeFilter === "code")
                return d.fileType === "py" || d.fileType === "cpp";
            if (typeFilter === "office")
                return ["docx", "ppt", "pptx"].includes(d.fileType);
            if (typeFilter === "pdf")
                return d.fileType === "pdf";
            return true;
        });
        if (q) {
            return typed
                .map((d) => ({ d, s: rankText(`${d.title} ${d.courseTitle}`, q) }))
                .filter((x) => x.s < 90)
                .sort((a, b) => a.s - b.s)
                .map((x) => x.d);
        }
        if (sortBy === "az") {
            return [...typed].sort((a, b) => a.title.localeCompare(b.title));
        }
        return typed;
    }, [data.documents, activeCourseId, activeFolderId, typeFilter, searchQuery, sortBy]);
    const visibleVideos = useMemo(() => {
        return data.videos.filter((v) => {
            if (activeCourseId && v.courseId !== activeCourseId)
                return false;
            if (activeFolderId && v.folderId !== activeFolderId)
                return false;
            return true;
        });
    }, [data.videos, activeCourseId, activeFolderId]);
    function validateAndStageFile(file) {
        setUploadError("");
        setUploadSuccess("");
        if (!file) {
            setSelectedFile(null);
            return;
        }
        const lower = file.name.toLowerCase();
        const allowed = ALLOWED_EXTS.some((ext) => lower.endsWith(ext));
        if (!allowed) {
            setUploadError("Allowed document formats: PDF, DOCX, TXT, PPT, PPTX, Python (.py), and C++ (.cpp). Excel files are disabled.");
            setSelectedFile(null);
            return;
        }
        if (file.size === 0 || file.size > MAX_FILE_BYTES) {
            setUploadError("File size must be between 1 byte and 10 MB.");
            setSelectedFile(null);
            return;
        }
        setSelectedFile(file);
        setUploadPanelOpen(true);
    }
    function handleDrop(e) {
        e.preventDefault();
        e.stopPropagation();
        setDragActive(false);
        validateAndStageFile(e.dataTransfer.files[0] ?? null);
    }
    async function ensureCourseId() {
        const chosen = activeCourseId || uploadCourseId || data.courses[0]?.id;
        if (chosen)
            return chosen;
        const supabase = createClient();
        if (!supabase)
            return null;
        const { data: created, error } = await supabase
            .from("courses")
            .insert({
            title: "My First Study Set",
            subject: "General",
        })
            .select("id")
            .single();
        if (error || !created)
            return null;
        return created.id;
    }
    async function uploadWithRealProgress(storagePath, file, accessToken) {
        const env = getSupabaseEnv();
        if (!env) {
            throw new Error("Supabase URL or key missing.");
        }
        const { url: supabaseUrl, publishableKey: supabaseKey } = env;
        await new Promise((resolve, reject) => {
            const xhr = new XMLHttpRequest();
            const encodedPath = storagePath
                .split("/")
                .map((seg) => encodeURIComponent(seg))
                .join("/");
            xhr.open("POST", `${supabaseUrl}/storage/v1/object/materials/${encodedPath}`);
            xhr.setRequestHeader("Authorization", `Bearer ${accessToken}`);
            xhr.setRequestHeader("apikey", supabaseKey);
            xhr.setRequestHeader("x-upsert", "true");
            const uploadMime = file.name.toLowerCase().endsWith(".pdf")
                ? "application/pdf"
                : file.name.toLowerCase().endsWith(".py") || file.name.toLowerCase().endsWith(".cpp") || file.name.toLowerCase().endsWith(".txt")
                    ? "text/plain;charset=utf-8"
                    : file.type || "application/octet-stream";
            xhr.setRequestHeader("Content-Type", uploadMime);
            xhr.upload.onprogress = (evt) => {
                if (evt.lengthComputable && evt.total > 0) {
                    const pct = Math.min(65, Math.max(10, Math.round(10 + (evt.loaded / evt.total) * 55)));
                    setUploadPercent(pct);
                    setUploadStage(`Uploading bytes to Storage (${pct}%)`);
                }
            };
            xhr.onload = () => {
                if (xhr.status >= 200 && xhr.status < 300)
                    resolve();
                else
                    reject(new Error(`Storage upload failed (${xhr.status})`));
            };
            xhr.onerror = () => reject(new Error("Network error uploading file."));
            xhr.send(file);
        });
    }
    async function handleUploadSubmit(event) {
        event.preventDefault();
        setUploadError("");
        setUploadSuccess("");
        if (!selectedFile) {
            setUploadError("Select or drop a file first.");
            return;
        }
        const supabase = createClient();
        if (!supabase)
            return;
        setUploading(true);
        setUploadPercent(5);
        setUploadStage("Preparing upload (5%)");
        try {
            const targetCourseId = await ensureCourseId();
            if (!targetCourseId) {
                setUploadError("Could not resolve Study Set for upload.");
                return;
            }
            const { data: { session }, } = await supabase.auth.getSession();
            if (!session?.access_token) {
                setUploadError("Please log in again to upload.");
                return;
            }
            const ext = getFileExtension(selectedFile.name);
            const storagePath = `${data.profile.id}/${targetCourseId}/${Date.now()}-${sanitizeSlug(selectedFile.name)}`;
            setUploadPercent(10);
            setUploadStage("Uploading to Storage (10%)");
            await uploadWithRealProgress(storagePath, selectedFile, session.access_token);
            setUploadPercent(75);
            setUploadStage("Saving metadata to Database (75%)");
            const cleanTitle = selectedFile.name.replace(/\.[^.]+$/, "").trim() || selectedFile.name;
            const isEditable = EDITABLE_EXTS.has(ext);
            let previewSeed = null;
            if (PREVIEW_TEXT_EXTS.has(ext)) {
                const raw = await selectedFile.text();
                previewSeed = ext === "txt"
                    ? `<p>${raw.replace(/</g, "&lt;").replace(/\n/g, "</p><p>")}</p>`
                    : raw;
            }
            const { data: insertedMat, error: dbErr } = await supabase
                .from("materials")
                .insert({
                course_id: targetCourseId,
                folder_id: activeFolderId,
                title: cleanTitle,
                storage_path: storagePath,
                file_type: ext,
                editable: isEditable,
                rich_content: previewSeed,
            })
                .select("id")
                .single();
            if (dbErr || !insertedMat) {
                setUploadError(dbErr?.message ?? "Failed to save database row.");
                return;
            }
            if (!IMAGE_EXTS.has(ext) && !VIDEO_EXTS.has(ext)) {
                setUploadPercent(90);
                setUploadStage("Indexing text pages (90%)");
                await fetch("/api/documents/analyze", {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({ materialId: insertedMat.id }),
                });
            }
            await logStudentActivity(supabase, "doc_upload", `Uploaded "${cleanTitle}"`, `Format: ${ext.toUpperCase()}`);
            setUploadPercent(100);
            setUploadStage("Upload & Database save complete (100%)");
            setUploadSuccess(`Saved "${cleanTitle}" (${ext.toUpperCase()})`);
            setSelectedFile(null);
            if (fileInputRef.current)
                fileInputRef.current.value = "";
            router.refresh();
        }
        catch (err) {
            setUploadError(err instanceof Error ? err.message : "Upload failed unexpectedly.");
        }
        finally {
            setUploading(false);
        }
    }
    async function handleCreateSet(event) {
        event.preventDefault();
        if (!setTitle.trim())
            return;
        setCreatingSet(true);
        setActionError("");
        try {
            const res = await fetch("/api/workspace/sets", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    title: setTitle.trim(),
                    subject: setSubject.trim() || "Study Set",
                }),
            });
            const payload = (await res.json());
            if (res.ok && payload.set) {
                setSetTitle("");
                setSetSubject("");
                setNewSetModalOpen(false);
                setActiveCourseId(payload.set.id);
                setActiveFolderId(null);
                router.refresh();
            }
            else {
                setActionError(payload.error || "Could not create Study Set.");
            }
        }
        finally {
            setCreatingSet(false);
        }
    }
    async function handleCreateFolder(event) {
        event.preventDefault();
        if (!folderName.trim())
            return;
        setCreatingFolder(true);
        setActionError("");
        try {
            const targetCourseId = activeCourseId || folderCourseId || (await ensureCourseId());
            const res = await fetch("/api/workspace/folders", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    courseId: targetCourseId,
                    parentId: activeFolderId,
                    name: folderName.trim(),
                }),
            });
            const payload = (await res.json());
            if (res.ok) {
                setFolderName("");
                setNewFolderModalOpen(false);
                router.refresh();
            }
            else {
                setActionError(payload.error || "Could not create folder.");
            }
        }
        finally {
            setCreatingFolder(false);
        }
    }
    async function handleRenameSubmit(event) {
        event.preventDefault();
        if (!renameTarget || !renameValue.trim())
            return;
        setRenaming(true);
        setActionError("");
        try {
            const endpoint = renameTarget.kind === "set"
                ? "/api/workspace/sets"
                : renameTarget.kind === "folder"
                    ? "/api/workspace/folders"
                    : "/api/workspace/materials";
            const bodyPayload = renameTarget.kind === "folder"
                ? { id: renameTarget.id, name: renameValue.trim() }
                : { id: renameTarget.id, title: renameValue.trim() };
            const res = await fetch(endpoint, {
                method: "PATCH",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify(bodyPayload),
            });
            const payload = (await res.json());
            if (!res.ok) {
                setActionError(payload.error || "Could not rename item.");
                return;
            }
            setRenameTarget(null);
            setRenameValue("");
            router.refresh();
        }
        finally {
            setRenaming(false);
        }
    }
    async function handleDeleteItem(kind, id) {
        setActionError("");
        const endpoint = kind === "set"
            ? `/api/workspace/sets?id=${encodeURIComponent(id)}`
            : kind === "folder"
                ? `/api/workspace/folders?id=${encodeURIComponent(id)}`
                : `/api/workspace/materials?id=${encodeURIComponent(id)}`;
        const res = await fetch(endpoint, { method: "DELETE" });
        if (!res.ok) {
            const payload = (await res.json());
            setActionError(payload.error || "Could not delete item.");
            return;
        }
        if (kind === "set" && activeCourseId === id) {
            setActiveCourseId(null);
            setActiveFolderId(null);
        }
        if (kind === "folder" && activeFolderId) {
            setActiveFolderId(null);
        }
        router.refresh();
    }
    async function handleCreateRichDoc(event) {
        event.preventDefault();
        if (!newDocTitle.trim())
            return;
        const supabase = createClient();
        if (!supabase)
            return;
        setCreatingDoc(true);
        try {
            const targetCourseId = await ensureCourseId();
            if (!targetCourseId)
                return;
            const starterContent = newDocExt === "py"
                ? `# ${newDocTitle.trim()}\n\ndef main():\n    pass\n`
                : newDocExt === "cpp"
                    ? `// ${newDocTitle.trim()}\n#include <iostream>\n\nint main() {\n    return 0;\n}\n`
                    : `<h2>${newDocTitle.trim().replace(/</g, "&lt;")}</h2><p>Write your formatted notes here.</p>`;
            const storagePath = `${data.profile.id}/${targetCourseId}/${Date.now()}-${sanitizeSlug(newDocTitle)}.${newDocExt}`;
            const { data: created, error } = await supabase
                .from("materials")
                .insert({
                course_id: targetCourseId,
                folder_id: activeFolderId,
                title: newDocTitle.trim(),
                storage_path: storagePath,
                file_type: newDocExt,
                editable: newDocExt === "txt",
                rich_content: starterContent,
            })
                .select("id, title")
                .single();
            if (!error && created) {
                await logStudentActivity(supabase, "doc_create", `Created document "${created.title}"`);
                setNewDocTitle("");
                setNewDocModalOpen(false);
                await refreshStudentData();
                router.push(`/documents/${created.id}`);
            }
        }
        finally {
            setCreatingDoc(false);
        }
    }
    async function handleAddYoutubeInsideSet(event) {
        event.preventDefault();
        if (!ytTitle.trim() || !ytUrl.trim())
            return;
        setAddingYt(true);
        setActionError("");
        try {
            const targetCourseId = await ensureCourseId();
            const res = await fetch("/api/lectures", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    courseId: targetCourseId,
                    folderId: activeFolderId,
                    title: ytTitle.trim(),
                    youtubeUrl: ytUrl.trim(),
                }),
            });
            if (res.ok) {
                setYtTitle("");
                setYtUrl("");
                setNewYoutubeModalOpen(false);
                router.refresh();
            }
            else {
                const payload = (await res.json());
                setActionError(payload.error || "Could not add YouTube video.");
            }
        }
        finally {
            setAddingYt(false);
        }
    }
    function handleContextMenuOpen(e) {
        e.preventDefault();
        setContextMenu({
            x: Math.min(e.clientX, window.innerWidth - 220),
            y: Math.min(e.clientY, window.innerHeight - 240),
        });
    }
    return (<AppShell activeRoute="documents" profile={data.profile} courses={data.courses} folders={data.folders} documents={data.documents} videos={data.videos} activities={data.activities}>
      <div onContextMenu={handleContextMenuOpen} className="space-y-6">
        {/* Top Action Bar */}
        <section className="flex flex-wrap items-center justify-between gap-4 border-b border-hairline pb-5">
          <div>
            <nav aria-label="Folder breadcrumbs" className="flex flex-wrap items-center gap-1.5 text-[13px] text-ink-muted">
              <button type="button" onClick={() => {
            setActiveCourseId(null);
            setActiveFolderId(null);
        }} className="cursor-pointer font-medium text-teal hover:underline">
                My Study Sets
              </button>
              {activeCourse ? (<>
                  <span>/</span>
                  <button type="button" onClick={() => setActiveFolderId(null)} className="cursor-pointer font-medium text-ink hover:underline">
                    {activeCourse.title}
                  </button>
                </>) : null}
              {folderPath.map((f) => (<span key={f.id} className="inline-flex items-center gap-1.5">
                  <span>/</span>
                  <button type="button" onClick={() => setActiveFolderId(f.id)} className="cursor-pointer font-medium text-ink hover:underline">
                    {f.name}
                  </button>
                </span>))}
            </nav>

            <h1 className="mt-1 mb-0 font-serif text-[30px] font-medium text-ink">
              {activeFolderId
            ? folderPath[folderPath.length - 1]?.name ?? "Folder"
            : activeCourse
                ? `${activeCourse.title} — Materials`
                : "My Study Sets & Drive"}
            </h1>
          </div>

          <div className="relative flex flex-wrap items-center gap-2">
            <div className="relative">
              <button type="button" aria-label="New item" onClick={(e) => {
            e.stopPropagation();
            setPlusMenuOpen((prev) => !prev);
        }} className="inline-flex h-10 cursor-pointer items-center gap-1.5 rounded-lg border border-hairline bg-card px-3.5 text-[13px] font-medium text-ink hover:border-ink/30">
                <span className="text-[16px] leading-none">+</span>
                <span>New</span>
              </button>

              {plusMenuOpen ? (<div onClick={(e) => e.stopPropagation()} className="animate-hero-enter absolute top-full right-0 z-40 mt-1.5 w-56 rounded-xl border border-hairline bg-card p-1.5 shadow-[0_14px_34px_rgba(43,35,32,0.14)]">
                  <button type="button" onClick={() => {
                setPlusMenuOpen(false);
                setNewSetModalOpen(true);
            }} className="block w-full cursor-pointer rounded-lg px-3 py-2 text-left text-[13px] font-medium text-ink hover:bg-paper">
                    Create Study Set
                  </button>
                  <button type="button" onClick={() => {
                setPlusMenuOpen(false);
                setNewFolderModalOpen(true);
            }} className="block w-full cursor-pointer rounded-lg px-3 py-2 text-left text-[13px] font-medium text-ink hover:bg-paper">
                    Create Folder
                  </button>
                  <button type="button" onClick={() => {
                setPlusMenuOpen(false);
                setNewDocModalOpen(true);
            }} className="block w-full cursor-pointer rounded-lg px-3 py-2 text-left text-[13px] font-medium text-ink hover:bg-paper">
                    New Rich Document
                  </button>
                  <button type="button" onClick={() => {
                setPlusMenuOpen(false);
                setNewYoutubeModalOpen(true);
            }} className="block w-full cursor-pointer rounded-lg px-3 py-2 text-left text-[13px] font-medium text-ink hover:bg-paper">
                    Add YouTube Link
                  </button>
                  <button type="button" onClick={() => {
                setPlusMenuOpen(false);
                setUploadPanelOpen(true);
            }} className="block w-full cursor-pointer rounded-lg px-3 py-2 text-left text-[13px] font-medium text-teal hover:bg-paper">
                    Upload File / Picture / Video
                  </button>
                </div>) : null}
            </div>

            <button type="button" onClick={() => setNewFolderModalOpen(true)} className="inline-flex h-10 cursor-pointer items-center gap-1.5 rounded-lg border border-hairline bg-card px-3.5 text-[13px] font-medium text-ink hover:border-ink/30">
              Folder
            </button>

            <button type="button" onClick={() => setUploadPanelOpen((prev) => !prev)} className="inline-flex h-10 cursor-pointer items-center gap-1.5 rounded-lg bg-ink px-4 text-[13px] font-medium text-paper">
              Upload Material
            </button>
          </div>
        </section>

        {/* Filter, Search, View Toggle Bar */}
        <section className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <CustomSelect
              ariaLabel="Filter by Study Set"
              className="min-w-[155px]"
              value={activeCourseId ?? ""}
              onChange={(val) => {
                setActiveCourseId(val || null);
                setActiveFolderId(null);
              }}
              options={[
                { value: "", label: "All Study Sets" },
                ...data.courses.map((c) => ({ value: c.id, label: c.title })),
              ]}
            />

            <CustomSelect
              ariaLabel="Filter file types"
              className="min-w-[180px]"
              value={typeFilter}
              onChange={(val) => setTypeFilter(val)}
              options={[
                { value: "all", label: "All Types" },
                { value: "notes", label: "Editable Notes (.txt)" },
                { value: "code", label: "Python (.py) & C++ (.cpp)" },
                { value: "pdf", label: "PDFs (Read-Only)" },
                { value: "office", label: "Word & PPT Slides (Read-Only)" },
              ]}
            />

            <CustomSelect
              ariaLabel="Sort items"
              className="min-w-[140px]"
              value={sortBy}
              onChange={(val) => setSortBy(val)}
              options={[
                { value: "recent", label: "Recent" },
                { value: "az", label: "Alphabetical (A-Z)" },
              ]}
            />
          </div>

          <div className="flex w-full flex-1 flex-wrap items-center justify-end gap-2">
            <input type="search" value={searchQuery} onChange={(e) => setSearchQuery(e.target.value)} placeholder="Search sets or files..." className="h-9 w-full rounded-lg border border-hairline bg-card px-3 text-[13px] text-ink focus:border-teal focus:outline-none sm:max-w-[260px]"/>
          </div>
        </section>

        {actionError ? (<p role="alert" className="m-0 rounded-lg border border-red-300 bg-alert px-3.5 py-2 text-[13px] font-medium text-ink">
            {actionError}
          </p>) : null}

        {/* Upload Drawer with Real Progress Bar */}
        {uploadPanelOpen || uploadPercent > 0 ? (<section id="upload" className="rounded-xl border border-hairline bg-card p-6">
            <div className="mb-3 flex items-center justify-between gap-2">
              <div>
                <h2 className="m-0 font-serif text-[20px] font-medium text-ink">
                  Upload Study Documents &amp; Code
                </h2>
                <p className="mt-0.5 mb-0 text-[13px] text-ink-muted">
                  Supports PDF, DOCX, TXT (editable), PPT/PPTX, Python (.py), and C++ (.cpp) up to 10 MB.
                </p>
              </div>
              <button type="button" onClick={() => {
                setUploadPanelOpen(false);
                setUploadPercent(0);
                setUploadStage("");
            }} className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg border border-hairline bg-paper text-ink">
                ✕
              </button>
            </div>

            <form onSubmit={handleUploadSubmit} className="space-y-4">
              {!activeCourseId && data.courses.length > 0 ? (<div className="flex flex-wrap items-center gap-2">
                  <span className="text-[13px] font-medium text-ink">
                    Target Study Set:
                  </span>
                  <CustomSelect
                    ariaLabel="Target Study Set"
                    variant="paper"
                    className="min-w-[180px]"
                    value={uploadCourseId}
                    onChange={(val) => setUploadCourseId(val)}
                    options={data.courses.map((c) => ({ value: c.id, label: c.title }))}
                  />
                </div>) : null}

              <div onDragOver={(e) => {
                e.preventDefault();
                setDragActive(true);
            }} onDragLeave={() => setDragActive(false)} onDrop={handleDrop} className={`flex flex-col items-center justify-center rounded-lg border-2 border-dashed px-6 py-8 text-center transition-colors ${dragActive
                ? "border-teal bg-mist/40"
                : "border-hairline bg-paper"}`}>
                <p className="m-0 font-serif text-[18px] font-medium text-ink">
                  {selectedFile
                ? `Ready: ${selectedFile.name}`
                : "Drag & drop any document, picture, or video here"}
                </p>

                <div className="mt-3 flex flex-wrap justify-center gap-2">
                  <label htmlFor="documents-file-input" className="inline-flex h-9 cursor-pointer items-center rounded-lg border border-hairline bg-card px-4 text-[13px] font-medium text-ink">
                    Choose file
                  </label>
                  <input ref={fileInputRef} id="documents-file-input" type="file" accept=".pdf,.docx,.txt,.ppt,.pptx,.py,.cpp" onChange={(e) => validateAndStageFile(e.target.files?.[0] ?? null)} className="sr-only"/>
                  {selectedFile ? (<button type="submit" disabled={uploading} className="inline-flex h-9 cursor-pointer items-center rounded-lg bg-teal px-5 text-[13px] font-medium text-on disabled:opacity-60">
                      {uploading ? `Uploading (${uploadPercent}%)` : "Start Upload"}
                    </button>) : null}
                </div>
              </div>

              {uploading || uploadPercent > 0 ? (<div role="progressbar" aria-valuenow={uploadPercent} aria-valuemin={0} aria-valuemax={100} className="rounded-lg border border-hairline bg-paper p-3.5">
                  <div className="mb-1.5 flex items-center justify-between text-[12px] font-medium">
                    <span className="text-ink">{uploadStage}</span>
                    <span className="font-mono text-teal">{uploadPercent}%</span>
                  </div>
                  <div className="h-2.5 w-full overflow-hidden rounded-full bg-card">
                    <div className="h-full bg-teal transition-all duration-300" style={{ width: `${uploadPercent}%` }}/>
                  </div>
                </div>) : null}

              {uploadError ? (<p role="alert" className="m-0 rounded-lg border border-hairline bg-alert px-3.5 py-2 text-[13px] text-ink">
                  {uploadError}
                </p>) : null}
              {uploadSuccess ? (<p className="m-0 rounded-lg border border-teal/30 bg-mist px-3.5 py-2 text-[13px] text-ink">
                  {uploadSuccess}
                </p>) : null}
            </form>
          </section>) : null}

        {/* Top-Level Study Sets Portrait Cards (Calm flat surfaces — NO yellow hover) */}
        {!activeCourseId && !activeFolderId ? (<section>
            <p className="mb-3 text-[12px] font-semibold tracking-wide text-ink-muted">
              Study Sets ({visibleSets.length})
            </p>
            <div className="grid grid-cols-[repeat(auto-fill,minmax(215px,1fr))] gap-4">
              <button type="button" onClick={() => setNewSetModalOpen(true)} className="flex min-h-[168px] cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed border-hairline bg-paper p-4 text-center transition-colors hover:border-teal/50">
                <span className="flex h-10 w-10 items-center justify-center rounded-lg border border-hairline bg-card text-[20px] text-ink">
                  +
                </span>
                <span className="mt-3 text-[14px] font-semibold text-ink">
                  New study set
                </span>
              </button>

              {visibleSets.map((course) => {
                const count = data.documents.filter((d) => d.courseId === course.id).length;
                const menuKey = `set:${course.id}`;
                const isOpen = openMenuKey === menuKey;
                const theme = getSetTheme(course);
                return (<div key={course.id} className={`relative flex min-h-[168px] flex-col justify-between overflow-visible rounded-2xl border border-hairline p-4 transition-[border-color,box-shadow] duration-200 hover:border-ink/40 hover:shadow-md ${theme.color.cls}`}>
                    {theme.animals.map((an, idx) => (
                      <div
                        key={an.id}
                        aria-hidden="true"
                        style={{
                          left: `${Math.min(86, theme.stickerPos.x - idx * 14)}%`,
                          top: `${Math.min(78, theme.stickerPos.y + (idx % 2) * 14)}%`,
                          transform: `translate(-50%, -50%) rotate(${idx % 2 === 0 ? -6 : 8}deg)`,
                        }}
                        className="pointer-events-none absolute z-10 drop-shadow-[0_3px_6px_rgba(43,35,32,0.18)]"
                      >
                        <AnimalSticker id={an.id} size={idx === 0 ? 38 : 30} />
                      </div>
                    ))}
                    <div className="relative z-20 flex items-start justify-between gap-2">
                      <div className="flex items-center gap-1.5">
                        <button type="button" onClick={() => {
                        setActiveCourseId(course.id);
                        setActiveFolderId(null);
                    }} className="inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-lg border border-hairline/60 bg-card text-teal shadow-xs" aria-label={`Open Set ${course.title}`}>
                          <SetBadgeIcon name={theme.icon} size={18}/>
                        </button>
                        {theme.fun ? <FunBadgeSeal fun={theme.fun}/> : null}
                      </div>

                      <div className="relative" onClick={(e) => e.stopPropagation()}>
                        <button type="button" aria-label={`More options for set ${course.title}`} onClick={() => setOpenMenuKey(isOpen ? null : menuKey)} className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-lg text-ink-muted hover:bg-card hover:text-ink">
                          ⋮
                        </button>
                        {isOpen ? (<div className="absolute top-full right-0 z-30 mt-1 w-32 rounded-xl border border-hairline bg-card p-1 shadow-xl">
                            <button type="button" onClick={() => {
                            setOpenMenuKey(null);
                            setRenameTarget({ kind: "set", id: course.id, title: course.title });
                            setRenameValue(course.title);
                        }} className="block w-full cursor-pointer rounded-lg px-3 py-1.5 text-left text-[12px] font-medium text-ink hover:bg-mist">
                              Rename
                            </button>
                            <button type="button" onClick={() => {
                            setOpenMenuKey(null);
                            setDeleteConfirmSet(course);
                        }} className="block w-full cursor-pointer rounded-lg px-3 py-1.5 text-left text-[12px] font-medium text-red-700 hover:bg-alert">
                              Delete
                            </button>
                          </div>) : null}
                      </div>
                    </div>

                    <button type="button" onClick={() => {
                        setActiveCourseId(course.id);
                        setActiveFolderId(null);
                    }} className="mt-2 cursor-pointer text-left">
                      <p className="m-0 line-clamp-2 font-serif text-[17px] font-medium text-ink">
                        {course.title}
                      </p>
                      <p className="mt-1 mb-0 text-[12px] text-ink-muted">
                        {count} {count === 1 ? "item" : "items"} · {course.subject || "Set"}
                      </p>
                    </button>
                  </div>);
            })}
            </div>
          </section>) : null}

        {/* Blank Study Set Onboarding ("Sync with your Class") */}
        {activeCourse && visibleFolders.length === 0 && visibleDocuments.length === 0 && visibleVideos.length === 0 ? (<section className="flex flex-col items-start justify-between gap-4 rounded-2xl border border-hairline bg-card p-6 sm:flex-row sm:items-center">
            <div>
              <p className="m-0 font-serif text-[20px] font-medium text-ink">
                Sync &ldquo;{activeCourse.title}&rdquo; with your Class
              </p>
              <p className="mt-1 mb-0 text-[13px] text-ink-muted">
                This set is empty. Create a Windows 11 folder or upload PDF, DOCX, TXT, PPT, Python, or C++ notes to unlock Quizzes, Flashcards, and Finn AI.
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <button type="button" onClick={() => setUploadPanelOpen(true)} className="h-9 cursor-pointer rounded-lg bg-teal px-4 text-[13px] font-semibold text-on">
                + Upload Material
              </button>
              <button type="button" onClick={() => setNewFolderModalOpen(true)} className="h-9 cursor-pointer rounded-lg border border-hairline bg-paper px-3.5 text-[13px] font-medium text-ink hover:bg-mist">
                Create Folder
              </button>
            </div>
          </section>) : null}

        {/* 1) Dedicated Windows 11 Preview Folders Section ABOVE Materials */}
        <section className="space-y-3">
          <div className="flex items-center justify-between">
            <p className="m-0 text-[12px] font-semibold tracking-wide text-ink-muted">
              Folders ({visibleFolders.length})
            </p>
            <button type="button" onClick={() => setNewFolderModalOpen(true)} className="cursor-pointer text-[12px] font-medium text-teal hover:underline">
              + New Folder
            </button>
          </div>

          <div className="grid grid-cols-[repeat(auto-fill,minmax(195px,1fr))] gap-4">
            <button type="button" onClick={() => setNewFolderModalOpen(true)} className="flex min-h-[144px] cursor-pointer flex-col items-center justify-center rounded-xl border border-dashed border-hairline bg-card p-4 text-center transition-colors hover:border-teal/50">
              <WindowsFolderArt filled={false}/>
              <span className="mt-2.5 text-[13px] font-medium text-ink">
                + Create Folder
              </span>
            </button>

            {visibleFolders.map((folder) => {
            const insideDocs = data.documents.filter((d) => d.folderId === folder.id);
            const insideCount = insideDocs.length;
            const previewExts = insideDocs.slice(0, 2).map((d) => d.fileType || "doc");
            const subfolderCount = data.folders.filter((sub) => sub.parentId === folder.id).length;
            const totalInside = insideCount + subfolderCount;
            const menuKey = `folder:${folder.id}`;
            const isOpen = openMenuKey === menuKey;
            return (<div key={folder.id} className="relative flex min-h-[144px] flex-col justify-between rounded-xl border border-hairline bg-card p-4 transition-colors hover:border-ink/35">
                  <div className="flex items-start justify-between gap-2">
                    <button type="button" onClick={() => {
                    if (folder.courseId)
                        setActiveCourseId(folder.courseId);
                    setActiveFolderId(folder.id);
                }} className="flex min-w-0 flex-1 cursor-pointer flex-col items-start gap-2.5 text-left">
                      <WindowsFolderArt filled={totalInside > 0} previewExts={previewExts}/>
                      <div className="min-w-0 w-full">
                        <p className="m-0 truncate text-[14.5px] font-semibold text-ink">
                          {folder.name}
                        </p>
                        <p className="m-0 text-[12px] text-ink-muted">
                          {totalInside === 0 ? "Empty folder" : `${insideCount} ${insideCount === 1 ? "file" : "files"}${subfolderCount > 0 ? ` · ${subfolderCount} sub` : ""}`}
                        </p>
                      </div>
                    </button>

                    <div className="relative" onClick={(e) => e.stopPropagation()}>
                      <button type="button" aria-label={`More options for folder ${folder.name}`} onClick={() => setOpenMenuKey(isOpen ? null : menuKey)} className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-lg text-ink-muted hover:bg-mist hover:text-ink">
                        ⋮
                      </button>
                      {isOpen ? (<div className="animate-flyout absolute top-full right-0 z-30 mt-1 w-32 rounded-xl border border-hairline bg-card p-1 shadow-xl">
                          <button type="button" onClick={() => {
                        setOpenMenuKey(null);
                        setRenameTarget({ kind: "folder", id: folder.id, title: folder.name });
                        setRenameValue(folder.name);
                    }} className="block w-full cursor-pointer rounded-lg px-3 py-1.5 text-left text-[12px] font-medium text-ink hover:bg-mist">
                            Rename
                          </button>
                          <button type="button" onClick={() => {
                        setOpenMenuKey(null);
                        void handleDeleteItem("folder", folder.id);
                    }} className="block w-full cursor-pointer rounded-lg px-3 py-1.5 text-left text-[12px] font-medium text-red-700 hover:bg-alert">
                            Delete
                          </button>
                        </div>) : null}
                    </div>
                  </div>

                  <button type="button" onClick={() => {
                    if (folder.courseId)
                        setActiveCourseId(folder.courseId);
                    setActiveFolderId(folder.id);
                }} className="mt-2 cursor-pointer text-left text-[12px] font-medium text-teal">
                    Open Folder →
                  </button>
                </div>);
        })}
          </div>
        </section>

        {/* 2) Separate Materials & Files Row BELOW Folders */}
        <section className="space-y-3 border-t border-hairline pt-5">
          <p className="m-0 text-[12px] font-semibold tracking-wide text-ink-muted">
            Materials ({visibleDocuments.length} files · {visibleVideos.length} videos)
          </p>

          <div className="grid grid-cols-[repeat(auto-fill,minmax(195px,1fr))] gap-4">
            <button type="button" onClick={() => setUploadPanelOpen(true)} className="flex min-h-[156px] cursor-pointer flex-col items-center justify-center rounded-xl border border-dashed border-hairline bg-card p-4 text-center transition-colors hover:border-teal/50">
              <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" className="text-ink-muted">
                <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/>
                <polyline points="17 8 12 3 7 8"/>
                <line x1="12" y1="3" x2="12" y2="15"/>
              </svg>
              <span className="mt-2.5 text-[13px] font-medium text-ink">
                + Add Material
              </span>
            </button>

            {/* Visual File Preview Cards (3-Page Stack, 3-Slide PPT, Python Snake / C++ Cards) */}
            {visibleDocuments.map((doc) => {
            const menuKey = `file:${doc.id}`;
            return (
              <FilePreviewCard
                key={doc.id}
                doc={doc}
                isMenuOpen={openMenuKey === menuKey}
                onToggleMenu={(id) => {
                  const key = `file:${id}`;
                  setOpenMenuKey((cur) => (cur === key ? null : key));
                }}
                onShare={(d) => {
                  setOpenMenuKey(null);
                  void navigator.clipboard?.writeText(`${window.location.origin}/documents/${d.id}`);
                  setActionError("");
                }}
                onRename={(d) => {
                  setOpenMenuKey(null);
                  setRenameTarget({ kind: "file", id: d.id, title: d.title });
                  setRenameValue(d.title);
                }}
                onDelete={(id) => {
                  setOpenMenuKey(null);
                  void handleDeleteItem("file", id);
                }}
              />
            );
        })}

            {/* YouTube Lectures inside the active Set */}
            {visibleVideos.map((vid) => (<Link key={vid.id} href="/lectures" className="flex min-h-[150px] flex-col justify-between rounded-xl border border-hairline bg-card p-4 text-left no-underline transition-colors hover:border-ink/35">
                <div className="min-w-0">
                  <div className="flex items-center justify-between gap-2">
                    <span className="rounded bg-paper px-1.5 py-0.5 font-mono text-[10px] font-semibold uppercase text-[#C85A32]">
                      YOUTUBE
                    </span>
                    <span className="text-[10px] text-ink-subtle">Video</span>
                  </div>
                  <p className="mt-2.5 mb-0 line-clamp-2 text-[14px] font-semibold text-ink">
                    {vid.title}
                  </p>
                </div>
                <span className="mt-2 text-[12px] font-medium text-teal">
                  Watch Lecture →
                </span>
              </Link>))}
          </div>
        </section>
      </div>

      {/* Windows-Style Right-Click Context Menu */}
      {contextMenu ? (<div onClick={(e) => e.stopPropagation()} style={{ left: contextMenu.x, top: contextMenu.y }} className="fixed z-50 w-56 rounded-xl border border-hairline bg-card p-1.5 shadow-[0_18px_40px_rgba(43,35,32,0.2)]">
          <button type="button" onClick={() => {
                setContextMenu(null);
                setNewFolderModalOpen(true);
            }} className="block w-full cursor-pointer rounded-lg px-3 py-2 text-left text-[13px] font-medium text-ink hover:bg-paper">
            New Folder
          </button>
          <button type="button" onClick={() => {
                setContextMenu(null);
                setNewSetModalOpen(true);
            }} className="block w-full cursor-pointer rounded-lg px-3 py-2 text-left text-[13px] font-medium text-ink hover:bg-paper">
            New Study Set
          </button>
          <button type="button" onClick={() => {
                setContextMenu(null);
                setNewDocModalOpen(true);
            }} className="block w-full cursor-pointer rounded-lg px-3 py-2 text-left text-[13px] font-medium text-ink hover:bg-paper">
            New Rich Document
          </button>
          <button type="button" onClick={() => {
                setContextMenu(null);
                setNewYoutubeModalOpen(true);
            }} className="block w-full cursor-pointer rounded-lg px-3 py-2 text-left text-[13px] font-medium text-ink hover:bg-paper">
            Add YouTube Link
          </button>
          <button type="button" onClick={() => {
                setContextMenu(null);
                setUploadPanelOpen(true);
            }} className="block w-full cursor-pointer rounded-lg px-3 py-2 text-left text-[13px] font-medium text-teal hover:bg-paper">
            Upload File / Picture / Video
          </button>
        </div>) : null}

      {/* Create Study Set Modal */}
      {newSetModalOpen ? (<div role="dialog" aria-modal="true" onClick={(e) => {
                if (e.target === e.currentTarget)
                    setNewSetModalOpen(false);
            }} className="fixed inset-0 z-50 flex items-end justify-center bg-[#211B18]/45 p-4 backdrop-blur-[2px] sm:items-center">
          <form onSubmit={handleCreateSet} className="animate-slide-up w-full max-w-[460px] space-y-4 rounded-xl border border-hairline bg-card p-6 shadow-2xl">
            <h2 className="m-0 font-serif text-[22px] font-medium text-ink">
              Create Study Set
            </h2>
            <input type="text" autoFocus required value={setTitle} onChange={(e) => setSetTitle(e.target.value)} placeholder="Set name (e.g. Trigonometry, Calculus II)" className="min-h-[42px] w-full rounded-lg border border-hairline bg-paper px-3.5 text-[14px] text-ink focus:border-teal focus:outline-none"/>
            <input type="text" value={setSubject} onChange={(e) => setSetSubject(e.target.value)} placeholder="Subject tag (optional)" className="min-h-[42px] w-full rounded-lg border border-hairline bg-paper px-3.5 text-[14px] text-ink focus:border-teal focus:outline-none"/>
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setNewSetModalOpen(false)} className="h-9 cursor-pointer rounded-lg border border-hairline bg-paper px-4 text-[13px]">
                Cancel
              </button>
              <button type="submit" disabled={creatingSet} className="h-9 cursor-pointer rounded-lg bg-teal px-5 text-[13px] font-medium text-on">
                {creatingSet ? "Creating..." : "Create Set"}
              </button>
            </div>
          </form>
        </div>) : null}

      {/* Create Folder Modal */}
      {newFolderModalOpen ? (<div role="dialog" aria-modal="true" onClick={(e) => {
                if (e.target === e.currentTarget)
                    setNewFolderModalOpen(false);
            }} className="fixed inset-0 z-50 flex items-end justify-center bg-[#211B18]/45 p-4 backdrop-blur-[2px] sm:items-center">
          <form onSubmit={handleCreateFolder} className="animate-slide-up w-full max-w-[460px] space-y-4 rounded-xl border border-hairline bg-card p-6 shadow-2xl">
            <h2 className="m-0 font-serif text-[22px] font-medium text-ink">
              Create Folder
            </h2>
            <input type="text" autoFocus required value={folderName} onChange={(e) => setFolderName(e.target.value)} placeholder="Folder name (e.g. Trigonometry Notes, Chapter 3)" className="min-h-[42px] w-full rounded-lg border border-hairline bg-paper px-3.5 text-[14px] text-ink focus:border-teal focus:outline-none"/>
            {!activeCourseId && data.courses.length > 0 ? (<CustomSelect
                ariaLabel="Folder Parent Study Set"
                variant="paper"
                value={folderCourseId}
                onChange={(val) => setFolderCourseId(val)}
                options={data.courses.map((c) => ({ value: c.id, label: `Inside Set: ${c.title}` }))}
              />) : null}
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setNewFolderModalOpen(false)} className="h-9 cursor-pointer rounded-lg border border-hairline bg-paper px-4 text-[13px]">
                Cancel
              </button>
              <button type="submit" disabled={creatingFolder} className="h-9 cursor-pointer rounded-lg bg-teal px-5 text-[13px] font-medium text-on">
                {creatingFolder ? "Creating..." : "Create Folder"}
              </button>
            </div>
          </form>
        </div>) : null}

      {/* Create New Rich Document Modal */}
      {newDocModalOpen ? (<div role="dialog" aria-modal="true" onClick={(e) => {
                if (e.target === e.currentTarget)
                    setNewDocModalOpen(false);
            }} className="fixed inset-0 z-50 flex items-end justify-center bg-[#211B18]/45 p-4 backdrop-blur-[2px] sm:items-center">
          <form onSubmit={handleCreateRichDoc} className="animate-slide-up w-full max-w-[460px] space-y-4 rounded-xl border border-hairline bg-card p-6 shadow-2xl">
            <h2 className="m-0 font-serif text-[22px] font-medium text-ink">
              New Rich Document
            </h2>
            <input type="text" autoFocus required value={newDocTitle} onChange={(e) => setNewDocTitle(e.target.value)} placeholder="Document title (e.g. Trig Formula Sheet)" className="min-h-[42px] w-full rounded-lg border border-hairline bg-paper px-3.5 text-[14px] text-ink focus:border-teal focus:outline-none"/>
            <div className="flex gap-2">
              {["txt", "py", "cpp"].map((ext) => (<button key={ext} type="button" onClick={() => setNewDocExt(ext)} className={`flex-1 cursor-pointer rounded-lg border py-2 font-mono text-[12px] uppercase ${newDocExt === ext
                    ? "border-teal bg-mist font-semibold text-teal"
                    : "border-hairline bg-paper text-ink-muted"}`}>
                  .{ext}
                </button>))}
            </div>
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setNewDocModalOpen(false)} className="h-9 cursor-pointer rounded-lg border border-hairline bg-paper px-4 text-[13px]">
                Cancel
              </button>
              <button type="submit" disabled={creatingDoc} className="h-9 cursor-pointer rounded-lg bg-teal px-5 text-[13px] font-medium text-on">
                {creatingDoc ? "Creating..." : "Create & Edit"}
              </button>
            </div>
          </form>
        </div>) : null}

      {/* Add YouTube Video Inside Study Set Modal */}
      {newYoutubeModalOpen ? (<div role="dialog" aria-modal="true" onClick={(e) => {
                if (e.target === e.currentTarget)
                    setNewYoutubeModalOpen(false);
            }} className="fixed inset-0 z-50 flex items-end justify-center bg-[#211B18]/45 p-4 backdrop-blur-[2px] sm:items-center">
          <form onSubmit={handleAddYoutubeInsideSet} className="animate-slide-up w-full max-w-[460px] space-y-4 rounded-xl border border-hairline bg-card p-6 shadow-2xl">
            <h2 className="m-0 font-serif text-[22px] font-medium text-ink">
              Add YouTube Video to Set
            </h2>
            <input type="text" autoFocus required value={ytTitle} onChange={(e) => setYtTitle(e.target.value)} placeholder="Video title" className="min-h-[42px] w-full rounded-lg border border-hairline bg-paper px-3.5 text-[14px] text-ink focus:border-teal focus:outline-none"/>
            <input type="url" required value={ytUrl} onChange={(e) => setYtUrl(e.target.value)} placeholder="https://www.youtube.com/watch?v=..." className="min-h-[42px] w-full rounded-lg border border-hairline bg-paper px-3.5 text-[14px] text-ink focus:border-teal focus:outline-none"/>
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setNewYoutubeModalOpen(false)} className="h-9 cursor-pointer rounded-lg border border-hairline bg-paper px-4 text-[13px]">
                Cancel
              </button>
              <button type="submit" disabled={addingYt} className="h-9 cursor-pointer rounded-lg bg-teal px-5 text-[13px] font-medium text-on">
                {addingYt ? "Saving..." : "Add Video"}
              </button>
            </div>
          </form>
        </div>) : null}
      {/* Rename Study Set / Folder / File Modal */}
      {renameTarget ? (<div role="dialog" aria-modal="true" onClick={(e) => {
                if (e.target === e.currentTarget)
                    setRenameTarget(null);
            }} className="fixed inset-0 z-50 flex items-end justify-center bg-[#211B18]/45 p-4 backdrop-blur-[2px] sm:items-center">
          <form onSubmit={handleRenameSubmit} className="animate-slide-up w-full max-w-[440px] space-y-4 rounded-xl border border-hairline bg-card p-6 shadow-2xl">
            <h2 className="m-0 font-serif text-[22px] font-medium text-ink">
              Rename{" "}
              {renameTarget.kind === "set"
                ? "Study Set"
                : renameTarget.kind === "folder"
                    ? "Folder"
                    : "File"}
            </h2>
            <input type="text" autoFocus required value={renameValue} onChange={(e) => setRenameValue(e.target.value)} placeholder="Enter new name..." className="min-h-[42px] w-full rounded-lg border border-hairline bg-paper px-3.5 text-[14px] text-ink focus:border-teal focus:outline-none"/>
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setRenameTarget(null)} className="h-9 cursor-pointer rounded-lg border border-hairline bg-paper px-4 text-[13px]">
                Cancel
              </button>
              <button type="submit" disabled={renaming} className="h-9 cursor-pointer rounded-lg bg-teal px-5 text-[13px] font-medium text-on">
                {renaming ? "Saving..." : "Save Name"}
              </button>
            </div>
          </form>
        </div>) : null}
      {/* Confirm Delete Study Set Modal */}
      {deleteConfirmSet ? (<div role="dialog" aria-modal="true" onClick={(e) => {
                if (e.target === e.currentTarget)
                    setDeleteConfirmSet(null);
            }} className="fixed inset-0 z-50 flex items-center justify-center bg-[#211B18]/50 p-4 backdrop-blur-[1px]">
          <div className="animate-flyout w-full max-w-[410px] space-y-4 rounded-2xl border border-hairline bg-card p-6 shadow-2xl">
            <h2 className="m-0 font-serif text-[21px] font-medium text-ink">
              Delete &ldquo;{deleteConfirmSet.title}&rdquo;?
            </h2>
            <p className="m-0 text-[13px] leading-relaxed text-ink-muted">
              This will permanently remove this Study Set along with its folders and uploaded materials.
            </p>
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setDeleteConfirmSet(null)} className="h-9 cursor-pointer rounded-lg border border-hairline bg-paper px-4 text-[13px] font-medium text-ink">
                Cancel
              </button>
              <button type="button" onClick={() => {
                    const targetId = deleteConfirmSet.id;
                    setDeleteConfirmSet(null);
                    void handleDeleteItem("set", targetId);
                }} className="h-9 cursor-pointer rounded-lg bg-[#B83B2E] px-5 text-[13px] font-semibold text-white">
                Delete Study Set
              </button>
            </div>
          </div>
        </div>) : null}
    </AppShell>);
}
