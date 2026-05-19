import assert from "node:assert/strict";
import test from "node:test";
import {
  applyReadingReviews,
  buildReadingReviewTemplate,
  buildReadingScorecard,
  buildReadingScorecardEntry,
  renderReadingReviewSummaryMarkdown,
  renderReadingScorecardMarkdown,
  summarizeReadingReviews,
} from "../src/lib/reading-scorecard.js";

function createVariant(strategy, overrides = {}) {
  return {
    strategy,
    sources: overrides.sources || [],
    reading: {
      plain_conclusion: overrides.plain_conclusion || "",
      meaning_for_you: overrides.meaning_for_you || "",
      action: overrides.action || "",
    },
  };
}

test("builds scorecard entry with comparison hints", () => {
  const entry = buildReadingScorecardEntry({
    caseItem: {
      id: "settlement",
      reportJsonPath: "data/processed/evals/example.json",
    },
    report: {
      question: "积分落户成功的概率大吗",
      type: "其他",
      lines: [7, 8, 8, 7, 7, 6],
      variants: [
        createVariant("core-first", {
          plain_conclusion: "更看材料是否扎实。",
          meaning_for_you: "先核对材料和分数依据。",
          action: "做分数清单。",
          sources: [{ title: "六爻总论.pdf" }, { title: "古筮真诠.pdf" }],
        }),
        createVariant("full-library", {
          plain_conclusion: "先看清局面，再决定下一步。",
          meaning_for_you: "先核对材料和分数依据。",
          action: "做分数清单。",
          sources: [{ title: "六爻总论.pdf" }, { title: "增删卜易卦评.pdf" }],
        }),
      ],
    },
  });

  assert.equal(entry.conclusionSame, false);
  assert.equal(entry.actionSame, true);
  assert.match(entry.focusHint, /第一句话已经分叉/);
  assert.deepEqual(entry.coreOnlyTitles, ["古筮真诠.pdf"]);
  assert.deepEqual(entry.fullOnlyTitles, ["增删卜易卦评.pdf"]);
});

test("renders scorecard markdown for multiple real cases", () => {
  const scorecard = buildReadingScorecard({
    cases: [
      { id: "a", reportJsonPath: "data/processed/evals/a.json" },
      { id: "b", reportJsonPath: "data/processed/evals/b.json" },
    ],
    reports: [
      {
        question: "问题一",
        type: "其他",
        lines: [7, 7, 7, 7, 7, 7],
        variants: [
          createVariant("core-first", { plain_conclusion: "结论 A", meaning_for_you: "解释 A", action: "行动 A" }),
          createVariant("full-library", { plain_conclusion: "结论 B", meaning_for_you: "解释 B", action: "行动 B" }),
        ],
      },
      {
        question: "问题二",
        type: "事业",
        lines: [8, 8, 8, 8, 8, 8],
        variants: [
          createVariant("core-first", { plain_conclusion: "结论 C", meaning_for_you: "解释 C", action: "行动 C" }),
          createVariant("full-library", { plain_conclusion: "结论 C", meaning_for_you: "解释 C", action: "行动 D" }),
        ],
      },
    ],
  });

  const markdown = renderReadingScorecardMarkdown(scorecard);
  assert.match(markdown, /真实问题解读判断表/);
  assert.match(markdown, /问题一/);
  assert.match(markdown, /查看 A\/B 详情/);
  assert.match(markdown, /资料分叉/);
  assert.match(markdown, /你的判断/);
});

test("builds review template, applies choices, and summarizes wins", () => {
  const scorecard = buildReadingScorecard({
    cases: [{ id: "a", reportJsonPath: "data/processed/evals/a.json" }],
    reports: [
      {
        question: "问题一",
        type: "其他",
        lines: [7, 7, 7, 7, 7, 7],
        variants: [
          createVariant("core-first", { plain_conclusion: "结论 A", meaning_for_you: "解释 A", action: "行动 A" }),
          createVariant("full-library", { plain_conclusion: "结论 B", meaning_for_you: "解释 B", action: "行动 B" }),
        ],
      },
    ],
  });

  const template = buildReadingReviewTemplate(scorecard);
  template.reviews[0].chosen = "核心资料优先";
  template.reviews[0].reason = "更像断卦判断";
  const reviewed = applyReadingReviews(scorecard, template);
  const summary = summarizeReadingReviews(reviewed);
  const markdown = renderReadingReviewSummaryMarkdown(reviewed);

  assert.equal(reviewed.entries[0].review.chosen, "core-first");
  assert.equal(summary.coreFirstWins, 1);
  assert.equal(summary.reviewed, 1);
  assert.equal(summary.recommendedDefault, "core-first");
  assert.match(markdown, /核心资料优先胜出：1/);
  assert.match(markdown, /当前建议默认链路：core-first/);
  assert.match(markdown, /更像断卦判断/);
});
