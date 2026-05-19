import assert from "node:assert/strict";
import test from "node:test";
import path from "node:path";
import os from "node:os";
import { mkdtemp } from "node:fs/promises";
import { appendRuntimeErrorLog, listRuntimeErrorLogs, runtimeErrorLogPath } from "../src/server/runtime-error-log.js";

test("writes and reads runtime error logs newest first", async () => {
  const dir = await mkdtemp(path.join(os.tmpdir(), "guanyuan-runtime-errors-"));
  const logDir = path.join(dir, "logs");

  await appendRuntimeErrorLog(
    {
      at: "2026-05-12T09:00:00.000Z",
      method: "GET",
      pathname: "/api/health",
      status: 500,
      message: "health failed",
    },
    { logDir }
  );
  await appendRuntimeErrorLog(
    {
      at: "2026-05-12T10:00:00.000Z",
      method: "POST",
      pathname: "/api/admin/backup",
      status: 500,
      message: "backup failed",
    },
    { logDir }
  );

  const items = await listRuntimeErrorLogs({ logDir, limit: 10 });
  assert.equal(items.length, 2);
  assert.equal(items[0].pathname, "/api/admin/backup");
  assert.equal(items[1].pathname, "/api/health");
});

test("returns default log file path under runtime logs", () => {
  const file = runtimeErrorLogPath({ logDir: "/tmp/runtime-logs" });
  assert.equal(file, "/tmp/runtime-logs/server-errors.ndjson");
});
