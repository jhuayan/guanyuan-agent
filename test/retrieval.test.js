import assert from "node:assert/strict";
import test from "node:test";
import {
  buildRetrievalQuery,
  collectMatchedFilenames,
  collectMatchedTermsByFilename,
  mapChunkResultToSource,
  RETRIEVAL_STRATEGY,
  retrieveSourcesFromChunks,
} from "../src/lib/retrieval.js";
import { getCoreLibraryProfile, isCoreLibraryFilename, matchCoreLibraryEntry } from "../src/data/core-library.js";

test("builds retrieval query from cast context", () => {
  const query = buildRetrievalQuery({
    question: "我最近适不适合换工作？",
    type: "事业",
    primary: "乾为天",
    changed: "天风姤",
    moving: "九三爻",
  });
  assert.match(query, /换工作/);
  assert.match(query, /乾为天/);
  assert.match(query, /天风姤/);
  assert.match(query, /用神/);
  assert.match(query, /官鬼/);
});

test("maps chunk result to source with full content", () => {
  const source = mapChunkResultToSource({
    id: "doc-1#3",
    filename: "换工作卦例合集.pdf",
    snippet: "这里是命中的摘要片段",
    content: "这里是更完整的原文片段，用来给资料依据展开查看。",
    category: "断卦案例",
    score: 42,
    characters: 128,
  });

  assert.equal(source.title, "换工作卦例合集.pdf · doc-1#3");
  assert.equal(source.body, "这里是命中的摘要片段");
  assert.match(source.content, /更完整的原文片段/);
  assert.equal(source.filename, "换工作卦例合集.pdf");
  assert.deepEqual(source.matchedTerms, []);
});

test("collects unique matched filenames from sources", () => {
  const filenames = collectMatchedFilenames([
    { filename: "换工作卦例合集.pdf" },
    { filename: "规则.md" },
    { filename: "换工作卦例合集.pdf" },
    { filename: "" },
  ]);

  assert.deepEqual(filenames, ["换工作卦例合集.pdf", "规则.md"]);
});

test("collects matched terms grouped by filename", () => {
  const groups = collectMatchedTermsByFilename([
    { filename: "换工作卦例合集.pdf", matchedTerms: ["换工作", "用神"] },
    { filename: "规则.md", matchedTerms: ["世应"] },
    { filename: "换工作卦例合集.pdf", matchedTerms: ["官鬼", "用神"] },
  ]);

  assert.deepEqual(groups, {
    "换工作卦例合集.pdf": ["换工作", "用神", "官鬼"],
    "规则.md": ["世应"],
  });
});

test("marks core library hits with tier metadata", () => {
  const profile = getCoreLibraryProfile();
  const source = mapChunkResultToSource({
    id: "doc-1#3",
    filename: "六爻总论.pdf",
    snippet: "这里是命中的摘要片段",
    content: "这里是更完整的原文片段，用来给资料依据展开查看。",
    category: "liuyao",
    score: 42,
    characters: 128,
  }, { profile, tier: "core" });

  assert.equal(source.libraryTier, "core");
  assert.equal(source.retrievalProfile, profile.id);
  assert.equal(source.retrievalStrategy, RETRIEVAL_STRATEGY.coreFirst);
  assert.equal(source.coreRole, "basics");
});

test("prefers core library matches before supplemental sources", () => {
  const results = retrieveSourcesFromChunks(
    [
      {
        id: "core#1",
        filename: "六爻总论.pdf",
        category: "liuyao",
        characters: 80,
        content: "换工作时先看用神、世应、动爻和官鬼。",
      },
      {
        id: "extra#1",
        filename: "风水讲义.pdf",
        category: "fengshui",
        characters: 90,
        content: "换工作时也能看到用神和官鬼，但这不是核心六爻资料。",
      },
    ],
    {
      question: "我最近适不适合换工作？",
      type: "事业",
      lines: [7, 8, 9, 7, 7, 7],
      limit: 2,
    }
  );

  assert.equal(results[0].filename, "六爻总论.pdf");
  assert.equal(results[0].libraryTier, "core");
  assert.equal(results[1].libraryTier, "supplemental");
});

test("supports full library comparison mode without core priority", () => {
  const results = retrieveSourcesFromChunks(
    [
      {
        id: "core#1",
        filename: "六爻总论.pdf",
        category: "liuyao",
        characters: 40,
        content: "这里讨论用神。",
      },
      {
        id: "extra#1",
        filename: "换工作卦例合集.pdf",
        category: "cases",
        characters: 120,
        content: "换工作 换工作 换工作 用神 动爻 官鬼 世应 应期 这里反复讨论。",
      },
    ],
    {
      question: "我最近适不适合换工作？",
      type: "事业",
      lines: [7, 8, 9, 7, 7, 7],
      limit: 1,
      strategy: RETRIEVAL_STRATEGY.fullLibrary,
    }
  );

  assert.equal(results[0].filename, "换工作卦例合集.pdf");
  assert.equal(results[0].libraryTier, "full-library");
  assert.equal(results[0].retrievalStrategy, RETRIEVAL_STRATEGY.fullLibrary);
});

test("exposes core library profile lookup by filename", () => {
  assert.equal(isCoreLibraryFilename("六爻总论.pdf"), true);
  assert.equal(matchCoreLibraryEntry("六爻总论.pdf")?.role, "basics");
  assert.equal(isCoreLibraryFilename("风水讲义.pdf"), false);
});
