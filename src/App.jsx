import { Suspense, lazy, useEffect, useState } from "react";
import {
  Link,
  Navigate,
  Route,
  Routes,
  useNavigate,
  useLocation,
  useParams,
  useSearchParams,
} from "react-router-dom";
import { z } from "zod";
import { AuthShell } from "@/components/auth/auth-shell";
import { LoginForm } from "@/components/auth/login-form";
import { ResetForm } from "@/components/auth/reset-form";
import { SignupForm } from "@/components/auth/signup-form";
import { DashboardOverview } from "@/components/dashboard/dashboard-overview";
import { NenoLogo } from "@/components/dashboard/neno-logo";
import { LandingPage } from "@/components/home/landing-page";
import { StudyLoopLogo } from "@/components/home/study-loop-logo";
import { OnboardingWizard } from "@/components/onboarding/onboarding-wizard";
import { OfflineBanner } from "@/components/layout/offline-banner";
import { SplashScreen } from "@/components/layout/splash-screen";
import { StudyLoopMark, getSavedLogoVariant } from "@/components/home/study-loop-logo";
import { useStudent } from "@/lib/student/StudentProvider";
import { createClient } from "@/lib/supabase/client";

const CourseWorkspace = lazy(() => import("@/components/course/course-workspace").then((m) => ({ default: m.CourseWorkspace })));
const DocumentDetail = lazy(() => import("@/components/documents/document-detail").then((m) => ({ default: m.DocumentDetail })));
const DocumentsStudio = lazy(() => import("@/components/documents/documents-studio").then((m) => ({ default: m.DocumentsStudio })));
const FlashcardsStudio = lazy(() => import("@/components/flashcards/flashcards-studio").then((m) => ({ default: m.FlashcardsStudio })));
const GamesStudio = lazy(() => import("@/components/games/games-studio").then((m) => ({ default: m.GamesStudio })));
const LecturesStudio = lazy(() => import("@/components/lectures/lectures-studio").then((m) => ({ default: m.LecturesStudio })));
const AudioRecapsStudio = lazy(() => import("@/components/audio-recaps/audio-recaps-studio").then((m) => ({ default: m.AudioRecapsStudio })));
const MessagesStudio = lazy(() => import("@/components/messages/messages-studio").then((m) => ({ default: m.MessagesStudio })));
const CalendarStudio = lazy(() => import("@/components/calendar/calendar-studio").then((m) => ({ default: m.CalendarStudio })));
const QuizStudio = lazy(() => import("@/components/quizzes/quiz-studio").then((m) => ({ default: m.QuizStudio })));
const NenoWorkspace = lazy(() => import("@/components/neno/neno-workspace").then((m) => ({ default: m.NenoWorkspace })));
const ProfileEditor = lazy(() => import("@/components/profile/profile-editor").then((m) => ({ default: m.ProfileEditor })));
const StudyPlanStudio = lazy(() => import("@/components/study-plan/study-plan-studio").then((m) => ({ default: m.StudyPlanStudio })));
const HighlightsStudio = lazy(() => import("@/components/highlights/highlights-studio").then((m) => ({ default: m.HighlightsStudio })));
const EssayGraderStudio = lazy(() => import("@/components/grader/essay-grader-studio").then((m) => ({ default: m.EssayGraderStudio })));
const ExplainerVideosStudio = lazy(() => import("@/components/videos/explainer-videos-studio").then((m) => ({ default: m.ExplainerVideosStudio })));
const MiniAppsStudio = lazy(() => import("@/components/mini-apps/mini-apps-studio").then((m) => ({ default: m.MiniAppsStudio })));
const TutorMeStudio = lazy(() => import("@/components/tutor/tutor-me-studio").then((m) => ({ default: m.TutorMeStudio })));
const YourProfilePage = lazy(() => import("@/components/profile/your-profile-page").then((m) => ({ default: m.YourProfilePage })));
const LeaderboardHub = lazy(() => import("@/components/profile/leaderboard-hub").then((m) => ({ default: m.LeaderboardHub })));
const CookiesPolicyPage = lazy(() => import("@/components/legal/legal-pages").then((m) => ({ default: m.CookiesPolicyPage })));
const PrivacyPolicyPage = lazy(() => import("@/components/legal/legal-pages").then((m) => ({ default: m.PrivacyPolicyPage })));

function WorkspaceLoadingScreen() {
  const logoVariant = getSavedLogoVariant();
  return (
    <div
      role="status"
      aria-label="Loading Study Loop"
      className="flex min-h-screen flex-col items-center justify-center bg-paper px-6 text-center text-ink"
    >
      <div className="flex items-center gap-4">
        <div className="flex h-12 w-12 items-center justify-center">
          <StudyLoopMark variant={logoVariant} size={46} />
        </div>
        <span aria-hidden="true" className="h-10 w-[2px] rounded-full bg-teal/55" />
        <span className="animate-splash-shine font-serif text-[34px] font-semibold tracking-[-0.03em] sm:text-[42px]">
          Study Loop
        </span>
      </div>
    </div>
  );
}

function ProtectedRoute({ children }) {
  const { loading, status, data } = useStudent();
  const location = useLocation();

  if (loading) {
    return <WorkspaceLoadingScreen />;
  }
  if (status === "unauthenticated" || !data) {
    const safeNext =
      location.pathname.startsWith("/") && !location.pathname.startsWith("//")
        ? `?next=${encodeURIComponent(location.pathname + location.search)}`
        : "";
    return <Navigate to={`/login${safeNext}`} replace />;
  }
  if (status === "onboarding") {
    return <Navigate to="/onboarding" replace />;
  }

  return <Suspense fallback={<WorkspaceLoadingScreen />}>{children(data)}</Suspense>;
}

function HomeRoute() {
  const { status } = useStudent();
  return <LandingPage isSignedIn={status !== "unauthenticated"} />;
}

function LoginRoute() {
  const { loading, status } = useStudent();
  if (!loading && status === "ready") {
    return <Navigate to="/dashboard" replace />;
  }
  if (!loading && status === "onboarding") {
    return <Navigate to="/onboarding" replace />;
  }

  return (
    <AuthShell
      title="Welcome back to Study Loop"
      subtitle="Continue with your email."
    >
      <LoginForm />
    </AuthShell>
  );
}

function SignupRoute() {
  const { loading, status } = useStudent();
  if (!loading && status === "ready") {
    return <Navigate to="/dashboard" replace />;
  }

  return (
    <AuthShell
      title="Create your Study Loop account"
      subtitle="Start with your email."
    >
      <SignupForm />
    </AuthShell>
  );
}

function ResetRoute() {
  const { loading, status } = useStudent();
  if (loading) return <WorkspaceLoadingScreen />;

  if (status === "unauthenticated") {
    return (
      <AuthShell
        title="Sign in to update password"
        subtitle="Password settings are only available once you are inside your Study Loop account."
      >
        <div className="flex flex-col items-center gap-4 text-center">
          <Link
            to="/login"
            className="inline-flex min-h-[46px] w-full items-center justify-center rounded-full bg-ink px-6 text-[15px] font-medium text-paper no-underline transition-[transform,opacity] duration-200 hover:-translate-y-0.5 hover:opacity-90"
          >
            Go to Log in
          </Link>
        </div>
      </AuthShell>
    );
  }

  return (
    <AuthShell
      title="Update your password"
      subtitle="Choose a new password for your signed-in Study Loop account."
    >
      <ResetForm />
    </AuthShell>
  );
}

function OnboardingRoute() {
  const { loading, status, onboardingInitial } = useStudent();
  if (loading) return <WorkspaceLoadingScreen />;
  if (status === "unauthenticated") return <Navigate to="/login" replace />;
  if (status === "ready") return <Navigate to="/dashboard" replace />;
  if (!onboardingInitial) return <Navigate to="/login" replace />;

  return <OnboardingWizard {...onboardingInitial} />;
}

function AuthCallbackRoute() {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const { refreshStudentData } = useStudent();

  useEffect(() => {
    let cancelled = false;

    async function completeAuth() {
      const supabase = createClient();
      if (!supabase) {
        navigate("/login?error=missing_env", { replace: true });
        return;
      }

      const code = searchParams.get("code");
      const tokenHash = searchParams.get("token_hash");
      const type = searchParams.get("type");
      const rawNext = searchParams.get("next");
      const nextPath =
        rawNext && rawNext.startsWith("/") && !rawNext.startsWith("//")
          ? rawNext
          : "/dashboard";

      if (code) {
        const { error } = await supabase.auth.exchangeCodeForSession(code);
        if (!cancelled && !error) {
          await refreshStudentData();
          navigate(nextPath, { replace: true });
          return;
        }
      }

      if (tokenHash && type) {
        const { error } = await supabase.auth.verifyOtp({
          type,
          token_hash: tokenHash,
        });
        if (!cancelled && !error) {
          await refreshStudentData();
          navigate(nextPath, { replace: true });
          return;
        }
      }

      const {
        data: { session },
      } = await supabase.auth.getSession();
      if (!cancelled && session) {
        await refreshStudentData();
        navigate(nextPath, { replace: true });
        return;
      }

      if (!cancelled) {
        navigate("/login?error=verification_failed", { replace: true });
      }
    }

    void completeAuth();
    return () => {
      cancelled = true;
    };
  }, [navigate, refreshStudentData, searchParams]);

  return <WorkspaceLoadingScreen label="Completing sign-in..." />;
}

function SignOutRoute() {
  const navigate = useNavigate();
  const { refreshStudentData } = useStudent();

  useEffect(() => {
    async function run() {
      const supabase = createClient();
      if (supabase) await supabase.auth.signOut();
      await refreshStudentData();
      navigate("/login", { replace: true });
    }
    void run();
  }, [navigate, refreshStudentData]);

  return <WorkspaceLoadingScreen label="Signing out..." />;
}

function DocumentsRoute({ data }) {
  const [searchParams] = useSearchParams();
  return (
    <DocumentsStudio
      data={data}
      initialDocId={searchParams.get("doc") || undefined}
      initialSetId={searchParams.get("set") || undefined}
      initialFolderId={searchParams.get("folder") || undefined}
    />
  );
}

function DocumentDetailRoute({ data }) {
  const { id } = useParams();
  const cachedDoc = data.documents.find((d) => d.id === id);
  const [fetchedDoc, setFetchedDoc] = useState(null);
  const [resolving, setResolving] = useState(!cachedDoc);

  useEffect(() => {
    if (cachedDoc || !id) {
      setResolving(false);
      return;
    }
    let cancelled = false;
    async function fetchOne() {
      setResolving(true);
      try {
        const supabase = createClient();
        if (!supabase) return;
        const { data: row } = await supabase
          .from("materials")
          .select("id, course_id, folder_id, title, status, file_type, editable, rich_content, updated_at")
          .eq("id", id)
          .maybeSingle();
        if (!cancelled && row) {
          const courseTitle =
            data.courses.find((c) => c.id === row.course_id)?.title ?? "Course";
          setFetchedDoc({
            id: row.id,
            courseId: row.course_id,
            courseTitle,
            folderId: row.folder_id ?? null,
            title: row.title,
            status: row.status,
            fileType: row.file_type ?? "txt",
            editable: Boolean(row.editable),
            richContent: row.rich_content ?? "",
            updatedAt: row.updated_at ?? new Date().toISOString(),
          });
        }
      } finally {
        if (!cancelled) setResolving(false);
      }
    }
    void fetchOne();
    return () => {
      cancelled = true;
    };
  }, [cachedDoc, id, data.courses]);

  const doc = cachedDoc || fetchedDoc;

  if (resolving && !doc) {
    return <WorkspaceLoadingScreen label="Opening document..." />;
  }

  if (!doc) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-4 bg-paper px-4 text-center text-ink">
        <h1 className="m-0 font-serif text-2xl">Document not found</h1>
        <p className="m-0 text-sm text-ink-muted">
          This material may have been deleted or belongs to another study set.
        </p>
        <Link
          to="/documents"
          className="rounded-full bg-teal px-5 py-2 text-sm font-medium text-on no-underline"
        >
          Back to Materials
        </Link>
      </div>
    );
  }

  return <DocumentDetail data={data} document={doc} />;
}

function NenoRoute({ data }) {
  const [searchParams] = useSearchParams();
  return (
    <NenoWorkspace
      data={data}
      initialDocId={searchParams.get("doc") || undefined}
      initialQuestion={searchParams.get("q") || undefined}
    />
  );
}

function GamesRoute({ data }) {
  const [searchParams] = useSearchParams();
  const rawTab = searchParams.get("tab");
  const tab =
    rawTab === "wordguess" || rawTab === "wordfind" ? "wordguess" : "chess";
  const room = searchParams.get("room") || undefined;

  return (
    <GamesStudio
      key={`${tab}-${room ?? ""}`}
      data={data}
      initialTab={tab}
      initialRoomCode={room}
    />
  );
}

function ProfileRoute({ data }) {
  const [searchParams] = useSearchParams();
  return (
    <ProfileEditor
      data={data}
      initialTab={searchParams.get("tab") || undefined}
    />
  );
}

const uuidSchema = z.string().uuid();

function CourseRoute({ data }) {
  const { id } = useParams();
  const [courseState, setCourseState] = useState({
    loading: true,
    course: null,
    materials: [],
  });

  useEffect(() => {
    let cancelled = false;

    async function loadCourse() {
      const supabase = createClient();
      const validId = uuidSchema.safeParse(id);
      if (!supabase || !validId.success) {
        if (!cancelled) {
          setCourseState({ loading: false, course: null, materials: [] });
        }
        return;
      }

      const [{ data: course }, { data: materialRows }] = await Promise.all([
        supabase
          .from("courses")
          .select("id, owner_id, title")
          .eq("id", validId.data)
          .maybeSingle(),
        supabase
          .from("materials")
          .select("id, title, storage_path, status")
          .eq("course_id", validId.data)
          .order("title", { ascending: true }),
      ]);

      if (!cancelled) {
        setCourseState({
          loading: false,
          course,
          materials: (materialRows ?? []).map((row) => ({
            id: row.id,
            title: row.title,
            storagePath: row.storage_path,
            status: row.status,
          })),
        });
      }
    }

    void loadCourse();
    return () => {
      cancelled = true;
    };
  }, [id]);

  if (courseState.loading) {
    return <WorkspaceLoadingScreen label="Opening course workspace..." />;
  }

  if (!courseState.course) {
    return (
      <div className="min-h-screen bg-paper text-ink">
        <header className="border-b border-hairline bg-paper">
          <div className="mx-auto flex h-16 max-w-[960px] items-center justify-between px-4 sm:px-6">
            <Link to="/" className="shrink-0 rounded-md no-underline">
              <StudyLoopLogo />
            </Link>
            <Link
              to="/dashboard"
              className="rounded-full border border-hairline bg-card px-4 py-1.5 text-[14px] font-medium text-ink no-underline hover:bg-mist"
            >
              Back to dashboard
            </Link>
          </div>
        </header>
        <main className="mx-auto max-w-[560px] px-4 py-16 text-center">
          <h1 className="m-0 font-serif text-[30px] font-medium text-ink">
            Course unavailable
          </h1>
          <p className="mt-2 mb-6 text-[15px] text-ink-muted">
            This course does not exist or you are not a member yet. Ask the
            course owner to add you to this course.
          </p>
          <Link
            to="/dashboard"
            className="inline-flex min-h-[44px] items-center rounded-full bg-teal px-6 text-[14px] font-medium text-on no-underline hover:opacity-95"
          >
            Go to dashboard
          </Link>
        </main>
      </div>
    );
  }

  const isOwner = courseState.course.owner_id === data.profile.id;
  return (
    <CourseWorkspace
      courseId={courseState.course.id}
      title={courseState.course.title}
      isOwner={isOwner}
      userId={data.profile.id}
      materials={courseState.materials}
    />
  );
}

export default function App() {
  const { loading } = useStudent();
  const [splashDone, setSplashDone] = useState(() => {
    if (typeof window === "undefined") return true;
    return window.sessionStorage.getItem("sl_splash_shown") === "1";
  });

  function handleSplashDone() {
    if (typeof window !== "undefined") {
      window.sessionStorage.setItem("sl_splash_shown", "1");
    }
    setSplashDone(true);
  }

  return (
    <>
      {!splashDone ? (
        <SplashScreen ready={!loading} onDone={handleSplashDone} />
      ) : null}
      <OfflineBanner />
      <Routes>
      <Route path="/" element={<HomeRoute />} />
      <Route path="/privacy" element={<PrivacyPolicyPage />} />
      <Route path="/cookies" element={<CookiesPolicyPage />} />
      <Route path="/login" element={<LoginRoute />} />
      <Route path="/signup" element={<SignupRoute />} />
      <Route path="/reset" element={<ResetRoute />} />
      <Route path="/onboarding" element={<OnboardingRoute />} />
      <Route path="/auth/callback" element={<AuthCallbackRoute />} />
      <Route path="/auth/signout" element={<SignOutRoute />} />

      <Route
        path="/dashboard"
        element={<ProtectedRoute>{(data) => <DashboardOverview data={data} />}</ProtectedRoute>}
      />
      <Route
        path="/documents"
        element={<ProtectedRoute>{(data) => <DocumentsRoute data={data} />}</ProtectedRoute>}
      />
      <Route
        path="/documents/:id"
        element={<ProtectedRoute>{(data) => <DocumentDetailRoute data={data} />}</ProtectedRoute>}
      />
      <Route
        path="/neno"
        element={<ProtectedRoute>{(data) => <NenoRoute data={data} />}</ProtectedRoute>}
      />
      <Route
        path="/study-plan"
        element={<ProtectedRoute>{(data) => <StudyPlanStudio data={data} />}</ProtectedRoute>}
      />
      <Route
        path="/flashcards"
        element={<ProtectedRoute>{(data) => <FlashcardsStudio data={data} />}</ProtectedRoute>}
      />
      <Route
        path="/lectures"
        element={<ProtectedRoute>{(data) => <LecturesStudio data={data} />}</ProtectedRoute>}
      />
      <Route
        path="/audio-recaps"
        element={<ProtectedRoute>{(data) => <AudioRecapsStudio data={data} />}</ProtectedRoute>}
      />
      <Route
        path="/games"
        element={<ProtectedRoute>{(data) => <GamesRoute data={data} />}</ProtectedRoute>}
      />
      <Route
        path="/messages"
        element={<ProtectedRoute>{(data) => <MessagesStudio data={data} />}</ProtectedRoute>}
      />
      <Route
        path="/calendar"
        element={<ProtectedRoute>{(data) => <CalendarStudio data={data} />}</ProtectedRoute>}
      />
      <Route
        path="/quizzes"
        element={<ProtectedRoute>{(data) => <QuizStudio data={data} />}</ProtectedRoute>}
      />
      <Route
        path="/highlights"
        element={<ProtectedRoute>{(data) => <HighlightsStudio data={data} />}</ProtectedRoute>}
      />
      <Route
        path="/assignment-grader"
        element={<ProtectedRoute>{(data) => <EssayGraderStudio data={data} />}</ProtectedRoute>}
      />
      <Route
        path="/videos"
        element={<ProtectedRoute>{(data) => <ExplainerVideosStudio data={data} />}</ProtectedRoute>}
      />
      <Route
        path="/mini-apps"
        element={<ProtectedRoute>{(data) => <MiniAppsStudio data={data} />}</ProtectedRoute>}
      />
      <Route
        path="/tutor-me"
        element={<ProtectedRoute>{(data) => <TutorMeStudio data={data} />}</ProtectedRoute>}
      />
      <Route
        path="/your-profile"
        element={<ProtectedRoute>{(data) => <YourProfilePage data={data} />}</ProtectedRoute>}
      />
      <Route
        path="/leaderboard"
        element={<ProtectedRoute>{(data) => <LeaderboardHub data={data} />}</ProtectedRoute>}
      />
      <Route
        path="/profile"
        element={<ProtectedRoute>{(data) => <ProfileRoute data={data} />}</ProtectedRoute>}
      />
      <Route
        path="/courses/:id"
        element={<ProtectedRoute>{(data) => <CourseRoute data={data} />}</ProtectedRoute>}
      />

      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
    </>
  );
}
