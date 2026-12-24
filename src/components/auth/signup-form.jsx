import Link from "@/lib/navigation";
import { useRouter } from "@/lib/navigation";
import { useEffect, useState } from "react";
import { z } from "zod";
import { createClient } from "@/lib/supabase/client";
import { useStudent } from "@/lib/student/StudentProvider";

const signupSchema = z
  .object({
    fullName: z.string().trim().min(2, "Enter your full name."),
    email: z.string().trim().email("Enter a valid Gmail / email address."),
    password: z
      .string()
      .min(8, "Password must be at least 8 characters.")
      .regex(/[A-Z]/, "Tip: Include at least 1 uppercase letter (e.g. A–Z).")
      .regex(/[a-z0-9]/, "Include lowercase letters or numbers as well."),
    confirmPassword: z.string(),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: "Both passwords do not match — enter the exact same password in both boxes.",
    path: ["confirmPassword"],
  });

const OTP_WINDOW_SECONDS = 240; // Strictly 4 minutes

export function SignupForm() {
  const { refreshStudentData } = useStudent();
  const router = useRouter();
  const [step, setStep] = useState("form"); // form | otp
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");
  const [statusMsg, setStatusMsg] = useState("");

  // 6-Digit OTP Verification state with strict 4-minute (240s) countdown
  const [otpCode, setOtpCode] = useState("");
  const [secondsLeft, setSecondsLeft] = useState(OTP_WINDOW_SECONDS);
  const [verifying, setVerifying] = useState(false);
  const [resending, setResending] = useState(false);

  useEffect(() => {
    if (step !== "otp" || secondsLeft <= 0) return;
    const timer = window.setInterval(() => {
      setSecondsLeft((prev) => (prev <= 1 ? 0 : prev - 1));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [step, secondsLeft]);

  const passwordsMismatch =
    confirmPassword.length > 0 && password !== confirmPassword;
  const needsUppercaseHint = password.length > 0 && !/[A-Z]/.test(password);

  async function handleSubmit(event) {
    event.preventDefault();
    setErrorMsg("");
    setStatusMsg("");
    const parsed = signupSchema.safeParse({
      fullName,
      email,
      password,
      confirmPassword,
    });
    if (!parsed.success) {
      setErrorMsg(parsed.error.issues[0]?.message ?? "Please check your signup details.");
      return;
    }

    const supabase = createClient();
    if (!supabase) {
      setErrorMsg("Study Loop by Marc config missing in .env.local.");
      return;
    }

    setSubmitting(true);
    try {
      const { data, error } = await supabase.auth.signUp({
        email: parsed.data.email,
        password: parsed.data.password,
        options: {
          data: {
            full_name: parsed.data.fullName,
            first_name: parsed.data.fullName.split(/\s+/)[0] || parsed.data.fullName,
          },
        },
      });
      if (error) {
        if (error.message.toLowerCase().includes("rate limit")) {
          setErrorMsg("Study Loop mail server limit reached — configure custom SMTP in Supabase Dashboard so 6-digit OTPs go straight to your main inbox.");
        } else {
          setErrorMsg(error.message);
        }
        return;
      }

      if (data.session) {
        await refreshStudentData();
        router.push("/onboarding");
        return;
      }

      setEmail(parsed.data.email);
      setOtpCode("");
      setSecondsLeft(OTP_WINDOW_SECONDS);
      setStep("otp");
      setStatusMsg(
        `We sent a verification OTP to ${parsed.data.email}. Check your main inbox — expires in 4 minutes.`,
      );
    } finally {
      setSubmitting(false);
    }
  }

  async function handleVerifyOtp(event) {
    event.preventDefault();
    setErrorMsg("");
    setStatusMsg("");

    if (secondsLeft <= 0) {
      setErrorMsg("This OTP expired after 4 minutes. Request a fresh code below.");
      return;
    }
    const cleanOtp = otpCode.replace(/\D/g, "").slice(0, 8);
    if (cleanOtp.length < 6) {
      setErrorMsg("Enter the full verification OTP code from your email.");
      return;
    }

    const supabase = createClient();
    if (!supabase) return;

    setVerifying(true);
    try {
      const { error } = await supabase.auth.verifyOtp({
        email: email.trim(),
        token: cleanOtp,
        type: "signup",
      });
      if (error) {
        setErrorMsg("That OTP is invalid or expired. Double-check or request a new code.");
        return;
      }
      await refreshStudentData();
      router.push("/onboarding");
    } finally {
      setVerifying(false);
    }
  }

  async function handleResendOtp() {
    const supabase = createClient();
    if (!supabase || resending) return;
    setResending(true);
    setErrorMsg("");
    setStatusMsg("");
    try {
      const { error } = await supabase.auth.resend({
        type: "signup",
        email: email.trim(),
      });
      if (error) {
        setErrorMsg(error.message);
        return;
      }
      setSecondsLeft(OTP_WINDOW_SECONDS);
      setOtpCode("");
      setStatusMsg("Sent a fresh Study Loop by Marc verification OTP. Valid for 4 minutes.");
    } finally {
      setResending(false);
    }
  }

  if (step === "otp") {
    const mm = Math.floor(secondsLeft / 60);
    const ss = String(secondsLeft % 60).padStart(2, "0");
    return (
      <form onSubmit={handleVerifyOtp} noValidate className="flex flex-col gap-4">
        <div className="rounded-2xl border border-teal/35 bg-mist/60 p-4 text-center">
          <p className="m-0 text-[12px] font-semibold tracking-wider text-teal uppercase">
            Study Loop by Marc
          </p>
          <p className="m-0 mt-1 text-[14.5px] font-medium text-ink">
            Verification OTP sent to <strong>{email}</strong>
          </p>
          <p className={`m-0 mt-1.5 font-mono text-[15px] font-bold ${secondsLeft <= 0 ? "text-red-700" : "text-teal"}`}>
            {secondsLeft <= 0 ? "OTP EXPIRED (00:00)" : `Expires in ${mm}:${ss}`}
          </p>
        </div>

        {statusMsg ? (
          <p role="status" className="m-0 rounded-xl border border-teal/30 bg-mist px-4 py-3 text-[13.5px] font-medium text-ink">
            {statusMsg}
          </p>
        ) : null}
        {errorMsg ? (
          <p role="alert" className="m-0 rounded-xl border border-hairline bg-alert px-4 py-3 text-[13.5px] font-medium text-ink">
            {errorMsg}
          </p>
        ) : null}

        <div>
          <label htmlFor="signup-otp" className="mb-1.5 block text-[13.5px] font-medium text-ink">
            Enter Verification OTP
          </label>
          <input
            id="signup-otp"
            type="text"
            inputMode="numeric"
            autoComplete="one-time-code"
            maxLength={8}
            value={otpCode}
            onChange={(e) => setOtpCode(e.target.value.replace(/\D/g, "").slice(0, 8))}
            placeholder="Enter OTP code"
            className="min-h-[54px] w-full rounded-xl border border-hairline bg-card text-center font-mono text-[22px] font-bold tracking-[0.35em] text-ink focus:border-teal focus:outline-none"
          />
        </div>

        <button
          type="submit"
          disabled={verifying || secondsLeft <= 0}
          className="min-h-[48px] w-full cursor-pointer rounded-full bg-teal px-6 text-[15.5px] font-semibold text-on hover:opacity-95 disabled:opacity-50"
        >
          {verifying ? "Verifying OTP..." : secondsLeft <= 0 ? "OTP Expired — Resend Below" : "Verify OTP & Continue"}
        </button>

        <div className="flex items-center justify-between text-[13.5px]">
          <button
            type="button"
            onClick={() => setStep("form")}
            className="cursor-pointer border-0 bg-transparent p-0 font-medium text-ink-muted hover:text-ink"
          >
            ← Change email
          </button>
          <button
            type="button"
            disabled={resending}
            onClick={() => void handleResendOtp()}
            className="cursor-pointer border-0 bg-transparent p-0 font-semibold text-teal hover:underline disabled:opacity-50"
          >
            {resending ? "Sending..." : "Resend OTP"}
          </button>
        </div>
      </form>
    );
  }

  return (
    <div className="flex flex-col gap-5">
      <form onSubmit={handleSubmit} noValidate className="flex flex-col gap-4">
        {statusMsg ? (
          <p role="status" className="m-0 rounded-xl border border-teal/30 bg-mist px-4 py-3 text-[14px] font-medium text-ink">
            {statusMsg}
          </p>
        ) : null}

        {errorMsg ? (
          <p role="alert" className="m-0 rounded-xl border border-hairline bg-alert px-4 py-3 text-[14px] font-medium text-ink">
            {errorMsg}
          </p>
        ) : null}

        <div>
          <label htmlFor="signup-name" className="mb-1.5 block text-[13.5px] font-medium text-ink">
            Full Name
          </label>
          <input
            id="signup-name"
            name="fullName"
            type="text"
            autoComplete="name"
            required
            value={fullName}
            onChange={(e) => setFullName(e.target.value)}
            placeholder="Enter your full name"
            className="min-h-[48px] w-full rounded-xl border border-hairline bg-card px-3.5 text-[15.5px] text-ink placeholder:text-ink-subtle focus:border-teal focus:outline-none"
          />
        </div>

        <div>
          <label htmlFor="signup-email" className="mb-1.5 block text-[13.5px] font-medium text-ink">
            Your Email
          </label>
          <input
            id="signup-email"
            name="email"
            type="email"
            autoComplete="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="Enter your Gmail or email"
            className="min-h-[48px] w-full rounded-xl border border-hairline bg-card px-3.5 text-[15.5px] text-ink placeholder:text-ink-subtle focus:border-teal focus:outline-none"
          />
        </div>

        <div>
          <label htmlFor="signup-password" className="mb-1.5 block text-[13.5px] font-medium text-ink">
            Password
          </label>
          <div className="relative flex items-center">
            <input
              id="signup-password"
              name="password"
              type={showPassword ? "text" : "password"}
              autoComplete="new-password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="At least 8 chars + Uppercase"
              className="min-h-[48px] w-full rounded-xl border border-hairline bg-card pr-16 pl-3.5 text-[15.5px] text-ink placeholder:text-ink-subtle focus:border-teal focus:outline-none"
            />
            <button
              type="button"
              onClick={() => setShowPassword((prev) => !prev)}
              className="absolute right-2 cursor-pointer rounded-md px-2 py-1 text-[13px] font-medium text-ink-muted hover:text-ink"
            >
              {showPassword ? "Hide" : "Show"}
            </button>
          </div>
          {needsUppercaseHint ? (
            <p className="m-0 mt-1 text-[12px] text-teal">
              Helpful tip: Use an uppercase letter (A–Z) with numbers &amp; lowercase so your account stays strong.
            </p>
          ) : null}
        </div>

        <div>
          <label htmlFor="signup-confirm" className="mb-1.5 block text-[13.5px] font-medium text-ink">
            Confirm Password
          </label>
          <input
            id="signup-confirm"
            name="confirmPassword"
            type={showPassword ? "text" : "password"}
            autoComplete="new-password"
            required
            value={confirmPassword}
            onChange={(e) => setConfirmPassword(e.target.value)}
            placeholder="Re-enter your exact password"
            className={`min-h-[48px] w-full rounded-xl border bg-card px-3.5 text-[15.5px] text-ink placeholder:text-ink-subtle focus:outline-none ${
              passwordsMismatch ? "border-red-500" : "border-hairline focus:border-teal"
            }`}
          />
          {passwordsMismatch ? (
            <p className="m-0 mt-1 text-[12.5px] font-medium text-red-700">
              Both passwords don&apos;t match yet — enter the exact same password in both fields.
            </p>
          ) : null}
        </div>

        <button
          type="submit"
          disabled={submitting || passwordsMismatch}
          className="mt-2 min-h-[48px] w-full cursor-pointer rounded-full bg-ink px-6 text-[15.5px] font-medium text-paper transition-[transform,opacity] duration-150 hover:-translate-y-0.5 hover:opacity-90 active:scale-[0.98] disabled:opacity-55"
        >
          {submitting ? "Sending Verification OTP..." : "Create Account & Get OTP"}
        </button>

        <p className="mt-1 mb-0 text-center text-[14.5px] text-ink-muted">
          Already have an account?{" "}
          <Link href="/login" className="font-medium text-teal no-underline hover:underline">
            Log in
          </Link>
        </p>
      </form>
    </div>
  );
}
