import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";

import {
  buildLiuyaoCaseMemoryLedger,
  renderLiuyaoCaseMemoryLedgerMarkdown,
} from "../src/lib/liuyao-case-memory-ledger.js";

const OUTPUT_DIR = path.resolve("data/processed/knowledge");
const JSON_FILE = path.join(OUTPUT_DIR, "liuyao-case-memory-ledger.json");
const MD_FILE = path.join(OUTPUT_DIR, "liuyao-case-memory-ledger.md");

async function main() {
  const ledger = buildLiuyaoCaseMemoryLedger();
  const markdown = renderLiuyaoCaseMemoryLedgerMarkdown(ledger);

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
