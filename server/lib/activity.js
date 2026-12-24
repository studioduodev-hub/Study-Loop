const ACTION_XP_MAP = {
  doc_upload: 20,
  doc_create: 20,
  doc_edit: 10,
  set_create: 15,
  folder_create: 10,
  course_create: 25,
  flashcard_study: 15,
  task_complete: 25,
  quiz_complete: 40,
  neno_chat: 10,
  lecture_add: 15,
  game_play: 30,
};

export async function logStudentActivity(supabase, actionType, title, detail = "") {
  try {
    await supabase.from("activity_logs").insert({
      action_type: actionType,
      title: String(title || "").slice(0, 120),
      detail: String(detail || "").slice(0, 240),
    });

    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return;

    const { data: prof } = await supabase
      .from("profiles")
      .select("xp_points, badges")
      .eq("id", user.id)
      .maybeSingle();
    if (!prof) return;

    const currentXp = typeof prof.xp_points === "number" ? prof.xp_points : 0;
    const nextXp = currentXp + (ACTION_XP_MAP[actionType] ?? 10);
    const badgeSet = new Set(Array.isArray(prof.badges) ? prof.badges : []);

    if (actionType === "doc_upload" || actionType === "doc_create") {
      badgeSet.add("First Note");
    }
    if (actionType === "flashcard_study") {
      badgeSet.add("Card Master");
    }
    if (actionType === "game_play") {
      badgeSet.add("IQ Competitor");
    }
    if (nextXp >= 200) {
      badgeSet.add("Deep Scholar");
    }

    await supabase
      .from("profiles")
      .update({
        xp_points: nextXp,
        badges: Array.from(badgeSet),
      })
      .eq("id", user.id);
  } catch {
    // Non-blocking activity tracking
  }
}
