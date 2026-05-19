import assert from "node:assert/strict";
import test from "node:test";

import {
  LIUYAO_HANDBOOK_RULES,
  findPreferredYongshen,
  summarizeHandbookRuleSignals,
} from "../src/data/liuyao-handbook-rules.js";

test("exposes structured liuyao handbook rules", () => {
  assert.equal(LIUYAO_HANDBOOK_RULES.source, "六爻装卦断卦手册");
  assert.equal(LIUYAO_HANDBOOK_RULES.casting.lineOrder.length, 6);
  assert.ok(LIUYAO_HANDBOOK_RULES.workflow.includes("取用神，再看元神、忌神、仇神"));
  assert.ok(LIUYAO_HANDBOOK_RULES.scenarioRules.some((item) => item.topic === "财运"));
});

test("infers preferred yongshen from common topics", () => {
  assert.equal(findPreferredYongshen("今年的创业是否能拿到分红"), "妻财爻");
  assert.equal(findPreferredYongshen("今年的积分落户成功的概率大吗"), "父母爻");
  assert.equal(findPreferredYongshen("过两天要聊的教练式老师项目是否能成功"), "官鬼爻");
});

test("summarizes handbook rule counts", () => {
  const summary = summarizeHandbookRuleSignals();
  assert.equal(summary.workflow.length > 5, true);
  assert.equal(summary.scenarioTopics >= 5, true);
  assert.equal(summary.timingRules >= 5, true);
});
