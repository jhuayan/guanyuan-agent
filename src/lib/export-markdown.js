import { ensureCaseTracking, formatReviewDueText } from "./case-tracking.js";

export function buildHistoryMarkdown(records, { filter = "all", exportedAt = new Date() } = {}) {
  const normalized = records.map((record) => ensureCaseTracking(record, exportedAt));
  const title = filter === "all" ? "历史卦例导出" : `历史卦例导出 - ${filter}`;

  const sections = normalized.map((record) => buildCaseMarkdown(record)).join("\n\n---\n\n");
  return [
    `# ${title}`,
    "",
    `导出时间：${exportedAt.toLocaleString("zh-CN")}`,
    `导出条数：${normalized.length}`,
    "",
    sections || "暂无可导出的卦例。",
  ].join("\n");
}

export function buildCaseMarkdown(record, now = new Date()) {
  const tracked = ensureCaseTracking(record, now);
  const lines = [
    `## ${tracked.clarifiedQuestion || tracked.question}`,
    "",
    `- 状态：${tracked.status}`,
    `- 问题类型：${tracked.type || "未分类"}`,
    `- 起卦时间：${formatDateTime(tracked.createdAt)}`,
    `- 复盘提示：${formatReviewDueText(tracked, now)}`,
    `- 本卦 / 变卦：${tracked.primary} -> ${tracked.changed}`,
    `- 动爻：${tracked.moving}`,
    `- 定问来源：${clarificationSourceLabel(tracked)}`,
    `- 解读来源：${interpretationSourceLabel(tracked)}`,
    `- 检索策略：${retrievalStrategyLabel(tracked)}`,
  ];

  if (tracked.originalQuestion && tracked.originalQuestion !== tracked.clarifiedQuestion) {
    lines.push(`- 原始问题：${tracked.originalQuestion}`);
  }

  lines.push("", "### 问题解读", "", tracked.interpretation || "暂无解读。");

  if (tracked.lineText) {
    lines.push("", "### 卦象摘要", "", tracked.lineText);
  }

  if (tracked.action || tracked.criteria) {
    lines.push("", "### 行动实验", "");
    lines.push(`- 行动：${tracked.action || "未填写"}`);
    lines.push(`- 成功标准：${tracked.criteria || "未填写"}`);
    if (tracked.recheckSignal) {
      lines.push(`- 复核信号：${tracked.recheckSignal}`);
    }
  }

  if (tracked.review) {
    lines.push("", "### 复盘记录", "");
    lines.push(`- 实际发生：${tracked.review.actualOutcome || "未填写"}`);
    lines.push(`- 有帮助的部分：${tracked.review.helpfulPart || "未填写"}`);
    lines.push(`- 新的理解：${tracked.review.newUnderstanding || "未填写"}`);
    if (tracked.review.outcomeAlignment) {
      lines.push(`- 复盘判断：${reviewAlignmentLabel(tracked.review.outcomeAlignment)}`);
    }
  }

  if (tracked.sources?.length) {
    lines.push("", "### 资料依据", "");
    tracked.sources.slice(0, 5).forEach((source) => {
      lines.push(`- ${source.title}：${source.body}`);
    });
  }

  return lines.join("\n");
}

function interpretationSourceLabel(record) {
  if (record.interpretRoute === "remote") {
    return `远程解读 · ${record.interpretProvider || "remote"} / ${record.interpretModel || "default"}`;
  }
  if (record.interpretRoute === "fallback") {
    return record.interpretAttemptModel
      ? `回退到本地 · 原尝试 ${record.interpretAttemptModel}`
      : "回退到本地规则";
  }
  if (record.interpretRoute === "local") {
    return "本地规则解读";
  }
  return "解读来源待补充";
}

function clarificationSourceLabel(record) {
  if (record.clarifyRoute === "remote") {
    return `远程澄清 · ${record.clarifyProvider || "remote"} / ${record.clarifyModel || "default"}`;
  }
  if (record.clarifyRoute === "fallback") {
    return record.clarifyAttemptModel
      ? `回退到本地 · 原尝试 ${record.clarifyAttemptModel}`
      : "回退到本地规则";
  }
  if (record.clarifyRoute === "local") {
    return "本地规则澄清";
  }
  return "用户直接定问";
}

function retrievalStrategyLabel(record) {
  if (record.retrievalStrategy === "core-first") {
    return record.handbookGuided ? "核心资料优先 + 手册规则引导" : "核心资料优先";
  }
  if (record.retrievalStrategy === "full-library") {
    return record.handbookGuided ? "全库检索 + 手册规则引导" : "全库检索";
  }
  if (record.retrievalStrategy === "core-only") {
    return record.handbookGuided ? "仅核心资料 + 手册规则引导" : "仅核心资料";
  }
  return record.handbookGuided ? "手册规则引导已启用" : "未记录";
}

export function suggestedMarkdownFilename({ filter = "all", now = new Date() } = {}) {
  const stamp = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}_${pad(now.getHours())}${pad(now.getMinutes())}`;
  const suffix = filter === "all" ? "all" : sanitizeSegment(filter);
  return `guanyuan-history-${suffix}-${stamp}.md`;
}

function formatDateTime(value) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "未记录";
  return date.toLocaleString("zh-CN");
}

function sanitizeSegment(value) {
  return String(value || "all")
    .trim()
    .replace(/\s+/g, "-")
    .replace(/[^\p{L}\p{N}_-]/gu, "")
    .toLowerCase() || "all";
}

function pad(value) {
  return String(value).padStart(2, "0");
}

function reviewAlignmentLabel(value) {
  if (value === "supports") return "现实更接近原判断";
  if (value === "recheck") return "现实更接近反证信号";
  if (value === "reframe") return "需要重新定问或重新起卦";
  return "未标记";
}
