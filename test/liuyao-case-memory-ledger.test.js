import assert from "node:assert/strict";
import test from "node:test";

import {
  buildLiuyaoCaseMemoryLedger,
  renderLiuyaoCaseMemoryLedgerMarkdown,
} from "../src/lib/liuyao-case-memory-ledger.js";

test("builds liuyao case memory ledger with domain coverage", () => {
  const ledger = buildLiuyaoCaseMemoryLedger();

  assert.ok(ledger.total > 0);
  assert.ok(Array.isArray(ledger.coverage));
  assert.ok(ledger.coverage.some((entry) => entry.id === "foundation"));
  assert.ok(ledger.coverage.some((entry) => entry.id === "yongshen"));
  assert.ok(ledger.coverage.some((entry) => entry.id === "strength"));
  assert.ok(ledger.coverage.some((entry) => entry.id === "relationship"));
  assert.ok(ledger.coverage.some((entry) => entry.id === "health"));
  assert.ok(Array.isArray(ledger.rankedCoverage));
  assert.ok(ledger.entries.every((entry) => entry.sourceStatus));
});

test("renders liuyao case memory ledger markdown", () => {
  const markdown = renderLiuyaoCaseMemoryLedgerMarkdown({
    generatedAt: "2026-05-05T00:00:00.000Z",
    total: 1,
    coverage: [{ id: "relationship", name: "婚恋感情", count: 2, maturity: "已有基础案例", titles: [] }],
    entries: [
      {
        title: "感情先看世应有没有坐实",
        domains: ["relationship", "examples"],
        source: "王虎应老师问答录.doc",
        sourceStatus: "core_retrieval",
        cue: "关系推进、复合、对象态度",
      },
    ],
  });

  assert.match(markdown, /六爻案例记忆底账/);
  assert.match(markdown, /婚恋感情/);
  assert.match(markdown, /感情先看世应有没有坐实/);
});
