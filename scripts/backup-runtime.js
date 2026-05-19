import { createRuntimeBackup } from "../src/server/runtime-backup.js";

try {
  const backup = await createRuntimeBackup();
  console.log(JSON.stringify({ ok: true, backup }, null, 2));
} catch (error) {
  console.error(JSON.stringify({
    ok: false,
    error: error?.message || "Backup failed",
    status: error?.status || 500,
  }, null, 2));
  process.exitCode = 1;
}
