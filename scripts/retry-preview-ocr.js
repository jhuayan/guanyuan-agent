import { mkdtemp, mkdir, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { execFile } from "node:child_process";
import { promisify } from "node:util";

const execFileAsync = promisify(execFile);

const MANIFEST_FILE = path.resolve("data/manifest.json");
const REPORT_FILE = path.resolve("data/processed/extraction-report.json");
const TEXT_DIR = path.resolve("data/processed/text");
const IMAGE_OCR_SCRIPT = path.resolve("scripts/image-ocr.swift");
const IMAGE_OCR_BINARY = path.resolve("/tmp/image-ocr");

async function main() {
  const target = process.argv[2];
  if (!target) {
    throw new Error("Usage: node scripts/retry-preview-ocr.js <document-id-or-source-path>");
  }

  const manifest = JSON.parse(await readFile(MANIFEST_FILE, "utf8"));
  const report = JSON.parse(await readFile(REPORT_FILE, "utf8"));
  const document = manifest.documents.find((item) => item.id === target || item.path === target);

  if (!document) {
    throw new Error(`Document not found in manifest: ${target}`);
  }

  await mkdir(TEXT_DIR, { recursive: true });
  await compileImageOcr();

  const tempDir = await mkdtemp(path.join(tmpdir(), "preview-ocr-"));
  try {
    await execFileAsync("qlmanage", ["-t", "-s", "2400", "-o", tempDir, path.resolve(document.path)], {
      maxBuffer: 20 * 1024 * 1024,
    });

    const previewPath = path.join(tempDir, `${document.filename}.png`);
    const { stdout } = await execFileAsync(IMAGE_OCR_BINARY, [previewPath], {
      maxBuffer: 50 * 1024 * 1024,
    });
    const normalized = normalizeText(stdout);
    if (!normalized) {
      throw new Error("No OCR text returned from preview image.");
    }

    const outputPath = path.join(TEXT_DIR, `${document.id}.txt`);
    await writeFile(outputPath, normalized, "utf8");
    updateReport(report, document, outputPath, normalized.length);
    await writeFile(REPORT_FILE, `${JSON.stringify(report, null, 2)}\n`, "utf8");

    console.log(JSON.stringify({
      status: "extracted",
      document: document.path,
      output_path: path.relative(process.cwd(), outputPath),
      characters: normalized.length,
    }, null, 2));
  } finally {
    await rm(tempDir, { recursive: true, force: true });
  }
}

async function compileImageOcr() {
  await mkdir("/tmp/clang-module-cache", { recursive: true });
  await mkdir("/tmp/swift-module-cache", { recursive: true });
  await execFileAsync(
    "swiftc",
    [IMAGE_OCR_SCRIPT, "-o", IMAGE_OCR_BINARY],
    {
      env: {
        ...process.env,
        CLANG_MODULE_CACHE_PATH: "/tmp/clang-module-cache",
        SWIFT_MODULE_CACHE_PATH: "/tmp/swift-module-cache",
      },
      maxBuffer: 20 * 1024 * 1024,
    }
  );
}

function normalizeText(text) {
  return String(text || "")
    .replace(/\r\n/g, "\n")
    .replace(/\r/g, "\n")
    .replace(/[ \t]+\n/g, "\n")
    .replace(/\n{4,}/g, "\n\n\n")
    .trim();
}

function updateReport(report, document, outputPath, characters) {
  const nextResult = {
    id: document.id,
    filename: document.filename,
    source_path: document.path,
    extension: document.extension,
    type: document.type,
    status: "extracted",
    output_path: path.relative(process.cwd(), outputPath),
    characters,
  };

  const nextResults = (report.results || []).map((item) =>
    item.id === document.id ? nextResult : item
  );

  if (!nextResults.some((item) => item.id === document.id)) {
    nextResults.push(nextResult);
  }

  report.results = nextResults;
  report.total = nextResults.length;
  report.by_status = countBy(nextResults, "status");
  report.tools = {
    ...report.tools,
    quicklook: true,
    imageOcr: true,
  };
  report.generated_at = new Date().toISOString();
}

function countBy(items, key) {
  return items.reduce((acc, item) => {
    const group = item[key] || "unknown";
    acc[group] = (acc[group] || 0) + 1;
    return acc;
  }, {});
}

main().catch((error) => {
  console.error(error.message);
  process.exitCode = 1;
});
