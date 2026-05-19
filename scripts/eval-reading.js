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

const CHUNK_FILE = path.resolve("data/processed/chunks/chunks.jsonl");
const OUTPUT_DIR = path.resolve("data/processed/evals");

loadEnvFiles();

async function main() {
  const args = parseArgs(process.argv.slice(2));
  const question = args.question || "我最近适不适合换工作？";
  const type = args.type || inferType(question);
  const lines = parseLines(args.lines);
  const sourceLimit = Number(args.limit || 3);
  const provider = args.provider || "server-config";

  const chunks = await loadChunks();
  const serverConfig = getServerConfig();
  const variants = [];

  for (const variantConfig of [
    { id: "core-first", label: "核心资料优先", strategy: RETRIEVAL_STRATEGY.coreFirst },
    { id: "full-library", label: "全库检索", strategy: RETRIEVAL_STRATEGY.fullLibrary },
  ]) {
    const sources = retrieveSourcesFromChunks(chunks, {
      question,
      type,
      lines,
      limit: sourceLimit,
      strategy: variantConfig.strategy,
    });

    const payload = buildInterpretPayload({
      question,
      type,
      lines,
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

  const report = {
    generated_at: new Date().toISOString(),
    question,
    type,
    lines,
    provider: provider === LLM_PROVIDER.localRules ? LLM_PROVIDER.localRules : serverConfig.provider,
    model: provider === LLM_PROVIDER.localRules ? "" : (args.model || serverConfig.model || ""),
    variants,
  };

  await mkdir(OUTPUT_DIR, { recursive: true });
  const stamp = report.generated_at.replace(/[:.]/g, "-");
  const jsonPath = path.join(OUTPUT_DIR, `${stamp}-reading-ab.json`);
  const mdPath = path.join(OUTPUT_DIR, `${stamp}-reading-ab.md`);
  await writeFile(jsonPath, `${JSON.stringify(report, null, 2)}\n`, "utf8");
  await writeFile(mdPath, renderReadingEvalMarkdown(report), "utf8");

  console.log(`Wrote ${path.relative(process.cwd(), jsonPath)}`);
  console.log(`Wrote ${path.relative(process.cwd(), mdPath)}`);
  console.log(JSON.stringify({
    provider: report.provider,
    model: report.model || "local-rules",
    variants: report.variants.map((item) => ({
      label: item.label,
      strategy: item.strategy,
      source_count: item.source_count,
      plain_conclusion: item.reading.plain_conclusion,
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
  const questionParts = [];
  for (let index = 0; index < args.length; index += 1) {
    const value = args[index];
    if (value === "--type") {
      parsed.type = args[index + 1] || "";
      index += 1;
      continue;
    }
    if (value === "--lines") {
      parsed.lines = args[index + 1] || "";
      index += 1;
      continue;
    }
    if (value === "--limit") {
      parsed.limit = args[index + 1] || "";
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
      continue;
    }
    questionParts.push(value);
  }
  parsed.question = questionParts.join(" ").trim();
  return parsed;
}

function parseLines(value) {
  if (!value) return [7, 8, 9, 7, 7, 7];
  const lines = String(value)
    .split(/[,\s]+/)
    .map((item) => Number(item.trim()))
    .filter((item) => Number.isFinite(item));
  if (lines.length !== 6) {
    throw new Error("Expected 6 line values. Example: --lines 7,8,9,7,7,7");
  }
  return lines;
}

function inferType(question) {
  if (/工作|事业|跳槽|项目|合作|升职/.test(question)) return "事业";
  if (/感情|关系|复合|婚|恋/.test(question)) return "感情";
  if (/财|钱|投资|收入/.test(question)) return "财务";
  if (/健康|治疗|病|身体/.test(question)) return "健康";
  return "其他";
}

main().catch((error) => {
  console.error(error.message);
  process.exitCode = 1;
});
