import assert from "node:assert/strict";
import test from "node:test";

import { buildHandbookGuidance } from "../src/lib/liuyao-handbook.js";

test("builds handbook guidance with knowledge domains and cards", () => {
  const guidance = buildHandbookGuidance({
    question: "我现在适不适合换工作，几月份更容易动？",
    type: "事业",
    lines: [7, 7, 9, 7, 7, 7],
  });

  assert.equal(guidance.preferred_yongshen, "官鬼爻");
  assert.ok(guidance.knowledge_domains.includes("career"));
  assert.ok(guidance.knowledge_domains.includes("timing"));
  assert.ok(Array.isArray(guidance.knowledge_focus_order));
  assert.equal(guidance.knowledge_focus_order[0], "foundation");
  assert.ok(guidance.knowledge_cards.some((card) => card.domain === "career"));
  assert.ok(guidance.knowledge_cards.some((card) => card.domain === "timing"));
  assert.ok(guidance.knowledge_cards.some((card) => card.learned_from_cases === true));
  assert.ok(Array.isArray(guidance.knowledge_digest));
  assert.ok(guidance.knowledge_digest.some((item) => item.domain === "career"));
  assert.ok(Array.isArray(guidance.case_index));
  assert.ok(guidance.case_index.some((entry) => entry.domains.includes("career")));
  assert.ok(Array.isArray(guidance.case_digest));
  assert.ok(Array.isArray(guidance.case_rules));
  assert.ok(guidance.case_rules.some((rule) => rule.domain === "career"));
  assert.ok(Array.isArray(guidance.case_rule_digest));
  assert.equal(guidance.timing_progression.domain, "project");
  assert.deepEqual(guidance.timing_progression.hardSignals, ["出空", "出月", "冲开飞神", "伏神透出", "冲墓"]);
  assert.match(guidance.timing_progression.pointMonthRule, /先解锁，再点月/);
  assert.equal(guidance.conflict_priority.domain, "project");
  assert.match(guidance.conflict_priority.coreAxis, /用神主链|承接条件|主导线/);
  assert.equal(guidance.conflict_priority.rules.length > 0, true);
  assert.equal(guidance.stage_progression.domain, "project");
  assert.match(guidance.stage_progression.formalStage, /明确分工|继续承接/);
  assert.match(guidance.stage_progression.finalStage, /真正落地成局/);
  assert.equal(guidance.stage_progression.rules.length > 0, true);
});

test("builds handbook guidance for non-business domains too", () => {
  const guidance = buildHandbookGuidance({
    question: "我这次搬家和路上的出行是否顺利，遗失的证件能否找回？",
    type: "出行",
    lines: [8, 7, 8, 7, 7, 6],
  });

  assert.ok(guidance.knowledge_domains.includes("travel"));
  assert.ok(guidance.knowledge_domains.includes("property"));
  assert.ok(guidance.knowledge_cards.some((card) => card.domain === "travel"));
  assert.ok(guidance.knowledge_cards.some((card) => card.learned_from_cases === true));
  assert.ok(guidance.case_index.some((entry) => entry.domains.includes("travel")));
  assert.ok(guidance.case_rules.some((rule) => rule.domain === "travel"));
  assert.equal(guidance.timing_progression.domain, "travel");
  assert.match(guidance.timing_progression.formalStage, /时间|方向|承接安排/);
  assert.equal(guidance.conflict_priority.domain, "travel");
  assert.match(guidance.conflict_priority.stageAxis, /时间|方向|安排/);
  assert.equal(guidance.stage_progression.domain, "travel");
  assert.match(guidance.stage_progression.formalStage, /时间|方向|承接安排/);
});
