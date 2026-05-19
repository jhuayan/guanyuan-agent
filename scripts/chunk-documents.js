import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { chunkText } from "../src/lib/chunking.js";

const REPORT_FILE = path.resolve("data/processed/extraction-report.json");
const CHUNK_DIR = path.resolve("data/processed/chunks");
const CHUNK_FILE = path.join(CHUNK_DIR, "chunks.jsonl");
const INDEX_FILE = path.join(CHUNK_DIR, "index.json");

async function main() {
  await mkdir(CHUNK_DIR, { recursive: true });
  const report = JSON.parse(await readFile(REPORT_FILE, "utf8"));
  const extracted = report.results.filter((item) => item.status === "extracted");
  const rows = [];
  const documents = [];

  for (const document of extracted) {
    const text = await readFile(path.resolve(document.output_path), "utf8");
    const chunks = chunkText(text);
    documents.push({
      id: document.id,
      filename: document.filename,
      source_path: document.source_path,
      output_path: document.output_path,
      category: categoryFromPath(document.source_path),
      chunks: chunks.length,
      characters: chunks.reduce((sum, chunk) => sum + chunk.characters, 0),
    });

    for (const chunk of chunks) {
      rows.push({
        id: `${document.id}#${String(chunk.index + 1).padStart(4, "0")}`,
        document_id: document.id,
        chunk_index: chunk.index,
        filename: document.filename,
        source_path: document.source_path,
        category: categoryFromPath(document.source_path),
        characters: chunk.characters,
        content: chunk.content,
      });
    }
  }

  const index = {
    generated_at: new Date().toISOString(),
    total_documents: documents.length,
    total_chunks: rows.length,
    documents,
  };

  await writeFile(CHUNK_FILE, `${rows.map((row) => JSON.stringify(row)).join("\n")}\n`, "utf8");
  await writeFile(INDEX_FILE, `${JSON.stringify(index, null, 2)}\n`, "utf8");
  console.log(`Chunked ${documents.length} document(s) into ${rows.length} chunk(s).`);
  console.log(`Wrote ${path.relative(process.cwd(), CHUNK_FILE)}.`);
}

function categoryFromPath(sourcePath) {
  return sourcePath.split("/")[2] || "unknown";
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
