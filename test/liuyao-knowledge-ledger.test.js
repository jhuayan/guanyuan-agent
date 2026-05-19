import test from "node:test";
import assert from "node:assert/strict";

import { buildLiuyaoKnowledgeLedger, renderLiuyaoKnowledgeLedgerMarkdown } from "../src/lib/liuyao-knowledge-ledger.js";

test("builds liuyao knowledge ledger with absorption states", () => {
  const ledger = buildLiuyaoKnowledgeLedger({
    manifest: {
      generated_at: "2026-05-04T00:00:00.000Z",
      documents: [
        {
          id: "liuyao-handbook",
          filename: "六爻装卦断卦手册.md",
          path: "data/raw/liuyao/六爻装卦断卦手册.md",
          extension: ".md",
          type: "markdown",
          size_bytes: 1024,
        },
        {
          id: "liuyao-framework",
          filename: "《古筮真诠》总论篇-20220410-终版.doc",
          path: "data/raw/liuyao/《古筮真诠》总论篇-20220410-终版.doc",
          extension: ".doc",
          type: "word_legacy",
          size_bytes: 2048,
        },
        {
          id: "liuyao-missing",
          filename: "王虎应-六爻趋吉化解密传.doc",
          path: "data/raw/liuyao/王虎应-六爻趋吉化解密传.doc",
          extension: ".doc",
          type: "word_legacy",
          size_bytes: 4096,
        },
      ],
    },
    extractionReport: {
      generated_at: "2026-05-04T00:01:00.000Z",
      results: [
        { id: "liuyao-handbook", status: "extracted", characters: 12000 },
        { id: "liuyao-framework", status: "extracted", characters: 56000 },
        { id: "liuyao-missing", status: "skipped", reason: "unextractable_pdf" },
      ],
    },
  });

  assert.equal(ledger.total, 3);
  assert.equal(ledger.summary.structuredRules, 1);
  assert.equal(ledger.summary.coreRetrieval, 1);
  assert.equal(ledger.summary.unavailable, 1);
  assert.ok(ledger.summary.knowledgeCardCount > 0);
  assert.ok(ledger.summary.caseRuleCardCount > 0);
  assert.ok(Array.isArray(ledger.domainCoverage));
  assert.ok(ledger.domainCoverage.some((item) => item.name === "事业工作"));
  assert.ok(ledger.domainCoverage.some((item) => (item.caseRuleCards || 0) > 0));

  const handbook = ledger.entries.find((entry) => entry.filename === "六爻装卦断卦手册.md");
  assert.equal(handbook.absorptionStatus, "structured_rules");
  assert.match(handbook.note, /结构化规则表/);

  const framework = ledger.entries.find((entry) => entry.filename.includes("古筮真诠"));
  assert.equal(framework.absorptionStatus, "core_retrieval");
  assert.equal(framework.coreRole, "framework");
});

test("renders liuyao knowledge ledger markdown", () => {
  const markdown = renderLiuyaoKnowledgeLedgerMarkdown({
    generatedAt: "2026-05-04T00:00:00.000Z",
    total: 2,
    summary: {
      structuredRules: 1,
      coreRetrieval: 1,
      retrievalOnly: 0,
      unavailable: 0,
      knowledgeCardCount: 10,
      caseRuleCardCount: 3,
    },
    domainCoverage: [
      {
        name: "官非诉讼",
        maturity: "案例规则已沉淀+核心资料待继续内化",
        structured: 0,
        knowledgeCards: 2,
        caseRuleCards: 1,
        core: 1,
        retrievalOnly: 0,
        unavailable: 0,
        description: "官非断法",
      },
    ],
    entries: [
      {
        filename: "六爻装卦断卦手册.md",
        absorptionStatus: "structured_rules",
        coreRole: "handbook",
        extractionStatus: "extracted",
        extractedCharacters: 12345,
        note: "已拆成结构化规则表。",
      },
    ],
  });

  assert.match(markdown, /# 六爻知识底账/);
  assert.match(markdown, /六爻装卦断卦手册\.md/);
  assert.match(markdown, /structured_rules/);
  assert.match(markdown, /知识域覆盖/);
  assert.match(markdown, /案例规则卡/);
});
