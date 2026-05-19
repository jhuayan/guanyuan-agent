import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import {
  buildLiuyaoModelAssetsLedger,
  renderLiuyaoModelAssetsLedgerMarkdown,
} from "../src/lib/liuyao-model-assets-ledger.js";

const OUTPUT_DIR = path.resolve("data/processed/knowledge");
const JSON_FILE = path.join(OUTPUT_DIR, "liuyao-model-assets-ledger.json");
const MD_FILE = path.join(OUTPUT_DIR, "liuyao-model-assets-ledger.md");

async function main() {
  const ledger = buildLiuyaoModelAssetsLedger();
  const markdown = renderLiuyaoModelAssetsLedgerMarkdown(ledger);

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
