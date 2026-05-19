import { readFileSync, existsSync } from "node:fs";
import path from "node:path";

export function loadEnvFiles({ cwd = process.cwd(), files = [".env.local", ".env"] } = {}) {
  const loaded = [];
  for (const file of files) {
    const filePath = path.resolve(cwd, file);
    if (!existsSync(filePath)) continue;

    const parsed = parseEnvFile(readFileSync(filePath, "utf8"));
    for (const [key, value] of Object.entries(parsed)) {
      if (process.env[key] == null) {
        process.env[key] = value;
      }
    }
    loaded.push(file);
  }
  return loaded;
}

export function parseEnvFile(content) {
  const env = {};
  for (const line of content.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;

    const index = trimmed.indexOf("=");
    if (index < 0) continue;

    const key = trimmed.slice(0, index).trim();
    const rawValue = trimmed.slice(index + 1).trim();
    if (!isValidKey(key)) continue;

    env[key] = unquote(rawValue);
  }
  return env;
}

export function redacted(value) {
  if (!value) return "";
  if (value.length <= 8) return "***";
  return `${value.slice(0, 4)}...${value.slice(-4)}`;
}

function isValidKey(key) {
  return /^[A-Z_][A-Z0-9_]*$/i.test(key);
}

function unquote(value) {
  if ((value.startsWith('"') && value.endsWith('"')) || (value.startsWith("'") && value.endsWith("'"))) {
    return value.slice(1, -1);
  }
  return value;
}
