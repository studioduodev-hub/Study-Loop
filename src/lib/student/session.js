import { createClient } from "@/lib/supabase/client";

export async function fetchStudentState() {
  const supabase = createClient();
  if (!supabase) {
    return { status: "unauthenticated" };
  }

  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    return { status: "unauthenticated" };
  }

  const [
    { data: profileRow },
    { data: roleRow },
    { data: courseRows, error: coursesError },
    { data: folderRows, error: foldersError },
    { data: materialRows, error: materialsError },
    { data: videoRows, error: videosError },
    { data: taskRows, error: tasksError },
    { data: progressRows, error: progressError },
    { data: activityRows, error: activitiesError },
    { data: sessionRows },
    { data: recapRows },
    { data: calendarRows },
    { data: notificationRows },
    { data: hallOfFameRows },
  ] = await Promise.all([
    supabase
      .from("profiles")
      .select(
        "full_name, first_name, last_name, secondary_email, student_code, username, language, purpose, neon_training_notes, onboarding_completed, created_at, plan_tier, xp_points, streak_count, badges, show_on_leaderboard, country_region, calendar_tradition, last_active_at, notification_prefs, weekly_xp, tests_passed, week_key",
      )
      .eq("id", user.id)
      .maybeSingle(),
    supabase
      .from("user_roles")
      .select("role")
      .eq("user_id", user.id)
      .maybeSingle(),
    supabase
      .from("courses")
      .select("id, owner_id, title, description, subject, invite_code, created_at, color, icon_name, fun_badge, animal_badge, syllabus_notes, exam_date")
      .order("created_at", { ascending: false }),
    supabase
      .from("study_folders")
      .select("id, course_id, parent_id, name, color, created_at")
      .order("created_at", { ascending: false }),
    supabase
      .from("materials")
      .select(
        "id, course_id, folder_id, title, status, file_type, editable, rich_content, updated_at",
      )
      .order("updated_at", { ascending: false }),
    supabase
      .from("video_lectures")
      .select("id, course_id, folder_id, title, youtube_url, notes")
      .order("created_at", { ascending: false }),
    supabase
      .from("study_tasks")
      .select("id, course_id, title, due_date, done")
      .order("done", { ascending: true })
      .order("due_date", { ascending: true }),
    supabase
      .from("topic_progress")
      .select("course_id, topic, percent")
      .order("percent", { ascending: true }),
    supabase
      .from("activity_logs")
      .select("id, action_type, title, detail, created_at")
      .order("created_at", { ascending: false })
      .limit(50),
    supabase
      .from("chat_sessions")
      .select("id, course_id, title, mode, updated_at")
      .order("updated_at", { ascending: false })
      .limit(30),
    supabase
      .from("audio_recaps")
      .select("id, course_id, title, script, duration_seconds, created_at")
      .order("created_at", { ascending: false })
      .limit(40),
    supabase
      .from("calendar_events")
      .select("id, course_id, title, event_type, event_date, start_time, acknowledged_at, notes, created_at")
      .eq("user_id", user.id)
      .order("event_date", { ascending: true }),
    supabase
      .from("notifications")
      .select("id, kind, title, body, href, dedupe_key, read_at, created_at")
      .eq("user_id", user.id)
      .order("created_at", { ascending: false })
      .limit(35),
    supabase
      .from("weekly_hall_of_fame")
      .select("week_key, winner_name, winner_username, winner_xp, tests_passed")
      .order("week_key", { ascending: false })
      .limit(4),
  ]);

  if (!profileRow?.onboarding_completed) {
    const metaName =
      typeof user.user_metadata?.full_name === "string"
        ? user.user_metadata.full_name.trim()
        : "";
    const fallbackFirst =
      profileRow?.first_name ||
      (profileRow?.full_name || metaName).split(/\s+/)[0] ||
      "Mark";
    const fallbackLast =
      profileRow?.last_name ||
      (profileRow?.full_name || metaName).split(/\s+/).slice(1).join(" ") ||
      "";

    return {
      status: "onboarding",
      onboardingInitial: {
        userId: user.id,
        userEmail: user.email ?? "",
        initialFirstName: fallbackFirst,
        initialLastName: fallbackLast,
      },
    };
  }

  const courses = (courseRows ?? []).map((row) => ({
    id: row.id,
    title: row.title,
    description: row.description ?? "",
    subject: row.subject ?? "General",
    inviteCode: row.owner_id === user.id ? row.invite_code : "",
    isOwner: row.owner_id === user.id,
    createdAt: row.created_at ?? new Date().toISOString(),
    color: row.color ?? "stone",
    iconName: row.icon_name ?? "book",
    funBadge: row.fun_badge ?? "",
    animalBadge: row.animal_badge ?? "",
    syllabusNotes: row.syllabus_notes ?? "",
    examDate: row.exam_date ?? null,
  }));

  const folders = (folderRows ?? []).map((f) => ({
    id: f.id,
    courseId: f.course_id,
    parentId: f.parent_id,
    name: f.name,
    color: f.color ?? "sand",
    createdAt: f.created_at ?? new Date().toISOString(),
  }));

  const courseTitleMap = new Map(courses.map((c) => [c.id, c.title]));

  const documents = (materialRows ?? []).map((m) => ({
    id: m.id,
    courseId: m.course_id,
    courseTitle: courseTitleMap.get(m.course_id) ?? "Course",
    folderId: m.folder_id ?? null,
    title: m.title,
    status: m.status,
    fileType: m.file_type ?? "document",
    editable: Boolean(m.editable),
    richContent: m.rich_content ?? "",
    updatedAt: m.updated_at ?? new Date().toISOString(),
  }));

  const videos = (videoRows ?? []).map((v) => ({
    id: v.id,
    courseId: v.course_id,
    folderId: v.folder_id ?? null,
    title: v.title,
    youtubeUrl: v.youtube_url,
    notes: v.notes ?? "",
  }));

  const tasks = (taskRows ?? []).map((t) => ({
    id: t.id,
    courseId: t.course_id,
    courseTitle: courseTitleMap.get(t.course_id) ?? "Course",
    title: t.title,
    dueDate: t.due_date,
    done: t.done,
  }));

  const weakTopics = (progressRows ?? []).map((tp) => ({
    courseId: tp.course_id,
    courseTitle: courseTitleMap.get(tp.course_id) ?? "Course",
    topic: tp.topic,
    percent: tp.percent,
  }));

  const activities = (activityRows ?? []).map((a) => ({
    id: a.id,
    actionType: a.action_type,
    title: a.title,
    detail: a.detail ?? "",
    createdAt: a.created_at,
  }));

  const chatSessions = (sessionRows ?? []).map((s) => ({
    id: s.id,
    courseId: s.course_id ?? null,
    title: s.title || "New Chat",
    mode: s.mode || "chat",
    updatedAt: s.updated_at ?? new Date().toISOString(),
  }));

  const createdAt =
    profileRow.created_at ?? user.created_at ?? new Date().toISOString();
  const elapsedDays = Math.floor(
    (Date.now() - new Date(createdAt).getTime()) / 86_400_000,
  );
  const daysHere = Math.max(1, elapsedDays + 1);

  const prevLastActive = profileRow.last_active_at || createdAt;
  const absenceDays = Math.floor(
    (Date.now() - new Date(prevLastActive).getTime()) / 86_400_000,
  );

  // Touch last_active_at silently (non-blocking) after computing absenceDays
  if (Date.now() - new Date(prevLastActive).getTime() > 3_600_000) {
    void supabase
      .from("profiles")
      .update({ last_active_at: new Date().toISOString() })
      .eq("id", user.id);
  }

  const profile = {
    id: user.id,
    email: user.email ?? "",
    firstName: profileRow.first_name || "Mark",
    lastName: profileRow.last_name || "",
    fullName: profileRow.full_name || "Mark",
    secondaryEmail: profileRow.secondary_email || "",
    studentCode: profileRow.student_code || "012345",
    username: profileRow.username || "marc1",
    language: profileRow.language || "English (United States)",
    countryRegion: profileRow.country_region || "Pakistan",
    calendarTradition: profileRow.calendar_tradition || "Muslim",
    purpose: profileRow.purpose || "Study",
    neonTrainingNotes: profileRow.neon_training_notes || "",
    role: roleRow?.role ?? "student",
    createdAt,
    daysHere,
    absenceDays,
    lastActiveAt: prevLastActive,
    planTier: profileRow.plan_tier || "free",
    xpPoints: typeof profileRow.xp_points === "number" ? profileRow.xp_points : 0,
    weeklyXp: typeof profileRow.weekly_xp === "number" ? profileRow.weekly_xp : 0,
    testsPassed: typeof profileRow.tests_passed === "number" ? profileRow.tests_passed : 0,
    weekKey: profileRow.week_key || "",
    streakCount:
      typeof profileRow.streak_count === "number"
        ? profileRow.streak_count
        : daysHere,
    badges: Array.isArray(profileRow.badges) ? profileRow.badges : [],
    showOnLeaderboard: profileRow.show_on_leaderboard !== false,
    notificationPrefs: profileRow.notification_prefs || {
      exams: true,
      birthdays: true,
      inactivity: true,
      sound: true,
    },
  };

  const loadError =
    coursesError?.message ??
    foldersError?.message ??
    materialsError?.message ??
    videosError?.message ??
    tasksError?.message ??
    progressError?.message ??
    activitiesError?.message ??
    "";

  const audioRecaps = (recapRows ?? []).map((r) => ({
    id: r.id,
    courseId: r.course_id ?? null,
    courseTitle: r.course_id ? (courseTitleMap.get(r.course_id) ?? "Study Set") : "All Sets",
    title: r.title,
    script: r.script,
    durationSeconds: r.duration_seconds ?? 120,
    createdAt: r.created_at ?? new Date().toISOString(),
  }));

  const calendarEvents = (calendarRows ?? []).map((ev) => ({
    id: ev.id,
    courseId: ev.course_id ?? null,
    title: ev.title,
    category: ev.event_type || "study",
    eventDate: ev.event_date,
    startTime: ev.start_time || "",
    acknowledgedAt: ev.acknowledged_at ?? null,
    notes: ev.notes || "",
    createdAt: ev.created_at ?? new Date().toISOString(),
  }));

  const notifications = (notificationRows ?? []).map((n) => ({
    id: n.id,
    kind: n.kind || "system",
    title: n.title,
    body: n.body || "",
    href: n.href || "/dashboard",
    read: Boolean(n.read_at),
    dedupeKey: n.dedupe_key || "",
    createdAt: n.created_at ?? new Date().toISOString(),
  }));

  return {
    status: "ready",
    data: {
      profile,
      courses,
      folders,
      documents,
      videos,
      tasks,
      weakTopics,
      activities,
      chatSessions,
      audioRecaps,
      calendarEvents,
      notifications,
      weeklyHallOfFame: hallOfFameRows ?? [],
      loadError,
    },
  };
}
