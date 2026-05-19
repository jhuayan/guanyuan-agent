const SUPPORTED_EXTENSIONS = new Set([".txt", ".md", ".pdf", ".doc", ".docx"]);
const MAX_FILE_SIZE = 20 * 1024 * 1024;
const LIBRARY_STATUS_FILTERS = new Set(["all", "needsReindex", "localReady", "builtIn"]);

export function fileExtension(name = "") {
  const normalized = String(name || "").trim().toLowerCase();
  const index = normalized.lastIndexOf(".");
  return index === -1 ? "" : normalized.slice(index);
}

export function estimateLibraryChunks(size = 0) {
  return Math.max(8, Math.ceil(Number(size || 0) / 900));
}

export function validateLibraryFile(file, existingNames = []) {
  const name = String(file?.name || "").trim();
  if (!name) {
    return { ok: false, reason: "文件缺少名称" };
  }

  const extension = fileExtension(name);
  if (!SUPPORTED_EXTENSIONS.has(extension)) {
    return { ok: false, reason: "暂不支持这个文件格式" };
  }

  if (existingNames.includes(name)) {
    return { ok: false, reason: "已存在同名资料" };
  }

  const size = Number(file?.size || 0);
  if (size <= 0) {
    return { ok: false, reason: "文件为空，暂时无法导入" };
  }

  if (size > MAX_FILE_SIZE) {
    return { ok: false, reason: "文件过大，建议先控制在 20MB 内" };
  }

  return {
    ok: true,
    normalized: {
      name,
      size,
      chunks: estimateLibraryChunks(size),
      status: "可用",
    },
  };
}

export function buildLibraryImportPlan(files = [], {
  category = "个人笔记",
  existingNames = [],
} = {}) {
  const seenNames = new Set(existingNames);
  const accepted = [];
  const rejected = [];

  for (const file of files) {
    const result = validateLibraryFile(file, Array.from(seenNames));
    if (!result.ok) {
      rejected.push({
        name: String(file?.name || "未命名文件"),
        reason: result.reason,
      });
      continue;
    }

    seenNames.add(result.normalized.name);
    accepted.push({
      ...result.normalized,
      type: category,
      status: "待重新索引",
      needsReindex: true,
      importedAt: new Date().toISOString(),
    });
  }

  return {
    accepted,
    rejected,
    total: files.length,
  };
}

export function summarizeLibraryImport(plan) {
  if (!plan.total) {
    return {
      tone: "idle",
      title: "等待选择资料",
      body: "选择文件后，我会在这里告诉你哪些能导入、哪些需要处理。",
    };
  }

  if (plan.accepted.length && !plan.rejected.length) {
    return {
      tone: "success",
      title: `已导入 ${plan.accepted.length} 份资料`,
      body: "这些文件已经进入本地检索模拟，可在右侧索引状态里继续查看。",
    };
  }

  if (!plan.accepted.length && plan.rejected.length) {
    return {
      tone: "warning",
      title: "这批资料还没有成功导入",
      body: "请先处理格式、重名或文件大小问题，再重新导入。",
    };
  }

  return {
    tone: "mixed",
    title: `已导入 ${plan.accepted.length} 份，另有 ${plan.rejected.length} 份需要处理`,
    body: "可用资料已经保留，未通过的文件原因也列在下方。",
  };
}

export function decorateLocalLibraryRecord(record) {
  const chunks = Number(record?.chunks || 0);
  const needsReindex = Boolean(record?.needsReindex);
  const justImported = needsReindex && Boolean(record?.importedAt) && !record?.indexedAt;
  const status = needsReindex ? "待重新索引" : "本地模拟可用";
  const detail = justImported
    ? "刚导入，建议点一次重新索引"
    : needsReindex
      ? "内容有更新，建议重新索引"
      : "已完成本地模拟导入";

  return {
    ...record,
    status,
    category: record?.category || "browser",
    characters: Number(record?.characters || 0),
    chunks,
    tagTone: needsReindex ? "gold" : "green",
    secondaryTag: justImported ? "刚导入" : "",
    detail,
  };
}

export function markLocalLibraryRecordsReindexed(records = [], timestamp = new Date().toISOString()) {
  return records.map((record) => ({
    ...record,
    needsReindex: false,
    indexedAt: timestamp,
    status: "本地模拟可用",
  }));
}

export function normalizeLibraryStatusFilter(value) {
  const normalized = String(value || "").trim();
  return LIBRARY_STATUS_FILTERS.has(normalized) ? normalized : "all";
}

export function filterLibraryRecords(records = [], filter = "all") {
  const normalized = normalizeLibraryStatusFilter(filter);
  if (normalized === "all") {
    return records;
  }

  return records.filter((record) => {
    if (normalized === "needsReindex") {
      return Boolean(record?.needsReindex) || String(record?.status || "").trim() === "待重新索引";
    }
    if (normalized === "localReady") {
      return String(record?.category || "").trim() === "browser" && !record?.needsReindex;
    }
    return String(record?.category || "").trim() !== "browser";
  });
}

export function filterLibraryRecordsByMatchedFilenames(records = [], filenames = [], enabled = false) {
  if (!enabled) return records;
  const matched = new Set((filenames || []).map((name) => String(name || "").trim()).filter(Boolean));
  if (!matched.size) return [];
  return records.filter((record) => matched.has(String(record?.name || record?.filename || "").trim()));
}
