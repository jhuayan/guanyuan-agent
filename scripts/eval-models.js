import { loadEnvFiles } from "../src/server/env.js";
import { MODEL_EVAL_CASES } from "../src/data/eval-cases.js";
import { runModelComparison, writeComparisonReport } from "../src/lib/model-eval.js";
import { getServerConfig, runPromptPackage, SERVER_PROVIDER } from "../src/server/provider.js";

loadEnvFiles();

async function main() {
  const args = process.argv.slice(2).filter(Boolean);
  const config = getServerConfig();
  const provider = config.provider === SERVER_PROVIDER.mock ? SERVER_PROVIDER.deepseek : config.provider;
  const models = args.length ? args : defaultModelsForProvider(provider, config.model);
  const caseLimit = Number(process.env.MODEL_EVAL_CASE_LIMIT || 0);

  if (!config.apiConfigured && provider !== SERVER_PROVIDER.mock) {
    console.error(`Provider ${provider} is not configured. Run \`npm run config:check\` first.`);
    process.exitCode = 1;
    return;
  }

  console.log(`Running model comparison with provider=${provider}`);
  console.log(`Models: ${models.join(", ")}`);
  if (caseLimit > 0) {
    console.log(`Case limit per mode: ${caseLimit}`);
  }

  const report = await runModelComparison({
    cases: pickCases(MODEL_EVAL_CASES, caseLimit),
    models,
    provider,
    baseConfig: {
      ...config,
      timeoutMs: Number(process.env.MODEL_EVAL_TIMEOUT_MS || 20000),
    },
    runner: runPromptPackage,
    profileForModel: buildEvalProfile,
  });

  const paths = await writeComparisonReport(report);
  printSummary(report, paths);
}

function defaultModelsForProvider(provider, currentModel) {
  if (provider === SERVER_PROVIDER.deepseek) {
    return ["deepseek-v4-flash", "deepseek-v4-pro"];
  }
  return [currentModel];
}

function printSummary(report, paths) {
  console.log("");
  console.log("Summary:");
  for (const item of report.summary) {
    console.log(
      `- ${item.model}: success=${Math.round(item.success_rate * 100)}%, avg_latency=${item.avg_latency_ms}ms, structure=${item.avg_structure_score.toFixed(2)}, citation=${item.avg_citation_score.toFixed(2)}`
    );
  }
  console.log("");
  console.log(`JSON report: ${paths.jsonPath}`);
  console.log(`Markdown report: ${paths.markdownPath}`);
}

function pickCases(cases, limit) {
  if (!limit || limit < 1) return cases;
  return {
    clarify: (cases.clarify || []).slice(0, limit),
    interpret: (cases.interpret || []).slice(0, limit),
  };
}

function buildEvalProfile(model, mode) {
  if (/deepseek-v4-pro/i.test(model)) {
    return {
      timeoutMs: mode === "interpret" ? 28000 : 18000,
      promptOptions:
        mode === "interpret"
          ? {
              sourceExcerptLimit: 120,
              includeImage: false,
              includeJudgment: false,
              includeMovingLineTexts: false,
            }
          : undefined,
    };
  }

  if (/deepseek-v4-flash/i.test(model)) {
    return {
      timeoutMs: mode === "interpret" ? 12000 : 10000,
      promptOptions:
        mode === "interpret"
          ? {
              sourceExcerptLimit: 180,
            }
          : undefined,
    };
  }

  return {};
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
