import Link from "@/lib/navigation";
import { AppShell } from "@/components/layout/app-shell";
import { MaterialsPanel } from "@/components/course/materials-panel";
import { useStudent } from "@/lib/student/StudentProvider";

const STUDY_TOOLS = [
  { label: "Tutor Me", href: "/neno", bg: "bg-[#EFD9FB]" },
  { label: "Live Lecture", href: "/lectures", bg: "bg-[#FCF08E]" },
  { label: "Flashcards", href: "/flashcards", bg: "bg-[#DFF8C8]" },
  { label: "Quiz Loop", href: "/quizzes", bg: "bg-[#BFEEF7]" },
];

export function CourseWorkspace({ courseId, title, isOwner, userId, materials }) {
  const { data } = useStudent();

  const content = (
    <div className="mx-auto max-w-[960px] space-y-6 pb-10">
      {/* Clean, Uncluttered Study Set Header */}
      <section className="flex flex-wrap items-center justify-between gap-4 border-b border-hairline pb-5">
        <div className="flex items-center gap-3.5">
          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-[#FCF08E] text-[#141414]">
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
              <path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z" />
            </svg>
          </div>
          <div>
            <div className="flex items-center gap-2 text-[12px] text-ink-muted">
              <Link href="/dashboard" className="text-ink-muted no-underline hover:text-ink">
                Home
              </Link>
              <span>›</span>
              <span>{materials.length} {materials.length === 1 ? "material" : "materials"}</span>
            </div>
            <h1 className="m-0 mt-0.5 font-serif text-[26px] font-semibold tracking-[-0.02em] text-ink sm:text-[30px]">
              {title}
            </h1>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Link
            href="/study-plan"
            className="inline-flex h-9 items-center rounded-full bg-[#141414] px-4 text-[12.5px] font-semibold text-white no-underline hover:opacity-90"
          >
            Study Plan →
          </Link>
        </div>
      </section>

      {/* Simple 4-Tool Quick Strip */}
      <section className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
        {STUDY_TOOLS.map((tool) => (
          <Link
            key={tool.label}
            href={tool.href}
            className="flex items-center justify-between rounded-xl border border-hairline bg-card px-4 py-3 text-[13.5px] font-semibold text-ink no-underline transition-all hover:-translate-y-0.5 hover:border-ink/25 hover:shadow-xs"
          >
            <span className="flex items-center gap-2.5">
              <span className={`h-3 w-3 rounded-full ${tool.bg}`} />
              <span>{tool.label}</span>
            </span>
            <span className="text-ink-muted">→</span>
          </Link>
        ))}
      </section>

      {/* Materials Upload & List */}
      <section>
        <MaterialsPanel courseId={courseId} userId={userId} isOwner={isOwner} materials={materials} />
      </section>

      {/* Compact Syllabus & Exam Links */}
      <section className="grid gap-3 sm:grid-cols-2">
        <Link
          href="/study-plan"
          className="flex items-center justify-between rounded-xl border border-hairline bg-card px-5 py-4 no-underline transition-colors hover:border-ink/25"
        >
          <div>
            <p className="m-0 text-[14px] font-semibold text-ink">Syllabus Checklist</p>
            <p className="m-0 text-[12px] text-ink-muted">Organize units in Study Plan</p>
          </div>
          <span className="rounded-full bg-paper px-3 py-1 text-[12px] font-semibold text-ink">Open →</span>
        </Link>

        <Link
          href="/calendar"
          className="flex items-center justify-between rounded-xl border border-hairline bg-card px-5 py-4 no-underline transition-colors hover:border-ink/25"
        >
          <div>
            <p className="m-0 text-[14px] font-semibold text-ink">Exam Dates</p>
            <p className="m-0 text-[12px] text-ink-muted">Add exam reminders in Calendar</p>
          </div>
          <span className="rounded-full bg-paper px-3 py-1 text-[12px] font-semibold text-ink">Open →</span>
        </Link>
      </section>
    </div>
  );

  if (data) {
    return (
      <AppShell
        activeRoute="documents"
        profile={data.profile}
        courses={data.courses}
        folders={data.folders}
        documents={data.documents}
        videos={data.videos}
        activities={data.activities}
        chatSessions={data.chatSessions}
      >
        {content}
      </AppShell>
    );
  }

  return <div className="min-h-screen bg-paper px-4 py-8 text-ink sm:px-6">{content}</div>;
}
