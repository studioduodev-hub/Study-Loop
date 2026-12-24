import Link from "@/lib/navigation";
import { useRouter } from "@/lib/navigation";
import { useState } from "react";
import { z } from "zod";
import { StudyLoopLogo } from "@/components/home/study-loop-logo";
import { SignOutButton } from "@/components/auth/sign-out-button";
import { CustomSelect } from "@/components/shared/custom-select";
import { createClient } from "@/lib/supabase/client";
import { useStudent } from "@/lib/student/StudentProvider";
const LANGUAGES = [
    { value: "English (United States)", sub: "US English" },
    { value: "English (United Kingdom)", sub: "UK English" },
    { value: "Urdu", sub: "اردو / Roman Urdu" },
    { value: "French", sub: "Français" },
    { value: "Spanish", sub: "Español" },
    { value: "Arabic", sub: "العربية" },
    { value: "Japanese", sub: "日本語" },
    { value: "Chinese", sub: "中文" },
];
const COUNTRIES = [
    "Pakistan",
    "United States",
    "United Kingdom",
    "India",
    "Saudi Arabia",
    "UAE",
    "Canada",
    "Other",
];
const CALENDAR_TRADITIONS = [
    { value: "Muslim", label: "Muslim (Islamic + National)" },
    { value: "Christian", label: "Christian (+ National)" },
    { value: "Jewish", label: "Jewish (+ National)" },
    { value: "Hindu", label: "Hindu (+ National)" },
    { value: "National Only", label: "National Holidays Only" },
];
const HEARD_FROM = [
    "YouTube",
    "TikTok / Reels",
    "Google Search",
    "Friend or Classmate",
    "Teacher / University",
    "Instagram / X",
    "Other",
];
const EXPERIENCE = [
    {
        value: "New here",
        title: "Yes, I’m brand new here",
        desc: "First time trying Study Loop.",
    },
    {
        value: "Worked before",
        title: "No, I’ve used study apps before",
        desc: "I already know how AI notes and flashcards work.",
    },
    {
        value: "Switching",
        title: "Switching from another tool",
        desc: "Bringing my courses and revision workflow over.",
    },
];
const PURPOSES = [
    {
        value: "Study",
        title: "Studying",
        desc: "Organize notes, ask Finn, and pass quizzes.",
    },
    {
        value: "Teacher",
        title: "Teacher",
        desc: "Create courses, organize materials, and guide learners.",
    },
    {
        value: "Principal",
        title: "Principal",
        desc: "Oversee classes, study quality, and student momentum.",
    },
    {
        value: "Exam Prep",
        title: "Exam Preparation",
        desc: "Focus on weak topics and daily targeted practice.",
    },
];
const profileSetupSchema = z.object({
    firstName: z.string().trim().min(1, "Enter your first name.").max(60),
    lastName: z.string().trim().max(60).optional(),
    secondaryEmail: z
        .string()
        .trim()
        .email("Enter a valid Gmail address or leave it blank.")
        .or(z.literal("")),
    newPassword: z
        .string()
        .min(8, "Password must be at least 8 characters.")
        .or(z.literal("")),
    studentCode: z
        .string()
        .trim()
        .min(3, "Enter your numeric or student ID (e.g. 012345).")
        .max(24, "ID must be 24 characters or less."),
    username: z
        .string()
        .trim()
        .min(2, "Enter your @ ID name (at least 2 characters).")
        .max(30, "ID name must be 30 characters or less.")
        .regex(/^[a-z0-9._]+$/, "ID name can only use lowercase letters, numbers, dots, or underscores."),
});
export function OnboardingWizard({ userId, userEmail, initialFirstName, initialLastName, }) {
    const { refreshStudentData } = useStudent();
    const router = useRouter();
    const [step, setStep] = useState(1);
    const [language, setLanguage] = useState("English (United States)");
    const [countryRegion, setCountryRegion] = useState("Pakistan");
    const [calendarTradition, setCalendarTradition] = useState("Muslim");
    const [heardFrom, setHeardFrom] = useState("YouTube");
    const [experience, setExperience] = useState("New here");
    const [purpose, setPurpose] = useState("Study");
    const [firstName, setFirstName] = useState(initialFirstName);
    const [lastName, setLastName] = useState(initialLastName);
    const [secondaryEmail, setSecondaryEmail] = useState("");
    const [newPassword, setNewPassword] = useState("");
    const [studentCode, setStudentCode] = useState("012345");
    const [username, setUsername] = useState((initialFirstName || "student").toLowerCase().replace(/[^a-z0-9]/g, "") +
        "_01");
    const [submitting, setSubmitting] = useState(false);
    const [errorMsg, setErrorMsg] = useState("");
    function handleUsernameChange(raw) {
        const cleaned = raw
            .replace(/^@+/, "")
            .replace(/^\/+/, "")
            .toLowerCase()
            .replace(/[^a-z0-9._]/g, "");
        setUsername(cleaned);
    }
    async function handleFinish(event) {
        event.preventDefault();
        setErrorMsg("");
        const parsed = profileSetupSchema.safeParse({
            firstName,
            lastName,
            secondaryEmail,
            newPassword,
            studentCode,
            username,
        });
        if (!parsed.success) {
            setErrorMsg(parsed.error.issues[0]?.message ?? "Check your profile details.");
            return;
        }
        const supabase = createClient();
        if (!supabase) {
            setErrorMsg("Supabase keys are missing in .env.local.");
            return;
        }
        setSubmitting(true);
        try {
            if (parsed.data.newPassword) {
                const { error: pwdError } = await supabase.auth.updateUser({
                    password: parsed.data.newPassword,
                });
                if (pwdError) {
                    setErrorMsg(pwdError.message);
                    return;
                }
            }
            const fullName = [parsed.data.firstName, parsed.data.lastName]
                .filter(Boolean)
                .join(" ")
                .trim();
            const { error: profileError } = await supabase
                .from("profiles")
                .update({
                full_name: fullName,
                first_name: parsed.data.firstName,
                last_name: parsed.data.lastName || null,
                secondary_email: parsed.data.secondaryEmail || null,
                student_code: parsed.data.studentCode,
                username: parsed.data.username,
                language,
                country_region: countryRegion,
                calendar_tradition: calendarTradition,
                last_active_at: new Date().toISOString(),
                heard_from: heardFrom,
                experience_level: experience,
                purpose,
                onboarding_completed: true,
            })
                .eq("id", userId);
            if (profileError) {
                if (profileError.code === "23505") {
                    setErrorMsg("That @ ID name is already taken. Try adding a number to make it unique.");
                    return;
                }
                setErrorMsg(profileError.message);
                return;
            }
            if (typeof window !== "undefined") {
                window.sessionStorage.setItem("sl_just_onboarded", "1");
            }
            await refreshStudentData();
            router.push("/dashboard");
        }
        finally {
            setSubmitting(false);
        }
    }
    return (<div className="min-h-screen bg-paper text-ink">
      <header className="border-b border-hairline bg-paper">
        <div className="mx-auto flex h-16 max-w-[920px] items-center justify-between gap-3 px-4 sm:px-6">
          <Link href="/" className="shrink-0 rounded-md no-underline">
            <StudyLoopLogo />
          </Link>

          <div className="flex items-center gap-3">
            <span className="text-[13px] font-medium text-ink-muted">
              Step {step} of 5
            </span>
            <SignOutButton className="cursor-pointer rounded-full border border-hairline bg-card px-3.5 py-1.5 text-[13px] font-medium text-ink hover:bg-mist">
              Log out
            </SignOutButton>
          </div>
        </div>

        {/* 5 Divided Segment Progress Bars */}
        <div aria-label={`Onboarding progress: step ${step} of 5`} className="mx-auto grid max-w-[920px] grid-cols-5 gap-2 px-4 pb-3 sm:px-6">
          {[1, 2, 3, 4, 5].map((segment) => (<div key={segment} className="h-1.5 overflow-hidden rounded-full bg-mist">
              <div className={`h-full rounded-full transition-all duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] ${segment < step
                ? "w-full bg-teal"
                : segment === step
                    ? "w-full bg-marigold"
                    : "w-0 bg-teal"}`}/>
            </div>))}
        </div>
      </header>

      <main className="mx-auto flex max-w-[680px] flex-col px-4 py-10 sm:px-6 sm:py-14">
        <div key={step} className="animate-hero-enter rounded-3xl border border-hairline bg-card p-6 sm:p-10">
          {step === 1 ? (<div>
              <p className="m-0 text-[13px] font-medium text-teal">
                Welcome {initialFirstName || userEmail}
              </p>
              <h1 className="mt-1 mb-2 font-serif text-[28px] font-medium leading-[1.15] text-ink sm:text-[34px]">
                Choose your language
              </h1>
              <p className="mt-0 mb-6 text-[15px] text-ink-muted">
                Pick your preferred language, country, and calendar tradition for
                Finn AI and your 2025–2030 planner.
              </p>

              <div className="grid gap-3 sm:grid-cols-2">
                {LANGUAGES.map((item) => {
                const selected = language === item.value;
                return (<button key={item.value} type="button" onClick={() => setLanguage(item.value)} className={`flex cursor-pointer flex-col items-start rounded-2xl border p-4 text-left transition-all duration-150 ${selected
                        ? "border-teal bg-mist"
                        : "border-hairline bg-paper hover:border-teal/40"}`}>
                      <span className="text-[15px] font-medium text-ink">
                        {item.value}
                      </span>
                      <span className="mt-0.5 text-[13px] text-ink-muted">
                        {item.sub}
                      </span>
                    </button>);
            })}
              </div>

              <div className="mt-6 grid gap-4 border-t border-hairline pt-5 sm:grid-cols-2">
                <div>
                  <label className="mb-1.5 block text-[13px] font-medium text-ink">
                    Country / Region
                  </label>
                  <CustomSelect
                    ariaLabel="Country or Region"
                    variant="paper"
                    buttonClassName="min-h-[44px]"
                    value={countryRegion}
                    onChange={(val) => setCountryRegion(val)}
                    options={COUNTRIES.map((country) => ({ value: country, label: country }))}
                  />
                </div>
                <div>
                  <label className="mb-1.5 block text-[13px] font-medium text-ink">
                    Calendar Holidays &amp; Culture
                  </label>
                  <CustomSelect
                    ariaLabel="Calendar Holidays and Culture"
                    variant="paper"
                    buttonClassName="min-h-[44px]"
                    value={calendarTradition}
                    onChange={(val) => setCalendarTradition(val)}
                    options={CALENDAR_TRADITIONS}
                  />
                </div>
              </div>

              <div className="mt-8 flex justify-end">
                <button type="button" onClick={() => setStep(2)} className="min-h-[44px] cursor-pointer rounded-full bg-ink px-7 text-[15px] font-medium text-paper transition-transform duration-150 hover:-translate-y-0.5">
                  Continue
                </button>
              </div>
            </div>) : null}

          {step === 2 ? (<div>
              <p className="m-0 text-[13px] font-medium text-teal">Quick intro</p>
              <h1 className="mt-1 mb-2 font-serif text-[28px] font-medium leading-[1.15] text-ink sm:text-[34px]">
                Where did you hear about us?
              </h1>
              <p className="mt-0 mb-6 text-[15px] text-ink-muted">
                Helps us understand where students discover Study Loop.
              </p>

              <div className="grid gap-2.5 sm:grid-cols-2">
                {HEARD_FROM.map((source) => {
                const selected = heardFrom === source;
                return (<button key={source} type="button" onClick={() => setHeardFrom(source)} className={`min-h-[48px] cursor-pointer rounded-2xl border px-4 py-3 text-left text-[15px] font-medium transition-all duration-150 ${selected
                        ? "border-teal bg-mist text-ink"
                        : "border-hairline bg-paper text-ink hover:border-teal/40"}`}>
                      {source}
                    </button>);
            })}
              </div>

              <div className="mt-8 flex items-center justify-between">
                <button type="button" onClick={() => setStep(1)} className="min-h-[44px] cursor-pointer rounded-full border border-hairline bg-paper px-5 text-[14px] font-medium text-ink hover:bg-mist">
                  Back
                </button>
                <button type="button" onClick={() => setStep(3)} className="min-h-[44px] cursor-pointer rounded-full bg-ink px-7 text-[15px] font-medium text-paper transition-transform duration-150 hover:-translate-y-0.5">
                  Continue
                </button>
              </div>
            </div>) : null}

          {step === 3 ? (<div>
              <p className="m-0 text-[13px] font-medium text-teal">
                Experience check
              </p>
              <h1 className="mt-1 mb-2 font-serif text-[28px] font-medium leading-[1.15] text-ink sm:text-[34px]">
                Are you new here or have you used study tools before?
              </h1>
              <p className="mt-0 mb-6 text-[15px] text-ink-muted">
                We tailor your starting workspace based on your comfort level.
              </p>

              <div className="flex flex-col gap-3">
                {EXPERIENCE.map((opt) => {
                const selected = experience === opt.value;
                return (<button key={opt.value} type="button" onClick={() => setExperience(opt.value)} className={`flex cursor-pointer flex-col items-start rounded-2xl border p-4 text-left transition-all duration-150 ${selected
                        ? "border-teal bg-mist"
                        : "border-hairline bg-paper hover:border-teal/40"}`}>
                      <span className="text-[15px] font-medium text-ink">
                        {opt.title}
                      </span>
                      <span className="mt-0.5 text-[13px] text-ink-muted">
                        {opt.desc}
                      </span>
                    </button>);
            })}
              </div>

              <div className="mt-8 flex items-center justify-between">
                <button type="button" onClick={() => setStep(2)} className="min-h-[44px] cursor-pointer rounded-full border border-hairline bg-paper px-5 text-[14px] font-medium text-ink hover:bg-mist">
                  Back
                </button>
                <button type="button" onClick={() => setStep(4)} className="min-h-[44px] cursor-pointer rounded-full bg-ink px-7 text-[15px] font-medium text-paper transition-transform duration-150 hover:-translate-y-0.5">
                  Continue
                </button>
              </div>
            </div>) : null}

          {step === 4 ? (<div>
              <p className="m-0 text-[13px] font-medium text-teal">Your goal</p>
              <h1 className="mt-1 mb-2 font-serif text-[28px] font-medium leading-[1.15] text-ink sm:text-[34px]">
                What brings you here?
              </h1>
              <p className="mt-0 mb-6 text-[15px] text-ink-muted">
                Tell us whether you’re studying, teaching, or leading a school.
              </p>

              <div className="grid gap-3 sm:grid-cols-2">
                {PURPOSES.map((item) => {
                const selected = purpose === item.value;
                return (<button key={item.value} type="button" onClick={() => setPurpose(item.value)} className={`flex cursor-pointer flex-col items-start rounded-2xl border p-4 text-left transition-all duration-150 ${selected
                        ? "border-teal bg-mist"
                        : "border-hairline bg-paper hover:border-teal/40"}`}>
                      <span className="text-[15px] font-medium text-ink">
                        {item.title}
                      </span>
                      <span className="mt-0.5 text-[13px] text-ink-muted">
                        {item.desc}
                      </span>
                    </button>);
            })}
              </div>

              <div className="mt-8 flex items-center justify-between">
                <button type="button" onClick={() => setStep(3)} className="min-h-[44px] cursor-pointer rounded-full border border-hairline bg-paper px-5 text-[14px] font-medium text-ink hover:bg-mist">
                  Back
                </button>
                <button type="button" onClick={() => setStep(5)} className="min-h-[44px] cursor-pointer rounded-full bg-ink px-7 text-[15px] font-medium text-paper transition-transform duration-150 hover:-translate-y-0.5">
                  Continue
                </button>
              </div>
            </div>) : null}

          {step === 5 ? (<form onSubmit={handleFinish} noValidate>
              <p className="m-0 text-[13px] font-medium text-teal">
                Final step · Profile & ID
              </p>
              <h1 className="mt-1 mb-2 font-serif text-[28px] font-medium leading-[1.15] text-ink sm:text-[34px]">
                Complete your student identity
              </h1>
              <p className="mt-0 mb-6 text-[15px] text-ink-muted">
                Set your name, optional backup Gmail, password (if needed),
                student ID number, and searchable @handle.
              </p>

              {errorMsg ? (<p role="alert" className="mb-4 rounded-xl border border-hairline bg-alert px-4 py-3 text-[14px] font-medium text-ink">
                  {errorMsg}
                </p>) : null}

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label htmlFor="onb-first-name" className="mb-1.5 block text-[13px] font-medium text-ink">
                    First Name
                  </label>
                  <input id="onb-first-name" type="text" required value={firstName} onChange={(e) => setFirstName(e.target.value)} placeholder="Mark" className="min-h-[44px] w-full rounded-xl border border-hairline bg-paper px-3.5 text-[15px] text-ink focus:border-teal focus:outline-none"/>
                </div>

                <div>
                  <label htmlFor="onb-last-name" className="mb-1.5 block text-[13px] font-medium text-ink">
                    Last Name
                  </label>
                  <input id="onb-last-name" type="text" value={lastName} onChange={(e) => setLastName(e.target.value)} placeholder="Optional" className="min-h-[44px] w-full rounded-xl border border-hairline bg-paper px-3.5 text-[15px] text-ink focus:border-teal focus:outline-none"/>
                </div>

                <div className="sm:col-span-2">
                  <label htmlFor="onb-extra-email" className="mb-1.5 block text-[13px] font-medium text-ink">
                    Additional Gmail{" "}
                    <span className="text-ink-subtle">(optional)</span>
                  </label>
                  <input id="onb-extra-email" type="email" value={secondaryEmail} onChange={(e) => setSecondaryEmail(e.target.value)} placeholder="extra-mail@gmail.com" className="min-h-[44px] w-full rounded-xl border border-hairline bg-paper px-3.5 text-[15px] text-ink focus:border-teal focus:outline-none"/>
                </div>

                <div className="sm:col-span-2">
                  <label htmlFor="onb-password" className="mb-1.5 block text-[13px] font-medium text-ink">
                    Password{" "}
                    <span className="text-ink-subtle">
                      (set or update if you signed in with Google)
                    </span>
                  </label>
                  <input id="onb-password" type="password" autoComplete="new-password" value={newPassword} onChange={(e) => setNewPassword(e.target.value)} placeholder="Leave blank to keep current password" className="min-h-[44px] w-full rounded-xl border border-hairline bg-paper px-3.5 text-[15px] text-ink focus:border-teal focus:outline-none"/>
                </div>

                <div>
                  <label htmlFor="onb-student-code" className="mb-1.5 block text-[13px] font-medium text-ink">
                    Student ID Number
                  </label>
                  <input id="onb-student-code" type="text" required value={studentCode} onChange={(e) => setStudentCode(e.target.value)} placeholder="012345" className="min-h-[44px] w-full rounded-xl border border-hairline bg-paper px-3.5 font-mono text-[15px] text-ink focus:border-teal focus:outline-none"/>
                </div>

                <div>
                  <label htmlFor="onb-username" className="mb-1.5 block text-[13px] font-medium text-ink">
                    Searchable ID Name
                  </label>
                  <div className="relative flex items-center">
                    <span aria-hidden="true" className="pointer-events-none absolute left-3.5 font-mono text-[14px] font-semibold text-teal">
                      /@
                    </span>
                    <input id="onb-username" type="text" required value={username} onChange={(e) => handleUsernameChange(e.target.value)} placeholder="mark_01" className="min-h-[44px] w-full rounded-xl border border-hairline bg-paper pr-3.5 pl-9 font-mono text-[15px] text-ink focus:border-teal focus:outline-none"/>
                  </div>
                  <p className="mt-1 mb-0 text-[12px] text-ink-subtle">
                    Search handle: <span className="font-mono">/@{username || "mark"}</span>
                  </p>
                </div>
              </div>

              <div className="mt-8 flex items-center justify-between gap-3">
                <button type="button" onClick={() => setStep(4)} className="min-h-[44px] cursor-pointer rounded-full border border-hairline bg-paper px-5 text-[14px] font-medium text-ink hover:bg-mist">
                  Back
                </button>
                <button type="submit" disabled={submitting} className="min-h-[46px] cursor-pointer rounded-full bg-teal px-7 text-[15px] font-medium text-on transition-[transform,opacity] duration-150 hover:-translate-y-0.5 hover:opacity-95 disabled:opacity-60">
                  {submitting ? "Opening panel..." : "Open Student Panel"}
                </button>
              </div>
            </form>) : null}
        </div>
      </main>
    </div>);
}
