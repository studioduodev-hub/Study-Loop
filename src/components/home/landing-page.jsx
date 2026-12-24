import Link from "@/lib/navigation";
import { useEffect, useRef, useState } from "react";
import { FaqAccordion } from "./faq-accordion";
import { CheckIcon, CloseIcon } from "./icons";
import { NeonVideoPlayer } from "./neon-video-player";
import { Reveal } from "./reveal";
import { StudyLoopLogo } from "./study-loop-logo";
import { SignOutButton } from "@/components/auth/sign-out-button";
import { WorkspaceTabs } from "./workspace-tabs";
const FOOTER_LINKS = [
    { href: "#about", label: "About" },
    { href: "#workspace", label: "Workspace" },
    { href: "#neon-ai", label: "Finn AI" },
    { href: "#research", label: "Research" },
    { href: "#testimonials", label: "Stories" },
    { href: "#plans", label: "Plans" },
    { href: "#faq", label: "FAQ" },
];
const RESEARCH_STATS = [
    {
        value: "92%",
        label: "Active learners reported clearer exam recall",
        detail: "From students using daily plans, page-cited Finn explanations, and diagnostic quizzes.",
    },
    {
        value: "3×",
        label: "Faster chapter revision before finals",
        detail: "Structured summaries and flashcards replace re-reading hundred-page PDFs from scratch.",
    },
    {
        value: "100%",
        label: "Answers traced to your own material",
        detail: "Finn clearly marks file and page sources or labels general knowledge when outside your notes.",
    },
];
const TESTIMONIALS = [
    {
        quote: "Finn doesn't just dump answers — it points right to the exact page in my biology slides and asks a check question so it actually sticks.",
        name: "Ayesha Khan",
        role: "Pre-Med Student",
        tag: "Biology & Chemistry",
    },
    {
        quote: "Having my notes, quizzes, flashcards, and daily study plan in one calm cream workspace killed the anxiety of juggling six tabs.",
        name: "Bilal Ahmed",
        role: "CS Undergraduate",
        tag: "Algorithms & C++",
    },
    {
        quote: "Roman Urdu explanations made tough thermodynamics chapters click in half the time. Best study companion I've used all semester.",
        name: "Sara Siddiqui",
        role: "Engineering Sophomore",
        tag: "Physics & Calculus",
    },
];
const LOOP_STEPS = [
    {
        number: "01",
        title: "Add your material",
        description: "Upload PDF, TXT, or MD notes up to 10 MB into a private course space with its own join code.",
    },
    {
        number: "02",
        title: "Follow today’s plan",
        description: "Turn unfinished chapters and past mistakes into up to three focused tasks for today.",
    },
    {
        number: "03",
        title: "Ask Finn with sources",
        description: "Receive a hint first, step-by-step guidance, one check question, and the exact file and page.",
    },
    {
        number: "04",
        title: "Test and target weak spots",
        description: "Take server-graded topic quizzes that update your mastery score and feed tomorrow’s plan.",
    },
];
const PLANS = [
    {
        id: "free",
        name: "Free Plan",
        badge: "Starter",
        price: "$0",
        cadence: "For trying one focused course",
        highlighted: false,
        cta: "Start with Free",
        features: [
            "1 active self-study course space",
            "PDF, TXT, and MD uploads up to 10 MB",
            "Today’s Plan daily checklist",
            "Core Finn Q&A with file and page citations",
            "Course community Q&A participation",
        ],
    },
    {
        id: "pro",
        name: "Pro Plan",
        badge: "Most versatile",
        price: "Free",
        wasPrice: "$20",
        cadence: "/month",
        highlighted: true,
        cta: "Choose Pro Plan — Free",
        features: [
            "Everything in Free Plan",
            "Up to 10 active courses with private study sets",
            "Extended daily Finn explanations and note summaries",
            "Server-graded diagnostic quizzes with explanations",
            "Automatic weak-topic tracking and adaptive daily plans",
            "Full English and Roman Urdu tutoring support",
            "20 GB free cloud storage for your study materials",
            "Basic backup and sync across devices",
            "Standard API access for integrations",
        ],
    },
    {
        id: "max",
        name: "Max Plan",
        badge: "Full suite",
        price: "Free",
        wasPrice: "$50",
        cadence: "/month",
        highlighted: false,
        cta: "Choose Max Plan — Free",
        features: [
            "Everything in Pro Plan",
            "Unlimited courses and student enrollments",
            "Highest daily Finn tutoring and quiz generation limits",
            "Dedicated Teacher View across all owned courses",
            "Student topic-mastery overview and quiz attempt logs",
            "Course community moderation and unsolved-doubt queue",
            "Priority indexing for large multi-chapter study packs",
            "50 GB data storage with automatic backups",
            "Backup plans and restore points included",
            "Free API with unlimited use",
            "Fair-use limitations apply on heavy workloads",
        ],
    },
];
const MEGA_MENU_COLUMNS = [
    {
        heading: "ORGANIZE",
        items: [
            { title: "Study Plan", desc: "Build your personalized study schedule", href: "/study-plan", tint: "bg-[#EFD9FB]", glyph: "🗓️" },
            { title: "Record Lecture", desc: "Capture and generate notes from lectures", href: "/lectures", tint: "bg-[#FCF08E]", glyph: "🎙️" },
            { title: "Notes", desc: "Enhance your notes and materials with AI", href: "/documents", tint: "bg-[#FCF08E]", glyph: "📝" },
            { title: "Calendar", desc: "Plan out your studying and exam dates", href: "/calendar", tint: "bg-[#EFD9FB]", glyph: "📅" },
        ],
    },
    {
        heading: "LEARN",
        items: [
            { title: "Tutor Me", desc: "Get 1-on-1 help from your AI Tutor", href: "/neno", tint: "bg-[#EFD9FB]", glyph: "🎓" },
            { title: "Highlights", desc: "Save key passages and turn into tools", href: "/highlights", tint: "bg-[#DFF8C8]", glyph: "🖍️" },
            { title: "Audio Recap", desc: "Listen to summaries of your material", href: "/audio-recaps", tint: "bg-[#BFEEF7]", glyph: "🎧" },
            { title: "Explainer Slides", desc: "Watch narrated slide walkthroughs", href: "/videos", tint: "bg-[#EFD9FB]", glyph: "🎞️" },
        ],
    },
    {
        heading: "PRACTICE & TEST",
        items: [
            { title: "Flashcards", desc: "Practice with spaced-repetition decks", href: "/flashcards", tint: "bg-[#DFF8C8]", glyph: "🃏" },
            { title: "Quiz Loop", desc: "Auto-generated quizzes from materials", href: "/quizzes", tint: "bg-[#BFEEF7]", glyph: "✓" },
            { title: "Practice Tests", desc: "Simulate full-length exams", href: "/quizzes?mode=practice", tint: "bg-[#BFEEF7]", glyph: "A+" },
            { title: "Arcade / Chess", desc: "Learn through interactive games", href: "/games", tint: "bg-[#DFF8C8]", glyph: "♟️" },
            { title: "Essay Grader", desc: "Instant rubric feedback & scoring", href: "/assignment-grader", tint: "bg-[#FCF08E]", glyph: "✍️" },
        ],
    },
    {
        heading: "CUSTOMIZE",
        items: [
            { title: "Mini Apps", desc: "Explore GPA, Pomodoro & citation apps", href: "/mini-apps", tint: "bg-[#FCF08E]", badge: "New", glyph: "⊞" },
            { title: "Your Profile", desc: "XP, daily objectives & streaks", href: "/your-profile", tint: "bg-[#EFD9FB]", glyph: "⭐" },
            { title: "Leaderboards", desc: "Weekly & level rankings", href: "/leaderboard", tint: "bg-[#BFEEF7]", glyph: "🏆" },
            { title: "Settings", desc: "Themes, preferences & plans", href: "/profile", tint: "bg-[#F3EFE6]", glyph: "⚙️" },
        ],
    },
];

export function LandingPage({ isSignedIn = false }) {
    const [statusMessage, setStatusMessage] = useState("");
    const [showBanner, setShowBanner] = useState(true);
    const [featuresOpen, setFeaturesOpen] = useState(false);
    const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
    const [menuTop, setMenuTop] = useState(82);
    const featuresMenuRef = useRef(null);
    const headerRef = useRef(null);

    useEffect(() => {
        if (!mobileMenuOpen) return;
        const onKey = (e) => {
            if (e.key === "Escape") setMobileMenuOpen(false);
        };
        const measure = () => {
            const rect = headerRef.current?.getBoundingClientRect();
            if (rect) setMenuTop(Math.max(0, Math.round(rect.bottom) + 8));
        };
        const onResize = () => {
            if (window.innerWidth >= 1024) {
                setMobileMenuOpen(false);
                return;
            }
            measure();
        };
        measure();
        const previousOverflow = document.body.style.overflow;
        document.body.style.overflow = "hidden";
        document.addEventListener("keydown", onKey);
        window.addEventListener("resize", onResize);
        window.addEventListener("scroll", measure, { passive: true });
        return () => {
            document.body.style.overflow = previousOverflow;
            document.removeEventListener("keydown", onKey);
            window.removeEventListener("resize", onResize);
            window.removeEventListener("scroll", measure);
        };
    }, [mobileMenuOpen]);

    useEffect(() => {
        if (!featuresOpen) return;
        const close = (e) => {
            if (featuresMenuRef.current && !featuresMenuRef.current.contains(e.target)) {
                setFeaturesOpen(false);
            }
        };
        const esc = (e) => {
            if (e.key === "Escape") setFeaturesOpen(false);
        };
        document.addEventListener("mousedown", close);
        document.addEventListener("keydown", esc);
        return () => {
            document.removeEventListener("mousedown", close);
            document.removeEventListener("keydown", esc);
        };
    }, [featuresOpen]);
    return (<div id="top" className="min-h-screen overflow-x-hidden bg-paper text-ink">
      {/* StudyFetch Pastel Lilac Announcement Bar */}
      {showBanner ? (
        <div className="border-b border-black/8 bg-[#EFD9FB] px-4 py-2 text-center text-[12.5px] font-medium text-[#141414] sm:text-[13px]">
          <div className="mx-auto flex max-w-[1160px] flex-wrap items-center justify-center gap-x-2 gap-y-1">
            <span>
              Meet the upgraded <strong className="font-semibold">Tutor Me</strong> — smoother, page-cited tutoring with Stop, Citations &amp; Guided Mode.
            </span>
            <a href="#neon-ai" className="shrink-0 font-semibold text-[#141414] underline underline-offset-2 transition-opacity hover:opacity-75">
              See it →
            </a>
            <button type="button" onClick={() => setShowBanner(false)} aria-label="Dismiss announcement" className="ml-2 inline-flex h-5 w-5 shrink-0 cursor-pointer items-center justify-center rounded-full text-[#141414]/70 transition-colors hover:bg-black/10 hover:text-[#141414]">
              <CloseIcon width={12} height={12}/>
            </button>
          </div>
        </div>
      ) : null}

      {/* Clean Floating Pill Header */}
      <header ref={headerRef} className="sticky top-0 z-30 bg-paper/92 px-3 pt-[max(0.625rem,env(safe-area-inset-top))] pb-2 backdrop-blur-md sm:px-6">
        <div className="mx-auto flex h-14 max-w-[1120px] items-center justify-between gap-3 rounded-full border border-hairline bg-card/95 px-4 shadow-[0_8px_28px_rgba(43,35,32,0.06)] sm:px-5">
          <Link href="/" className="shrink-0 rounded-md no-underline">
            <StudyLoopLogo />
          </Link>

          <nav aria-label="Primary" className="hidden items-center gap-1 lg:flex">
            <div ref={featuresMenuRef} className="relative">
              <button
                type="button"
                aria-expanded={featuresOpen}
                onClick={() => setFeaturesOpen((v) => !v)}
                className={`inline-flex cursor-pointer items-center gap-1 rounded-full px-3.5 py-1.5 text-[14px] font-medium transition-colors duration-150 ${
                  featuresOpen ? "bg-mist text-ink" : "text-ink-muted hover:bg-mist hover:text-ink"
                }`}
              >
                <span>Features</span>
                <span className="text-[11px]">{featuresOpen ? "▴" : "▾"}</span>
              </button>

              {featuresOpen ? (
                <div className="animate-flyout fixed top-[78px] left-1/2 z-50 w-[min(960px,calc(100vw-32px))] -translate-x-1/2 rounded-[22px] border border-hairline bg-card p-6 text-ink shadow-[0_24px_60px_rgba(20,20,20,0.14)]">
                  <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
                    {MEGA_MENU_COLUMNS.map((col) => (
                      <div key={col.heading} className="space-y-3">
                        <p className="m-0 px-2 text-[11px] font-semibold tracking-[0.08em] text-ink-subtle uppercase">
                          {col.heading}
                        </p>
                        <div className="space-y-1">
                          {col.items.map((item) => (
                            <Link
                              key={item.title}
                              href={item.href}
                              onClick={() => setFeaturesOpen(false)}
                              className="flex items-start gap-2.5 rounded-xl p-2 no-underline transition-colors hover:bg-paper"
                            >
                              <span className={`mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-[13px] font-semibold text-[#141414] ${item.tint}`}>
                                {item.glyph}
                              </span>
                              <div className="min-w-0">
                                <div className="flex items-center gap-1.5">
                                  <span className="text-[13.5px] font-semibold text-ink">
                                    {item.title}
                                  </span>
                                  {item.badge ? (
                                    <span className="rounded-full bg-[#FCF08E] px-2 py-0.5 text-[10px] font-bold text-[#141414]">
                                      {item.badge}
                                    </span>
                                  ) : null}
                                </div>
                                <p className="m-0 text-[11.5px] leading-snug text-ink-muted">
                                  {item.desc}
                                </p>
                              </div>
                            </Link>
                          ))}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              ) : null}
            </div>
            {[
              { href: "#neon-ai", label: "Tutor Me" },
              { href: "#research", label: "Research" },
              { href: "#testimonials", label: "Stories" },
              { href: "#faq", label: "FAQ" },
            ].map((item) => (
              <a key={item.href} href={item.href} className="whitespace-nowrap rounded-full px-3.5 py-1.5 text-[14px] font-medium text-ink-muted no-underline transition-colors duration-150 hover:bg-mist hover:text-ink">
                {item.label}
              </a>
            ))}
          </nav>

          <div className="flex shrink-0 items-center gap-1.5 sm:gap-2.5">
            <button
              type="button"
              onClick={() => setMobileMenuOpen((v) => !v)}
              aria-label={mobileMenuOpen ? "Close menu" : "Open menu"}
              aria-expanded={mobileMenuOpen}
              className="inline-flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-full border border-hairline bg-paper text-ink transition-colors hover:bg-mist lg:hidden"
            >
              {mobileMenuOpen ? (<CloseIcon width={15} height={15}/>) : (<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" aria-hidden="true">
                  <path d="M4 7h16M4 12h16M4 17h16"/>
                </svg>)}
            </button>
            {isSignedIn ? (<>
                <Link href="/dashboard" className="inline-flex min-h-[34px] items-center rounded-full bg-teal px-3.5 text-[12.5px] font-medium text-on no-underline transition-[transform,opacity,box-shadow] duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] hover:-translate-y-0.5 hover:opacity-95 hover:shadow-[0_6px_16px_rgba(180,78,45,0.22)] active:translate-y-0 active:scale-[0.98] sm:min-h-[38px] sm:px-5 sm:text-[14px]">
                  Dashboard
                </Link>
                <SignOutButton className="hidden cursor-pointer rounded-full px-3 py-1.5 text-[13px] font-medium text-ink-muted transition-colors duration-200 hover:bg-mist/70 hover:text-ink sm:inline-flex">
                  Log out
                </SignOutButton>
              </>) : (<>
                <Link href="/login" className="hidden rounded-full border border-hairline bg-paper px-3 py-1.5 text-[12.5px] font-medium text-ink no-underline transition-colors duration-200 hover:border-teal/40 hover:bg-mist sm:inline-block sm:px-3.5 sm:text-[14px]">
                  Log in
                </Link>
                <Link href="/signup" className="inline-flex min-h-[34px] items-center rounded-full bg-ink px-3.5 text-[12.5px] font-medium text-paper no-underline transition-[transform,background-color,box-shadow] duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] hover:-translate-y-0.5 hover:bg-teal hover:shadow-[0_6px_16px_rgba(180,78,45,0.22)] active:translate-y-0 active:scale-[0.98] sm:min-h-[38px] sm:px-5 sm:text-[14px]">
                  Start free
                </Link>
              </>)}
          </div>
        </div>
      </header>

      {/* Mobile Menu Sheet (links + all tools) */}
      {mobileMenuOpen ? (
        <div className="fixed inset-0 z-20 lg:hidden" onClick={() => setMobileMenuOpen(false)}>
          <div aria-hidden="true" className="absolute inset-0 bg-ink/35 backdrop-blur-[1px]"/>
          <nav aria-label="Mobile menu" onClick={(e) => e.stopPropagation()} style={{ top: menuTop, maxHeight: `calc(100dvh - ${menuTop + 12}px)` }} className="animate-flyout absolute inset-x-3 overflow-y-auto overscroll-contain rounded-2xl border border-hairline bg-card p-4 text-ink shadow-[0_24px_60px_rgba(20,20,20,0.16)]">
            <div className="grid grid-cols-2 gap-1.5">
              {[
                { href: "#workspace", label: "Tools" },
                { href: "#neon-ai", label: "Tutor Me" },
                { href: "#research", label: "Research" },
                { href: "#testimonials", label: "Stories" },
                { href: "#plans", label: "Plans" },
                { href: "#faq", label: "FAQ" },
              ].map((item) => (<a key={item.href} href={item.href} onClick={() => setMobileMenuOpen(false)} className="rounded-xl border border-hairline bg-paper px-3 py-2.5 text-[13.5px] font-semibold text-ink no-underline transition-colors hover:bg-mist">
                  {item.label}
                </a>))}
            </div>

            <p className="mt-5 mb-1 px-1 text-[11px] font-semibold tracking-[0.08em] text-ink-subtle uppercase">
              All features
            </p>
            <div className="space-y-3">
              {MEGA_MENU_COLUMNS.map((col) => (<div key={col.heading}>
                  <p className="m-0 px-1 pb-1 text-[11px] font-semibold tracking-[0.08em] text-ink-subtle uppercase">
                    {col.heading}
                  </p>
                  <div className="grid grid-cols-2 gap-1">
                    {col.items.map((item) => (<Link key={item.title} href={item.href} onClick={() => setMobileMenuOpen(false)} className="flex min-w-0 items-center gap-2 rounded-lg px-2 py-2 text-[13px] font-medium text-ink no-underline transition-colors hover:bg-paper">
                        <span className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-md text-[11px] font-semibold text-[#141414] ${item.tint}`}>
                          {item.glyph}
                        </span>
                        <span className="min-w-0 leading-tight">{item.title}</span>
                      </Link>))}
                  </div>
                </div>))}
            </div>

            <div className="mt-4 flex flex-wrap gap-2 border-t border-hairline pt-4">
              {isSignedIn ? (<>
                  <Link href="/dashboard" onClick={() => setMobileMenuOpen(false)} className="inline-flex min-h-[40px] flex-1 items-center justify-center rounded-full bg-teal px-4 text-[13.5px] font-medium text-on no-underline">
                    Dashboard
                  </Link>
                  <SignOutButton className="inline-flex min-h-[40px] flex-1 cursor-pointer items-center justify-center rounded-full border border-hairline bg-paper px-4 text-[13.5px] font-medium text-ink">
                    Log out
                  </SignOutButton>
                </>) : (<Link href="/login" onClick={() => setMobileMenuOpen(false)} className="inline-flex min-h-[40px] flex-1 items-center justify-center rounded-full border border-hairline bg-paper px-4 text-[13.5px] font-medium text-ink no-underline">
                  Log in
                </Link>)}
            </div>
          </nav>
        </div>
      ) : null}

      {statusMessage ? (<div className="sticky top-16 z-20 border-b border-hairline bg-mist px-6 py-2.5">
          <div className="mx-auto flex max-w-[1160px] items-center justify-between gap-4">
            <p role="status" className="m-0 text-[14px] font-medium text-ink">
              {statusMessage}
            </p>
            <button type="button" aria-label="Dismiss status message" onClick={() => setStatusMessage("")} className="inline-flex h-7 w-7 shrink-0 cursor-pointer items-center justify-center rounded-md text-ink-muted transition-colors duration-150 hover:bg-card hover:text-ink">
              <CloseIcon width={16} height={16}/>
            </button>
          </div>
        </div>) : null}

      <main>
        {/* Section 1: StudyFetch-Inspired Hero + Social Proof Stat Cards */}
        <section className="relative mx-auto max-w-[1160px] overflow-hidden px-6 pt-14 pb-20 text-center sm:pt-20 sm:pb-24">
          <div className="animate-hero-enter mx-auto max-w-[48rem]">
            <a href="#workspace" className="mb-6 inline-flex items-center gap-2 rounded-full border border-black/10 bg-[#FCF08E] px-4 py-1.5 text-[13px] font-semibold text-[#141414] no-underline transition-all duration-200 hover:-translate-y-0.5 hover:shadow-[0_6px_16px_rgba(20,20,20,0.08)]">
              <span className="h-1.5 w-1.5 rounded-full bg-[#141414]"/>
              <span>Built for calm, page-cited studying</span>
              <span aria-hidden="true">→</span>
            </a>

            <h1 className="m-0 font-serif text-[clamp(42px,6.4vw,76px)] font-medium leading-[1.03] tracking-[-0.03em] text-[#141414]">
              Study that <em className="italic font-normal">adapts</em> to your notes
            </h1>

            <p className="mx-auto mt-6 mb-0 max-w-[36rem] text-[18.5px] leading-[1.58] text-[#5F5F5F]">
              Keep course files, daily study plans, page-cited Finn AI
              explanations, flashcards, and server-graded quizzes inside one calm notebook.
            </p>

            <div id="start" className="mt-8 flex flex-wrap items-center justify-center gap-4">
              <Link href="/signup" className="inline-flex min-h-[48px] items-center rounded-full bg-[#141414] px-7 text-[16px] font-medium text-white no-underline transition-[transform,opacity,box-shadow] duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] hover:-translate-y-0.5 hover:opacity-92 hover:shadow-[0_10px_24px_rgba(20,20,20,0.18)] active:translate-y-0 active:scale-[0.98]">
                Try for free
              </Link>
              <a href="#neon-ai" className="inline-flex min-h-[48px] items-center rounded-full border border-black/14 bg-white px-6 text-[16px] font-medium text-[#141414] no-underline transition-[transform,background-color,border-color] duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] hover:-translate-y-0.5 hover:bg-[#EFD9FB]/45 active:translate-y-0 active:scale-[0.98]">
                See Finn AI
              </a>
            </div>
          </div>

          {/* 3 Overlapping StudyFetch Pastel Stat Cards */}
          <div className="animate-hero-enter mx-auto mt-14 grid max-w-[880px] gap-4 sm:grid-cols-3 sm:gap-5" style={{ animationDelay: "120ms" }}>
            <div className="group rounded-3xl border border-black/8 bg-[#BFEEF7] p-6 text-left shadow-[0_10px_28px_rgba(20,20,20,0.06)] transition-all duration-300 hover:-translate-y-1.5 hover:shadow-[0_18px_36px_rgba(20,20,20,0.1)] sm:-rotate-1 sm:hover:rotate-0">
              <p className="m-0 font-serif text-[44px] font-medium leading-none tracking-[-0.03em] text-[#141414]">92%</p>
              <p className="mt-2.5 mb-0 text-[14px] leading-[1.45] text-[#141414]/75">
                of active learners report clearer recall before exams
              </p>
            </div>
            <div className="group rounded-3xl border border-black/8 bg-[#FCF08E] p-6 text-left shadow-[0_10px_28px_rgba(20,20,20,0.06)] transition-all duration-300 hover:-translate-y-1.5 hover:shadow-[0_18px_36px_rgba(20,20,20,0.1)] sm:translate-y-2 sm:hover:translate-y-0">
              <p className="m-0 font-serif text-[44px] font-medium leading-none tracking-[-0.03em] text-[#141414]">10+</p>
              <p className="mt-2.5 mb-0 text-[14px] leading-[1.45] text-[#141414]/75">
                connected study tools — notes, Finn AI, quizzes, flashcards &amp; audio
              </p>
            </div>
            <div className="group rounded-3xl border border-black/8 bg-[#EFD9FB] p-6 text-left shadow-[0_10px_28px_rgba(20,20,20,0.06)] transition-all duration-300 hover:-translate-y-1.5 hover:shadow-[0_18px_36px_rgba(20,20,20,0.1)] sm:rotate-1 sm:hover:rotate-0">
              <p className="m-0 font-serif text-[44px] font-medium leading-none tracking-[-0.03em] text-[#141414]">4.9 ★</p>
              <p className="mt-2.5 mb-0 text-[14px] leading-[1.45] text-[#141414]/75">
                rated by students preparing in English &amp; Roman Urdu
              </p>
            </div>
          </div>
        </section>

        {/* Section 2: Clean Open 4-Step Loop */}
        <section id="about" className="border-t border-hairline py-20 sm:py-24">
          <div className="mx-auto max-w-[1160px] px-6">
            <Reveal className="grid gap-8 lg:grid-cols-12 lg:items-end">
              <div className="lg:col-span-7">
                <p className="m-0 mb-3 text-[14px] font-medium text-teal">
                  The Study Loop
                </p>
                <h2 className="m-0 font-serif text-[32px] font-medium leading-[1.14] tracking-[-0.02em] text-ink sm:text-[40px]">
                  Built for the gap between reading notes and mastering them
                </h2>
              </div>
              <p className="m-0 text-[17px] leading-[1.6] text-ink-muted lg:col-span-5">
                Designed for self-learners, study cohorts, and teachers who want
                every course material, explanation, quiz, and question connected
                in one calm flow.
              </p>
            </Reveal>

            <ol className="mt-12 grid list-none gap-5 p-0 sm:grid-cols-2 lg:grid-cols-4">
              {LOOP_STEPS.map((step, index) => {
                const pillTints = ["bg-[#EFD9FB]", "bg-[#FCF08E]", "bg-[#BFEEF7]", "bg-[#DFF8C8]"];
                return (
                <Reveal key={step.number} delayMs={index * 60}>
                  <li className="flex h-full flex-col justify-between rounded-2xl border border-hairline bg-card p-6 transition-all duration-200 hover:-translate-y-0.5 hover:border-ink/25 hover:shadow-sm">
                    <div>
                      <span className={`inline-flex h-7 items-center rounded-full px-3 font-mono text-[12px] font-semibold text-[#141414] ${pillTints[index % 4]}`}>
                        {step.number}
                      </span>
                      <h3 className="mt-4 mb-2 font-serif text-[20px] font-medium leading-[1.25] text-ink">
                        {step.title}
                      </h3>
                      <p className="m-0 text-[14px] leading-[1.6] text-ink-muted">
                        {step.description}
                      </p>
                    </div>
                  </li>
                </Reveal>
                );
              })}
            </ol>
          </div>
        </section>

        {/* Section 3: Stacked Flipping Workspace Cards */}
        <section id="workspace" className="border-t border-hairline py-20 sm:py-24">
          <div className="mx-auto max-w-[1160px] px-6">
            <Reveal className="mb-10 grid gap-6 lg:grid-cols-12 lg:items-end">
              <div className="lg:col-span-6">
                <p className="m-0 mb-2 text-[14px] font-medium text-teal">
                  Tools
                </p>
                <h2 className="m-0 font-serif text-[32px] font-medium leading-[1.12] tracking-[-0.02em] text-ink sm:text-[42px]">
                  Personalized study, calmly structured
                </h2>
              </div>
              <p className="m-0 text-[16px] leading-[1.6] text-ink-muted lg:col-span-6">
                Upload your course notes once and move effortlessly between
                organized folders, Finn’s page-cited answers, and diagnostic
                quizzes.
              </p>
            </Reveal>

            <Reveal delayMs={80}>
              <WorkspaceTabs />
            </Reveal>
          </div>
        </section>

        {/* Section 4: Neon AI -> What Neon Can Do For You + Scroll-Triggered Video (BEFORE Plans) */}
        <section id="neon-ai" className="border-t border-hairline py-20 sm:py-24">
          <div className="mx-auto max-w-[1160px] px-6">
            <Reveal className="mx-auto mb-10 max-w-[44rem] text-center">
              <p className="m-0 mb-3 text-[15px] font-semibold text-teal">
                Tutor Me
              </p>
              <h2 className="m-0 font-serif text-[34px] font-medium leading-[1.12] tracking-[-0.02em] text-ink sm:text-[44px]">
                What Tutor Me Can Do For You
              </h2>
              <p className="mt-3 mb-0 text-[17px] leading-[1.6] text-ink-muted">
                Watch how Tutor Me indexes your PDFs, explains step by step with
                page citations, summarizes chapters, speaks Roman Urdu, and
                pinpoints weak topics.
              </p>
            </Reveal>

            <Reveal delayMs={80}>
              <NeonVideoPlayer />
            </Reveal>
          </div>
        </section>

        {/* Section 5: Dark Charcoal Research Section (StudyFetch palette) */}
        <section id="research" className="bg-[#141414] py-20 text-[#FAF8F4] sm:py-24">
          <div className="mx-auto max-w-[1160px] px-6">
            <Reveal className="flex flex-wrap items-end justify-between gap-6 border-b border-white/12 pb-10">
              <div className="max-w-[38rem]">
                <p className="m-0 mb-3 text-[13px] font-semibold uppercase tracking-[0.08em] text-[#BFEEF7]">
                  Built for real finals
                </p>
                <h2 className="m-0 font-serif text-[34px] font-medium leading-[1.1] tracking-[-0.02em] text-[#FAF8F4] sm:text-[46px]">
                  Active recall puts passive reading to the test. It <em className="italic font-normal text-[#FCF08E]">wins</em>.
                </h2>
              </div>
              <Link href="/signup" className="inline-flex min-h-[44px] items-center rounded-full bg-[#BFEEF7] px-6 text-[14px] font-semibold text-[#141414] no-underline transition-all duration-200 hover:-translate-y-0.5 hover:opacity-92">
                Try Study Loop free →
              </Link>
            </Reveal>

            <div className="mt-12 grid gap-6 md:grid-cols-3">
              {RESEARCH_STATS.map((item, idx) => {
                const accents = ["text-[#FCF08E]", "text-[#BFEEF7]", "text-[#EFD9FB]"];
                return (
                  <Reveal key={item.value} delayMs={idx * 70}>
                    <div className="group h-full rounded-3xl border border-white/12 bg-[#1D1D1D] p-7 transition-all duration-250 hover:-translate-y-1 hover:border-white/25">
                      <p className={`m-0 font-serif text-[52px] font-medium leading-none tracking-[-0.03em] transition-transform duration-200 group-hover:scale-[1.03] ${accents[idx % 3]}`}>
                        {item.value}
                      </p>
                      <h3 className="mt-4 mb-0 font-serif text-[20px] font-medium text-[#FAF8F4]">
                        {item.label}
                      </h3>
                      <p className="mt-2 mb-0 text-[14.5px] leading-[1.6] text-[#B8B6B0]">
                        {item.detail}
                      </p>
                    </div>
                  </Reveal>
                );
              })}
            </div>
          </div>
        </section>

        {/* Section 6: Student Stories / Testimonials */}
        <section id="testimonials" className="border-t border-black/8 bg-[#FAF8F4] py-20 sm:py-24">
          <div className="mx-auto max-w-[1160px] px-6">
            <Reveal className="mx-auto max-w-[40rem] text-center">
              <p className="m-0 mb-3 text-[14px] font-medium text-[#5F5F5F]">
                Student stories
              </p>
              <h2 className="m-0 font-serif text-[32px] font-medium leading-[1.14] tracking-[-0.02em] text-[#141414] sm:text-[42px]">
                Helping students <em className="italic font-normal">achieve more</em>
              </h2>
            </Reveal>

            <div className="mt-12 grid gap-6 md:grid-cols-3">
              {TESTIMONIALS.map((story, idx) => {
                const tagColors = ["bg-[#EFD9FB]", "bg-[#BFEEF7]", "bg-[#FCF08E]"];
                return (
                  <Reveal key={story.name} delayMs={idx * 70} className="h-full">
                    <article className="flex h-full flex-col justify-between rounded-3xl border border-black/8 bg-white p-7 shadow-[0_6px_22px_rgba(20,20,20,0.04)] transition-all duration-250 hover:-translate-y-1.5 hover:shadow-[0_18px_36px_rgba(20,20,20,0.08)]">
                      <div>
                        <span className={`inline-flex rounded-full px-3 py-1 text-[11.5px] font-semibold text-[#141414] ${tagColors[idx % 3]}`}>
                          {story.tag}
                        </span>
                        <p className="mt-4 mb-0 font-serif text-[18px] leading-[1.55] text-[#141414]">
                          “{story.quote}”
                        </p>
                      </div>
                      <div className="mt-6 flex items-center gap-3 border-t border-black/8 pt-4">
                        <span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full font-serif text-[15px] font-semibold text-[#141414] ${tagColors[idx % 3]}`}>
                          {story.name[0]}
                        </span>
                        <div>
                          <p className="m-0 text-[14px] font-semibold text-[#141414]">{story.name}</p>
                          <p className="m-0 text-[12.5px] text-[#5F5F5F]">{story.role}</p>
                        </div>
                      </div>
                    </article>
                  </Reveal>
                );
              })}
            </div>
          </div>
        </section>

        {/* Section 7: Plans (Free, Pro, Max) */}
        <section id="plans" className="border-t border-hairline py-20 sm:py-24">
          <div className="mx-auto max-w-[1160px] px-6">
            <Reveal className="mx-auto max-w-[40rem] text-center">
              <p className="m-0 mb-3 text-[14px] font-medium text-teal">
                Study Loop plans
              </p>
              <h2 className="m-0 font-serif text-[32px] font-medium leading-[1.15] tracking-[-0.02em] text-ink sm:text-[40px]">
                Start simple on Free, scale up with Pro and Max
              </h2>
              <p className="mt-3 mb-0 text-[17px] leading-[1.6] text-ink-muted">
                Begin with one course for free, or expand into full multi-course
                practice and teacher cohorts.
              </p>
            </Reveal>

            <div className="mt-12 grid gap-6 lg:grid-cols-3 lg:items-stretch">
              {PLANS.map((plan, index) => (<Reveal key={plan.id} delayMs={index * 70} className="h-full">
                  <article className={plan.highlighted
                ? "group flex h-full flex-col rounded-3xl border-2 border-teal bg-card p-7 shadow-[0_10px_28px_rgba(180,78,45,0.1)] transition-[transform,box-shadow] duration-250 ease-[cubic-bezier(0.22,1,0.36,1)] hover:-translate-y-1.5 hover:shadow-[0_18px_36px_rgba(180,78,45,0.16)] dark:shadow-none"
                : "group flex h-full flex-col rounded-3xl border border-hairline bg-card p-7 transition-[transform,border-color,box-shadow] duration-250 ease-[cubic-bezier(0.22,1,0.36,1)] hover:-translate-y-1.5 hover:border-teal/50 hover:shadow-[0_16px_32px_rgba(43,35,32,0.08)]"}>
                    <div className="flex items-center justify-between gap-2">
                      <h3 className="m-0 font-serif text-[24px] font-medium text-ink">
                        {plan.name}
                      </h3>
                      <span className={plan.highlighted
                ? "rounded-full bg-mist px-3 py-1 text-[12px] font-medium text-teal"
                : "rounded-full bg-paper px-3 py-1 text-[12px] font-medium text-ink-muted transition-colors duration-200 group-hover:bg-mist group-hover:text-teal"}>
                        {plan.badge}
                      </span>
                    </div>

                    <div className="mt-5 flex items-baseline gap-2 border-b border-hairline pb-5">
                      {plan.wasPrice ? (
                        <span className="mr-1 font-serif text-[22px] font-medium leading-none tabular-nums text-ink-muted line-through">
                          {plan.wasPrice}
                        </span>
                      ) : null}
                      <span className="font-serif text-[36px] font-medium leading-none tabular-nums text-ink">
                        {plan.price}
                      </span>
                      <span className="text-[14px] text-ink-muted">
                        {plan.cadence}
                      </span>
                    </div>

                    <ul className="mt-6 mb-8 flex flex-1 list-none flex-col gap-3 p-0">
                      {plan.features.map((feature) => (<li key={feature} className="flex items-start gap-2.5 text-[15px] leading-[1.5] text-ink">
                          <CheckIcon className="mt-0.5 shrink-0 text-teal"/>
                          <span>{feature}</span>
                        </li>))}
                    </ul>

                    <Link href="/signup" className={plan.highlighted
                ? "inline-flex min-h-[44px] w-full items-center justify-center rounded-full bg-teal px-5 text-[15px] font-medium text-on no-underline transition-[transform,opacity,box-shadow] duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] hover:-translate-y-0.5 hover:opacity-95 hover:shadow-[0_6px_16px_rgba(180,78,45,0.22)] active:translate-y-0 active:scale-[0.98]"
                : "inline-flex min-h-[44px] w-full items-center justify-center rounded-full border border-hairline bg-paper px-5 text-[15px] font-medium text-ink no-underline transition-[transform,background-color,border-color] duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] hover:-translate-y-0.5 hover:border-teal/50 hover:bg-mist active:translate-y-0 active:scale-[0.98]"}>
                      {plan.cta}
                    </Link>
                  </article>
                </Reveal>))}
            </div>
          </div>
        </section>

        {/* Section 6: Frequently Asked Questions */}
        <section id="faq" className="border-t border-hairline py-20 sm:py-24">
          <div className="mx-auto grid max-w-[1160px] gap-12 px-6 lg:grid-cols-12">
            <Reveal className="lg:col-span-4">
              <p className="m-0 mb-3 text-[14px] font-medium text-teal">
                Questions & answers
              </p>
              <h2 className="m-0 font-serif text-[32px] font-medium leading-[1.15] tracking-[-0.02em] text-ink sm:text-[36px]">
                Frequently asked questions
              </h2>
              <p className="mt-3 mb-0 text-[16px] leading-[1.6] text-ink-muted">
                Clear details on uploaded files, Finn AI citations, server
                quizzes, and teacher cohorts.
              </p>
            </Reveal>

            <Reveal delayMs={80} className="lg:col-span-8">
              <FaqAccordion />
            </Reveal>
          </div>
        </section>
      </main>

      {/* Dark Charcoal Editorial Footer (StudyFetch palette) */}
      <footer className="bg-[#111111] pt-16 pb-10 text-[#FAF8F4]">
        <div className="mx-auto max-w-[1160px] px-6">
          <div className="flex flex-wrap items-center justify-between gap-6 border-b border-white/12 pb-12">
            <div>
              <h2 className="m-0 font-serif text-[30px] font-medium leading-[1.15] text-[#FAF8F4] sm:text-[36px]">
                Ready to transform how you study
              </h2>
              <p className="mt-2 mb-0 text-[16px] text-[#B8B6B0]">
                Start your first course notebook and ask Finn from your own
                pages.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-3">
              <Link href="/signup" className="inline-flex min-h-[44px] items-center rounded-full bg-[#BFEEF7] px-6 text-[15px] font-semibold text-[#141414] no-underline transition-[transform,opacity] duration-200 hover:-translate-y-0.5 hover:opacity-92 active:scale-[0.98]">
                Start for free
              </Link>
              <Link href="/login" className="inline-flex min-h-[44px] items-center rounded-full border border-white/22 bg-transparent px-6 text-[15px] font-medium text-[#FAF8F4] no-underline transition-[transform,background-color] duration-200 hover:-translate-y-0.5 hover:bg-white/10 active:scale-[0.98]">
                Log in
              </Link>
            </div>
          </div>

          <div className="grid gap-10 py-12 md:grid-cols-2 lg:grid-cols-12">
            <div className="lg:col-span-4">
              <div className="inline-flex items-center gap-2.5">
                <svg width="30" height="30" viewBox="0 0 28 28" fill="none" aria-hidden="true">
                  <path d="M6.5 8.5C6.5 6.84315 7.84315 5.5 9.5 5.5H18.5C20.1569 5.5 21.5 6.84315 21.5 8.5V14.5C21.5 18.6421 18.1421 22 14 22C9.85786 22 6.5 18.6421 6.5 14.5V8.5Z" stroke="#E08968" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"/>
                  <path d="M11 10.5H17M11 14H15" stroke="#FBF7F1" strokeWidth="1.75" strokeLinecap="round"/>
                  <circle cx="19.5" cy="18.5" r="2.75" fill="#D89B2B"/>
                </svg>
                <span className="font-serif text-[20px] font-semibold text-[#FBF7F1]">
                  Study Loop
                </span>
              </div>
              <p className="mt-4 mb-0 max-w-[22rem] text-[15px] leading-[1.6] text-[#CBBFB7]">
                Calm all-in-one self-study workspace with course notes, daily
                plans, grounded Finn tutoring, quizzes, and class discussions.
              </p>
            </div>

            <div className="lg:col-span-4">
              <h3 className="m-0 font-serif text-[18px] font-medium text-[#FBF7F1]">
                What Finn AI Chatbot can do
              </h3>
              <ul className="mt-4 mb-0 flex list-none flex-col gap-2.5 p-0 text-[14px] leading-[1.55] text-[#CBBFB7]">
                <li>
                  Explain concepts straight from your PDF, TXT, and MD notes
                  with file and page citations
                </li>
                <li>
                  Summarize long chapters into concise revision steps you can
                  review before exams
                </li>
                <li>
                  Guide you with a hint first, clear steps next, and one check
                  question at the end
                </li>
                <li>
                  Reply naturally in your language, including English and Roman
                  Urdu
                </li>
                <li>
                  Label general knowledge clearly whenever an answer is not in
                  your uploaded material
                </li>
              </ul>
            </div>

            <div className="lg:col-span-2">
              <h3 className="m-0 font-serif text-[18px] font-medium text-[#FBF7F1]">
                Explore
              </h3>
              <ul className="mt-4 mb-0 flex list-none flex-col gap-2 p-0 text-[14px]">
                {FOOTER_LINKS.map((link) => (<li key={link.href}>
                    <a href={link.href} className="inline-block text-[#CBBFB7] no-underline transition-[color,transform] duration-150 hover:translate-x-0.5 hover:text-[#E08968]">
                      {link.label}
                    </a>
                  </li>))}
              </ul>
            </div>

            <div className="lg:col-span-2">
              <h3 className="m-0 font-serif text-[18px] font-medium text-[#FBF7F1]">
                Account
              </h3>
              <ul className="mt-4 mb-0 flex list-none flex-col gap-2 p-0 text-[14px]">
                <li>
                  <Link href="/signup" className="inline-block text-[#CBBFB7] no-underline transition-[color,transform] duration-150 hover:translate-x-0.5 hover:text-[#E08968]">
                    Create account
                  </Link>
                </li>
                <li>
                  <Link href="/login" className="inline-block text-[#CBBFB7] no-underline transition-[color,transform] duration-150 hover:translate-x-0.5 hover:text-[#E08968]">
                    Log in
                  </Link>
                </li>
                <li>
                  <button type="button" onClick={() => setStatusMessage("Teacher panel connects in Phase 7.")} className="inline-block cursor-pointer border-0 bg-transparent p-0 text-left text-[14px] text-[#CBBFB7] transition-[color,transform] duration-150 hover:translate-x-0.5 hover:text-[#E08968]">
                    For teachers
                  </button>
                </li>
                <li>
                  <a href="#plans" className="inline-block text-[#CBBFB7] no-underline transition-[color,transform] duration-150 hover:translate-x-0.5 hover:text-[#E08968]">
                    Compare plans
                  </a>
                </li>
              </ul>
            </div>
          </div>

          {/* Centered Giant "Study Loop" Display Wordmark ABOVE bottom bar */}
          <div className="overflow-hidden border-t border-[#FBF7F1]/14 py-8 text-center">
            <p aria-label="Study Loop" className="m-0 text-center font-serif text-[clamp(48px,14.2vw,182px)] font-medium leading-[0.9] tracking-[-0.035em] text-[#FBF7F1] select-none">
              Study Loop
            </p>
          </div>

          {/* Very Bottom Strip */}
          <div className="flex flex-wrap items-center justify-between gap-4 border-t border-[#FBF7F1]/14 pt-6 text-[13px] text-[#9E9189]">
            <span>Study Loop — All-in-one self-study workspace</span>
            <div className="flex flex-wrap items-center gap-4">
              <Link href="/privacy" className="text-[#CBBFB7] no-underline hover:text-[#E08968]">
                Privacy Policy
              </Link>
              <Link href="/cookies" className="text-[#CBBFB7] no-underline hover:text-[#E08968]">
                Cookies Policy
              </Link>
              <span>Installable web app • Chrome &amp; Edge ready</span>
            </div>
          </div>
        </div>
      </footer>
    </div>);
}
