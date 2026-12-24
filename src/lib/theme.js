const THEME_KEY = "study-loop-theme";

export function getSavedTheme() {
  if (typeof window === "undefined") return "light";
  try {
    const saved = window.localStorage.getItem(THEME_KEY);
    if (saved === "light" || saved === "dark" || saved === "auto") {
      return saved;
    }
  } catch {
    // ignore storage errors
  }
  return "light";
}

function resolveTheme(mode) {
  if (mode === "dark") return "dark";
  if (mode === "auto" && typeof window !== "undefined" && window.matchMedia) {
    return window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
  }
  return "light";
}

let systemListenerRegistered = false;

export function applyTheme(mode) {
  if (typeof document === "undefined") return;
  const normalized = mode === "dark" || mode === "auto" ? mode : "light";
  const resolved = resolveTheme(normalized);
  const root = document.documentElement;
  root.setAttribute("data-theme", resolved);
  root.style.backgroundColor = resolved === "dark" ? "#141414" : "#FAF8F4";
  try {
    window.localStorage.setItem(THEME_KEY, normalized);
  } catch {
    // storage can be blocked; theme still applies for current session
  }
  if (!systemListenerRegistered && typeof window !== "undefined" && window.matchMedia) {
    systemListenerRegistered = true;
    const mq = window.matchMedia("(prefers-color-scheme: dark)");
    mq.addEventListener?.("change", () => {
      if (getSavedTheme() === "auto") {
        const nextResolved = mq.matches ? "dark" : "light";
        document.documentElement.setAttribute("data-theme", nextResolved);
        document.documentElement.style.backgroundColor =
          nextResolved === "dark" ? "#141414" : "#FAF8F4";
      }
    });
  }
}
