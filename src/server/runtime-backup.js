import path from "node:path";
import { copyFile, mkdir, readFile, readdir, rm, stat, writeFile } from "node:fs/promises";
import { STATE_PATHS } from "./state-store.js";

function pad(value) {
  return String(value).padStart(2, "0");
}

export function createBackupStamp(now = new Date()) {
  return [
    now.getUTCFullYear(),
    pad(now.getUTCMonth() + 1),
    pad(now.getUTCDate()),
    "T",
    pad(now.getUTCHours()),
    pad(now.getUTCMinutes()),
    pad(now.getUTCSeconds()),
  ].join("");
}

export async function createRuntimeBackup({
  dbFile = STATE_PATHS.dbFile,
  backupDir = path.join(STATE_PATHS.stateDir, "backups"),
  now = new Date(),
} = {}) {
  const sourceStats = await stat(dbFile).catch(() => null);
  if (!sourceStats) {
    const error = new Error("Runtime database not found");
    error.status = 404;
    throw error;
  }

  await mkdir(backupDir, { recursive: true });
  const stamp = createBackupStamp(now);
  const backupFile = path.join(backupDir, `app-state-${stamp}.sqlite`);
  const metadataFile = path.join(backupDir, `app-state-${stamp}.json`);

  await copyFile(dbFile, backupFile);
  const backupStats = await stat(backupFile);
  const metadata = {
    createdAt: now.toISOString(),
    sourceFile: dbFile,
    backupFile,
    sizeBytes: backupStats.size,
  };
  await writeFile(metadataFile, `${JSON.stringify(metadata, null, 2)}\n`, "utf8");

  return {
    createdAt: metadata.createdAt,
    sourceFile: dbFile,
    backupFile,
    metadataFile,
    sizeBytes: backupStats.size,
  };
}

async function readBackupMetadata(filePath) {
  const raw = await readFile(filePath, "utf8");
  return JSON.parse(raw);
}

function normalizeBackupRecord(metadata = {}) {
  return {
    createdAt: String(metadata.createdAt || ""),
    sourceFile: String(metadata.sourceFile || ""),
    backupFile: String(metadata.backupFile || ""),
    metadataFile: String(metadata.metadataFile || ""),
    sizeBytes: Number(metadata.sizeBytes || 0),
  };
}

export async function listRuntimeBackups({
  backupDir = path.join(STATE_PATHS.stateDir, "backups"),
} = {}) {
  await mkdir(backupDir, { recursive: true });
  const names = await readdir(backupDir).catch(() => []);
  const metadataFiles = names.filter((name) => /^app-state-\d{8}T\d{6}\.json$/.test(name)).sort().reverse();
  const items = [];
  for (const name of metadataFiles) {
    const metadataFile = path.join(backupDir, name);
    try {
      const metadata = normalizeBackupRecord(await readBackupMetadata(metadataFile));
      items.push({
        ...metadata,
        metadataFile,
      });
    } catch {
      items.push({
        createdAt: "",
        sourceFile: "",
        backupFile: metadataFile.replace(/\.json$/, ".sqlite"),
        metadataFile,
        sizeBytes: 0,
        broken: true,
      });
    }
  }
  return items;
}

export async function pruneRuntimeBackups({
  backupDir = path.join(STATE_PATHS.stateDir, "backups"),
  keepLatest = 10,
  maxAgeDays = 30,
  now = new Date(),
} = {}) {
  const items = await listRuntimeBackups({ backupDir });
  const safeKeepLatest = Math.max(1, Math.trunc(Number(keepLatest) || 10));
  const safeMaxAgeDays = Math.max(1, Math.trunc(Number(maxAgeDays) || 30));
  const cutoffMs = now.getTime() - safeMaxAgeDays * 24 * 60 * 60 * 1000;

  const kept = [];
  const removed = [];

  for (const [index, item] of items.entries()) {
    const createdAtMs = item.createdAt ? new Date(item.createdAt).getTime() : 0;
    const overRetentionCount = index >= safeKeepLatest;
    const overRetentionAge = createdAtMs > 0 && createdAtMs < cutoffMs;
    const shouldRemove = item.broken || overRetentionCount || (overRetentionAge && index >= safeKeepLatest);

    if (!shouldRemove) {
      kept.push(item);
      continue;
    }

    await rm(item.metadataFile, { force: true }).catch(() => {});
    await rm(item.backupFile, { force: true }).catch(() => {});
    removed.push(item);
  }

  return {
    kept,
    removed,
    keepLatest: safeKeepLatest,
    maxAgeDays: safeMaxAgeDays,
    totalBefore: items.length,
    totalAfter: kept.length,
  };
}

export async function restoreRuntimeBackup({
  backupFile,
  dbFile = STATE_PATHS.dbFile,
} = {}) {
  const sourceFile = String(backupFile || "").trim();
  if (!sourceFile) {
    const error = new Error("Backup file path is required");
    error.status = 400;
    throw error;
  }

  const sourceStats = await stat(sourceFile).catch(() => null);
  if (!sourceStats) {
    const error = new Error("Backup file not found");
    error.status = 404;
    throw error;
  }

  await mkdir(path.dirname(dbFile), { recursive: true });
  await copyFile(sourceFile, dbFile);
  const targetStats = await stat(dbFile);
  return {
    restoredAt: new Date().toISOString(),
    backupFile: sourceFile,
    dbFile,
    sizeBytes: targetStats.size,
  };
}
