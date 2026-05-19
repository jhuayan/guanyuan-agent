import { access, mkdir, readFile, writeFile } from "node:fs/promises";
import { constants } from "node:fs";
import { execFile } from "node:child_process";
import path from "node:path";
import { promisify } from "node:util";

const execFileAsync = promisify(execFile);
const MANIFEST_FILE = path.resolve("data/manifest.json");
const TEXT_DIR = path.resolve("data/processed/text");
const REPORT_FILE = path.resolve("data/processed/extraction-report.json");
const PDFKIT_SCRIPT = path.resolve("scripts/pdfkit-extract.swift");
const PDFKIT_BINARY = path.resolve("/tmp/pdfkit-extract");
const PDFKIT_OCR_SCRIPT = path.resolve("scripts/pdfkit-ocr.swift");
const PDFKIT_OCR_BINARY = path.resolve("/tmp/pdfkit-ocr");

async function main() {
  await ensureManifest();
  await mkdir(TEXT_DIR, { recursive: true });

  const manifest = JSON.parse(await readFile(MANIFEST_FILE, "utf8"));
  const pdfkit = await preparePdfKitExtractor();
  const pdfkitOcr = await preparePdfKitOcrExtractor();
  const tools = {
    textutil: await hasCommand("textutil"),
    pdftotext: await hasCommand("pdftotext"),
    pdfkit,
    pdfkitOcr,
  };
  const results = [];

  for (const document of manifest.documents) {
    const result = await extractDocument(document, tools);
    results.push(result);
  }

  const report = {
    generated_at: new Date().toISOString(),
    tools,
    total: results.length,
    by_status: countBy(results, "status"),
    results,
  };

  await writeFile(REPORT_FILE, `${JSON.stringify(report, null, 2)}\n`, "utf8");
  console.log(`Processed ${results.length} document(s).`);
  console.log("Status:", report.by_status);
  console.log(`Wrote ${path.relative(process.cwd(), REPORT_FILE)}.`);
}

async function extractDocument(document, tools) {
  const sourcePath = path.resolve(document.path);
  const outputPath = path.join(TEXT_DIR, `${document.id || fallbackId(document)}.txt`);

  try {
    if (document.extension === ".txt" || document.extension === ".md") {
      const text = await readFile(sourcePath, "utf8");
      await writeFile(outputPath, normalizeText(text), "utf8");
      return success(document, outputPath, text);
    }

    if (document.extension === ".doc" || document.extension === ".docx") {
      if (!tools.textutil) {
        return skipped(document, "missing_textutil", "textutil is required to extract Word documents on macOS.");
      }
      const { stdout } = await execFileAsync("textutil", ["-convert", "txt", "-stdout", sourcePath], {
        maxBuffer: 50 * 1024 * 1024,
      });
      await writeFile(outputPath, normalizeText(stdout), "utf8");
      return success(document, outputPath, stdout);
    }

    if (document.extension === ".pptx") {
      const text = await extractPptxText(sourcePath);
      if (!text) {
        return skipped(document, "empty_pptx_text", "No extractable text found in PPTX slides.");
      }
      await writeFile(outputPath, normalizeText(text), "utf8");
      return success(document, outputPath, text);
    }

    if (document.extension === ".pdf") {
      if (tools.pdftotext) {
        try {
          const { stdout } = await execFileAsync("pdftotext", ["-layout", sourcePath, "-"], {
          maxBuffer: 100 * 1024 * 1024,
          timeout: 20_000,
        });
          const normalized = normalizeText(stdout);
          if (normalized) {
            await writeFile(outputPath, normalized, "utf8");
            return success(document, outputPath, normalized);
          }
        } catch {
          // Fall through to PDFKit / OCR.
        }
      }
      if (tools.pdfkit) {
        try {
          const { stdout } = await execFileAsync(PDFKIT_BINARY, [sourcePath], {
            maxBuffer: 100 * 1024 * 1024,
            timeout: 25_000,
          });
          const normalized = normalizeText(stdout);
          if (normalized) {
            await writeFile(outputPath, normalized, "utf8");
            return success(document, outputPath, normalized);
          }
        } catch {
          // Fall through to OCR.
        }
      }
      if (tools.pdfkitOcr) {
        try {
          const { stdout } = await execFileAsync(PDFKIT_OCR_BINARY, [sourcePath, "12"], {
            maxBuffer: 150 * 1024 * 1024,
            timeout: 35_000,
          });
          const normalized = normalizeText(stdout);
          if (normalized) {
            await writeFile(outputPath, normalized, "utf8");
            return success(document, outputPath, normalized);
          }
        } catch {
          // Final failure below.
        }
      }
      return skipped(document, "unextractable_pdf", "No extractable text found via pdftotext, PDFKit, or local OCR.");
    }

    return skipped(document, "unsupported_extension", `Unsupported extension: ${document.extension}`);
  } catch (error) {
    return {
      ...baseResult(document),
      status: "failed",
      reason: error.message,
    };
  }
}

function normalizeText(text) {
  return text
    .replace(/\r\n/g, "\n")
    .replace(/\r/g, "\n")
    .replace(/[ \t]+\n/g, "\n")
    .replace(/\n{4,}/g, "\n\n\n")
    .trim();
}

function success(document, outputPath, text) {
  return {
    ...baseResult(document),
    status: "extracted",
    output_path: path.relative(process.cwd(), outputPath),
    characters: normalizeText(text).length,
  };
}

function skipped(document, reason, message) {
  return {
    ...baseResult(document),
    status: "skipped",
    reason,
    message,
  };
}

function baseResult(document) {
  return {
    id: document.id,
    filename: document.filename,
    source_path: document.path,
    extension: document.extension,
    type: document.type,
  };
}

function fallbackId(document) {
  return document.filename.toLowerCase().replace(/[^a-z0-9\u4e00-\u9fa5]+/g, "-");
}

function countBy(items, key) {
  return items.reduce((acc, item) => {
    acc[item[key]] = (acc[item[key]] || 0) + 1;
    return acc;
  }, {});
}

async function hasCommand(command) {
  try {
    await execFileAsync("/bin/sh", ["-lc", `command -v ${command}`]);
    return true;
  } catch {
    try {
      await access(path.join("/usr/bin", command), constants.X_OK);
      return true;
    } catch {
      return false;
    }
  }
}

async function preparePdfKitExtractor() {
  return compileSwiftTool(PDFKIT_SCRIPT, PDFKIT_BINARY);
}

async function preparePdfKitOcrExtractor() {
  return compileSwiftTool(PDFKIT_OCR_SCRIPT, PDFKIT_OCR_BINARY);
}

async function ensureManifest() {
  try {
    await access(MANIFEST_FILE, constants.R_OK);
  } catch {
    throw new Error("Missing data/manifest.json. Run npm run scan:docs first.");
  }
}

async function extractPptxText(sourcePath) {
  const { stdout: listing } = await execFileAsync("unzip", ["-Z1", sourcePath], {
    maxBuffer: 20 * 1024 * 1024,
  });

  const slideEntries = listing
    .split("\n")
    .map((line) => line.trim())
    .filter((line) => /^ppt\/slides\/slide\d+\.xml$/i.test(line))
    .sort((a, b) => slideNumber(a) - slideNumber(b));

  const slides = [];
  for (const entry of slideEntries) {
    const { stdout } = await execFileAsync("unzip", ["-p", sourcePath, entry], {
      maxBuffer: 20 * 1024 * 1024,
    });
    const texts = Array.from(stdout.matchAll(/<a:t>([\s\S]*?)<\/a:t>/g))
      .map((match) => decodeXml(match[1]))
      .map((text) => text.trim())
      .filter(Boolean);
    if (texts.length) {
      slides.push(texts.join("\n"));
    }
  }

  return slides.join("\n\n").trim();
}

function slideNumber(entry) {
  const match = entry.match(/slide(\d+)\.xml$/i);
  return match ? Number(match[1]) : Number.MAX_SAFE_INTEGER;
}

function decodeXml(text) {
  return String(text || "")
    .replaceAll("&lt;", "<")
    .replaceAll("&gt;", ">")
    .replaceAll("&quot;", "\"")
    .replaceAll("&apos;", "'")
    .replaceAll("&amp;", "&");
}

async function compileSwiftTool(scriptPath, outputPath) {
  try {
    await access(scriptPath, constants.R_OK);
  } catch {
    return false;
  }

  try {
    await mkdir("/tmp/clang-module-cache", { recursive: true });
    await mkdir("/tmp/swift-module-cache", { recursive: true });
    await execFileAsync(
      "swiftc",
      [scriptPath, "-o", outputPath],
      {
        env: {
          ...process.env,
          CLANG_MODULE_CACHE_PATH: "/tmp/clang-module-cache",
          SWIFT_MODULE_CACHE_PATH: "/tmp/swift-module-cache",
        },
        maxBuffer: 20 * 1024 * 1024,
      }
    );
    await access(outputPath, constants.X_OK);
    return true;
  } catch {
    return false;
  }
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
