import path from "node:path";

export const MIME_TYPES = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".jsonl": "application/x-ndjson; charset=utf-8",
  ".txt": "text/plain; charset=utf-8",
  ".md": "text/markdown; charset=utf-8",
  ".svg": "image/svg+xml",
};

export function staticMimeType(filePath) {
  return MIME_TYPES[path.extname(filePath)] || "application/octet-stream";
}

export function staticCacheControl(filePath) {
  const extension = path.extname(filePath);
  if (extension === ".html") return "no-cache";
  if (extension === ".js" || extension === ".css" || extension === ".svg") return "public, max-age=300";
  return "public, max-age=60";
}

export function staticResponseHeaders(filePath) {
  return {
    "Content-Type": staticMimeType(filePath),
    "Cache-Control": staticCacheControl(filePath),
    "X-Content-Type-Options": "nosniff",
  };
}
