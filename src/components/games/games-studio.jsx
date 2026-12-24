import Link from "@/lib/navigation";
import { ChessArena } from "@/components/games/chess-arena";
import { AppShell } from "@/components/layout/app-shell";

export function GamesStudio({ data, initialRoomCode }) {
  return (
    <AppShell
      activeRoute="games"
      profile={data.profile}
      courses={data.courses}
      folders={data.folders}
      documents={data.documents}
      videos={data.videos}
      activities={data.activities}
    >
      <div className="mx-auto max-w-[1040px] space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-hairline bg-card px-4 py-3 text-xs">
          <span className="font-medium text-ink-muted tabular-nums">
            Score: <strong className="text-ink">{data.profile.xpPoints} XP</strong> ·{" "}
            <strong className="text-teal">{data.profile.daysHere}-day streak</strong>
          </span>
          <Link
            href="/profile?tab=leaderboard"
            className="font-medium text-teal no-underline hover:underline"
          >
            View Weekly Podium &amp; Badges →
          </Link>
        </div>

        <div className="rounded-2xl border border-hairline bg-card p-6 sm:p-8">
          <ChessArena
            userId={data.profile.id}
            userUsername={data.profile.username}
            initialRoomCode={initialRoomCode}
          />
        </div>
      </div>
    </AppShell>
  );
}
