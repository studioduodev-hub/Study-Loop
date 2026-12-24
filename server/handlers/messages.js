import { z } from "zod";
import { createClient } from "../lib/supabase.js";
const sendSchema = z.object({
    recipientId: z.string().uuid("Select a valid student."),
    body: z.string().trim().min(1, "Enter a message.").max(2000),
    roomCode: z.string().trim().max(40).optional().nullable(),
    stickerId: z.string().trim().max(40).optional().nullable(),
    attachmentName: z.string().trim().max(180).optional().nullable(),
    attachmentUrl: z.string().trim().max(600).optional().nullable(),
    replyToId: z.string().uuid().optional().nullable(),
    replyPreview: z.string().trim().max(240).optional().nullable(),
});
export async function GET(request) {
    const supabase = await createClient(request);
    if (!supabase)
        return Response.json({ error: "Supabase unavailable." }, { status: 503 });
    const { data: { user }, error: authError, } = await supabase.auth.getUser();
    if (authError || !user)
        return Response.json({ error: "Unauthorized" }, { status: 401 });
    const queryText = request.nextUrl.searchParams.get("q")?.trim() ?? "";
    const peerId = request.nextUrl.searchParams.get("peerId")?.trim() ?? "";
    const { data: peers, error: peerErr } = await supabase.rpc("search_chat_students", {
        query_text: queryText,
    });
    if (peerErr) {
        return Response.json({ error: peerErr.message }, { status: 400 });
    }
    let messages = [];
    if (peerId && z.string().uuid().safeParse(peerId).success) {
        const { data: dmRows } = await supabase
            .from("direct_messages")
            .select("id, sender_id, recipient_id, body, room_code, sticker_id, attachment_name, attachment_url, reply_to_id, reply_preview, created_at")
            .or(`and(sender_id.eq.${user.id},recipient_id.eq.${peerId}),and(sender_id.eq.${peerId},recipient_id.eq.${user.id})`)
            .order("created_at", { ascending: true })
            .limit(100);
        messages = dmRows ?? [];
    }
    return Response.json({
        meId: user.id,
        peers: peers ?? [],
        messages,
    });
}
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
        return Response.json({ error: "Invalid request body." }, { status: 400 });
    }
    const parsed = sendSchema.safeParse(raw);
    if (!parsed.success) {
        return Response.json({ error: parsed.error.issues[0]?.message ?? "Invalid message." }, { status: 400 });
    }
    const safeUrl = parsed.data.attachmentUrl && /^https?:\/\//i.test(parsed.data.attachmentUrl)
        ? parsed.data.attachmentUrl
        : null;
    const { data: inserted, error } = await supabase
        .from("direct_messages")
        .insert({
        recipient_id: parsed.data.recipientId,
        body: parsed.data.body,
        room_code: parsed.data.roomCode || null,
        sticker_id: parsed.data.stickerId || null,
        attachment_name: parsed.data.attachmentName || null,
        attachment_url: safeUrl,
        reply_to_id: parsed.data.replyToId || null,
        reply_preview: parsed.data.replyPreview || null,
    })
        .select("id, sender_id, recipient_id, body, room_code, sticker_id, attachment_name, attachment_url, reply_to_id, reply_preview, created_at")
        .single();
    if (error || !inserted) {
        return Response.json({ error: error?.message || "Could not send message." }, { status: 400 });
    }
    return Response.json({ message: inserted });
}
