import { pruneRuntimeBackups } from "../src/server/runtime-backup.js";

const keepLatest = Number(process.argv[2] || "10");
const maxAgeDays = Number(process.argv[3] || "30");

try {
  const result = await pruneRuntimeBackups({ keepLatest, maxAgeDays });
  console.log(JSON.stringify({ ok: true, result }, null, 2));
} catch (error) {
  console.error(JSON.stringify({
    ok: false,
    error: error?.message || "Prune failed",
    status: error?.status || 500,
  }, null, 2));
  process.exitCode = 1;
}
