import assert from "node:assert/strict";
import test from "node:test";
import { chunkText } from "../src/lib/chunking.js";
import { searchChunks, tokenize } from "../src/lib/search.js";

test("chunks text while preserving content", () => {
  const text = "第一段讲用神。\n\n第二段讲世应和动爻。\n\n第三段讲应期。";
  const chunks = chunkText(text, { targetSize: 18, overlap: 0, minSize: 1 });
  assert.ok(chunks.length >= 2);
  assert.match(chunks.map((item) => item.content).join("\n"), /用神/);
});

test("tokenizes Chinese keyword query", () => {
  assert.deepEqual(tokenize("用神 动爻，世应"), ["用神", "动爻", "世应"]);
});

test("searches chunks by keyword score", () => {
  const results = searchChunks(
    [
      { id: "a", content: "此处讨论用神、原神、忌神。", characters: 13 },
      { id: "b", content: "此处讨论天气。", characters: 7 },
    ],
    "用神 忌神"
  );
  assert.equal(results[0].id, "a");
  assert.match(results[0].snippet, /用神/);
  assert.deepEqual(results[0].matchedTerms.sort(), ["忌神", "用神"]);
});

test("supports filter, score boost, and exclude ids", () => {
  const results = searchChunks(
    [
      { id: "a", filename: "核心资料.txt", content: "此处讨论用神、忌神。", characters: 10 },
      { id: "b", filename: "补充资料.txt", content: "此处讨论用神、忌神、世应。", characters: 12 },
    ],
    "用神 忌神",
    {
      filter: (chunk) => chunk.filename === "核心资料.txt",
      scoreBoost: () => 30,
      excludeIds: ["b"],
    }
  );

  assert.equal(results.length, 1);
  assert.equal(results[0].id, "a");
  assert.ok(results[0].score >= 40);
});
