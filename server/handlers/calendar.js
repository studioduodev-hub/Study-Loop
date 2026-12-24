import { z } from "zod";
import { createClient } from "../lib/supabase.js";

const eventDateSchema = z
  .string()
  .regex(/^20(?:2[5-9]|30)-(?:0[1-9]|1[0-2])-(?:0[1-9]|[12]\d|3[01])$/, "Date must be between 2025 and 2030 (YYYY-MM-DD).");

const createEventSchema = z.object({
  title: z.string().trim().min(1, "Enter an event title.").max(140),
  category: z.enum(["birthday", "exam", "study", "deadline"]),
  eventDate: eventDateSchema,
  startTime: z.string().trim().max(12).optional().nullable(),
  courseId: z.string().uuid().optional().nullable(),
  notes: z.string().trim().max(500).optional(),
});

const patchEventSchema = z.object({
  id: z.string().uuid(),
  title: z.string().trim().min(1).max(140).optional(),
  category: z.enum(["birthday", "exam", "study", "deadline"]).optional(),
  eventDate: eventDateSchema.optional(),
  startTime: z.string().trim().max(12).optional().nullable(),
  acknowledged: z.boolean().optional(),
  notes: z.string().trim().max(500).optional(),
});

export async function GET(request) {
  const supabase = await createClient(request);
  if (!supabase) return Response.json({ error: "Supabase unavailable." }, { status: 503 });

  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) return Response.json({ error: "Unauthorized" }, { status: 401 });

  const { data, error } = await supabase
    .from("calendar_events")
    .select("id, course_id, title, event_type, event_date, start_time, acknowledged_at, notes, created_at")
    .eq("user_id", user.id)
    .order("event_date", { ascending: true });

  if (error) return Response.json({ error: error.message }, { status: 400 });
  return Response.json({
    events: (data ?? []).map((ev) => ({ ...ev, category: ev.event_type })),
  });
}

export async function POST(request) {
  const supabase = await createClient(request);
  if (!supabase) return Response.json({ error: "Supabase unavailable." }, { status: 503 });

  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) return Response.json({ error: "Unauthorized" }, { status: 401 });

  let body;
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: "Invalid request body." }, { status: 400 });
  }

  const parsed = createEventSchema.safeParse(body);
  if (!parsed.success) {
    return Response.json({ error: parsed.error.issues[0]?.message ?? "Invalid calendar event." }, { status: 400 });
  }

  const { data, error } = await supabase
    .from("calendar_events")
    .insert({
      user_id: user.id,
      course_id: parsed.data.courseId || null,
      title: parsed.data.title,
      event_type: parsed.data.category,
      event_date: parsed.data.eventDate,
      start_time: parsed.data.startTime || "09:00",
      notes: parsed.data.notes || "",
    })
    .select("id, course_id, title, event_type, event_date, start_time, acknowledged_at, notes, created_at")
    .single();

  if (error || !data) return Response.json({ error: error?.message || "Could not create event." }, { status: 400 });
  return Response.json({ event: { ...data, category: data.event_type } }, { status: 201 });
}

export async function PATCH(request) {
  const supabase = await createClient(request);
  if (!supabase) return Response.json({ error: "Supabase unavailable." }, { status: 503 });

  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) return Response.json({ error: "Unauthorized" }, { status: 401 });

  let body;
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: "Invalid request body." }, { status: 400 });
  }

  const parsed = patchEventSchema.safeParse(body);
  if (!parsed.success) return Response.json({ error: "Invalid update payload." }, { status: 400 });

  const updates = {};
  if (parsed.data.title !== undefined) updates.title = parsed.data.title;
  if (parsed.data.category !== undefined) updates.event_type = parsed.data.category;
  if (parsed.data.eventDate !== undefined) updates.event_date = parsed.data.eventDate;
  if (parsed.data.startTime !== undefined) updates.start_time = parsed.data.startTime || "09:00";
  if (parsed.data.acknowledged) updates.acknowledged_at = new Date().toISOString();
  if (parsed.data.notes !== undefined) updates.notes = parsed.data.notes;

  const { error } = await supabase
    .from("calendar_events")
    .update(updates)
    .eq("id", parsed.data.id)
    .eq("user_id", user.id);

  if (error) return Response.json({ error: error.message }, { status: 400 });
  return Response.json({ ok: true });
}

export async function DELETE(request) {
  const supabase = await createClient(request);
  if (!supabase) return Response.json({ error: "Supabase unavailable." }, { status: 503 });

  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) return Response.json({ error: "Unauthorized" }, { status: 401 });

  const id = request.nextUrl.searchParams.get("id")?.trim();
  if (!id || !z.string().uuid().safeParse(id).success) {
    return Response.json({ error: "Valid event ID required." }, { status: 400 });
  }

  const { error } = await supabase
    .from("calendar_events")
    .delete()
    .eq("id", id)
    .eq("user_id", user.id);

  if (error) return Response.json({ error: error.message }, { status: 400 });
  return Response.json({ ok: true });
}
