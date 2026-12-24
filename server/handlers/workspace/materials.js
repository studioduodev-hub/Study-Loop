import { z } from "zod";
import { createClient } from "../../lib/supabase.js";
const renameMaterialSchema = z.object({
    id: z.string().uuid("Invalid file ID."),
    title: z.string().trim().min(1, "Enter a file title.").max(140),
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
    const parsed = renameMaterialSchema.safeParse(body);
    if (!parsed.success) {
        return Response.json({ error: parsed.error.issues[0]?.message ?? "Invalid file." }, { status: 400 });
    }
    const { error } = await supabase
        .from("materials")
        .update({
        title: parsed.data.title,
        updated_at: new Date().toISOString(),
    })
        .eq("id", parsed.data.id);
    if (error) {
        return Response.json({ error: error.message }, { status: 400 });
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
        return Response.json({ error: "Valid file ID required." }, { status: 400 });
    }
    const { error } = await supabase.from("materials").delete().eq("id", id);
    if (error) {
        return Response.json({ error: error.message }, { status: 400 });
    }
    return Response.json({ ok: true });
}
