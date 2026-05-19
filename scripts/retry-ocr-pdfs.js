import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { execFile } from "node:child_process";
import { promisify } from "node:util";

const execFileAsync = promisify(execFile);

const REPORT_FILE = path.resolve("data/processed/extraction-report.json");
const TEXT_DIR = path.resolve("data/processed/text");
const PDFKIT_OCR_SCRIPT = path.resolve("scripts/pdfkit-ocr.swift");
const PDFKIT_OCR_BINARY = path.resolve("/tmp/pdfkit-ocr");

async function main() {
  const maxPages = Number(process.argv[2] || 12);
  const report = JSON.parse(await readFile(REPORT_FILE, "utf8"));
  const candidates = (report.results || []).filter(
    (item) =>
      item.status === "skipped" &&
      item.extension === ".pdf" &&
      item.reason === "unextractable_pdf"
  );

  if (!candidates.length) {
    console.log("No skipped PDF candidates found.");
    return;
  }

  await mkdir(TEXT_DIR, { recursive: true });
  await compilePdfOcr();

  let recovered = 0;
  let unchanged = 0;

  for (const document of candidates) {
    const sourcePath = path.resolve(document.source_path);
    const outputPath = path.join(TEXT_DIR, `${document.id}.txt`);

    try {
      const { stdout } = await execFileAsync(PDFKIT_OCR_BINARY, [sourcePath, String(maxPages)], {
        maxBuffer: 150 * 1024 * 1024,
        timeout: 90_000,
      });
      const normalized = normalizeText(stdout);
      if (!isUsefulText(normalized)) {
        unchanged += 1;
        continue;
      }

      await writeFile(outputPath, normalized, "utf8");
      replaceResult(report, {
        ...document,
        status: "extracted",
        output_path: path.relative(process.cwd(), outputPath),
        characters: normalized.length,
      });
      recovered += 1;
      console.log(`Recovered: ${document.source_path} (${normalized.length} chars)`);
    } catch {
      unchanged += 1;
    }
  }

  report.by_status = countBy(report.results || [], "status");
  report.total = (report.results || []).length;
  report.generated_at = new Date().toISOString();
  report.tools = {
    ...report.tools,
    pdfkitOcrEscalated: true,
  };

  await writeFile(REPORT_FILE, `${JSON.stringify(report, null, 2)}\n`, "utf8");
  console.log(JSON.stringify({ recovered, unchanged, total: candidates.length }, null, 2));
}

async function compilePdfOcr() {
  await mkdir("/tmp/clang-module-cache", { recursive: true });
  await mkdir("/tmp/swift-module-cache", { recursive: true });
  await execFileAsync(
    "swiftc",
    [PDFKIT_OCR_SCRIPT, "-o", PDFKIT_OCR_BINARY],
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

function isUsefulText(text) {
  if (!text || text.length < 120) {
    return false;
  }
  const cjkCount = (text.match(/[\u3400-\u9fff]/g) || []).length;
  const alnumCount = (text.match(/[A-Za-z0-9]/g) || []).length;
  return cjkCount >= 20 || alnumCount >= 80;
}

function replaceResult(report, nextResult) {
  const results = report.results || [];
  const index = results.findIndex((item) => item.id === nextResult.id);
  if (index >= 0) {
    results[index] = nextResult;
  } else {
    results.push(nextResult);
  }
  report.results = results;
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
