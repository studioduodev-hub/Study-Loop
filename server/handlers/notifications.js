import { z } from "zod";
import { createClient } from "../lib/supabase.js";

const createSchema = z.object({
  title: z.string().trim().min(1).max(180),
  body: z.string().trim().max(400).optional(),
  kind: z.enum(["exam", "birthday", "clock", "inactivity", "system"]).optional(),
  href: z.string().trim().max(200).optional(),
  dedupeKey: z.string().trim().max(120).optional().nullable(),
});

const patchSchema = z.object({
  id: z.string().uuid().optional(),
  markAllRead: z.boolean().optional(),
  read: z.boolean().optional(),
});

export async function GET(request) {
  const supabase = await createClient(request);
  if (!supabase) return Response.json({ error: "Supabase unavailable." }, { status: 503 });

  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) return Response.json({ error: "Unauthorized" }, { status: 401 });

  const { data, error } = await supabase
    .from("notifications")
    .select("id, kind, title, body, href, dedupe_key, read_at, created_at")
    .eq("user_id", user.id)
    .order("created_at", { ascending: false })
    .limit(40);

  if (error) return Response.json({ error: error.message }, { status: 400 });
  return Response.json({
    notifications: (data ?? []).map((n) => ({ ...n, read: Boolean(n.read_at) })),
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

  const parsed = createSchema.safeParse(body);
  if (!parsed.success) return Response.json({ error: "Invalid notification payload." }, { status: 400 });

  if (parsed.data.dedupeKey) {
    const { data: existing } = await supabase
      .from("notifications")
      .select("id, read_at")
      .eq("user_id", user.id)
      .eq("dedupe_key", parsed.data.dedupeKey)
      .maybeSingle();

    if (existing) {
      return Response.json({ notification: { ...existing, read: Boolean(existing.read_at) }, deduplicated: true });
    }
  }

  const { data, error } = await supabase
    .from("notifications")
    .insert({
      user_id: user.id,
      kind: parsed.data.kind || "system",
      title: parsed.data.title,
      body: parsed.data.body || "",
      href: parsed.data.href || "/dashboard",
      dedupe_key: parsed.data.dedupeKey || "",
    })
    .select("id, kind, title, body, href, dedupe_key, read_at, created_at")
    .single();

  if (error) return Response.json({ error: error.message }, { status: 400 });
  return Response.json({ notification: { ...data, read: Boolean(data.read_at) } }, { status: 201 });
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

  const parsed = patchSchema.safeParse(body);
  if (!parsed.success) return Response.json({ error: "Invalid update payload." }, { status: 400 });

  if (parsed.data.markAllRead) {
    const { error } = await supabase
      .from("notifications")
      .update({ read_at: new Date().toISOString() })
      .eq("user_id", user.id)
      .is("read_at", null);
    if (error) return Response.json({ error: error.message }, { status: 400 });
    return Response.json({ ok: true });
  }

  if (!parsed.data.id) return Response.json({ error: "Notification id required." }, { status: 400 });

  const { error } = await supabase
    .from("notifications")
    .update({ read_at: parsed.data.read === false ? null : new Date().toISOString() })
    .eq("id", parsed.data.id)
    .eq("user_id", user.id);

  if (error) return Response.json({ error: error.message }, { status: 400 });
  return Response.json({ ok: true });
}
