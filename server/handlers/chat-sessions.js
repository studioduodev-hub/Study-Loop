import { createAdminClient } from "../lib/admin.js";
import { createClient } from "../lib/supabase.js";
export async function GET(request) {
    const supabase = await createClient(request);
    if (!supabase) {
        return Response.json({ error: "Missing Supabase config." }, { status: 503 });
    }
    const { data: { user }, error: authError, } = await supabase.auth.getUser();
    if (authError || !user) {
        return Response.json({ error: "Unauthorized" }, { status: 401 });
    }
    const sessionId = request.nextUrl.searchParams.get("id");
    const mode = request.nextUrl.searchParams.get("mode");
    if (sessionId) {
        const { data: session } = await supabase
            .from("chat_sessions")
            .select("id, course_id, title, mode, updated_at")
            .eq("id", sessionId)
            .maybeSingle();
        if (!session) {
            return Response.json({ session: null, messages: [] });
        }
        const { data: msgs } = await supabase
            .from("chat_messages")
            .select("id, sender, content, sources, created_at")
            .eq("session_id", sessionId)
            .order("id", { ascending: true });
        return Response.json({ session, messages: msgs ?? [] });
    }
    // Optionally fetch latest side-panel session cleanly
    if (mode === "side") {
        const { data: latest } = await supabase
            .from("chat_sessions")
            .select("id, course_id, title, mode, updated_at")
            .eq("mode", "side")
            .order("updated_at", { ascending: false })
            .limit(1)
            .maybeSingle();
        if (!latest) {
            return Response.json({ session: null, messages: [] });
        }
        const { data: msgs } = await supabase
            .from("chat_messages")
            .select("id, sender, content, sources, created_at")
            .eq("session_id", latest.id)
            .order("id", { ascending: true });
        return Response.json({ session: latest, messages: msgs ?? [] });
    }
    const { data: sessions } = await supabase
        .from("chat_sessions")
        .select("id, course_id, title, mode, updated_at")
        .order("updated_at", { ascending: false })
        .limit(30);
    return Response.json({ sessions: sessions ?? [] });
}
export async function DELETE(request) {
    const supabase = await createClient(request);
    if (!supabase) {
        return Response.json({ error: "Missing Supabase config." }, { status: 503 });
    }
    const { data: { user }, } = await supabase.auth.getUser();
    if (!user) {
        return Response.json({ error: "Unauthorized" }, { status: 401 });
    }
    const sessionId = request.nextUrl.searchParams.get("id")?.trim();
    if (!sessionId) {
        return Response.json({ error: "Missing session ID." }, { status: 400 });
    }
    const { data: owned } = await supabase
        .from("chat_sessions")
        .select("id")
        .eq("id", sessionId)
        .eq("user_id", user.id)
        .maybeSingle();
    if (!owned) {
        return Response.json({ error: "Chat session not found." }, { status: 404 });
    }
    try {
        const admin = createAdminClient();
        await admin.from("chat_messages").delete().eq("session_id", sessionId);
        const { error: delErr } = await admin
            .from("chat_sessions")
            .delete()
            .eq("id", sessionId)
            .eq("user_id", user.id);
        if (delErr) {
            return Response.json({ error: delErr.message }, { status: 400 });
        }
    }
    catch {
        await supabase.from("chat_messages").delete().eq("session_id", sessionId);
        const { error: delErr } = await supabase
            .from("chat_sessions")
            .delete()
            .eq("id", sessionId)
            .eq("user_id", user.id);
        if (delErr) {
            return Response.json({ error: delErr.message }, { status: 400 });
        }
    }
    return Response.json({ ok: true });
}
