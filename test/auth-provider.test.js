import assert from "node:assert/strict";
import test from "node:test";

import {
  createAdminBackup,
  fetchAdminBackups,
  fetchAdminErrorLogs,
  fetchAdminOps,
  fetchAuthAudit,
  fetchAuthState,
  fetchLockedLoginSecurity,
  fetchLoginSecurity,
  loginAuth,
  logoutAuth,
  pruneAdminBackups,
  registerAuth,
} from "../src/lib/auth-provider.js";

test("fetches auth state from me endpoint", async () => {
  let url = "";
  const payload = await fetchAuthState({
    fetchImpl: async (input) => {
      url = input;
      return {
        ok: true,
        async json() {
          return {
            session: { sessionId: "sess-1" },
            user: { username: "tester", isAuthenticated: true },
          };
        },
      };
    },
  });

  assert.equal(url, "/api/auth/me");
  assert.equal(payload.user.username, "tester");
});

test("posts login, register, and logout payloads", async () => {
  const calls = [];
  const fetchImpl = async (input, options) => {
    calls.push([input, options.method, options.body]);
    return {
      ok: true,
      async json() {
        return {
          session: { sessionId: "sess-1" },
          user: { username: "tester", isAuthenticated: true },
        };
      },
    };
  };

  await registerAuth({ username: "tester", password: "secret123", displayName: "测试者" }, { fetchImpl });
  await loginAuth({ username: "tester", password: "secret123" }, { fetchImpl });
  await logoutAuth({ fetchImpl });

  assert.deepEqual(calls[0], [
    "/api/auth/register",
    "POST",
    JSON.stringify({ username: "tester", password: "secret123", displayName: "测试者" }),
  ]);
  assert.deepEqual(calls[1], [
    "/api/auth/login",
    "POST",
    JSON.stringify({ username: "tester", password: "secret123" }),
  ]);
  assert.deepEqual(calls[2], ["/api/auth/logout", "POST", "{}"]);
});

test("preserves auth error status for rate-limit handling", async () => {
  await assert.rejects(
    loginAuth(
      { username: "tester", password: "secret123" },
      {
        fetchImpl: async () => ({
          ok: false,
          status: 429,
          async json() {
            return {
              error: "登录尝试过于频繁，请 15 分钟后再试。",
              payload: { scope: "session", lockedUntil: "2026-05-08T10:00:00.000Z", retryAfterMinutes: 15 },
            };
          },
        }),
      }
    ),
    (error) =>
      error?.status === 429 &&
      /频繁/.test(error.message) &&
      error?.payload?.payload?.scope === "session" &&
      error?.payload?.payload?.retryAfterMinutes === 15
  );
});

test("fetches auth audit list with bounded limit", async () => {
  let url = "";
  const items = await fetchAuthAudit(999, {
    fetchImpl: async (input) => {
      url = input;
      return {
        ok: true,
        async json() {
          return { items: [{ eventType: "login", outcome: "success" }] };
        },
      };
    },
  });

  assert.equal(url, "/api/auth/audit?limit=50");
  assert.equal(items.length, 1);
  assert.equal(items[0].eventType, "login");
});

test("fetches filtered auth audit list with username", async () => {
  let url = "";
  await fetchAuthAudit(10, {
    username: "demo user",
    eventType: "login",
    outcome: "failed",
    fetchImpl: async (input) => {
      url = input;
      return {
        ok: true,
        async json() {
          return { items: [] };
        },
      };
    },
  });

  assert.equal(url, "/api/auth/audit?limit=10&username=demo+user&eventType=login&outcome=failed");
});

test("fetches login security state for a username", async () => {
  let url = "";
  const item = await fetchLoginSecurity("demo user", {
    fetchImpl: async (input) => {
      url = input;
      return {
        ok: true,
        async json() {
          return { item: { failedCount: 3, lockedUntil: "" } };
        },
      };
    },
  });

  assert.equal(url, "/api/auth/login-security?username=demo%20user");
  assert.equal(item.failedCount, 3);
});

test("fetches locked login security list", async () => {
  let url = "";
  const items = await fetchLockedLoginSecurity(99, {
    fetchImpl: async (input) => {
      url = input;
      return {
        ok: true,
        async json() {
          return { items: [{ attemptKey: "demo", failedCount: 5 }] };
        },
      };
    },
  });

  assert.equal(url, "/api/auth/login-security?locked=1&limit=50");
  assert.equal(items[0].attemptKey, "demo");
});

test("fetches admin ops snapshot", async () => {
  let url = "";
  const payload = await fetchAdminOps({
    fetchImpl: async (input) => {
      url = input;
      return {
        ok: true,
        async json() {
          return {
            server: { startedAt: "2026-05-12T00:00:00.000Z" },
            operations: { counts: { users: 3 } },
            provider: { provider: "remote", model: "deepseek-v4-flash" },
          };
        },
      };
    },
  });

  assert.equal(url, "/api/admin/ops");
  assert.equal(payload.operations.counts.users, 3);
  assert.equal(payload.provider.model, "deepseek-v4-flash");
});

test("posts admin backup trigger", async () => {
  const calls = [];
  const backup = await createAdminBackup({
    fetchImpl: async (input, options) => {
      calls.push([input, options.method, options.body]);
      return {
        ok: true,
        async json() {
          return {
            backup: {
              backupFile: "/tmp/app-state.sqlite",
              createdAt: "2026-05-12T00:00:00.000Z",
            },
          };
        },
      };
    },
  });

  assert.deepEqual(calls[0], ["/api/admin/backup", "POST", "{}"]);
  assert.equal(backup.backupFile, "/tmp/app-state.sqlite");
});

test("fetches admin backup inventory", async () => {
  let url = "";
  const items = await fetchAdminBackups({
    fetchImpl: async (input) => {
      url = input;
      return {
        ok: true,
        async json() {
          return {
            items: [{ backupFile: "/tmp/app-state-1.sqlite", createdAt: "2026-05-12T00:00:00.000Z" }],
          };
        },
      };
    },
  });

  assert.equal(url, "/api/admin/backups");
  assert.equal(items[0].backupFile, "/tmp/app-state-1.sqlite");
});

test("posts admin backup prune payload", async () => {
  const calls = [];
  const result = await pruneAdminBackups(
    { keepLatest: 5, maxAgeDays: 14 },
    {
      fetchImpl: async (input, options) => {
        calls.push([input, options.method, options.body]);
        return {
          ok: true,
          async json() {
            return {
              result: { totalBefore: 7, totalAfter: 5 },
            };
          },
        };
      },
    }
  );

  assert.deepEqual(calls[0], ["/api/admin/backup/prune", "POST", JSON.stringify({ keepLatest: 5, maxAgeDays: 14 })]);
  assert.equal(result.totalAfter, 5);
});

test("fetches admin error logs with bounded limit", async () => {
  let url = "";
  const items = await fetchAdminErrorLogs(999, {
    fetchImpl: async (input) => {
      url = input;
      return {
        ok: true,
        async json() {
          return {
            items: [{ pathname: "/api/admin/ops", status: 500 }],
          };
        },
      };
    },
  });

  assert.equal(url, "/api/admin/error-logs?limit=100");
  assert.equal(items[0].pathname, "/api/admin/ops");
});
