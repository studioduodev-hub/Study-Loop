import { z } from "zod";
import { createClient } from "../../lib/supabase.js";
const awardSchema = z.object({
    xp: z.number().int().min(5).max(50).default(20),
    title: z.string().trim().min(2).max(120),
    badge: z.string().trim().max(40).optional(),
});
export async function POST(request) {
    const supabase = await createClient(request);
    if (!supabase)
        return Response.json({ error: "Supabase unavailable." }, { status: 503 });
    const { data: { user }, error: authError, } = await supabase.auth.getUser();
    if (authError || !user)
        return Response.json({ error: "Unauthorized" }, { status: 401 });
    let raw;
    try {
        raw = await request.json();
    }
    catch {
        return Response.json({ error: "Invalid request." }, { status: 400 });
    }
    const parsed = awardSchema.safeParse(raw);
    if (!parsed.success) {
        return Response.json({ error: "Invalid XP payload." }, { status: 400 });
    }
    const { data: prof } = await supabase
        .from("profiles")
        .select("xp_points, badges")
        .eq("id", user.id)
        .maybeSingle();
    const currentXp = typeof prof?.xp_points === "number" ? prof.xp_points : 0;
    const nextXp = currentXp + parsed.data.xp;
    const badges = new Set(Array.isArray(prof?.badges) ? prof.badges : []);
    if (parsed.data.badge) {
        badges.add(parsed.data.badge);
    }
    if (nextXp >= 200) {
        badges.add("Deep Scholar");
    }
    await Promise.all([
        supabase
            .from("profiles")
            .update({ xp_points: nextXp, badges: Array.from(badges) })
            .eq("id", user.id),
        supabase.from("activity_logs").insert({
            action_type: "game_play",
            title: parsed.data.title,
            detail: `+${parsed.data.xp} XP`,
        }),
    ]);
    return Response.json({ xpPoints: nextXp, badges: Array.from(badges) });
}
