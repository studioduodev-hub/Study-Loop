import Link from "@/lib/navigation";
import { useState } from "react";
import { z } from "zod";
import { createClient } from "@/lib/supabase/client";
const passwordSchema = z
    .object({
    password: z.string().min(8, "Password must be at least 8 characters."),
    confirmPassword: z.string(),
})
    .refine((data) => data.password === data.confirmPassword, {
    message: "Passwords do not match.",
    path: ["confirmPassword"],
});
export function ResetForm() {
    const [password, setPassword] = useState("");
    const [confirmPassword, setConfirmPassword] = useState("");
    const [submitting, setSubmitting] = useState(false);
    const [errorMsg, setErrorMsg] = useState("");
    const [statusMsg, setStatusMsg] = useState("");
    async function handleUpdatePassword(event) {
        event.preventDefault();
        setErrorMsg("");
        setStatusMsg("");
        const parsed = passwordSchema.safeParse({ password, confirmPassword });
        if (!parsed.success) {
            setErrorMsg(parsed.error.issues[0]?.message ?? "Check your password.");
            return;
        }
        const supabase = createClient();
        if (!supabase) {
            setErrorMsg("Supabase keys are not set in .env.local yet.");
            return;
        }
        setSubmitting(true);
        try {
            const { error } = await supabase.auth.updateUser({
                password: parsed.data.password,
            });
            if (error) {
                setErrorMsg(error.message);
                return;
            }
            setStatusMsg("Password updated.");
            setPassword("");
            setConfirmPassword("");
        }
        finally {
            setSubmitting(false);
        }
    }
    return (<form onSubmit={handleUpdatePassword} noValidate className="flex flex-col gap-4">
      {statusMsg ? (<p role="status" className="m-0 rounded-xl border border-teal/30 bg-mist px-4 py-3 text-[14px] font-medium text-ink">
          {statusMsg}
        </p>) : null}

      {errorMsg ? (<p role="alert" className="m-0 rounded-xl border border-hairline bg-alert px-4 py-3 text-[14px] font-medium text-ink">
          {errorMsg}
        </p>) : null}

      <div>
        <label htmlFor="reset-new-password" className="mb-1.5 block text-[13px] font-medium text-ink">
          New password
        </label>
        <input id="reset-new-password" name="password" type="password" autoComplete="new-password" required value={password} onChange={(e) => setPassword(e.target.value)} placeholder="At least 8 characters" className="min-h-[44px] w-full rounded-xl border border-hairline bg-card px-3.5 text-[15px] text-ink transition-colors duration-150 placeholder:text-ink-subtle focus:border-teal focus:outline-none"/>
      </div>

      <div>
        <label htmlFor="reset-confirm-password" className="mb-1.5 block text-[13px] font-medium text-ink">
          Confirm new password
        </label>
        <input id="reset-confirm-password" name="confirmPassword" type="password" autoComplete="new-password" required value={confirmPassword} onChange={(e) => setConfirmPassword(e.target.value)} placeholder="Re-enter your new password" className="min-h-[44px] w-full rounded-xl border border-hairline bg-card px-3.5 text-[15px] text-ink transition-colors duration-150 placeholder:text-ink-subtle focus:border-teal focus:outline-none"/>
      </div>

      <button type="submit" disabled={submitting} className="mt-2 min-h-[46px] w-full cursor-pointer rounded-full bg-ink px-6 text-[15px] font-medium text-paper transition-[transform,opacity] duration-200 hover:-translate-y-0.5 hover:opacity-90 active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-60">
        {submitting ? "Updating..." : "Update password"}
      </button>

      <p className="mt-1 mb-0 text-center text-[14px] text-ink-muted">
        <Link href="/dashboard" className="font-medium text-teal no-underline hover:underline">
          Back to dashboard
        </Link>
      </p>
    </form>);
}
