import { z } from "zod";
import { createClient } from "../../lib/supabase.js";
const createSetSchema = z.object({
    title: z.string().trim().min(1, "Enter a Study Set name.").max(120),
    subject: z.string().trim().max(80).optional(),
});
const updateSetSchema = z.object({
    id: z.string().uuid("Invalid Study Set ID."),
    title: z.string().trim().min(1, "Enter a Study Set name.").max(120).optional(),
    color: z.string().trim().max(24).optional(),
    iconName: z.string().trim().max(24).optional(),
    funBadge: z.string().trim().max(24).optional(),
    animalBadge: z.string().trim().max(24).optional(),
    syllabusNotes: z.string().trim().max(4000).optional(),
    examDate: z.string().trim().max(32).nullable().optional(),
});
export async function POST(request) {
    const supabase = await createClient(request);
    if (!supabase)
        return Response.json({ error: "Supabase unavailable." }, { status: 503 });
    const { data: { user }, error: authError, } = await supabase.auth.getUser();
    if (authError || !user)
        return Response.json({ error: "Unauthorized" }, { status: 401 });
    let body;
    try {
        body = await request.json();
    }
    catch {
        return Response.json({ error: "Invalid request body." }, { status: 400 });
    }
    const parsed = createSetSchema.safeParse(body);
    if (!parsed.success) {
        return Response.json({ error: parsed.error.issues[0]?.message ?? "Invalid set." }, { status: 400 });
    }
    const { data: created, error } = await supabase
        .from("courses")
        .insert({
        title: parsed.data.title,
        subject: parsed.data.subject || "Study Set",
    })
        .select("id, title")
        .single();
    if (error || !created) {
        return Response.json({ error: error?.message || "Could not create Study Set." }, { status: 400 });
    }
    await supabase.from("activity_logs").insert({
        action_type: "set_create",
        title: `Created Study Set "${created.title}"`,
    });
    return Response.json({ set: created });
}
export async function PATCH(request) {
    const supabase = await createClient(request);
    if (!supabase)
        return Response.json({ error: "Supabase unavailable." }, { status: 503 });
    const { data: { user }, error: authError, } = await supabase.auth.getUser();
    if (authError || !user)
        return Response.json({ error: "Unauthorized" }, { status: 401 });
    let body;
    try {
        body = await request.json();
    }
    catch {
        return Response.json({ error: "Invalid request body." }, { status: 400 });
    }
    const parsed = updateSetSchema.safeParse(body);
    if (!parsed.success) {
        return Response.json({ error: parsed.error.issues[0]?.message ?? "Invalid set." }, { status: 400 });
    }
    const patch = {};
    if (parsed.data.title !== undefined)
        patch.title = parsed.data.title;
    if (parsed.data.color !== undefined)
        patch.color = parsed.data.color;
    if (parsed.data.iconName !== undefined)
        patch.icon_name = parsed.data.iconName;
    if (parsed.data.funBadge !== undefined)
        patch.fun_badge = parsed.data.funBadge;
    if (parsed.data.animalBadge !== undefined)
        patch.animal_badge = parsed.data.animalBadge;
    if (parsed.data.syllabusNotes !== undefined)
        patch.syllabus_notes = parsed.data.syllabusNotes;
    if (parsed.data.examDate !== undefined)
        patch.exam_date = parsed.data.examDate || null;
    if (Object.keys(patch).length === 0) {
        return Response.json({ error: "Nothing to update." }, { status: 400 });
    }
    const { error } = await supabase
        .from("courses")
        .update(patch)
        .eq("id", parsed.data.id);
    if (error) {
        return Response.json({ error: error.message }, { status: 400 });
    }
    if (parsed.data.examDate !== undefined) {
        const { data: courseRow } = await supabase
            .from("courses")
            .select("title")
            .eq("id", parsed.data.id)
            .maybeSingle();
        const examTitle = `${courseRow?.title || "Study Set"} Exam`;
        const { data: existingExam } = await supabase
            .from("calendar_events")
            .select("id")
            .eq("user_id", user.id)
            .eq("course_id", parsed.data.id)
            .eq("event_type", "exam")
            .order("created_at", { ascending: false })
            .limit(1)
            .maybeSingle();
        if (parsed.data.examDate) {
            if (existingExam?.id) {
                await supabase
                    .from("calendar_events")
                    .update({
                    event_date: parsed.data.examDate,
                    title: examTitle,
                })
                    .eq("id", existingExam.id)
                    .eq("user_id", user.id);
            }
            else {
                await supabase.from("calendar_events").insert({
                    user_id: user.id,
                    course_id: parsed.data.id,
                    title: examTitle,
                    event_type: "exam",
                    event_date: parsed.data.examDate,
                    start_time: "09:00",
                    notes: "Synced from Study Plan Exam Date",
                });
            }
        }
        else if (existingExam?.id) {
            await supabase
                .from("calendar_events")
                .delete()
                .eq("id", existingExam.id)
                .eq("user_id", user.id);
        }
    }
    return Response.json({ ok: true });
}
export async function DELETE(request) {
    const supabase = await createClient(request);
    if (!supabase)
        return Response.json({ error: "Supabase unavailable." }, { status: 503 });
    const { data: { user }, error: authError, } = await supabase.auth.getUser();
    if (authError || !user)
        return Response.json({ error: "Unauthorized" }, { status: 401 });
    const id = request.nextUrl.searchParams.get("id")?.trim();
    if (!id || !z.string().uuid().safeParse(id).success) {
        return Response.json({ error: "Valid Study Set ID required." }, { status: 400 });
    }
    const { data: mats } = await supabase
        .from("materials")
        .select("storage_path")
        .eq("course_id", id);
    const paths = (mats ?? [])
        .map((m) => m.storage_path)
        .filter((p) => typeof p === "string" && p.length > 0);
    if (paths.length > 0) {
        await supabase.storage.from("materials").remove(paths);
    }
    await supabase.from("materials").delete().eq("course_id", id);
    await supabase.from("video_lectures").delete().eq("course_id", id);
    await supabase.from("study_plan_items").delete().eq("course_id", id);
    await supabase.from("study_folders").delete().eq("course_id", id);
    const { error } = await supabase.from("courses").delete().eq("id", id);
    if (error) {
        return Response.json({ error: error.message }, { status: 400 });
    }
    return Response.json({ ok: true });
}
