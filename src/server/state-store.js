import { execFile } from "node:child_process";
import { randomUUID, scryptSync, timingSafeEqual } from "node:crypto";
import { promisify } from "node:util";
import { existsSync } from "node:fs";
import { mkdir, readFile, rename, stat } from "node:fs/promises";
import path from "node:path";

const execFileAsync = promisify(execFile);

const STATE_DIR = path.resolve("data/runtime");
const LEGACY_STATE_FILE = path.join(STATE_DIR, "app-state.json");
const DATABASE_FILE = path.join(STATE_DIR, "app-state.sqlite");
const AUTH_FAILURE_WINDOW_MS = 10 * 60 * 1000;
const AUTH_FAILURE_LOCK_THRESHOLD = 5;
const AUTH_FAILURE_LOCK_MS = 15 * 60 * 1000;

const DRAFT_ROW_KEY = "default";
const SETTING_REMOTE_MODEL = "remote_model";
const SETTING_CURRENT_CASE = "current_case";
export const LEGACY_OWNER_KEY = "local-default";
const USER_COLUMN_DEFINITIONS = {
  username: "TEXT NOT NULL DEFAULT ''",
  password_hash: "TEXT NOT NULL DEFAULT ''",
  display_name: "TEXT NOT NULL DEFAULT ''",
  role: "TEXT NOT NULL DEFAULT 'member'",
};
const USERNAME_PATTERN = /^[a-zA-Z0-9_.-]{3,32}$/;
const CASE_COLUMN_DEFINITIONS = {
  owner_key: "TEXT NOT NULL DEFAULT 'local-default'",
  question: "TEXT NOT NULL DEFAULT ''",
  original_question: "TEXT NOT NULL DEFAULT ''",
  clarified_question: "TEXT NOT NULL DEFAULT ''",
  question_type: "TEXT NOT NULL DEFAULT ''",
  primary_hexagram: "TEXT NOT NULL DEFAULT ''",
  changed_hexagram: "TEXT NOT NULL DEFAULT ''",
  moving_lines: "TEXT NOT NULL DEFAULT ''",
  status: "TEXT NOT NULL DEFAULT ''",
  has_action: "INTEGER NOT NULL DEFAULT 0",
  action_text: "TEXT NOT NULL DEFAULT ''",
  action_criteria: "TEXT NOT NULL DEFAULT ''",
  has_review: "INTEGER NOT NULL DEFAULT 0",
  review_actual_outcome: "TEXT NOT NULL DEFAULT ''",
  review_helpful_part: "TEXT NOT NULL DEFAULT ''",
  review_new_understanding: "TEXT NOT NULL DEFAULT ''",
  review_outcome_alignment: "TEXT NOT NULL DEFAULT ''",
  review_due_at: "TEXT NOT NULL DEFAULT ''",
  created_at: "TEXT NOT NULL DEFAULT ''",
  clarify_route: "TEXT NOT NULL DEFAULT ''",
  clarify_provider: "TEXT NOT NULL DEFAULT ''",
  clarify_model: "TEXT NOT NULL DEFAULT ''",
  clarify_attempt_model: "TEXT NOT NULL DEFAULT ''",
  interpret_route: "TEXT NOT NULL DEFAULT ''",
  interpret_provider: "TEXT NOT NULL DEFAULT ''",
  interpret_model: "TEXT NOT NULL DEFAULT ''",
  interpret_attempt_model: "TEXT NOT NULL DEFAULT ''",
  source_count: "INTEGER NOT NULL DEFAULT 0",
  has_safety_notice: "INTEGER NOT NULL DEFAULT 0",
};

export const STATE_KEYS = {
  history: "guanyuan_history",
  library: "guanyuan_library",
  current: "guanyuan_current",
  draft: "guanyuan_draft",
  remoteModel: "guanyuan_remote_model",
};

export async function readAppState(options = {}) {
  const context = await ensureStateDatabase(options);
  return readStructuredState(context.dbFile, ownerKeyFromOptions(options));
}

export async function writeAppState(state, options = {}) {
  const context = await ensureStateDatabase(options);
  const normalized = normalizeState(state);
  await replaceStructuredState(context.dbFile, normalized, ownerKeyFromOptions(options));
  return normalized;
}

export async function listCaseSummaries(filters = {}, options = {}) {
  const context = await ensureStateDatabase(options);
  return readCaseSummaries(context.dbFile, filters, ownerKeyFromOptions(options));
}

export async function readCaseDetail(caseId, options = {}) {
  const normalizedId = typeof caseId === "string" ? caseId.trim() : "";
  if (!normalizedId) {
    const error = new Error("Missing case id");
    error.status = 400;
    throw error;
  }

  const context = await ensureStateDatabase(options);
  const record = await readCasePayloadById(context.dbFile, normalizedId, ownerKeyFromOptions(options));
  if (!record) {
    const error = new Error(`Case not found: ${normalizedId}`);
    error.status = 404;
    throw error;
  }
  return ensureTrackedCaseShape(record);
}

export async function readOperationsSummary(options = {}) {
  const context = await ensureStateDatabase(options);
  const dbFile = context.dbFile;
  const dbStats = await stat(dbFile).catch(() => null);
  const lockedUsers = await readScalar(
    dbFile,
    `
      SELECT COUNT(*)
      FROM login_security
      WHERE locked_until IS NOT NULL
        AND datetime(locked_until) > datetime('now');
    `
  ).catch(() => "0");

  return {
    database: {
      path: dbFile,
      sizeBytes: dbStats?.size || 0,
      updatedAt: dbStats?.mtime ? dbStats.mtime.toISOString() : "",
    },
    counts: {
      users: await countRows(dbFile, "users"),
      sessions: await countRows(dbFile, "sessions"),
      cases: await countRows(dbFile, "cases"),
      authAuditLogs: await countRows(dbFile, "auth_audit_logs"),
      lockedUsers: Number(lockedUsers || 0),
    },
  };
}

export async function updateAppState(key, value, options = {}) {
  if (!isKnownStateKey(key)) {
    const error = new Error(`Unknown state key: ${key}`);
    error.status = 400;
    throw error;
  }

  const context = await ensureStateDatabase(options);
  const ownerKey = ownerKeyFromOptions(options);
  await updateStructuredStateKey(context.dbFile, key, value, ownerKey);
  return readStructuredState(context.dbFile, ownerKey);
}

export async function ensureSessionContext(requestedSessionId = "", options = {}) {
  const context = await ensureStateDatabase(options);
  const dbFile = context.dbFile;
  const normalizedSessionId = typeof requestedSessionId === "string" ? requestedSessionId.trim() : "";
  if (normalizedSessionId) {
    const existing = await readSessionById(dbFile, normalizedSessionId);
    if (existing) {
      await touchSession(dbFile, normalizedSessionId);
      return existing;
    }
  }

  const sessionCount = await countRows(dbFile, "sessions");
  const itemCount = await countStructuredStateItems(dbFile);
  const useLegacyOwner = sessionCount === 0 && itemCount > 0;
  const timestamp = new Date().toISOString();
  const userId = useLegacyOwner ? "user-legacy" : `user-${randomUUID()}`;
  const ownerKey = useLegacyOwner ? LEGACY_OWNER_KEY : userId;
  const sessionId = `sess-${randomUUID()}`;

  await runSQL(
    dbFile,
    `
      INSERT INTO users (user_id, owner_key, user_kind, display_name, role, created_at, updated_at)
      VALUES (
        '${escapeSQLiteString(userId)}',
        '${escapeSQLiteString(ownerKey)}',
        'anonymous',
        '匿名访客',
        'anonymous',
        '${timestamp}',
        '${timestamp}'
      )
      ON CONFLICT(user_id) DO UPDATE SET owner_key = excluded.owner_key, updated_at = excluded.updated_at;

      INSERT INTO sessions (session_id, user_id, owner_key, created_at, updated_at, last_seen_at)
      VALUES ('${escapeSQLiteString(sessionId)}', '${escapeSQLiteString(userId)}', '${escapeSQLiteString(ownerKey)}', '${timestamp}', '${timestamp}', '${timestamp}');
    `
  );

  return {
    sessionId,
    userId,
    ownerKey,
    userKind: "anonymous",
    role: "anonymous",
    permissions: permissionsForRole("anonymous"),
    username: "",
    displayName: "匿名访客",
    isAuthenticated: false,
    isNew: true,
  };
}

export async function readSessionAuth(requestedSessionId = "", options = {}) {
  return ensureSessionContext(requestedSessionId, options);
}

export async function registerPasswordUser(payload = {}, options = {}) {
  const context = await ensureStateDatabase(options);
  const registration = normalizeRegistrationPayload(payload);
  await ensureUsernameAvailable(context.dbFile, registration.username);

  const timestamp = new Date().toISOString();
  const userId = `user-${randomUUID()}`;
  const ownerKey = userId;
  const passwordHash = hashPassword(registration.password);
  const role = "member";

  await runSQL(
    context.dbFile,
    `
      INSERT INTO users (user_id, owner_key, user_kind, username, password_hash, display_name, role, created_at, updated_at)
      VALUES (
        '${escapeSQLiteString(userId)}',
        '${escapeSQLiteString(ownerKey)}',
        'member',
        '${escapeSQLiteString(registration.username)}',
        '${escapeSQLiteString(passwordHash)}',
        '${escapeSQLiteString(registration.displayName)}',
        '${role}',
        '${timestamp}',
        '${timestamp}'
      );
    `
  );

  const session = await bindSessionToUser(requestedSessionIdFromOptions(options), userId, {
    ...options,
    desiredOwnerKey: ownerKey,
  });
  await appendAuthAudit(context.dbFile, {
    eventType: "register",
    outcome: "success",
    sessionId: session.sessionId,
    ownerKey: session.ownerKey,
    username: session.username,
    role: session.role,
    detail: "注册成功并接管当前会话",
  });
  return session;
}

export async function loginWithPassword(payload = {}, options = {}) {
  const context = await ensureStateDatabase(options);
  const username = normalizeUsername(payload.username);
  const password = String(payload.password || "");
  const sessionId = requestedSessionIdFromOptions(options);
  if (!username || !password) {
    const error = new Error("用户名和密码都要填写");
    error.status = 400;
    throw error;
  }

  await assertLoginAllowed(context.dbFile, { username, sessionId });

  const user = await readUserByUsername(context.dbFile, username);
  if (!user) {
    const attempt = await recordFailedLoginAttempt(context.dbFile, { username, sessionId });
    await appendAuthAudit(context.dbFile, {
      eventType: "login",
      outcome: attempt.lockedUntil ? "rate_limited" : "failed",
      username,
      sessionId,
      detail: attempt.lockedUntil
        ? attempt.scope === "session"
          ? "当前会话连续登录失败，已临时锁定"
          : "连续登录失败，已临时锁定"
        : "用户名不存在",
    });
    if (attempt.lockedUntil) {
      const error = new Error("登录尝试过于频繁，请 15 分钟后再试。");
      error.status = 429;
      error.payload = {
        scope: attempt.scope || "username",
        lockedUntil: attempt.lockedUntil,
        retryAfterMinutes: Math.ceil(Math.max(1, Date.parse(attempt.lockedUntil) - Date.now()) / 60000),
      };
      throw error;
    }
    const error = new Error("这个用户名还没注册，先切到“注册”建一个账户就行。");
    error.status = 404;
    throw error;
  }
  if (!verifyPassword(password, user.passwordHash)) {
    const attempt = await recordFailedLoginAttempt(context.dbFile, { username, sessionId });
    await appendAuthAudit(context.dbFile, {
      eventType: "login",
      outcome: attempt.lockedUntil ? "rate_limited" : "failed",
      username,
      role: user.role,
      sessionId,
      ownerKey: user.ownerKey,
      detail: attempt.lockedUntil
        ? attempt.scope === "session"
          ? "当前会话连续登录失败，已临时锁定"
          : "连续登录失败，已临时锁定"
        : "密码错误",
    });
    if (attempt.lockedUntil) {
      const error = new Error("登录尝试过于频繁，请 15 分钟后再试。");
      error.status = 429;
      error.payload = {
        scope: attempt.scope || "username",
        lockedUntil: attempt.lockedUntil,
        retryAfterMinutes: Math.ceil(Math.max(1, Date.parse(attempt.lockedUntil) - Date.now()) / 60000),
      };
      throw error;
    }
    const error = new Error("密码不对，再试一次就好。");
    error.status = 401;
    throw error;
  }

  const session = await bindSessionToUser(requestedSessionIdFromOptions(options), user.userId, {
    ...options,
    desiredOwnerKey: user.ownerKey,
  });
  await clearLoginAttempt(context.dbFile, { username, sessionId: sessionId || session.sessionId });
  await appendAuthAudit(context.dbFile, {
    eventType: "login",
    outcome: "success",
    sessionId: session.sessionId,
    ownerKey: session.ownerKey,
    username: session.username,
    role: session.role,
    detail: "登录成功",
  });
  return session;
}

export async function startAnonymousSession(options = {}) {
  return ensureSessionContext("", options);
}

export async function logoutSession(sessionId, options = {}) {
  const context = await ensureStateDatabase(options);
  const normalizedSessionId = typeof sessionId === "string" ? sessionId.trim() : "";
  const currentSession = normalizedSessionId ? await readSessionById(context.dbFile, normalizedSessionId) : null;
  if (normalizedSessionId) {
    await runSQL(
      context.dbFile,
      `DELETE FROM sessions WHERE session_id = '${escapeSQLiteString(normalizedSessionId)}';`
    );
  }
  if (currentSession) {
    await appendAuthAudit(context.dbFile, {
      eventType: "logout",
      outcome: "success",
      sessionId: currentSession.sessionId,
      ownerKey: currentSession.ownerKey,
      username: currentSession.username,
      role: currentSession.role,
      detail: "用户主动退出登录",
    });
  }
  return ensureSessionContext("", options);
}

export async function readLoginSecurityState(username, options = {}) {
  const normalizedUsername = normalizeUsername(username);
  if (!normalizedUsername) return null;
  const context = await ensureStateDatabase(options);
  return readLoginAttempt(context.dbFile, normalizedUsername);
}

export async function listLockedLoginSecurityStates(limit = 20, options = {}) {
  const context = await ensureStateDatabase(options);
  return readLockedLoginAttempts(context.dbFile, limit);
}

export async function listRecentAuthAuditLogs(limit = 20, options = {}) {
  const context = await ensureStateDatabase(options);
  return readAuthAuditLogs(context.dbFile, limit, options);
}

export function permissionsForRole(role = "anonymous") {
  if (role === "admin") {
    return ["state:own", "cases:own", "auth:self", "admin:users", "admin:pages"];
  }
  if (role === "member") {
    return ["state:own", "cases:own", "auth:self"];
  }
  return ["state:own", "cases:own", "auth:self"];
}

export function hasPermission(auth, permission) {
  return Array.isArray(auth?.permissions) && auth.permissions.includes(permission);
}

export function requirePermission(auth, permission) {
  if (hasPermission(auth, permission)) return;
  const error = new Error("Permission denied");
  error.status = auth?.isAuthenticated ? 403 : 401;
  throw error;
}

export function defaultState() {
  return {
    [STATE_KEYS.history]: [],
    [STATE_KEYS.library]: [],
    [STATE_KEYS.current]: null,
    [STATE_KEYS.draft]: null,
    [STATE_KEYS.remoteModel]: "deepseek-v4-flash",
  };
}

export function normalizeState(state) {
  const base = defaultState();
  if (!state || typeof state !== "object") return base;
  return {
    ...base,
    ...Object.fromEntries(Object.entries(state).filter(([key]) => isKnownStateKey(key))),
  };
}

export function isKnownStateKey(key) {
  return Object.values(STATE_KEYS).includes(key);
}

export function escapeSQLiteString(value) {
  return String(value).replaceAll("'", "''");
}

async function ensureStateDatabase(options = {}) {
  const dir = options.stateDir || STATE_DIR;
  const dbFile = options.dbFile || path.join(dir, "app-state.sqlite");
  const legacyFile = options.legacyFile || path.join(dir, "app-state.json");
  const migratedLegacyFile = options.migratedLegacyFile || `${legacyFile}.migrated`;

  await mkdir(dir, { recursive: true });
  await runSQL(dbFile, schemaSQL());
  await ensureUserColumns(dbFile);
  await ensureStructuredColumns(dbFile);
  await ensureStructuredIndexes(dbFile);
  await ensureDefaultLocalUsers(dbFile);

  const itemCount = await countStructuredStateItems(dbFile);
  if (itemCount === 0 && existsSync(legacyFile)) {
    const migrated = await migrateLegacyStateFile({ legacyFile, dbFile });
    if (migrated) {
      await rename(legacyFile, migratedLegacyFile).catch(() => {});
    }
  }

  const countAfterLegacy = await countStructuredStateItems(dbFile);
  if (countAfterLegacy === 0) {
    const migratedFromBlobTable = await migrateBlobStateTable(dbFile);
    if (!migratedFromBlobTable) {
      await replaceStructuredState(dbFile, defaultState());
    }
  }

  return { dbFile, legacyFile };
}

function schemaSQL() {
  return `
    CREATE TABLE IF NOT EXISTS users (
      user_id TEXT PRIMARY KEY,
      owner_key TEXT NOT NULL,
      user_kind TEXT NOT NULL DEFAULT 'anonymous',
      username TEXT NOT NULL DEFAULT '',
      password_hash TEXT NOT NULL DEFAULT '',
      display_name TEXT NOT NULL DEFAULT '',
      role TEXT NOT NULL DEFAULT 'member',
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS sessions (
      session_id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      owner_key TEXT NOT NULL,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      last_seen_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS cases (
      case_id TEXT PRIMARY KEY,
      owner_key TEXT NOT NULL DEFAULT 'local-default',
      question TEXT NOT NULL DEFAULT '',
      original_question TEXT NOT NULL DEFAULT '',
      clarified_question TEXT NOT NULL DEFAULT '',
      question_type TEXT NOT NULL DEFAULT '',
      primary_hexagram TEXT NOT NULL DEFAULT '',
      changed_hexagram TEXT NOT NULL DEFAULT '',
      moving_lines TEXT NOT NULL DEFAULT '',
      status TEXT NOT NULL DEFAULT '',
      has_action INTEGER NOT NULL DEFAULT 0,
      action_text TEXT NOT NULL DEFAULT '',
      action_criteria TEXT NOT NULL DEFAULT '',
      has_review INTEGER NOT NULL DEFAULT 0,
      review_actual_outcome TEXT NOT NULL DEFAULT '',
      review_helpful_part TEXT NOT NULL DEFAULT '',
      review_new_understanding TEXT NOT NULL DEFAULT '',
      review_outcome_alignment TEXT NOT NULL DEFAULT '',
      review_due_at TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL DEFAULT '',
      clarify_route TEXT NOT NULL DEFAULT '',
      clarify_provider TEXT NOT NULL DEFAULT '',
      clarify_model TEXT NOT NULL DEFAULT '',
      clarify_attempt_model TEXT NOT NULL DEFAULT '',
      interpret_route TEXT NOT NULL DEFAULT '',
      interpret_provider TEXT NOT NULL DEFAULT '',
      interpret_model TEXT NOT NULL DEFAULT '',
      interpret_attempt_model TEXT NOT NULL DEFAULT '',
      source_count INTEGER NOT NULL DEFAULT 0,
      has_safety_notice INTEGER NOT NULL DEFAULT 0,
      payload TEXT NOT NULL,
      sort_order INTEGER NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS drafts (
      draft_key TEXT PRIMARY KEY,
      payload TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS library_uploads (
      upload_key TEXT PRIMARY KEY,
      payload TEXT NOT NULL,
      sort_order INTEGER NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS settings (
      setting_key TEXT PRIMARY KEY,
      value TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS auth_login_attempts (
      attempt_key TEXT PRIMARY KEY,
      failed_count INTEGER NOT NULL DEFAULT 0,
      first_failed_at TEXT NOT NULL DEFAULT '',
      locked_until TEXT NOT NULL DEFAULT '',
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS auth_audit_logs (
      audit_id TEXT PRIMARY KEY,
      event_type TEXT NOT NULL,
      outcome TEXT NOT NULL,
      username TEXT NOT NULL DEFAULT '',
      role TEXT NOT NULL DEFAULT '',
      session_id TEXT NOT NULL DEFAULT '',
      owner_key TEXT NOT NULL DEFAULT '',
      detail TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS app_state (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL
    );
  `;
}

async function migrateLegacyStateFile({ legacyFile, dbFile }) {
  try {
    const raw = await readFile(legacyFile, "utf8");
    const parsed = JSON.parse(raw);
    const normalized = normalizeState(parsed);
    await replaceStructuredState(dbFile, normalized);
    return true;
  } catch {
    return false;
  }
}

async function migrateBlobStateTable(dbFile) {
  const hasBlobTable = await tableExists(dbFile, "app_state");
  if (!hasBlobTable) return false;

  const blobRows = await readBlobStateRows(dbFile);
  if (!blobRows.length) return false;

  const state = rowsToState(blobRows);
  await replaceStructuredState(dbFile, state);
  return true;
}

async function readStructuredState(dbFile, ownerKey = LEGACY_OWNER_KEY) {
  const [caseRows, draftRows, libraryRows, settingRows] = await Promise.all([
    readRows(
      dbFile,
      `SELECT payload FROM cases WHERE owner_key = '${escapeSQLiteString(ownerKey)}' ORDER BY sort_order ASC;`
    ),
    readRows(dbFile, "SELECT draft_key, payload FROM drafts;"),
    readRows(dbFile, "SELECT upload_key, payload FROM library_uploads ORDER BY sort_order ASC;"),
    readRows(dbFile, "SELECT setting_key, value FROM settings;"),
  ]);

  const defaults = defaultState();
  const draftRow = draftRows.find((row) => matchesOwnedKey(row[0], ownerKey, DRAFT_ROW_KEY));
  const currentSetting = readOwnedSetting(settingRows, ownerKey, SETTING_CURRENT_CASE);
  const remoteModelSetting = readOwnedSetting(settingRows, ownerKey, SETTING_REMOTE_MODEL);

  return {
    [STATE_KEYS.history]: caseRows.map((row) => safeJSONParse(row[0])).filter(Boolean),
    [STATE_KEYS.library]: libraryRows.filter((row) => matchesOwnedCollectionKey(row[0], ownerKey)).map((row) => safeJSONParse(row[1])).filter(Boolean),
    [STATE_KEYS.current]: safeJSONParse(currentSetting) ?? defaults[STATE_KEYS.current],
    [STATE_KEYS.draft]: draftRow ? safeJSONParse(draftRow[1]) : defaults[STATE_KEYS.draft],
    [STATE_KEYS.remoteModel]: remoteModelSetting || defaults[STATE_KEYS.remoteModel],
  };
}

async function readCaseSummaries(dbFile, filters = {}, ownerKey = LEGACY_OWNER_KEY) {
  const where = [`owner_key = '${escapeSQLiteString(ownerKey)}'`];
  if (typeof filters.status === "string" && filters.status.trim()) {
    where.push(`status = '${escapeSQLiteString(filters.status.trim())}'`);
  }
  if (typeof filters.type === "string" && filters.type.trim()) {
    where.push(`question_type = '${escapeSQLiteString(filters.type.trim())}'`);
  }
  if (filters.hasReview === true) {
    where.push("has_review = 1");
  }
  if (filters.hasReview === false) {
    where.push("has_review = 0");
  }
  if (filters.hasAction === true) {
    where.push("has_action = 1");
  }
  if (filters.hasAction === false) {
    where.push("has_action = 0");
  }
  if (typeof filters.interpretRoute === "string" && filters.interpretRoute.trim()) {
    where.push(`interpret_route = '${escapeSQLiteString(filters.interpretRoute.trim())}'`);
  }
  if (typeof filters.reviewAlignment === "string" && filters.reviewAlignment.trim()) {
    where.push(`review_outcome_alignment = '${escapeSQLiteString(filters.reviewAlignment.trim())}'`);
  }

  const limitValue = Number(filters.limit);
  const limit = Number.isInteger(limitValue) && limitValue > 0 ? Math.min(limitValue, 200) : 50;
  const sql = `
    SELECT
      case_id,
      question,
      original_question,
      clarified_question,
      question_type,
      primary_hexagram,
      changed_hexagram,
      moving_lines,
      status,
      has_action,
      action_text,
      action_criteria,
      has_review,
      review_actual_outcome,
      review_helpful_part,
      review_new_understanding,
      review_outcome_alignment,
      review_due_at,
      created_at,
      clarify_route,
      clarify_provider,
      clarify_model,
      clarify_attempt_model,
      interpret_route,
      interpret_provider,
      interpret_model,
      interpret_attempt_model,
      source_count,
      has_safety_notice,
      updated_at
    FROM cases
    ${where.length ? `WHERE ${where.join(" AND ")}` : ""}
    ORDER BY datetime(created_at) DESC, sort_order DESC
    LIMIT ${limit};
  `;
  const rows = await readRows(dbFile, sql);
  return rows.map((row) => ({
    id: row[0],
    question: row[1] || "",
    originalQuestion: row[2] || "",
    clarifiedQuestion: row[3] || "",
    type: row[4] || "",
    primary: row[5] || "",
    changed: row[6] || "",
    moving: row[7] || "",
    status: row[8] || "",
    hasAction: row[9] === "1",
    action: row[10] || "",
    criteria: row[11] || "",
    hasReview: row[12] === "1",
    reviewActualOutcome: row[13] || "",
    reviewHelpfulPart: row[14] || "",
    reviewNewUnderstanding: row[15] || "",
    reviewOutcomeAlignment: row[16] || "",
    reviewDueAt: row[17] || "",
    createdAt: row[18] || "",
    clarifyRoute: row[19] || "",
    clarifyProvider: row[20] || "",
    clarifyModel: row[21] || "",
    clarifyAttemptModel: row[22] || "",
    interpretRoute: row[23] || "",
    interpretProvider: row[24] || "",
    interpretModel: row[25] || "",
    interpretAttemptModel: row[26] || "",
    sourceCount: Number(row[27] || "0"),
    hasSafetyNotice: row[28] === "1",
    updatedAt: row[29] || "",
  }));
}

async function readCasePayloadById(dbFile, caseId, ownerKey = LEGACY_OWNER_KEY) {
  const rows = await readRows(
    dbFile,
    `SELECT payload FROM cases WHERE case_id = '${escapeSQLiteString(caseId)}' AND owner_key = '${escapeSQLiteString(ownerKey)}' LIMIT 1;`
  );
  if (!rows.length) return null;
  return safeJSONParse(rows[0][0]);
}

async function replaceStructuredState(dbFile, state, ownerKey = LEGACY_OWNER_KEY) {
  const normalized = normalizeState(state);
  const timestamp = new Date().toISOString();
  const statements = [
    "BEGIN TRANSACTION;",
    `DELETE FROM cases WHERE owner_key = '${escapeSQLiteString(ownerKey)}';`,
    deleteDraftSQL(ownerKey),
    deleteLibraryUploadsSQL(ownerKey),
    deleteSettingSQL(ownerKey, SETTING_REMOTE_MODEL),
    deleteSettingSQL(ownerKey, SETTING_CURRENT_CASE),
  ];

  normalized[STATE_KEYS.history].forEach((record, index) => {
    statements.push(buildCaseInsertSQL(record, index, timestamp, ownerKey));
  });

  normalized[STATE_KEYS.library].forEach((record, index) => {
    const uploadKey = scopedCollectionKey(ownerKey, libraryUploadKey(record, index));
    statements.push(
      `INSERT INTO library_uploads (upload_key, payload, sort_order, updated_at) VALUES ('${escapeSQLiteString(uploadKey)}', '${escapeSQLiteString(JSON.stringify(record))}', ${index}, '${timestamp}');`
    );
  });

  if (normalized[STATE_KEYS.draft] != null) {
    statements.push(
      `INSERT INTO drafts (draft_key, payload, updated_at) VALUES ('${escapeSQLiteString(scopedSettingKey(ownerKey, DRAFT_ROW_KEY))}', '${escapeSQLiteString(JSON.stringify(normalized[STATE_KEYS.draft]))}', '${timestamp}');`
    );
  }

  statements.push(
    `INSERT INTO settings (setting_key, value, updated_at) VALUES ('${escapeSQLiteString(scopedSettingKey(ownerKey, SETTING_REMOTE_MODEL))}', '${escapeSQLiteString(normalized[STATE_KEYS.remoteModel])}', '${timestamp}');`
  );

  if (normalized[STATE_KEYS.current] != null) {
    statements.push(
      `INSERT INTO settings (setting_key, value, updated_at) VALUES ('${escapeSQLiteString(scopedSettingKey(ownerKey, SETTING_CURRENT_CASE))}', '${escapeSQLiteString(JSON.stringify(normalized[STATE_KEYS.current]))}', '${timestamp}');`
    );
  }

  statements.push("COMMIT;");
  await runSQL(dbFile, statements.join("\n"));
}

async function updateStructuredStateKey(dbFile, key, value, ownerKey = LEGACY_OWNER_KEY) {
  const timestamp = new Date().toISOString();

  if (key === STATE_KEYS.history) {
    const records = Array.isArray(value) ? value : [];
    const statements = ["BEGIN TRANSACTION;", `DELETE FROM cases WHERE owner_key = '${escapeSQLiteString(ownerKey)}';`];
    records.forEach((record, index) => {
      statements.push(buildCaseInsertSQL(record, index, timestamp, ownerKey));
    });
    statements.push("COMMIT;");
    await runSQL(dbFile, statements.join("\n"));
    return;
  }

  if (key === STATE_KEYS.library) {
    const records = Array.isArray(value) ? value : [];
    const statements = ["BEGIN TRANSACTION;", deleteLibraryUploadsSQL(ownerKey)];
    records.forEach((record, index) => {
      const uploadKey = scopedCollectionKey(ownerKey, libraryUploadKey(record, index));
      statements.push(
        `INSERT INTO library_uploads (upload_key, payload, sort_order, updated_at) VALUES ('${escapeSQLiteString(uploadKey)}', '${escapeSQLiteString(JSON.stringify(record))}', ${index}, '${timestamp}');`
      );
    });
    statements.push("COMMIT;");
    await runSQL(dbFile, statements.join("\n"));
    return;
  }

  if (key === STATE_KEYS.draft) {
    await runSQL(
      dbFile,
      value == null
        ? deleteDraftSQL(ownerKey)
        : `
            INSERT INTO drafts (draft_key, payload, updated_at)
            VALUES ('${escapeSQLiteString(scopedSettingKey(ownerKey, DRAFT_ROW_KEY))}', '${escapeSQLiteString(JSON.stringify(value))}', '${timestamp}')
            ON CONFLICT(draft_key) DO UPDATE SET payload = excluded.payload, updated_at = excluded.updated_at;
          `
    );
    return;
  }

  if (key === STATE_KEYS.current) {
    await upsertSetting(dbFile, ownerKey, SETTING_CURRENT_CASE, value == null ? null : JSON.stringify(value), timestamp);
    return;
  }

  if (key === STATE_KEYS.remoteModel) {
    await upsertSetting(dbFile, ownerKey, SETTING_REMOTE_MODEL, value || defaultState()[STATE_KEYS.remoteModel], timestamp);
  }
}

async function upsertSetting(dbFile, ownerKey, settingKey, value, timestamp) {
  const scopedKey = scopedSettingKey(ownerKey, settingKey);
  if (value == null) {
    await runSQL(dbFile, deleteSettingSQL(ownerKey, settingKey));
    return;
  }

  await runSQL(
    dbFile,
    `
      INSERT INTO settings (setting_key, value, updated_at)
      VALUES ('${escapeSQLiteString(scopedKey)}', '${escapeSQLiteString(value)}', '${timestamp}')
      ON CONFLICT(setting_key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at;
    `
  );
}

function libraryUploadKey(record, index) {
  return record?.id || record?.name || `upload-${index + 1}`;
}

function buildCaseInsertSQL(record, index, timestamp, ownerKey = LEGACY_OWNER_KEY) {
  const row = caseRecordToRow(record, index, timestamp);
  return `
    INSERT INTO cases (
      case_id,
      owner_key,
      question,
      original_question,
      clarified_question,
      question_type,
      primary_hexagram,
      changed_hexagram,
      moving_lines,
      status,
      has_action,
      action_text,
      action_criteria,
      has_review,
      review_actual_outcome,
      review_helpful_part,
      review_new_understanding,
      review_outcome_alignment,
      review_due_at,
      created_at,
      clarify_route,
      clarify_provider,
      clarify_model,
      clarify_attempt_model,
      interpret_route,
      interpret_provider,
      interpret_model,
      interpret_attempt_model,
      source_count,
      has_safety_notice,
      payload,
      sort_order,
      updated_at
    ) VALUES (
      '${escapeSQLiteString(row.caseId)}',
      '${escapeSQLiteString(ownerKey)}',
      '${escapeSQLiteString(row.question)}',
      '${escapeSQLiteString(row.originalQuestion)}',
      '${escapeSQLiteString(row.clarifiedQuestion)}',
      '${escapeSQLiteString(row.questionType)}',
      '${escapeSQLiteString(row.primaryHexagram)}',
      '${escapeSQLiteString(row.changedHexagram)}',
      '${escapeSQLiteString(row.movingLines)}',
      '${escapeSQLiteString(row.status)}',
      ${row.hasAction},
      '${escapeSQLiteString(row.actionText)}',
      '${escapeSQLiteString(row.actionCriteria)}',
      ${row.hasReview},
      '${escapeSQLiteString(row.reviewActualOutcome)}',
      '${escapeSQLiteString(row.reviewHelpfulPart)}',
      '${escapeSQLiteString(row.reviewNewUnderstanding)}',
      '${escapeSQLiteString(row.reviewOutcomeAlignment)}',
      '${escapeSQLiteString(row.reviewDueAt)}',
      '${escapeSQLiteString(row.createdAt)}',
      '${escapeSQLiteString(row.clarifyRoute)}',
      '${escapeSQLiteString(row.clarifyProvider)}',
      '${escapeSQLiteString(row.clarifyModel)}',
      '${escapeSQLiteString(row.clarifyAttemptModel)}',
      '${escapeSQLiteString(row.interpretRoute)}',
      '${escapeSQLiteString(row.interpretProvider)}',
      '${escapeSQLiteString(row.interpretModel)}',
      '${escapeSQLiteString(row.interpretAttemptModel)}',
      ${row.sourceCount},
      ${row.hasSafetyNotice},
      '${escapeSQLiteString(row.payload)}',
      ${index},
      '${timestamp}'
    );
  `;
}

function caseRecordToRow(record, index, timestamp) {
  const payloadRecord = ensureTrackedCaseShape(record && typeof record === "object" ? record : {});
  const createdAt = sanitizeText(payloadRecord.createdAt || timestamp);
  return {
    caseId: sanitizeText(payloadRecord.id || `case-${index + 1}`),
    question: sanitizeText(payloadRecord.question || payloadRecord.clarifiedQuestion || ""),
    originalQuestion: sanitizeText(payloadRecord.originalQuestion || ""),
    clarifiedQuestion: sanitizeText(payloadRecord.clarifiedQuestion || payloadRecord.question || ""),
    questionType: sanitizeText(payloadRecord.type || ""),
    primaryHexagram: sanitizeText(payloadRecord.primary || ""),
    changedHexagram: sanitizeText(payloadRecord.changed || ""),
    movingLines: sanitizeText(payloadRecord.moving || ""),
    status: sanitizeText(payloadRecord.status || ""),
    hasAction: payloadRecord.action ? 1 : 0,
    actionText: sanitizeText(payloadRecord.action || ""),
    actionCriteria: sanitizeText(payloadRecord.criteria || ""),
    hasReview: payloadRecord.review ? 1 : 0,
    reviewActualOutcome: sanitizeText(payloadRecord.review?.actualOutcome || ""),
    reviewHelpfulPart: sanitizeText(payloadRecord.review?.helpfulPart || ""),
    reviewNewUnderstanding: sanitizeText(payloadRecord.review?.newUnderstanding || ""),
    reviewOutcomeAlignment: sanitizeText(payloadRecord.review?.outcomeAlignment || ""),
    reviewDueAt: sanitizeText(payloadRecord.reviewDueAt || ""),
    createdAt,
    clarifyRoute: sanitizeText(payloadRecord.clarifyRoute || ""),
    clarifyProvider: sanitizeText(payloadRecord.clarifyProvider || ""),
    clarifyModel: sanitizeText(payloadRecord.clarifyModel || ""),
    clarifyAttemptModel: sanitizeText(payloadRecord.clarifyAttemptModel || ""),
    interpretRoute: sanitizeText(payloadRecord.interpretRoute || ""),
    interpretProvider: sanitizeText(payloadRecord.interpretProvider || ""),
    interpretModel: sanitizeText(payloadRecord.interpretModel || ""),
    interpretAttemptModel: sanitizeText(payloadRecord.interpretAttemptModel || ""),
    sourceCount: Array.isArray(payloadRecord.sources) ? payloadRecord.sources.length : Number(payloadRecord.sourceCount || 0),
    hasSafetyNotice: payloadRecord.safetyNotice ? 1 : payloadRecord.hasSafetyNotice ? 1 : 0,
    payload: JSON.stringify(payloadRecord),
  };
}

function ensureTrackedCaseShape(record) {
  return {
    ...record,
    question: sanitizeText(record?.question || record?.clarifiedQuestion || ""),
    originalQuestion: sanitizeText(record?.originalQuestion || ""),
    clarifiedQuestion: sanitizeText(record?.clarifiedQuestion || record?.question || ""),
    type: sanitizeText(record?.type || ""),
    primary: sanitizeText(record?.primary || ""),
    changed: sanitizeText(record?.changed || ""),
    moving: sanitizeText(record?.moving || ""),
    status: sanitizeText(record?.status || ""),
    action: sanitizeText(record?.action || ""),
    criteria: sanitizeText(record?.criteria || ""),
    review:
      record?.review && typeof record.review === "object"
        ? {
            actualOutcome: sanitizeText(record.review.actualOutcome || ""),
            helpfulPart: sanitizeText(record.review.helpfulPart || ""),
            newUnderstanding: sanitizeText(record.review.newUnderstanding || ""),
            outcomeAlignment: sanitizeText(record.review.outcomeAlignment || ""),
          }
        : record?.review,
    reviewDueAt: sanitizeText(record?.reviewDueAt || ""),
    createdAt: sanitizeText(record?.createdAt || ""),
    clarifyRoute: sanitizeText(record?.clarifyRoute || ""),
    clarifyProvider: sanitizeText(record?.clarifyProvider || ""),
    clarifyModel: sanitizeText(record?.clarifyModel || ""),
    clarifyAttemptModel: sanitizeText(record?.clarifyAttemptModel || ""),
    interpretRoute: sanitizeText(record?.interpretRoute || ""),
    interpretProvider: sanitizeText(record?.interpretProvider || ""),
    interpretModel: sanitizeText(record?.interpretModel || ""),
    interpretAttemptModel: sanitizeText(record?.interpretAttemptModel || ""),
    sourceCount: Array.isArray(record?.sources) ? record.sources.length : Number(record?.sourceCount || 0),
    hasSafetyNotice: Boolean(record?.safetyNotice || record?.hasSafetyNotice),
  };
}

function sanitizeText(value) {
  return typeof value === "string" ? value : value == null ? "" : String(value);
}

async function countStructuredStateItems(dbFile) {
  const sql = `
    SELECT
      (SELECT COUNT(*) FROM cases) +
      (SELECT COUNT(*) FROM drafts) +
      (SELECT COUNT(*) FROM library_uploads) +
      (SELECT COUNT(*) FROM settings);
  `;
  const { stdout } = await execFileAsync("sqlite3", [dbFile, sql]);
  return Number(stdout.trim() || "0");
}

async function tableExists(dbFile, tableName) {
  const sql = `SELECT COUNT(*) FROM sqlite_master WHERE type = 'table' AND name = '${escapeSQLiteString(tableName)}';`;
  const { stdout } = await execFileAsync("sqlite3", [dbFile, sql]);
  return Number(stdout.trim() || "0") > 0;
}

async function ensureStructuredColumns(dbFile) {
  await ensureTableColumns(dbFile, "cases", CASE_COLUMN_DEFINITIONS);
}

async function ensureUserColumns(dbFile) {
  await ensureTableColumns(dbFile, "users", USER_COLUMN_DEFINITIONS);
}

async function ensureTableColumns(dbFile, tableName, definitions) {
  const columns = await readRows(dbFile, `PRAGMA table_info(${tableName});`);
  const knownColumns = new Set(columns.map((row) => row[1]));
  for (const [name, definition] of Object.entries(definitions)) {
    if (knownColumns.has(name)) continue;
    await runSQL(dbFile, `ALTER TABLE ${tableName} ADD COLUMN ${name} ${definition};`);
  }
}

async function ensureStructuredIndexes(dbFile) {
  await runSQL(
    dbFile,
    `
      CREATE INDEX IF NOT EXISTS idx_cases_owner_key ON cases(owner_key);
      CREATE INDEX IF NOT EXISTS idx_cases_status ON cases(status);
      CREATE INDEX IF NOT EXISTS idx_cases_question_type ON cases(question_type);
      CREATE INDEX IF NOT EXISTS idx_cases_interpret_route ON cases(interpret_route);
      CREATE INDEX IF NOT EXISTS idx_cases_has_review ON cases(has_review);
      CREATE INDEX IF NOT EXISTS idx_cases_has_action ON cases(has_action);
      CREATE INDEX IF NOT EXISTS idx_cases_review_outcome_alignment ON cases(review_outcome_alignment);
      CREATE INDEX IF NOT EXISTS idx_cases_created_at ON cases(created_at);
      CREATE INDEX IF NOT EXISTS idx_cases_review_due_at ON cases(review_due_at);
      CREATE INDEX IF NOT EXISTS idx_sessions_owner_key ON sessions(owner_key);
      DROP INDEX IF EXISTS idx_users_username;
      CREATE UNIQUE INDEX IF NOT EXISTS idx_users_username_active ON users(username) WHERE username <> '';
      CREATE INDEX IF NOT EXISTS idx_auth_login_attempts_locked_until ON auth_login_attempts(locked_until);
      CREATE INDEX IF NOT EXISTS idx_auth_audit_logs_created_at ON auth_audit_logs(created_at);
      CREATE INDEX IF NOT EXISTS idx_auth_audit_logs_event_type ON auth_audit_logs(event_type);
    `
  );
}

async function readBlobStateRows(dbFile) {
  const rows = await readRows(dbFile, "SELECT key, value FROM app_state ORDER BY key ASC;");
  return rows.map(([key, value]) => ({ key, value }));
}

function rowsToState(rows) {
  const state = defaultState();
  for (const row of rows) {
    if (!isKnownStateKey(row.key)) continue;
    try {
      state[row.key] = JSON.parse(row.value);
    } catch {
      state[row.key] = defaultState()[row.key];
    }
  }
  return state;
}

async function readRows(dbFile, sql) {
  const { stdout } = await execFileAsync("sqlite3", ["-separator", "\t", dbFile, sql]);
  return stdout
    .split("\n")
    .filter(Boolean)
    .map((line) => line.split("\t"));
}

async function readScalar(dbFile, sql) {
  const { stdout } = await execFileAsync("sqlite3", [dbFile, sql]);
  return String(stdout || "").trim();
}

function safeJSONParse(value) {
  if (value == null || value === "") return null;
  try {
    return JSON.parse(value);
  } catch {
    return null;
  }
}

async function runSQL(dbFile, sql) {
  await execFileAsync("sqlite3", [dbFile, sql]);
}

function ownerKeyFromOptions(options = {}) {
  return sanitizeText(options?.auth?.ownerKey || options?.ownerKey || LEGACY_OWNER_KEY) || LEGACY_OWNER_KEY;
}

function requestedSessionIdFromOptions(options = {}) {
  return sanitizeText(options?.auth?.sessionId || options?.sessionId || "");
}

function scopedSettingKey(ownerKey, key) {
  return `${ownerKey}|${key}`;
}

function scopedCollectionKey(ownerKey, key) {
  return `${ownerKey}|${key}`;
}

function matchesOwnedKey(rowKey, ownerKey, baseKey) {
  const scopedKey = baseKey ? scopedSettingKey(ownerKey, baseKey) : `${ownerKey}|`;
  if (baseKey && rowKey === scopedKey) return true;
  if (!baseKey && String(rowKey || "").startsWith(scopedKey)) return true;
  return ownerKey === LEGACY_OWNER_KEY && baseKey ? rowKey === baseKey : false;
}

function matchesOwnedCollectionKey(rowKey, ownerKey) {
  return String(rowKey || "").startsWith(`${ownerKey}|`) || (ownerKey === LEGACY_OWNER_KEY && !String(rowKey || "").includes("|"));
}

function readOwnedSetting(rows, ownerKey, settingKey) {
  const scoped = rows.find((row) => row[0] === scopedSettingKey(ownerKey, settingKey));
  if (scoped) return scoped[1];
  if (ownerKey === LEGACY_OWNER_KEY) {
    const legacy = rows.find((row) => row[0] === settingKey);
    if (legacy) return legacy[1];
  }
  return "";
}

function deleteDraftSQL(ownerKey) {
  const scoped = scopedSettingKey(ownerKey, DRAFT_ROW_KEY);
  return ownerKey === LEGACY_OWNER_KEY
    ? `DELETE FROM drafts WHERE draft_key IN ('${escapeSQLiteString(scoped)}', '${escapeSQLiteString(DRAFT_ROW_KEY)}');`
    : `DELETE FROM drafts WHERE draft_key = '${escapeSQLiteString(scoped)}';`;
}

function deleteLibraryUploadsSQL(ownerKey) {
  const prefix = `${escapeSQLiteString(ownerKey)}|%`;
  return ownerKey === LEGACY_OWNER_KEY
    ? `DELETE FROM library_uploads WHERE upload_key LIKE '${prefix}' OR instr(upload_key, '|') = 0;`
    : `DELETE FROM library_uploads WHERE upload_key LIKE '${prefix}';`;
}

function deleteSettingSQL(ownerKey, settingKey) {
  const scoped = scopedSettingKey(ownerKey, settingKey);
  return ownerKey === LEGACY_OWNER_KEY
    ? `DELETE FROM settings WHERE setting_key IN ('${escapeSQLiteString(scoped)}', '${escapeSQLiteString(settingKey)}');`
    : `DELETE FROM settings WHERE setting_key = '${escapeSQLiteString(scoped)}';`;
}

async function readSessionById(dbFile, sessionId) {
  const rows = await readRows(
    dbFile,
    `
      SELECT
        sessions.session_id,
        sessions.user_id,
        sessions.owner_key,
        users.user_kind,
        users.username,
        users.display_name,
        users.role
      FROM sessions
      LEFT JOIN users ON users.user_id = sessions.user_id
      WHERE sessions.session_id = '${escapeSQLiteString(sessionId)}'
      LIMIT 1;
    `
  );
  if (!rows.length) return null;
  const role = rows[0][6] || "anonymous";
  return {
    sessionId: rows[0][0],
    userId: rows[0][1],
    ownerKey: rows[0][2],
    userKind: rows[0][3] || "anonymous",
    username: rows[0][4] || "",
    displayName: rows[0][5] || (role === "anonymous" ? "匿名访客" : ""),
    role,
    permissions: permissionsForRole(role),
    isAuthenticated: role !== "anonymous",
    isNew: false,
  };
}

async function touchSession(dbFile, sessionId) {
  const timestamp = new Date().toISOString();
  await runSQL(
    dbFile,
    `UPDATE sessions SET last_seen_at = '${timestamp}', updated_at = '${timestamp}' WHERE session_id = '${escapeSQLiteString(sessionId)}';`
  );
}

async function readUserById(dbFile, userId) {
  const rows = await readRows(
    dbFile,
    `
      SELECT user_id, owner_key, user_kind, username, password_hash, display_name, role
      FROM users
      WHERE user_id = '${escapeSQLiteString(userId)}'
      LIMIT 1;
    `
  );
  if (!rows.length) return null;
  return {
    userId: rows[0][0],
    ownerKey: rows[0][1],
    userKind: rows[0][2] || "anonymous",
    username: rows[0][3] || "",
    passwordHash: rows[0][4] || "",
    displayName: rows[0][5] || "",
    role: rows[0][6] || "member",
  };
}

async function readUserByUsername(dbFile, username) {
  const rows = await readRows(
    dbFile,
    `
      SELECT user_id, owner_key, user_kind, username, password_hash, display_name, role
      FROM users
      WHERE username = '${escapeSQLiteString(username)}'
      LIMIT 1;
    `
  );
  if (!rows.length) return null;
  return {
    userId: rows[0][0],
    ownerKey: rows[0][1],
    userKind: rows[0][2] || "member",
    username: rows[0][3] || "",
    passwordHash: rows[0][4] || "",
    displayName: rows[0][5] || "",
    role: rows[0][6] || "member",
  };
}

function loginAttemptKey(scope, value) {
  const normalizedValue = sanitizeText(value);
  return normalizedValue ? `${scope}:${normalizedValue}` : "";
}

async function readLoginAttemptByKey(dbFile, attemptKey) {
  if (!attemptKey) return null;
  const rows = await readRows(
    dbFile,
    `
      SELECT attempt_key, failed_count, first_failed_at, locked_until, updated_at
      FROM auth_login_attempts
      WHERE attempt_key = '${escapeSQLiteString(attemptKey)}'
      LIMIT 1;
    `
  );
  if (!rows.length) return null;
  return {
    attemptKey: rows[0][0],
    failedCount: Number(rows[0][1] || "0"),
    firstFailedAt: rows[0][2] || "",
    lockedUntil: rows[0][3] || "",
    updatedAt: rows[0][4] || "",
  };
}

async function readLoginAttempt(dbFile, username) {
  return readLoginAttemptByKey(dbFile, loginAttemptKey("user", username));
}

async function assertLoginAllowed(dbFile, { username = "", sessionId = "" } = {}) {
  const attempts = [
    { scope: "username", attempt: await readLoginAttempt(dbFile, username) },
    { scope: "session", attempt: await readLoginAttemptByKey(dbFile, loginAttemptKey("session", sessionId)) },
  ].filter((entry) => entry.attempt);
  if (!attempts.length) return;
  const now = Date.now();
  let activeLock = null;
  for (const entry of attempts) {
    const lockedUntilMs = entry.attempt.lockedUntil ? Date.parse(entry.attempt.lockedUntil) : 0;
    if (lockedUntilMs && lockedUntilMs > now) {
      activeLock = { scope: entry.scope, lockedUntilMs };
      break;
    }
  }
  if (activeLock) {
    const error = new Error("登录尝试过于频繁，请 15 分钟后再试。");
    error.status = 429;
    error.scope = activeLock.scope;
    error.payload = {
      scope: activeLock.scope,
      lockedUntil: new Date(activeLock.lockedUntilMs).toISOString(),
      retryAfterMinutes: Math.ceil((activeLock.lockedUntilMs - now) / 60000),
    };
    throw error;
  }
  for (const entry of attempts) {
    const firstFailedAtMs = entry.attempt.firstFailedAt ? Date.parse(entry.attempt.firstFailedAt) : 0;
    if (firstFailedAtMs && now - firstFailedAtMs > AUTH_FAILURE_WINDOW_MS) {
      await clearLoginAttempt(dbFile, {
        username: entry.scope === "username" ? username : "",
        sessionId: entry.scope === "session" ? sessionId : "",
      });
    }
  }
}

async function writeFailedLoginAttempt(dbFile, attemptKey, existing) {
  const now = new Date();
  const nowMs = now.getTime();
  const windowExpired = !existing?.firstFailedAt || nowMs - Date.parse(existing.firstFailedAt) > AUTH_FAILURE_WINDOW_MS;
  const failedCount = windowExpired ? 1 : (existing?.failedCount || 0) + 1;
  const firstFailedAt = windowExpired ? now.toISOString() : existing.firstFailedAt;
  const lockedUntil = failedCount >= AUTH_FAILURE_LOCK_THRESHOLD ? new Date(nowMs + AUTH_FAILURE_LOCK_MS).toISOString() : "";
  await runSQL(
    dbFile,
    `
      INSERT INTO auth_login_attempts (attempt_key, failed_count, first_failed_at, locked_until, updated_at)
      VALUES (
        '${escapeSQLiteString(attemptKey)}',
        ${failedCount},
        '${escapeSQLiteString(firstFailedAt)}',
        '${escapeSQLiteString(lockedUntil)}',
        '${now.toISOString()}'
      )
      ON CONFLICT(attempt_key) DO UPDATE SET
        failed_count = excluded.failed_count,
        first_failed_at = excluded.first_failed_at,
        locked_until = excluded.locked_until,
        updated_at = excluded.updated_at;
    `
  );
  return readLoginAttemptByKey(dbFile, attemptKey);
}

async function recordFailedLoginAttempt(dbFile, { username = "", sessionId = "" } = {}) {
  const userKey = loginAttemptKey("user", username);
  const sessionKey = loginAttemptKey("session", sessionId);
  const usernameAttempt = userKey
    ? await writeFailedLoginAttempt(dbFile, userKey, await readLoginAttemptByKey(dbFile, userKey))
    : null;
  const sessionAttempt = sessionKey
    ? await writeFailedLoginAttempt(dbFile, sessionKey, await readLoginAttemptByKey(dbFile, sessionKey))
    : null;
  const sessionLockedUntilMs = sessionAttempt?.lockedUntil ? Date.parse(sessionAttempt.lockedUntil) : 0;
  const usernameLockedUntilMs = usernameAttempt?.lockedUntil ? Date.parse(usernameAttempt.lockedUntil) : 0;
  if (sessionLockedUntilMs && sessionLockedUntilMs >= usernameLockedUntilMs) {
    return { ...sessionAttempt, scope: "session" };
  }
  if (usernameAttempt) {
    return { ...usernameAttempt, scope: "username" };
  }
  return { attemptKey: "", failedCount: 0, firstFailedAt: "", lockedUntil: "", updatedAt: "", scope: "" };
}

async function clearLoginAttempt(dbFile, { username = "", sessionId = "" } = {}) {
  const keys = [loginAttemptKey("user", username), loginAttemptKey("session", sessionId)].filter(Boolean);
  if (!keys.length) return;
  await runSQL(
    dbFile,
    `DELETE FROM auth_login_attempts WHERE attempt_key IN (${keys.map((key) => `'${escapeSQLiteString(key)}'`).join(", ")});`
  );
}

async function appendAuthAudit(
  dbFile,
  { eventType = "", outcome = "", username = "", role = "", sessionId = "", ownerKey = "", detail = "" } = {}
) {
  const createdAt = new Date().toISOString();
  await runSQL(
    dbFile,
    `
      INSERT INTO auth_audit_logs (
        audit_id,
        event_type,
        outcome,
        username,
        role,
        session_id,
        owner_key,
        detail,
        created_at
      ) VALUES (
        '${escapeSQLiteString(`audit-${randomUUID()}`)}',
        '${escapeSQLiteString(eventType)}',
        '${escapeSQLiteString(outcome)}',
        '${escapeSQLiteString(username)}',
        '${escapeSQLiteString(role)}',
        '${escapeSQLiteString(sessionId)}',
        '${escapeSQLiteString(ownerKey)}',
        '${escapeSQLiteString(detail)}',
        '${createdAt}'
      );
    `
  );
}

async function readLockedLoginAttempts(dbFile, limit = 20) {
  const now = new Date().toISOString();
  const rows = await readRows(
    dbFile,
    `
      SELECT attempt_key, failed_count, first_failed_at, locked_until, updated_at
      FROM auth_login_attempts
      WHERE attempt_key LIKE 'user:%' AND locked_until <> '' AND datetime(locked_until) > datetime('${escapeSQLiteString(now)}')
      ORDER BY datetime(locked_until) DESC
      LIMIT ${Math.max(1, Math.min(100, Number(limit) || 20))};
    `
  );
  return rows.map((row) => ({
    attemptKey: String(row[0] || "").replace(/^user:/, ""),
    failedCount: Number(row[1] || "0"),
    firstFailedAt: row[2] || "",
    lockedUntil: row[3] || "",
    updatedAt: row[4] || "",
  }));
}

async function readAuthAuditLogs(dbFile, limit = 20, options = {}) {
  const normalizedUsername = normalizeUsername(options?.username || "");
  const eventType = sanitizeText(options?.eventType || "");
  const outcome = sanitizeText(options?.outcome || "");
  const where = [];
  if (normalizedUsername) {
    where.push(`username = '${escapeSQLiteString(normalizedUsername)}'`);
  }
  if (eventType) {
    where.push(`event_type = '${escapeSQLiteString(eventType)}'`);
  }
  if (outcome) {
    where.push(`outcome = '${escapeSQLiteString(outcome)}'`);
  }
  const rows = await readRows(
    dbFile,
    `
      SELECT event_type, outcome, username, role, session_id, owner_key, detail, created_at
      FROM auth_audit_logs
      ${where.length ? `WHERE ${where.join(" AND ")}` : ""}
      ORDER BY datetime(created_at) DESC
      LIMIT ${Math.max(1, Math.min(100, Number(limit) || 20))};
    `
  );
  return rows.map((row) => ({
    eventType: row[0] || "",
    outcome: row[1] || "",
    username: row[2] || "",
    role: row[3] || "",
    sessionId: row[4] || "",
    ownerKey: row[5] || "",
    detail: row[6] || "",
    createdAt: row[7] || "",
  }));
}

async function ensureDefaultLocalUsers(dbFile) {
  const users = bootstrapLocalUsers();
  for (const user of users) {
    await ensureDefaultLocalUser(dbFile, user);
  }
}

async function ensureDefaultLocalUser(dbFile, { username, password, displayName, role }) {
  const normalizedUsername = normalizeUsername(username);
  const existing = await readUserByUsername(dbFile, normalizedUsername);
  if (existing) return existing;

  const timestamp = new Date().toISOString();
  const userId = `user-${randomUUID()}`;
  const ownerKey = userId;
  await runSQL(
    dbFile,
    `
      INSERT INTO users (user_id, owner_key, user_kind, username, password_hash, display_name, role, created_at, updated_at)
      VALUES (
        '${escapeSQLiteString(userId)}',
        '${escapeSQLiteString(ownerKey)}',
        'member',
        '${escapeSQLiteString(normalizedUsername)}',
        '${escapeSQLiteString(hashPassword(password))}',
        '${escapeSQLiteString(displayName)}',
        '${escapeSQLiteString(role)}',
        '${timestamp}',
        '${timestamp}'
      );
    `
  );
  return readUserByUsername(dbFile, normalizedUsername);
}

async function ensureUsernameAvailable(dbFile, username) {
  const existing = await readUserByUsername(dbFile, username);
  if (existing) {
    const error = new Error("这个用户名已经被占用了");
    error.status = 409;
    throw error;
  }
}

function normalizeUsername(value) {
  return String(value || "").trim().toLowerCase();
}

function envFlag(name, fallback) {
  const raw = process.env[name];
  if (raw == null || raw === "") return fallback;
  const normalized = String(raw).trim().toLowerCase();
  if (["1", "true", "yes", "on"].includes(normalized)) return true;
  if (["0", "false", "no", "off"].includes(normalized)) return false;
  return fallback;
}

function isProductionEnv() {
  return String(process.env.NODE_ENV || "").toLowerCase() === "production";
}

function bootstrapLocalUsers() {
  const users = [];
  const production = isProductionEnv();
  const adminUsername = normalizeUsername(process.env.AGENT_BOOTSTRAP_ADMIN_USERNAME || "admin");
  const adminPassword = String(process.env.AGENT_BOOTSTRAP_ADMIN_PASSWORD || (production ? "" : "admin123456"));
  const adminDisplayName = String(process.env.AGENT_BOOTSTRAP_ADMIN_DISPLAY_NAME || (production ? "管理员" : "管理员演示")).trim() || "管理员";

  if (adminUsername && adminPassword) {
    users.push({
      username: adminUsername,
      password: adminPassword,
      displayName: adminDisplayName,
      role: "admin",
    });
  }

  const demoEnabled = envFlag("AGENT_ENABLE_DEMO_ACCOUNT", !production);
  const demoUsername = normalizeUsername(process.env.AGENT_BOOTSTRAP_DEMO_USERNAME || "demo");
  const demoPassword = String(process.env.AGENT_BOOTSTRAP_DEMO_PASSWORD || "demo123456");
  const demoDisplayName = String(process.env.AGENT_BOOTSTRAP_DEMO_DISPLAY_NAME || "演示账户").trim() || "演示账户";

  if (demoEnabled && demoUsername && demoPassword) {
    users.push({
      username: demoUsername,
      password: demoPassword,
      displayName: demoDisplayName,
      role: "member",
    });
  }

  return users;
}

function normalizeRegistrationPayload(payload = {}) {
  const username = normalizeUsername(payload.username);
  const password = String(payload.password || "");
  const displayName = String(payload.displayName || payload.username || "").trim();

  if (!USERNAME_PATTERN.test(username)) {
    const error = new Error("用户名请用 3 到 32 位字母、数字、点、下划线或横线");
    error.status = 400;
    throw error;
  }
  if (password.length < 6) {
    const error = new Error("密码至少需要 6 位");
    error.status = 400;
    throw error;
  }

  return {
    username,
    password,
    displayName: displayName || username,
  };
}

function hashPassword(password) {
  const salt = randomUUID().replaceAll("-", "");
  const digest = scryptSync(password, salt, 64).toString("hex");
  return `${salt}:${digest}`;
}

function verifyPassword(password, passwordHash) {
  const [salt, expectedDigest] = String(passwordHash || "").split(":");
  if (!salt || !expectedDigest) return false;
  const actualDigest = scryptSync(password, salt, 64);
  const expectedBuffer = Buffer.from(expectedDigest, "hex");
  if (actualDigest.length !== expectedBuffer.length) return false;
  return timingSafeEqual(actualDigest, expectedBuffer);
}

async function bindSessionToUser(requestedSessionId, userId, options = {}) {
  const context = await ensureStateDatabase(options);
  const dbFile = context.dbFile;
  const user = await readUserById(dbFile, userId);
  if (!user) {
    const error = new Error("用户不存在");
    error.status = 404;
    throw error;
  }

  const currentSession = requestedSessionId ? await ensureSessionContext(requestedSessionId, options) : await ensureSessionContext("", options);
  if (currentSession.ownerKey && currentSession.ownerKey !== user.ownerKey) {
    await migrateOwnedState(dbFile, currentSession.ownerKey, user.ownerKey);
  }

  const timestamp = new Date().toISOString();
  await runSQL(
    dbFile,
    `
      UPDATE sessions
      SET user_id = '${escapeSQLiteString(user.userId)}',
          owner_key = '${escapeSQLiteString(user.ownerKey)}',
          updated_at = '${timestamp}',
          last_seen_at = '${timestamp}'
      WHERE session_id = '${escapeSQLiteString(currentSession.sessionId)}';

      UPDATE users
      SET updated_at = '${timestamp}'
      WHERE user_id = '${escapeSQLiteString(user.userId)}';
    `
  );

  return {
    sessionId: currentSession.sessionId,
    userId: user.userId,
    ownerKey: user.ownerKey,
    userKind: user.userKind,
    username: user.username,
    displayName: user.displayName || user.username,
    role: user.role,
    permissions: permissionsForRole(user.role),
    isAuthenticated: true,
    isNew: false,
  };
}

async function migrateOwnedState(dbFile, fromOwnerKey, toOwnerKey) {
  if (!fromOwnerKey || !toOwnerKey || fromOwnerKey === toOwnerKey) return;
  const source = await readStructuredState(dbFile, fromOwnerKey);
  const target = await readStructuredState(dbFile, toOwnerKey);
  const merged = mergeStructuredState(target, source);
  await clearStructuredState(dbFile, fromOwnerKey);
  await replaceStructuredState(dbFile, merged, toOwnerKey);
}

function mergeStructuredState(target = defaultState(), source = defaultState()) {
  return {
    [STATE_KEYS.history]: mergeUniqueRecords(target[STATE_KEYS.history], source[STATE_KEYS.history], "id"),
    [STATE_KEYS.library]: mergeUniqueRecords(target[STATE_KEYS.library], source[STATE_KEYS.library], "name"),
    [STATE_KEYS.current]: target[STATE_KEYS.current] ?? source[STATE_KEYS.current] ?? null,
    [STATE_KEYS.draft]: target[STATE_KEYS.draft] ?? source[STATE_KEYS.draft] ?? null,
    [STATE_KEYS.remoteModel]:
      target[STATE_KEYS.remoteModel] && target[STATE_KEYS.remoteModel] !== defaultState()[STATE_KEYS.remoteModel]
        ? target[STATE_KEYS.remoteModel]
        : source[STATE_KEYS.remoteModel] || defaultState()[STATE_KEYS.remoteModel],
  };
}

function mergeUniqueRecords(primary = [], secondary = [], key = "id") {
  const map = new Map();
  for (const item of secondary || []) {
    const lookup = String(item?.[key] || "").trim();
    if (!lookup) continue;
    map.set(lookup, item);
  }
  for (const item of primary || []) {
    const lookup = String(item?.[key] || "").trim();
    if (!lookup) continue;
    map.set(lookup, item);
  }
  return Array.from(map.values());
}

async function clearStructuredState(dbFile, ownerKey) {
  await runSQL(
    dbFile,
    `
      DELETE FROM cases WHERE owner_key = '${escapeSQLiteString(ownerKey)}';
      ${deleteDraftSQL(ownerKey)}
      ${deleteLibraryUploadsSQL(ownerKey)}
      ${deleteSettingSQL(ownerKey, SETTING_REMOTE_MODEL)}
      ${deleteSettingSQL(ownerKey, SETTING_CURRENT_CASE)}
    `
  );
}

async function countRows(dbFile, tableName) {
  const { stdout } = await execFileAsync("sqlite3", [dbFile, `SELECT COUNT(*) FROM ${tableName};`]);
  return Number(stdout.trim() || "0");
}

export const STATE_PATHS = {
  stateDir: STATE_DIR,
  dbFile: DATABASE_FILE,
  legacyFile: LEGACY_STATE_FILE,
};
