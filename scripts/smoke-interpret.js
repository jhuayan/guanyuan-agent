import { loadEnvFiles } from "../src/server/env.js";
import { getServerConfig, interpretPromptPackage } from "../src/server/provider.js";
import { buildPromptPackage } from "../src/lib/prompt-builder.js";

loadEnvFiles();

async function main() {
  const question = process.argv.slice(2).join(" ").trim() || "我最近适不适合换工作？";
  const config = getServerConfig();
  const promptPackage = buildPromptPackage({
    question,
    type: inferType(question),
    lines: [7, 8, 9, 7, 7, 7],
    retrievedSources: [
      {
        title: "本地试跑资料",
        body: "试跑片段：动爻代表变化中的关键张力，适合转化为可验证的小行动。",
        chunkId: "smoke#1",
        category: "smoke",
        score: 1,
      },
    ],
  });

  console.log(`Provider: ${config.provider}`);
  console.log(`Model: ${config.model}`);
  const output = await interpretPromptPackage(promptPackage, config);
  console.log(JSON.stringify(output, null, 2));
}

function inferType(question) {
  if (/工作|事业|跳槽|项目|合作|升职/.test(question)) return "事业";
  if (/感情|关系|复合|婚|恋/.test(question)) return "感情";
  if (/财|钱|投资|收入/.test(question)) return "财务";
  return "其他";
}

main().catch((error) => {
  console.error(error.message);
  process.exitCode = 1;
});
