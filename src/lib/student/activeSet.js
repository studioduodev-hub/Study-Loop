import { useEffect, useState } from "react";

const STORAGE_KEY = "sl_active_set_v1";
const EVENT_NAME = "studyloop:active-set";

export function readStoredActiveSetId(courses = []) {
  if (typeof window === "undefined") return courses[0]?.id ?? "";
  try {
    const saved = window.localStorage.getItem(STORAGE_KEY);
    if (saved === "") return ""; // explicit "All Study Sets"
    if (saved && courses.some((c) => c.id === saved)) return saved;
  } catch {
    // Ignore storage read errors
  }
  return courses[0]?.id ?? "";
}

export function broadcastActiveSetId(nextId) {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(STORAGE_KEY, nextId || "");
    window.dispatchEvent(new CustomEvent(EVENT_NAME, { detail: { setId: nextId || "" } }));
  } catch {
    // Ignore storage write errors
  }
}

export function useSyncedActiveSet(courses = [], { allowAll = true } = {}) {
  const [activeSetId, setLocalSetId] = useState(() => {
    const id = readStoredActiveSetId(courses);
    return allowAll ? id : id || courses[0]?.id || "";
  });

  useEffect(() => {
    const onEvent = (e) => {
      const nextId = e?.detail?.setId ?? "";
      setLocalSetId(allowAll ? nextId : nextId || courses[0]?.id || "");
    };
    window.addEventListener(EVENT_NAME, onEvent);
    return () => window.removeEventListener(EVENT_NAME, onEvent);
  }, [allowAll, courses]);

  useEffect(() => {
    if (activeSetId && !courses.some((c) => c.id === activeSetId)) {
      const fallback = courses[0]?.id || "";
      setLocalSetId(fallback);
      broadcastActiveSetId(fallback);
    }
  }, [activeSetId, courses]);

  const setActiveSetId = (nextId) => {
    setLocalSetId(nextId);
    broadcastActiveSetId(nextId);
  };

  return [activeSetId, setActiveSetId];
}
