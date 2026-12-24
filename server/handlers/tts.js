import { z } from "zod";
import { createClient } from "../lib/supabase.js";
const ttsSchema = z.object({
    text: z.string().trim().min(1).max(2600),
    language: z.string().trim().max(60).optional(),
});
export async function POST(request) {
    const supabase = await createClient(request);
    if (!supabase) {
        return Response.json({ useBrowserVoice: true });
    }
    const { data: { user }, } = await supabase.auth.getUser();
    if (!user) {
        return Response.json({ error: "Unauthorized" }, { status: 401 });
    }
    let body;
    try {
        body = await request.json();
    }
    catch {
        return Response.json({ error: "Invalid request." }, { status: 400 });
    }
    const parsed = ttsSchema.safeParse(body);
    if (!parsed.success) {
        return Response.json({ error: "Invalid text for speech." }, { status: 400 });
    }
    const apiKey = process.env.ELEVENLABS_API_KEY?.trim();
    if (!apiKey) {
        return Response.json({ useBrowserVoice: true });
    }
    const voiceId = process.env.ELEVENLABS_VOICE_ID?.trim() || "EXAVITQu4vr4xnSDxMaL";
    try {
        const elRes = await fetch(`https://api.elevenlabs.io/v1/text-to-speech/${encodeURIComponent(voiceId)}`, {
            method: "POST",
            headers: {
                "xi-api-key": apiKey,
                "Content-Type": "application/json",
                Accept: "audio/mpeg",
            },
            body: JSON.stringify({
                text: parsed.data.text,
                model_id: "eleven_multilingual_v2",
                voice_settings: {
                    stability: 0.36,
                    similarity_boost: 0.8,
                    style: 0.38,
                    use_speaker_boost: true,
                },
            }),
        });
        if (!elRes.ok) {
            return Response.json({ useBrowserVoice: true });
        }
        const audioBuffer = await elRes.arrayBuffer();
        return new Response(audioBuffer, {
            status: 200,
            headers: {
                "Content-Type": "audio/mpeg",
                "Cache-Control": "no-store",
            },
        });
    }
    catch {
        return Response.json({ useBrowserVoice: true });
    }
}
