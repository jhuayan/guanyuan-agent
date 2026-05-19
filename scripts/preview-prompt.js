import { readFile } from "node:fs/promises";
import path from "node:path";
import { buildPromptPackage } from "../src/lib/prompt-builder.js";
import { retrieveSourcesFromChunks } from "../src/lib/retrieval.js";

const CHUNK_FILE = path.resolve("data/processed/chunks/chunks.jsonl");

async function main() {
  const question = process.argv.slice(2).join(" ").trim() || "我最近适不适合换工作？";
  const type = inferType(question);
  const lines = [7, 8, 9, 7, 7, 7];
  const chunks = await loadChunks();
  const retrievedSources = retrieveSourcesFromChunks(chunks, { question, type, lines, limit: 3 });

  const promptPackage = buildPromptPackage({ question, type, lines, retrievedSources });
  console.log(JSON.stringify(promptPackage, null, 2));
}

async function loadChunks() {
  try {
    const text = await readFile(CHUNK_FILE, "utf8");
    return text
      .split("\n")
      .filter(Boolean)
      .map((line) => JSON.parse(line));
  } catch {
    return [];
  }
}

function inferType(question) {
  if (/工作|事业|跳槽|项目|合作|升职/.test(question)) return "事业";
  if (/感情|关系|复合|婚|恋/.test(question)) return "感情";
  if (/财|钱|投资|收入/.test(question)) return "财务";
  return "其他";
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
