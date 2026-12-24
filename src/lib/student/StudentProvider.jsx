import { createContext, useCallback, useContext, useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { fetchStudentState } from "@/lib/student/session";

const StudentContext = createContext({
  loading: true,
  status: "unauthenticated",
  data: null,
  onboardingInitial: null,
  refreshStudentData: async () => {},
});

export function StudentProvider({ children }) {
  const [state, setState] = useState({
    loading: true,
    status: "unauthenticated",
    data: null,
    onboardingInitial: null,
  });

  const refreshStudentData = useCallback(async () => {
    try {
      const result = await fetchStudentState();
      setState({
        loading: false,
        status: result.status,
        data: result.data ?? null,
        onboardingInitial: result.onboardingInitial ?? null,
      });
    } catch {
      setState((prev) => ({ ...prev, loading: false }));
    }
  }, []);

  useEffect(() => {
    void refreshStudentData();

    const supabase = createClient();
    const { data: sub } = supabase
      ? supabase.auth.onAuthStateChange((event) => {
          if (
            event === "SIGNED_IN" ||
            event === "SIGNED_OUT" ||
            event === "TOKEN_REFRESHED" ||
            event === "USER_UPDATED"
          ) {
            void refreshStudentData();
          }
        })
      : { data: null };

    const handleCustomRefresh = () => {
      void refreshStudentData();
    };
    window.addEventListener("studyloop:refresh", handleCustomRefresh);

    return () => {
      sub?.subscription?.unsubscribe();
      window.removeEventListener("studyloop:refresh", handleCustomRefresh);
    };
  }, [refreshStudentData]);

  return (
    <StudentContext.Provider value={{ ...state, refreshStudentData }}>
      {children}
    </StudentContext.Provider>
  );
}

export function useStudent() {
  return useContext(StudentContext);
}

export function triggerStudentRefresh() {
  if (typeof window !== "undefined") {
    window.dispatchEvent(new CustomEvent("studyloop:refresh"));
  }
}
