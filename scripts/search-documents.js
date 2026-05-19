import { readFile } from "node:fs/promises";
import path from "node:path";
import { searchChunks } from "../src/lib/search.js";
import { matchCoreLibraryEntry, selectCoreLibraryProfile } from "../src/data/core-library.js";

const CHUNK_FILE = path.resolve("data/processed/chunks/chunks.jsonl");

async function main() {
  const args = process.argv.slice(2);
  const coreOnly = args.includes("--core");
  const query = args.filter((arg) => arg !== "--core").join(" ").trim();
  if (!query) {
    console.error("Usage: npm run search:docs -- [--core] <query>");
    process.exitCode = 1;
    return;
  }

  const chunks = await loadChunks();
  const profile = selectCoreLibraryProfile();
  const results = searchChunks(chunks, query, {
    limit: 8,
    filter: coreOnly ? (chunk) => Boolean(matchCoreLibraryEntry(chunk.filename, profile)) : null,
    scoreBoost: coreOnly ? (chunk) => matchCoreLibraryEntry(chunk.filename, profile)?.boost || 0 : null,
  });
  if (!results.length) {
    console.log(`No results for: ${query}`);
    return;
  }

  console.log(`Top ${results.length} result(s) for: ${query}${coreOnly ? " (core only)" : ""}\n`);
  results.forEach((result, index) => {
    const coreEntry = matchCoreLibraryEntry(result.filename, profile);
    console.log(`${index + 1}. ${result.filename}`);
    console.log(`   ${result.id} · ${result.category} · score ${result.score}${coreEntry ? ` · core/${coreEntry.role}` : ""}`);
    console.log(`   ${result.snippet}`);
    console.log("");
  });
}

async function loadChunks() {
  const text = await readFile(CHUNK_FILE, "utf8");
  return text
    .split("\n")
    .filter(Boolean)
    .map((line) => JSON.parse(line));
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
