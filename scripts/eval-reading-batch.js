import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { loadEnvFiles } from "../src/server/env.js";
import { resolveFetchImpl } from "../src/server/fetch-shim.js";
import { getServerConfig, interpretPromptPackage } from "../src/server/provider.js";
import { buildPromptPackage } from "../src/lib/prompt-builder.js";
import { buildInterpretPayload, LLM_PROVIDER } from "../src/lib/llm-provider.js";
import { mergeModelOutputWithReading } from "../src/lib/llm-response.js";
import { createReading } from "../src/lib/agent.js";
import { RETRIEVAL_STRATEGY, retrieveSourcesFromChunks } from "../src/lib/retrieval.js";
import { buildReadingEvalVariant, renderReadingEvalMarkdown } from "../src/lib/reading-eval.js";
import { READING_EVAL_CASES } from "../src/data/reading-eval-cases.js";

const CHUNK_FILE = path.resolve("data/processed/chunks/chunks.jsonl");
const OUTPUT_DIR = path.resolve("data/processed/evals");

loadEnvFiles();

async function main() {
  const args = parseArgs(process.argv.slice(2));
  const limit = Number(args.limit || 3);
  const sourceLimit = Number(args.sourceLimit || 3);
  const provider = args.provider || "server-config";

  const chunks = await loadChunks();
  const serverConfig = getServerConfig();
  const cases = READING_EVAL_CASES.slice(0, limit);
  const reports = [];

  for (const item of cases) {
    const variants = [];
    for (const variantConfig of [
      { id: "core-first", label: "核心资料优先", strategy: RETRIEVAL_STRATEGY.coreFirst },
      { id: "full-library", label: "全库检索", strategy: RETRIEVAL_STRATEGY.fullLibrary },
    ]) {
      const sources = retrieveSourcesFromChunks(chunks, {
        question: item.question,
        type: item.type,
        lines: item.lines,
        limit: sourceLimit,
        strategy: variantConfig.strategy,
      });

      const payload = buildInterpretPayload({
        question: item.question,
        type: item.type,
        lines: item.lines,
        sourceCount: sources.length,
        retrievedSources: sources,
      });

      const reading = await buildReadingVariant({
        provider,
        payload,
        remoteModel: args.model || serverConfig.model,
        serverConfig,
      });

      variants.push(
        buildReadingEvalVariant({
          id: variantConfig.id,
          label: variantConfig.label,
          strategy: variantConfig.strategy,
          sources,
          reading,
        })
      );
    }

    reports.push({
      case_id: item.id,
      question: item.question,
      type: item.type,
      lines: item.lines,
      variants,
    });
  }

  const batchReport = {
    generated_at: new Date().toISOString(),
    provider: provider === LLM_PROVIDER.localRules ? LLM_PROVIDER.localRules : serverConfig.provider,
    model: provider === LLM_PROVIDER.localRules ? "" : (args.model || serverConfig.model || ""),
    case_count: reports.length,
    reports,
  };

  await mkdir(OUTPUT_DIR, { recursive: true });
  const stamp = batchReport.generated_at.replace(/[:.]/g, "-");
  const jsonPath = path.join(OUTPUT_DIR, `${stamp}-reading-ab-batch.json`);
  const mdPath = path.join(OUTPUT_DIR, `${stamp}-reading-ab-batch.md`);
  await writeFile(jsonPath, `${JSON.stringify(batchReport, null, 2)}\n`, "utf8");
  await writeFile(mdPath, renderBatchMarkdown(batchReport), "utf8");

  console.log(`Wrote ${path.relative(process.cwd(), jsonPath)}`);
  console.log(`Wrote ${path.relative(process.cwd(), mdPath)}`);
  console.log(JSON.stringify({
    provider: batchReport.provider,
    model: batchReport.model || "local-rules",
    case_count: batchReport.case_count,
    reports: batchReport.reports.map((item) => ({
      case_id: item.case_id,
      question: item.question,
      variants: item.variants.map((variant) => ({
        label: variant.label,
        strategy: variant.strategy,
        source_count: variant.source_count,
        plain_conclusion: variant.reading.plain_conclusion,
      })),
    })),
  }, null, 2));
}

async function buildReadingVariant({ provider, payload, remoteModel, serverConfig }) {
  if (provider === LLM_PROVIDER.localRules) {
    return createReading(payload);
  }

  const fetchImpl = resolveFetchImpl();

  const promptPackage = buildPromptPackage(payload);
  const output = await interpretPromptPackage(promptPackage, {
    ...serverConfig,
    model: remoteModel || serverConfig.model,
  }, fetchImpl);

  return mergeModelOutputWithReading({
    payload,
    modelOutput: output,
  });
}

async function loadChunks() {
  const text = await readFile(CHUNK_FILE, "utf8");
  return text
    .split("\n")
    .filter(Boolean)
    .map((line) => JSON.parse(line));
}

function parseArgs(args) {
  const parsed = {};
  for (let index = 0; index < args.length; index += 1) {
    const value = args[index];
    if (value === "--limit") {
      parsed.limit = args[index + 1] || "";
      index += 1;
      continue;
    }
    if (value === "--source-limit") {
      parsed.sourceLimit = args[index + 1] || "";
      index += 1;
      continue;
    }
    if (value === "--provider") {
      parsed.provider = args[index + 1] || "";
      index += 1;
      continue;
    }
    if (value === "--model") {
      parsed.model = args[index + 1] || "";
      index += 1;
    }
  }
  return parsed;
}

function renderBatchMarkdown(batchReport) {
  const lines = [];
  lines.push(`# 解读准确性首轮对比`);
  lines.push("");
  lines.push(`- 时间：${batchReport.generated_at}`);
  lines.push(`- 提供方：${batchReport.provider}`);
  lines.push(`- 模型：${batchReport.model || "local-rules"}`);
  lines.push(`- 样例数：${batchReport.case_count}`);
  lines.push("");

  for (const report of batchReport.reports) {
    lines.push(`## ${report.question}`);
    lines.push("");
    lines.push(`- 类型：${report.type}`);
    lines.push(`- 爻值：${report.lines.join(", ")}`);
    lines.push("");
    for (const variant of report.variants) {
      lines.push(`### ${variant.label}`);
      lines.push("");
      lines.push(`- 检索策略：${variant.strategy}`);
      lines.push(`- 命中资料：${variant.source_count}`);
      lines.push(`- 一句话结论：${variant.reading.plain_conclusion}`);
      lines.push(`- 放到问题里：${variant.reading.meaning_for_you}`);
      lines.push(`- 行动实验：${variant.reading.action}`);
      lines.push("");
    }
  }

  return `${lines.join("\n").trim()}\n`;
}

main().catch((error) => {
  console.error(error.message);
  process.exitCode = 1;
});
