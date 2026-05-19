import { restoreRuntimeBackup } from "../src/server/runtime-backup.js";

const backupFile = process.argv[2] || "";

if (!backupFile) {
  console.error(JSON.stringify({
    ok: false,
    error: "Usage: node scripts/restore-runtime-backup.js <backup-file>",
    status: 400,
  }, null, 2));
  process.exitCode = 1;
} else {
  try {
    const result = await restoreRuntimeBackup({ backupFile });
    console.log(JSON.stringify({ ok: true, result }, null, 2));
  } catch (error) {
    console.error(JSON.stringify({
      ok: false,
      error: error?.message || "Restore failed",
      status: error?.status || 500,
    }, null, 2));
    process.exitCode = 1;
  }
}
