import assert from "node:assert/strict";
import test from "node:test";
import { MODEL_EVAL_CASES } from "../src/data/eval-cases.js";
import {
  renderComparisonMarkdown,
  runModelComparison,
  scoreClarifyOutput,
  scoreInterpretOutput,
  summarizeRuns,
} from "../src/lib/model-eval.js";

test("scores interpret output with source alignment", () => {
  const metrics = scoreInterpretOutput(
    {
      hexagram_summary: "摘要",
      source_basis: [{ source_id: "career#1", summary: "命中了来源" }],
      interpretation: "解读",
      coaching_questions: [{ title: "追问", question: "你看见了什么？" }],
      action_experiment: { action: "访谈", success_criteria: "记录事实", risk_level: "low" },
      safety_notice: "仅供参考",
    },
    MODEL_EVAL_CASES.interpret[0]
  );

  assert.equal(metrics.citation_score, 1);
  assert.ok(metrics.structure_score > 0.8);
});

test("scores clarify output with ready status and options", () => {
  const metrics = scoreClarifyOutput({
    status: "ready",
    title: "问题已经可以起卦",
    message: "我识别到你真正想问的是时机。",
    options: [{ text: "我想聚焦换工作的时机和风险" }, { text: "我想先验证外部机会是否适合自己" }],
  });

  assert.equal(metrics.clarify_ready, true);
  assert.ok(metrics.structure_score > 0.7);
});

test("runs model comparison and summarizes results", async () => {
  const report = await runModelComparison({
    cases: {
      clarify: MODEL_EVAL_CASES.clarify.slice(0, 1),
      interpret: MODEL_EVAL_CASES.interpret.slice(0, 1),
    },
    models: ["model-a", "model-b"],
    provider: "deepseek",
    baseConfig: { provider: "deepseek", apiKey: "x", baseUrl: "https://example.test" },
    runner: async (promptPackage, config) => {
      if (promptPackage.version === "clarify-prompt-v1") {
        return {
          status: "ready",
          title: "问题已经可以起卦",
          message: `clarify-${config.model}`,
          options: [{ text: "定问一" }, { text: "定问二" }],
        };
      }

      return {
        hexagram_summary: "摘要",
        source_basis: [{ source_id: "career#1", summary: "命中了来源" }],
        interpretation: `interpret-${config.model}`,
        coaching_questions: [{ title: "追问", question: "你看见了什么？" }],
        action_experiment: { action: "访谈", success_criteria: "记录事实", risk_level: "low" },
        safety_notice: "仅供参考",
      };
    },
    profileForModel: (model, mode) => ({
      timeoutMs: model === "model-b" ? 20000 : 10000,
      promptOptions: mode === "interpret" ? { sourceExcerptLimit: 50, includeImage: false } : undefined,
    }),
    now: new Date("2026-04-27T14:00:00.000Z"),
  });

  assert.equal(report.run_count, 4);
  assert.equal(report.summary.length, 2);
  assert.equal(report.summary[0].success_rate, 1);
  assert.equal(report.runs[1].profile.timeoutMs, 10000);
  assert.ok(report.runs[1].prompt_bytes > 0);
});

test("renders markdown report for comparison", () => {
  const summary = summarizeRuns(
    [
      {
        model: "deepseek-v4-flash",
        ok: true,
        latency_ms: 800,
        mode: "clarify",
        metrics: { structure_score: 0.9, citation_score: 1, clarify_ready: true, note: "status=ready" },
      },
    ],
    ["deepseek-v4-flash"]
  );

  const markdown = renderComparisonMarkdown({
    generated_at: "2026-04-27T14:00:00.000Z",
    provider: "deepseek",
    models: ["deepseek-v4-flash"],
    run_count: 1,
    summary,
    runs: [
      {
        model: "deepseek-v4-flash",
        mode: "clarify",
        case_id: "clarify-career-switch",
        ok: true,
        latency_ms: 800,
        metrics: { structure_score: 0.9, citation_score: 1, clarify_ready: true, note: "status=ready" },
      },
    ],
  });

  assert.match(markdown, /模型对比评测/);
  assert.match(markdown, /deepseek-v4-flash/);
  assert.match(markdown, /clarify-career-switch/);
});
