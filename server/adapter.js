import * as audioRecaps from "./handlers/audio-recaps.js";
import * as authLogin from "./handlers/auth/login.js";
import * as calendar from "./handlers/calendar.js";
import * as chatSessions from "./handlers/chat-sessions.js";
import * as coursesJoin from "./handlers/courses/join.js";
import * as documentsAnalyze from "./handlers/documents/analyze.js";
import * as gamificationAward from "./handlers/gamification/award.js";
import * as leaderboard from "./handlers/leaderboard.js";
import * as lectures from "./handlers/lectures.js";
import * as materialsProcess from "./handlers/materials/process.js";
import * as materialsSaveCode from "./handlers/materials/save-code.js";
import * as messages from "./handlers/messages.js";
import * as neon from "./handlers/neon.js";
import * as notifications from "./handlers/notifications.js";
import * as profileSettings from "./handlers/profile/settings.js";
import * as quizzes from "./handlers/quizzes.js";
import * as transcribe from "./handlers/transcribe.js";
import * as tts from "./handlers/tts.js";
import * as workspaceFolders from "./handlers/workspace/folders.js";
import * as workspaceMaterials from "./handlers/workspace/materials.js";
import * as workspaceSets from "./handlers/workspace/sets.js";

const ROUTE_TABLE = {
  "audio-recaps": audioRecaps,
  "auth/login": authLogin,
  calendar,
  "chat-sessions": chatSessions,
  "courses/join": coursesJoin,
  "documents/analyze": documentsAnalyze,
  "gamification/award": gamificationAward,
  leaderboard,
  lectures,
  "materials/process": materialsProcess,
  "materials/save-code": materialsSaveCode,
  messages,
  neon,
  notifications,
  "profile/settings": profileSettings,
  quizzes,
  transcribe,
  tts,
  "workspace/folders": workspaceFolders,
  "workspace/materials": workspaceMaterials,
  "workspace/sets": workspaceSets,
};

async function readNodeRequestBody(req) {
  const method = (req.method || "GET").toUpperCase();
  if (method === "GET" || method === "HEAD") {
    return undefined;
  }

  if (req.readableEnded && req.body !== undefined) {
    if (Buffer.isBuffer(req.body)) return req.body;
    if (typeof req.body === "string") return Buffer.from(req.body);
    return Buffer.from(JSON.stringify(req.body));
  }

  const chunks = [];
  for await (const chunk of req) {
    chunks.push(typeof chunk === "string" ? Buffer.from(chunk) : chunk);
  }
  return chunks.length > 0 ? Buffer.concat(chunks) : undefined;
}

export async function handleNodeApiRequest(req, res) {
  const proto = req.headers["x-forwarded-proto"] || "http";
  const host = req.headers.host || "localhost:3111";
  const parsedUrl = new URL(req.url || "/", `${proto}://${host}`);

  let routePath = parsedUrl.pathname;
  const vercelApiParam = parsedUrl.searchParams.get("__api_path");
  if (vercelApiParam) {
    parsedUrl.searchParams.delete("__api_path");
    routePath = `/api/${vercelApiParam}`;
  }

  const key = routePath.replace(/^\/api\/?/, "").replace(/\/+$/, "");
  const mod = ROUTE_TABLE[key];

  if (!mod) {
    res.statusCode = 404;
    res.setHeader("Content-Type", "application/json");
    res.end(JSON.stringify({ error: `API route not found: /api/${key}` }));
    return;
  }

  const method = (req.method || "GET").toUpperCase();
  const handlerFn = mod[method];

  if (typeof handlerFn !== "function") {
    res.statusCode = 405;
    res.setHeader("Content-Type", "application/json");
    res.end(JSON.stringify({ error: `Method ${method} not allowed` }));
    return;
  }

  const headers = new Headers();
  for (const [headerName, headerVal] of Object.entries(req.headers)) {
    if (headerVal === undefined) continue;
    if (Array.isArray(headerVal)) {
      for (const val of headerVal) headers.append(headerName, val);
    } else {
      headers.set(headerName, String(headerVal));
    }
  }

  const body = await readNodeRequestBody(req);
  const webRequest = new Request(parsedUrl.toString(), {
    method,
    headers,
    body,
  });
  webRequest.nextUrl = parsedUrl;

  const webResponse = await handlerFn(webRequest);
  res.statusCode = webResponse.status;
  webResponse.headers.forEach((value, name) => {
    res.setHeader(name, value);
  });
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("X-Frame-Options", "DENY");
  res.setHeader("Referrer-Policy", "strict-origin-when-cross-origin");
  res.setHeader("Cache-Control", "no-store");

  const arrayBuf = await webResponse.arrayBuffer();
  res.end(Buffer.from(arrayBuf));
}
