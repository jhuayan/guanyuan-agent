import assert from "node:assert/strict";
import test from "node:test";
import {
  buildLibraryImportPlan,
  decorateLocalLibraryRecord,
  estimateLibraryChunks,
  fileExtension,
  filterLibraryRecords,
  filterLibraryRecordsByMatchedFilenames,
  markLocalLibraryRecordsReindexed,
  normalizeLibraryStatusFilter,
  summarizeLibraryImport,
  validateLibraryFile,
} from "../src/lib/library-import.js";

test("detects normalized file extension", () => {
  assert.equal(fileExtension("案例.DOCX"), ".docx");
  assert.equal(fileExtension("notes"), "");
});

test("estimates library chunks with a minimum floor", () => {
  assert.equal(estimateLibraryChunks(100), 8);
  assert.equal(estimateLibraryChunks(3600), 8);
  assert.equal(estimateLibraryChunks(9000), 10);
});

test("validates supported library files", () => {
  const result = validateLibraryFile({ name: "资料.pdf", size: 1800 });
  assert.equal(result.ok, true);
  assert.equal(result.normalized.chunks, 8);
});

test("rejects unsupported, duplicate, empty, and oversized files", () => {
  assert.equal(validateLibraryFile({ name: "资料.xlsx", size: 100 }).reason, "暂不支持这个文件格式");
  assert.equal(validateLibraryFile({ name: "资料.pdf", size: 100 }, ["资料.pdf"]).reason, "已存在同名资料");
  assert.equal(validateLibraryFile({ name: "资料.pdf", size: 0 }).reason, "文件为空，暂时无法导入");
  assert.equal(validateLibraryFile({ name: "资料.pdf", size: 25 * 1024 * 1024 }).reason, "文件过大，建议先控制在 20MB 内");
});

test("builds import plan with accepted and rejected files", () => {
  const plan = buildLibraryImportPlan(
    [
      { name: "规则.md", size: 1200 },
      { name: "规则.md", size: 1500 },
      { name: "空文件.pdf", size: 0 },
    ],
    { category: "六爻规则" }
  );

  assert.equal(plan.total, 3);
  assert.equal(plan.accepted.length, 1);
  assert.equal(plan.accepted[0].type, "六爻规则");
  assert.equal(plan.accepted[0].needsReindex, true);
  assert.equal(plan.rejected.length, 2);
});

test("summarizes import result into user-facing status", () => {
  assert.equal(summarizeLibraryImport({ total: 0, accepted: [], rejected: [] }).tone, "idle");
  assert.equal(summarizeLibraryImport({ total: 2, accepted: [{ name: "a" }], rejected: [] }).tone, "success");
  assert.equal(summarizeLibraryImport({ total: 2, accepted: [], rejected: [{ name: "a" }] }).tone, "warning");
  assert.equal(summarizeLibraryImport({ total: 3, accepted: [{ name: "a" }], rejected: [{ name: "b" }] }).tone, "mixed");
});

test("decorates local library record with richer display state", () => {
  const record = decorateLocalLibraryRecord({
    name: "规则.md",
    type: "六爻规则",
    chunks: 12,
    needsReindex: true,
    importedAt: "2026-04-29T01:00:00.000Z",
  });

  assert.equal(record.status, "待重新索引");
  assert.equal(record.tagTone, "gold");
  assert.equal(record.secondaryTag, "刚导入");
});

test("marks local library records as reindexed", () => {
  const items = markLocalLibraryRecordsReindexed([
    { name: "规则.md", needsReindex: true, status: "待重新索引" },
  ], "2026-04-29T02:00:00.000Z");

  assert.equal(items[0].needsReindex, false);
  assert.equal(items[0].status, "本地模拟可用");
  assert.equal(items[0].indexedAt, "2026-04-29T02:00:00.000Z");
});

test("normalizes library status filter to known values", () => {
  assert.equal(normalizeLibraryStatusFilter("needsReindex"), "needsReindex");
  assert.equal(normalizeLibraryStatusFilter("builtIn"), "builtIn");
  assert.equal(normalizeLibraryStatusFilter("weird"), "all");
});

test("filters library records by status buckets", () => {
  const records = [
    { name: "刚导入.pdf", category: "browser", needsReindex: true, status: "待重新索引" },
    { name: "已可用.md", category: "browser", needsReindex: false, status: "本地模拟可用" },
    { name: "经典原文", category: "经典原文", status: "可检索" },
  ];

  assert.equal(filterLibraryRecords(records, "all").length, 3);
  assert.deepEqual(filterLibraryRecords(records, "needsReindex").map((item) => item.name), ["刚导入.pdf"]);
  assert.deepEqual(filterLibraryRecords(records, "localReady").map((item) => item.name), ["已可用.md"]);
  assert.deepEqual(filterLibraryRecords(records, "builtIn").map((item) => item.name), ["经典原文"]);
});

test("filters library records by matched filenames when enabled", () => {
  const records = [
    { name: "刚导入.pdf" },
    { name: "已可用.md" },
    { name: "经典原文" },
  ];

  assert.equal(filterLibraryRecordsByMatchedFilenames(records, ["已可用.md"], false).length, 3);
  assert.deepEqual(
    filterLibraryRecordsByMatchedFilenames(records, ["已可用.md", "经典原文"], true).map((item) => item.name),
    ["已可用.md", "经典原文"]
  );
  assert.deepEqual(filterLibraryRecordsByMatchedFilenames(records, [], true), []);
});
