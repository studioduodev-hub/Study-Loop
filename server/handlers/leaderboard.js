import { createClient } from "../lib/supabase.js";

export async function GET(request) {
  const supabase = await createClient(request);
  if (!supabase) {
    return Response.json({ error: "Supabase unavailable." }, { status: 503 });
  }

  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();
  if (authError || !user) {
    return Response.json({ error: "Unauthorized" }, { status: 401 });
  }

  const [{ data, error }, { data: hallRows }] = await Promise.all([
    supabase.rpc("get_study_leaderboard", { limit_n: 20 }),
    supabase
      .from("weekly_hall_of_fame")
      .select("week_key, winner_name, winner_username, winner_xp, tests_passed")
      .order("week_key", { ascending: false })
      .limit(1),
  ]);

  if (error) {
    return Response.json({ error: error.message }, { status: 400 });
  }

  return Response.json({
    leaders: data ?? [],
    lastWinner: hallRows?.[0] ?? null,
    meId: user.id,
  });
}
