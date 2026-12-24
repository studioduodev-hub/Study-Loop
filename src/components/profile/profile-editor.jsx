import Link from "@/lib/navigation";
import { useRouter } from "@/lib/navigation";
import { useEffect, useState } from "react";
import { z } from "zod";
import { AppShell } from "@/components/layout/app-shell";
import { SignOutButton } from "@/components/auth/sign-out-button";
import { CustomSelect } from "@/components/shared/custom-select";
import { ToggleSwitch } from "@/components/shared/toggle-switch";
import { getLevelFromXp } from "@/lib/student/activity";
import { triggerStudentRefresh } from "@/lib/student/StudentProvider";

const LANGUAGES = [
  "English (United States)",
  "English (United Kingdom)",
  "Urdu",
  "Roman Urdu / Hinglish",
  "Arabic",
  "French",
  "Spanish",
  "Japanese",
  "Chinese",
];
const PURPOSES = ["Study", "Teacher", "Principal", "Exam Prep"];

const SETTINGS_TABS = [
  { id: "settings", label: "Settings" },
  { id: "personalization", label: "Personalization" },
  { id: "leaderboard", label: "Leaderboard & XP" },
  { id: "usage", label: "Usage" },
  { id: "subscription", label: "Subscription" },
  { id: "privacy", label: "Privacy & Data" },
  { id: "terms", label: "Terms" },
  { id: "support", label: "Support" },
];

const profileUpdateSchema = z.object({
  firstName: z.string().trim().min(1, "First name cannot be empty.").max(60),
  lastName: z.string().trim().max(60).optional(),
  secondaryEmail: z
    .string()
    .trim()
    .email("Enter a valid Gmail address or remove it.")
    .or(z.literal("")),
  studentCode: z.string().trim().min(3, "Student ID must be at least 3 chars.").max(24),
  username: z
    .string()
    .trim()
    .min(2, "@handle must be at least 2 chars.")
    .max(30)
    .regex(/^[a-z0-9._]+$/, "Lowercase letters, numbers, dots, or underscores only."),
  language: z.string().trim().min(2),
  purpose: z.string().trim().min(2),
});

function Card({ children, className = "" }) {
  return (
    <section className={`rounded-2xl border border-hairline bg-card p-4 sm:p-6 ${className}`}>
      {children}
    </section>
  );
}

function TabTitle({ eyebrow, title, desc }) {
  return (
    <div className="mb-4">
      <p className="m-0 text-[11.5px] font-semibold tracking-[0.1em] text-teal uppercase">
        {eyebrow}
      </p>
      <h2 className="m-0 mt-1 font-serif text-[22px] font-medium text-ink sm:text-[24px]">
        {title}
      </h2>
      {desc ? <p className="m-0 mt-1 text-[13px] leading-relaxed text-ink-muted">{desc}</p> : null}
    </div>
  );
}

export function ProfileEditor({ data, initialTab }) {
  const router = useRouter();
  const validTab = (t) => (SETTINGS_TABS.some((item) => item.id === t) ? t : "settings");
  const [activeTab, setActiveTab] = useState(() => validTab(initialTab));
  const [firstName, setFirstName] = useState(data.profile.firstName);
  const [lastName, setLastName] = useState(data.profile.lastName);
  const [secondaryEmail, setSecondaryEmail] = useState(data.profile.secondaryEmail);
  const [studentCode, setStudentCode] = useState(data.profile.studentCode);
  const [username, setUsername] = useState(data.profile.username);
  const [language, setLanguage] = useState(data.profile.language);
  const [purpose, setPurpose] = useState(data.profile.purpose);
  const [trainingNotes, setTrainingNotes] = useState(data.profile.neonTrainingNotes);
  const [showOnLeaderboard, setShowOnLeaderboard] = useState(data.profile.showOnLeaderboard);
  const [saving, setSaving] = useState(false);
  const [statusMsg, setStatusMsg] = useState("");
  const [errorMsg, setErrorMsg] = useState("");
  const [leaders, setLeaders] = useState([]);
  const [lastWinner, setLastWinner] = useState(data.weeklyHallOfFame?.[0] || null);
  const [loadingLeaders, setLoadingLeaders] = useState(false);
  const [leadersError, setLeadersError] = useState("");

  useEffect(() => {
    if (activeTab !== "leaderboard") return;
    let active = true;
    async function loadBoard() {
      setLoadingLeaders(true);
      setLeadersError("");
      try {
        const res = await fetch("/api/leaderboard", { cache: "no-store" });
        if (!res.ok || !active) {
          if (active && !res.ok) setLeadersError("Could not load the leaderboard right now.");
          return;
        }
        const body = await res.json();
        setLeaders(body.leaders ?? []);
        if (body.lastWinner) setLastWinner(body.lastWinner);
      } catch {
        if (active) setLeadersError("Network error while loading the leaderboard.");
      } finally {
        if (active) setLoadingLeaders(false);
      }
    }
    void loadBoard();
    return () => {
      active = false;
    };
  }, [activeTab]);

  async function saveProfile(e) {
    e.preventDefault();
    setStatusMsg("");
    setErrorMsg("");
    const parsed = profileUpdateSchema.safeParse({
      firstName,
      lastName,
      secondaryEmail,
      studentCode,
      username,
      language,
      purpose,
    });
    if (!parsed.success) {
      setErrorMsg(parsed.error.issues[0]?.message ?? "Check your profile details.");
      return;
    }
    setSaving(true);
    try {
      const res = await fetch("/api/profile/settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          firstName: parsed.data.firstName,
          lastName: parsed.data.lastName || "",
          secondaryEmail: parsed.data.secondaryEmail || "",
          studentCode: parsed.data.studentCode,
          username: parsed.data.username,
          language: parsed.data.language,
          purpose: parsed.data.purpose,
          neonTrainingNotes: trainingNotes,
          showOnLeaderboard,
        }),
      });
      const payload = await res.json().catch(() => ({}));
      if (!res.ok) {
        setErrorMsg(payload.error || "Could not save settings.");
        return;
      }
      setStatusMsg("Saved ✓");
      triggerStudentRefresh();
      router.refresh();
      window.setTimeout(() => setStatusMsg(""), 1600);
    } catch {
      setErrorMsg("Network error while saving settings. Please try again.");
    } finally {
      setSaving(false);
    }
  }

  async function saveQuickField(patch, message) {
    setSaving(true);
    setStatusMsg("");
    setErrorMsg("");
    try {
      const res = await fetch("/api/profile/settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(patch),
      });
      if (!res.ok) {
        const payload = await res.json().catch(() => ({}));
        setErrorMsg(payload.error || "Could not save preference.");
        return;
      }
      setStatusMsg(message);
      triggerStudentRefresh();
      router.refresh();
      window.setTimeout(() => setStatusMsg(""), 2000);
    } catch {
      setErrorMsg("Network error while saving preference. Please try again.");
    } finally {
      setSaving(false);
    }
  }

  const levelInfo = getLevelFromXp(data.profile.xpPoints);
  const initials = (firstName.trim()[0] || "M").toUpperCase();

  return (
    <AppShell
      activeRoute="profile"
      profile={data.profile}
      courses={data.courses}
      folders={data.folders}
      documents={data.documents}
      videos={data.videos}
      activities={data.activities}
      chatSessions={data.chatSessions}
    >
      <div className="mx-auto max-w-[920px] space-y-5 pb-10 sm:space-y-6">
        {/* Page Header */}
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="m-0 text-[11.5px] font-semibold tracking-[0.1em] text-teal uppercase">
              Settings &amp; Account
            </p>
            <h1 className="m-0 mt-1 font-serif text-[28px] leading-tight font-medium text-ink sm:text-[32px]">
              Settings
            </h1>
          </div>
          <SignOutButton className="inline-flex h-9 cursor-pointer items-center rounded-full border border-hairline bg-card px-4 text-[13px] font-medium text-ink hover:bg-alert">
            Sign Out
          </SignOutButton>
        </div>

        {/* Scrollable Pill Tab Bar (no broken wrapping on mobile) */}
        <div className="-mx-1 overflow-x-auto px-1 pb-1">
          <div className="flex min-w-max items-center gap-1 rounded-2xl border border-hairline bg-card p-1.5">
            {SETTINGS_TABS.map((t) => {
              const isActive = activeTab === t.id;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => {
                    setStatusMsg("");
                    setErrorMsg("");
                    setActiveTab(t.id);
                  }}
                  className={`shrink-0 cursor-pointer rounded-full px-3.5 py-2 text-[12.5px] font-medium whitespace-nowrap transition sm:px-4 ${
                    isActive
                      ? "bg-[#141414] font-semibold text-white shadow-xs"
                      : "text-ink-muted hover:bg-paper hover:text-ink"
                  }`}
                >
                  {t.label}
                </button>
              );
            })}
          </div>
        </div>

        {statusMsg ? (
          <p role="status" className="m-0 rounded-xl border border-teal/30 bg-mist px-4 py-3 text-[13px] font-medium text-ink">
            {statusMsg}
          </p>
        ) : null}
        {errorMsg ? (
          <p role="alert" className="m-0 rounded-xl border border-red-300 bg-alert px-4 py-3 text-[13px] font-medium text-ink">
            {errorMsg}
          </p>
        ) : null}

        {activeTab === "settings" ? (
          <Card>
            <form onSubmit={saveProfile} className="space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-4 border-b border-hairline pb-5">
                <div className="flex min-w-0 items-center gap-3.5">
                  <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-mist font-serif text-[24px] font-semibold text-teal">
                    {initials}
                  </div>
                  <div className="min-w-0">
                    <p className="m-0 truncate font-serif text-[19px] font-medium text-ink">
                      {[firstName, lastName].filter(Boolean).join(" ") || "Student"}
                    </p>
                    <p className="m-0 truncate text-[12px] text-ink-muted">
                      {data.profile.email} · @{username}
                    </p>
                  </div>
                </div>
                <Link
                  href="/reset"
                  className="inline-flex h-9 items-center rounded-full border border-hairline bg-paper px-3.5 text-[12px] font-medium text-ink no-underline hover:bg-mist"
                >
                  Update Password
                </Link>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label htmlFor="set-first" className="mb-1.5 block text-[12.5px] font-semibold text-ink">
                    First Name
                  </label>
                  <input
                    id="set-first"
                    type="text"
                    required
                    value={firstName}
                    onChange={(e) => setFirstName(e.target.value)}
                    className="h-11 w-full rounded-xl border border-hairline bg-paper px-3.5 text-[13.5px] text-ink focus:border-teal focus:outline-none"
                  />
                </div>
                <div>
                  <label htmlFor="set-last" className="mb-1.5 block text-[12.5px] font-semibold text-ink">
                    Last Name
                  </label>
                  <input
                    id="set-last"
                    type="text"
                    value={lastName}
                    onChange={(e) => setLastName(e.target.value)}
                    className="h-11 w-full rounded-xl border border-hairline bg-paper px-3.5 text-[13.5px] text-ink focus:border-teal focus:outline-none"
                  />
                </div>
                <div>
                  <label htmlFor="set-username" className="mb-1.5 block text-[12.5px] font-semibold text-ink">
                    Your Username
                  </label>
                  <input
                    id="set-username"
                    type="text"
                    required
                    value={username}
                    onChange={(e) => setUsername(e.target.value.toLowerCase().replace(/[^a-z0-9._]/g, ""))}
                    className="h-11 w-full rounded-xl border border-hairline bg-paper px-3.5 text-[13.5px] text-ink focus:border-teal focus:outline-none"
                  />
                </div>
                <div>
                  <label htmlFor="set-student" className="mb-1.5 block text-[12.5px] font-semibold text-ink">
                    Student ID
                  </label>
                  <input
                    id="set-student"
                    type="text"
                    required
                    value={studentCode}
                    onChange={(e) => setStudentCode(e.target.value)}
                    className="h-11 w-full rounded-xl border border-hairline bg-paper px-3.5 text-[13.5px] text-ink focus:border-teal focus:outline-none"
                  />
                </div>
                <div>
                  <span className="mb-1.5 block text-[12.5px] font-semibold text-ink">Language</span>
                  <CustomSelect
                    ariaLabel="Profile Language"
                    variant="paper"
                    buttonClassName="h-11 text-[13.5px]"
                    value={language}
                    onChange={(val) => setLanguage(val)}
                    options={LANGUAGES.map((l) => ({ value: l, label: l }))}
                  />
                </div>
                <div>
                  <span className="mb-1.5 block text-[12.5px] font-semibold text-ink">Role / Purpose</span>
                  <CustomSelect
                    ariaLabel="Role or Purpose"
                    variant="paper"
                    buttonClassName="h-11 text-[13.5px]"
                    value={purpose}
                    onChange={(val) => setPurpose(val)}
                    options={PURPOSES.map((p) => ({ value: p, label: p }))}
                  />
                </div>
              </div>

              <div>
                <label htmlFor="set-secondary" className="mb-1.5 block text-[12.5px] font-semibold text-ink">
                  Secondary Gmail (optional)
                </label>
                <input
                  id="set-secondary"
                  type="email"
                  value={secondaryEmail}
                  onChange={(e) => setSecondaryEmail(e.target.value)}
                  placeholder="Optional backup Gmail"
                  className="h-11 w-full rounded-xl border border-hairline bg-paper px-3.5 text-[13.5px] text-ink focus:border-teal focus:outline-none"
                />
              </div>

              <div className="flex justify-end border-t border-hairline pt-4">
                <button
                  type="submit"
                  disabled={saving}
                  className="inline-flex h-11 w-full cursor-pointer items-center justify-center rounded-full bg-teal px-6 text-[13.5px] font-semibold text-on disabled:opacity-60 sm:w-auto"
                >
                  {saving ? "Saving..." : "Save Changes"}
                </button>
              </div>
            </form>
          </Card>
        ) : null}

        {activeTab === "personalization" ? (
          <div className="space-y-4">
            <Card>
              <TabTitle
                eyebrow="Personalization"
                title="Study focus & language"
                desc="Tell Finn what you are studying for and which language to use."
              />
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <span className="mb-1.5 block text-[12.5px] font-semibold text-ink">
                    What are you studying for?
                  </span>
                  <CustomSelect
                    ariaLabel="Study purpose"
                    variant="paper"
                    buttonClassName="h-11 text-[13.5px]"
                    value={purpose}
                    onChange={(val) => setPurpose(val)}
                    options={PURPOSES.map((p) => ({ value: p, label: p }))}
                  />
                </div>
                <div>
                  <span className="mb-1.5 block text-[12.5px] font-semibold text-ink">
                    Preferred language
                  </span>
                  <CustomSelect
                    ariaLabel="Preferred language"
                    variant="paper"
                    buttonClassName="h-11 text-[13.5px]"
                    value={language}
                    onChange={(val) => setLanguage(val)}
                    options={LANGUAGES.map((l) => ({ value: l, label: l }))}
                  />
                </div>
              </div>
              <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
                <p className="m-0 text-[12px] text-ink-muted">
                  Current focus: <span className="font-semibold text-ink">{purpose}</span> ·{" "}
                  {language}
                </p>
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => void saveQuickField({ purpose, language }, "Updated study preferences.")}
                  className="inline-flex h-10 w-full cursor-pointer items-center justify-center rounded-full border border-hairline bg-paper px-5 text-[12.5px] font-semibold text-ink hover:bg-mist disabled:opacity-60 sm:w-auto"
                >
                  Save Preferences
                </button>
              </div>
            </Card>

            <Card>
              <TabTitle
                eyebrow="Tutor style"
                title="Chat with Finn — Custom Instructions"
                desc="Customize how Finn responds, structures explanations, and formats Python / C++ code."
              />
              <textarea
                rows={5}
                value={trainingNotes}
                onChange={(e) => setTrainingNotes(e.target.value)}
                placeholder="e.g. Explain simply without clutter, isolate code in dark code blocks, highlight formulas..."
                className="w-full rounded-xl border border-hairline bg-paper p-3.5 text-[13.5px] leading-relaxed text-ink focus:border-teal focus:outline-none"
              />
              <div className="mt-3 flex justify-end">
                <button
                  type="button"
                  disabled={saving}
                  onClick={() =>
                    void saveQuickField({ neonTrainingNotes: trainingNotes }, "Updated Finn personalization.")
                  }
                  className="inline-flex h-10 w-full cursor-pointer items-center justify-center rounded-full bg-teal px-5 text-[12.5px] font-semibold text-on disabled:opacity-60 sm:w-auto"
                >
                  Save Instructions
                </button>
              </div>
            </Card>
          </div>
        ) : null}

        {activeTab === "leaderboard" ? (
          <div className="space-y-4">
            <Card>
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div>
                  <p className="m-0 text-[11.5px] font-semibold tracking-[0.1em] text-teal uppercase">
                    Level {levelInfo.level} · {levelInfo.title}
                  </p>
                  <h2 className="m-0 mt-1 font-serif text-[22px] font-medium tabular-nums text-ink">
                    {data.profile.xpPoints} XP · {data.profile.daysHere}-Day Consistency
                  </h2>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {data.profile.badges.length === 0 ? (
                    <span className="rounded-full border border-hairline bg-paper px-3 py-1 text-[11.5px] text-ink-muted">
                      Upload a file or play IQ games to unlock your first badge
                    </span>
                  ) : (
                    data.profile.badges.map((badge) => (
                      <span
                        key={badge}
                        className="rounded-full bg-mist px-3 py-1 text-[11.5px] font-semibold text-teal"
                      >
                        {badge}
                      </span>
                    ))
                  )}
                </div>
              </div>
              <div className="mt-4">
                <div className="mb-1.5 flex items-center justify-between text-[12px] font-medium text-ink-muted">
                  <span>Level progress</span>
                  <span className="tabular-nums">{levelInfo.progressPct}%</span>
                </div>
                <div className="h-2.5 overflow-hidden rounded-full bg-paper">
                  <div
                    className="h-full rounded-full bg-[#141414]"
                    style={{ width: `${levelInfo.progressPct}%` }}
                  />
                </div>
              </div>
            </Card>

            {lastWinner ? (
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#EAD9A8] bg-[#FEF8E2] px-5 py-4 text-[#141414]">
                <div className="min-w-0">
                  <p className="m-0 text-[10.5px] font-bold tracking-wider text-[#9E7812] uppercase">
                    Last Week&apos;s Winner ({lastWinner.week_key})
                  </p>
                  <p className="m-0 mt-0.5 truncate text-[16px] font-semibold">
                    {lastWinner.winner_name}{" "}
                    <span className="text-[12px] font-medium text-[#7A6A3A]">
                      @{lastWinner.winner_username}
                    </span>
                  </p>
                </div>
                <div className="text-[12.5px] font-semibold tabular-nums">
                  {lastWinner.winner_xp} XP · {lastWinner.tests_passed} tests passed
                </div>
              </div>
            ) : null}

            <Card>
              <div className="mb-3 flex items-center justify-between gap-2">
                <h3 className="m-0 font-serif text-[19px] font-medium text-ink">
                  Current Week Leaderboard
                </h3>
                <Link
                  href="/leaderboard"
                  className="inline-flex h-8 shrink-0 items-center rounded-full border border-hairline bg-paper px-3 text-[12px] font-semibold text-ink no-underline hover:bg-mist"
                >
                  Full Boards →
                </Link>
              </div>
              {loadingLeaders ? (
                <p className="m-0 py-4 text-[13px] text-ink-muted">Loading rankings...</p>
              ) : leadersError ? (
                <p role="alert" className="m-0 rounded-xl border border-red-300 bg-alert px-4 py-3 text-[13px] font-medium text-ink">
                  {leadersError}
                </p>
              ) : leaders.length === 0 ? (
                <p className="m-0 py-4 text-[13px] text-ink-muted">
                  Complete a quiz to take #1 on this week&apos;s leaderboard!
                </p>
              ) : (
                <div className="space-y-2">
                  {leaders.map((row, idx) => {
                    const isMe = row.id === data.profile.id;
                    const rowLvl = getLevelFromXp(row.xp_points);
                    return (
                      <div
                        key={row.id}
                        className={`flex items-center justify-between gap-3 rounded-xl border px-3.5 py-3 ${
                          isMe ? "border-[#E8CF6A] bg-[#FCF08E]/35" : "border-hairline bg-paper"
                        }`}
                      >
                        <div className="flex min-w-0 items-center gap-3">
                          <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-card text-[12px] font-bold tabular-nums text-teal">
                            {idx + 1}
                          </span>
                          <div className="min-w-0">
                            <p className="m-0 truncate text-[13.5px] font-semibold text-ink">
                              {row.first_name} {isMe ? "(You)" : ""}
                            </p>
                            <p className="m-0 truncate text-[11.5px] text-ink-muted">
                              @{row.username} · Lv.{rowLvl.level} · {row.tests_passed ?? 0} tests passed
                            </p>
                          </div>
                        </div>
                        <div className="shrink-0 text-right">
                          <p className="m-0 text-[13px] font-semibold tabular-nums text-ink">
                            {row.weekly_xp ?? row.xp_points ?? 0} XP
                          </p>
                          <p className="m-0 text-[11px] tabular-nums text-ink-muted">
                            {row.streak_count ?? 0}d streak
                          </p>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </Card>
          </div>
        ) : null}

        {activeTab === "usage" ? (
          <Card>
            <TabTitle
              eyebrow="Usage"
              title="Your workspace usage"
              desc="A quick snapshot of everything saved inside your Study Loop account."
            />
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              {[
                { label: "Study Sets", value: data.courses.length, tint: "bg-[#FCF08E]" },
                { label: "Saved Files", value: data.documents.length, tint: "bg-[#BFEEF7]" },
                { label: "Saved Chats", value: data.chatSessions.length, tint: "bg-[#EFD9FB]" },
                { label: "Daily Finn Quota", value: "50 / day", tint: "bg-[#DFF8C8]" },
              ].map((stat) => (
                <div key={stat.label} className="rounded-2xl border border-hairline bg-paper p-4">
                  <span className={`inline-block h-2.5 w-8 rounded-full ${stat.tint}`} />
                  <p className="m-0 mt-3 text-[11.5px] font-medium text-ink-muted">{stat.label}</p>
                  <p className="m-0 mt-0.5 text-[24px] leading-none font-semibold tabular-nums text-ink">
                    {stat.value}
                  </p>
                </div>
              ))}
            </div>
          </Card>
        ) : null}

        {activeTab === "subscription" ? (
          <Card>
            <TabTitle
              eyebrow="Subscription"
              title={`Current plan: ${data.profile.planTier === "plus" ? "Plus" : "Free"}`}
              desc="Everything included in your Study Loop workspace right now."
            />
            <div className="grid gap-3 sm:grid-cols-2">
              {[
                { label: "Study Sets & Folders", tint: "bg-[#FCF08E]" },
                { label: "Documents Drive & PDF Viewer", tint: "bg-[#BFEEF7]" },
                { label: "Python & C++ Code Help", tint: "bg-[#EFD9FB]" },
                { label: "Flashcards, Quizzes & IQ Games", tint: "bg-[#DFF8C8]" },
                { label: "Tutor Me (Finn AI)", tint: "bg-[#FCF08E]" },
                { label: "Student Messages & Leaderboards", tint: "bg-[#BFEEF7]" },
              ].map((item) => (
                <div
                  key={item.label}
                  className="flex items-center gap-3 rounded-xl border border-hairline bg-paper px-4 py-3"
                >
                  <span className={`h-2.5 w-2.5 shrink-0 rounded-full ${item.tint}`} />
                  <span className="text-[13px] font-medium text-ink">{item.label}</span>
                </div>
              ))}
            </div>
            <p className="m-0 mt-4 text-[12.5px] text-ink-muted">
              Want to change your plan? Use the <span className="font-semibold text-ink">Upgrade</span>{" "}
              button in the top bar to compare plans.
            </p>
          </Card>
        ) : null}

        {activeTab === "privacy" ? (
          <Card>
            <TabTitle
              eyebrow="Privacy & Data"
              title="Privacy controls"
              desc="Control what other students can see and clear saved AI chats."
            />
            <div className="flex flex-col gap-3 rounded-2xl border border-hairline bg-paper p-4 sm:flex-row sm:items-center sm:justify-between">
              <div className="min-w-0">
                <p className="m-0 text-[13.5px] font-semibold text-ink">
                  Show me on Study Loop Leaderboard
                </p>
                <p className="m-0 mt-0.5 text-[12px] leading-relaxed text-ink-muted">
                  Displays only your first name, @handle, XP, and level — never your email.
                </p>
              </div>
              <ToggleSwitch
                label="Show me on Study Loop Leaderboard"
                checked={showOnLeaderboard}
                onChange={(next) => {
                  setShowOnLeaderboard(next);
                  void saveQuickField(
                    { showOnLeaderboard: next },
                    next ? "Visible on Leaderboard." : "Hidden from Leaderboard.",
                  );
                }}
              />
            </div>

            <div className="mt-4 flex flex-col gap-3 rounded-2xl border border-hairline bg-paper p-4 sm:flex-row sm:items-center sm:justify-between">
              <div className="min-w-0">
                <p className="m-0 text-[13.5px] font-semibold text-ink">Saved Finn chat history</p>
                <p className="m-0 mt-0.5 text-[12px] text-ink-muted">
                  Remove all saved Tutor Me conversations from your account.
                </p>
              </div>
              <button
                type="button"
                disabled={saving}
                onClick={() =>
                  void saveQuickField({ clearAllChats: true }, "Cleared all saved Finn chat sessions.")
                }
                className="h-10 shrink-0 cursor-pointer rounded-full border border-red-300 bg-alert px-4 text-[12.5px] font-semibold text-red-800 hover:opacity-90 disabled:opacity-60"
              >
                Clear Chat History
              </button>
            </div>

            <div className="mt-4 flex flex-wrap items-center gap-2">
              <Link
                href="/privacy"
                className="inline-flex h-9 items-center rounded-full border border-hairline bg-card px-3.5 text-[12px] font-medium text-ink no-underline hover:bg-mist"
              >
                Privacy Policy
              </Link>
              <Link
                href="/cookies"
                className="inline-flex h-9 items-center rounded-full border border-hairline bg-card px-3.5 text-[12px] font-medium text-ink no-underline hover:bg-mist"
              >
                Cookie Policy
              </Link>
            </div>
          </Card>
        ) : null}

        {activeTab === "terms" ? (
          <Card>
            <TabTitle
              eyebrow="Terms"
              title="Terms of Use"
              desc="The simple rules for using Study Loop safely and fairly."
            />
            <div className="space-y-3">
              {[
                {
                  title: "Your materials stay yours",
                  body: "Files, notes, quizzes, and chats you upload belong to you. Study Loop only uses them to power your own study tools.",
                },
                {
                  title: "Use your own account",
                  body: "Keep your login details private and use one account per student so streaks, XP, and leaderboard ranks stay fair.",
                },
                {
                  title: "Be respectful",
                  body: "Messages, leaderboards, and study communities are for learning. Do not post harmful or misleading content.",
                },
                {
                  title: "AI answers can be wrong",
                  body: "Tutor Me uses your notes first, but always double-check important facts and exam answers against your course material.",
                },
              ].map((item) => (
                <div key={item.title} className="rounded-2xl border border-hairline bg-paper p-4">
                  <h3 className="m-0 text-[14px] font-semibold text-ink">{item.title}</h3>
                  <p className="m-0 mt-1 text-[13px] leading-relaxed text-ink-muted">{item.body}</p>
                </div>
              ))}
            </div>
            <div className="mt-4 flex flex-wrap items-center gap-2">
              <Link
                href="/privacy"
                className="inline-flex h-9 items-center rounded-full border border-hairline bg-card px-3.5 text-[12px] font-medium text-ink no-underline hover:bg-mist"
              >
                Read Privacy Policy
              </Link>
              <Link
                href="/cookies"
                className="inline-flex h-9 items-center rounded-full border border-hairline bg-card px-3.5 text-[12px] font-medium text-ink no-underline hover:bg-mist"
              >
                Read Cookie Policy
              </Link>
            </div>
          </Card>
        ) : null}

        {activeTab === "support" ? (
          <div className="space-y-4">
            <Card>
              <TabTitle
                eyebrow="Support"
                title="Help & shortcuts"
                desc="Quick ways to move around Study Loop faster."
              />
              <div className="grid gap-3 sm:grid-cols-2">
                <div className="rounded-2xl border border-hairline bg-paper p-4">
                  <p className="m-0 text-[13.5px] font-semibold text-ink">Spotlight Search</p>
                  <p className="m-0 mt-1 text-[12.5px] leading-relaxed text-ink-muted">
                    Press{" "}
                    <kbd className="rounded-md border border-hairline bg-card px-1.5 py-0.5 text-[11px] font-semibold text-ink">
                      Ctrl+K
                    </kbd>{" "}
                    anywhere to jump to study sets, files, or tools.
                  </p>
                </div>
                <div className="rounded-2xl border border-hairline bg-paper p-4">
                  <p className="m-0 text-[13.5px] font-semibold text-ink">Tutor Me commands</p>
                  <p className="m-0 mt-1 text-[12.5px] leading-relaxed text-ink-muted">
                    Type{" "}
                    <kbd className="rounded-md border border-hairline bg-card px-1.5 py-0.5 text-[11px] font-semibold text-ink">
                      /folder
                    </kbd>{" "}
                    or{" "}
                    <kbd className="rounded-md border border-hairline bg-card px-1.5 py-0.5 text-[11px] font-semibold text-ink">
                      /file
                    </kbd>{" "}
                    inside Finn AI to organize materials.
                  </p>
                </div>
              </div>
              <div className="mt-4 flex flex-wrap items-center gap-2">
                <Link
                  href="/dashboard"
                  className="inline-flex h-9 items-center rounded-full border border-hairline bg-card px-3.5 text-[12px] font-medium text-ink no-underline hover:bg-mist"
                >
                  Back to Dashboard
                </Link>
                <Link
                  href="/privacy"
                  className="inline-flex h-9 items-center rounded-full border border-hairline bg-card px-3.5 text-[12px] font-medium text-ink no-underline hover:bg-mist"
                >
                  Privacy Policy
                </Link>
                <Link
                  href="/cookies"
                  className="inline-flex h-9 items-center rounded-full border border-hairline bg-card px-3.5 text-[12px] font-medium text-ink no-underline hover:bg-mist"
                >
                  Cookie Policy
                </Link>
              </div>
            </Card>
          </div>
        ) : null}
      </div>
    </AppShell>
  );
}
