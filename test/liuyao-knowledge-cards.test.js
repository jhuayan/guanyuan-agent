import assert from "node:assert/strict";
import test from "node:test";

import {
  detectKnowledgeDomains,
  orderDomains,
  selectKnowledgeCards,
  summarizeKnowledgeCards,
} from "../src/data/liuyao-knowledge-cards.js";

test("detects broad domains for travel and property questions", () => {
  const domains = detectKnowledgeDomains({
    question: "我搬去外地后家宅和出行是否顺利，丢的文件还能不能找回？",
    type: "出行",
  });

  assert.ok(domains.includes("travel"));
  assert.ok(domains.includes("property"));
  assert.ok(domains.includes("foundation"));
});

test("orders knowledge domains with base rules before specialty domains", () => {
  const ordered = orderDomains(["property", "strength", "travel", "foundation"]);
  assert.deepEqual(ordered, ["foundation", "strength", "property", "travel"]);
});

test("selects diverse knowledge cards for health questions", () => {
  const cards = selectKnowledgeCards({
    question: "我这次身体恢复得顺不顺，治疗方案要不要调整？",
    type: "健康",
    limit: 6,
  });

  assert.ok(cards.some((card) => card.domain === "health"));
  assert.ok(cards.some((card) => card.domain === "foundation"));
  assert.ok(cards.some((card) => card.domain === "strength"));
});

test("summarizes cards by domain", () => {
  const cards = selectKnowledgeCards({
    question: "这场官司和证据链最后对我有利吗？",
    type: "官非",
    limit: 6,
  });
  const digest = summarizeKnowledgeCards(cards);

  assert.ok(digest.some((entry) => entry.domain === "lawsuit"));
  assert.ok(digest.every((entry) => entry.count >= 1));
});

test("promotes stable case-derived rules into regular knowledge cards", () => {
  const lawsuitCards = selectKnowledgeCards({
    question: "这场纠纷最后我能不能占上风？证据够不够？",
    type: "官非",
    limit: 8,
  });
  const propertyCards = selectKnowledgeCards({
    question: "丢的证件还能不能找回，方向该怎么看？",
    type: "房宅失物",
    limit: 8,
  });

  assert.ok(
    lawsuitCards.some((card) => card.id === "case-rule-lawsuit-proof-chain-first"),
  );
  assert.ok(
    propertyCards.some((card) => card.id === "case-rule-property-classify-object-first"),
  );
});

test("promotes formal-node versus final-landing case rules into regular knowledge cards", () => {
  const approvalCards = selectKnowledgeCards({
    question: "这个落户现在已经进审核了，但最后批复还差什么？",
    type: "审批",
    limit: 10,
  });
  const wealthCards = selectKnowledgeCards({
    question: "分红现在已经拍板了，但什么时候才算真正兑现？",
    type: "财务",
    limit: 10,
  });
  const projectCards = selectKnowledgeCards({
    question: "合作已经谈到明确分工了，后面能不能真正落地？",
    type: "事业",
    limit: 10,
  });

  assert.ok(approvalCards.some((card) => card.id === "case-rule-approval-formal-node-not-final-approval"));
  assert.ok(wealthCards.some((card) => card.id === "case-rule-wealth-formal-node-not-final-payout"));
  assert.ok(projectCards.some((card) => card.id === "case-rule-project-node-not-final-landing"));
});

test("promotes foundational case-derived rules into regular knowledge cards", () => {
  const cards = selectKnowledgeCards({
    question: "这个卦是不是装错了？用神不现、月破、旬空这些到底该怎么先后看？",
    type: "通用",
    limit: 10,
  });

  assert.ok(cards.some((card) => card.id === "case-rule-foundation-mount-before-interpret"));
  assert.ok(cards.some((card) => card.id === "case-rule-yongshen-hidden-not-no-result"));
  assert.ok(cards.some((card) => card.id === "case-rule-strength-empty-not-dead"));
});

test("promotes example-domain case-derived rules into regular knowledge cards", () => {
  const cards = selectKnowledgeCards({
    question: "我想按卦例和实战经验来校这个卦，先该抓主导信号还是先套题型？",
    type: "卦例",
    limit: 10,
  });

  assert.ok(cards.some((card) => card.id === "case-rule-examples-leading-signal-before-domain"));
  assert.ok(cards.some((card) => card.id === "case-rule-examples-conflict-return-to-main-chain"));
});

test("promotes example-domain conflict-resolution rules into regular knowledge cards", () => {
  const cards = selectKnowledgeCards({
    question: "这卦世应能谈，但用神空破，动爻又回头克，这种信号打架时该怎么裁？",
    type: "卦例",
    limit: 12,
  });

  assert.ok(cards.some((card) => card.id === "case-rule-examples-leading-signal-before-domain"));
  assert.ok(cards.some((card) => card.id === "case-rule-examples-conflict-return-to-main-chain"));
});
