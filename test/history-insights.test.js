import assert from "node:assert/strict";
import test from "node:test";

import { detectHistorySignals, summarizeHistoryInsights, summarizeHistoryInsightsByType } from "../src/lib/history-insights.js";

test("detects learned history signals from action, recheck, and review text", () => {
  const signals = detectHistorySignals({
    action: "先拆承接条件，别急着把机会当成已经落下来。",
    recheckSignal: "如果这层只是口头反馈，后面还会卡，就要重看。",
    review: {
      newUnderstanding: "这次确实是先有动静，后面还会卡。",
    },
  });

  assert.deepEqual(
    signals.map((item) => item.key),
    ["unstable_opportunity", "rise_then_stall", "unsettled_result"]
  );
});

test("summarizes review alignments and signal counts", () => {
  const summary = summarizeHistoryInsights([
    {
      reviewOutcomeAlignment: "supports",
      action: "先看承接条件是不是补齐。",
    },
    {
      review: { outcomeAlignment: "recheck", newUnderstanding: "眼前先有动静，后面还会卡。" },
    },
    {
      review: { outcomeAlignment: "reframe", actualOutcome: "虽然能谈，但一直没坐实。" },
    },
    {
      action: "普通记录，还没写复盘。",
    },
  ]);

  assert.equal(summary.total, 4);
  assert.equal(summary.reviewed, 3);
  assert.deepEqual(summary.alignments, {
    supports: 1,
    recheck: 1,
    reframe: 1,
    unmarked: 1,
  });
  assert.equal(summary.signals.find((item) => item.key === "unstable_opportunity")?.count, 1);
  assert.equal(summary.signals.find((item) => item.key === "rise_then_stall")?.count, 1);
  assert.equal(summary.signals.find((item) => item.key === "unsettled_result")?.count, 1);
});

test("returns empty signals and zero-safe summary for blank records", () => {
  assert.deepEqual(detectHistorySignals({}), []);

  const summary = summarizeHistoryInsights([{}, {}]);
  assert.equal(summary.total, 2);
  assert.equal(summary.reviewed, 0);
  assert.equal(summary.signals.length, 0);
  assert.equal(summary.alignments.unmarked, 2);
});

test("summarizes insight trends by question type", () => {
  const rows = summarizeHistoryInsightsByType([
    {
      type: "事业",
      reviewOutcomeAlignment: "supports",
      action: "先看承接条件是不是补齐。",
    },
    {
      type: "事业",
      review: { outcomeAlignment: "recheck", newUnderstanding: "眼前先有动静，后面还会卡。" },
    },
    {
      type: "感情",
      review: { outcomeAlignment: "reframe", actualOutcome: "虽然能谈，但一直没坐实。" },
    },
  ]);

  assert.equal(rows.length, 2);
  assert.equal(rows[0].type, "事业");
  assert.equal(rows[0].total, 2);
  assert.equal(rows[0].reviewed, 2);
  assert.deepEqual(
    rows[0].topSignals.map((item) => item.key).sort(),
    ["rise_then_stall", "unstable_opportunity"]
  );
  assert.equal(rows[1].type, "感情");
  assert.equal(rows[1].topSignals[0]?.key, "unsettled_result");
});
