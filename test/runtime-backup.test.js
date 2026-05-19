import assert from "node:assert/strict";
import test from "node:test";
import path from "node:path";
import os from "node:os";
import { mkdtemp, readFile, writeFile } from "node:fs/promises";
import {
  createRuntimeBackup,
  createBackupStamp,
  listRuntimeBackups,
  pruneRuntimeBackups,
  restoreRuntimeBackup,
} from "../src/server/runtime-backup.js";

test("creates stable backup stamp", () => {
  const stamp = createBackupStamp(new Date("2026-05-12T09:08:07.000Z"));
  assert.equal(stamp, "20260512T090807");
});

test("creates sqlite backup and metadata snapshot", async () => {
  const dir = await mkdtemp(path.join(os.tmpdir(), "guanyuan-runtime-backup-"));
  const dbFile = path.join(dir, "app-state.sqlite");
  const backupDir = path.join(dir, "backups");
  await writeFile(dbFile, "sqlite-data", "utf8");

  const backup = await createRuntimeBackup({
    dbFile,
    backupDir,
    now: new Date("2026-05-12T09:08:07.000Z"),
  });

  const copied = await readFile(backup.backupFile, "utf8");
  const metadata = JSON.parse(await readFile(backup.metadataFile, "utf8"));

  assert.equal(copied, "sqlite-data");
  assert.equal(backup.createdAt, "2026-05-12T09:08:07.000Z");
  assert.equal(metadata.backupFile, backup.backupFile);
  assert.equal(metadata.sourceFile, dbFile);
  assert.ok(backup.sizeBytes > 0);
});

test("lists backup inventory newest first", async () => {
  const dir = await mkdtemp(path.join(os.tmpdir(), "guanyuan-runtime-backup-list-"));
  const dbFile = path.join(dir, "app-state.sqlite");
  const backupDir = path.join(dir, "backups");
  await writeFile(dbFile, "sqlite-data", "utf8");

  await createRuntimeBackup({
    dbFile,
    backupDir,
    now: new Date("2026-05-10T09:08:07.000Z"),
  });
  await createRuntimeBackup({
    dbFile,
    backupDir,
    now: new Date("2026-05-12T09:08:07.000Z"),
  });

  const items = await listRuntimeBackups({ backupDir });
  assert.equal(items.length, 2);
  assert.equal(items[0].createdAt, "2026-05-12T09:08:07.000Z");
  assert.equal(items[1].createdAt, "2026-05-10T09:08:07.000Z");
});

test("prunes older backups while keeping newest retention set", async () => {
  const dir = await mkdtemp(path.join(os.tmpdir(), "guanyuan-runtime-backup-prune-"));
  const dbFile = path.join(dir, "app-state.sqlite");
  const backupDir = path.join(dir, "backups");
  await writeFile(dbFile, "sqlite-data", "utf8");

  await createRuntimeBackup({ dbFile, backupDir, now: new Date("2026-05-01T00:00:00.000Z") });
  await createRuntimeBackup({ dbFile, backupDir, now: new Date("2026-05-02T00:00:00.000Z") });
  await createRuntimeBackup({ dbFile, backupDir, now: new Date("2026-05-12T00:00:00.000Z") });

  const result = await pruneRuntimeBackups({
    backupDir,
    keepLatest: 2,
    maxAgeDays: 5,
    now: new Date("2026-05-12T12:00:00.000Z"),
  });

  assert.equal(result.totalBefore, 3);
  assert.equal(result.totalAfter, 2);
  assert.equal(result.removed.length, 1);
  const items = await listRuntimeBackups({ backupDir });
  assert.equal(items.length, 2);
  assert.equal(items[0].createdAt, "2026-05-12T00:00:00.000Z");
});

test("restores runtime database from backup snapshot", async () => {
  const dir = await mkdtemp(path.join(os.tmpdir(), "guanyuan-runtime-backup-restore-"));
  const dbFile = path.join(dir, "app-state.sqlite");
  const backupDir = path.join(dir, "backups");
  await writeFile(dbFile, "sqlite-before", "utf8");

  const backup = await createRuntimeBackup({
    dbFile,
    backupDir,
    now: new Date("2026-05-12T09:08:07.000Z"),
  });

  await writeFile(dbFile, "sqlite-after", "utf8");
  const restored = await restoreRuntimeBackup({
    backupFile: backup.backupFile,
    dbFile,
  });

  const content = await readFile(dbFile, "utf8");
  assert.equal(content, "sqlite-before");
  assert.equal(restored.backupFile, backup.backupFile);
  assert.ok(restored.sizeBytes > 0);
});
