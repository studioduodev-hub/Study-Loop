import { createClient as createSupabaseJsClient } from "@supabase/supabase-js";

function extractCookieToken(cookieHeader) {
  if (!cookieHeader) return null;
  const pairs = cookieHeader.split(";").map((s) => s.trim());
  for (const pair of pairs) {
    const eqIdx = pair.indexOf("=");
    if (eqIdx === -1) continue;
    const name = pair.slice(0, eqIdx).trim();
    const rawVal = pair.slice(eqIdx + 1).trim();
    if (!name.startsWith("sb-") || !name.includes("-auth-token")) continue;
    try {
      const decoded = decodeURIComponent(rawVal);
      if (decoded.startsWith("base64-")) {
        const jsonStr = Buffer.from(decoded.slice(7), "base64").toString("utf8");
        const parsed = JSON.parse(jsonStr);
        if (parsed?.access_token) return parsed.access_token;
      } else if (decoded.startsWith("{")) {
        const parsed = JSON.parse(decoded);
        if (parsed?.access_token) return parsed.access_token;
      }
    } catch {
      // Ignore malformed auth cookie
    }
  }
  return null;
}

export function extractBearerToken(request) {
  const authHeader = request?.headers?.get("authorization") || "";
  if (authHeader.toLowerCase().startsWith("bearer ")) {
    const token = authHeader.slice(7).trim();
    if (token) return token;
  }
  return extractCookieToken(request?.headers?.get("cookie") || "");
}

export async function createClient(request) {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
  const publishableKey =
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY?.trim();

  if (!url || !publishableKey) {
    return null;
  }

  const token = extractBearerToken(request);

  const client = createSupabaseJsClient(url, publishableKey, {
    auth: {
      autoRefreshToken: false,
      persistSession: false,
    },
    ...(token
      ? {
          global: {
            headers: {
              Authorization: `Bearer ${token}`,
            },
          },
        }
      : {}),
  });

  if (token) {
    const origGetUser = client.auth.getUser.bind(client.auth);
    client.auth.getUser = (jwt) => origGetUser(jwt ?? token);
  }

  return client;
}
