import path from "node:path";
import { appendFile, mkdir, readFile } from "node:fs/promises";
import { STATE_PATHS } from "./state-store.js";

function normalizeRuntimeErrorEntry(entry = {}) {
  return {
    at: String(entry.at || new Date().toISOString()),
    method: String(entry.method || "GET").toUpperCase(),
    pathname: String(entry.pathname || "/"),
    status: Number(entry.status || 500),
    message: String(entry.message || ""),
    stack: String(entry.stack || ""),
  };
}

export function runtimeErrorLogPath({ logDir = path.join(STATE_PATHS.stateDir, "logs") } = {}) {
  return path.join(logDir, "server-errors.ndjson");
}

export async function appendRuntimeErrorLog(entry, { logDir = path.join(STATE_PATHS.stateDir, "logs") } = {}) {
  await mkdir(logDir, { recursive: true });
  const file = runtimeErrorLogPath({ logDir });
  const normalized = normalizeRuntimeErrorEntry(entry);
  await appendFile(file, `${JSON.stringify(normalized)}\n`, "utf8");
  return normalized;
}

export async function listRuntimeErrorLogs({
  logDir = path.join(STATE_PATHS.stateDir, "logs"),
  limit = 20,
} = {}) {
  const file = runtimeErrorLogPath({ logDir });
  const raw = await readFile(file, "utf8").catch(() => "");
  const safeLimit = Math.max(1, Math.min(100, Math.trunc(Number(limit) || 20)));
  return raw
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean)
    .map((line) => {
      try {
        return normalizeRuntimeErrorEntry(JSON.parse(line));
      } catch {
        return null;
      }
    })
    .filter(Boolean)
    .slice(-safeLimit)
    .reverse();
}
