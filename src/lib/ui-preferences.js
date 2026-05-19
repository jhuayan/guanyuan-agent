import { loadJSON } from "./storage.js";

export const UI_PREFERENCES_STORAGE_KEY = "guanyuan_ui_preferences";
export const HISTORY_FILTER_STORAGE_KEY = "guanyuan_history_filters";
const LIBRARY_STATUS_FILTERS = new Set(["all", "needsReindex", "localReady", "builtIn"]);

export function defaultUiPreferences(providerMode = "localRules") {
  return {
    providerMode,
    currentView: "cast",
    libraryStatusFilter: "all",
    librarySearchQuery: "用神 动爻",
    librarySearchTrail: [],
  };
}

export function normalizeUiPreferences(value, { localProvider = "localRules", remoteProvider = "remoteApi" } = {}) {
  const base = defaultUiPreferences(localProvider);
  const next = value && typeof value === "object" ? value : {};
  const providerMode = next.providerMode === remoteProvider ? remoteProvider : localProvider;
  const allowedViews = new Set(["cast", "reading", "library", "history"]);
  const currentView = allowedViews.has(String(next.currentView || "").trim()) ? String(next.currentView).trim() : base.currentView;
  const libraryStatusFilter = LIBRARY_STATUS_FILTERS.has(String(next.libraryStatusFilter || "").trim())
    ? String(next.libraryStatusFilter).trim()
    : base.libraryStatusFilter;
  const librarySearchQuery = typeof next.librarySearchQuery === "string"
    ? next.librarySearchQuery.trim()
    : base.librarySearchQuery;
  const librarySearchTrail = Array.isArray(next.librarySearchTrail)
    ? next.librarySearchTrail
        .map((item) => String(item || "").trim())
        .filter(Boolean)
        .slice(0, 8)
    : base.librarySearchTrail;
  return {
    providerMode,
    currentView,
    libraryStatusFilter,
    librarySearchQuery,
    librarySearchTrail,
  };
}

export function defaultHistoryFilterState() {
  return {
    primary: "all",
    advanced: {
      interpretRoute: "",
      hasReview: "",
      hasAction: "",
      reviewAlignment: "",
    },
  };
}

export function normalizeHistoryFilterState(state) {
  const base = defaultHistoryFilterState();
  const normalized = state && typeof state === "object" ? state : {};
  const primary = typeof normalized.primary === "string" ? normalized.primary.trim() : "";
  const advanced = normalized.advanced && typeof normalized.advanced === "object" ? normalized.advanced : {};
  const allowedPrimary = new Set(["all", "事业", "待复盘", "已复盘"]);
  const allowedRoute = new Set(["", "remote", "local", "fallback"]);
  const allowedBinary = new Set(["", "1", "0"]);
  const allowedReviewAlignment = new Set(["", "supports", "recheck", "reframe"]);

  return {
    primary: allowedPrimary.has(primary) ? primary : base.primary,
    advanced: {
      interpretRoute: allowedRoute.has(String(advanced.interpretRoute || "").trim()) ? String(advanced.interpretRoute || "").trim() : "",
      hasReview: allowedBinary.has(String(advanced.hasReview || "").trim()) ? String(advanced.hasReview || "").trim() : "",
      hasAction: allowedBinary.has(String(advanced.hasAction || "").trim()) ? String(advanced.hasAction || "").trim() : "",
      reviewAlignment: allowedReviewAlignment.has(String(advanced.reviewAlignment || "").trim())
        ? String(advanced.reviewAlignment || "").trim()
        : "",
    },
  };
}

export function readUiPreferences({
  storageKey = UI_PREFERENCES_STORAGE_KEY,
  load = (key, fallback) => loadJSON(key, fallback),
  localProvider = "localRules",
  remoteProvider = "remoteApi",
} = {}) {
  return normalizeUiPreferences(load(storageKey, defaultUiPreferences(localProvider)), {
    localProvider,
    remoteProvider,
  });
}

export function readHistoryFilterState({
  storageKey = HISTORY_FILTER_STORAGE_KEY,
  load = (key, fallback) => loadJSON(key, fallback),
} = {}) {
  return normalizeHistoryFilterState(load(storageKey, defaultHistoryFilterState()));
}

export function readUiSession({
  load = (key, fallback) => loadJSON(key, fallback),
  uiStorageKey = UI_PREFERENCES_STORAGE_KEY,
  historyStorageKey = HISTORY_FILTER_STORAGE_KEY,
  localProvider = "localRules",
  remoteProvider = "remoteApi",
} = {}) {
  return {
    ui: readUiPreferences({
      load,
      storageKey: uiStorageKey,
      localProvider,
      remoteProvider,
    }),
    history: readHistoryFilterState({
      load,
      storageKey: historyStorageKey,
    }),
  };
}

export function writeUiPreferences(value, {
  storage = globalThis.localStorage,
  storageKey = UI_PREFERENCES_STORAGE_KEY,
  localProvider = "localRules",
  remoteProvider = "remoteApi",
} = {}) {
  storage.setItem(storageKey, JSON.stringify(normalizeUiPreferences(value, { localProvider, remoteProvider })));
}

export function writeHistoryFilterState(value, {
  storage = globalThis.localStorage,
  storageKey = HISTORY_FILTER_STORAGE_KEY,
} = {}) {
  storage.setItem(storageKey, JSON.stringify(normalizeHistoryFilterState(value)));
}

export function writeUiSession({
  ui,
  history,
}, {
  storage = globalThis.localStorage,
  uiStorageKey = UI_PREFERENCES_STORAGE_KEY,
  historyStorageKey = HISTORY_FILTER_STORAGE_KEY,
  localProvider = "localRules",
  remoteProvider = "remoteApi",
} = {}) {
  writeUiPreferences(ui, {
    storage,
    storageKey: uiStorageKey,
    localProvider,
    remoteProvider,
  });
  writeHistoryFilterState(history, {
    storage,
    storageKey: historyStorageKey,
  });
}
