import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { createClient } from "@/lib/supabase/client";
import { triggerStudentRefresh } from "@/lib/student/StudentProvider";

export function SignOutButton({ className = "", children = "Sign Out" }) {
  const navigate = useNavigate();
  const [busy, setBusy] = useState(false);

  async function handleSignOut() {
    if (busy) return;
    setBusy(true);
    try {
      const supabase = createClient();
      if (supabase) {
        await supabase.auth.signOut();
      }
      triggerStudentRefresh();
      navigate("/login", { replace: true });
    } finally {
      setBusy(false);
    }
  }

  return (
    <button
      type="button"
      disabled={busy}
      onClick={handleSignOut}
      className={className}
    >
      {busy ? "Signing out..." : children}
    </button>
  );
}
