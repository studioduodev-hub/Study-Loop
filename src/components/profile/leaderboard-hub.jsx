import Link from "@/lib/navigation";
import { useEffect, useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { AppShell } from "@/components/layout/app-shell";
import { getLevelFromXp } from "@/lib/student/activity";

const BOARD_TABS = [
  {
    id: "streak",
    label: "Current Streak Leaderboard",
    shortLabel: "Streak",
    heading: "Study Streak Leaders",
    subtitle: "Students with the longest active daily study streaks right now.",
    unit: "day streak",
  },
  {
    id: "level",
    label: "Level Leaderboard",
    shortLabel: "Level",
    heading: "Level Leaders",
    subtitle: "Top students ranked by total XP and level progress.",
    unit: "total XP",
  },
  {
    id: "records",
    label: "Streak Hall of Fame",
    shortLabel: "Hall of Fame",
    heading: "Study Streak Records",
    subtitle: "Weekly champions and the most consistent performers.",
    unit: "weekly XP",
  },
];

const PODIUM_STYLES = {
  1: {
    card: "border-[#E8CF6A] bg-gradient-to-b from-[#FFF7D6] to-[#FCF08E]/70",
    medal: "bg-[#141414] text-[#FCF08E]",
    ring: "ring-[#E8CF6A]",
    tag: "bg-[#141414] text-white",
  },
  2: {
    card: "border-[#9FD8E4] bg-gradient-to-b from-[#EAF9FC] to-[#BFEEF7]/70",
    medal: "bg-[#141414] text-[#BFEEF7]",
    ring: "ring-[#9FD8E4]",
    tag: "bg-[#141414] text-white",
  },
  3: {
    card: "border-[#D8BEE9] bg-gradient-to-b from-[#F8EFFD] to-[#EFD9FB]/70",
    medal: "bg-[#141414] text-[#EFD9FB]",
    ring: "ring-[#D8BEE9]",
    tag: "bg-[#141414] text-white",
  },
};

function CrownIcon({ size = 16, className = "" }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className={className}>
      <path d="M3 7l4.5 5L12 5l4.5 7L21 7l-2 11H5L3 7z" />
    </svg>
  );
}

function FlameIcon({ size = 14, className = "" }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className={className}>
      <path d="M12 3c1.5 3.5 5 5.5 5 9.5A5 5 0 0 1 7 12.5C7 9.5 9 8 10 6c.5 1.5 1 2 2 3 .5-2 .5-4 0-6z" />
    </svg>
  );
}

function StatValue({ row, tab }) {
  const lvl = getLevelFromXp(row.xp_points ?? 0);
  if (tab === "streak") {
    return (
      <span className="inline-flex items-center gap-1.5 font-semibold tabular-nums text-ink">
        <FlameIcon className="text-[#D8752B]" />
        {row.streak_count ?? 0}
        <span className="text-[12px] font-medium text-ink-muted">days</span>
      </span>
    );
  }
  if (tab === "level") {
    return (
      <span className="inline-flex items-baseline gap-1.5 font-semibold tabular-nums text-ink">
        <span>Lv.{lvl.level}</span>
        <span className="text-[12px] font-medium text-ink-muted">{row.xp_points ?? 0} XP</span>
      </span>
    );
  }
  return (
    <span className="inline-flex items-baseline gap-1.5 font-semibold tabular-nums text-ink">
      <span>{row.weekly_xp ?? row.xp_points ?? 0}</span>
      <span className="text-[12px] font-medium text-ink-muted">weekly XP</span>
    </span>
  );
}

export function LeaderboardHub({ data }) {
  const [searchParams, setSearchParams] = useSearchParams();
  const initialTab = searchParams.get("tab") || "streak";
  const [tab, setTab] = useState(
    BOARD_TABS.some((t) => t.id === initialTab) ? initialTab : "streak",
  );
  const [leaders, setLeaders] = useState([]);
  const [lastWinner, setLastWinner] = useState(data.weeklyHallOfFame?.[0] || null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");

  useEffect(() => {
    let active = true;
    async function load() {
      setLoading(true);
      setLoadError("");
      try {
        const res = await fetch("/api/leaderboard", { cache: "no-store" });
        if (!res.ok || !active) {
          if (active && !res.ok) setLoadError("Could not load the leaderboard right now.");
          return;
        }
        const body = await res.json();
        setLeaders(body.leaders ?? []);
        if (body.lastWinner) setLastWinner(body.lastWinner);
      } catch {
        if (active) setLoadError("Network error while loading the leaderboard.");
      } finally {
        if (active) setLoading(false);
      }
    }
    void load();
    return () => {
      active = false;
    };
  }, []);

  const sorted = useMemo(() => {
    const hasMe = leaders.some((r) => r.id === data.profile.id);
    const base = !hasMe
      ? [
          ...leaders,
          {
            id: data.profile.id,
            first_name: data.profile.firstName || "You",
            username: data.profile.username || "student",
            xp_points: data.profile.xpPoints ?? 0,
            weekly_xp: data.profile.xpPoints ?? 0,
            streak_count: data.profile.daysHere ?? 0,
            tests_passed: (data.quizResults || []).filter((q) => (q.score ?? 0) >= 60).length,
          },
        ]
      : leaders;

    return [...base].sort((a, b) => {
      if (tab === "streak") return (b.streak_count ?? 0) - (a.streak_count ?? 0);
      if (tab === "level") return (b.xp_points ?? 0) - (a.xp_points ?? 0);
      return (b.weekly_xp ?? b.xp_points ?? 0) - (a.weekly_xp ?? a.xp_points ?? 0);
    });
  }, [leaders, data.profile, data.quizResults, tab]);

  const activeMeta = BOARD_TABS.find((t) => t.id === tab) || BOARD_TABS[0];
  const myRank = sorted.findIndex((r) => r.id === data.profile.id) + 1;

  function selectTab(next) {
    setTab(next);
    setSearchParams({ tab: next });
  }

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
      <div className="mx-auto max-w-[1000px] space-y-5 pb-10 sm:space-y-6">
        {/* Breadcrumb */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2 text-[13px]">
            <Link href="/dashboard" className="text-ink-muted no-underline hover:text-ink">
              Home
            </Link>
            <span className="text-ink-subtle">›</span>
            <Link href="/your-profile" className="text-ink-muted no-underline hover:text-ink">
              Your Profile
            </Link>
            <span className="text-ink-subtle">›</span>
            <span className="font-semibold text-ink">Leaderboards</span>
          </div>
          <Link
            href="/your-profile"
            className="inline-flex h-9 items-center rounded-full border border-hairline bg-card px-4 text-[12.5px] font-semibold text-ink no-underline hover:bg-mist"
          >
            ← Back to Profile
          </Link>
        </div>

        {/* Hero Header */}
        <section className="rounded-[26px] border border-hairline bg-card p-5 shadow-xs sm:p-7">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="min-w-0">
              <p className="m-0 text-[11.5px] font-semibold tracking-[0.12em] text-teal uppercase">
                Rankings · Study Loop
              </p>
              <h1 className="m-0 mt-1.5 font-serif text-[28px] leading-[1.1] font-medium tracking-[-0.02em] text-ink sm:text-[36px]">
                {activeMeta.heading}
              </h1>
              <p className="m-0 mt-1.5 max-w-[36rem] text-[13.5px] leading-relaxed text-ink-muted">
                {activeMeta.subtitle}
              </p>
            </div>
            <div className="rounded-2xl border border-hairline bg-paper px-4 py-3">
              <p className="m-0 text-[11px] font-semibold tracking-wider text-ink-subtle uppercase">
                Your Rank
              </p>
              <p className="m-0 mt-0.5 text-[24px] leading-none font-semibold tabular-nums text-ink">
                {loading || sorted.length === 0 ? "—" : `#${myRank}`}
              </p>
            </div>
          </div>

          {/* Segmented Tabs */}
          <div className="mt-5 grid grid-cols-3 gap-1.5 rounded-2xl border border-hairline bg-paper p-1.5 sm:mt-6">
            {BOARD_TABS.map((t) => {
              const isActive = tab === t.id;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => selectTab(t.id)}
                  className={`min-w-0 cursor-pointer rounded-xl px-2 py-2.5 text-center text-[12px] leading-tight font-semibold transition-all sm:px-4 sm:text-[13.5px] ${
                    isActive
                      ? "bg-[#141414] text-white shadow-sm"
                      : "text-ink-muted hover:bg-card hover:text-ink"
                  }`}
                >
                  <span className="sm:hidden">{t.shortLabel}</span>
                  <span className="hidden sm:inline">{t.label}</span>
                </button>
              );
            })}
          </div>
        </section>

        {lastWinner && tab === "records" ? (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-3xl border border-[#EAD9A8] bg-[#FEF8E2] px-5 py-4 text-[#141414]">
            <div className="flex items-center gap-3">
              <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[#141414] text-[#FCF08E]">
                <CrownIcon size={20} />
              </span>
              <div className="min-w-0">
                <p className="m-0 text-[10.5px] font-bold tracking-wider text-[#9E7812] uppercase">
                  Last Week&apos;s Champion ({lastWinner.week_key})
                </p>
                <p className="m-0 mt-0.5 truncate text-[16px] font-semibold">
                  {lastWinner.winner_name}{" "}
                  <span className="text-[12px] font-medium text-[#7A6A3A]">
                    @{lastWinner.winner_username}
                  </span>
                </p>
              </div>
            </div>
            <div className="text-[13px] font-semibold tabular-nums">
              {lastWinner.winner_xp} XP · {lastWinner.tests_passed} tests passed
            </div>
          </div>
        ) : null}

        {loading ? (
          <div className="grid gap-4 sm:grid-cols-3">
            {[0, 1, 2].map((i) => (
              <div key={i} className="h-[196px] rounded-3xl border border-hairline bg-card p-5">
                <div className="animate-skeleton mx-auto h-14 w-14 rounded-full" />
                <div className="animate-skeleton mx-auto mt-4 h-4 w-2/3 rounded-md" />
                <div className="animate-skeleton mx-auto mt-2 h-3 w-1/2 rounded-md" />
              </div>
            ))}
          </div>
        ) : loadError ? (
          <div className="rounded-3xl border border-red-300 bg-alert px-5 py-4 text-[13.5px] font-medium text-ink">
            {loadError}
          </div>
        ) : (
          <>
            {/* Top 3 Podium */}
            {sorted.length > 0 ? (
              <div className="grid gap-3.5 sm:grid-cols-3 sm:items-end sm:pt-3">
                {sorted.slice(0, 3).map((podium) => {
                  const rank = sorted.indexOf(podium) + 1;
                  const style = PODIUM_STYLES[rank] || PODIUM_STYLES[3];
                  const lvl = getLevelFromXp(podium.xp_points ?? 0);
                  const isMe = podium.id === data.profile.id;
                  const orderClass =
                    rank === 1
                      ? "sm:order-2"
                      : rank === 2
                        ? "sm:order-1"
                        : "sm:order-3";
                  return (
                    <div
                      key={podium.id}
                      className={`relative rounded-[26px] border p-5 text-center ${style.card} ${orderClass} ${
                        rank === 1 ? "sm:-translate-y-3 sm:pb-6" : ""
                      }`}
                    >
                      <span
                        className={`absolute top-4 left-4 inline-flex h-8 min-w-8 items-center justify-center rounded-full px-2 text-[12px] font-bold tabular-nums ${style.medal}`}
                      >
                        #{rank}
                      </span>
                      {rank === 1 ? (
                        <span className="absolute top-4 right-4 text-[#9E7812]">
                          <CrownIcon size={20} />
                        </span>
                      ) : null}
                      <div className="mt-3 flex flex-col items-center">
                        <span
                          className={`flex h-14 w-14 items-center justify-center rounded-full border border-black/10 bg-white text-[20px] font-serif font-semibold text-[#141414] ring-4 ${style.ring}`}
                        >
                          {(podium.first_name?.[0] || "S").toUpperCase()}
                        </span>
                        <p className="m-0 mt-3 max-w-full truncate text-[16px] font-semibold text-[#141414]">
                          {podium.first_name} {isMe ? "(You)" : ""}
                        </p>
                        <p className="m-0 mt-0.5 max-w-full truncate text-[12px] text-[#141414]/60">
                          @{podium.username}
                        </p>
                      </div>
                      <div className="mt-4 border-t border-black/10 pt-3">
                        <p className="m-0 text-[22px] leading-none font-semibold tabular-nums text-[#141414]">
                          {tab === "streak"
                            ? podium.streak_count ?? 0
                            : tab === "level"
                              ? podium.xp_points ?? 0
                              : podium.weekly_xp ?? podium.xp_points ?? 0}
                        </p>
                        <p className="m-0 mt-1 text-[11.5px] font-medium text-[#141414]/65">
                          {tab === "streak"
                            ? "days streak"
                            : tab === "level"
                              ? `XP · Level ${lvl.level}`
                              : "weekly XP"}
                        </p>
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : (
              <div className="rounded-3xl border border-dashed border-hairline bg-card p-8 text-center">
                <p className="m-0 font-serif text-[20px] text-ink">No rankings yet</p>
                <p className="mt-1 mb-0 text-[13px] text-ink-muted">
                  Complete a quiz or study session to reach the board.
                </p>
              </div>
            )}

            {/* Ranked Rows */}
            {sorted.length > 3 ? (
              <div className="grid gap-2.5 md:grid-cols-2">
                {sorted.slice(3).map((row, i) => {
                  const rank = i + 4;
                  const isMe = row.id === data.profile.id;
                  return (
                    <div
                      key={row.id}
                      className={`flex items-center justify-between gap-3 rounded-2xl border px-3.5 py-3 sm:px-4 ${
                        isMe
                          ? "border-[#E8CF6A] bg-[#FCF08E]/35"
                          : "border-hairline bg-card"
                      }`}
                    >
                      <div className="flex min-w-0 items-center gap-3">
                        <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-paper text-[12px] font-bold tabular-nums text-ink-muted">
                          {rank}
                        </span>
                        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-black/8 bg-paper font-serif text-[14px] font-semibold text-ink">
                          {(row.first_name?.[0] || "S").toUpperCase()}
                        </span>
                        <div className="min-w-0">
                          <p className="m-0 truncate text-[13.5px] font-semibold text-ink">
                            {row.first_name} {isMe ? "(You)" : ""}
                          </p>
                          <p className="m-0 truncate text-[11.5px] text-ink-muted">
                            @{row.username}
                          </p>
                        </div>
                      </div>
                      <span className="shrink-0 text-right text-[13px]">
                        <StatValue row={row} tab={tab} />
                      </span>
                    </div>
                  );
                })}
              </div>
            ) : null}
          </>
        )}
      </div>
    </AppShell>
  );
}
