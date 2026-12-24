import Link from "@/lib/navigation";
import { StudyLoopLogo } from "@/components/home/study-loop-logo";
export function AuthShell({ title, subtitle, children, }) {
    return (<div className="grid min-h-screen bg-paper text-ink lg:grid-cols-2">
      {/* Left Half: Logo + Clean Centered Auth Form */}
      <div className="flex flex-col px-5 py-6 sm:px-10 sm:py-8">
        <header className="flex items-center justify-between gap-4">
          <Link href="/" className="shrink-0 rounded-md no-underline">
            <StudyLoopLogo />
          </Link>
          <Link href="/" className="rounded-md px-2.5 py-1.5 text-[14px] font-medium text-ink-muted no-underline transition-colors duration-200 hover:bg-mist/60 hover:text-ink">
            Back to home
          </Link>
        </header>

        <main className="flex flex-1 items-center justify-center py-10 sm:py-14">
          <div className="animate-hero-enter w-full max-w-[400px]">
            <h1 className="m-0 text-center font-serif text-[30px] font-medium leading-[1.15] tracking-[-0.02em] text-ink sm:text-[34px]">
              {title}
            </h1>
            <p className="mt-2 mb-7 text-center text-[15px] leading-[1.55] text-ink-muted">
              {subtitle}
            </p>

            {children}
          </div>
        </main>
      </div>

      {/* Right Half: Editorial Illustration + Study Loop Brand Note (No fake stats) */}
      <aside aria-label="Study Loop study scene" className="hidden flex-col items-center justify-between border-l border-hairline bg-[#F3EFE6] px-10 py-12 text-center dark:bg-card lg:flex">
        <div className="my-auto flex w-full max-w-[540px] flex-col items-center">
          <div className="w-full overflow-hidden rounded-2xl dark:border dark:border-hairline dark:bg-[#F3ECE0] dark:p-2">
            <img src="/images/auth-study-scene.webp" alt="Students studying with open notebooks and laptops at a calm library desk" width={1200} height={900} className="block h-auto w-full object-contain"/>
          </div>

          <p className="mt-6 mb-0 max-w-[26rem] font-serif text-[22px] font-medium leading-[1.35] text-ink">
            Drop your class materials, Tutor Me builds your study loop.
          </p>
        </div>

        <div className="flex flex-col items-center gap-2">
          <StudyLoopLogo />
          <p className="m-0 text-[13px] text-ink-muted">
            Study Loop by Marc • Page-cited tutoring • Server-graded quizzes
          </p>
        </div>
      </aside>
    </div>);
}
