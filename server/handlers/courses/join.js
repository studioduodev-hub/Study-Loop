import { z } from "zod";
import { createAdminClient } from "../../lib/admin.js";
import { createClient } from "../../lib/supabase.js";
const joinSchema = z.object({
    inviteCode: z
        .string()
        .trim()
        .min(4, "Enter a valid invite code.")
        .max(64, "Invite code is too long."),
});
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
    const parsed = joinSchema.safeParse(rawBody);
    if (!parsed.success) {
        return Response.json({ error: parsed.error.issues[0]?.message ?? "Invalid invite code." }, { status: 400 });
    }
    let admin;
    try {
        admin = createAdminClient();
    }
    catch (err) {
        return Response.json({
            error: err instanceof Error
                ? err.message
                : "SUPABASE_SECRET_KEY is missing in .env.local.",
        }, { status: 503 });
    }
    const normalizedCode = parsed.data.inviteCode.trim().toLowerCase();
    const { data: course, error: courseError } = await admin
        .from("courses")
        .select("id, owner_id, title")
        .eq("invite_code", normalizedCode)
        .maybeSingle();
    if (courseError) {
        return Response.json({ error: "Could not look up that course right now." }, { status: 500 });
    }
    if (!course) {
        return Response.json({ error: "No course matches that invite code." }, { status: 404 });
    }
    if (course.owner_id === user.id) {
        return Response.json({
            courseId: course.id,
            title: course.title,
            alreadyMember: true,
            role: "owner",
        });
    }
    const { error: enrollError } = await admin.from("enrollments").insert({
        course_id: course.id,
        user_id: user.id,
    });
    if (enrollError) {
        if (enrollError.code === "23505") {
            return Response.json({
                courseId: course.id,
                title: course.title,
                alreadyMember: true,
                role: "student",
            });
        }
        return Response.json({ error: "Could not join the course right now." }, { status: 500 });
    }
    return Response.json({
        courseId: course.id,
        title: course.title,
        alreadyMember: false,
        role: "student",
    });
}
