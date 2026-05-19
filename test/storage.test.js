import assert from "node:assert/strict";
import test from "node:test";
import { STORAGE_KEYS, saveJSON, shouldPreferLocalValue } from "../src/lib/storage.js";

test("prefers local history during first backend hydration when server is empty", () => {
  const preferLocal = shouldPreferLocalValue(
    STORAGE_KEYS.history,
    [{ id: "case-1" }],
    []
  );

  assert.equal(preferLocal, true);
});

test("prefers local remote model over default server model during migration", () => {
  const preferLocal = shouldPreferLocalValue(
    STORAGE_KEYS.remoteModel,
    "deepseek-v4-pro",
    "deepseek-v4-flash"
  );

  assert.equal(preferLocal, true);
});

test("stores compact local cache for large case records while preserving server value", async () => {
  const writes = [];
  const localStore = new Map();
  const originalLocalStorage = globalThis.localStorage;
  const originalFetch = globalThis.fetch;
  try {
    globalThis.localStorage = {
      getItem(key) {
        return localStore.has(key) ? localStore.get(key) : null;
      },
      setItem(key, value) {
        localStore.set(key, value);
      },
    };
    globalThis.fetch = async (_url, options) => {
      writes.push(JSON.parse(options.body));
      return { ok: true, json: async () => ({ ok: true }) };
    };

    saveJSON(STORAGE_KEYS.current, {
      id: "case-1",
      interpretation: "解读内容",
      sources: [
        {
          title: "资料一",
          body: "a".repeat(500),
          content: "b".repeat(1200),
        },
      ],
      modelOutput: {
        giant: "c".repeat(5000),
      },
      modelSourceBasis: [{ summary: "d".repeat(600) }],
    });

    await new Promise((resolve) => setTimeout(resolve, 0));

    const localValue = JSON.parse(localStore.get(STORAGE_KEYS.current));
    assert.equal(localValue.sources[0].body.length <= 240, true);
    assert.equal(localValue.sources[0].content.length <= 800, true);
    assert.equal("modelOutput" in localValue, false);
    assert.equal(localValue.modelSourceBasis[0].summary.length <= 240, true);
    assert.equal(writes[0].value.modelOutput.giant.length, 5000);
  } finally {
    globalThis.localStorage = originalLocalStorage;
    globalThis.fetch = originalFetch;
  }
});
