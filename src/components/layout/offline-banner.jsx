import { useEffect, useRef, useState } from "react";
import { triggerStudentRefresh } from "@/lib/student/StudentProvider";

export function OfflineBanner() {
  const [offline, setOffline] = useState(() =>
    typeof navigator !== "undefined" ? !navigator.onLine : false,
  );
  const [reconnectedNote, setReconnectedNote] = useState(false);
  const timerRef = useRef(null);

  useEffect(() => {
    const goOffline = () => {
      setReconnectedNote(false);
      setOffline(true);
    };
    const goOnline = () => {
      setOffline((wasOffline) => {
        if (wasOffline) {
          setReconnectedNote(true);
          triggerStudentRefresh();
          if (timerRef.current) window.clearTimeout(timerRef.current);
          timerRef.current = window.setTimeout(() => setReconnectedNote(false), 2400);
        }
        return false;
      });
    };
    const onCustomOffline = (e) => {
      if (e?.detail?.online === false) goOffline();
      else if (e?.detail?.online === true) goOnline();
    };

    window.addEventListener("offline", goOffline);
    window.addEventListener("online", goOnline);
    window.addEventListener("studyloop:offline", onCustomOffline);
    return () => {
      window.removeEventListener("offline", goOffline);
      window.removeEventListener("online", goOnline);
      window.removeEventListener("studyloop:offline", onCustomOffline);
      if (timerRef.current) window.clearTimeout(timerRef.current);
    };
  }, []);

  if (!offline && !reconnectedNote) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className={`animate-flyout fixed bottom-5 left-1/2 z-[140] flex -translate-x-1/2 items-center gap-3 rounded-full border px-4 py-2 text-[12.5px] font-medium shadow-2xl ${
        offline
          ? "border-[#E08A7B]/40 bg-[#1F2422] text-[#FBF4EC]"
          : "border-teal/40 bg-teal text-on"
      }`}
    >
      <span className={`h-2.5 w-2.5 rounded-full ${offline ? "animate-pulse bg-[#F27D6A]" : "bg-white"}`} />
      <span>
        {offline
          ? "You are offline — check your internet connection"
          : "Back online — synced!"}
      </span>
      {offline ? (
        <button
          type="button"
          onClick={() => {
            if (typeof navigator !== "undefined" && navigator.onLine) {
              setOffline(false);
              setReconnectedNote(true);
              triggerStudentRefresh();
              window.setTimeout(() => setReconnectedNote(false), 2000);
            }
          }}
          className="cursor-pointer rounded-full bg-white/15 px-2.5 py-0.5 text-[11px] font-semibold text-white transition hover:bg-white/25"
        >
          Retry
        </button>
      ) : null}
    </div>
  );
}
