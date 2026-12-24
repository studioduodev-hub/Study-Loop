import { z } from "zod";
import { createClient } from "../../lib/supabase.js";
const settingsSchema = z.object({
    firstName: z.string().trim().min(1).max(60).optional(),
    lastName: z.string().trim().max(60).optional(),
    secondaryEmail: z.string().trim().max(120).optional(),
    studentCode: z.string().trim().min(3).max(24).optional(),
    username: z.string().trim().min(2).max(30).optional(),
    language: z.string().trim().max(80).optional(),
    countryRegion: z.string().trim().max(60).optional(),
    calendarTradition: z.string().trim().max(60).optional(),
    purpose: z.string().trim().max(60).optional(),
    neonTrainingNotes: z.string().max(2000).optional(),
    showOnLeaderboard: z.boolean().optional(),
    notificationPrefs: z.object({
        exams: z.boolean().optional(),
        birthdays: z.boolean().optional(),
        inactivity: z.boolean().optional(),
        sound: z.boolean().optional(),
    }).optional(),
    clearAllChats: z.boolean().optional(),
});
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
    const parsed = settingsSchema.safeParse(body);
    if (!parsed.success) {
        return Response.json({ error: "Invalid settings." }, { status: 400 });
    }
    if (parsed.data.clearAllChats) {
        await supabase.from("chat_sessions").delete().eq("user_id", user.id);
    }
    const updates = {};
    if (parsed.data.firstName !== undefined) {
        updates.first_name = parsed.data.firstName;
        const fullName = [parsed.data.firstName, parsed.data.lastName]
            .filter(Boolean)
            .join(" ")
            .trim();
        if (fullName)
            updates.full_name = fullName;
    }
    if (parsed.data.lastName !== undefined) {
        updates.last_name = parsed.data.lastName || null;
    }
    if (parsed.data.secondaryEmail !== undefined) {
        updates.secondary_email = parsed.data.secondaryEmail || null;
    }
    if (parsed.data.studentCode !== undefined) {
        updates.student_code = parsed.data.studentCode;
    }
    if (parsed.data.username !== undefined) {
        updates.username = parsed.data.username;
    }
    if (parsed.data.language !== undefined && parsed.data.language.trim()) {
        updates.language = parsed.data.language.trim();
    }
    if (parsed.data.purpose !== undefined && parsed.data.purpose.trim()) {
        updates.purpose = parsed.data.purpose.trim();
    }
    if (typeof parsed.data.neonTrainingNotes === "string") {
        updates.neon_training_notes = parsed.data.neonTrainingNotes.trim();
    }
    if (typeof parsed.data.showOnLeaderboard === "boolean") {
        updates.show_on_leaderboard = parsed.data.showOnLeaderboard;
    }
    if (parsed.data.countryRegion !== undefined && parsed.data.countryRegion.trim()) {
        updates.country_region = parsed.data.countryRegion.trim();
    }
    if (parsed.data.calendarTradition !== undefined && parsed.data.calendarTradition.trim()) {
        updates.calendar_tradition = parsed.data.calendarTradition.trim();
    }
    if (parsed.data.notificationPrefs) {
        updates.notification_prefs = parsed.data.notificationPrefs;
    }
    if (Object.keys(updates).length > 0) {
        const { error } = await supabase.from("profiles").update(updates).eq("id", user.id);
        if (error) {
            if (error.code === "23505") {
                return Response.json({ error: "That /@handle is already taken by another account." }, { status: 409 });
            }
            return Response.json({ error: error.message }, { status: 400 });
        }
    }
    return Response.json({ ok: true });
}
