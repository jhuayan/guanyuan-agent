function normalizeFilterValue(value) {
  return typeof value === "string" ? value.trim() : "";
}

export function buildCaseListURL({ status = "", type = "", limit = 50, interpretRoute = "", hasReview, hasAction, reviewAlignment = "" } = {}) {
  const origin = globalThis.location?.origin || globalThis.window?.location?.origin || "http://localhost";
  const url = new URL("/api/cases", origin);
  const normalizedStatus = normalizeFilterValue(status);
  const normalizedType = normalizeFilterValue(type);
  const normalizedInterpretRoute = normalizeFilterValue(interpretRoute);
  const normalizedReviewAlignment = normalizeFilterValue(reviewAlignment);
  const normalizedLimit = Number.isInteger(limit) && limit > 0 ? Math.min(limit, 200) : 50;

  if (normalizedStatus) url.searchParams.set("status", normalizedStatus);
  if (normalizedType) url.searchParams.set("type", normalizedType);
  if (normalizedInterpretRoute) url.searchParams.set("interpret_route", normalizedInterpretRoute);
  if (typeof hasReview === "boolean") url.searchParams.set("has_review", hasReview ? "1" : "0");
  if (typeof hasAction === "boolean") url.searchParams.set("has_action", hasAction ? "1" : "0");
  if (normalizedReviewAlignment) url.searchParams.set("review_alignment", normalizedReviewAlignment);
  url.searchParams.set("limit", String(normalizedLimit));

  return `${url.pathname}${url.search}`;
}

export function buildCaseDetailURL(caseId) {
  const normalizedId = normalizeFilterValue(caseId);
  if (!normalizedId) {
    throw new Error("Missing case id");
  }
  return `/api/cases/${encodeURIComponent(normalizedId)}`;
}

export async function fetchCaseSummaries({
  status = "",
  type = "",
  limit = 50,
  interpretRoute = "",
  hasReview,
  hasAction,
  reviewAlignment = "",
  fetchImpl = globalThis.fetch,
} = {}) {
  if (!fetchImpl) {
    throw new Error("Fetch API unavailable");
  }

  const response = await fetchImpl(buildCaseListURL({ status, type, limit, interpretRoute, hasReview, hasAction, reviewAlignment }));
  if (!response.ok) {
    throw new Error(`History API failed: ${response.status}`);
  }

  const payload = await response.json();
  return Array.isArray(payload?.items) ? payload.items : [];
}

export async function fetchCaseDetail(caseId, { fetchImpl = globalThis.fetch } = {}) {
  if (!fetchImpl) {
    throw new Error("Fetch API unavailable");
  }

  const response = await fetchImpl(buildCaseDetailURL(caseId));
  if (!response.ok) {
    throw new Error(`Case detail API failed: ${response.status}`);
  }

  const payload = await response.json();
  if (!payload?.item || typeof payload.item !== "object") {
    throw new Error("Case detail payload missing item");
  }
  return payload.item;
}
