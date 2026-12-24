import { GoogleGenAI } from "@google/genai";
import { extractText } from "unpdf";
import { z } from "zod";
import { buildDocumentChunks, DAILY_PROCESS_LIMIT, MAX_CHUNKS_PER_FILE, MAX_FILE_BYTES, } from "../../lib/chunk.js";
import { createAdminClient } from "../../lib/admin.js";
import { createClient } from "../../lib/supabase.js";
const processSchema = z.object({
    materialId: z.string().uuid("Invalid material ID."),
});
function getFileExtension(path) {
    const lower = path.toLowerCase();
    if (lower.endsWith(".pdf"))
        return ".pdf";
    if (lower.endsWith(".txt"))
        return ".txt";
    if (lower.endsWith(".md"))
        return ".md";
    return null;
}
function isPdfSignature(bytes) {
    if (bytes.byteLength < 5)
        return false;
    return (bytes[0] === 0x25 &&
        bytes[1] === 0x50 &&
        bytes[2] === 0x44 &&
        bytes[3] === 0x46 &&
        bytes[4] === 0x2d);
}
function hasNullByte(bytes) {
    const checkLen = Math.min(bytes.byteLength, 8192);
    for (let i = 0; i < checkLen; i++) {
        if (bytes[i] === 0x00)
            return true;
    }
    return false;
}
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
    const parsed = processSchema.safeParse(rawBody);
    if (!parsed.success) {
        return Response.json({ error: parsed.error.issues[0]?.message ?? "Invalid material ID." }, { status: 400 });
    }
    // Verify access and course ownership with the user's RLS client BEFORE using secret key
    const { data: material, error: materialError } = await supabase
        .from("materials")
        .select("id, course_id, title, storage_path")
        .eq("id", parsed.data.materialId)
        .maybeSingle();
    if (materialError || !material) {
        return Response.json({ error: "Material not found or access denied." }, { status: 404 });
    }
    const { data: course } = await supabase
        .from("courses")
        .select("id, owner_id")
        .eq("id", material.course_id)
        .maybeSingle();
    if (!course ||
        course.owner_id !== user.id ||
        !material.storage_path.startsWith(`${user.id}/${material.course_id}/`)) {
        return Response.json({ error: "Only the course owner can process course materials." }, { status: 403 });
    }
    const geminiApiKey = process.env.GEMINI_API_KEY?.trim();
    if (!geminiApiKey) {
        return Response.json({ error: "GEMINI_API_KEY is not set in .env.local yet." }, { status: 503 });
    }
    let admin;
    try {
        admin = createAdminClient();
    }
    catch (err) {
        return Response.json({
            error: err instanceof Error
                ? err.message
                : "SUPABASE_SECRET_KEY is not set in .env.local yet.",
        }, { status: 503 });
    }
    const { data: quotaRows, error: quotaError } = await admin.rpc("consume_daily_quota", {
        p_user_id: user.id,
        p_kind: "process",
        p_limit: DAILY_PROCESS_LIMIT,
    });
    if (quotaError) {
        return Response.json({ error: "Could not verify daily processing quota." }, { status: 500 });
    }
    const quota = Array.isArray(quotaRows) ? quotaRows[0] : quotaRows;
    if (!quota?.allowed) {
        return Response.json({
            error: `Daily material processing limit (${DAILY_PROCESS_LIMIT}/day) reached. Try again tomorrow.`,
        }, { status: 429 });
    }
    await admin
        .from("materials")
        .update({ status: "processing" })
        .eq("id", material.id);
    const failMaterial = async (message, statusCode) => {
        await admin
            .from("materials")
            .update({ status: "failed" })
            .eq("id", material.id);
        return Response.json({ error: message }, { status: statusCode });
    };
    try {
        const ext = getFileExtension(material.storage_path);
        if (!ext) {
            return await failMaterial("Only PDF, TXT, and MD files are allowed.", 400);
        }
        const { data: fileBlob, error: downloadError } = await admin.storage
            .from("materials")
            .download(material.storage_path);
        if (downloadError || !fileBlob) {
            return await failMaterial("Could not read uploaded file from storage.", 400);
        }
        const bytes = new Uint8Array(await fileBlob.arrayBuffer());
        if (bytes.byteLength === 0 || bytes.byteLength > MAX_FILE_BYTES) {
            return await failMaterial("File must be between 1 byte and 10 MB.", 400);
        }
        let pages = [];
        if (ext === ".pdf") {
            if (!isPdfSignature(bytes)) {
                return await failMaterial("File is not a valid PDF document.", 400);
            }
            const extracted = await extractText(bytes, { mergePages: false });
            const pageList = Array.isArray(extracted.text)
                ? extracted.text
                : [String(extracted.text ?? "")];
            pages = pageList.map((text, idx) => ({ page: idx + 1, text }));
        }
        else {
            if (hasNullByte(bytes)) {
                return await failMaterial("Text file contains invalid binary data.", 400);
            }
            const decoded = new TextDecoder("utf-8", { fatal: false }).decode(bytes);
            pages = [{ page: 1, text: decoded }];
        }
        const chunks = buildDocumentChunks(pages, MAX_CHUNKS_PER_FILE);
        if (chunks.length === 0) {
            return await failMaterial("No readable text was found inside this file.", 400);
        }
        const { error: clearError } = await admin
            .from("material_chunks")
            .delete()
            .eq("material_id", material.id);
        if (clearError) {
            return await failMaterial("Could not clear old document chunks.", 500);
        }
        const embeddingModel = process.env.GEMINI_EMBEDDING_MODEL?.trim() || "gemini-embedding-001";
        const ai = new GoogleGenAI({ apiKey: geminiApiKey });
        const BATCH_SIZE = 20;
        const rowsToInsert = [];
        for (let i = 0; i < chunks.length; i += BATCH_SIZE) {
            const batch = chunks.slice(i, i + BATCH_SIZE);
            const embedRes = await ai.models.embedContent({
                model: embeddingModel,
                contents: batch.map((c) => c.content),
                config: {
                    outputDimensionality: 768,
                    taskType: "RETRIEVAL_DOCUMENT",
                },
            });
            const embeddings = embedRes.embeddings ?? [];
            if (embeddings.length !== batch.length) {
                return await failMaterial("Embedding count mismatch from Gemini.", 500);
            }
            for (let j = 0; j < batch.length; j++) {
                const vector = embeddings[j]?.values;
                if (!vector || vector.length !== 768) {
                    return await failMaterial("Embedding dimension check failed (expected 768).", 500);
                }
                rowsToInsert.push({
                    material_id: material.id,
                    course_id: material.course_id,
                    page: batch[j].page,
                    content: batch[j].content,
                    embedding: `[${vector.join(",")}]`,
                });
            }
        }
        const { error: insertChunksError } = await admin
            .from("material_chunks")
            .insert(rowsToInsert);
        if (insertChunksError) {
            return await failMaterial("Could not store indexed text chunks.", 500);
        }
        const { error: readyError } = await admin
            .from("materials")
            .update({ status: "ready" })
            .eq("id", material.id);
        if (readyError) {
            return await failMaterial("Could not mark material ready.", 500);
        }
        return Response.json({
            ok: true,
            materialId: material.id,
            chunkCount: rowsToInsert.length,
        });
    }
    catch {
        return await failMaterial("Unexpected error while processing material.", 500);
    }
}
