import { z } from "zod";
import { createClient } from "../lib/supabase.js";
const addLectureSchema = z.object({
    courseId: z.string().uuid().optional().nullable(),
    folderId: z.string().uuid().optional().nullable(),
    title: z.string().trim().min(2, "Enter a lecture title.").max(140),
    youtubeUrl: z.string().trim().url("Enter a valid YouTube URL."),
    notes: z.string().trim().max(1000).optional().nullable(),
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
    const parsed = addLectureSchema.safeParse(body);
    if (!parsed.success) {
        return Response.json({ error: parsed.error.issues[0]?.message ?? "Invalid lecture fields." }, { status: 400 });
    }
    const { data: row, error } = await supabase
        .from("video_lectures")
        .insert({
        course_id: parsed.data.courseId || null,
        folder_id: parsed.data.folderId || null,
        title: parsed.data.title,
        youtube_url: parsed.data.youtubeUrl,
        notes: parsed.data.notes || null,
    })
        .select("id, course_id, folder_id, title, youtube_url, notes")
        .single();
    if (error || !row) {
        return Response.json({ error: error?.message || "Could not save lecture." }, { status: 400 });
    }
    await supabase.from("activity_logs").insert({
        action_type: "lecture_add",
        title: `Added lecture "${parsed.data.title}"`,
    });
    return Response.json({ lecture: row });
}
export async function DELETE(request) {
    const supabase = await createClient(request);
    if (!supabase) {
        return Response.json({ error: "Supabase unavailable." }, { status: 503 });
    }
    const { data: { user }, error: authError, } = await supabase.auth.getUser();
    if (authError || !user) {
        return Response.json({ error: "Please log in first." }, { status: 401 });
    }
    const id = request.nextUrl.searchParams.get("id")?.trim();
    if (!id || !z.string().uuid().safeParse(id).success) {
        return Response.json({ error: "Valid lecture id required." }, { status: 400 });
    }
    const { error } = await supabase.from("video_lectures").delete().eq("id", id);
    if (error) {
        return Response.json({ error: error.message }, { status: 400 });
    }
    return Response.json({ ok: true });
}
