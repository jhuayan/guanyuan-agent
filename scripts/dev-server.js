import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { loadEnvFiles } from "../src/server/env.js";
import { parseBooleanQuery, parseCookies, serializeCookie, shouldSetSessionCookie } from "../src/server/http-helpers.js";
import { getServerConfig, healthPayload, runPromptPackage } from "../src/server/provider.js";
import { createRuntimeBackup, listRuntimeBackups, pruneRuntimeBackups } from "../src/server/runtime-backup.js";
import { appendRuntimeErrorLog, listRuntimeErrorLogs } from "../src/server/runtime-error-log.js";
import { createRuntimeMetrics } from "../src/server/runtime-metrics.js";
import { staticResponseHeaders } from "../src/server/static-assets.js";
import {
  ensureSessionContext,
  hasPermission,
  listCaseSummaries,
  listLockedLoginSecurityStates,
  listRecentAuthAuditLogs,
  loginWithPassword,
  logoutSession,
  readAppState,
  readCaseDetail,
  readLoginSecurityState,
  readOperationsSummary,
  readSessionAuth,
  registerPasswordUser,
  requirePermission,
  updateAppState,
} from "../src/server/state-store.js";

const LOADED_ENV_FILES = loadEnvFiles();
const PORT = Number(process.env.PORT || 4173);
const ROOT = process.cwd();
const SERVER_CONFIG = getServerConfig();
const SERVER_METRICS = createRuntimeMetrics({ startedAt: new Date() });

createServer(async (request, response) => {
  const requestUrl = new URL(request.url, `http://localhost:${PORT}`);
  response.on("finish", () => {
    SERVER_METRICS.recordRequest({
      method: request.method || "GET",
      pathname: requestUrl.pathname,
      status: response.statusCode,
    });
  });
  try {
    const url = requestUrl;
    let auth = null;
    const ensureAuth = async () => {
      if (auth) return auth;
      auth = await ensureRequestSession(request, response);
      return auth;
    };

    if (request.method === "POST" && request.url === "/api/interpret") {
      await handleInterpret(request, response);
      return;
    }

    if (request.method === "POST" && request.url === "/api/clarify") {
      await handleClarify(request, response);
      return;
    }

    if (request.method === "GET" && request.url === "/api/health") {
      sendJSON(response, 200, healthPayload(SERVER_CONFIG));
      return;
    }

    if (request.method === "GET" && request.url === "/api/session") {
      sendJSON(response, 200, { session: await ensureAuth() });
      return;
    }

    if (request.method === "GET" && request.url === "/api/auth/me") {
      const authState = await ensureAuth();
      sendJSON(response, 200, { session: authState, user: userPayload(authState) });
      return;
    }

    if (request.method === "POST" && request.url === "/api/auth/register") {
      await handleRegister(request, response, await ensureAuth());
      return;
    }

    if (request.method === "POST" && request.url === "/api/auth/login") {
      await handleLogin(request, response, await ensureAuth());
      return;
    }

    if (request.method === "POST" && request.url === "/api/auth/logout") {
      await handleLogout(response, await ensureAuth());
      return;
    }

    if (request.method === "GET" && request.url === "/api/auth/users") {
      await handleUserList(response, await ensureAuth());
      return;
    }

    if (request.method === "GET" && url.pathname === "/api/auth/audit") {
      await handleAuthAuditGet(url, response, await ensureAuth());
      return;
    }

    if (request.method === "GET" && url.pathname === "/api/auth/login-security") {
      await handleLoginSecurityGet(url, response, await ensureAuth());
      return;
    }

    if (request.method === "GET" && url.pathname === "/api/admin/ops") {
      await handleAdminOpsGet(response, await ensureAuth());
      return;
    }

    if (request.method === "POST" && url.pathname === "/api/admin/backup") {
      await handleAdminBackupPost(response, await ensureAuth());
      return;
    }

    if (request.method === "GET" && url.pathname === "/api/admin/backups") {
      await handleAdminBackupsGet(response, await ensureAuth());
      return;
    }

    if (request.method === "GET" && url.pathname === "/api/admin/error-logs") {
      await handleAdminErrorLogsGet(url, response, await ensureAuth());
      return;
    }

    if (request.method === "POST" && url.pathname === "/api/admin/backup/prune") {
      await handleAdminBackupPrunePost(request, response, await ensureAuth());
      return;
    }

    if (request.method === "GET" && request.url === "/api/state") {
      await handleStateGet(response, await ensureAuth());
      return;
    }

    if (request.method === "GET" && url.pathname === "/api/cases") {
      await handleCasesGet(url, response, await ensureAuth());
      return;
    }

    if (request.method === "GET" && url.pathname.startsWith("/api/cases/")) {
      await handleCaseDetailGet(url, response, await ensureAuth());
      return;
    }

    if (request.method === "POST" && request.url === "/api/state") {
      await handleStatePost(request, response, await ensureAuth());
      return;
    }

    if (request.method !== "GET" && request.method !== "HEAD") {
      send(response, 405, "Method not allowed", "text/plain; charset=utf-8");
      return;
    }

    await serveStatic(request, response);
  } catch (error) {
    await appendRuntimeErrorLog({
      at: new Date().toISOString(),
      method: request.method || "GET",
      pathname: requestUrl.pathname,
      status: error?.status || 500,
      message: error?.message || "unknown error",
      stack: error?.stack || "",
    }).catch(() => {});
    SERVER_METRICS.recordError({
      method: request.method || "GET",
      pathname: requestUrl.pathname,
      status: error?.status || 500,
      message: error?.message || "unknown error",
    });
    send(response, 500, error.stack || error.message, "text/plain; charset=utf-8");
  }
}).listen(PORT, () => {
  console.log(`Dev server running at http://localhost:${PORT}`);
  if (LOADED_ENV_FILES.length) console.log(`Loaded env: ${LOADED_ENV_FILES.join(", ")}`);
  console.log(`Interpret provider: ${SERVER_CONFIG.provider} (${SERVER_CONFIG.model})`);
  console.log("API available at GET /api/health, /api/session, /api/auth/me, /api/auth/users, /api/auth/audit, /api/auth/login-security, /api/admin/ops, /api/admin/backups, /api/admin/error-logs, /api/state, /api/cases and POST /api/auth/register, /api/auth/login, /api/auth/logout, /api/admin/backup, /api/admin/backup/prune, /api/interpret, /api/clarify, /api/state");
});

async function handleInterpret(request, response) {
  const body = await readRequestBody(request);
  const payload = JSON.parse(body || "{}");
  try {
    const requestConfig = configForRequest(payload);
    const output = await runPromptPackage(payload.prompt_package, requestConfig);
    sendJSON(response, 200, { output, provider: requestConfig.provider, model: requestConfig.model });
  } catch (error) {
    sendError(response, error);
  }
}

async function handleClarify(request, response) {
  const body = await readRequestBody(request);
  const payload = JSON.parse(body || "{}");
  try {
    const requestConfig = configForRequest(payload);
    const output = await runPromptPackage(payload.prompt_package, requestConfig);
    sendJSON(response, 200, { output, provider: requestConfig.provider, model: requestConfig.model });
  } catch (error) {
    sendError(response, error);
  }
}

async function handleStateGet(response, auth) {
  const state = await readAppState({ auth });
  sendJSON(response, 200, { state });
}

async function handleStatePost(request, response, auth) {
  const body = await readRequestBody(request);
  const payload = JSON.parse(body || "{}");
  const state = await updateAppState(payload.key, payload.value, { auth });
  sendJSON(response, 200, { ok: true, state });
}

async function handleCasesGet(url, response, auth) {
  requirePermission(auth, "cases:own");
  const status = url.searchParams.get("status") || "";
  const type = url.searchParams.get("type") || "";
  const limit = url.searchParams.get("limit") || "";
  const interpretRoute = url.searchParams.get("interpret_route") || "";
  const hasReview = parseBooleanQuery(url.searchParams.get("has_review"));
  const hasAction = parseBooleanQuery(url.searchParams.get("has_action"));
  const reviewAlignment = url.searchParams.get("review_alignment") || "";
  const items = await listCaseSummaries({ status, type, limit, interpretRoute, hasReview, hasAction, reviewAlignment }, { auth });
  sendJSON(response, 200, { items });
}

async function handleRegister(request, response, auth) {
  const body = await readRequestBody(request);
  const payload = JSON.parse(body || "{}");
  try {
    const session = await registerPasswordUser(payload, { auth });
    response.setHeader("Set-Cookie", serializeCookie("gw_session", session.sessionId));
    sendJSON(response, 200, { session, user: userPayload(session) });
  } catch (error) {
    sendError(response, error);
  }
}

async function handleLogin(request, response, auth) {
  const body = await readRequestBody(request);
  const payload = JSON.parse(body || "{}");
  try {
    const session = await loginWithPassword(payload, { auth });
    response.setHeader("Set-Cookie", serializeCookie("gw_session", session.sessionId));
    sendJSON(response, 200, { session, user: userPayload(session) });
  } catch (error) {
    sendError(response, error);
  }
}

async function handleLogout(response, auth) {
  const session = await logoutSession(auth?.sessionId || "", {});
  response.setHeader("Set-Cookie", serializeCookie("gw_session", session.sessionId));
  sendJSON(response, 200, { session, user: userPayload(session) });
}

async function handleUserList(response, auth) {
  try {
    requirePermission(auth, "admin:users");
    sendJSON(response, 200, { items: [{ username: auth.username, displayName: auth.displayName, role: auth.role }] });
  } catch (error) {
    sendError(response, error);
  }
}

async function handleAuthAuditGet(url, response, auth) {
  try {
    requirePermission(auth, "admin:users");
    const limit = Number(url.searchParams.get("limit") || "20");
    const username = url.searchParams.get("username") || "";
    const eventType = url.searchParams.get("eventType") || "";
    const outcome = url.searchParams.get("outcome") || "";
    const items = await listRecentAuthAuditLogs(limit, { auth, username, eventType, outcome });
    sendJSON(response, 200, { items });
  } catch (error) {
    sendError(response, error);
  }
}

async function handleLoginSecurityGet(url, response, auth) {
  try {
    requirePermission(auth, "admin:users");
    if (url.searchParams.get("locked") === "1") {
      const limit = Number(url.searchParams.get("limit") || "20");
      const items = await listLockedLoginSecurityStates(limit, { auth });
      sendJSON(response, 200, { items });
      return;
    }
    const username = url.searchParams.get("username") || "";
    const item = await readLoginSecurityState(username, { auth });
    sendJSON(response, 200, { item });
  } catch (error) {
    sendError(response, error);
  }
}

async function handleAdminOpsGet(response, auth) {
  try {
    requirePermission(auth, "admin:users");
    const operations = await readOperationsSummary({ auth });
    sendJSON(response, 200, {
      server: SERVER_METRICS.snapshot(),
      operations,
      provider: {
        provider: SERVER_CONFIG.provider,
        model: SERVER_CONFIG.model,
      },
    });
  } catch (error) {
    sendError(response, error);
  }
}

async function handleAdminBackupPost(response, auth) {
  try {
    requirePermission(auth, "admin:users");
    const backup = await createRuntimeBackup();
    sendJSON(response, 200, { backup });
  } catch (error) {
    sendError(response, error);
  }
}

async function handleAdminBackupsGet(response, auth) {
  try {
    requirePermission(auth, "admin:users");
    const items = await listRuntimeBackups();
    sendJSON(response, 200, { items });
  } catch (error) {
    sendError(response, error);
  }
}

async function handleAdminErrorLogsGet(url, response, auth) {
  try {
    requirePermission(auth, "admin:users");
    const limit = Number(url.searchParams.get("limit") || "20");
    const items = await listRuntimeErrorLogs({ limit });
    sendJSON(response, 200, { items });
  } catch (error) {
    sendError(response, error);
  }
}

async function handleAdminBackupPrunePost(request, response, auth) {
  const body = await readRequestBody(request);
  const payload = JSON.parse(body || "{}");
  try {
    requirePermission(auth, "admin:users");
    const result = await pruneRuntimeBackups({
      keepLatest: payload.keepLatest,
      maxAgeDays: payload.maxAgeDays,
    });
    sendJSON(response, 200, { result });
  } catch (error) {
    sendError(response, error);
  }
}

async function handleCaseDetailGet(url, response, auth) {
  try {
    requirePermission(auth, "cases:own");
    const caseId = decodeURIComponent(url.pathname.replace("/api/cases/", ""));
    const item = await readCaseDetail(caseId, { auth });
    sendJSON(response, 200, { item });
  } catch (error) {
    sendError(response, error);
  }
}

async function serveStatic(request, response) {
  const url = new URL(request.url, `http://localhost:${PORT}`);
  const pathname = decodeURIComponent(url.pathname);
  const requestedPath = pathname === "/" ? "/index.html" : pathname;
  const filePath = path.resolve(ROOT, `.${requestedPath}`);

  if (!filePath.startsWith(ROOT)) {
    send(response, 403, "Forbidden", "text/plain; charset=utf-8");
    return;
  }

  try {
    const content = await readFile(filePath);
    response.writeHead(200, staticResponseHeaders(filePath));
    if (request.method !== "HEAD") response.end(content);
    else response.end();
  } catch {
    send(response, 404, "Not found", "text/plain; charset=utf-8");
  }
}

function readRequestBody(request) {
  return new Promise((resolve, reject) => {
    let data = "";
    request.setEncoding("utf8");
    request.on("data", (chunk) => {
      data += chunk;
      if (data.length > 2_000_000) {
        reject(new Error("Request body too large"));
      }
    });
    request.on("end", () => resolve(data));
    request.on("error", reject);
  });
}

function send(response, status, body, contentType) {
  response.writeHead(status, { "Content-Type": contentType });
  response.end(body);
}

function sendJSON(response, status, body) {
  send(response, status, JSON.stringify(body, null, 2), "application/json; charset=utf-8");
}

function sendError(response, error) {
  sendJSON(response, error.status || 500, {
    error: error.message,
    ...(error.payload ? { payload: error.payload } : {}),
  });
}

function configForRequest(payload) {
  return {
    ...SERVER_CONFIG,
    model: typeof payload?.model === "string" && payload.model.trim() ? payload.model.trim() : SERVER_CONFIG.model,
  };
}

async function ensureRequestSession(request, response) {
  const cookies = parseCookies(request.headers.cookie || "");
  const session = await readSessionAuth(cookies.gw_session || "");
  if (shouldSetSessionCookie(cookies, session.sessionId)) {
    response.setHeader("Set-Cookie", serializeCookie("gw_session", session.sessionId));
  }
  return session;
}

function userPayload(auth) {
  if (!auth) return null;
  return {
    userId: auth.userId,
    username: auth.username || "",
    displayName: auth.displayName || "",
    role: auth.role || "anonymous",
    isAuthenticated: Boolean(auth.isAuthenticated),
    permissions: auth.permissions || [],
  };
}
