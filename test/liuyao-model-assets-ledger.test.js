import test from "node:test";
import assert from "node:assert/strict";

import {
  buildLiuyaoModelAssetsLedger,
  renderLiuyaoModelAssetsLedgerMarkdown,
} from "../src/lib/liuyao-model-assets-ledger.js";

test("builds liuyao model-agnostic assets ledger", () => {
  const ledger = buildLiuyaoModelAssetsLedger();

  assert.ok(ledger.summary.assets > 0);
  assert.ok(ledger.summary.knowledgeCardCount > 0);
  assert.ok(ledger.summary.caseMemoryCount > 0);
  assert.ok(ledger.summary.caseRuleCardCount > 0);
  assert.ok(ledger.entries.some((entry) => entry.id === "knowledge-cards" && entry.portability === "full"));
  assert.ok(ledger.entries.some((entry) => entry.id === "prompt-wiring" && entry.portability === "partial"));
});

test("renders liuyao model-agnostic assets ledger markdown", () => {
  const markdown = renderLiuyaoModelAssetsLedgerMarkdown({
    generatedAt: "2026-05-05T00:00:00.000Z",
    summary: {
      assets: 2,
      structuredRuleCount: 10,
      knowledgeCardCount: 20,
      caseMemoryCount: 5,
      caseRuleCardCount: 3,
      domainCount: 4,
    },
    byLayer: [{ layer: "structured_rules", count: 1, full: 1, partial: 0 }],
    entries: [
      {
        title: "六爻手册结构化规则",
        layer: "structured_rules",
        portability: "full",
        status: "active",
        path: "src/data/liuyao-handbook-rules.js",
        note: "换模型后仍可直接参与判断。",
      },
    ],
  });

  assert.match(markdown, /六爻模型无关资产清单/);
  assert.match(markdown, /六爻手册结构化规则/);
  assert.match(markdown, /full/);
});
