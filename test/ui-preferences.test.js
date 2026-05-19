import assert from "node:assert/strict";
import test from "node:test";
import {
  defaultHistoryFilterState,
  defaultUiPreferences,
  normalizeHistoryFilterState,
  normalizeUiPreferences,
  readHistoryFilterState,
  readUiSession,
  readUiPreferences,
  writeHistoryFilterState,
  writeUiSession,
  writeUiPreferences,
} from "../src/lib/ui-preferences.js";

function createMemoryStorage() {
  const store = new Map();
  return {
    getItem(key) {
      return store.has(key) ? store.get(key) : null;
    },
    setItem(key, value) {
      store.set(key, String(value));
    },
  };
}

test("normalizes ui preferences to known provider mode and view", () => {
  assert.deepEqual(normalizeUiPreferences(null), defaultUiPreferences());
  assert.deepEqual(
    normalizeUiPreferences({
      providerMode: "remoteApi",
      currentView: "history",
      libraryStatusFilter: "localReady",
      librarySearchQuery: "世应 官鬼",
      librarySearchTrail: ["用神", "官鬼"],
    }),
    {
      providerMode: "remoteApi",
      currentView: "history",
      libraryStatusFilter: "localReady",
      librarySearchQuery: "世应 官鬼",
      librarySearchTrail: ["用神", "官鬼"],
    }
  );
  assert.deepEqual(
    normalizeUiPreferences({ providerMode: "weird", currentView: "unknown", libraryStatusFilter: "odd" }),
    defaultUiPreferences()
  );
  assert.equal(
    normalizeUiPreferences({ librarySearchQuery: "   " }).librarySearchQuery,
    ""
  );
  assert.deepEqual(
    normalizeUiPreferences({ librarySearchTrail: ["用神", "  ", null, "官鬼", "用神"] }).librarySearchTrail,
    ["用神", "官鬼", "用神"]
  );
});

test("normalizes history filter state to supported values", () => {
  assert.deepEqual(normalizeHistoryFilterState(null), defaultHistoryFilterState());
  assert.deepEqual(
    normalizeHistoryFilterState({
      primary: "事业",
      advanced: {
        interpretRoute: "remote",
        hasReview: "1",
        hasAction: "0",
        reviewAlignment: "supports",
      },
    }),
    {
      primary: "事业",
      advanced: {
        interpretRoute: "remote",
        hasReview: "1",
        hasAction: "0",
        reviewAlignment: "supports",
      },
    }
  );
  assert.deepEqual(
    normalizeHistoryFilterState({
      primary: "别的",
      advanced: {
        interpretRoute: "unexpected",
        hasReview: "yes",
        hasAction: "no",
        reviewAlignment: "mystery",
      },
    }),
    defaultHistoryFilterState()
  );
});

test("reads and writes ui preferences through storage", () => {
  const storage = createMemoryStorage();

  writeUiPreferences({
    providerMode: "remoteApi",
    currentView: "library",
    libraryStatusFilter: "needsReindex",
    librarySearchQuery: "换工作",
    librarySearchTrail: ["换工作", "官鬼"],
  }, { storage });
  const preferences = readUiPreferences({
    load(key, fallback) {
      const raw = storage.getItem(key);
      return raw ? JSON.parse(raw) : fallback;
    },
  });

  assert.deepEqual(preferences, {
    providerMode: "remoteApi",
    currentView: "library",
    libraryStatusFilter: "needsReindex",
    librarySearchQuery: "换工作",
    librarySearchTrail: ["换工作", "官鬼"],
  });
});

test("reads and writes history filter state through storage", () => {
  const storage = createMemoryStorage();

  writeHistoryFilterState(
    {
      primary: "待复盘",
      advanced: {
        interpretRoute: "fallback",
        hasReview: "0",
        hasAction: "1",
        reviewAlignment: "recheck",
      },
    },
    { storage }
  );
  const filters = readHistoryFilterState({
    load(key, fallback) {
      const raw = storage.getItem(key);
      return raw ? JSON.parse(raw) : fallback;
    },
  });

  assert.deepEqual(filters, {
    primary: "待复盘",
    advanced: {
      interpretRoute: "fallback",
      hasReview: "0",
      hasAction: "1",
      reviewAlignment: "recheck",
    },
  });
});

test("restores a realistic ui session from storage", () => {
  const storage = createMemoryStorage();

  writeUiSession(
    {
      ui: {
        providerMode: "remoteApi",
        currentView: "history",
        libraryStatusFilter: "builtIn",
        librarySearchQuery: "用神 动爻",
        librarySearchTrail: ["用神", "世应"],
      },
      history: {
        primary: "事业",
        advanced: {
          interpretRoute: "remote",
          hasReview: "0",
          hasAction: "1",
          reviewAlignment: "reframe",
        },
      },
    },
    { storage }
  );

  const session = readUiSession({
    load(key, fallback) {
      const raw = storage.getItem(key);
      return raw ? JSON.parse(raw) : fallback;
    },
  });

  assert.deepEqual(session, {
    ui: {
      providerMode: "remoteApi",
      currentView: "history",
      libraryStatusFilter: "builtIn",
      librarySearchQuery: "用神 动爻",
      librarySearchTrail: ["用神", "世应"],
    },
    history: {
      primary: "事业",
      advanced: {
        interpretRoute: "remote",
        hasReview: "0",
        hasAction: "1",
        reviewAlignment: "reframe",
      },
    },
  });
});

test("normalizes invalid values when restoring a ui session", () => {
  const session = readUiSession({
    load() {
      return {
        providerMode: "weird",
        currentView: "elsewhere",
        libraryStatusFilter: "strange",
        librarySearchQuery: "",
        librarySearchTrail: ["", "  ", null, "官鬼"],
        primary: "乱写的",
        advanced: {
          interpretRoute: "nope",
          hasReview: "yes",
          hasAction: "nah",
          reviewAlignment: "unknown",
        },
      };
    },
  });

  assert.deepEqual(session.ui, {
    ...defaultUiPreferences(),
    librarySearchQuery: "",
    librarySearchTrail: ["官鬼"],
  });
  assert.deepEqual(session.history, defaultHistoryFilterState());
});
