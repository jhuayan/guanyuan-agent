import path from "node:path";
import { mkdir, writeFile } from "node:fs/promises";
import { buildClarifyPromptPackage } from "./clarify-prompt.js";
import { buildPromptPackage } from "./prompt-builder.js";

export async function runModelComparison({
  cases,
  models,
  provider,
  baseConfig,
  runner,
  profileForModel = () => ({}),
  now = new Date(),
}) {
  const runs = [];

  for (const model of models) {
    for (const testCase of cases.clarify || []) {
      runs.push(await evaluateCase({
        mode: "clarify",
        model,
        provider,
        baseConfig,
        runner,
        testCase,
        profile: profileForModel(model, "clarify"),
      }));
    }

    for (const testCase of cases.interpret || []) {
      runs.push(await evaluateCase({
        mode: "interpret",
        model,
        provider,
        baseConfig,
        runner,
        testCase,
        profile: profileForModel(model, "interpret"),
      }));
    }
  }

  return {
    generated_at: now.toISOString(),
    provider,
    models,
    run_count: runs.length,
    runs,
    summary: summarizeRuns(runs, models),
  };
}

export async function writeComparisonReport(report, { outputDir = "data/processed/evals" } = {}) {
  await mkdir(outputDir, { recursive: true });
  const stamp = fileSafeStamp(report.generated_at);
  const jsonPath = path.resolve(outputDir, `${stamp}-model-comparison.json`);
  const markdownPath = path.resolve(outputDir, `${stamp}-model-comparison.md`);

  await writeFile(jsonPath, JSON.stringify(report, null, 2), "utf8");
  await writeFile(markdownPath, renderComparisonMarkdown(report), "utf8");

  return {
    jsonPath,
    markdownPath,
  };
}

export function summarizeRuns(runs, models) {
  return models.map((model) => summarizeModelRuns(model, runs.filter((run) => run.model === model)));
}

export function renderComparisonMarkdown(report) {
  const lines = [
    "# 模型对比评测",
    "",
    `- 生成时间：${report.generated_at}`,
    `- Provider：${report.provider}`,
    `- 模型：${report.models.join(" / ")}`,
    `- 样例总数：${report.run_count}`,
    "",
    "## 总览",
    "",
    "| 模型 | 成功率 | 平均耗时 | 结构分 | 引用贴合 | 澄清可用率 |",
    "| --- | --- | --- | --- | --- | --- |",
    ...report.summary.map((item) =>
      `| ${item.model} | ${percent(item.success_rate)} | ${item.avg_latency_ms} ms | ${item.avg_structure_score.toFixed(2)} | ${item.avg_citation_score.toFixed(2)} | ${percent(item.clarify_ready_rate)} |`
    ),
    "",
    "## 明细",
    "",
    "| 模型 | 模式 | Case | 状态 | 耗时 | 结构分 | 引用贴合 | 备注 |",
    "| --- | --- | --- | --- | --- | --- | --- | --- |",
    ...report.runs.map((run) =>
      `| ${run.model} | ${run.mode} | ${run.case_id} | ${run.ok ? "ok" : "error"} | ${run.latency_ms} ms | ${run.metrics.structure_score.toFixed(2)} | ${run.metrics.citation_score.toFixed(2)} | ${escapeCell(`${run.metrics.note || run.error || ""}; prompt=${run.prompt_bytes}b`)} |`
    ),
  ];

  return `${lines.join("\n")}\n`;
}

export function scoreInterpretOutput(output, testCase) {
  const sourceBasis = Array.isArray(output?.source_basis) ? output.source_basis : [];
  const coachingQuestions = Array.isArray(output?.coaching_questions) ? output.coaching_questions : [];
  const sourceRefs = new Set(
    (testCase.retrievedSources || [])
      .flatMap((source) => [source.chunkId, source.title])
      .filter(Boolean)
      .map((item) => String(item))
  );

  let citationHits = 0;
  for (const item of sourceBasis) {
    const sourceId = item?.source_id || item?.id || "";
    const summary = item?.summary || item?.excerpt || "";
    if (sourceRefs.has(String(sourceId)) || [...sourceRefs].some((ref) => String(summary).includes(ref))) {
      citationHits += 1;
    }
  }

  const structureScore =
    scorePresent(output?.hexagram_summary) +
    scorePresent(output?.interpretation) +
    Math.min(coachingQuestions.length, 3) / 3 +
    scorePresent(output?.action_experiment?.action) +
    scorePresent(output?.action_experiment?.success_criteria) +
    scorePresent(output?.safety_notice);

  const citationScore =
    !(testCase.retrievedSources || []).length
      ? sourceBasis.length ? 0.5 : 1
      : Math.min(citationHits / Math.max((testCase.retrievedSources || []).length, 1), 1);

  return {
    structure_score: round(structureScore / 6),
    citation_score: round(citationScore),
    note: buildInterpretNote(output, sourceBasis, coachingQuestions),
  };
}

export function scoreClarifyOutput(output) {
  const options = normalizeOptionTexts(output?.options);
  const readyLike = ["ready", "needs-clarification", "risk"].includes(output?.status);
  const averageLength = options.length
    ? options.reduce((sum, item) => sum + item.length, 0) / options.length
    : 0;

  const structureScore =
    scorePresent(output?.title) +
    scorePresent(output?.message) +
    Math.min(options.length, 3) / 3 +
    (readyLike ? 1 : 0);

  return {
    structure_score: round(structureScore / 4),
    citation_score: 1,
    clarify_ready: output?.status === "ready",
    note: `status=${output?.status || "unknown"}; options=${options.length}; avg_option_len=${Math.round(averageLength)}`,
  };
}

async function evaluateCase({ mode, model, provider, baseConfig, runner, testCase, profile = {} }) {
  const promptPackage =
    mode === "clarify"
      ? buildClarifyPromptPackage(testCase)
      : buildPromptPackage(testCase, profile.promptOptions);
  const config = {
    ...baseConfig,
    provider,
    model,
    timeoutMs: profile.timeoutMs || baseConfig.timeoutMs,
  };
  const prompt_bytes = JSON.stringify(promptPackage).length;

  const startedAt = performance.now();
  try {
    const output = await runner(promptPackage, config);
    const latency_ms = Math.round(performance.now() - startedAt);
    const metrics = mode === "clarify" ? scoreClarifyOutput(output) : scoreInterpretOutput(output, testCase);

    return {
      case_id: testCase.id,
      mode,
      model,
      ok: true,
      latency_ms,
      prompt_bytes,
      profile,
      metrics,
      output,
    };
  } catch (error) {
    const latency_ms = Math.round(performance.now() - startedAt);
    return {
      case_id: testCase.id,
      mode,
      model,
      ok: false,
      latency_ms,
      prompt_bytes,
      profile,
      metrics: {
        structure_score: 0,
        citation_score: 0,
        clarify_ready: false,
        note: "request failed",
      },
      error: error.message,
    };
  }
}

function summarizeModelRuns(model, runs) {
  const successRuns = runs.filter((run) => run.ok);
  const clarifyRuns = runs.filter((run) => run.mode === "clarify");

  return {
    model,
    success_rate: runs.length ? successRuns.length / runs.length : 0,
    avg_latency_ms: average(runs.map((run) => run.latency_ms)),
    avg_structure_score: average(runs.map((run) => run.metrics.structure_score)),
    avg_citation_score: average(runs.map((run) => run.metrics.citation_score)),
    clarify_ready_rate: clarifyRuns.length
      ? clarifyRuns.filter((run) => run.metrics.clarify_ready).length / clarifyRuns.length
      : 0,
  };
}

function normalizeOptionTexts(options) {
  if (!Array.isArray(options)) return [];
  return options
    .map((item) => {
      if (typeof item === "string") return item;
      if (item && typeof item === "object") return item.text || item.label || "";
      return "";
    })
    .filter(Boolean);
}

function buildInterpretNote(output, sourceBasis, coachingQuestions) {
  const parts = [];
  parts.push(`sources=${sourceBasis.length}`);
  parts.push(`questions=${coachingQuestions.length}`);
  if (!output?.hexagram_summary) parts.push("missing_summary");
  if (!output?.interpretation) parts.push("missing_interpretation");
  return parts.join("; ");
}

function scorePresent(value) {
  return typeof value === "string" && value.trim() ? 1 : 0;
}

function average(values) {
  if (!values.length) return 0;
  return round(values.reduce((sum, value) => sum + value, 0) / values.length);
}

function percent(value) {
  return `${Math.round((value || 0) * 100)}%`;
}

function round(value) {
  return Math.round(value * 100) / 100;
}

function escapeCell(value) {
  return String(value).replace(/\|/g, "\\|").replace(/\n/g, "<br>");
}

function fileSafeStamp(iso) {
  return iso.replace(/[:.]/g, "-");
}
