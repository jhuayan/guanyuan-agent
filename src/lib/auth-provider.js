function normalizeAuthPayload(payload = {}) {
  return {
    session: payload?.session || null,
    user: payload?.user || null,
  };
}

function createAuthError(message, status, payload = {}) {
  const error = new Error(message);
  error.status = status;
  error.payload = payload;
  return error;
}

async function requestJSON(url, options = {}, fetchImpl = globalThis.fetch) {
  if (!fetchImpl) throw new Error("Fetch API unavailable");
  const response = await fetchImpl(url, {
    headers: { "Content-Type": "application/json" },
    credentials: "same-origin",
    ...options,
  });
  const payload = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw createAuthError(payload?.error || `Auth API failed: ${response.status}`, response.status, payload);
  }
  return payload;
}

export async function fetchAuthState({ fetchImpl = globalThis.fetch } = {}) {
  const payload = await requestJSON("/api/auth/me", { method: "GET" }, fetchImpl);
  return normalizeAuthPayload(payload);
}

export async function registerAuth(payload, { fetchImpl = globalThis.fetch } = {}) {
  const result = await requestJSON(
    "/api/auth/register",
    {
      method: "POST",
      body: JSON.stringify(payload || {}),
    },
    fetchImpl
  );
  return normalizeAuthPayload(result);
}

export async function loginAuth(payload, { fetchImpl = globalThis.fetch } = {}) {
  const result = await requestJSON(
    "/api/auth/login",
    {
      method: "POST",
      body: JSON.stringify(payload || {}),
    },
    fetchImpl
  );
  return normalizeAuthPayload(result);
}

export async function logoutAuth({ fetchImpl = globalThis.fetch } = {}) {
  const result = await requestJSON(
    "/api/auth/logout",
    {
      method: "POST",
      body: "{}",
    },
    fetchImpl
  );
  return normalizeAuthPayload(result);
}

export async function fetchAuthAudit(limit = 12, { username = "", eventType = "", outcome = "", fetchImpl = globalThis.fetch } = {}) {
  const safeLimit = Number.isFinite(limit) ? Math.max(1, Math.min(50, Math.trunc(limit))) : 12;
  const params = new URLSearchParams({ limit: String(safeLimit) });
  if (String(username || "").trim()) params.set("username", String(username).trim());
  if (String(eventType || "").trim()) params.set("eventType", String(eventType).trim());
  if (String(outcome || "").trim()) params.set("outcome", String(outcome).trim());
  const payload = await requestJSON(`/api/auth/audit?${params.toString()}`, { method: "GET" }, fetchImpl);
  return Array.isArray(payload?.items) ? payload.items : [];
}

export async function fetchLoginSecurity(username, { fetchImpl = globalThis.fetch } = {}) {
  const safeUsername = encodeURIComponent(String(username || "").trim());
  const payload = await requestJSON(`/api/auth/login-security?username=${safeUsername}`, { method: "GET" }, fetchImpl);
  return payload?.item || null;
}

export async function fetchLockedLoginSecurity(limit = 12, { fetchImpl = globalThis.fetch } = {}) {
  const safeLimit = Number.isFinite(limit) ? Math.max(1, Math.min(50, Math.trunc(limit))) : 12;
  const payload = await requestJSON(`/api/auth/login-security?locked=1&limit=${safeLimit}`, { method: "GET" }, fetchImpl);
  return Array.isArray(payload?.items) ? payload.items : [];
}

export async function fetchAdminOps({ fetchImpl = globalThis.fetch } = {}) {
  return requestJSON("/api/admin/ops", { method: "GET" }, fetchImpl);
}

export async function createAdminBackup({ fetchImpl = globalThis.fetch } = {}) {
  const payload = await requestJSON(
    "/api/admin/backup",
    {
      method: "POST",
      body: "{}",
    },
    fetchImpl
  );
  return payload?.backup || null;
}

export async function fetchAdminBackups({ fetchImpl = globalThis.fetch } = {}) {
  const payload = await requestJSON("/api/admin/backups", { method: "GET" }, fetchImpl);
  return Array.isArray(payload?.items) ? payload.items : [];
}

export async function pruneAdminBackups(payload = {}, { fetchImpl = globalThis.fetch } = {}) {
  const response = await requestJSON(
    "/api/admin/backup/prune",
    {
      method: "POST",
      body: JSON.stringify(payload || {}),
    },
    fetchImpl
  );
  return response?.result || null;
}

export async function fetchAdminErrorLogs(limit = 12, { fetchImpl = globalThis.fetch } = {}) {
  const safeLimit = Number.isFinite(limit) ? Math.max(1, Math.min(100, Math.trunc(limit))) : 12;
  const payload = await requestJSON(`/api/admin/error-logs?limit=${safeLimit}`, { method: "GET" }, fetchImpl);
  return Array.isArray(payload?.items) ? payload.items : [];
}
