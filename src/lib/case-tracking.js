const REVIEW_WINDOW_MS = 72 * 60 * 60 * 1000;

export function ensureCaseTracking(record, now = new Date()) {
  const createdAt = record.createdAt || now.toISOString();
  const actionSavedAt = record.actionSavedAt || createdAt;
  const reviewDueAt = record.reviewDueAt || new Date(new Date(actionSavedAt).getTime() + REVIEW_WINDOW_MS).toISOString();
  const status = deriveCaseStatus({ ...record, createdAt, actionSavedAt, reviewDueAt }, now);

  return {
    ...record,
    createdAt,
    actionSavedAt,
    reviewDueAt,
    status,
  };
}

export function deriveCaseStatus(record, now = new Date()) {
  if (record.review || record.status === "已复盘") return "已复盘";
  if (!record.action || !record.criteria) return "待行动";

  const dueTime = new Date(record.reviewDueAt || record.createdAt || now).getTime();
  if (!Number.isNaN(dueTime) && dueTime <= now.getTime()) return "待复盘";
  return "行动进行中";
}

export function statusTagTone(status) {
  if (status === "已复盘") return "green";
  if (status === "待复盘") return "gold";
  return "";
}

export function formatReviewDueText(record, now = new Date()) {
  const dueAt = record.reviewDueAt ? new Date(record.reviewDueAt) : null;
  if (!dueAt || Number.isNaN(dueAt.getTime())) return "复盘时间待定";
  const dueLabel = dueAt.toLocaleString("zh-CN");
  const diff = dueAt.getTime() - now.getTime();
  if (record.status === "已复盘") return `已完成复盘，原计划复盘时间：${dueLabel}`;
  if (diff <= 0) return `复盘已到期：${dueLabel}`;

  const hoursLeft = Math.max(1, Math.round(diff / (60 * 60 * 1000)));
  return `建议在 ${dueLabel} 前复盘，约剩 ${hoursLeft} 小时`;
}
