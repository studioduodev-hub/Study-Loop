import Link from "@/lib/navigation";
import { useMemo, useState } from "react";
import { AppShell } from "@/components/layout/app-shell";
import { getLevelFromXp } from "@/lib/student/activity";

const XP_ACTIVITIES = [
  { title: "Tutor Me Chat", xp: "+10 XP", cap: "Up to 150 XP/day", href: "/neno", tint: "bg-[#EFD9FB]" },
  { title: "Edit Study Notes", xp: "+10 XP", cap: "Up to 200 XP/day", href: "/documents", tint: "bg-[#FCF08E]" },
  { title: "Flashcard Review", xp: "+15 XP", cap: "Up to 250 XP/day", href: "/flashcards", tint: "bg-[#DFF8C8]" },
  { title: "Complete a Quiz", xp: "+25 XP", cap: "Up to 300 XP/day", href: "/quizzes", tint: "bg-[#BFEEF7]" },
  { title: "Pass Practice Test", xp: "+40 XP", cap: "Up to 400 XP/day", href: "/quizzes?mode=practice", tint: "bg-[#FCF08E]" },
  { title: "Record Live Lecture", xp: "+20 XP", cap: "Up to 200 XP/day", href: "/lectures", tint: "bg-[#EFD9FB]" },
  { title: "Play Arcade / Chess", xp: "+15 XP", cap: "Up to 150 XP/day", href: "/games", tint: "bg-[#DFF8C8]" },
  { title: "Create Explainer Slides", xp: "+10 XP", cap: "Up to 150 XP/day", href: "/videos", tint: "bg-[#BFEEF7]" },
];

export function YourProfilePage({ data }) {
  const [activeTab, setActiveTab] = useState("level-up");
  const levelInfo = getLevelFromXp(data.profile.xpPoints ?? 0);
  const xpInLevel = (data.profile.xpPoints ?? 0) % 100;
  const initialLetter = (data.profile.firstName?.trim()?.[0] || "M").toUpperCase();

  const dailyObjectives = useMemo(() => {
    const acts = data.activities ?? [];
    return [
      { label: "Complete a Quiz or Test", current: Math.min(1, (data.quizResults ?? []).length), target: 1 },
      { label: "Edit a Note or Document", current: Math.min(4, acts.filter((a) => a.actionType === "doc_edit").length), target: 4 },
      { label: "Chat with Tutor Me", current: Math.min(7, (data.chatSessions ?? []).length), target: 7 },
    ];
  }, [data.activities, data.quizResults, data.chatSessions]);

  return (
    <AppShell
      activeRoute="your-profile"
      profile={data.profile}
      courses={data.courses}
      folders={data.folders}
      documents={data.documents}
      videos={data.videos}
      activities={data.activities}
      chatSessions={data.chatSessions}
    >
      <div className="mx-auto max-w-[980px] space-y-6 pb-10">
        {/* Clean Top Navigation */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <Link
            href="/dashboard"
            className="inline-flex h-9 items-center rounded-full border border-hairline bg-card px-4 text-[12.5px] font-semibold text-ink no-underline hover:bg-mist"
          >
            ← Back to Home
          </Link>
          <div className="flex items-center gap-2">
            <Link
              href="/leaderboard"
              className="inline-flex h-9 items-center rounded-full border border-hairline bg-card px-4 text-[12.5px] font-semibold text-ink no-underline hover:bg-mist"
            >
              Leaderboards
            </Link>
            <Link
              href="/profile"
              className="inline-flex h-9 items-center rounded-full bg-[#141414] px-4 text-[12.5px] font-semibold text-white no-underline hover:opacity-90"
            >
              Settings
            </Link>
          </div>
        </div>

        {/* Clean Profile Summary + Daily Objectives */}
        <div className="grid gap-5 lg:grid-cols-[1.25fr_1fr]">
          <section className="flex flex-col justify-between rounded-2xl border border-hairline bg-card p-6">
            <div className="flex flex-wrap items-center gap-4">
              <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-full border border-black/10 bg-[#FCF08E] font-serif text-[26px] font-semibold text-[#141414]">
                {initialLetter}
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <h1 className="m-0 font-serif text-[24px] font-semibold tracking-[-0.02em] text-ink sm:text-[28px]">
                    {data.profile.fullName}
                  </h1>
                  <span className="rounded-full bg-[#141414] px-2.5 py-0.5 text-[11px] font-semibold text-white">
                    Level {levelInfo.level}
                  </span>
                </div>
                <p className="mt-0.5 mb-0 font-mono text-[12.5px] text-teal">
                  /@{data.profile.username} · {levelInfo.title}
                </p>
              </div>
            </div>

            {/* XP Progress */}
            <div className="mt-5 space-y-1.5">
              <div className="flex items-center justify-between text-[12px] font-semibold text-ink">
                <span>Level {levelInfo.level} Progress</span>
                <span className="font-mono">{xpInLevel} / 100 XP</span>
              </div>
              <div className="h-2 w-full overflow-hidden rounded-full bg-paper">
                <div
                  className="h-full rounded-full bg-[#141414] transition-all duration-300"
                  style={{ width: `${xpInLevel}%` }}
                />
              </div>
            </div>

            {/* Stats Pills */}
            <div className="mt-5 flex flex-wrap items-center gap-2 border-t border-hairline pt-4">
              <span className="rounded-full bg-[#FCF08E] px-3 py-1 text-[12px] font-semibold text-[#141414]">
                🔥 {data.profile.daysHere ?? 0} Day Streak
              </span>
              <span className="rounded-full bg-[#EFD9FB] px-3 py-1 text-[12px] font-semibold text-[#141414]">
                ✨ {data.profile.xpPoints ?? 0} Total XP
              </span>
              <span className="rounded-full bg-[#DFF8C8] px-3 py-1 text-[12px] font-semibold text-[#141414]">
                📚 {data.courses.length} Study Sets
              </span>
            </div>
          </section>

          <section className="rounded-2xl border border-hairline bg-card p-6">
            <div className="flex items-center justify-between gap-2">
              <h2 className="m-0 font-serif text-[20px] font-semibold text-ink">Daily Objectives</h2>
              <span className="rounded-full bg-[#DFF8C8] px-2.5 py-0.5 text-[11px] font-semibold text-[#141414]">
                Resets Daily
              </span>
            </div>
            <div className="mt-4 space-y-4">
              {dailyObjectives.map((obj) => {
                const pct = Math.min(100, Math.round((obj.current / obj.target) * 100));
                return (
                  <div key={obj.label}>
                    <div className="mb-1 flex items-center justify-between text-[13px] font-medium text-ink">
                      <span>{obj.label}</span>
                      <span className="font-mono text-[12px] text-ink-muted">
                        {obj.current} / {obj.target}
                      </span>
                    </div>
                    <div className="h-2 w-full overflow-hidden rounded-full bg-paper">
                      <div
                        className="h-full rounded-full bg-[#141414] transition-all duration-300"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        </div>

        {/* Clean Tabs: How to Level Up | Leaderboards */}
        <section className="space-y-4">
          <div className="flex items-center gap-6 border-b border-hairline">
            <button
              type="button"
              onClick={() => setActiveTab("level-up")}
              className={`cursor-pointer border-b-2 pb-2.5 text-[13.5px] font-semibold transition-colors ${
                activeTab === "level-up"
                  ? "border-ink text-ink"
                  : "border-transparent text-ink-muted hover:text-ink"
              }`}
            >
              How to Level Up
            </button>
            <button
              type="button"
              onClick={() => setActiveTab("leaderboards")}
              className={`cursor-pointer border-b-2 pb-2.5 text-[13.5px] font-semibold transition-colors ${
                activeTab === "leaderboards"
                  ? "border-ink text-ink"
                  : "border-transparent text-ink-muted hover:text-ink"
              }`}
            >
              Leaderboards
            </button>
          </div>

          {activeTab === "level-up" ? (
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              {XP_ACTIVITIES.map((item) => (
                <Link
                  key={item.title}
                  href={item.href}
                  className="group flex flex-col justify-between rounded-xl border border-hairline bg-card p-4 no-underline transition-all hover:-translate-y-0.5 hover:border-ink/25 hover:shadow-xs"
                >
                  <div>
                    <span className={`inline-block rounded-full px-2.5 py-0.5 text-[11px] font-bold text-[#141414] ${item.tint}`}>
                      {item.xp}
                    </span>
                    <h3 className="mt-2.5 mb-0.5 text-[14.5px] font-semibold text-ink group-hover:underline">
                      {item.title}
                    </h3>
                    <p className="m-0 text-[11.5px] text-ink-muted">{item.cap}</p>
                  </div>
                  <span className="mt-3 text-[12px] font-semibold text-teal">Start →</span>
                </Link>
              ))}
            </div>
          ) : (
            <div className="grid gap-3.5 sm:grid-cols-3">
              {[
                { title: "Current Streak Leaderboard", desc: "Longest daily study streaks right now.", href: "/leaderboard?tab=streak", tint: "bg-[#FCF08E]" },
                { title: "Level Leaderboard", desc: "Total XP and student levels across Study Loop.", href: "/leaderboard?tab=level", tint: "bg-[#BFEEF7]" },
                { title: "Streak Hall of Fame", desc: "Weekly champions and top quiz performers.", href: "/leaderboard?tab=records", tint: "bg-[#EFD9FB]" },
              ].map((card) => (
                <Link
                  key={card.title}
                  href={card.href}
                  className="flex flex-col justify-between rounded-xl border border-hairline bg-card p-5 no-underline transition-all hover:-translate-y-0.5 hover:shadow-xs"
                >
                  <div>
                    <span className={`inline-block rounded-full px-2.5 py-0.5 text-[11px] font-semibold text-[#141414] ${card.tint}`}>
                      Rankings
                    </span>
                    <h3 className="mt-3 mb-1 text-[16px] font-semibold text-ink">{card.title}</h3>
                    <p className="m-0 text-[12.5px] text-ink-muted">{card.desc}</p>
                  </div>
                  <span className="mt-4 text-[12px] font-semibold text-teal">View Board →</span>
                </Link>
              ))}
            </div>
          )}
        </section>
      </div>
    </AppShell>
  );
}
