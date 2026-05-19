const MANIFEST_URL = "./data/manifest.json";
const EXTRACTION_REPORT_URL = "./data/processed/extraction-report.json";
const CHUNK_INDEX_URL = "./data/processed/chunks/index.json";

export async function loadLibraryStatus() {
  const [manifest, extraction, chunkIndex] = await Promise.all([
    fetchJSON(MANIFEST_URL, null),
    fetchJSON(EXTRACTION_REPORT_URL, null),
    fetchJSON(CHUNK_INDEX_URL, null),
  ]);

  const documents = manifest?.documents || [];
  const extracted = extraction?.results?.filter((item) => item.status === "extracted") || [];
  const skipped = extraction?.results?.filter((item) => item.status === "skipped") || [];
  const chunkDocuments = chunkIndex?.documents || [];

  return {
    totalDocuments: documents.length,
    extractedDocuments: extracted.length,
    skippedDocuments: skipped.length,
    totalChunks: chunkIndex?.total_chunks || 0,
    searchableDocuments: chunkIndex?.total_documents || 0,
    readyRate: documents.length ? Math.round((extracted.length / documents.length) * 100) : 0,
    unsupportedDocuments: documents.filter((item) => item.status === "unsupported").length,
    pdfPending: skipped.filter((item) => item.extension === ".pdf").length,
    generatedAt: chunkIndex?.generated_at || extraction?.generated_at || manifest?.generated_at || "",
    documents: mergeDocuments({ documents, extracted, skipped, chunkDocuments }),
  };
}

async function fetchJSON(url, fallback) {
  try {
    const response = await fetch(url);
    if (!response.ok) return fallback;
    return response.json();
  } catch {
    return fallback;
  }
}

export function mergeDocuments({ documents, extracted, skipped, chunkDocuments }) {
  const extractedById = Object.fromEntries(extracted.map((item) => [item.id, item]));
  const skippedById = Object.fromEntries(skipped.map((item) => [item.id, item]));
  const chunkById = Object.fromEntries(chunkDocuments.map((item) => [item.id, item]));

  return documents.map((item) => {
    const extractedItem = extractedById[item.id];
    const skippedItem = skippedById[item.id];
    const chunkItem = chunkById[item.id];
    return {
      id: item.id,
      name: item.filename,
      type: item.type,
      extension: item.extension,
      path: item.path,
      status: chunkItem ? "可检索" : extractedItem ? "已抽取" : skippedItem ? skippedLabel(skippedItem) : item.status,
      chunks: chunkItem?.chunks || 0,
      characters: chunkItem?.characters || extractedItem?.characters || 0,
      category: chunkItem?.category || categoryFromPath(item.path),
    };
  });
}

function skippedLabel(item) {
  if (item.reason === "missing_pdftotext") return "待 PDF 工具";
  if (item.reason === "unsupported_extension") return "暂不支持";
  return "已跳过";
}

function categoryFromPath(sourcePath) {
  return sourcePath?.split("/")[2] || "unknown";
}
