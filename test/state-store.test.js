import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import test from "node:test";
import path from "node:path";
import os from "node:os";
import { mkdtemp, readFile, writeFile } from "node:fs/promises";
import { promisify } from "node:util";
import {
  defaultState,
  ensureSessionContext,
  escapeSQLiteString,
  hasPermission,
  isKnownStateKey,
  LEGACY_OWNER_KEY,
  listCaseSummaries,
  listLockedLoginSecurityStates,
  listRecentAuthAuditLogs,
  loginWithPassword,
  normalizeState,
  permissionsForRole,
  readOperationsSummary,
  readAppState,
  readCaseDetail,
  readLoginSecurityState,
  readSessionAuth,
  registerPasswordUser,
  logoutSession,
  requirePermission,
  STATE_KEYS,
  updateAppState,
  writeAppState,
} from "../src/server/state-store.js";

const execFileAsync = promisify(execFile);

test("provides default backend state shape", () => {
  const state = defaultState();
  assert.deepEqual(state.guanyuan_history, []);
  assert.deepEqual(state.guanyuan_library, []);
  assert.equal(state.guanyuan_current, null);
  assert.equal(state.guanyuan_draft, null);
  assert.equal(state.guanyuan_remote_model, "deepseek-v4-flash");
});

test("normalizes state and ignores unknown keys", () => {
  const state = normalizeState({
    guanyuan_history: [{ id: "1" }],
    guanyuan_remote_model: "deepseek-v4-pro",
    unexpected: true,
  });

  assert.equal(state.guanyuan_history.length, 1);
  assert.equal(state.guanyuan_remote_model, "deepseek-v4-pro");
  assert.equal("unexpected" in state, false);
});

test("validates known state keys", () => {
  assert.equal(isKnownStateKey("guanyuan_history"), true);
  assert.equal(isKnownStateKey("not_a_key"), false);
});

test("escapes sqlite strings safely", () => {
  assert.equal(escapeSQLiteString("O'Brien"), "O''Brien");
});

test("exposes expected permission matrix for anonymous, member, and admin", () => {
  assert.deepEqual(permissionsForRole("anonymous"), ["state:own", "cases:own", "auth:self"]);
  assert.deepEqual(permissionsForRole("member"), ["state:own", "cases:own", "auth:self"]);
  assert.deepEqual(permissionsForRole("admin"), ["state:own", "cases:own", "auth:self", "admin:users", "admin:pages"]);
});

test("requirePermission distinguishes anonymous and authenticated denial", () => {
  assert.doesNotThrow(() => requirePermission({ permissions: ["cases:own"], isAuthenticated: false }, "cases:own"));

  let anonymousError = null;
  try {
    requirePermission({ permissions: ["cases:own"], isAuthenticated: false }, "admin:pages");
  } catch (error) {
    anonymousError = error;
  }
  assert.equal(anonymousError?.status, 401);

  let memberError = null;
  try {
    requirePermission({ permissions: ["cases:own"], isAuthenticated: true }, "admin:pages");
  } catch (error) {
    memberError = error;
  }
  assert.equal(memberError?.status, 403);
});

test("writes and reads app state through sqlite", async () => {
  const dir = await mkdtemp(path.join(os.tmpdir(), "guanyuan-state-"));
  const options = {
    stateDir: dir,
    dbFile: path.join(dir, "app-state.sqlite"),
    legacyFile: path.join(dir, "app-state.json"),
  };

  await writeAppState(
    {
      [STATE_KEYS.history]: [{ id: "case-1", question: "测试问题" }],
      [STATE_KEYS.remoteModel]: "deepseek-v4-pro",
    },
    options
  );

  await updateAppState(STATE_KEYS.current, { id: "current-1" }, options);
  const state = await readAppState(options);

  assert.equal(state.guanyuan_history.length, 1);
  assert.equal(state.guanyuan_history[0].id, "case-1");
  assert.equal(state.guanyuan_current.id, "current-1");
  assert.equal(state.guanyuan_remote_model, "deepseek-v4-pro");
});

test("isolates structured state by owner key", async () => {
  const dir = await mkdtemp(path.join(os.tmpdir(), "guanyuan-owner-state-"));
  const options = {
    stateDir: dir,
    dbFile: path.join(dir, "app-state.sqlite"),
    legacyFile: path.join(dir, "app-state.json"),
  };
  const ownerA = { auth: { ownerKey: "user-a" } };
  const ownerB = { auth: { ownerKey: "user-b" } };

  await writeAppState(
    {
      [STATE_KEYS.history]: [{ id: "case-a", question: "A 的问题" }],
      [STATE_KEYS.remoteModel]: "deepseek-v4-pro",
    },
    { ...options, ...ownerA }
  );
  await writeAppState(
    {
      [STATE_KEYS.history]: [{ id: "case-b", question: "B 的问题" }],
      [STATE_KEYS.remoteModel]: "deepseek-v4-flash",
    },
    { ...options, ...ownerB }
  );

  const stateA = await readAppState({ ...options, ...ownerA });
  const stateB = await readAppState({ ...options, ...ownerB });

  assert.equal(stateA.guanyuan_history[0].id, "case-a");
  assert.equal(stateB.guanyuan_history[0].id, "case-b");
  assert.equal(stateA.guanyuan_remote_model, "deepseek-v4-pro");
  assert.equal(stateB.guanyuan_remote_model, "deepseek-v4-flash");
});

test("stores structured case columns and lists case summaries with filters", async () => {
  const dir = await mkdtemp(path.join(os.tmpdir(), "guanyuan-cases-"));
  const options = {
    stateDir: dir,
    dbFile: path.join(dir, "app-state.sqlite"),
    legacyFile: path.join(dir, "app-state.json"),
  };

  await writeAppState(
    {
      [STATE_KEYS.history]: [
        {
          id: "case-1",
          question: "我想看清换工作的时机和主要风险",
          originalQuestion: "我最近适不适合换工作？",
          clarifiedQuestion: "我想看清换工作的时机和主要风险",
          type: "事业",
          primary: "乾为天",
          changed: "天风姤",
          moving: "九三",
          action: "投递两个岗位",
          criteria: "拿到两次面试",
          reviewDueAt: "2026-04-30T00:00:00.000Z",
          createdAt: "2026-04-27T10:00:00.000Z",
          status: "行动进行中",
          clarifyRoute: "remote",
          clarifyProvider: "deepseek",
          clarifyModel: "deepseek-v4-flash",
          clarifyAttemptModel: "deepseek-v4-flash",
          interpretRoute: "remote",
          interpretProvider: "deepseek",
          interpretModel: "deepseek-v4-flash",
          interpretAttemptModel: "deepseek-v4-flash",
          safetyNotice: "重大决定请结合现实信息。",
          sources: [{ title: "资料一", body: "内容" }, { title: "资料二", body: "内容" }],
        },
        {
          id: "case-2",
          question: "这段关系接下来怎么推进",
          type: "感情",
          primary: "地天泰",
          changed: "天地否",
          moving: "六二",
          review: {
            actualOutcome: "先聊开了",
            helpfulPart: "先别急着下结论",
            newUnderstanding: "先把担心说开比猜更重要",
            outcomeAlignment: "recheck",
          },
          createdAt: "2026-04-28T10:00:00.000Z",
          status: "已复盘",
        },
      ],
    },
    options
  );

  const columns = await execFileAsync("sqlite3", [options.dbFile, "PRAGMA table_info(cases);"]);
  const filtered = await listCaseSummaries(
    { status: "行动进行中", type: "事业", interpretRoute: "remote", hasAction: true, hasReview: false, limit: 5 },
    options
  );
  const reviewed = await listCaseSummaries({ hasReview: true, hasAction: false, reviewAlignment: "recheck", limit: 5 }, options);

  assert.match(columns.stdout, /question_type/);
  assert.match(columns.stdout, /primary_hexagram/);
  assert.match(columns.stdout, /has_action/);
  assert.match(columns.stdout, /action_text/);
  assert.match(columns.stdout, /action_criteria/);
  assert.match(columns.stdout, /has_review/);
  assert.match(columns.stdout, /review_actual_outcome/);
  assert.match(columns.stdout, /review_helpful_part/);
  assert.match(columns.stdout, /review_new_understanding/);
  assert.match(columns.stdout, /clarify_model/);
  assert.match(columns.stdout, /interpret_route/);
  assert.match(columns.stdout, /interpret_model/);
  assert.match(columns.stdout, /source_count/);
  assert.match(columns.stdout, /has_safety_notice/);
  assert.equal(filtered.length, 1);
  assert.equal(filtered[0].id, "case-1");
  assert.equal(filtered[0].type, "事业");
  assert.equal(filtered[0].hasAction, true);
  assert.equal(filtered[0].action, "投递两个岗位");
  assert.equal(filtered[0].criteria, "拿到两次面试");
  assert.equal(filtered[0].hasReview, false);
  assert.equal(filtered[0].clarifyRoute, "remote");
  assert.equal(filtered[0].clarifyProvider, "deepseek");
  assert.equal(filtered[0].clarifyModel, "deepseek-v4-flash");
  assert.equal(filtered[0].interpretRoute, "remote");
  assert.equal(filtered[0].interpretProvider, "deepseek");
  assert.equal(filtered[0].interpretModel, "deepseek-v4-flash");
  assert.equal(filtered[0].sourceCount, 2);
  assert.equal(filtered[0].hasSafetyNotice, true);

  assert.equal(reviewed.length, 1);
  assert.equal(reviewed[0].id, "case-2");
  assert.equal(reviewed[0].hasReview, true);
  assert.equal(reviewed[0].hasAction, false);
  assert.equal(reviewed[0].reviewActualOutcome, "先聊开了");
  assert.equal(reviewed[0].reviewHelpfulPart, "先别急着下结论");
  assert.equal(reviewed[0].reviewNewUnderstanding, "先把担心说开比猜更重要");
  assert.equal(reviewed[0].reviewOutcomeAlignment, "recheck");
});

test("reads full case detail payload by id", async () => {
  const dir = await mkdtemp(path.join(os.tmpdir(), "guanyuan-case-detail-"));
  const options = {
    stateDir: dir,
    dbFile: path.join(dir, "app-state.sqlite"),
    legacyFile: path.join(dir, "app-state.json"),
  };

  await writeAppState(
    {
      [STATE_KEYS.history]: [
        {
          id: "case-detail-1",
          question: "我想看清换工作的时机和主要风险",
          clarifiedQuestion: "我想看清换工作的时机和主要风险",
          type: "事业",
          lines: [7, 8, 9, 7, 7, 8],
          interpretation: "先看清风险，再行动。",
          sources: [{ title: "资料一", body: "内容" }],
          coaching: [{ title: "问题", body: "你最担心什么？" }],
          createdAt: "2026-04-27T10:00:00.000Z",
          clarifyRoute: "local",
          interpretRoute: "fallback",
          interpretAttemptModel: "deepseek-v4-pro",
        },
      ],
    },
    options
  );

  const detail = await readCaseDetail("case-detail-1", options);

  assert.equal(detail.id, "case-detail-1");
  assert.equal(detail.lines.length, 6);
  assert.equal(detail.interpretation, "先看清风险，再行动。");
  assert.equal(detail.sources.length, 1);
  assert.equal(detail.clarifyRoute, "local");
  assert.equal(detail.interpretRoute, "fallback");
  assert.equal(detail.interpretAttemptModel, "deepseek-v4-pro");
});

test("migrates legacy json state into sqlite on first read", async () => {
  const dir = await mkdtemp(path.join(os.tmpdir(), "guanyuan-legacy-"));
  const legacyFile = path.join(dir, "app-state.json");
  const dbFile = path.join(dir, "app-state.sqlite");

  await writeFile(
    legacyFile,
    JSON.stringify({
      guanyuan_history: [{ id: "legacy-case" }],
      guanyuan_remote_model: "deepseek-v4-pro",
    }),
    "utf8"
  );

  const state = await readAppState({ stateDir: dir, dbFile, legacyFile });
  const migrated = JSON.parse(await readFile(`${legacyFile}.migrated`, "utf8"));

  assert.equal(state.guanyuan_history[0].id, "legacy-case");
  assert.equal(state.guanyuan_remote_model, "deepseek-v4-pro");
  assert.equal(migrated.guanyuan_history[0].id, "legacy-case");
});

test("creates and reuses anonymous sessions with legacy-first ownership", async () => {
  const dir = await mkdtemp(path.join(os.tmpdir(), "guanyuan-session-"));
  const options = {
    stateDir: dir,
    dbFile: path.join(dir, "app-state.sqlite"),
    legacyFile: path.join(dir, "app-state.json"),
  };

  const first = await ensureSessionContext("", options);
  const second = await ensureSessionContext("", options);
  const reused = await ensureSessionContext(first.sessionId, options);

  assert.equal(first.ownerKey, LEGACY_OWNER_KEY);
  assert.notEqual(second.sessionId, first.sessionId);
  assert.notEqual(second.ownerKey, LEGACY_OWNER_KEY);
  assert.equal(reused.sessionId, first.sessionId);
  assert.equal(reused.ownerKey, LEGACY_OWNER_KEY);
});

test("registers a password user and migrates anonymous state into account ownership", async () => {
  const dir = await mkdtemp(path.join(os.tmpdir(), "guanyuan-register-"));
  const options = {
    stateDir: dir,
    dbFile: path.join(dir, "app-state.sqlite"),
    legacyFile: path.join(dir, "app-state.json"),
  };

  const anonymous = await ensureSessionContext("", options);
  await writeAppState(
    {
      [STATE_KEYS.history]: [{ id: "anon-case", question: "匿名卦例" }],
      [STATE_KEYS.remoteModel]: "deepseek-v4-pro",
    },
    { ...options, auth: anonymous }
  );

  const session = await registerPasswordUser(
    { username: "tester_01", password: "secret123", displayName: "测试者" },
    { ...options, auth: anonymous }
  );

  const authedState = await readAppState({ ...options, auth: session });
  const legacyState = await readAppState({ ...options, ownerKey: anonymous.ownerKey });

  assert.equal(session.isAuthenticated, true);
  assert.equal(session.username, "tester_01");
  assert.equal(session.displayName, "测试者");
  assert.equal(session.role, "member");
  assert.equal(authedState.guanyuan_history[0].id, "anon-case");
  assert.equal(authedState.guanyuan_remote_model, "deepseek-v4-pro");
  assert.equal(legacyState.guanyuan_history.length, 0);
});

test("logs in existing user on a new session and supports logout back to anonymous", async () => {
  const dir = await mkdtemp(path.join(os.tmpdir(), "guanyuan-login-"));
  const options = {
    stateDir: dir,
    dbFile: path.join(dir, "app-state.sqlite"),
    legacyFile: path.join(dir, "app-state.json"),
  };

  const firstAnonymous = await ensureSessionContext("", options);
  const registered = await registerPasswordUser(
    { username: "tester_02", password: "secret123", displayName: "第二位" },
    { ...options, auth: firstAnonymous }
  );
  const freshAnonymous = await ensureSessionContext("", options);

  const loggedIn = await loginWithPassword(
    { username: "tester_02", password: "secret123" },
    { ...options, auth: freshAnonymous }
  );
  const me = await readSessionAuth(loggedIn.sessionId, options);
  const afterLogout = await logoutSession(loggedIn.sessionId, options);

  assert.equal(loggedIn.userId, registered.userId);
  assert.equal(me.username, "tester_02");
  assert.equal(me.isAuthenticated, true);
  assert.equal(afterLogout.isAuthenticated, false);
  assert.equal(afterLogout.role, "anonymous");
  assert.equal(hasPermission(me, "state:own"), true);
  assert.equal(hasPermission(me, "admin:users"), false);
  assert.equal(hasPermission(me, "admin:pages"), false);
});

test("keeps case history isolated between different logged-in users and anonymous sessions", async () => {
  const dir = await mkdtemp(path.join(os.tmpdir(), "guanyuan-permission-isolation-"));
  const options = {
    stateDir: dir,
    dbFile: path.join(dir, "app-state.sqlite"),
    legacyFile: path.join(dir, "app-state.json"),
  };

  const anonA = await ensureSessionContext("", options);
  const memberA = await registerPasswordUser(
    { username: "member_a", password: "secret123", displayName: "成员 A" },
    { ...options, auth: anonA }
  );
  await writeAppState(
    {
      [STATE_KEYS.history]: [{ id: "case-a", question: "A 的历史" }],
    },
    { ...options, auth: memberA }
  );

  const anonB = await ensureSessionContext("", options);
  const memberB = await registerPasswordUser(
    { username: "member_b", password: "secret123", displayName: "成员 B" },
    { ...options, auth: anonB }
  );
  await writeAppState(
    {
      [STATE_KEYS.history]: [{ id: "case-b", question: "B 的历史" }],
    },
    { ...options, auth: memberB }
  );

  const listA = await listCaseSummaries({}, { ...options, auth: memberA });
  const listB = await listCaseSummaries({}, { ...options, auth: memberB });
  const listAnon = await listCaseSummaries({}, { ...options, auth: await ensureSessionContext("", options) });

  assert.deepEqual(listA.map((item) => item.id), ["case-a"]);
  assert.deepEqual(listB.map((item) => item.id), ["case-b"]);
  assert.equal(listAnon.length, 0);
});

test("logout returns to a fresh anonymous session without leaking member-owned history", async () => {
  const dir = await mkdtemp(path.join(os.tmpdir(), "guanyuan-logout-isolation-"));
  const options = {
    stateDir: dir,
    dbFile: path.join(dir, "app-state.sqlite"),
    legacyFile: path.join(dir, "app-state.json"),
  };

  const anonymous = await ensureSessionContext("", options);
  const member = await registerPasswordUser(
    { username: "member_c", password: "secret123", displayName: "成员 C" },
    { ...options, auth: anonymous }
  );
  await writeAppState(
    {
      [STATE_KEYS.history]: [{ id: "member-case", question: "登录后保存的卦例" }],
    },
    { ...options, auth: member }
  );

  const afterLogout = await logoutSession(member.sessionId, options);
  const memberState = await readAppState({ ...options, auth: member });
  const anonymousState = await readAppState({ ...options, auth: afterLogout });
  const anonymousCases = await listCaseSummaries({}, { ...options, auth: afterLogout });

  assert.equal(afterLogout.isAuthenticated, false);
  assert.equal(memberState.guanyuan_history.length, 1);
  assert.equal(memberState.guanyuan_history[0].id, "member-case");
  assert.equal(anonymousState.guanyuan_history.length, 0);
  assert.equal(anonymousCases.length, 0);
});

test("locks login after repeated failures and clears failure state after successful login", async () => {
  const dir = await mkdtemp(path.join(os.tmpdir(), "guanyuan-login-guard-"));
  const options = {
    stateDir: dir,
    dbFile: path.join(dir, "app-state.sqlite"),
    legacyFile: path.join(dir, "app-state.json"),
  };
  const anonymous = await ensureSessionContext("", options);

  for (let index = 0; index < 4; index += 1) {
    await assert.rejects(
      loginWithPassword({ username: "demo", password: "wrong-pass" }, { ...options, auth: anonymous }),
      { status: 401 }
    );
  }

  const beforeLock = await readLoginSecurityState("demo", options);
  assert.equal(beforeLock?.failedCount, 4);
  assert.equal(Boolean(beforeLock?.lockedUntil), false);

  await assert.rejects(
    loginWithPassword({ username: "demo", password: "wrong-pass" }, { ...options, auth: anonymous }),
    (error) =>
      error?.status === 429 &&
      ["username", "session"].includes(error?.payload?.scope) &&
      typeof error?.payload?.lockedUntil === "string" &&
      error?.payload?.retryAfterMinutes >= 1
  );

  const locked = await readLoginSecurityState("demo", options);
  assert.equal(locked?.failedCount, 5);
  assert.equal(Boolean(locked?.lockedUntil), true);

  await execFileAsync("sqlite3", [
    options.dbFile,
    `UPDATE auth_login_attempts SET locked_until = '', first_failed_at = datetime('now', '-20 minutes') WHERE attempt_key IN ('user:demo', 'session:${anonymous.sessionId}');`,
  ]);

  const session = await loginWithPassword({ username: "demo", password: "demo123456" }, { ...options, auth: anonymous });
  const afterSuccess = await readLoginSecurityState("demo", options);

  assert.equal(session.username, "demo");
  assert.equal(afterSuccess, null);
});

test("locks repeated failures on the same session even across different usernames", async () => {
  const dir = await mkdtemp(path.join(os.tmpdir(), "guanyuan-session-guard-"));
  const options = {
    stateDir: dir,
    dbFile: path.join(dir, "app-state.sqlite"),
    legacyFile: path.join(dir, "app-state.json"),
  };
  const anonymous = await ensureSessionContext("", options);

  await assert.rejects(
    loginWithPassword({ username: "demo", password: "wrong-pass" }, { ...options, auth: anonymous }),
    { status: 401 }
  );
  await assert.rejects(
    loginWithPassword({ username: "admin", password: "wrong-pass" }, { ...options, auth: anonymous }),
    { status: 401 }
  );
  await assert.rejects(
    loginWithPassword({ username: "demo", password: "wrong-pass" }, { ...options, auth: anonymous }),
    { status: 401 }
  );
  await assert.rejects(
    loginWithPassword({ username: "admin", password: "wrong-pass" }, { ...options, auth: anonymous }),
    { status: 401 }
  );
  await assert.rejects(
    loginWithPassword({ username: "admin", password: "wrong-pass" }, { ...options, auth: anonymous }),
    (error) =>
      error?.status === 429 &&
      error?.payload?.scope === "session" &&
      typeof error?.payload?.lockedUntil === "string" &&
      error?.payload?.retryAfterMinutes >= 1
  );

  await assert.rejects(
    loginWithPassword({ username: "demo", password: "demo123456" }, { ...options, auth: anonymous }),
    (error) =>
      error?.status === 429 &&
      error?.payload?.scope === "session" &&
      typeof error?.payload?.lockedUntil === "string"
  );
});

test("writes auth audit logs for register, login failures, login success, and logout", async () => {
  const dir = await mkdtemp(path.join(os.tmpdir(), "guanyuan-auth-audit-"));
  const options = {
    stateDir: dir,
    dbFile: path.join(dir, "app-state.sqlite"),
    legacyFile: path.join(dir, "app-state.json"),
  };

  const anonymous = await ensureSessionContext("", options);
  const registered = await registerPasswordUser(
    { username: "audit_user", password: "secret123", displayName: "审计用户" },
    { ...options, auth: anonymous }
  );

  await assert.rejects(
    loginWithPassword({ username: "audit_user", password: "bad-pass" }, { ...options, auth: anonymous }),
    { status: 401 }
  );
  const loggedIn = await loginWithPassword(
    { username: "audit_user", password: "secret123" },
    { ...options, auth: anonymous }
  );
  await logoutSession(loggedIn.sessionId, options);

  const logs = await listRecentAuthAuditLogs(10, options);
  const events = logs.map((item) => `${item.eventType}:${item.outcome}`);

  assert.equal(registered.username, "audit_user");
  assert.ok(events.includes("register:success"));
  assert.ok(events.includes("login:failed"));
  assert.ok(events.includes("login:success"));
  assert.ok(events.includes("logout:success"));
});

test("filters auth audit logs by username and lists locked usernames", async () => {
  const dir = await mkdtemp(path.join(os.tmpdir(), "guanyuan-auth-audit-"));
  const options = {
    stateDir: dir,
    dbFile: path.join(dir, "app-state.sqlite"),
    legacyFile: path.join(dir, "app-state.json"),
  };

  const demoSession = await ensureSessionContext("", options);
  const adminSession = await loginWithPassword(
    { username: "admin", password: "admin123456" },
    { ...options, auth: demoSession }
  );

  for (let index = 0; index < 5; index += 1) {
    try {
      await loginWithPassword(
        { username: "demo", password: `wrong-${index}` },
        { ...options, auth: await ensureSessionContext("", options) }
      );
    } catch {
      // expected
    }
  }

  const filtered = await listRecentAuthAuditLogs(20, { ...options, auth: adminSession, username: "demo", eventType: "login" });
  const locked = await listLockedLoginSecurityStates(10, { ...options, auth: adminSession });

  assert.ok(filtered.every((item) => item.username === "demo"));
  assert.ok(filtered.every((item) => item.eventType === "login"));
  assert.equal(locked[0].attemptKey, "demo");
  assert.ok(locked[0].lockedUntil);
});

test("builds operations summary with database and auth counts", async () => {
  const dir = await mkdtemp(path.join(os.tmpdir(), "guanyuan-ops-summary-"));
  const options = {
    stateDir: dir,
    dbFile: path.join(dir, "app-state.sqlite"),
    legacyFile: path.join(dir, "app-state.json"),
  };

  const anonymous = await ensureSessionContext("", options);
  await registerPasswordUser(
    { username: "ops_user", password: "secret123", displayName: "运维用户" },
    { ...options, auth: anonymous }
  );
  try {
    await loginWithPassword({ username: "demo", password: "wrong-pass" }, { ...options, auth: anonymous });
  } catch {
    // expected
  }

  const summary = await readOperationsSummary(options);

  assert.equal(summary.database.path, options.dbFile);
  assert.ok(summary.database.sizeBytes > 0);
  assert.ok(summary.database.updatedAt);
  assert.ok(summary.counts.users >= 3);
  assert.ok(summary.counts.sessions >= 1);
  assert.ok(summary.counts.authAuditLogs >= 2);
  assert.equal(typeof summary.counts.lockedUsers, "number");
});

test("ships default local demo accounts for smoke login", async () => {
  const dir = await mkdtemp(path.join(os.tmpdir(), "guanyuan-demo-user-"));
  const options = {
    stateDir: dir,
    dbFile: path.join(dir, "app-state.sqlite"),
    legacyFile: path.join(dir, "app-state.json"),
  };
  const anonymous = await ensureSessionContext("", options);

  const demo = await loginWithPassword({ username: "demo", password: "demo123456" }, { ...options, auth: anonymous });
  const admin = await loginWithPassword({ username: "admin", password: "admin123456" }, { ...options, auth: anonymous });

  assert.equal(demo.username, "demo");
  assert.equal(demo.role, "member");
  assert.equal(admin.username, "admin");
  assert.equal(admin.role, "admin");
  assert.equal(hasPermission(admin, "admin:users"), true);
  assert.equal(hasPermission(admin, "admin:pages"), true);
});

test("does not seed demo account in production and requires explicit admin password", async () => {
  const previousEnv = {
    NODE_ENV: process.env.NODE_ENV,
    AGENT_BOOTSTRAP_ADMIN_PASSWORD: process.env.AGENT_BOOTSTRAP_ADMIN_PASSWORD,
    AGENT_ENABLE_DEMO_ACCOUNT: process.env.AGENT_ENABLE_DEMO_ACCOUNT,
  };
  try {
    process.env.NODE_ENV = "production";
    delete process.env.AGENT_BOOTSTRAP_ADMIN_PASSWORD;
    delete process.env.AGENT_ENABLE_DEMO_ACCOUNT;

    const dir = await mkdtemp(path.join(os.tmpdir(), "guanyuan-prod-bootstrap-"));
    const options = {
      stateDir: dir,
      dbFile: path.join(dir, "app-state.sqlite"),
      legacyFile: path.join(dir, "app-state.json"),
    };
    const anonymous = await ensureSessionContext("", options);

    await assert.rejects(
      loginWithPassword({ username: "admin", password: "admin123456" }, { ...options, auth: anonymous }),
      /还没注册/
    );
    await assert.rejects(
      loginWithPassword({ username: "demo", password: "demo123456" }, { ...options, auth: anonymous }),
      /还没注册/
    );

    process.env.AGENT_BOOTSTRAP_ADMIN_PASSWORD = "prod-secret-123";
    const seededDir = await mkdtemp(path.join(os.tmpdir(), "guanyuan-prod-bootstrap-seeded-"));
    const seededOptions = {
      stateDir: seededDir,
      dbFile: path.join(seededDir, "app-state.sqlite"),
      legacyFile: path.join(seededDir, "app-state.json"),
    };
    const seededAnonymous = await ensureSessionContext("", seededOptions);
    const admin = await loginWithPassword({ username: "admin", password: "prod-secret-123" }, { ...seededOptions, auth: seededAnonymous });
    assert.equal(admin.role, "admin");
  } finally {
    if (previousEnv.NODE_ENV == null) delete process.env.NODE_ENV;
    else process.env.NODE_ENV = previousEnv.NODE_ENV;
    if (previousEnv.AGENT_BOOTSTRAP_ADMIN_PASSWORD == null) delete process.env.AGENT_BOOTSTRAP_ADMIN_PASSWORD;
    else process.env.AGENT_BOOTSTRAP_ADMIN_PASSWORD = previousEnv.AGENT_BOOTSTRAP_ADMIN_PASSWORD;
    if (previousEnv.AGENT_ENABLE_DEMO_ACCOUNT == null) delete process.env.AGENT_ENABLE_DEMO_ACCOUNT;
    else process.env.AGENT_ENABLE_DEMO_ACCOUNT = previousEnv.AGENT_ENABLE_DEMO_ACCOUNT;
  }
});

test("migrates legacy app_state blob rows into structured sqlite tables", async () => {
  const dir = await mkdtemp(path.join(os.tmpdir(), "guanyuan-blob-"));
  const dbFile = path.join(dir, "app-state.sqlite");

  await execFileAsync("sqlite3", [
    dbFile,
    `
      CREATE TABLE IF NOT EXISTS app_state (
        key TEXT PRIMARY KEY,
        value TEXT NOT NULL
      );
      INSERT INTO app_state (key, value) VALUES ('guanyuan_history', '[{"id":"blob-case"}]');
      INSERT INTO app_state (key, value) VALUES ('guanyuan_current', '{"id":"blob-current"}');
      INSERT INTO app_state (key, value) VALUES ('guanyuan_remote_model', '"deepseek-v4-pro"');
    `,
  ]);

  const state = await readAppState({ stateDir: dir, dbFile, legacyFile: path.join(dir, "missing.json") });
  const tables = await execFileAsync("sqlite3", [
    dbFile,
    "SELECT name FROM sqlite_master WHERE type = 'table' AND name IN ('cases', 'settings') ORDER BY name ASC;",
  ]);

  assert.equal(state.guanyuan_history[0].id, "blob-case");
  assert.equal(state.guanyuan_current.id, "blob-current");
  assert.equal(state.guanyuan_remote_model, "deepseek-v4-pro");
  assert.match(tables.stdout, /cases/);
  assert.match(tables.stdout, /settings/);
});
