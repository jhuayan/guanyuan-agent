export const STORAGE_KEYS = {
  history: "guanyuan_history",
  library: "guanyuan_library",
  current: "guanyuan_current",
  draft: "guanyuan_draft",
  remoteModel: "guanyuan_remote_model",
};

const STATE_ENDPOINT = "/api/state";

export function loadJSON(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
}

export function saveJSON(key, value) {
  const localValue = prepareLocalCacheValue(key, value);
  try {
    localStorage.setItem(key, JSON.stringify(localValue));
  } catch {
    // Keep the app usable even if localStorage is full or unavailable.
  }
  void persistJSONToServer(key, value);
}

export function saveHistory(record) {
  const history = loadJSON(STORAGE_KEYS.history, []);
  const next = [record, ...history.filter((item) => item.id !== record.id)].slice(0, 30);
  saveJSON(STORAGE_KEYS.history, next);
  return next;
}

export async function hydrateStorageFromServer(fetchImpl = globalThis.fetch) {
  if (!fetchImpl) return false;

  try {
    const response = await fetchImpl(STATE_ENDPOINT);
    if (!response.ok) return false;
    const payload = await response.json();
    const state = payload?.state || {};
    for (const [key, value] of Object.entries(state)) {
      const localValue = loadJSON(key, undefined);
      const merged = shouldPreferLocalValue(key, localValue, value) ? localValue : value;
      if (merged !== undefined) {
        localStorage.setItem(key, JSON.stringify(merged));
      }
      if (merged !== value) {
        void persistJSONToServer(key, merged, fetchImpl);
      }
    }
    return true;
  } catch {
    return false;
  }
}

async function persistJSONToServer(key, value, fetchImpl = globalThis.fetch) {
  if (!fetchImpl) return;
  try {
    await fetchImpl(STATE_ENDPOINT, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ key, value }),
    });
  } catch {
    // Keep local cache usable even if the dev server is unavailable.
  }
}

export function shouldPreferLocalValue(key, localValue, serverValue) {
  if (localValue == null) return false;

  if (key === STORAGE_KEYS.history || key === STORAGE_KEYS.library) {
    return Array.isArray(localValue) && localValue.length > 0 && (!Array.isArray(serverValue) || serverValue.length === 0);
  }

  if (key === STORAGE_KEYS.current || key === STORAGE_KEYS.draft) {
    return localValue != null && serverValue == null;
  }

  if (key === STORAGE_KEYS.remoteModel) {
    return typeof localValue === "string" && localValue && (!serverValue || serverValue === "deepseek-v4-flash");
  }

  return false;
}

function prepareLocalCacheValue(key, value) {
  if (key === STORAGE_KEYS.history && Array.isArray(value)) {
    return value.map(compactCaseRecord);
  }

  if (key === STORAGE_KEYS.current && value && typeof value === "object") {
    return compactCaseRecord(value);
  }

  return value;
}

function compactCaseRecord(record) {
  if (!record || typeof record !== "object") {
    return record;
  }

  const next = {
    ...record,
    sources: Array.isArray(record.sources) ? record.sources.slice(0, 5).map(compactSourceRecord) : record.sources,
    modelSourceBasis: Array.isArray(record.modelSourceBasis)
      ? record.modelSourceBasis.slice(0, 5).map(compactModelSourceBasis)
      : record.modelSourceBasis,
  };

  if (next.modelOutput) {
    delete next.modelOutput;
  }

  return next;
}

function compactSourceRecord(source) {
  if (!source || typeof source !== "object") {
    return source;
  }

  const next = { ...source };
  if (typeof next.body === "string") {
    next.body = clipText(next.body, 240);
  }
  if (typeof next.content === "string") {
    next.content = clipText(next.content, 800);
  }
  return next;
}

function compactModelSourceBasis(source) {
  if (!source || typeof source !== "object") {
    return source;
  }

  const next = { ...source };
  if (typeof next.summary === "string") {
    next.summary = clipText(next.summary, 240);
  }
  return next;
}

function clipText(value, maxLength) {
  const text = String(value || "");
  if (text.length <= maxLength) return text;
  return `${text.slice(0, Math.max(0, maxLength - 1))}…`;
}
