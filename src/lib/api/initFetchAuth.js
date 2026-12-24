import { createClient } from "@/lib/supabase/client";

let patched = false;

function dispatchOfflineState(online) {
  if (typeof window !== "undefined") {
    window.dispatchEvent(new CustomEvent("studyloop:offline", { detail: { online } }));
  }
}

async function getValidAccessToken(forceRefresh = false) {
  try {
    const supabase = createClient();
    if (!supabase) return null;
    if (forceRefresh) {
      const { data } = await supabase.auth.refreshSession();
      return data?.session?.access_token ?? null;
    }
    const {
      data: { session },
    } = await supabase.auth.getSession();
    if (!session) return null;
    const nowSec = Math.floor(Date.now() / 1000);
    if (session.expires_at && session.expires_at - nowSec < 90) {
      const { data: refreshed } = await supabase.auth.refreshSession();
      return refreshed?.session?.access_token ?? session.access_token;
    }
    return session.access_token;
  } catch {
    return null;
  }
}

export function initFetchAuth() {
  if (patched || typeof window === "undefined") return;
  patched = true;

  const nativeFetch = window.fetch.bind(window);

  window.fetch = async (input, init = {}) => {
    const rawUrl =
      typeof input === "string"
        ? input
        : input instanceof URL
          ? input.pathname + input.search
          : input?.url || "";

    const isSameOriginApi =
      rawUrl.startsWith("/api/") ||
      rawUrl.startsWith(`${window.location.origin}/api/`);

    if (!isSameOriginApi) {
      return nativeFetch(input, init);
    }

    if (typeof navigator !== "undefined" && navigator.onLine === false) {
      dispatchOfflineState(false);
      return new Response(
        JSON.stringify({
          error: "You are offline — check your internet connection.",
          offline: true,
        }),
        { status: 503, headers: { "Content-Type": "application/json" } },
      );
    }

    const headers = new Headers(
      init.headers || (input instanceof Request ? input.headers : undefined),
    );

    if (!headers.has("Authorization")) {
      const token = await getValidAccessToken(false);
      if (token) {
        headers.set("Authorization", `Bearer ${token}`);
      }
    }

    try {
      let response = await nativeFetch(input, { ...init, headers });

      // If access token expired mid-session, refresh once and retry seamlessly
      if (response.status === 401 && !(input instanceof Request)) {
        const freshToken = await getValidAccessToken(true);
        if (freshToken) {
          const retryHeaders = new Headers(headers);
          retryHeaders.set("Authorization", `Bearer ${freshToken}`);
          response = await nativeFetch(input, { ...init, headers: retryHeaders });
        }
      }

      dispatchOfflineState(true);
      return response;
    } catch {
      dispatchOfflineState(false);
      return new Response(
        JSON.stringify({
          error: "You are offline — check your internet connection.",
          offline: true,
        }),
        { status: 503, headers: { "Content-Type": "application/json" } },
      );
    }
  };
}
