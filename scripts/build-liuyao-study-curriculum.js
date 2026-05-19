import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { buildLiuyaoStudyCurriculum, renderLiuyaoStudyCurriculumMarkdown } from "../src/lib/liuyao-study-curriculum.js";

const LEDGER_FILE = path.resolve("data/processed/knowledge/liuyao-knowledge-ledger.json");
const OUTPUT_DIR = path.resolve("data/processed/knowledge");
const JSON_FILE = path.join(OUTPUT_DIR, "liuyao-study-curriculum.json");
const MD_FILE = path.join(OUTPUT_DIR, "liuyao-study-curriculum.md");

async function main() {
  const ledger = JSON.parse(await readFile(LEDGER_FILE, "utf8"));
  const curriculum = buildLiuyaoStudyCurriculum({ ledger });
  const markdown = renderLiuyaoStudyCurriculumMarkdown(curriculum);

  await mkdir(OUTPUT_DIR, { recursive: true });
  await writeFile(JSON_FILE, `${JSON.stringify(curriculum, null, 2)}\n`, "utf8");
  await writeFile(MD_FILE, markdown, "utf8");

  console.log(`Wrote ${path.relative(process.cwd(), JSON_FILE)}`);
  console.log(`Wrote ${path.relative(process.cwd(), MD_FILE)}`);
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});

