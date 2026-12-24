import { GoogleGenAI } from "@google/genai";
import { createClient } from "../lib/supabase.js";

export async function POST(request) {
  const supabase = await createClient(request);
  if (!supabase) {
    return Response.json({ error: "Supabase missing." }, { status: 503 });
  }
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return Response.json({ error: "Unauthorized" }, { status: 401 });
  }

  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) {
    return Response.json(
      { error: "GEMINI_API_KEY is required for voice transcription fallback." },
      { status: 503 },
    );
  }

  let form;
  try {
    form = await request.formData();
  } catch {
    return Response.json({ error: "Invalid audio form data." }, { status: 400 });
  }

  const audioFile = form.get("audio");
  const language = String(form.get("language") || "English").trim();
  if (!audioFile || typeof audioFile === "string") {
    return Response.json({ error: "Audio clip is missing." }, { status: 400 });
  }

  try {
    const arrayBuffer = await audioFile.arrayBuffer();
    if (arrayBuffer.byteLength < 200 || arrayBuffer.byteLength > 8 * 1024 * 1024) {
      return Response.json({ error: "Audio clip is empty or too large." }, { status: 400 });
    }

    const base64Audio = Buffer.from(arrayBuffer).toString("base64");
    const mimeType = audioFile.type || "audio/webm";
    const model = process.env.GEMINI_MODEL?.trim() || "gemini-2.5-flash";
    const ai = new GoogleGenAI({ apiKey });

    const result = await ai.models.generateContent({
      model,
      contents: [
        {
          role: "user",
          parts: [
            {
              inlineData: {
                mimeType,
                data: base64Audio,
              },
            },
            {
              text: `Transcribe the spoken audio accurately into plain text (${language}). Output ONLY the transcribed words, with no quotes or commentary.`,
            },
          ],
        },
      ],
    });

    const text = (result.text ?? "").trim();
    return Response.json({ ok: true, text });
  } catch (error) {
    return Response.json(
      {
        error:
          error instanceof Error ? error.message : "Could not transcribe audio.",
      },
      { status: 500 },
    );
  }
}
