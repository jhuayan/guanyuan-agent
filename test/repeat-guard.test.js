import assert from "node:assert/strict";
import test from "node:test";
import { findRecentSimilarCase, normalizeQuestion, questionSimilarity } from "../src/lib/repeat-guard.js";

test("normalizes filler words and punctuation", () => {
  assert.equal(normalizeQuestion("我想问一下：最近适不适合换工作？"), "适不适合换工作");
});

test("scores very similar questions highly", () => {
  assert.ok(questionSimilarity("适不适合换工作", "适不适合换工作") >= 0.99);
  assert.ok(questionSimilarity("适不适合换工作", "换工作时机风险") < 0.78);
});

test("finds recent unresolved similar cases", () => {
  const match = findRecentSimilarCase({
    question: "我最近适不适合换工作？",
    type: "事业",
    now: new Date("2026-04-27T12:00:00.000Z"),
    history: [
      {
        id: "a",
        question: "我想问一下：适不适合换工作？",
        type: "事业",
        status: "待复盘",
        createdAt: "2026-04-25T12:00:00.000Z",
      },
    ],
  });
  assert.equal(match.id, "a");
});

test("ignores reviewed or old similar cases", () => {
  const base = {
    question: "我最近适不适合换工作？",
    type: "事业",
    now: new Date("2026-04-27T12:00:00.000Z"),
  };
  assert.equal(
    findRecentSimilarCase({
      ...base,
      history: [{ question: "适不适合换工作？", type: "事业", status: "已复盘", createdAt: "2026-04-26T12:00:00.000Z" }],
    }),
    null
  );
  assert.equal(
    findRecentSimilarCase({
      ...base,
      history: [{ question: "适不适合换工作？", type: "事业", status: "待复盘", createdAt: "2026-04-01T12:00:00.000Z" }],
    }),
    null
  );
});
