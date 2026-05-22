import assert from "node:assert/strict";
import test from "node:test";

import { deriveCaseRules, selectCaseIndex, summarizeCaseCoverage, summarizeCaseIndex, summarizeCaseRules } from "../src/data/liuyao-case-index.js";

test("selects related case index entries for approval timing questions", () => {
  const entries = selectCaseIndex({
    question: "这个落户申报预计几月份能批下来？",
    type: "审批",
    limit: 3,
  });

  assert.ok(entries.length > 0);
  assert.ok(entries.some((entry) => entry.domains.includes("approval")));
  assert.ok(entries.some((entry) => entry.domains.includes("timing")));
});

test("selects travel and property case memories together when needed", () => {
  const entries = selectCaseIndex({
    question: "我这次搬家路上顺不顺，遗失的证件还能找回吗？",
    type: "出行",
    limit: 4,
  });

  assert.ok(entries.some((entry) => entry.domains.includes("travel")));
  assert.ok(entries.some((entry) => entry.domains.includes("property")));
});

test("summarizes case index entries into prompt-safe shape", () => {
  const summary = summarizeCaseIndex(
    selectCaseIndex({
      question: "这场纠纷最后谁更占理？",
      type: "官非",
      limit: 2,
    }),
  );

  assert.ok(summary.length > 0);
  assert.ok(summary.every((item) => item.id && item.title && item.lesson));
});

test("summarizes case coverage across knowledge domains", () => {
  const coverage = summarizeCaseCoverage();

  assert.ok(coverage.some((entry) => entry.domain === "examples"));
  assert.ok(coverage.some((entry) => entry.domain === "foundation"));
  assert.ok(coverage.some((entry) => entry.domain === "yongshen"));
  assert.ok(coverage.some((entry) => entry.domain === "strength"));
  assert.ok(coverage.some((entry) => entry.domain === "relationship"));
  assert.ok(coverage.some((entry) => entry.domain === "health"));
  assert.ok(coverage.some((entry) => entry.domain === "travel"));
  assert.ok(coverage.some((entry) => entry.domain === "lawsuit"));
  assert.ok(coverage.some((entry) => entry.domain === "property"));
});

test("derives stable case rules from selected case memories", () => {
  const rules = deriveCaseRules({
    question: "我现在适不适合换工作？",
    type: "事业",
    limit: 2,
  });

  assert.ok(rules.length > 0);
  assert.ok(rules.every((rule) => rule.id && rule.domain && rule.rule));
  assert.ok(rules.some((rule) => rule.domain === "career"));
  const digest = summarizeCaseRules(rules);
  assert.ok(digest.every((item) => item.rule && item.title));
});

test("selects example conflict lessons for rule-collision questions", () => {
  const entries = selectCaseIndex({
    question: "这个卦又见空又见生扶，动爻还回头克，遇到这种信号打架时该先看哪层？",
    type: "卦例",
    limit: 4,
  });

  assert.ok(entries.some((entry) => entry.title.includes("主导信号") || entry.title.includes("前后打架先回用神生克链")));
  assert.ok(entries.some((entry) => entry.title.includes("旺相逢空") || entry.title.includes("月破先弱后复")));
});

test("selects formal-node versus final-landing case lessons for approval and wealth questions", () => {
  const approvalEntries = selectCaseIndex({
    question: "这个落户现在已经受理了，但最后到底什么时候能批下来？",
    type: "审批",
    limit: 4,
  });
  const wealthEntries = selectCaseIndex({
    question: "分红现在已经说要发了，但到底什么时候能真正到账？",
    type: "财务",
    limit: 4,
  });

  assert.ok(approvalEntries.some((entry) => entry.title.includes("进审核节点不等于最后批复") || entry.title.includes("文书坐实")));
  assert.ok(wealthEntries.some((entry) => entry.title.includes("进拍板节点不等于已经兑现") || entry.title.includes("见财不等于落袋")));
});

test("derives project landing-stage rules from selected case memories", () => {
  const rules = deriveCaseRules({
    question: "这个合作项目现在已经谈到明确分工了，后面到底能不能真正落地？",
    type: "事业",
    limit: 4,
  });

  assert.ok(rules.some((rule) => /进承接节点不等于已经落地|项目合作常卡在兄弟阻力/.test(rule.title)));
});
