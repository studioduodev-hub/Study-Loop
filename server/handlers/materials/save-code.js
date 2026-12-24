import { z } from "zod";
import { createClient } from "../../lib/supabase.js";
const saveCodeSchema = z.object({
    courseId: z.string().uuid("Select a valid Study Set."),
    folderId: z.string().uuid().optional().nullable(),
    lang: z.string().trim().max(40).default("txt"),
    code: z.string().min(1, "Code cannot be empty.").max(120000),
    title: z.string().trim().max(120).optional(),
});
export async function POST(request) {
    const supabase = await createClient(request);
    if (!supabase) {
        return Response.json({ error: "Supabase unavailable." }, { status: 503 });
    }
    const { data: { user }, error: authError, } = await supabase.auth.getUser();
    if (authError || !user) {
        return Response.json({ error: "Please log in first." }, { status: 401 });
    }
    let body;
    try {
        body = await request.json();
    }
    catch {
        return Response.json({ error: "Invalid request body." }, { status: 400 });
    }
    const parsed = saveCodeSchema.safeParse(body);
    if (!parsed.success) {
        return Response.json({ error: parsed.error.issues[0]?.message ?? "Invalid code save request." }, { status: 400 });
    }
    const normalized = parsed.data.lang.toLowerCase();
    const ext = normalized.includes("py")
        ? "py"
        : normalized.includes("cpp") || normalized.includes("c++")
            ? "cpp"
            : "txt";
    const fileTitle = parsed.data.title ||
        `neno_${ext}_snippet_${Date.now().toString().slice(-4)}.${ext}`;
    const storagePath = `${user.id}/${parsed.data.courseId}/${Date.now()}-${fileTitle}`;
    const { data: newDoc, error } = await supabase
        .from("materials")
        .insert({
        course_id: parsed.data.courseId,
        folder_id: parsed.data.folderId || null,
        title: fileTitle,
        storage_path: storagePath,
        file_type: ext,
        editable: true,
        rich_content: parsed.data.code,
    })
        .select("id, title")
        .single();
    if (error || !newDoc) {
        return Response.json({ error: error?.message || "Could not save code file." }, { status: 400 });
    }
    await supabase.from("activity_logs").insert({
        action_type: "doc_create",
        title: `Saved code file "${newDoc.title}"`,
    });
    return Response.json({ doc: newDoc });
}
