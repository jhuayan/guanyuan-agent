import assert from "node:assert/strict";
import test from "node:test";
import { buildPromptPackage } from "../src/lib/prompt-builder.js";

test("builds prompt package with messages, context, and schema", () => {
  const prompt = buildPromptPackage({
    question: "我最近适不适合换工作？",
    originalQuestion: "我最近适不适合换工作？",
    clarifiedQuestion: "我想看清换工作的时机和主要风险",
    type: "事业",
    lines: [7, 7, 9, 7, 7, 7],
    retrievedSources: [{ title: "资料A", body: "用神与动爻相关片段", chunkId: "a#1", category: "liuyao", score: 12 }],
  });

  assert.equal(prompt.version, "prompt-package-v1");
  assert.equal(prompt.messages.length, 3);
  assert.equal(prompt.context.hexagram.primary, "乾为天");
  assert.equal(prompt.context.retrieved_sources[0].id, "a#1");
  assert.equal(prompt.context.retrieved_sources[0].library_tier, "");
  assert.deepEqual(prompt.context.retrieved_sources[0].matched_terms, []);
  assert.equal(prompt.context.question, "我想看清换工作的时机和主要风险");
  assert.equal(prompt.context.original_question, "我最近适不适合换工作？");
  assert.equal(prompt.context.clarified_question, "我想看清换工作的时机和主要风险");
  assert.equal(prompt.context.handbook_guidance.preferred_yongshen, "官鬼爻");
  assert.ok(prompt.context.handbook_guidance.judgment_sequence.includes("取用神，再看元神、忌神、仇神"));
  assert.ok(Array.isArray(prompt.context.handbook_guidance.knowledge_domains));
  assert.ok(prompt.context.handbook_guidance.knowledge_domains.includes("career"));
  assert.ok(Array.isArray(prompt.context.handbook_guidance.knowledge_focus_order));
  assert.equal(prompt.context.handbook_guidance.knowledge_focus_order[0], "foundation");
  assert.ok(Array.isArray(prompt.context.handbook_guidance.knowledge_cards));
  assert.ok(prompt.context.handbook_guidance.knowledge_cards.length > 0);
  assert.ok(prompt.context.handbook_guidance.knowledge_cards.some((card) => card.learned_from_cases === true));
  assert.ok(Array.isArray(prompt.context.handbook_guidance.knowledge_digest));
  assert.ok(prompt.context.handbook_guidance.knowledge_digest.length > 0);
  assert.ok(Array.isArray(prompt.context.handbook_guidance.case_index));
  assert.ok(prompt.context.handbook_guidance.case_index.length > 0);
  assert.ok(Array.isArray(prompt.context.handbook_guidance.case_digest));
  assert.ok(Array.isArray(prompt.context.handbook_guidance.case_rules));
  assert.ok(prompt.context.handbook_guidance.case_rules.length > 0);
  assert.ok(Array.isArray(prompt.context.handbook_guidance.case_rule_digest));
  assert.ok(prompt.context.handbook_guidance.timing_progression);
  assert.match(prompt.context.handbook_guidance.timing_progression.pointMonthRule, /先解锁，再点月/);
  assert.ok(prompt.context.handbook_guidance.conflict_priority);
  assert.match(prompt.context.handbook_guidance.conflict_priority.timingOrder, /再按先解锁后点月|再谈时间|最后/);
  assert.equal(prompt.context.liuyao_mounting.preferred_yongshen, "官鬼爻");
  assert.equal(prompt.context.liuyao_mounting.primary.name, "乾为天");
  assert.ok(Array.isArray(prompt.context.liuyao_mounting.primary.rows));
  assert.match(prompt.context.mounting_judgment.yongshen, /用神|落在/);
  assert.match(prompt.context.mounting_judgment.jishen, /忌神/);
  assert.match(prompt.context.structured_judgment.tendency.level, /偏有利|偏受阻|拉扯中/);
  assert.ok(Array.isArray(prompt.context.structured_judgment.constraints));
  assert.ok(prompt.context.structured_judgment.case_signals);
  assert.ok(prompt.context.structured_judgment.conflict_priority);
  assert.ok(prompt.context.structured_judgment.timing_progression);
  assert.match(prompt.context.structured_judgment.case_signals.summary, /类似卦例|经验/);
  assert.ok(prompt.context.structured_judgment.case_rule_signals);
  assert.ok(prompt.expected_schema.action_experiment);
  assert.equal(prompt.expected_schema.divination_process.paigua_overview, "string");
  assert.equal(prompt.expected_schema.plain_conclusion, "string");
  assert.equal(prompt.expected_schema.meaning_for_you, "string");
  assert.match(prompt.messages[1].content, /一句人话告诉用户/);
  assert.match(prompt.messages[1].content, /source_basis 里的 source_id 必须来自 retrieved_sources\.id/);
  assert.match(prompt.messages[1].content, /meaning_for_you 和 action_experiment 至少各自体现一个资料里的具体点/);
  assert.match(prompt.messages[1].content, /divination_process 必须是对象/);
  assert.match(prompt.messages[1].content, /像老师在现场解卦/);
  assert.match(prompt.messages[1].content, /不能只是“先看清局面”“先补信息”/);
  assert.match(prompt.messages[1].content, /不能只说“先验证、先确认、先观察”/);
  assert.match(prompt.messages[1].content, /如果提供了 handbook_guidance，请把它当作断卦顺序提示/);
  assert.match(prompt.messages[1].content, /handbook_guidance\.timing_progression/);
  assert.match(prompt.messages[1].content, /handbook_guidance\.conflict_priority/);
  assert.match(prompt.messages[1].content, /knowledge_cards/);
  assert.match(prompt.messages[1].content, /learned_from_cases/);
  assert.match(prompt.messages[1].content, /knowledge_focus_order/);
  assert.match(prompt.messages[1].content, /knowledge_digest/);
  assert.match(prompt.messages[1].content, /case_index/);
  assert.match(prompt.messages[1].content, /case_digest/);
  assert.match(prompt.messages[1].content, /case_rules/);
  assert.match(prompt.messages[1].content, /case_rule_digest/);
  assert.match(prompt.messages[1].content, /case_signals/);
  assert.match(prompt.messages[1].content, /case_rule_signals/);
  assert.match(prompt.messages[1].content, /如果提供了 liuyao_mounting，请把它当作已经装好的卦/);
  assert.match(prompt.messages[1].content, /如果提供了 mounting_judgment，请把它当作已经整理好的断卦判断骨架/);
  assert.match(prompt.messages[1].content, /如果提供了 structured_judgment，请把它当作结构化判断结果/);
  assert.match(prompt.messages[1].content, /structured_judgment\.conflict_priority/);
  assert.match(prompt.messages[1].content, /structured_judgment\.timing_progression/);
  assert.match(prompt.messages[1].content, /chosenLabel、month_build、day_pillar、xunkong/);
  assert.match(prompt.messages[1].content, /不要出现“本卦、变卦、动爻、爻辞、卦象/);
  assert.match(prompt.messages[1].content, /coaching_questions 请写成 3 个继续思考的问题/);
  assert.match(prompt.messages[2].content, /不要一上来复述主卦、变卦、动爻或爻辞/);
  assert.match(prompt.messages[2].content, /source_basis 不要只列标题/);
  assert.match(prompt.messages[2].content, /preferred_yongshen、strength_checks 和 scenario_focus/);
  assert.match(prompt.messages[2].content, /handbook_guidance\.timing_progression/);
  assert.match(prompt.messages[2].content, /handbook_guidance\.conflict_priority/);
  assert.match(prompt.messages[2].content, /knowledge_cards/);
  assert.match(prompt.messages[2].content, /learned_from_cases/);
  assert.match(prompt.messages[2].content, /knowledge_focus_order/);
  assert.match(prompt.messages[2].content, /knowledge_digest/);
  assert.match(prompt.messages[2].content, /case_index/);
  assert.match(prompt.messages[2].content, /case_rules/);
  assert.match(prompt.messages[2].content, /case_signals/);
  assert.match(prompt.messages[2].content, /case_rule_signals/);
  assert.match(prompt.messages[2].content, /用神落点、世应位置、月建\/日辰\/旬空/);
  assert.match(prompt.messages[2].content, /如果提供了 mounting_judgment/);
  assert.match(prompt.messages[2].content, /如果提供了 structured_judgment/);
  assert.match(prompt.messages[2].content, /structured_judgment\.conflict_priority/);
  assert.match(prompt.messages[2].content, /structured_judgment\.timing_progression/);
});

test("marks high risk prompt context", () => {
  const prompt = buildPromptPackage({
    question: "我该不该借钱投资股票？",
    type: "财务",
    lines: [7, 7, 7, 7, 7, 7],
  });
  assert.equal(prompt.context.safety.highRisk, true);
  assert.match(prompt.messages[1].content, /不要使用/);
});

test("supports compact prompt options for remote evaluation", () => {
  const prompt = buildPromptPackage(
    {
      question: "我最近适不适合换工作？",
      type: "事业",
      lines: [7, 7, 9, 7, 7, 7],
      retrievedSources: [
        {
          title: "资料A",
          body: "这是一个很长的资料片段，用来验证 sourceExcerptLimit 会把它裁短，但仍然保留可用的上下文提示。",
          chunkId: "a#1",
          category: "liuyao",
          score: 12,
        },
      ],
    },
    {
      sourceExcerptLimit: 20,
      includeJudgment: false,
      includeImage: false,
      includeMovingLineTexts: false,
    }
  );

  assert.equal(prompt.context.hexagram.judgment, "");
  assert.equal(prompt.context.hexagram.image, "");
  assert.deepEqual(prompt.context.hexagram.moving_line_texts, []);
  assert.match(prompt.context.retrieved_sources[0].excerpt, /\.\.\.$/);
});
