import { GoogleGenAI } from "@google/genai";
import { z } from "zod";
import { createAdminClient } from "../lib/admin.js";
import { logStudentActivity } from "../lib/activity.js";
import { createClient } from "../lib/supabase.js";

function languageRule(langName) {
  const l = String(langName || "").toLowerCase();
  if (l.includes("roman urdu") || l.includes("hinglish")) {
    return "Write the ENTIRE script in natural Roman Urdu / Hinglish — everyday English words written in Latin script mixed naturally with Urdu/Hindi phrases (for example \"Chalo dekhte hain...\", \"Iska matlab yeh hai...\"). Never use Urdu script.";
  }
  if (l.includes("urdu")) return "Write the ENTIRE script in Urdu script (اردو).";
  if (l.includes("french")) return "Write the ENTIRE script in natural French.";
  if (l.includes("arabic")) return "Write the ENTIRE script in Modern Standard Arabic.";
  if (l.includes("japanese")) return "Write the ENTIRE script in natural Japanese.";
  if (l.includes("spanish")) return "Write the ENTIRE script in natural Spanish.";
  if (l.includes("chinese")) return "Write the ENTIRE script in Simplified Chinese.";
  return "Write the ENTIRE script in natural English.";
}

const createRecapSchema = z.object({
  courseId: z.string().uuid().nullable().optional(),
  title: z.string().trim().max(140).optional(),
  customPrompt: z.string().trim().max(1500).optional(),
  style: z.enum(["humor", "storyteller", "exam", "tutor"]).optional(),
  lengthMode: z.enum(["short", "medium", "deep"]).optional(),
  languageOverride: z.string().trim().max(60).optional(),
});

export async function GET(request) {
  const supabase = await createClient(request);
  if (!supabase) return Response.json({ error: "Supabase unavailable." }, { status: 503 });
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return Response.json({ error: "Unauthorized" }, { status: 401 });

  const { data, error } = await supabase
    .from("audio_recaps")
    .select("id, course_id, title, script, duration_seconds, created_at")
    .order("created_at", { ascending: false })
    .limit(40);

  if (error) return Response.json({ error: error.message }, { status: 400 });
  return Response.json({ recaps: data ?? [] });
}

export async function POST(request) {
  const supabase = await createClient(request);
  if (!supabase) return Response.json({ error: "Supabase unavailable." }, { status: 503 });
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return Response.json({ error: "Unauthorized" }, { status: 401 });

  let body;
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: "Invalid request body." }, { status: 400 });
  }

  const parsed = createRecapSchema.safeParse(body);
  if (!parsed.success) {
    return Response.json({ error: "Invalid recap request." }, { status: 400 });
  }

  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) {
    return Response.json({ error: "GEMINI_API_KEY missing on server." }, { status: 503 });
  }

  const {
    courseId: rawCourseId,
    title: rawTitle,
    customPrompt = "",
    style = "humor",
    lengthMode = "medium",
    languageOverride = "",
  } = parsed.data;
  const courseId = rawCourseId || null;
  let courseTitle = "My Study Set";
  if (courseId) {
    const { data: courseRow } = await supabase
      .from("courses")
      .select("title")
      .eq("id", courseId)
      .maybeSingle();
    if (courseRow?.title) courseTitle = courseRow.title;
  }

  let materialsQuery = supabase
    .from("materials")
    .select("title, rich_content")
    .order("updated_at", { ascending: false })
    .limit(5);
  if (courseId) materialsQuery = materialsQuery.eq("course_id", courseId);

  const [{ data: materials }, { data: profile }] = await Promise.all([
    materialsQuery,
    supabase
      .from("profiles")
      .select("language")
      .eq("id", user.id)
      .maybeSingle(),
  ]);

  const contextText = (materials ?? [])
    .map((m) => `Topic: ${m.title}\n${String(m.rich_content || "").slice(0, 1400)}`)
    .filter(Boolean)
    .join("\n\n");

  const ai = new GoogleGenAI({ apiKey });
  const model = process.env.GEMINI_MODEL?.trim() || "gemini-2.5-flash";
  const lang = languageOverride || profile?.language || "English (United States)";
  const wordTarget =
    lengthMode === "short"
      ? "150-200 words (around 1-2 minutes)"
      : lengthMode === "deep"
        ? "420-520 words (around 4-5 minutes)"
        : "260-340 words (around 2-3 minutes)";
  const styleRule =
    style === "humor"
      ? "Warm, lively human teacher voice with relatable student humor, light jokes, and natural pauses so it feels fun to listen to."
      : style === "storyteller"
        ? "Narrative storytelling style using vivid everyday analogies and memorable real-world stories."
        : style === "exam"
          ? "High-yield exam rapid-review style packed with memory hooks, common traps, and quick recall checks."
          : "Calm, clear one-on-one tutor explanation moving step by step.";

  const prompt = `Write a spoken-word Audio Recap script in ${lang} for the student's Study Set "${courseTitle}".
${customPrompt ? `Student's specific instructions (PRIORITIZE THIS): "${customPrompt}"\n` : ""}Rules:
- Language: ${languageRule(lang)}
- Voice & Tone: ${styleRule}
- Target length: ${wordTarget}, formatted into 3 to 5 clean, readable spoken paragraphs separated by blank lines so it reads like a full Audio Recap Sheet.
- NO markdown bullets, NO hashtags, NO asterisks, NO code fences. Use smooth spoken transitions in the same language.
- Grounded in these study notes if present (and use curriculum knowledge when needed for the student's requested topic):
${contextText || "Teach the requested topic clearly from start to finish with concrete examples."}`;

  try {
    const contents = [{ role: "user", parts: [{ text: prompt }] }];
    const modelCandidates = [...new Set([model, "gemini-2.5-flash-lite", "gemini-2.0-flash"])];
    let script = "";
    let lastErr = null;
    for (const candidate of modelCandidates) {
      try {
        const result = await ai.models.generateContent({ model: candidate, contents });
        const text = (result?.text ?? "").trim();
        if (text) {
          script = text;
          break;
        }
      } catch (err) {
        lastErr = err;
      }
    }
    if (!script) {
      console.error("Audio recap generation failed:", lastErr instanceof Error ? lastErr.message : lastErr);
      return Response.json(
        { error: "Finn AI is busy right now. Please try again in a minute." },
        { status: 503 },
      );
    }

    const wordCount = script.split(/\s+/).length;
    const durationSeconds = Math.max(35, Math.round((wordCount / 2.4)));
    const finalTitle =
      rawTitle?.trim() ||
      (customPrompt
        ? customPrompt.slice(0, 64).trim()
        : `${courseTitle} · Audio Recap`);

    const { data: inserted, error: insertErr } = await supabase
      .from("audio_recaps")
      .insert({
        course_id: courseId,
        title: finalTitle.slice(0, 140),
        script,
        duration_seconds: durationSeconds,
      })
      .select("id, course_id, title, script, duration_seconds, created_at")
      .single();

    if (insertErr || !inserted) {
      return Response.json(
        { error: insertErr?.message || "Could not save audio recap." },
        { status: 400 },
      );
    }

    void logStudentActivity(supabase, "lecture_add", `Generated Audio Recap "${finalTitle}"`);
    return Response.json({ recap: { ...inserted, language: lang } });
  } catch (error) {
    console.error("Audio recap generation failed:", error instanceof Error ? error.message : error);
    return Response.json(
      { error: "Could not generate the audio recap right now. Please try again in a minute." },
      { status: 500 },
    );
  }
}

export async function DELETE(request) {
  const supabase = await createClient(request);
  if (!supabase) return Response.json({ error: "Supabase unavailable." }, { status: 503 });
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return Response.json({ error: "Unauthorized" }, { status: 401 });

  const id = request.nextUrl.searchParams.get("id")?.trim();
  if (!id || !z.string().uuid().safeParse(id).success) {
    return Response.json({ error: "Valid recap id required." }, { status: 400 });
  }

  const { data: owned } = await supabase
    .from("audio_recaps")
    .select("id")
    .eq("id", id)
    .maybeSingle();
  if (!owned) {
    return Response.json({ error: "Audio recap not found." }, { status: 404 });
  }

  try {
    const admin = createAdminClient();
    const { error } = await admin.from("audio_recaps").delete().eq("id", id);
    if (error) return Response.json({ error: error.message }, { status: 400 });
  } catch {
    const { error } = await supabase.from("audio_recaps").delete().eq("id", id);
    if (error) return Response.json({ error: error.message }, { status: 400 });
  }
  return Response.json({ ok: true });
}
