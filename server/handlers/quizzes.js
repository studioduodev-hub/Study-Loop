import { GoogleGenAI, Type } from "@google/genai";
import { z } from "zod";
import { extractDocumentPages, stripHtmlToText } from "../lib/extract.js";
import { createClient } from "../lib/supabase.js";

const QUIZ_TYPES = [
  "Multiple Choice",
  "True / False",
  "Fill in the Blank",
  "Short Answer",
  "Concept Match",
  "Code Output",
  "Formula Recall",
  "Real-World Case",
  "Find the Bug",
  "Grand Test",
];

const buildQuizSchema = z.object({
  courseId: z.string().uuid().optional().nullable(),
  customTopic: z.string().trim().max(4000).optional(),
  quizType: z.string().trim().max(60).optional(),
  count: z.number().int().min(5).max(30).optional(),
});

const completeQuizSchema = z.object({
  score: z.number().int().min(0),
  total: z.number().int().min(1),
  quizType: z.string().trim().max(60).optional(),
  courseId: z.string().uuid().optional().nullable(),
});

export async function POST(request) {
  const supabase = await createClient(request);
  if (!supabase) return Response.json({ error: "Supabase unavailable." }, { status: 503 });

  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) return Response.json({ error: "Unauthorized" }, { status: 401 });

  let raw;
  try {
    raw = await request.json();
  } catch {
    return Response.json({ error: "Invalid request body." }, { status: 400 });
  }

  const parsed = buildQuizSchema.safeParse(raw);
  if (!parsed.success) {
    return Response.json({ error: "Invalid quiz request." }, { status: 400 });
  }

  const geminiApiKey = process.env.GEMINI_API_KEY?.trim();
  if (!geminiApiKey) {
    return Response.json({ error: "GEMINI_API_KEY is missing in .env.local." }, { status: 503 });
  }

  const count = parsed.data.count || 10;
  const quizType = QUIZ_TYPES.includes(parsed.data.quizType || "")
    ? parsed.data.quizType
    : "Multiple Choice";

  let setTitle = "General Study Mastery";
  let sourceContext = parsed.data.customTopic?.trim() || "";

  if (parsed.data.courseId) {
    const [{ data: course }, { data: materials }] = await Promise.all([
      supabase.from("courses").select("id, title, syllabus_notes").eq("id", parsed.data.courseId).maybeSingle(),
      supabase.from("materials").select("id, title, storage_path, rich_content").eq("course_id", parsed.data.courseId).limit(12),
    ]);
    if (course?.title) setTitle = course.title;
    const chunks = [];
    if (course?.syllabus_notes) chunks.push(`Syllabus:\n${course.syllabus_notes}`);
    for (const mat of materials ?? []) {
      if (mat.rich_content?.trim()) {
        chunks.push(`[${mat.title}]\n${stripHtmlToText(mat.rich_content).slice(0, 3500)}`);
      } else if (mat.storage_path?.startsWith(`${user.id}/`)) {
        const { data: blob } = await supabase.storage.from("materials").download(mat.storage_path);
        if (blob) {
          try {
            const bytes = new Uint8Array(await blob.arrayBuffer());
            const extracted = await extractDocumentPages(bytes, mat.storage_path);
            if (extracted.fullText) chunks.push(`[${mat.title}]\n${extracted.fullText.slice(0, 3500)}`);
          } catch {
            // Skip binary/unreadable file cleanly
          }
        }
      }
    }
    if (chunks.length > 0) {
      sourceContext = `${chunks.join("\n\n")}\n\n${sourceContext}`.slice(0, 26000);
    }
  }

  const { data: profile } = await supabase
    .from("profiles")
    .select("language")
    .eq("id", user.id)
    .maybeSingle();

  const ai = new GoogleGenAI({ apiKey: geminiApiKey });
  const primaryModel = process.env.GEMINI_MODEL?.trim() || "gemini-3.5-flash-lite";
  const modelChain = [...new Set([primaryModel, "gemini-3.1-flash-lite", "gemini-3.5-flash", "gemini-2.5-flash"])];

  const formatRules =
    quizType === "True / False"
      ? [
          "FORMAT RULE (STRICT TRUE / FALSE): Write ONLY factual statements that are clearly either True or False.",
          "EVERY question `options` array MUST contain EXACTLY 2 strings: [\"True\", \"False\"]. NEVER put \"Both\", \"Neither\", or 4 choices.",
          "`correctIndex` MUST be `0` (True) or `1` (False).",
        ].join("\n")
      : quizType === "Fill in the Blank"
        ? "FORMAT RULE (FILL IN THE BLANK): Write every `prompt` with an explicit `______` blank and provide 4 possible words/phrases in `options` (`correctIndex` 0..3)."
        : quizType === "Code Output"
          ? "FORMAT RULE (CODE OUTPUT): Include a short concrete Python/C++/JS snippet in every `prompt` asking what the exact output is, with 4 `options` (`correctIndex` 0..3)."
          : quizType === "Find the Bug"
            ? "FORMAT RULE (FIND THE BUG): Show a short code snippet or flawed step in `prompt` and provide 4 candidate bug/fix `options` (`correctIndex` 0..3)."
            : quizType === "Formula Recall"
              ? "FORMAT RULE (FORMULA RECALL): Focus on naming or applying exact scientific/math formulas (written in clean Unicode like x², √, θ, ≠, ≤, π) with 4 `options` (`correctIndex` 0..3)."
              : `FORMAT RULE (${quizType.toUpperCase()}): Strictly craft every question in the "${quizType}" style with 4 crisp choices in \`options\` and 0-based \`correctIndex\` (0..3).`;

  let res = null;
  let lastErr = null;
  for (const modelName of modelChain) {
    try {
      res = await ai.models.generateContent({
        model: modelName,
        contents: [
          `Study Set: ${setTitle}`,
          `Quiz Style: ${quizType}`,
          `Question Count: ${count}`,
          `Preferred Language: ${profile?.language || "English (United States)"}`,
          sourceContext ? `<study_material>\n${sourceContext}\n</study_material>` : "Use core high-school/university curriculum concepts for this subject.",
        ].join("\n\n"),
        config: {
          maxOutputTokens: 8192,
          systemInstruction: [
            `Create EXACTLY ${count} crisp ${quizType} study questions.`,
            formatRules,
            "Include `wrongExplanation`: a concise 1-2 sentence helpful coaching explanation shown ONLY when the student picks a wrong answer. Write math in plain Unicode (no raw LaTeX).",
          ].join("\n"),
          responseMimeType: "application/json",
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              title: { type: Type.STRING },
              questions: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    prompt: { type: Type.STRING },
                    options: { type: Type.ARRAY, items: { type: Type.STRING } },
                    correctIndex: { type: Type.INTEGER },
                    wrongExplanation: { type: Type.STRING },
                  },
                  required: ["prompt", "options", "correctIndex", "wrongExplanation"],
                },
              },
            },
            required: ["title", "questions"],
          },
          temperature: 0.4,
        },
      });
      if (res?.text) break;
    } catch (err) {
      lastErr = err;
    }
  }

  try {
    if (!res?.text) {
      return Response.json({
        error: lastErr?.message || "Gemini could not generate the quiz right now.",
      }, { status: 502 });
    }
    const data = JSON.parse(res.text || "{}");
    const questions = Array.isArray(data.questions)
      ? data.questions
          .slice(0, count)
          .map((q) => {
            if (quizType === "True / False") {
              const rawOpts = Array.isArray(q.options) ? q.options : [];
              const pickedText = String(rawOpts[q.correctIndex] || "").trim().toLowerCase();
              const isFalse = pickedText.startsWith("false") || q.correctIndex === 1;
              return {
                ...q,
                options: ["True", "False"],
                correctIndex: isFalse ? 1 : 0,
              };
            }
            return q;
          })
          .filter((q) => Array.isArray(q.options) && q.options.length >= 2)
      : [];

    if (questions.length === 0) {
      return Response.json({ error: "Could not build quiz questions. Try a clearer topic." }, { status: 400 });
    }

    return Response.json({
      title: data.title || `${setTitle} · ${quizType}`,
      quizType,
      questions,
    });
  } catch {
    return Response.json({ error: "Gemini could not generate the quiz right now." }, { status: 502 });
  }
}

export async function PATCH(request) {
  const supabase = await createClient(request);
  if (!supabase) return Response.json({ error: "Supabase unavailable." }, { status: 503 });

  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) return Response.json({ error: "Unauthorized" }, { status: 401 });

  let raw;
  try {
    raw = await request.json();
  } catch {
    return Response.json({ error: "Invalid request body." }, { status: 400 });
  }

  const parsed = completeQuizSchema.safeParse(raw);
  if (!parsed.success) return Response.json({ error: "Invalid completion payload." }, { status: 400 });

  const ratio = parsed.data.score / parsed.data.total;
  const passed = ratio >= 0.5;
  const xpEarned = Math.max(10, parsed.data.score * 4 + (passed ? 15 : 0));

  const { data: prof } = await supabase
    .from("profiles")
    .select("xp_points, weekly_xp, tests_passed")
    .eq("id", user.id)
    .maybeSingle();

  const nextXp = (prof?.xp_points ?? 0) + xpEarned;
  const nextWeekly = (prof?.weekly_xp ?? 0) + xpEarned;
  const nextTests = (prof?.tests_passed ?? 0) + (passed ? 1 : 0);

  await supabase
    .from("profiles")
    .update({
      xp_points: nextXp,
      weekly_xp: nextWeekly,
      tests_passed: nextTests,
      last_active_at: new Date().toISOString(),
    })
    .eq("id", user.id);

  await supabase.from("activity_logs").insert({
    action_type: "quiz_complete",
    title: `Finished ${parsed.data.quizType || "Quiz"} (${parsed.data.score}/${parsed.data.total})`,
    detail: passed ? `Passed (+${xpEarned} XP)` : `Practiced (+${xpEarned} XP)`,
  });

  return Response.json({ ok: true, xpEarned, passed, testsPassed: nextTests, weeklyXp: nextWeekly });
}
