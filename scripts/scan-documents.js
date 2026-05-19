import { readdir, stat, writeFile } from "node:fs/promises";
import path from "node:path";

const RAW_DIR = path.resolve("data/raw");
const OUTPUT_FILE = path.resolve("data/manifest.json");
const SUPPORTED_EXTENSIONS = new Set([".pdf", ".doc", ".docx", ".pptx", ".md", ".txt"]);

async function main() {
  const files = await walk(RAW_DIR);
  const documents = files
    .map((file) => {
      const ext = path.extname(file).toLowerCase();
      return {
        id: stableId(file),
        filename: path.basename(file),
        path: path.relative(process.cwd(), file),
        extension: ext,
        type: typeFromExtension(ext),
        size_bytes: 0,
        status: SUPPORTED_EXTENSIONS.has(ext) ? "ready_for_extraction" : "unsupported",
      };
    })
    .filter((file) => file.filename !== ".gitkeep" && !file.filename.startsWith("."));

  for (const document of documents) {
    const fileStat = await stat(path.resolve(document.path));
    document.size_bytes = fileStat.size;
  }

  const manifest = {
    generated_at: new Date().toISOString(),
    raw_dir: path.relative(process.cwd(), RAW_DIR),
    supported_extensions: Array.from(SUPPORTED_EXTENSIONS).sort(),
    documents,
  };

  await writeFile(OUTPUT_FILE, `${JSON.stringify(manifest, null, 2)}\n`, "utf8");
  console.log(`Scanned ${documents.length} document(s).`);
  console.log(`Wrote ${path.relative(process.cwd(), OUTPUT_FILE)}.`);
}

async function walk(dir) {
  let entries = [];
  try {
    entries = await readdir(dir, { withFileTypes: true });
  } catch (error) {
    if (error.code === "ENOENT") {
      return [];
    }
    throw error;
  }

  const files = [];
  for (const entry of entries) {
    const fullPath = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      files.push(...(await walk(fullPath)));
    } else {
      files.push(fullPath);
    }
  }
  return files;
}

function stableId(file) {
  return path
    .relative(RAW_DIR, file)
    .toLowerCase()
    .replace(/[^a-z0-9\u4e00-\u9fa5]+/g, "-")
    .replace(/^-|-$/g, "");
}

function typeFromExtension(ext) {
  if (ext === ".pdf") return "pdf";
  if (ext === ".doc") return "word_legacy";
  if (ext === ".docx") return "word_openxml";
  if (ext === ".pptx") return "powerpoint_openxml";
  if (ext === ".md") return "markdown";
  if (ext === ".txt") return "text";
  return "unknown";
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
