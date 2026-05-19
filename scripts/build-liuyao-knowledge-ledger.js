import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { buildLiuyaoKnowledgeLedger, renderLiuyaoKnowledgeLedgerMarkdown } from "../src/lib/liuyao-knowledge-ledger.js";

const MANIFEST_FILE = path.resolve("data/manifest.json");
const EXTRACTION_FILE = path.resolve("data/processed/extraction-report.json");
const OUTPUT_DIR = path.resolve("data/processed/knowledge");
const JSON_FILE = path.join(OUTPUT_DIR, "liuyao-knowledge-ledger.json");
const MD_FILE = path.join(OUTPUT_DIR, "liuyao-knowledge-ledger.md");

async function main() {
  const manifest = JSON.parse(await readFile(MANIFEST_FILE, "utf8"));
  const extractionReport = JSON.parse(await readFile(EXTRACTION_FILE, "utf8"));
  const ledger = buildLiuyaoKnowledgeLedger({ manifest, extractionReport });
  const markdown = renderLiuyaoKnowledgeLedgerMarkdown(ledger);

  await mkdir(OUTPUT_DIR, { recursive: true });
  await writeFile(JSON_FILE, `${JSON.stringify(ledger, null, 2)}\n`, "utf8");
  await writeFile(MD_FILE, markdown, "utf8");

  console.log(`Wrote ${path.relative(process.cwd(), JSON_FILE)}`);
  console.log(`Wrote ${path.relative(process.cwd(), MD_FILE)}`);
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});

