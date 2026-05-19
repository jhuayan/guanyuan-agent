import assert from "node:assert/strict";
import test from "node:test";
import { mergeDocuments } from "../src/lib/library-status.js";

test("merges manifest, extraction report, and chunk index statuses", () => {
  const documents = [
    { id: "a", filename: "甲.doc", type: "word_legacy", extension: ".doc", path: "data/raw/liuyao/甲.doc" },
    { id: "b", filename: "乙.pdf", type: "pdf", extension: ".pdf", path: "data/raw/liuyao/乙.pdf" },
  ];
  const extracted = [{ id: "a", characters: 1000 }];
  const skipped = [{ id: "b", extension: ".pdf", reason: "missing_pdftotext" }];
  const chunkDocuments = [{ id: "a", chunks: 3, characters: 950, category: "liuyao" }];

  const merged = mergeDocuments({ documents, extracted, skipped, chunkDocuments });
  assert.equal(merged[0].status, "可检索");
  assert.equal(merged[0].chunks, 3);
  assert.equal(merged[1].status, "待 PDF 工具");
});
