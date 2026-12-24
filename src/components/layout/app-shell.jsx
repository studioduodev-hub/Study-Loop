import Link from "@/lib/navigation";
import { Suspense, useEffect, useMemo, useRef, useState } from "react";
import { NenoLogo } from "@/components/dashboard/neno-logo";
import { SignOutButton } from "@/components/auth/sign-out-button";
import { AddMaterialsModal } from "@/components/layout/add-materials-modal";
import { SpotlightSearchModal } from "@/components/layout/spotlight-search-modal";
import { TutorialsModal } from "@/components/modals/tutorials-modal";
import { SpotlightTutorial } from "@/components/modals/spotlight-tutorial";
import { PlanComparison } from "@/components/subscription/plan-comparison";
import { RightNenoSidebar } from "@/components/neno/right-neno-sidebar";
import { CustomSelect } from "@/components/shared/custom-select";
import { useSyncedActiveSet } from "@/lib/student/activeSet";
import { getLevelFromXp } from "@/lib/student/activity";
import { getTranslations, useApplyDocumentLocale } from "@/lib/i18n/translations";
import { evaluatePendingAlerts, playFocusChime } from "@/lib/student/notifications";
import { triggerStudentRefresh, useStudent } from "@/lib/student/StudentProvider";
import { applyTheme, getSavedTheme } from "@/lib/theme";
function FocusTimerButton({ soundEnabled }) {
  const [timerOpen, setTimerOpen] = useState(false);
  const [timerSeconds, setTimerSeconds] = useState(25 * 60);
  const [timerRunning, setTimerRunning] = useState(false);

  useEffect(() => {
    if (!timerRunning) return;
    const id = window.setInterval(() => {
      setTimerSeconds((prev) => {
        if (prev <= 1) {
          setTimerRunning(false);
          if (soundEnabled !== false) playFocusChime();
          void fetch("/api/notifications", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              kind: "clock",
              title: "Focus session complete",
              body: "Great focus block! Take a 5-minute stretch break before your next round.",
              dedupeKey: `clock-${new Date().toISOString().slice(0, 16)}`,
            }),
          }).then(() => triggerStudentRefresh());
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [timerRunning, soundEnabled]);

  return (
    <div className="relative">
      <button
        type="button"
        onClick={() => setTimerOpen((v) => !v)}
        title="Focus Timer"
        className={`inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-full border px-2.5 text-[11.5px] font-semibold tabular-nums transition-colors ${
          timerRunning ? "border-black/15 bg-[#FCF08E] text-[#141414]" : "border-black/10 bg-[#FCF08E]/55 text-[#141414] hover:bg-[#FCF08E]"
        }`}
      >
        <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
          <circle cx="12" cy="13" r="8" />
          <path d="M12 9v4l2.5 1.5M9 2h6" />
        </svg>
        <span>{Math.floor(timerSeconds / 60)}:{String(timerSeconds % 60).padStart(2, "0")}</span>
      </button>

      {timerOpen ? (
        <div className="animate-flyout absolute top-full right-0 z-50 mt-2 w-56 rounded-2xl border border-black/10 bg-[#FCF08E] p-4 text-[#141414] shadow-[0_18px_40px_rgba(20,20,20,0.18)]">
          <p className="m-0 text-[12px] font-semibold text-[#141414]/70">Study Timer</p>
          <p className="mt-1 mb-3 font-serif text-[28px] font-medium tabular-nums text-[#141414]">
            {String(Math.floor(timerSeconds / 60)).padStart(2, "0")}:{String(timerSeconds % 60).padStart(2, "0")}
          </p>
          <div className="mb-2.5 flex items-center gap-1">
            {[10, 25, 50].map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => {
                  setTimerRunning(false);
                  setTimerSeconds(m * 60);
                }}
                className="h-6 flex-1 cursor-pointer rounded-full border border-black/12 bg-white/60 text-[11px] font-semibold text-[#141414] transition-colors hover:bg-white"
              >
                {m}m
              </button>
            ))}
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setTimerRunning((r) => !r)}
              className="h-8 flex-1 cursor-pointer rounded-full bg-[#141414] text-[12px] font-semibold text-white transition-opacity hover:opacity-90"
            >
              {timerRunning ? "Pause" : "Start Timer"}
            </button>
            <button
              type="button"
              onClick={() => {
                setTimerRunning(false);
                setTimerSeconds(25 * 60);
              }}
              className="h-8 cursor-pointer rounded-full border border-black/15 bg-white/80 px-3 text-[12px] font-medium text-[#141414] hover:bg-white"
            >
              Reset
            </button>
          </div>
        </div>
      ) : null}
    </div>
  );
}

export function AppShell({ activeRoute, profile, courses, folders = [], documents, videos, activities = [], chatSessions = [], children, }) {
    const { data: ctxData } = useStudent();
    const t = getTranslations(profile?.language);
    useApplyDocumentLocale(profile?.language);
    const calendarEvents = useMemo(() => ctxData?.calendarEvents ?? [], [ctxData?.calendarEvents]);
    const storedNotifications = useMemo(() => ctxData?.notifications ?? [], [ctxData?.notifications]);
    const [drawerOpen, setDrawerOpen] = useState(true);
    const [drawerHovered, setDrawerHovered] = useState(false);
    const [tourStep, setTourStep] = useState(-1); // -1 = closed, 0 = video tutorials modal
    const [walkthroughStep, setWalkthroughStep] = useState(-1); // -1 = closed, 0..3 = interactive spotlight tour
    const [themeMode, setThemeMode] = useState(() => getSavedTheme());
    const [mobileNavOpen, setMobileNavOpen] = useState(false);
    const [practiceOpen, setPracticeOpen] = useState(false);
    const [practicePinned, setPracticePinned] = useState(false);
    const [avatarOpen, setAvatarOpen] = useState(false);
    const [infoOpen, setInfoOpen] = useState(false);
    const [notifOpen, setNotifOpen] = useState(false);
    const allowSideFinn = activeRoute === "documents" || activeRoute === "messages" || activeRoute === "study-plan";
    const [rightNenoOpen, setRightNenoOpen] = useState(() => activeRoute === "documents" || activeRoute === "study-plan");
    const [searchOpen, setSearchOpen] = useState(false);
    const [uploadModalOpen, setUploadModalOpen] = useState(false);
    const [upgradeOpen, setUpgradeOpen] = useState(false);
    const [daysOpen, setDaysOpen] = useState(false);
    const [activeCourseId, setActiveCourseId] = useSyncedActiveSet(courses, { allowAll: false });
    const [avatarPhotoUrl, setAvatarPhotoUrl] = useState(() => {
        if (typeof window === "undefined") return "";
        try {
            return window.localStorage.getItem("sl_profile_avatar_v1") || "";
        } catch {
            return "";
        }
    });
    useEffect(() => {
        const onAvatarUpdate = () => {
            try {
                setAvatarPhotoUrl(window.localStorage.getItem("sl_profile_avatar_v1") || "");
            } catch {
                // Ignore
            }
        };
        window.addEventListener("studyloop:avatar", onAvatarUpdate);
        return () => window.removeEventListener("studyloop:avatar", onAvatarUpdate);
    }, []);
    const practiceTimerRef = useRef(null);
    const practiceOpenTimerRef = useRef(null);
    const syncedAlertsRef = useRef(false);
    function openPracticeMenu(immediate = false) {
        if (practiceTimerRef.current) {
            window.clearTimeout(practiceTimerRef.current);
            practiceTimerRef.current = null;
        }
        if (immediate) {
            if (practiceOpenTimerRef.current) {
                window.clearTimeout(practiceOpenTimerRef.current);
                practiceOpenTimerRef.current = null;
            }
            setPracticeOpen(true);
            return;
        }
        if (practiceOpenTimerRef.current)
            window.clearTimeout(practiceOpenTimerRef.current);
        practiceOpenTimerRef.current = window.setTimeout(() => {
            setPracticeOpen(true);
        }, 200);
    }
    function scheduleClosePracticeMenu() {
        if (practiceOpenTimerRef.current) {
            window.clearTimeout(practiceOpenTimerRef.current);
            practiceOpenTimerRef.current = null;
        }
        if (practicePinned)
            return;
        if (practiceTimerRef.current) {
            window.clearTimeout(practiceTimerRef.current);
        }
        practiceTimerRef.current = window.setTimeout(() => {
            setPracticeOpen(false);
            if (!drawerOpen) setDrawerHovered(false);
        }, 480);
    }
    useEffect(() => {
        if (syncedAlertsRef.current)
            return;
        const candidates = evaluatePendingAlerts({
            calendarEvents,
            existingNotifications: storedNotifications,
            absenceDays: profile.absenceDays ?? 0,
            prefs: profile.notificationPrefs ?? {},
        });
        if (candidates.length === 0)
            return;
        syncedAlertsRef.current = true;
        void Promise.all(
            candidates.slice(0, 4).map((item) =>
                fetch("/api/notifications", {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify(item),
                }),
            ),
        ).then(() => triggerStudentRefresh());
    }, [calendarEvents, storedNotifications, profile.absenceDays, profile.notificationPrefs]);
    useEffect(() => {
        const syncViewport = () => {
            if (window.innerWidth < 1100) {
                setDrawerOpen(false);
            }
        };
        syncViewport();
        const handleKey = (e) => {
            if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
                e.preventDefault();
                setSearchOpen(true);
            }
            if (e.key === "Escape") {
                setSearchOpen(false);
                setUploadModalOpen(false);
                setUpgradeOpen(false);
                setDaysOpen(false);
                setPracticePinned(false);
                setPracticeOpen(false);
                setAvatarOpen(false);
                setInfoOpen(false);
                setNotifOpen(false);
                setMobileNavOpen(false);
            }
        };
        const handleOutsidePractice = () => {
            setPracticePinned(false);
            setPracticeOpen(false);
            setAvatarOpen(false);
            setInfoOpen(false);
            setNotifOpen(false);
        };
        window.addEventListener("click", handleOutsidePractice);
        window.addEventListener("keydown", handleKey);
        return () => {
            window.removeEventListener("click", handleOutsidePractice);
            window.removeEventListener("keydown", handleKey);
            if (practiceTimerRef.current) {
                window.clearTimeout(practiceTimerRef.current);
            }
        };
    }, []);
    const activeSetMaterials = documents
        .filter((d) => !activeCourseId || d.courseId === activeCourseId)
        .slice(0, 6);
    const initialLetter = (profile.firstName.trim()[0] || "M").toUpperCase();
    const levelInfo = getLevelFromXp(profile.xpPoints ?? 0);
    const mobileRouteTitles = {
        documents: "Documents & Sets",
        messages: "Messages",
        "study-plan": "Study Plan",
        neno: "Tutor Me",
        tutor: "Tutor Me",
        lectures: "Recorded Lectures",
        flashcards: "Flashcards",
        quizzes: "Quizzes",
        games: "Arcade",
        calendar: "Calendar",
        "audio-recaps": "Audio Recaps",
        highlights: "Highlights",
        videos: "Explainer Slides",
        "mini-apps": "Mini Apps",
        grader: "Essay Grader",
        "tutor-me": "Tutor Me Studio",
        "your-profile": "Your Profile",
        leaderboard: "Leaderboards",
        profile: "Settings",
    };
    const mobileRouteTitle = mobileRouteTitles[activeRoute] || profile.fullName;
    function renderSetDrawer(isMobileDrawer) {
        const navItems = [
            {
                href: "/dashboard",
                label: t.nav.dashboard,
                key: "dashboard",
                icon: <path d="M3 10.5L12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z"/>,
            },
            {
                href: "/study-plan",
                label: t.nav.studyPlan,
                key: "study-plan",
                icon: (
                  <>
                    <rect x="3" y="4" width="18" height="16" rx="2"/>
                    <path d="M9 4v16M15 4v16"/>
                  </>
                ),
            },
            {
                href: "/messages",
                label: t.nav.chat,
                key: "messages",
                icon: <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/>,
            },
            {
                href: "/neno",
                label: "Tutor Me",
                key: "neno",
            },
            {
                href: "/lectures",
                label: t.nav.record,
                key: "lectures",
                icon: (
                  <>
                    <path d="M12 2a3 3 0 0 0-3 3v7a3 3 0 0 0 6 0V5a3 3 0 0 0-3-3z"/>
                    <path d="M19 10v2a7 7 0 0 1-14 0v-2M12 19v3"/>
                  </>
                ),
            },
        ];
        return (<div className="flex h-full w-[232px] flex-col rounded-[20px] border border-white/10 bg-[#1A1A1A] text-white shadow-[0_8px_30px_rgba(0,0,0,0.45)] select-none">
        {/* Fox Brand Header */}
        <div className="flex items-center gap-2 border-b border-white/10 px-3 py-3">
          <Link href="/dashboard" onClick={() => { if (isMobileDrawer) setMobileNavOpen(false); }} className="flex min-w-0 items-center gap-2 no-underline">
            <NenoLogo size={28}/>
            <span className="truncate font-serif text-[14px] font-medium text-white">Study Loop</span>
          </Link>
        </div>

        {/* Top Study Set Switcher */}
        <div className="flex items-center justify-between gap-2 border-b border-white/10 px-3 py-3">
          <CustomSelect
            ariaLabel="Active Study Set"
            variant="paper"
            className="min-w-0 flex-1"
            buttonClassName="h-8 border-white/12 bg-white/8 px-2.5 text-[12.5px] text-white hover:bg-white/14"
            value={activeCourseId}
            onChange={(val) => setActiveCourseId(val)}
            options={
              courses.length === 0
                ? [{ value: "", label: t.home.allSets }]
                : courses.map((c) => ({ value: c.id, label: c.title }))
            }
          />
          <button type="button" onClick={() => { if (isMobileDrawer) { setMobileNavOpen(false); } else { setDrawerOpen(false); setDrawerHovered(false); } }} aria-label="Collapse set drawer" className="flex h-7 w-7 shrink-0 cursor-pointer items-center justify-center rounded-lg text-white/60 transition-colors hover:bg-white/10 hover:text-white">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round">
              <path d="M15 18l-6-6 6-6"/>
            </svg>
          </button>
        </div>

        {/* Navigation Links matching StudyFetch Dark Left Sidebar */}
        <div className="space-y-1 px-2.5 pt-3 text-[13.5px]">
          {navItems.map((item) => {
                const isActive = activeRoute === item.key || (item.key === "neno" && activeRoute === "tutor");
                return (<Link key={item.href} href={item.href} onClick={() => {
                        if (isMobileDrawer)
                            setMobileNavOpen(false);
                    }} className={`relative flex h-9 items-center gap-2.5 rounded-xl px-3 font-medium no-underline transition-colors duration-200 ${isActive
                        ? "bg-white/12 text-white"
                        : "text-white/65 hover:bg-white/8 hover:text-white"}`}>
                  {isActive ? <span aria-hidden="true" className="absolute start-0 h-5 w-1 rounded-e-full bg-[#BFEEF7]"/> : null}
                  {item.key === "neno" ? (
                    <img
                      src="/finn-avatar.png"
                      alt=""
                      width={18}
                      height={18}
                      draggable={false}
                      className="h-[18px] w-[18px] shrink-0 rounded-full object-cover"
                    />
                  ) : (
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.65" strokeLinecap="round" strokeLinejoin="round" className="shrink-0 opacity-90">
                      {item.icon}
                    </svg>
                  )}
                  <span className="truncate">{item.label}</span>
                </Link>);
            })}

          {/* Practice & Activities Side Flyout with hover bridge + click pin */}
          <div
            className="relative"
            onClick={(e) => e.stopPropagation()}
            onMouseEnter={() => {
              if (!isMobileDrawer) openPracticeMenu();
            }}
            onMouseLeave={() => {
              if (!isMobileDrawer) scheduleClosePracticeMenu();
            }}
          >
            <button type="button" onClick={() => {
              if (isMobileDrawer) {
                setPracticeOpen((v) => !v);
              } else {
                const next = !practiceOpen;
                setPracticePinned(next);
                setPracticeOpen(next);
              }
            }} className={`flex h-9 w-full cursor-pointer items-center justify-between gap-2 rounded-lg px-2.5 text-left font-medium transition-colors ${activeRoute === "flashcards" || activeRoute === "games" || activeRoute === "audio-recaps" || practiceOpen
                ? "bg-white/12 text-white"
                : "text-white/65 hover:bg-white/8 hover:text-white"}`}>
              <span className="flex min-w-0 items-center gap-2.5">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.65" strokeLinecap="round" strokeLinejoin="round" className="shrink-0 opacity-85">
                  <path d="M4 6h16M4 12h16M4 18h10"/>
                </svg>
                <span className="truncate">{t.nav.practice}</span>
              </span>
              <span className="text-xs opacity-75">{practiceOpen ? "▾" : "›"}</span>
            </button>

            {practiceOpen ? (
              <div
                onMouseEnter={() => {
                  if (!isMobileDrawer) openPracticeMenu(true);
                }}
                onMouseLeave={() => {
                  if (!isMobileDrawer) scheduleClosePracticeMenu();
                }}
                className={
                  isMobileDrawer
                    ? "mt-1 ml-2 space-y-0.5 rounded-xl border border-white/10 bg-[#242424] p-1.5 animate-flyout"
                    : "animate-flyout absolute top-0 left-full z-[70] pl-2.5"
                }
              >
                <div className={isMobileDrawer ? "space-y-2" : "w-56 space-y-2 rounded-xl border border-white/12 bg-[#1E1E1E] p-2 shadow-[0_18px_40px_rgba(0,0,0,0.55)]"}>
                  <div>
                    <p className="m-0 px-2 pb-1 text-[10px] font-semibold tracking-wider text-white/45 uppercase">
                      Flashcards &amp; Quizzes
                    </p>
                    <div className="space-y-0.5">
                      {[
                        {
                          href: "/flashcards",
                          label: t.nav.flashcards,
                          icon: (
                            <>
                              <rect x="3" y="6" width="14" height="13" rx="2"/>
                              <path d="M7 3h13v13"/>
                            </>
                          ),
                        },
                        {
                          href: "/quizzes",
                          label: t.nav.quizzes,
                          icon: (
                            <>
                              <rect x="4" y="4" width="16" height="16" rx="2"/>
                              <path d="M8 9h8M8 13h6M8 17h4"/>
                            </>
                          ),
                        },
                        {
                          href: "/quizzes?mode=practice",
                          label: "Practice Tests",
                          icon: (
                            <>
                              <path d="M9 11l3 3L22 4"/>
                              <path d="M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11"/>
                            </>
                          ),
                        },
                      ].map((sub) => (
                        <Link
                          key={sub.href + sub.label}
                          href={sub.href}
                          onClick={() => {
                            setPracticePinned(false);
                            setPracticeOpen(false);
                            if (isMobileDrawer) setMobileNavOpen(false);
                          }}
                          className="flex h-9 items-center gap-2.5 rounded-lg px-2.5 text-[12.5px] font-medium text-white/85 no-underline transition-colors hover:bg-white/10 hover:text-white"
                        >
                          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.65" strokeLinecap="round" strokeLinejoin="round" className="shrink-0 opacity-80">
                            {sub.icon}
                          </svg>
                          <span className="truncate">{sub.label}</span>
                        </Link>
                      ))}
                    </div>
                  </div>

                  <div className="border-t border-white/10 pt-2">
                    <p className="m-0 px-2 pb-1 text-[10px] font-semibold tracking-wider text-white/45 uppercase">
                      Games &amp; Activities
                    </p>
                    <div className="space-y-0.5">
                      {[
                        {
                          href: "/audio-recaps",
                          label: t.nav.audio,
                          icon: (
                            <>
                              <path d="M4 12v-1a8 8 0 0 1 16 0v1"/>
                              <path d="M4 15v-2a2 2 0 0 1 2-2h1v6H6a2 2 0 0 1-2-2Zm14 2h-1v-6h1a2 2 0 0 1 2 2v2a2 2 0 0 1-2 2Z"/>
                            </>
                          ),
                        },
                        {
                          href: "/games",
                          label: "Arcade / Games",
                          icon: (
                            <>
                              <rect x="2" y="7" width="20" height="11" rx="5"/>
                              <path d="M6 12.5h4M8 10.5v4M15 11.5h.01M17.5 13.5h.01"/>
                            </>
                          ),
                        },
                        {
                          href: "/assignment-grader",
                          label: "Essay Grader",
                          icon: (
                            <>
                              <path d="M12 20h9"/>
                              <path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z"/>
                            </>
                          ),
                        },
                        {
                          href: "/videos",
                          label: "Explainer Slides",
                          icon: (
                            <>
                              <rect x="3" y="5" width="18" height="14" rx="2"/>
                              <polygon points="10 9 15 12 10 15" fill="currentColor"/>
                            </>
                          ),
                        },
                        {
                          href: "/mini-apps",
                          label: "Mini Apps",
                          icon: (
                            <>
                              <rect x="3" y="3" width="7" height="7" rx="1.5"/>
                              <rect x="14" y="3" width="7" height="7" rx="1.5"/>
                              <rect x="3" y="14" width="7" height="7" rx="1.5"/>
                              <rect x="14" y="14" width="7" height="7" rx="1.5"/>
                            </>
                          ),
                        },
                        {
                          href: "/highlights",
                          label: "Highlights",
                          icon: (
                            <>
                              <path d="M9 18h6M10 22h4M12 2a7 7 0 0 0-4 12.7c.6.5 1 1.2 1 2V18h6v-1.3c0-.8.4-1.5 1-2A7 7 0 0 0 12 2z"/>
                            </>
                          ),
                        },
                      ].map((sub) => (
                        <Link
                          key={sub.href + sub.label}
                          href={sub.href}
                          onClick={() => {
                            setPracticePinned(false);
                            setPracticeOpen(false);
                            if (isMobileDrawer) setMobileNavOpen(false);
                          }}
                          className="flex h-9 items-center gap-2.5 rounded-lg px-2.5 text-[12.5px] font-medium text-white/85 no-underline transition-colors hover:bg-white/10 hover:text-white"
                        >
                          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.65" strokeLinecap="round" strokeLinejoin="round" className="shrink-0 opacity-80">
                            {sub.icon}
                          </svg>
                          <span className="truncate">{sub.label}</span>
                        </Link>
                      ))}
                    </div>
                  </div>
                </div>
              </div>
            ) : null}
          </div>

          {/* + Upload Trigger */}
          <div className="pt-2">
            <button type="button" onClick={() => {
                setUploadModalOpen(true);
                if (isMobileDrawer)
                    setMobileNavOpen(false);
            }} className="flex h-9 w-full cursor-pointer items-center justify-center gap-1.5 rounded-full border border-white/14 bg-white/10 text-[12.5px] font-medium text-white transition-colors hover:bg-white/18">
              + {t.nav.upload}
            </button>
          </div>
        </div>

        {/* Scrollable Materials Quick List */}
        <div className="mt-4 min-h-0 flex-1 overflow-y-auto overscroll-contain border-t border-white/10 px-2.5 pt-3 pb-3 text-[13px]">
          <div className="mb-1.5 flex items-center justify-between px-2">
            <span className="text-[11px] font-medium text-white/65">
              {t.nav.materials}
            </span>
            <Link href="/documents" onClick={() => {
                if (isMobileDrawer)
                    setMobileNavOpen(false);
            }} className="text-[11px] font-medium text-[#BFEEF7] no-underline hover:underline">
              {t.home.viewAll}
            </Link>
          </div>
          {activeSetMaterials.length === 0 ? (<p className="px-2 py-2 text-[11.5px] text-white/65">
              No files in this set yet
            </p>) : (<div className="space-y-0.5">
              {activeSetMaterials.map((doc) => (<Link key={doc.id} href={`/documents/${doc.id}`} onClick={() => {
                        if (isMobileDrawer)
                            setMobileNavOpen(false);
                    }} className="block truncate rounded-lg px-2.5 py-1.5 text-[12px] text-white/68 no-underline transition-colors hover:bg-white/10 hover:text-white">
                  {doc.title}
                </Link>))}
            </div>)}
        </div>
      </div>);
    }
    return (<div className="fixed inset-0 flex overflow-hidden overscroll-none bg-[#0A0A0A] text-ink md:gap-2.5 md:p-2.5">
      {/* Desktop Far-Left Slim Icon Rail + Hover-Expandable Study Set Drawer (StudyFetch dark shell) */}
      <div
        className="hidden md:flex md:h-full md:shrink-0 md:items-stretch md:gap-2"
        onMouseLeave={() => {
          if (!drawerOpen && !practiceOpen && !practicePinned) setDrawerHovered(false);
        }}
      >
        <aside
          data-tour="rail"
          aria-label="Workspace icon rail"
          onMouseEnter={() => {
            if (!drawerOpen) setDrawerHovered(true);
          }}
          className="relative z-[65] flex h-full w-[54px] shrink-0 flex-col items-center justify-between rounded-[18px] border border-white/10 bg-[#111111] py-3 text-white"
        >
        <div className="flex flex-col items-center gap-2.5">
          <Link href="/dashboard" title={profile.fullName} className="flex h-10 w-10 items-center justify-center rounded-full transition-transform hover:scale-105">
            <NenoLogo size={32}/>
          </Link>

          <button type="button" title="Search (Ctrl+K)" aria-label="Search" onClick={() => setSearchOpen(true)} className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-xl text-white/60 transition hover:bg-white/10 hover:text-white">
            <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9">
              <circle cx="11" cy="11" r="7"/>
              <path d="M21 21l-4.35-4.35"/>
            </svg>
          </button>

          {[
            {
                href: "/documents",
                label: "Documents & Sets",
                active: activeRoute === "documents",
                icon: <path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/>,
            },
            {
                href: "/messages",
                label: "Chat",
                active: activeRoute === "messages",
                icon: <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/>,
            },
            {
                href: "/calendar",
                label: "2025–2030 Calendar",
                active: activeRoute === "calendar",
                icon: (<>
                  <rect x="3" y="4" width="18" height="18" rx="2"/>
                  <path d="M16 2v4M8 2v4M3 10h18"/>
                </>),
            },
            {
                href: "/games",
                label: "Chess",
                active: activeRoute === "games",
                icon: (<>
                  <rect x="2" y="7" width="20" height="11" rx="5"/>
                  <path d="M6 12.5h4M8 10.5v4M15 11.5h.01M17.5 13.5h.01"/>
                </>),
            },
        ].map((item) => (<Link key={item.href} href={item.href} title={item.label} aria-label={item.label} className={`flex h-9 w-9 items-center justify-center rounded-xl transition ${item.active
                ? "bg-white text-[#141414]"
                : "text-white/60 hover:bg-white/10 hover:text-white"}`}>
              <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9">
                {item.icon}
              </svg>
            </Link>))}
        </div>

        <div className="relative flex flex-col items-center gap-2">
          <div className="relative">
            <button type="button" title="Privacy & Cookies" aria-label="Privacy and Cookies" onClick={(e) => { e.stopPropagation(); setAvatarOpen(false); setInfoOpen((v) => !v); }} className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-xl text-white/60 transition hover:bg-white/10 hover:text-white">
              <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9">
                <circle cx="12" cy="12" r="9"/>
                <path d="M12 16v-4M12 8h.01"/>
              </svg>
            </button>

            {infoOpen ? (<div onClick={(e) => e.stopPropagation()} className="animate-hero-enter absolute bottom-0 start-14 z-[120] w-52 rounded-xl border border-hairline bg-card p-2.5 text-ink shadow-2xl">
                <p className="m-0 px-2 pb-1.5 text-[11.5px] font-medium text-ink-subtle">
                  Study Loop info
                </p>
                <Link href="/privacy" onClick={() => setInfoOpen(false)} className="block rounded-lg px-2.5 py-1.5 text-[13px] font-medium text-ink no-underline hover:bg-mist">
                  Privacy Policy
                </Link>
                <Link href="/cookies" onClick={() => setInfoOpen(false)} className="block rounded-lg px-2.5 py-1.5 text-[13px] font-medium text-ink no-underline hover:bg-mist">
                  Cookie Policy
                </Link>
              </div>) : null}
          </div>

          <Link href="/profile" title="Settings" aria-label="Open Settings" className={`flex h-9 w-9 cursor-pointer items-center justify-center rounded-xl transition ${activeRoute === "profile"
            ? "bg-white text-[#141414]"
            : "text-white/60 hover:bg-white/10 hover:text-white"}`}>
            <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9">
              <circle cx="12" cy="12" r="3"/>
              <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9c.26.6.79 1.02 1.44 1.1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1Z"/>
            </svg>
          </Link>

          <button type="button" data-tour="avatar" aria-label="Open student account menu" onClick={(e) => { e.stopPropagation(); setInfoOpen(false); setAvatarOpen((v) => !v); }} className="flex h-9 w-9 cursor-pointer items-center justify-center overflow-hidden rounded-full border border-white/15 bg-[#FCF08E] font-serif text-sm font-semibold text-[#141414] transition-transform hover:scale-105">
            {avatarPhotoUrl ? (
              <img src={avatarPhotoUrl} alt={profile.fullName} className="h-full w-full object-cover"/>
            ) : (
              initialLetter
            )}
          </button>

          {avatarOpen ? (<div onClick={(e) => e.stopPropagation()} className="animate-hero-enter absolute bottom-12 start-14 z-[120] w-64 rounded-2xl border border-hairline bg-card p-3 text-ink shadow-2xl">
              <div className="border-b border-hairline px-2 pb-2.5">
                <p className="m-0 font-serif text-[16px] font-semibold">
                  {profile.fullName}
                </p>
                <p className="m-0 font-mono text-[11.5px] text-teal">
                  /@{profile.username} · Lv.{levelInfo.level}
                </p>
              </div>
              <div className="mt-2 border-b border-hairline pb-2">
                <p className="m-0 mb-1.5 px-2 text-[10.5px] font-semibold tracking-wider text-ink-subtle uppercase">
                  Appearance
                </p>
                <div className="grid grid-cols-3 gap-1 rounded-xl bg-paper p-1">
                  {[
                    { id: "light", label: "Light" },
                    { id: "dark", label: "Dark" },
                    { id: "auto", label: "System" },
                  ].map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => {
                        setThemeMode(opt.id);
                        applyTheme(opt.id);
                      }}
                      className={`cursor-pointer rounded-lg py-1 text-[11.5px] font-semibold transition-colors ${
                        themeMode === opt.id
                          ? "bg-[#141414] text-white"
                          : "text-ink-muted hover:text-ink"
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>
              <div className="mt-1.5 space-y-0.5 text-[13px]">
                <Link href="/your-profile" onClick={() => setAvatarOpen(false)} className="block rounded-lg px-2.5 py-1.5 font-medium text-ink no-underline hover:bg-mist">
                  Your Profile
                </Link>
                <Link href="/profile" onClick={() => setAvatarOpen(false)} className="block rounded-lg px-2.5 py-1.5 font-medium text-ink no-underline hover:bg-mist">
                  Settings
                </Link>
                <Link href="/leaderboard" onClick={() => setAvatarOpen(false)} className="block rounded-lg px-2.5 py-1.5 font-medium text-ink no-underline hover:bg-mist">
                  Leaderboards
                </Link>
                <button
                  type="button"
                  onClick={() => {
                    setAvatarOpen(false);
                    setWalkthroughStep(0);
                  }}
                  className="block w-full cursor-pointer rounded-lg px-2.5 py-1.5 text-start font-medium text-ink hover:bg-mist"
                >
                  Interactive Tutorial
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setAvatarOpen(false);
                    setTourStep(0);
                  }}
                  className="block w-full cursor-pointer rounded-lg px-2.5 py-1.5 text-start font-medium text-ink hover:bg-mist"
                >
                  Video Tutorials
                </button>
                <Link href="/privacy" onClick={() => setAvatarOpen(false)} className="block rounded-lg px-2.5 py-1.5 font-medium text-ink no-underline hover:bg-mist">
                  Privacy Policy
                </Link>
                <SignOutButton className="w-full cursor-pointer rounded-lg px-2.5 py-1.5 text-start font-medium text-red-700 hover:bg-alert">
                  {t.nav.signOut}
                </SignOutButton>
              </div>
            </div>) : null}
        </div>
        </aside>

        {/* Desktop Collapsible Study Set Navigation Drawer (overflow-visible when open so Practice flyout never clips!) */}
        <aside
          data-tour="drawer"
          onMouseLeave={() => {
            if (!practicePinned) scheduleClosePracticeMenu();
          }}
          className={`hidden md:relative md:z-40 md:block md:h-full md:shrink-0 md:rounded-[18px] md:transition-[width,opacity] md:duration-300 md:ease-[cubic-bezier(0.22,1,0.36,1)] ${
            drawerOpen || drawerHovered
              ? "md:w-[232px] md:overflow-visible md:opacity-100"
              : "md:pointer-events-none md:w-0 md:overflow-hidden md:opacity-0"
          }`}
        >
          {renderSetDrawer(false)}
        </aside>
      </div>

      {/* Mobile Slide-Over Workspace Drawer */}
      {mobileNavOpen ? (<div role="dialog" aria-modal="true" onClick={(e) => {
                if (e.target === e.currentTarget)
                    setMobileNavOpen(false);
            }} className="fixed inset-0 z-50 flex bg-ink/35 backdrop-blur-[1px] md:hidden">
          {renderSetDrawer(true)}
        </div>) : null}

      {/* Main Column: Physically Detached Center Workspace Card (Curved Panel 2) */}
      <div className="flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden bg-paper md:rounded-[22px] md:border md:border-hairline md:shadow-[0_8px_34px_rgba(43,35,32,0.07)]">
        <header className="relative z-30 flex min-h-[52px] shrink-0 items-center justify-between gap-2 border-b border-hairline bg-paper px-3 pt-[env(safe-area-inset-top)] sm:px-5">
          <div className="flex min-w-0 flex-1 items-center gap-2">
            {/* Mobile Menu Button */}
            <button type="button" onClick={() => setMobileNavOpen(true)} aria-label="Open workspace menu" className="flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-lg border border-hairline bg-card text-ink md:hidden">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round">
                <path d="M4 6h16M4 12h16M4 18h16"/>
              </svg>
            </button>

            {/* Desktop Drawer Re-open */}
            {!drawerOpen ? (<button type="button" onClick={() => setDrawerOpen(true)} aria-label="Expand sidebar" className="hidden h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-lg border border-hairline bg-card text-ink md:flex">
                <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M9 18l6-6-6-6"/>
                </svg>
              </button>) : null}

            {activeRoute === "dashboard" ? (
              (() => {
                const todayLabel = new Date().toLocaleDateString("en-US", {
                  weekday: "short",
                  month: "short",
                  day: "numeric",
                });
                const todayIso = new Date().toISOString().slice(0, 10);
                const nextEvent = [...calendarEvents]
                  .filter((ev) => ev.eventDate >= todayIso)
                  .sort((a, b) => a.eventDate.localeCompare(b.eventDate))[0] ?? null;
                return (
                  <Link href="/calendar" className="inline-flex h-8 min-w-0 max-w-full items-center gap-2 overflow-hidden whitespace-nowrap rounded-full border border-hairline bg-card/85 px-2.5 text-[12px] text-ink no-underline transition-colors hover:border-ink/25 sm:px-3 sm:text-[12.5px]">
                    <span className="shrink-0 font-semibold text-ink">{todayLabel}</span>
                    <span className="hidden text-hairline sm:inline">|</span>
                    <span className="hidden truncate text-ink-muted sm:inline">
                      {nextEvent ? `Next: ${nextEvent.title}` : "No events coming up"}
                    </span>
                  </Link>
                );
              })()
            ) : (
              <>
                <Link href="/dashboard" className="min-w-0 truncate text-[15px] font-semibold tracking-tight text-ink no-underline hover:text-teal">
                  <span className="md:hidden">{mobileRouteTitle}</span>
                  <span className="hidden md:inline">{profile.fullName}</span>
                </Link>

                <button type="button" onClick={() => setSearchOpen(true)} aria-label="Search workspace" className={`ms-2 hidden h-8 shrink-0 cursor-pointer items-center gap-2 rounded-full border border-hairline bg-card px-3 text-[12px] text-ink-muted hover:border-teal/40 ${allowSideFinn && rightNenoOpen ? "xl:inline-flex" : "lg:inline-flex"}`}>
                  <span>{t.nav.searchSpace}</span>
                  <kbd className="rounded bg-paper px-1 font-mono text-[10px]">Ctrl+K</kbd>
                </button>
              </>
            )}
          </div>

          <div data-tour="topbar" className="flex shrink-0 items-center gap-1.5 sm:gap-2">
            <button type="button" onClick={() => setDaysOpen(true)} className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-full border border-hairline bg-card px-2.5 text-[11.5px] font-semibold text-ink hover:border-teal/40">
              <span className="h-2 w-2 rounded-full bg-teal"/>
              <span>{profile.daysHere}d</span>
              <span className="hidden text-teal sm:inline">
                · {profile.xpPoints} XP
              </span>
            </button>

            <button type="button" onClick={() => setUpgradeOpen(true)} className="inline-flex h-8 cursor-pointer items-center rounded-full border border-black/10 bg-[#BFEEF7] px-2.5 text-[11.5px] font-semibold text-[#141414] transition-all hover:-translate-y-0.5 hover:opacity-92 sm:px-3.5">
              {profile.planTier === "plus" ? "Plus" : "Upgrade"}
            </button>

            <div className="relative" onClick={(e) => e.stopPropagation()}>
              <button type="button" onClick={(e) => { e.stopPropagation(); setNotifOpen((v) => !v); }} title="Notifications" aria-label="Notifications" className="relative inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-full border border-hairline bg-card text-ink hover:border-teal/40">
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9">
                  <path d="M18 8a6 6 0 0 0-12 0c0 7-3 9-3 9h18s-3-2-3-9"/>
                  <path d="M13.73 21a2 2 0 0 1-3.46 0"/>
                </svg>
                {storedNotifications.filter((n) => !n.read).length > 0 ? (
                  <span className="absolute -top-0.5 -right-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-teal px-1 text-[9.5px] font-bold text-on">
                    {storedNotifications.filter((n) => !n.read).length}
                  </span>
                ) : null}
              </button>

              {notifOpen ? (
                <div className="animate-flyout absolute top-full right-0 z-50 mt-2 w-[min(20rem,calc(100vw-1.5rem))] rounded-2xl border border-hairline bg-card p-3.5 text-ink shadow-2xl">
                  <div className="mb-2 flex items-center justify-between border-b border-hairline pb-2">
                    <span className="font-serif text-[16px] font-medium text-ink">Notifications</span>
                    <button
                      type="button"
                      onClick={async () => {
                        await fetch("/api/notifications", {
                          method: "PATCH",
                          headers: { "Content-Type": "application/json" },
                          body: JSON.stringify({ markAllRead: true }),
                        });
                        triggerStudentRefresh();
                      }}
                      className="cursor-pointer border-0 bg-transparent text-[11.5px] font-medium text-teal hover:underline"
                    >
                      Mark all read
                    </button>
                  </div>
                  {storedNotifications.length === 0 ? (
                    <p className="py-5 text-center text-[12.5px] text-ink-muted">
                      All clear! Exam, birthday, and focus alerts will appear here.
                    </p>
                  ) : (
                    <div className="max-h-64 space-y-2 overflow-y-auto">
                      {storedNotifications.slice(0, 10).map((n) => (
                        <div key={n.id} className={`rounded-xl border p-2.5 text-[12px] ${n.read ? "border-hairline bg-paper/60" : "border-teal/35 bg-mist/45"}`}>
                          <div className="flex items-start justify-between gap-2">
                            <p className="m-0 font-semibold text-ink">{n.title}</p>
                            {!n.read && n.kind === "exam" ? (
                              <button
                                type="button"
                                onClick={async () => {
                                  const match = n.dedupeKey?.match(/^exam-(?:2h|1h|start)-(.+)$/);
                                  await Promise.all([
                                    fetch("/api/notifications", {
                                      method: "PATCH",
                                      headers: { "Content-Type": "application/json" },
                                      body: JSON.stringify({ id: n.id, read: true }),
                                    }),
                                    match?.[1]
                                      ? fetch("/api/calendar", {
                                          method: "PATCH",
                                          headers: { "Content-Type": "application/json" },
                                          body: JSON.stringify({ id: match[1], acknowledged: true }),
                                        })
                                      : Promise.resolve(),
                                  ]);
                                  triggerStudentRefresh();
                                }}
                                className="shrink-0 cursor-pointer rounded-md bg-teal px-2 py-0.5 text-[10.5px] font-medium text-on"
                              >
                                Got it
                              </button>
                            ) : null}
                          </div>
                          {n.body ? <p className="m-0 mt-1 text-ink-muted">{n.body}</p> : null}
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              ) : null}
            </div>

            <div className="hidden shrink-0 sm:block">
              <FocusTimerButton soundEnabled={profile.notificationPrefs?.sound} />
            </div>

            {allowSideFinn ? (<button type="button" onClick={() => setRightNenoOpen((v) => !v)} className={`hidden h-8 shrink-0 cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-full border px-3 text-[11.5px] font-semibold transition-colors lg:inline-flex ${rightNenoOpen
                ? "border-teal bg-mist text-teal"
                : "border-hairline bg-card text-ink hover:border-ink/30"}`}>
                <NenoLogo size={16}/>
                <span>{t.nav.sideFinn}</span>
              </button>) : null}
          </div>
        </header>

        <main className={`min-h-0 min-w-0 flex-1 overflow-x-hidden overscroll-contain pb-20 md:pb-0 ${mobileNavOpen ? "overflow-y-hidden" : "overflow-y-auto"}`}>
          <div className={activeRoute === "neno" ? "h-full w-full" : "mx-auto w-full max-w-[1160px] px-3.5 py-5 sm:px-6 sm:py-6"}>
            {children}
          </div>
        </main>

        {/* Mobile Bottom Navigation Bar */}
        <nav
          aria-label="Mobile navigation"
          className="fixed inset-x-0 bottom-0 z-40 grid grid-cols-5 border-t border-hairline bg-card/95 px-1 pt-1.5 pb-[max(0.45rem,env(safe-area-inset-bottom))] backdrop-blur-md md:hidden"
        >
          <Link
            href="/dashboard"
            className={`flex flex-col items-center justify-center gap-0.5 rounded-xl py-1 text-[10.5px] font-medium no-underline transition-colors ${
              activeRoute === "dashboard" ? "text-ink font-semibold" : "text-ink-muted hover:text-ink"
            }`}
          >
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={activeRoute === "dashboard" ? "2.2" : "1.8"} strokeLinecap="round" strokeLinejoin="round">
              <path d="M3 10.5L12 3l9 7.5V20a1 1 0 0 1-1 1h-5.5v-6h-5v6H4a1 1 0 0 1-1-1z" />
            </svg>
            <span>Home</span>
          </Link>

          <button
            type="button"
            onClick={() => setSearchOpen(true)}
            className="flex cursor-pointer flex-col items-center justify-center gap-0.5 rounded-xl border-0 bg-transparent py-1 text-[10.5px] font-medium text-ink-muted transition-colors hover:text-ink"
          >
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
              <circle cx="11" cy="11" r="7" />
              <path d="M21 21l-4.35-4.35" />
            </svg>
            <span>Search</span>
          </button>

          <Link
            href="/messages"
            className={`flex flex-col items-center justify-center gap-0.5 rounded-xl py-1 text-[10.5px] font-medium no-underline transition-colors ${
              activeRoute === "messages" ? "text-ink font-semibold" : "text-ink-muted hover:text-ink"
            }`}
          >
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={activeRoute === "messages" ? "2.2" : "1.8"} strokeLinecap="round" strokeLinejoin="round">
              <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
            </svg>
            <span>Chat</span>
          </Link>

          <Link
            href="/your-profile"
            className={`flex flex-col items-center justify-center gap-0.5 rounded-xl py-1 text-[10.5px] font-medium no-underline transition-colors ${
              activeRoute === "your-profile" ? "text-ink font-semibold" : "text-ink-muted hover:text-ink"
            }`}
          >
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={activeRoute === "your-profile" ? "2.2" : "1.8"} strokeLinecap="round" strokeLinejoin="round">
              <circle cx="12" cy="8" r="4" />
              <path d="M4 20c1.8-3.6 5-5.5 8-5.5s6.2 1.9 8 5.5" />
            </svg>
            <span>Profile</span>
          </Link>

          <Link
            href="/profile"
            className={`flex flex-col items-center justify-center gap-0.5 rounded-xl py-1 text-[10.5px] font-medium no-underline transition-colors ${
              activeRoute === "profile" ? "text-ink font-semibold" : "text-ink-muted hover:text-ink"
            }`}
          >
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={activeRoute === "profile" ? "2.2" : "1.8"} strokeLinecap="round" strokeLinejoin="round">
              <circle cx="12" cy="12" r="3" />
              <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9c.26.6.79 1.02 1.44 1.1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1Z" />
            </svg>
            <span>Settings</span>
          </Link>
        </nav>
      </div>

      {/* Right Side Finn Companion (Physically Separated Floating Curved Panel 3) */}
      {allowSideFinn ? (<Suspense fallback={null}>
          <RightNenoSidebar open={rightNenoOpen} onOpen={() => setRightNenoOpen(true)} onClose={() => setRightNenoOpen(false)} courses={courses} folders={folders} documents={documents} language={profile.language}/>
        </Suspense>) : null}

      {/* Study Loop Video Tutorials Modal */}
      <TutorialsModal open={tourStep >= 0} onClose={() => setTourStep(-1)} />

      {/* Smooth Interactive Spotlight Walkthrough Tutorial */}
      <SpotlightTutorial step={walkthroughStep} onStepChange={setWalkthroughStep} />

      {/* Bottom-to-Top Add Materials Modal */}
      <AddMaterialsModal open={uploadModalOpen} onClose={() => setUploadModalOpen(false)} userId={profile.id} courses={courses} folders={folders} defaultCourseId={activeCourseId}/>

      {/* Video-style Spotlight Search Modal */}
      <SpotlightSearchModal open={searchOpen} onClose={() => setSearchOpen(false)} courses={courses} folders={folders} documents={documents} videos={videos} chatSessions={chatSessions}/>

      {/* Upgrade / Subscription Modal */}
      {upgradeOpen ? (<div role="dialog" aria-modal="true" aria-label="Choose your Study Loop plan" onClick={(e) => {
                if (e.target === e.currentTarget)
                    setUpgradeOpen(false);
            }} className="fixed inset-0 z-[130] flex items-end justify-center bg-black/50 p-3 backdrop-blur-[2px] sm:items-center sm:p-5">
          <div className="animate-slide-up relative max-h-[92vh] w-full max-w-[920px] overflow-y-auto rounded-[24px] border border-hairline bg-card p-5 text-ink shadow-2xl sm:p-6">
            <button
              type="button"
              onClick={() => setUpgradeOpen(false)}
              aria-label="Close upgrade modal"
              className="absolute top-4 right-4 z-10 flex h-8 w-8 cursor-pointer items-center justify-center rounded-full border border-hairline bg-paper text-[14px] text-ink-muted hover:bg-mist hover:text-ink"
            >
              ✕
            </button>
            <PlanComparison currentTier={profile.planTier} compact />
          </div>
        </div>) : null}

      {/* Streak, XP & Consistency Summary Modal */}
      {daysOpen ? (<div role="dialog" aria-modal="true" onClick={(e) => {
                if (e.target === e.currentTarget)
                    setDaysOpen(false);
            }} className="fixed inset-0 z-50 flex items-end justify-center bg-ink/35 p-4 sm:items-center">
          <div className="animate-slide-up w-full max-w-[540px] rounded-2xl border border-hairline bg-card p-6 shadow-2xl">
            <div className="flex items-start justify-between gap-2 border-b border-hairline pb-3">
              <div>
                <p className="m-0 text-[12px] font-semibold text-teal">
                  Level {levelInfo.level} · {levelInfo.title}
                </p>
                <h2 className="mt-0.5 mb-0 font-serif text-[22px] font-medium text-ink">
                  {profile.daysHere} {profile.daysHere === 1 ? "Day" : "Days"} · {profile.xpPoints} XP
                </h2>
              </div>
              <button type="button" onClick={() => setDaysOpen(false)} className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg border border-hairline bg-paper">
                ✕
              </button>
            </div>

            <div className="mt-4">
              <div className="mb-1 flex justify-between text-xs text-ink-muted">
                <span>Level Progress</span>
                <span>{profile.xpPoints} / {levelInfo.nextLevelXp} XP</span>
              </div>
              <div className="h-2.5 overflow-hidden rounded-full bg-paper">
                <div className="h-full bg-teal" style={{ width: `${levelInfo.progressPct}%` }}/>
              </div>
            </div>

            <div className="mt-4 max-h-[220px] space-y-2 overflow-y-auto">
              {activities.slice(0, 8).map((act) => (<div key={act.id} className="flex items-center justify-between rounded-lg border border-hairline bg-paper px-3 py-2 text-xs">
                  <span className="font-medium text-ink">{act.title}</span>
                  <span className="text-ink-muted">
                    {new Date(act.createdAt).toLocaleDateString()}
                  </span>
                </div>))}
            </div>
          </div>
        </div>) : null}
    </div>);
}
