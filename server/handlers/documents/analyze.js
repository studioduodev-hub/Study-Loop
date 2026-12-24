import { z } from "zod";
import { MAX_FILE_BYTES } from "../../lib/chunk.js";
import { extractDocumentPages, stripHtmlToText } from "../../lib/extract.js";
import { createClient } from "../../lib/supabase.js";
const analyzeSchema = z.object({
    materialId: z.string().uuid("Invalid document ID."),
});
const IMAGE_EXTS = new Set(["png", "jpg", "jpeg", "webp", "gif"]);
const VIDEO_EXTS = new Set(["mp4", "webm", "mov"]);
export async function POST(request) {
    const supabase = await createClient(request);
    if (!supabase) {
        return Response.json({ error: "Supabase configuration is missing." }, { status: 503 });
    }
    const { data: { user }, error: authError, } = await supabase.auth.getUser();
    if (authError || !user) {
        return Response.json({ error: "Please log in first." }, { status: 401 });
    }
    let rawBody;
    try {
        rawBody = await request.json();
    }
    catch {
        return Response.json({ error: "Invalid request body." }, { status: 400 });
    }
    const parsed = analyzeSchema.safeParse(rawBody);
    if (!parsed.success) {
        return Response.json({ error: parsed.error.issues[0]?.message ?? "Invalid document ID." }, { status: 400 });
    }
    const { data: material, error: matError } = await supabase
        .from("materials")
        .select("id, course_id, title, storage_path, status, file_type, editable, rich_content")
        .eq("id", parsed.data.materialId)
        .maybeSingle();
    if (matError || !material) {
        return Response.json({ error: "Document not found or access denied." }, { status: 404 });
    }
    const ext = (material.file_type ||
        material.storage_path.split(".").pop() ||
        "").toLowerCase();
    // Signed preview URL for images, videos, and native PDFs stored in private materials bucket
    if (IMAGE_EXTS.has(ext) || VIDEO_EXTS.has(ext)) {
        const { data: signed, error: signErr } = await supabase.storage
            .from("materials")
            .createSignedUrl(material.storage_path, 3600);
        if (signErr || !signed?.signedUrl) {
            return Response.json({ error: "Could not open media file." }, { status: 400 });
        }
        return Response.json({
            id: material.id,
            title: material.title,
            fileType: ext,
            editable: false,
            mediaKind: IMAGE_EXTS.has(ext) ? "image" : "video",
            mediaUrl: signed.signedUrl,
            pageCount: 1,
            pages: [],
            fullText: "",
        });
    }
    if (ext === "pdf") {
        const { data: signed } = await supabase.storage
            .from("materials")
            .createSignedUrl(material.storage_path, 3600);
        const pdfUrl = signed?.signedUrl || "";
        let pages = [];
        let fullText = "";
        if (material.rich_content && material.rich_content.trim().length > 0) {
            fullText = stripHtmlToText(material.rich_content);
            pages = [{ page: 1, text: fullText }];
        }
        else if (material.storage_path.startsWith(`${user.id}/`)) {
            try {
                const { data: fileBlob } = await supabase.storage
                    .from("materials")
                    .download(material.storage_path);
                if (fileBlob) {
                    const bytes = new Uint8Array(await fileBlob.arrayBuffer());
                    if (bytes.byteLength > 0 && bytes.byteLength <= MAX_FILE_BYTES) {
                        const extracted = await extractDocumentPages(bytes, material.storage_path);
                        pages = extracted.pages ?? [];
                        fullText = extracted.fullText ?? "";
                    }
                }
            }
            catch {
                // Scanned/image PDFs still render cleanly in native iframe pdfUrl
            }
        }
        if (!pdfUrl && !fullText) {
            return Response.json({ error: "Could not load this PDF file." }, { status: 400 });
        }
        return Response.json({
            id: material.id,
            title: material.title,
            fileType: "pdf",
            editable: false,
            pdfUrl,
            richContent: material.rich_content ?? "",
            pageCount: pages.length || 1,
            pages,
            fullText,
        });
    }
    if (material.rich_content && material.rich_content.trim().length > 0) {
        const plain = stripHtmlToText(material.rich_content);
        return Response.json({
            id: material.id,
            title: material.title,
            fileType: material.file_type,
            editable: Boolean(material.editable),
            richContent: material.rich_content,
            pageCount: 1,
            pages: [{ page: 1, text: plain }],
            fullText: plain,
        });
    }
    if (!material.storage_path.startsWith(`${user.id}/`)) {
        return Response.json({ error: "Only the document owner can read raw file pages." }, { status: 403 });
    }
    const { data: fileBlob, error: downloadError } = await supabase.storage
        .from("materials")
        .download(material.storage_path);
    if (downloadError || !fileBlob) {
        return Response.json({ error: "Could not download file from private storage." }, { status: 400 });
    }
    const bytes = new Uint8Array(await fileBlob.arrayBuffer());
    if (bytes.byteLength === 0 || bytes.byteLength > MAX_FILE_BYTES) {
        return Response.json({ error: "File size must be between 1 byte and 10 MB." }, { status: 400 });
    }
    try {
        const { pages, fullText } = await extractDocumentPages(bytes, material.storage_path);
        return Response.json({
            id: material.id,
            title: material.title,
            fileType: material.file_type,
            editable: Boolean(material.editable),
            richContent: material.rich_content ?? "",
            pageCount: pages.length,
            pages,
            fullText,
        });
    }
    catch (err) {
        const msg = err instanceof Error ? err.message : "Could not read text from this document.";
        return Response.json({ error: msg }, { status: 400 });
    }
}
