import Link from "@/lib/navigation";
import { StudyLoopLogo } from "@/components/home/study-loop-logo";

export function PrivacyPolicyPage() {
  return (
    <div className="min-h-screen bg-paper text-ink">
      <header className="border-b border-hairline bg-paper">
        <div className="mx-auto flex h-16 max-w-[880px] items-center justify-between px-4 sm:px-6">
          <Link href="/" className="shrink-0 rounded-md no-underline">
            <StudyLoopLogo />
          </Link>
          <div className="flex items-center gap-2">
            <Link
              href="/cookies"
              className="rounded-full border border-hairline bg-card px-4 py-1.5 text-[13px] font-medium text-ink no-underline hover:bg-mist"
            >
              Cookie Policy
            </Link>
            <Link
              href="/dashboard"
              className="rounded-full bg-teal px-4 py-1.5 text-[13px] font-medium text-on no-underline hover:opacity-95"
            >
              Open Workspace
            </Link>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-[880px] px-4 py-10 sm:px-6">
        <div className="rounded-3xl border border-hairline bg-card p-6 sm:p-10">
          <p className="m-0 text-[13px] font-medium text-teal">Legal · Study Loop</p>
          <h1 className="mt-1 mb-4 font-serif text-[32px] font-medium leading-[1.15] text-ink">
            Privacy Policy
          </h1>
          <p className="mt-0 text-[15px] leading-[1.65] text-ink-muted">
            Study Loop is designed to keep your study sets, uploaded course notes,
            calendar dates, and student identity private and under your control.
          </p>

          <div className="mt-6 space-y-5 text-[14.5px] leading-[1.65] text-ink">
            <section>
              <h2 className="m-0 font-serif text-[19px] font-medium text-ink">
                1. Information we store
              </h2>
              <p className="mt-1.5 mb-0 text-ink-muted">
                We store your account email, chosen display name, searchable{" "}
                <span className="font-mono">/@handle</span>, preferred language,
                country/holiday tradition, Study Sets, folders, uploaded files,
                calendar events, quizzes, flashcards, and direct study chat messages
                inside your project&apos;s Supabase database and file storage.
              </p>
            </section>

            <section>
              <h2 className="m-0 font-serif text-[19px] font-medium text-ink">
                2. AI Tutor (Tutor Me) &amp; Audio
              </h2>
              <p className="mt-1.5 mb-0 text-ink-muted">
                When you ask Tutor Me a question, generate quizzes/flashcards, write
                C++/Python study code, or capture an area of your study screen, only
                the selected prompt, screenshot crop, and relevant excerpts from your
                active Study Set are sent to the Gemini API to build your answer.
              </p>
            </section>

            <section>
              <h2 className="m-0 font-serif text-[19px] font-medium text-ink">
                3. Your controls &amp; data removal
              </h2>
              <p className="mt-1.5 mb-0 text-ink-muted">
                You can edit your profile fields, clear Tutor Me training notes, rename
                or delete any Study Set or file, or toggle notifications anytime from
                Settings. Deleted materials are removed from your workspace storage.
              </p>
            </section>
          </div>
        </div>
      </main>
    </div>
  );
}

export function CookiesPolicyPage() {
  return (
    <div className="min-h-screen bg-paper text-ink">
      <header className="border-b border-hairline bg-paper">
        <div className="mx-auto flex h-16 max-w-[880px] items-center justify-between px-4 sm:px-6">
          <Link href="/" className="shrink-0 rounded-md no-underline">
            <StudyLoopLogo />
          </Link>
          <div className="flex items-center gap-2">
            <Link
              href="/privacy"
              className="rounded-full border border-hairline bg-card px-4 py-1.5 text-[13px] font-medium text-ink no-underline hover:bg-mist"
            >
              Privacy Policy
            </Link>
            <Link
              href="/dashboard"
              className="rounded-full bg-teal px-4 py-1.5 text-[13px] font-medium text-on no-underline hover:opacity-95"
            >
              Open Workspace
            </Link>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-[880px] px-4 py-10 sm:px-6">
        <div className="rounded-3xl border border-hairline bg-card p-6 sm:p-10">
          <p className="m-0 text-[13px] font-medium text-teal">Legal · Study Loop</p>
          <h1 className="mt-1 mb-4 font-serif text-[32px] font-medium leading-[1.15] text-ink">
            Cookie & Storage Policy
          </h1>
          <p className="mt-0 text-[15px] leading-[1.65] text-ink-muted">
            Study Loop uses strictly essential browser storage to keep you signed in
            and remember your workspace preferences without ad-tracking cookies.
          </p>

          <div className="mt-6 space-y-5 text-[14.5px] leading-[1.65] text-ink">
            <section>
              <h2 className="m-0 font-serif text-[19px] font-medium text-ink">
                1. Essential authentication tokens
              </h2>
              <p className="mt-1.5 mb-0 text-ink-muted">
                Supabase session tokens stay in your browser so your Study Sets,
                Calendar alerts, and Chats remain authenticated across page refreshes.
              </p>
            </section>

            <section>
              <h2 className="m-0 font-serif text-[19px] font-medium text-ink">
                2. Interface & focus preferences
              </h2>
              <p className="mt-1.5 mb-0 text-ink-muted">
                We store lightweight local preferences such as your light/dark/auto
                theme choice, splash-screen session flag, and notification sound state.
              </p>
            </section>

            <section>
              <h2 className="m-0 font-serif text-[19px] font-medium text-ink">
                3. No third-party ad trackers
              </h2>
              <p className="mt-1.5 mb-0 text-ink-muted">
                Study Loop does not run advertising pixels or cross-site tracking
                cookies inside the student panel.
              </p>
            </section>
          </div>
        </div>
      </main>
    </div>
  );
}
