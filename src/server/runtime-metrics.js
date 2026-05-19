function normalizePathname(pathname = "/") {
  return String(pathname || "/")
    .replace(/\/api\/cases\/[^/]+/g, "/api/cases/:id")
    .replace(/\/+/g, "/");
}

export function createRuntimeMetrics({ startedAt = new Date() } = {}) {
  const routeCounts = new Map();
  const statusCounts = new Map();
  let requestCount = 0;
  let errorCount = 0;
  let lastError = null;

  function recordRequest({ method = "GET", pathname = "/", status = 200 } = {}) {
    requestCount += 1;
    const routeKey = `${String(method || "GET").toUpperCase()} ${normalizePathname(pathname)}`;
    routeCounts.set(routeKey, (routeCounts.get(routeKey) || 0) + 1);
    const statusKey = `${Number(status) || 0}`;
    statusCounts.set(statusKey, (statusCounts.get(statusKey) || 0) + 1);
  }

  function recordError({ method = "GET", pathname = "/", status = 500, message = "" } = {}) {
    errorCount += 1;
    lastError = {
      at: new Date().toISOString(),
      method: String(method || "GET").toUpperCase(),
      pathname: normalizePathname(pathname),
      status: Number(status) || 500,
      message: String(message || ""),
    };
  }

  function snapshot() {
    return {
      startedAt: startedAt.toISOString(),
      uptimeMs: Math.max(0, Date.now() - startedAt.getTime()),
      requests: {
        total: requestCount,
        byRoute: Object.fromEntries(Array.from(routeCounts.entries()).sort(([a], [b]) => a.localeCompare(b))),
        byStatus: Object.fromEntries(Array.from(statusCounts.entries()).sort(([a], [b]) => Number(a) - Number(b))),
      },
      errors: {
        total: errorCount,
        last: lastError,
      },
    };
  }

  return {
    recordRequest,
    recordError,
    snapshot,
  };
}
