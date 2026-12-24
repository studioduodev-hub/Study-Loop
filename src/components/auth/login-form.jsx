import Link from "@/lib/navigation";
import { useRouter, useSearchParams } from "@/lib/navigation";
import { useState } from "react";
import { createPortal } from "react-dom";
import { z } from "zod";
import { createClient } from "@/lib/supabase/client";
import { useStudent } from "@/lib/student/StudentProvider";

const loginSchema = z.object({
  email: z.string().trim().email("Please enter a valid email address."),
  password: z.string().min(6, "Password must be at least 6 characters."),
});

export function LoginForm() {
  const { refreshStudentData } = useStudent();
  const router = useRouter();
  const searchParams = useSearchParams();
  const verified = searchParams.get("verified") === "1";
  const callbackError = searchParams.get("error");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [enteringPortal, setEnteringPortal] = useState(false);
  const [errorMsg, setErrorMsg] = useState(
    callbackError === "verification_failed"
      ? "This verification link has expired. Please request a new code and try again."
      : "",
  );

  async function handleSubmit(event) {
    event.preventDefault();
    setErrorMsg("");
    const parsed = loginSchema.safeParse({ email, password });
    if (!parsed.success) {
      setErrorMsg(parsed.error.issues[0]?.message ?? "Check your login details.");
      return;
    }

    setSubmitting(true);
    try {
      const supabase = createClient();
      if (!supabase) {
        setErrorMsg("Login is not configured right now. Please try again later.");
        return;
      }
      const { error } = await supabase.auth.signInWithPassword({
        email: parsed.data.email,
        password: parsed.data.password,
      });
      if (error) {
        setErrorMsg("Incorrect email or password. Please check your details and try again.");
        return;
      }

      // Clean blank white fade straight into personalized "Welcome back, <Name>" reveal
      if (typeof window !== "undefined") {
        window.sessionStorage.setItem("sl_just_logged_in", "1");
        window.sessionStorage.removeItem("sl_welcome_shown");
      }
      setEnteringPortal(true);
      await refreshStudentData();
      window.setTimeout(() => {
        router.push("/dashboard");
      }, 360);
    } catch {
      setErrorMsg("A network error occurred. Please try again.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="relative flex flex-col gap-5">
      {enteringPortal && typeof document !== "undefined"
        ? createPortal(
            <div
              aria-hidden="true"
              className="fixed inset-0 z-[300] h-[100dvh] w-screen bg-paper transition-opacity duration-200"
            />,
            document.body,
          )
        : null}

      <form onSubmit={handleSubmit} noValidate className="flex flex-col gap-4">
        {verified ? (
          <p role="status" className="m-0 rounded-xl border border-teal/30 bg-mist px-4 py-3 text-[14.5px] font-medium text-ink">
            Verified! Sign in below to enter Study Loop by Marc.
          </p>
        ) : null}

        {errorMsg ? (
          <div
            role="alert"
            className="animate-slide-up rounded-2xl border border-hairline bg-alert px-4 py-3.5 text-[14.5px] font-medium text-ink"
          >
            {errorMsg}
          </div>
        ) : null}

        <div>
          <label htmlFor="login-email" className="mb-1.5 block text-[13.5px] font-medium text-ink">
            Your Email
          </label>
          <div className="relative flex items-center">
            <svg
              width="16"
              height="16"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.5"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
              className="pointer-events-none absolute left-3.5 text-ink-subtle"
            >
              <rect x="3" y="5" width="18" height="14" rx="2" />
              <path d="M3 7l9 6 9-6" />
            </svg>
            <input
              id="login-email"
              name="email"
              type="email"
              autoComplete="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="Enter your email"
              className="min-h-[48px] w-full rounded-xl border border-hairline bg-card pr-3.5 pl-10 text-[15.5px] text-ink transition-colors duration-150 placeholder:text-ink-subtle focus:border-teal focus:outline-none"
            />
          </div>
        </div>

        <div>
          <label htmlFor="login-password" className="mb-1.5 block text-[13.5px] font-medium text-ink">
            Your Password
          </label>
          <div className="relative flex items-center">
            <svg
              width="16"
              height="16"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.5"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
              className="pointer-events-none absolute left-3.5 text-ink-subtle"
            >
              <rect x="4" y="11" width="16" height="10" rx="2" />
              <path d="M8 11V7a4 4 0 0 1 8 0v4" />
            </svg>
            <input
              id="login-password"
              name="password"
              type={showPassword ? "text" : "password"}
              autoComplete="current-password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Enter your password"
              className="min-h-[48px] w-full rounded-xl border border-hairline bg-card pr-16 pl-10 text-[15.5px] text-ink transition-colors duration-150 placeholder:text-ink-subtle focus:border-teal focus:outline-none"
            />
            <button
              type="button"
              onClick={() => setShowPassword((prev) => !prev)}
              className="absolute right-2 cursor-pointer rounded-md px-2 py-1 text-[13px] font-medium text-ink-muted hover:text-ink"
            >
              {showPassword ? "Hide" : "Show"}
            </button>
          </div>
        </div>

        <button
          type="submit"
          disabled={submitting || enteringPortal}
          className="mt-2 min-h-[48px] w-full cursor-pointer rounded-full bg-ink px-6 text-[15.5px] font-medium text-paper transition-[transform,opacity] duration-150 hover:-translate-y-0.5 hover:opacity-90 active:scale-[0.98] disabled:opacity-60"
        >
          {submitting || enteringPortal ? "Opening..." : "Log in"}
        </button>

        <p className="mt-1 mb-0 text-center text-[14.5px] text-ink-muted">
          Don&apos;t have an account?{" "}
          <Link href="/signup" className="font-medium text-teal no-underline hover:underline">
            Sign up
          </Link>
        </p>
      </form>
    </div>
  );
}
