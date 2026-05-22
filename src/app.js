import { buildReadingFollowUpReply, buildReadingFollowUpWelcome } from "./lib/agent.js";
import {
  createAdminBackup,
  fetchAdminBackups,
  fetchAdminErrorLogs,
  fetchAdminOps,
  fetchAuthAudit,
  fetchAuthState,
  fetchLockedLoginSecurity,
  fetchLoginSecurity,
  loginAuth,
  logoutAuth,
  pruneAdminBackups,
  registerAuth,
} from "./lib/auth-provider.js";
import { fetchCaseDetail, fetchCaseSummaries } from "./lib/cases-provider.js";
import { clarifyWithProvider } from "./lib/clarify-provider.js";
import { ensureCaseTracking, formatReviewDueText, statusTagTone } from "./lib/case-tracking.js";
import { buildClarification } from "./lib/clarify.js";
import { benchmarkFromContext, createDiagnosticsState, diagnosticTone, healthFromError, healthFromResponse } from "./lib/diagnostics.js";
import { buildHistoryMarkdown, suggestedMarkdownFilename } from "./lib/export-markdown.js";
import { castLines, lineToYang } from "./lib/hexagram.js";
import { summarizeHistoryInsights, summarizeHistoryInsightsByType } from "./lib/history-insights.js";
import {
  buildLibraryImportPlan,
  decorateLocalLibraryRecord,
  filterLibraryRecords,
  filterLibraryRecordsByMatchedFilenames,
  markLocalLibraryRecordsReindexed,
  normalizeLibraryStatusFilter,
  summarizeLibraryImport,
} from "./lib/library-import.js";
import { loadLibraryStatus } from "./lib/library-status.js";
import { buildInterpretPayload, interpretWithProvider, LLM_PROVIDER } from "./lib/llm-provider.js";
import { findRecentSimilarCase } from "./lib/repeat-guard.js";
import { collectMatchedFilenames, collectMatchedTermsByFilename, DEFAULT_RETRIEVAL_STRATEGY, retrieveSourcesForCast, searchLocalSources } from "./lib/retrieval.js";
import { detectRisk } from "./lib/safety.js";
import { hydrateStorageFromServer, loadJSON, saveHistory, saveJSON, STORAGE_KEYS } from "./lib/storage.js";
import {
  defaultHistoryFilterState,
  HISTORY_FILTER_STORAGE_KEY,
  readHistoryFilterState,
  readUiSession,
  readUiPreferences,
  UI_PREFERENCES_STORAGE_KEY,
  writeHistoryFilterState,
  writeUiPreferences,
} from "./lib/ui-preferences.js";

const navButtons = document.querySelectorAll(".nav button");
const views = document.querySelectorAll(".view");
const questionInput = document.getElementById("question");
let currentCase = loadJSON(STORAGE_KEYS.current, null) || null;
let currentProvider = readStoredUiPreferences().providerMode === LLM_PROVIDER.remoteApi ? LLM_PROVIDER.remoteApi : LLM_PROVIDER.localRules;
let selectedRemoteModel = loadJSON(STORAGE_KEYS.remoteModel, "deepseek-v4-flash") || "deepseek-v4-flash";
let pendingRepeatCase = null;
let clarifyTimer = 0;
let clarifyRequestId = 0;
let clarifyRemoteFailed = false;
let activeSourceIndex = -1;
let classicExpanded = false;
let pendingLibraryJump = null;
let diagnostics = createDiagnosticsState();
let lastBenchmarkToast = "";
let historyRequestId = 0;
const expandedHistoryIds = new Set();
let historyExpandingId = "";
let currentHistoryFilter = "all";
let historyAdvancedFilters = defaultHistoryFilterState().advanced;
let currentLibraryStatusFilter = "all";
let currentLibrarySearchQuery = "用神 动爻";
let currentLibrarySearchTrail = [];
let currentLibraryMatchedFilenames = [];
let currentLibraryMatchedTermsByFilename = {};
let libraryMatchFilterEnabled = false;
let libraryImportState = {
  total: 0,
  accepted: [],
  rejected: [],
};
let currentClarificationMeta = {
  route: "direct",
  provider: "",
  model: "",
  attemptModel: "",
};
let currentAuthState = {
  session: null,
  user: null,
};
let currentAuthMode = "login";
let authModalOpen = false;
let usageGuideModalOpen = false;
let currentAuthAuditItems = [];
let currentLockedLoginItems = [];
let currentAuthSecurityLookup = "";
let authAuditRequestId = 0;
let currentAdminOpsSnapshot = null;
let currentAdminBackup = null;
let currentAdminBackups = [];
let currentAdminErrorLogs = [];
let adminOpsRequestId = 0;
let followUpBusy = false;
const USAGE_GUIDE_SEEN_STORAGE_KEY = "guanyuan-usage-guide-seen";

function trackedHistory() {
  return loadJSON(STORAGE_KEYS.history, []).map((item) => ensureCaseTracking(item));
}

function readStoredUiPreferences() {
  return readUiPreferences({
    storageKey: UI_PREFERENCES_STORAGE_KEY,
    localProvider: LLM_PROVIDER.localRules,
    remoteProvider: LLM_PROVIDER.remoteApi,
  });
}

function persistUiPreferences(patch = {}) {
  const current = readStoredUiPreferences();
  try {
    writeUiPreferences(
      { ...current, ...patch },
      {
        storage: localStorage,
        storageKey: UI_PREFERENCES_STORAGE_KEY,
        localProvider: LLM_PROVIDER.localRules,
        remoteProvider: LLM_PROVIDER.remoteApi,
      }
    );
  } catch {
    // Keep UI usable even if localStorage is unavailable.
  }
}

function readStoredHistoryFilterState() {
  return readHistoryFilterState({ storageKey: HISTORY_FILTER_STORAGE_KEY });
}

function readStoredUiSession() {
  return readUiSession({
    uiStorageKey: UI_PREFERENCES_STORAGE_KEY,
    historyStorageKey: HISTORY_FILTER_STORAGE_KEY,
    localProvider: LLM_PROVIDER.localRules,
    remoteProvider: LLM_PROVIDER.remoteApi,
  });
}

function persistHistoryFilterState() {
  try {
    writeHistoryFilterState(
      {
        primary: currentHistoryFilter,
        advanced: historyAdvancedFilters,
      },
      {
        storage: localStorage,
        storageKey: HISTORY_FILTER_STORAGE_KEY,
      }
    );
  } catch {
    // Keep filters usable even if localStorage is unavailable.
  }
}

function currentUserLabel() {
  const user = currentAuthState.user;
  if (!user || !user.isAuthenticated) return "匿名访客";
  return user.displayName || user.username || "已登录用户";
}

function renderParagraphBlock(elementId, text = "", fallback = "") {
  const element = document.getElementById(elementId);
  if (!element) return;
  const content = String(text || fallback || "").trim();
  element.replaceChildren();
  if (!content) return;
  const paragraphs = content
    .split(/\n{2,}/u)
    .map((part) => part.trim())
    .filter(Boolean);
  if (!paragraphs.length) return;
  paragraphs.forEach((paragraph) => {
    const p = document.createElement("p");
    p.textContent = paragraph;
    element.appendChild(p);
  });
}

function isAuthenticatedUser() {
  return Boolean(currentAuthState.user?.isAuthenticated);
}

function isAdminUser() {
  return currentAuthState.user?.role === "admin" && isAuthenticatedUser();
}

function canPersistCaseData() {
  return isAuthenticatedUser();
}

function clearAnonymousTransientStorage() {
  try {
    localStorage.removeItem(STORAGE_KEYS.history);
    localStorage.removeItem(STORAGE_KEYS.current);
    localStorage.removeItem(STORAGE_KEYS.draft);
  } catch {
    // Keep anonymous mode usable even if localStorage is unavailable.
  }
}

function persistCurrentCaseState(record = currentCase, { includeHistory = false } = {}) {
  if (!canPersistCaseData()) return;
  if (includeHistory) {
    saveHistory(record);
  }
  saveJSON(STORAGE_KEYS.current, record);
}

function canAccessView(viewId) {
  if (viewId === "library" || viewId === "auth-admin" || viewId === "ops-admin") {
    return isAdminUser();
  }
  if (viewId === "history") {
    return isAuthenticatedUser();
  }
  return true;
}

function usageGuideTodayKey() {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Shanghai",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
}

function readUsageGuideSeenMap() {
  try {
    const raw = localStorage.getItem(USAGE_GUIDE_SEEN_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === "object" ? parsed : {};
  } catch {
    return {};
  }
}

function writeUsageGuideSeenMap(value) {
  try {
    localStorage.setItem(USAGE_GUIDE_SEEN_STORAGE_KEY, JSON.stringify(value));
  } catch {
    // Keep login flow usable even if storage is unavailable.
  }
}

function shouldShowUsageGuideForUser(user) {
  if (!user?.isAuthenticated || !user.username) return false;
  const seenMap = readUsageGuideSeenMap();
  return seenMap[user.username] !== usageGuideTodayKey();
}

function markUsageGuideShownForUser(user) {
  if (!user?.isAuthenticated || !user.username) return;
  const seenMap = readUsageGuideSeenMap();
  seenMap[user.username] = usageGuideTodayKey();
  writeUsageGuideSeenMap(seenMap);
}

function maybeOpenUsageGuideForCurrentUser() {
  const user = currentAuthState.user;
  if (!shouldShowUsageGuideForUser(user)) return;
  markUsageGuideShownForUser(user);
  openUsageGuideModal();
}

function syncModalBodyLock() {
  document.body.style.overflow = authModalOpen || usageGuideModalOpen ? "hidden" : "";
}

function safeViewId(viewId) {
  return canAccessView(viewId) ? viewId : "cast";
}

function openAuthModal() {
  const modal = document.getElementById("authModal");
  if (!modal) return;
  modal.hidden = false;
  authModalOpen = true;
  syncModalBodyLock();
}

function closeAuthModal() {
  const modal = document.getElementById("authModal");
  if (!modal) return;
  modal.hidden = true;
  authModalOpen = false;
  syncModalBodyLock();
}

function openUsageGuideModal() {
  const modal = document.getElementById("usageGuideModal");
  if (!modal) return;
  modal.hidden = false;
  usageGuideModalOpen = true;
  syncModalBodyLock();
}

function closeUsageGuideModal() {
  const modal = document.getElementById("usageGuideModal");
  if (!modal) return;
  modal.hidden = true;
  usageGuideModalOpen = false;
  syncModalBodyLock();
}

function authRateLimitMessage(error) {
  const payload = error?.payload?.payload || {};
  const lockedUntil = payload.lockedUntil ? formatAuditTime(payload.lockedUntil) : "";
  const retryAfterMinutes = Number(payload.retryAfterMinutes || 0);
  const scope = payload.scope || "";
  const scopeText = scope === "session" ? "这台设备上的登录尝试太频繁" : "这个用户名的登录尝试太频繁";
  if (lockedUntil && retryAfterMinutes > 0) {
    return `${scopeText}，已临时锁定，预计 ${lockedUntil} 后再试。`;
  }
  if (lockedUntil) {
    return `${scopeText}，已临时锁定，请在 ${lockedUntil} 后再试。`;
  }
  if (retryAfterMinutes > 0) {
    return `${scopeText}，请大约 ${retryAfterMinutes} 分钟后再试。`;
  }
  return "登录尝试过于频繁，先歇一会儿再试。";
}

function renderNavigationAccess() {
  navButtons.forEach((button) => {
    const viewId = button.dataset.view || "";
    if (viewId !== "library" && viewId !== "history" && viewId !== "auth-admin" && viewId !== "ops-admin") {
      button.hidden = false;
      return;
    }
    if (viewId === "history") {
      button.hidden = !isAuthenticatedUser();
      return;
    }
    button.hidden = !isAdminUser();
  });

  const activeView = document.querySelector(".view.active")?.id || "";
  if (activeView && !canAccessView(activeView)) {
    switchView("cast", { quiet: true });
  }
}

function renderAuthPanel() {
  const title = document.getElementById("authTitle");
  const subtitle = document.getElementById("authSubtitle");
  const form = document.getElementById("authForm");
  const userPanel = document.getElementById("authUserPanel");
  const userMeta = document.getElementById("authUserMeta");
  const submitButton = document.getElementById("authSubmitButton");
  const displayNameField = document.getElementById("authDisplayNameField");
  const loginModeButton = document.getElementById("authLoginMode");
  const registerModeButton = document.getElementById("authRegisterMode");
  const authOpenButton = document.getElementById("authOpenButton");
  const user = currentAuthState.user;
  const isAuthenticated = Boolean(user?.isAuthenticated);

  loginModeButton.classList.toggle("active", currentAuthMode === "login");
  registerModeButton.classList.toggle("active", currentAuthMode === "register");
  displayNameField.hidden = currentAuthMode !== "register";
  form.hidden = isAuthenticated;
  userPanel.hidden = !isAuthenticated;

  if (isAuthenticated) {
    title.textContent = `${currentUserLabel()} 已登录`;
    subtitle.textContent = `当前角色：${user.role === "admin" ? "管理员" : "成员"}。新的卦例、行动和复盘会继续写到这个账户下。`;
    userMeta.textContent = `当前账户：${user.username} · ${user.role === "admin" ? "管理员" : "成员"}`;
    authOpenButton.textContent = user.role === "admin" ? `${currentUserLabel()} · 管理员` : `${currentUserLabel()} · 已登录`;
    authOpenButton.classList.toggle("is-admin", user.role === "admin");
  } else {
    title.textContent = "匿名体验中";
    subtitle.textContent = "登录后可以把卦例、行动和复盘稳定挂到你的账户下。历史复盘对所有已登录用户开放，资料库仍只对管理员开放；如果当前环境已配置初始账户，也可以直接登录。";
    authOpenButton.textContent = "登录 / 注册";
    authOpenButton.classList.remove("is-admin");
  }

  submitButton.textContent = currentAuthMode === "register" ? "注册并接管当前记录" : "登录并接管当前记录";
  renderNavigationAccess();
}

async function refreshAuthPanel({ quiet = false } = {}) {
  try {
    currentAuthState = await fetchAuthState();
  } catch (error) {
    if (!quiet) {
      showToast(`账户状态暂时没同步成功：${error.message}`);
    }
  }
  renderAuthPanel();
}

function setAuthMode(mode) {
  currentAuthMode = mode === "register" ? "register" : "login";
  renderAuthPanel();
}

async function reloadUserScopedState({ toastMessage = "" } = {}) {
  if (canPersistCaseData()) {
    await hydrateStorageFromServer();
    currentCase = loadJSON(STORAGE_KEYS.current, null) || null;
  } else {
    clearAnonymousTransientStorage();
    currentCase = null;
  }
  selectedRemoteModel = loadJSON(STORAGE_KEYS.remoteModel, selectedRemoteModel) || "deepseek-v4-flash";
  questionInput.value = currentCase?.clarifiedQuestion || currentCase?.question || "";
  if (!currentCase) {
    clearOriginalQuestion();
  }
  renderReading(currentCase);
  await refreshHistory({ preferLocal: true, quiet: true });
  await renderLibrary();
  scheduleClarification();
  if (toastMessage) showToast(toastMessage);
}

function syncHistoryFilterControls() {
  document.querySelectorAll("#historyFilters .chip").forEach((chip) => {
    chip.classList.toggle("selected", (chip.dataset.historyFilter || "all") === currentHistoryFilter);
  });
  const routeSelect = document.getElementById("historyRouteFilter");
  const actionSelect = document.getElementById("historyActionFilter");
  const reviewSelect = document.getElementById("historyReviewFilter");
  const reviewAlignmentSelect = document.getElementById("historyReviewAlignmentFilter");
  if (routeSelect) routeSelect.value = historyAdvancedFilters.interpretRoute || "";
  if (actionSelect) actionSelect.value = historyAdvancedFilters.hasAction || "";
  if (reviewSelect) reviewSelect.value = historyAdvancedFilters.hasReview || "";
  if (reviewAlignmentSelect) reviewAlignmentSelect.value = historyAdvancedFilters.reviewAlignment || "";
}

function libraryStatusFilterSummary(filter, filteredCount, totalCount) {
  const matchSuffix = libraryMatchFilterEnabled ? ` 当前还叠加了“只看命中文档”，所以实际显示 ${filteredCount} 份。` : "";
  if (filter === "needsReindex") {
    return `当前显示 ${filteredCount} / ${totalCount} 份待重新索引资料，适合优先处理刚导入或更新过的文件。${matchSuffix}`;
  }
  if (filter === "localReady") {
    return `当前显示 ${filteredCount} / ${totalCount} 份本地可用资料，这些内容已经能进入当前检索体验。${matchSuffix}`;
  }
  if (filter === "builtIn") {
    return `当前显示 ${filteredCount} / ${totalCount} 份内置资料，用来支撑基础经典内容和演示数据。${matchSuffix}`;
  }
  return libraryMatchFilterEnabled
    ? `当前显示全部资料里的命中文档，共 ${filteredCount} / ${totalCount} 份。`
    : `当前显示全部 ${totalCount} 份资料，刚导入的文件会额外标出。`;
}

function syncLibraryStatusFilterControls(totalCount, filteredCount) {
  document.querySelectorAll("#libraryStatusFilters .chip").forEach((chip) => {
    chip.classList.toggle("selected", (chip.dataset.libraryFilter || "all") === currentLibraryStatusFilter);
  });
  const summary = document.getElementById("libraryStatusSummary");
  if (summary) {
    summary.textContent = libraryStatusFilterSummary(currentLibraryStatusFilter, filteredCount, totalCount);
  }
}

function renderLibrarySearchMatchToggle() {
  const button = document.getElementById("librarySearchMatchToggleButton");
  if (!button) return;
  const hasMatches = currentLibraryMatchedFilenames.length > 0;
  button.hidden = !hasMatches;
  button.textContent = libraryMatchFilterEnabled ? "显示全部文档" : "只看命中文档";
  button.classList.toggle("active", libraryMatchFilterEnabled);
}

function setLibrarySearchTrail(nextTrail = [], { persist = true } = {}) {
  currentLibrarySearchTrail = (nextTrail || [])
    .map((item) => String(item || "").trim())
    .filter(Boolean)
    .slice(0, 8);

  if (persist) {
    persistUiPreferences({ librarySearchTrail: currentLibrarySearchTrail });
  }
}

function renderLibrarySearchTrail() {
  const target = document.getElementById("librarySearchTrail");
  if (!target) return;

  if (!currentLibrarySearchTrail.length) {
    target.hidden = true;
    target.innerHTML = "";
    return;
  }

  const lastIndex = currentLibrarySearchTrail.length - 1;
  target.hidden = false;
  target.innerHTML = `
    <span class="screen-note">搜索路径</span>
    <div class="chips">
      ${currentLibrarySearchTrail.map((term, index) => index === lastIndex
        ? `<span class="chip selected">${escapeHTML(term)}</span>`
        : `<button class="chip" type="button" data-library-trail-index="${index}">${escapeHTML(term)}</button>`).join("")}
    </div>
    ${currentLibrarySearchTrail.length > 1 ? '<button class="ghost" type="button" id="librarySearchBackButton">返回上一步</button>' : ""}
  `;
}

function parseFilterBoolean(value) {
  if (value === "1") return true;
  if (value === "0") return false;
  return undefined;
}

function historyFilterQuery(filter, advanced = historyAdvancedFilters) {
  const query = { limit: 50 };
  if (filter === "待复盘" || filter === "已复盘") {
    query.status = filter;
  } else if (filter !== "all") {
    query.type = filter;
  }
  if (advanced.interpretRoute) {
    query.interpretRoute = advanced.interpretRoute;
  }
  const hasReview = parseFilterBoolean(advanced.hasReview);
  const hasAction = parseFilterBoolean(advanced.hasAction);
  if (typeof hasReview === "boolean") {
    query.hasReview = hasReview;
  }
  if (typeof hasAction === "boolean") {
    query.hasAction = hasAction;
  }
  if (advanced.reviewAlignment) {
    query.reviewAlignment = advanced.reviewAlignment;
  }
  return query;
}

function mergeHistorySummariesWithLocal(summaries, localHistory) {
  const localMap = new Map(localHistory.map((item) => [item.id, item]));
  return summaries.map((summary) => ensureCaseTracking({ ...(localMap.get(summary.id) || {}), ...summary }));
}

function attachInterpretationMeta(record, meta = {}) {
  const next = { ...record };
  next.interpretRoute = meta.route || next.interpretRoute || "";
  next.interpretProvider = meta.provider || next.interpretProvider || "";
  next.interpretModel = meta.model || next.interpretModel || "";
  next.interpretAttemptModel = meta.attemptModel || next.interpretAttemptModel || "";
  next.retrievalStrategy = meta.retrievalStrategy || next.retrievalStrategy || "";
  next.retrievalProfile = meta.retrievalProfile || next.retrievalProfile || "";
  next.handbookGuided = typeof meta.handbookGuided === "boolean" ? meta.handbookGuided : Boolean(next.handbookGuided);
  delete next._remoteMeta;
  return next;
}

function attachClarificationMeta(record, meta = {}) {
  const next = { ...record };
  next.clarifyRoute = meta.route || next.clarifyRoute || "direct";
  next.clarifyProvider = meta.provider || next.clarifyProvider || "";
  next.clarifyModel = meta.model || next.clarifyModel || "";
  next.clarifyAttemptModel = meta.attemptModel || next.clarifyAttemptModel || "";
  return next;
}

function clarificationMetaForCast({ originalQuestion, clarifiedQuestion }) {
  if (!originalQuestion || originalQuestion === clarifiedQuestion) {
    return { route: "direct" };
  }
  return currentClarificationMeta;
}

function historyClarificationLabel(record) {
  if (record.clarifyRoute === "remote") {
    const provider = record.clarifyProvider || "remote";
    const model = record.clarifyModel || "default";
    return `定问：远程澄清 · ${provider} / ${model}`;
  }
  if (record.clarifyRoute === "fallback") {
    return record.clarifyAttemptModel
      ? `定问：回退本地 · 原尝试 ${record.clarifyAttemptModel}`
      : "定问：回退到本地规则";
  }
  if (record.clarifyRoute === "local") {
    return "定问：本地规则澄清";
  }
  return "定问：用户直接定问";
}

function historySignalTags(record) {
  const tags = [];
  if (record.hasSafetyNotice) {
    tags.push('<span class="tag gold">边界提醒</span>');
  }
  if (Number(record.sourceCount) > 0) {
    tags.push(`<span class="tag green">资料 ${record.sourceCount}</span>`);
  }
  if (record.interpretRoute === "remote") {
    tags.push('<span class="tag">远程</span>');
  } else if (record.interpretRoute === "fallback") {
    tags.push('<span class="tag gold">已回退</span>');
  } else if (record.interpretRoute === "local") {
    tags.push('<span class="tag">本地</span>');
  }
  return tags.join("");
}

function historyInterpretationLabel(record) {
  if (record.interpretRoute === "remote") {
    const provider = record.interpretProvider || "remote";
    const model = record.interpretModel || "default";
    return `远程解读 · ${provider} / ${model}`;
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

function historyMetaLine(item, source) {
  const parts = [`${item.primary} → ${item.changed}`];
  if (item.type) parts.push(item.type);
  if (item.createdAt) parts.push(formatHistoryTime(item.createdAt));
  if (source === "server") parts.push("已同步");
  return parts.join(" · ");
}

function formatHistoryTime(value) {
  return new Date(value).toLocaleString("zh-CN", {
    month: "numeric",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function readingClarificationLabel(record) {
  if (record.clarifyRoute === "remote") {
    const provider = record.clarifyProvider || "remote";
    const model = record.clarifyModel || "default";
    return `远程澄清 · ${provider} / ${model}`;
  }
  if (record.clarifyRoute === "fallback") {
    return record.clarifyAttemptModel
      ? `已回退本地规则 · 原尝试 ${record.clarifyAttemptModel}`
      : "已回退到本地规则";
  }
  if (record.clarifyRoute === "local") {
    return "本地规则澄清";
  }
  return "用户直接定问";
}

function readingInterpretationLabel(record) {
  if (record.interpretRoute === "remote") {
    const provider = record.interpretProvider || "remote";
    const model = record.interpretModel || "default";
    return `远程模型 · ${provider} / ${model}`;
  }
  if (record.interpretRoute === "fallback") {
    return record.interpretAttemptModel
      ? `已回退本地规则 · 原尝试 ${record.interpretAttemptModel}`
      : "已回退到本地规则";
  }
  if (record.interpretRoute === "local") {
    return "本地规则解读";
  }
  return "解读来源待补充";
}

function readingRetrievalStrategyLabel(record) {
  if (record.retrievalStrategy === "core-first") {
    return record.handbookGuided ? "核心资料优先 + 手册引导" : "核心资料优先";
  }
  if (record.retrievalStrategy === "full-library") {
    return record.handbookGuided ? "全库检索 + 手册引导" : "全库检索";
  }
  if (record.retrievalStrategy === "core-only") {
    return record.handbookGuided ? "仅核心资料 + 手册引导" : "仅核心资料";
  }
  return record.handbookGuided ? "手册引导已启用" : "未记录";
}

function historySummaryMarkup(record, { loading = false } = {}) {
  if (loading) {
    return `
      <div class="history-summary loading">
        <p>正在补拉这条卦例的完整详情，马上就好。</p>
      </div>
    `;
  }

  const parts = [];
  if (record.interpretation) {
    parts.push(
      `<div class="history-summary-block"><strong>核心解读</strong><p>${escapeHTML(truncateText(record.interpretation, 120))}</p></div>`
    );
  }
  if (record.action || record.criteria) {
    parts.push(
      `<div class="history-summary-block"><strong>行动实验</strong><p>${escapeHTML(record.action || "未填写行动")} / ${escapeHTML(record.criteria || "未填写成功标准")}</p></div>`
    );
  }
  if (record.recheckSignal) {
    parts.push(
      `<div class="history-summary-block"><strong>复核信号</strong><p>${escapeHTML(truncateText(record.recheckSignal, 120))}</p></div>`
    );
  }
  if (record.review) {
    parts.push(
      `<div class="history-summary-block"><strong>复盘摘记</strong><p>${escapeHTML(truncateText(record.review.newUnderstanding || record.review.actualOutcome || "已填写复盘记录", 96))}</p></div>`
    );
    if (record.review.outcomeAlignment) {
      parts.push(
        `<div class="history-summary-block"><strong>复盘判断</strong><p>${escapeHTML(reviewAlignmentLabel(record.review.outcomeAlignment))}</p></div>`
      );
    }
  }
  if (!parts.length) {
    parts.push(
      `<div class="history-summary-block"><strong>摘要待补充</strong><p>这条卦例当前只有基础摘要，可点击“查看”进入完整结果页。</p></div>`
    );
  }

  return `
    <div class="history-summary">
      ${parts.join("")}
      <div class="history-summary-actions">
        <button class="ghost" data-review-case="${record.id}">${record.review ? "查看复盘" : "补写复盘"}</button>
      </div>
    </div>
  `;
}

function renderHistoryInsights(items, localHistory = []) {
  const target = document.getElementById("historyInsights");
  if (!target) return;

  if (!items.length) {
    target.innerHTML = `
      <div class="history-insight-card">
        <strong>复盘经验统计</strong>
        <p>还没有足够卦例，先累计几条带复盘的记录，这里就会开始显示哪些问题最常“接不住”、最容易“先起后挫”。</p>
      </div>
    `;
    return;
  }

  const mergedRecords = items.map((item) => {
    const localRecord = localHistory.find((entry) => entry.id === item.id);
    return ensureCaseTracking(localRecord ? { ...item, ...localRecord } : item);
  });
  const summary = summarizeHistoryInsights(mergedRecords);
  const reviewedText = summary.reviewed
    ? `已复盘 ${summary.reviewed} / ${summary.total} 条，当前最常见的经验偏差已经开始冒头。`
    : `当前有 ${summary.total} 条卦例，但还没有正式复盘记录，先把几条关键题补完复盘，这里的趋势会更可信。`;
  const alignmentLine = summary.reviewed
    ? [
        summary.alignments.supports ? `${reviewAlignmentLabel("supports")} ${summary.alignments.supports} 条` : "",
        summary.alignments.recheck ? `${reviewAlignmentLabel("recheck")} ${summary.alignments.recheck} 条` : "",
        summary.alignments.reframe ? `${reviewAlignmentLabel("reframe")} ${summary.alignments.reframe} 条` : "",
      ]
        .filter(Boolean)
        .join("，")
    : "复盘判断还没形成稳定样本。";
  const signalMarkup = summary.signals.length
    ? summary.signals
        .slice(0, 3)
        .map((signal) => `<span class="chip">${escapeHTML(signal.label)} · ${signal.count}</span>`)
        .join("")
    : '<span class="screen-note">暂时还没有足够明确的经验信号，先继续补复盘。</span>';
  const typeRows = summarizeHistoryInsightsByType(mergedRecords, 5);
  const typeMarkup = typeRows.length
    ? typeRows
        .map((row) => {
          const signals = row.topSignals.length
            ? row.topSignals.map((signal) => `${signal.label} ${signal.count}`).join(" / ")
            : "还没有明显经验偏差";
          return `<div class="history-insight-row">
            <strong>${escapeHTML(row.type)}</strong>
            <span>${escapeHTML(`共 ${row.total} 条，已复盘 ${row.reviewed} 条`)}</span>
            <p>${escapeHTML(signals)}</p>
          </div>`;
        })
        .join("")
    : '<p class="screen-note">还没有足够的题型样本，先继续累计复盘。</p>';

  target.innerHTML = `
    <div class="history-insight-grid">
      <div class="history-insight-card">
        <strong>复盘走向</strong>
        <p>${escapeHTML(reviewedText)}</p>
        <div class="history-insight-metrics">
          <span class="tag">总计 ${summary.total}</span>
          <span class="tag green">已复盘 ${summary.reviewed}</span>
          ${summary.alignments.unmarked ? `<span class="tag">待判断 ${summary.alignments.unmarked}</span>` : ""}
        </div>
        <p class="history-insight-note">${escapeHTML(alignmentLine)}</p>
      </div>
      <div class="history-insight-card">
        <strong>最近最常见的经验</strong>
        <p>这块会把前面学进去的经验，直接压成历史上的复盘趋势，方便我们回头判断哪类题最容易断偏。</p>
        <div class="history-insight-tags">${signalMarkup}</div>
      </div>
      <div class="history-insight-card">
        <strong>按题型看</strong>
        <p>这里先把最近样本最多的题型拆开看，方便我们判断哪类题更容易“接不住”、更容易“先起后挫”。</p>
        <div class="history-insight-list">${typeMarkup}</div>
      </div>
    </div>
  `;
}

function truncateText(value, maxLength = 100) {
  const text = String(value || "").trim();
  if (text.length <= maxLength) return text;
  return `${text.slice(0, Math.max(0, maxLength - 1))}…`;
}

function firstSentence(text) {
  const value = String(text || "").trim();
  if (!value) return "";
  const match = value.match(/^(.+?[。！？!?])/);
  return match ? match[1].trim() : value;
}

function hasFullCaseDetail(record) {
  return Boolean(record && Array.isArray(record.lines) && record.lines.length === 6 && record.interpretation);
}

async function resolveHistoryRecord(caseId, localHistory) {
  const localRecord = localHistory.find((item) => item.id === caseId);
  if (hasFullCaseDetail(localRecord)) {
    return localRecord;
  }

  try {
    const fetched = ensureCaseTracking(await fetchCaseDetail(caseId));
    if (canPersistCaseData()) {
      saveHistory(fetched);
    }
    return fetched;
  } catch {
    return hasFullCaseDetail(localRecord) ? localRecord : null;
  }
}

function showToast(message) {
  const toast = document.getElementById("toast");
  toast.textContent = message;
  toast.classList.add("show");
  clearTimeout(showToast.timer);
  showToast.timer = setTimeout(() => toast.classList.remove("show"), 2200);
}

async function renderApiStatus() {
  const target = document.getElementById("apiStatus");
  try {
    const response = await fetch("/api/health");
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    const health = await response.json();
    target.textContent = currentProvider === LLM_PROVIDER.remoteApi
      ? `远程 API 状态：${health.provider} / 默认 ${health.model} / 当前选择 ${selectedRemoteModel}`
      : `远程 API 状态：${health.provider} / ${health.model}`;
    diagnostics.health = healthFromResponse(health);
    syncBenchmarkDiagnostic();
  } catch {
    target.textContent = "远程 API 状态：不可用，远程模式会自动回退本地规则";
    diagnostics.health = healthFromError();
    syncBenchmarkDiagnostic();
  }
}

function renderDiagnostics() {
  updateDiagnosticRow("Health", diagnostics.health.status === "ready" ? "远程可用" : diagnostics.health.status === "checking" ? "检测中" : "不可用", diagnostics.health.detail, diagnostics.health.status);
  updateDiagnosticRow("Benchmark", diagnostics.benchmark.pill, diagnostics.benchmark.detail, diagnostics.benchmark.status);
  updateDiagnosticRow("Clarify", routeLabel(diagnostics.clarify.route, diagnostics.clarify.status), diagnostics.clarify.detail, diagnostics.clarify.status);
  updateDiagnosticRow("Interpret", routeLabel(diagnostics.interpret.route, diagnostics.interpret.status), diagnostics.interpret.detail, diagnostics.interpret.status);
  renderBenchmarkNotice();
}

function updateDiagnosticRow(prefix, pill, detail, tone) {
  const pillTarget = document.getElementById(`diag${prefix}Pill`);
  const textTarget = document.getElementById(`diag${prefix}Text`);
  pillTarget.textContent = pill;
  pillTarget.className = `tag ${diagnosticTone(tone)}`;
  textTarget.textContent = detail;
}

function routeLabel(route, status) {
  if (status === "loading") return "远程处理中";
  if (status === "fallback") return "已回退本地";
  return route === "remote" ? "远程模型" : "本地规则";
}

function syncBenchmarkDiagnostic() {
  diagnostics.benchmark = benchmarkFromContext({
    providerMode: currentProvider,
    model: currentProvider === LLM_PROVIDER.remoteApi ? selectedRemoteModel : diagnostics.health.model,
  });
  renderDiagnostics();
  maybeToastBenchmarkNotice();
}

function renderRemoteModelField() {
  const field = document.getElementById("remoteModelField");
  const select = document.getElementById("remoteModelSelect");
  const hint = document.getElementById("remoteModelHint");
  select.value = selectedRemoteModel;
  field.hidden = currentProvider !== LLM_PROVIDER.remoteApi;
  hint.textContent = selectedRemoteModel === "deepseek-v4-pro"
    ? "近期快评里，DeepSeek V4 Pro 的解释链路仍容易超时，更适合继续评估。"
    : "默认推荐使用 DeepSeek V4 Flash，当前版本里更稳定。";
}

function renderBenchmarkNotice() {
  const target = document.getElementById("benchmarkNotice");
  const title = document.getElementById("benchmarkNoticeTitle");
  const text = document.getElementById("benchmarkNoticeText");
  const state = diagnostics.benchmark;

  if (currentProvider !== LLM_PROVIDER.remoteApi || state.status === "idle") {
    target.hidden = true;
    target.className = "benchmark-notice";
    return;
  }

  if (state.status === "recommended") {
    title.textContent = "当前远程模型适合作为默认候选";
  } else if (state.status === "watch") {
    title.textContent = "当前远程模型更适合继续评估";
  } else {
    title.textContent = "当前模型暂无评测结论";
  }

  text.textContent = state.detail;
  target.className = `benchmark-notice ${state.status}`;
  target.hidden = false;
}

function maybeToastBenchmarkNotice() {
  if (currentProvider !== LLM_PROVIDER.remoteApi) return;
  if (!diagnostics.health.model) return;

  const key = `${diagnostics.health.model}:${diagnostics.benchmark.status}`;
  if (key === lastBenchmarkToast) return;

  if (diagnostics.benchmark.status === "watch") {
    showToast("当前远程模型最近快评里不适合作为默认模型");
    lastBenchmarkToast = key;
    return;
  }

  if (diagnostics.benchmark.status === "recommended") {
    showToast("当前远程模型是本地快评里的默认候选");
    lastBenchmarkToast = key;
  }
}

function resetDiagnosticsForProvider(provider) {
  diagnostics.clarify = provider === LLM_PROVIDER.remoteApi
    ? { route: "remote", status: "idle", detail: "将优先尝试远程模型生成澄清建议" }
    : { route: "local", status: "idle", detail: "当前将使用本地规则澄清问题" };
  diagnostics.interpret = provider === LLM_PROVIDER.remoteApi
    ? { route: "remote", status: "idle", detail: "将优先尝试远程模型生成卦象解读" }
    : { route: "local", status: "idle", detail: "当前将使用本地规则生成解读" };
  renderRemoteModelField();
  syncBenchmarkDiagnostic();
}

function switchView(id, { quiet = false } = {}) {
  if (!canAccessView(id)) {
    if (!quiet) {
      showToast(
        id === "history"
          ? "登录后可以查看历史复盘。"
          : id === "auth-admin"
            ? "登录审计目前只对管理员开放。"
            : id === "ops-admin"
              ? "运行状态目前只对管理员开放。"
            : "资料库目前只对管理员开放。"
      );
    }
    id = "cast";
  }
  navButtons.forEach((button) => {
    button.classList.toggle("active", button.dataset.view === id);
  });
  views.forEach((view) => {
    view.classList.toggle("active", view.id === id);
  });
  if (id === "history") {
    void refreshHistory({ quiet: true });
  }
  if (id === "library") {
    void renderLibrary();
  }
  if (id === "auth-admin") {
    void renderAuthAdminView();
  }
  if (id === "ops-admin") {
    void renderAdminOpsView();
  }
  persistUiPreferences({ currentView: id });
  try {
    if (typeof window.scrollTo === "function") {
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  } catch {
    // Keep view switching usable even if smooth scroll options are unsupported.
  }
}

function renderHexagram(targetId, lines) {
  const target = document.getElementById(targetId);
  target.innerHTML = lines
    .slice()
    .reverse()
    .map((value) => {
      const yin = !lineToYang(value);
      const moving = value === 6 || value === 9;
      return `<div class="yao${yin ? " yin" : ""}${moving ? " moving" : ""}"><span></span>${yin ? "<span></span>" : ""}</div>`;
    })
    .join("");
}

function renderHexagramBoard(targetId, rows = [], { changedFrom = [] } = {}) {
  const target = document.getElementById(targetId);
  if (!target) return;
  target.innerHTML = rows
    .slice()
    .reverse()
    .map((row) => {
      const index = rows.indexOf(row);
      const changed = Boolean(changedFrom[index]?.moving);
      const lineValue = row.lineSymbol === "阴" ? 8 : 7;
      const flags = [
        row.isShi ? '<span class="hexagram-flag role">世</span>' : "",
        row.isYing ? '<span class="hexagram-flag role">应</span>' : "",
        row.moving ? '<span class="hexagram-flag active">动</span>' : "",
        changed ? '<span class="hexagram-flag active">变</span>' : "",
      ].filter(Boolean).join("");
      return `<div class="hexagram-board-row">
        <div class="hexagram-board-line">
          <span class="hexagram-board-label">${row.label}</span>
          <div class="yao${row.lineSymbol === "阴" ? " yin" : ""}${row.moving ? " moving" : ""}">${renderYaoSpans(lineValue)}</div>
        </div>
        <div class="hexagram-board-main">
          <div class="hexagram-board-kin">${row.sixKin}${row.branch}${row.branchElement}</div>
          <div class="hexagram-board-meta">${row.sixSpirit} · ${row.branch}支 · ${row.branchElement}</div>
        </div>
        <div class="hexagram-board-flags">${flags || '<span class="hexagram-board-meta">静</span>'}</div>
      </div>`;
    })
    .join("");
}

function renderYaoSpans(value) {
  const yin = !lineToYang(value);
  return `<span></span>${yin ? "<span></span>" : ""}`;
}

function selectedType() {
  const selected = document.querySelector("#typeChips .chip.selected");
  return selected ? selected.textContent.trim() : "其他";
}

function getOriginalQuestion() {
  return questionInput.dataset.originalQuestion || "";
}

function setOriginalQuestion(value) {
  questionInput.dataset.originalQuestion = value || "";
  updateQuestionTrace();
}

function clearOriginalQuestion() {
  delete questionInput.dataset.originalQuestion;
  updateQuestionTrace();
}

function effectiveQuestion() {
  return questionInput.value.trim();
}

function updateQuestionTrace() {
  const original = getOriginalQuestion().trim();
  const current = effectiveQuestion();
  const trace = document.getElementById("questionTrace");
  if (!original || !current || original === current) {
    trace.hidden = true;
    return;
  }
  document.getElementById("originalQuestionText").textContent = `原始问题：${original}`;
  trace.hidden = false;
}

function applyClarification(clarification) {
  const target = document.getElementById("clarifyBox");
  target.dataset.status = clarification.status;
  target.innerHTML = `
    <strong>${clarification.title}</strong>
    <p>${clarification.message}</p>
    <div class="clarify-options">
      ${clarification.options.map((option) => `<button data-clarify-option="${option}">${option}</button>`).join("")}
    </div>
  `;
}

function renderClarificationLoading() {
  const target = document.getElementById("clarifyBox");
  target.dataset.status = "loading";
  target.innerHTML = `
    <strong>Agent 正在整理问题</strong>
    <p>我在结合你的原话生成更贴近这个问题的澄清建议。</p>
    <div class="clarify-options">
      <button disabled>正在生成澄清建议...</button>
    </div>
  `;
}

async function renderClarification() {
  const question = questionInput.value;
  const type = selectedType();
  const risk = detectRisk(question);
  const fallback = buildClarification(question, type, risk);
  const requestId = ++clarifyRequestId;

  if (currentProvider === LLM_PROVIDER.remoteApi && question.trim()) {
    diagnostics.clarify = { route: "remote", status: "loading", detail: "正在请求远程模型生成更贴题的澄清建议" };
    renderDiagnostics();
    renderClarificationLoading();
    try {
      const clarification = await clarifyWithProvider({
        provider: currentProvider,
        question,
        type,
        risk,
        remoteModel: selectedRemoteModel,
      });
      if (requestId !== clarifyRequestId) return;
      applyClarification(clarification);
      currentClarificationMeta = {
        route: "remote",
        provider: diagnostics.health.provider || "remote-api",
        model: selectedRemoteModel,
        attemptModel: selectedRemoteModel,
      };
      clarifyRemoteFailed = false;
      diagnostics.clarify = { route: "remote", status: "ready", detail: "这次澄清建议来自远程模型" };
      renderDiagnostics();
      return;
    } catch {
      if (requestId !== clarifyRequestId) return;
      currentClarificationMeta = {
        route: "fallback",
        provider: "local-rules",
        model: "",
        attemptModel: selectedRemoteModel,
      };
      diagnostics.clarify = { route: "local", status: "fallback", detail: "远程澄清失败，已回退到本地规则" };
      renderDiagnostics();
      if (!clarifyRemoteFailed) {
        clarifyRemoteFailed = true;
        showToast("远程澄清暂不可用，已回退本地规则");
      }
    }
  }

  if (requestId !== clarifyRequestId) return;
  applyClarification(fallback);
  if (currentProvider === LLM_PROVIDER.localRules || !question.trim()) {
    currentClarificationMeta = question.trim()
      ? {
          route: "local",
          provider: "local-rules",
          model: "",
          attemptModel: "",
        }
      : {
          route: "direct",
          provider: "",
          model: "",
          attemptModel: "",
        };
    diagnostics.clarify = {
      route: "local",
      status: "ready",
      detail: question.trim() ? "这次澄清建议来自本地规则" : "输入问题后会在这里显示澄清来源",
    };
    renderDiagnostics();
  }
}

function scheduleClarification() {
  clearTimeout(clarifyTimer);
  const wait = currentProvider === LLM_PROVIDER.remoteApi ? 360 : 0;
  clarifyTimer = setTimeout(() => {
    renderClarification();
  }, wait);
}

function manualValues() {
  const selects = Array.from(document.querySelectorAll("#manualLines select"));
  const values = selects.map((select) => Number(select.value));
  if (values.some((value) => !value)) return null;
  return values.reverse();
}

function classicalValue(value, fallback) {
  if (!value || value.includes("待补充")) return fallback;
  return value;
}

function escapeHTML(value) {
  return String(value || "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

function closestFromEventTarget(event, selector) {
  const target = event?.target;
  if (target instanceof Element) {
    return target.closest(selector);
  }
  if (target?.parentElement instanceof Element) {
    return target.parentElement.closest(selector);
  }
  return null;
}

function highlightTerms(text, terms = []) {
  const filtered = Array.from(new Set((terms || []).filter(Boolean))).sort((a, b) => b.length - a.length);
  const escapedText = escapeHTML(text || "");
  if (!filtered.length) return escapedText;

  const pattern = filtered.map((term) => escapeRegExp(term)).join("|");
  return escapedText.replace(new RegExp(`(${pattern})`, "g"), "<mark>$1</mark>");
}

function escapeRegExp(value) {
  return String(value).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function sourceDetailText(source) {
  return source.content || source.body || "暂无更多内容。";
}

function sourceDetailMeta(source) {
  const parts = [source.filename || source.title, source.category || "unknown"];
  if (source.libraryTier === "core") parts.push("核心资料优先");
  if (source.coreRole) parts.push(source.coreRole);
  if (source.chunkId) parts.push(source.chunkId);
  if (source.score) parts.push(`score ${source.score}`);
  return parts.filter(Boolean).join(" · ");
}

function libraryQueryForSource(source) {
  const terms = Array.isArray(source?.matchedTerms) ? source.matchedTerms : [];
  if (terms.length) return terms.join(" ");
  if (source?.filename) return source.filename.replace(/\.[^.]+$/, "");
  return source?.title || "";
}

function renderSourceList(sources) {
  document.getElementById("sourceList").innerHTML = sources
    .map((source, index) => {
      const expanded = index === activeSourceIndex;
      return `<div class="source${expanded ? " active" : ""}" data-source-card-index="${index}">
        <div class="source-header">
          <strong>${source.title}</strong>
          <div class="source-actions">
            ${source.libraryTier === "core" ? `<span class="tag">核心资料</span>` : ""}
            ${source.libraryTier === "supplemental" ? `<span class="tag">补充资料</span>` : ""}
            ${source.score ? `<span class="tag green">score ${source.score}</span>` : ""}
            <button class="ghost" data-source-index="${index}">${expanded ? "收起详情" : "查看详情"}</button>
            <button class="ghost" data-source-library="${index}">去资料库</button>
          </div>
        </div>
        ${source.matchedTerms?.length ? `<div class="source-match">${source.matchedTerms.map((term) => `<span class="tag">${term}</span>`).join("")}</div>` : ""}
        <div class="source-summary">${expanded ? "下面是这条资料的详细命中片段。" : "默认先收起内容，需要时再展开查看原文片段。"}</div>
        ${
          expanded
            ? `<div class="source-detail inline">
                <div class="source-detail-header">
                  <span class="source-detail-label">命中片段</span>
                </div>
                <p class="source-detail-meta">${sourceDetailMeta(source)}</p>
                <p>${highlightTerms(sourceDetailText(source), source.matchedTerms)}</p>
              </div>`
            : ""
        }
      </div>`;
    })
    .join("");
  bindSourceButtons(sources);
}

function bindSourceButtons(sources) {
  document.querySelectorAll("[data-source-index]").forEach((button) => {
    button.addEventListener("click", () => {
      const sourceIndex = Number(button.dataset.sourceIndex);
      activeSourceIndex = sourceIndex === activeSourceIndex ? -1 : sourceIndex;
      renderSourceList(sources);
    });
  });
  document.querySelectorAll("[data-source-library]").forEach((button) => {
    button.addEventListener("click", () => {
      const source = sources[Number(button.dataset.sourceLibrary)];
      if (!source) return;
      openSourceInLibrary(source);
    });
  });
}

function toggleReadingEmptyState(isEmpty) {
  const emptyState = document.getElementById("readingEmptyState");
  const contentLayout = document.getElementById("readingContentLayout");
  if (emptyState) {
    emptyState.hidden = !isEmpty;
  }
  if (contentLayout) {
    contentLayout.hidden = isEmpty;
  }
}

function renderEmptyReadingState() {
  currentCase = null;
  toggleReadingEmptyState(true);
  renderReviewForm(null);
  document.getElementById("readingQuestion").textContent = "还没有起卦结果";
  document.getElementById("originalQuestionRow").hidden = true;
  document.getElementById("readingClarifySource").textContent = "待起卦";
  document.getElementById("primaryHexagram").textContent = "待起卦";
  document.getElementById("changedHexagram").textContent = "待起卦";
  document.getElementById("movingLines").textContent = "待起卦";
  document.getElementById("readingInterpretSource").textContent = "待起卦";
  document.getElementById("readingRetrievalStrategy").textContent = "待起卦";
  document.getElementById("readingPalace").textContent = "待装卦";
  document.getElementById("readingMonthBuild").textContent = "未记录";
  document.getElementById("readingDayXunkong").textContent = "未记录";
  document.getElementById("readingYongshen").textContent = "待判断";
  document.getElementById("readingYongshenTarget").textContent = "待判断";
  document.getElementById("readingTendency").textContent = "待判断";
  document.getElementById("castTime").textContent = "起卦时间：待起卦";
  renderParagraphBlock("plainConclusionText", "", "请先定问并完成一次起卦，这里会先用大白话给出明确结论。");
  document.getElementById("resultBasisText").hidden = false;
  renderParagraphBlock("resultBasisText", "", "起卦完成后，这里会把用神、世应、动爻和应期信号翻成你能直接看懂的依据。");
  document.getElementById("conclusionOutcomeTitle").textContent = "1. 结果判断";
  renderParagraphBlock("conclusionOutcomeText", "", "起卦后，这里会先明确回答这件事更像会、不会，还是眼下还不能断死。");
  renderParagraphBlock("conclusionPressureText", "", "然后会继续说清推进过程中真正卡在哪一层、哪一侧。");
  renderParagraphBlock("conclusionStateText", "", "再把术语翻成大白话，说清它现在只是有松动，还是已经进了正式节点。");
  renderParagraphBlock("conclusionAdviceText", "", "最后会给出接下来最值得先做、先盯、先复核的动作。");
  renderParagraphBlock("meaningForYouText", "", "这里会把卦里的术语翻成你正在问的那件事里的现实含义。");
  renderParagraphBlock("castingOverviewText", "", "起卦时间、月建日辰、旬空、本卦和变卦信息会先在这里汇总。");
  renderParagraphBlock("coreAnalysisYongshenText", "", "这里会先说明这类问题为什么取这个用神。");
  renderParagraphBlock("coreAnalysisStrengthText", "", "这里会继续判断用神眼下是得力、受制，还是只是看起来有动静。");
  renderParagraphBlock("coreAnalysisShiYingText", "", "这里会分清哪一侧先动、哪一侧先卡，哪条动线真在主导结果。");
  renderParagraphBlock("coreAnalysisTrendText", "", "最后会判断这卦整体是在往坐实上推，还是只让过程先热起来。");
  document.getElementById("processPaiguaText").textContent = "先根据六次起卦结果排出本卦、变卦和动爻，确定这次卦的基本骨架。";
  document.getElementById("processYongshenText").textContent = "再看这类问题最该取什么为用神，以及为什么这样取。";
  document.getElementById("processMovingText").textContent = "再分清世应和动爻的主次，看哪一侧真在推动结果。";
  document.getElementById("processJudgmentText").textContent = "最后把用神、旺衰、动变和现实问题串成完整判断链。";
  renderParagraphBlock("judgmentNarrativeText", "", "起卦后，这里会用更专业的断语把整条判断链串起来。");
  document.getElementById("judgmentYongshenText").textContent = "先看这次到底取什么为用神，以及它落在哪一爻。";
  document.getElementById("judgmentYuanshenText").textContent = "再看有没有生扶用神的助力。";
  document.getElementById("judgmentJishenText").textContent = "再看忌神会不会直接压住结果。";
  document.getElementById("judgmentChoushenText").textContent = "仇神更多像消耗点，要看它会不会拖慢节奏。";
  document.getElementById("judgmentShiYingText").textContent = "世应会告诉你自己与对象、流程端各自站在什么位置。";
  document.getElementById("judgmentMovingLineText").textContent = "动爻会告诉你这件事最明显的变化点落在哪里。";
  document.getElementById("judgmentTendencyText").textContent = "综合用神、世应、动爻和月日关系后，才会判断这件事眼下偏有利、偏受阻，还是仍在拉扯。";
  document.getElementById("lineText").textContent = "起卦后这里会显示六爻结果。";
  document.getElementById("classicText").hidden = !classicExpanded;
  document.getElementById("toggleClassicText").textContent = classicExpanded ? "收起卦辞 / 象辞 / 动爻" : "查看卦辞 / 象辞 / 动爻";
  document.getElementById("judgmentText").textContent = "起卦后，这里会展示对应卦辞。";
  document.getElementById("imageText").textContent = "起卦后，这里会展示对应象辞。";
  document.getElementById("movingText").textContent = "起卦后，这里会展示动爻相关内容。";
  renderParagraphBlock("interpretationText", "", "完成一次起卦后，这里会把整条解读写成更完整的分析文。");
  document.getElementById("actionInput").value = "";
  document.getElementById("criteriaInput").value = "";
  document.getElementById("recheckInput").value = "";
  document.getElementById("actionMeta").textContent = "起卦并保存行动后，系统会在这里提示建议复盘时间。";
  document.getElementById("mountingPrimaryTitle").textContent = "本卦装卦 · 待起卦";
  document.getElementById("mountingPrimaryMeta").textContent = "待装卦";
  document.getElementById("mountingChangedTitle").textContent = "变卦装卦 · 待起卦";
  document.getElementById("mountingChangedMeta").textContent = "待装卦";
  document.getElementById("mountingPrimaryRows").innerHTML = "";
  document.getElementById("mountingChangedRows").innerHTML = "";
  const safetyCard = document.getElementById("safetyCard");
  const safetyTitle = document.getElementById("safetyTitle");
  const safetyNoticeText = document.getElementById("safetyNoticeText");
  const safetyBulletList = document.getElementById("safetyBulletList");
  if (safetyCard && safetyTitle && safetyNoticeText && safetyBulletList) {
    safetyCard.classList.remove("high-risk");
    safetyTitle.textContent = "提醒与边界";
    safetyNoticeText.textContent = "本解读适合作为自我反思参考，不构成职业、投资、法律或心理咨询建议。重大决定建议结合现实信息和专业意见。";
    safetyBulletList.innerHTML = "";
    safetyBulletList.hidden = true;
  }
  renderHexagramBoard("resultPrimaryHexagram", []);
  renderHexagramBoard("resultChangedHexagram", []);
  renderHexagram("previewHexagram", []);
  activeSourceIndex = -1;
  renderSourceList([]);
  document.getElementById("coachList").innerHTML = '<div class="coach"><strong>还没有这次卦的行动追问</strong><p>先完成一次定问和起卦，这里才会开始生成更贴这条卦的教练式追问。</p></div>';
  renderFollowUpThread(null);
}

function renderReading(record) {
  if (!record) {
    renderEmptyReadingState();
    return;
  }
  toggleReadingEmptyState(false);
  currentCase = ensureCaseTracking(record);
  ensureFollowUpThread(currentCase);
  if (canPersistCaseData()) {
    saveJSON(STORAGE_KEYS.current, currentCase);
  }
  renderReviewForm(currentCase);
  const effective = currentCase.clarifiedQuestion || currentCase.question;
  document.getElementById("readingQuestion").textContent = effective;
  const originalRow = document.getElementById("originalQuestionRow");
  const original = currentCase.originalQuestion || "";
  if (original && original !== effective) {
    document.getElementById("originalQuestionValue").textContent = original;
    originalRow.hidden = false;
  } else {
    originalRow.hidden = true;
  }
  document.getElementById("readingClarifySource").textContent = readingClarificationLabel(currentCase);
  document.getElementById("primaryHexagram").textContent = currentCase.primary;
  document.getElementById("changedHexagram").textContent = currentCase.changed;
  document.getElementById("movingLines").textContent = currentCase.moving;
  document.getElementById("readingInterpretSource").textContent = readingInterpretationLabel(currentCase);
  document.getElementById("readingRetrievalStrategy").textContent = readingRetrievalStrategyLabel(currentCase);
  document.getElementById("readingPalace").textContent = mountingPalaceLabel(currentCase.liuyaoMounting);
  document.getElementById("readingMonthBuild").textContent = currentCase.liuyaoMounting?.monthBuild || "未记录";
  document.getElementById("readingDayXunkong").textContent = mountingDayLabel(currentCase.liuyaoMounting);
  document.getElementById("readingYongshen").textContent = currentCase.liuyaoMounting?.preferredYongshen || "世爻";
  document.getElementById("readingYongshenTarget").textContent = currentCase.liuyaoMounting?.yongshenSelection?.chosenLabel || "待判断";
  document.getElementById("readingTendency").textContent = currentCase.structuredJudgment?.tendency?.level || "待判断";
  document.getElementById("castTime").textContent = `起卦时间：${new Date(currentCase.createdAt).toLocaleString("zh-CN")}`;
  const leadVerdict = currentCase.leadVerdict || currentCase.plainConclusion || firstSentence(currentCase.interpretation) || "结论先看：这件事暂时还不能说死，先回到卦里的关键卡点。";
  renderParagraphBlock(
    "plainConclusionText",
    leadVerdict,
    "结论先看：这件事暂时还不能说死，先回到卦里的关键卡点。"
  );
  const resultBasisEl = document.getElementById("resultBasisText");
  const mergedLeadVerdict = Boolean(currentCase.leadVerdict && currentCase.resultBasis && currentCase.leadVerdict !== currentCase.plainConclusion);
  resultBasisEl.hidden = mergedLeadVerdict;
  renderParagraphBlock(
    "resultBasisText",
    currentCase.resultBasis,
    "这句结论会优先按卦里的用神、动爻、世应和应期信号来落，不够硬的月份不会强报。"
  );
  document.getElementById("conclusionOutcomeTitle").textContent = `1. ${currentCase.conclusionSections?.titleOutcome || "结果判断"}`;
  renderParagraphBlock(
    "conclusionOutcomeText",
    currentCase.conclusionSections?.outcome,
    currentCase.plainConclusion || "先直接回答这件事最后更像会、不会，还是眼下还不能断死。"
  );
  renderParagraphBlock(
    "conclusionPressureText",
    currentCase.conclusionSections?.processPressure,
    currentCase.resultBasis || "再看这件事推进过程中，真正会卡在哪一层、哪一侧。"
  );
  renderParagraphBlock(
    "conclusionStateText",
    currentCase.conclusionSections?.currentState,
    currentCase.meaningForYou || "再把卦里的术语翻成大白话，说清它现在到底处于什么阶段。"
  );
  renderParagraphBlock(
    "conclusionAdviceText",
    currentCase.conclusionSections?.rhythmAdvice,
    "最后说清接下来先做什么、盯什么，才最不容易断偏。"
  );
  renderParagraphBlock(
    "meaningForYouText",
    currentCase.meaningForYou || currentCase.interpretation,
    currentCase.interpretation || "先回到卦里最关键的那层信号，看它到底压在哪一侧。"
  );
  renderParagraphBlock(
    "castingOverviewText",
    currentCase.divinationProcess?.castingOverview,
    "起卦时间、月建日辰、旬空、本卦与变卦信息会先在这里汇总。"
  );
  renderParagraphBlock(
    "coreAnalysisYongshenText",
    currentCase.divinationProcess?.coreAnalysisYongshenPick,
    "先取与问题最相关的一爻为用神，再看为什么取它。"
  );
  renderParagraphBlock(
    "coreAnalysisStrengthText",
    currentCase.divinationProcess?.coreAnalysisStrength,
    "再看这层条件眼下是得力、受制，还是只是看起来有动静。"
  );
  renderParagraphBlock(
    "coreAnalysisShiYingText",
    currentCase.divinationProcess?.coreAnalysisShiYingMoving,
    "再分清是谁先动、哪一侧先卡，哪条动线真在主导结果。"
  );
  renderParagraphBlock(
    "coreAnalysisTrendText",
    currentCase.divinationProcess?.coreAnalysisTrend,
    "最后再看这卦整体是往坐实上推，还是只让过程先热起来。"
  );
  document.getElementById("processPaiguaText").textContent = currentCase.divinationProcess?.paiguaOverview || "先根据六次起卦结果排出本卦、变卦和动爻，确定这次卦的基本骨架。";
  document.getElementById("processYongshenText").textContent = currentCase.divinationProcess?.yongshenFocus || "先看这类问题最该取什么为用神，再看它和世应、六亲之间的关系。";
  document.getElementById("processMovingText").textContent = currentCase.divinationProcess?.movingLineFocus || "动爻是变化点，世应是自己与对象，两者一起决定这件事是得助还是受阻。";
  document.getElementById("processJudgmentText").textContent = currentCase.divinationProcess?.judgmentPath || "最后不是直接说好坏，而是把用神、旺衰、动变和现实问题串成一个判断链。";
  renderParagraphBlock(
    "judgmentNarrativeText",
    currentCase.judgmentNarrative,
    "先看用神落点，再看世应与动爻如何发力，最后把月日生克和现实问题串成结论。"
  );
  document.getElementById("judgmentYongshenText").textContent = currentCase.mountingJudgment?.yongshen || "先看这次到底取什么为用神，以及它落在哪一爻。";
  document.getElementById("judgmentYuanshenText").textContent = currentCase.mountingJudgment?.yuanshen || "再看有没有生扶用神的助力。";
  document.getElementById("judgmentJishenText").textContent = currentCase.mountingJudgment?.jishen || "忌神更像直接牵制点，要看它会不会压住结果。";
  document.getElementById("judgmentChoushenText").textContent = currentCase.mountingJudgment?.choushen || "仇神不一定正面冲突，但会消耗节奏和稳定性。";
  document.getElementById("judgmentShiYingText").textContent = [currentCase.structuredJudgment?.shiYing?.summary, currentCase.structuredJudgment?.pairSignals?.summary]
    .filter(Boolean)
    .join(" ");
  document.getElementById("judgmentMovingLineText").textContent = currentCase.structuredJudgment?.movingLines?.summary || "动爻会告诉你这件事最明显的变化点落在哪里。";
  document.getElementById("judgmentTendencyText").textContent = [
    currentCase.structuredJudgment?.tendency?.summary,
    currentCase.structuredJudgment?.caseSignals?.summary,
    currentCase.structuredJudgment?.caseRuleSignals?.summary,
  ]
    .filter(Boolean)
    .join(" ") || "先看用神、世应、动爻与月日关系，再判断这件事眼下偏有利、偏受阻，还是仍在拉扯。";
  document.getElementById("lineText").textContent = currentCase.lineText;
  document.getElementById("classicText").hidden = !classicExpanded;
  document.getElementById("toggleClassicText").textContent = classicExpanded ? "收起卦辞 / 象辞 / 动爻" : "查看卦辞 / 象辞 / 动爻";
  renderParagraphBlock(
    "interpretationText",
    currentCase.interpretation,
    "这次卦象提醒你，先别只盯一个结果名词，而要先看真正主导结果的是哪一层。"
  );
  document.getElementById("actionInput").value = currentCase.action || "";
  document.getElementById("criteriaInput").value = currentCase.criteria || "";
  document.getElementById("recheckInput").value = currentCase.recheckSignal || "";
  document.getElementById("judgmentText").textContent = classicalValue(
    currentCase.classicalText?.judgment,
    `内置经典文本暂未收录「${currentCase.primary}」卦辞，本次解读会优先结合卦象结构与资料库。`
  );
  document.getElementById("imageText").textContent = classicalValue(
    currentCase.classicalText?.image,
    `内置经典文本暂未收录「${currentCase.primary}」象辞。`
  );
  document.getElementById("movingText").textContent = currentCase.classicalText?.movingTexts?.length
    ? currentCase.classicalText.movingTexts.join(" ")
    : currentCase.moving === "无动爻"
      ? "本卦无动爻，可重点参考本卦整体卦意和这次断语。"
      : `动爻为${currentCase.moving}，对应爻辞暂未内置；请结合这次断语和卦象判断继续看。`;
  const safety = currentCase.safety || {
    highRisk: false,
    title: "提醒与边界",
    notice:
      currentCase.safetyNotice || "本解读适合作为自我反思参考，不构成职业、投资、法律或心理咨询建议。重大决定建议结合现实信息和专业意见。",
    bullets: [],
  };
  const safetyCard = document.getElementById("safetyCard");
  const safetyTitle = document.getElementById("safetyTitle");
  const safetyNoticeText = document.getElementById("safetyNoticeText");
  const safetyBulletList = document.getElementById("safetyBulletList");
  if (safetyCard && safetyTitle && safetyNoticeText && safetyBulletList) {
    safetyCard.classList.toggle("high-risk", Boolean(safety.highRisk));
    safetyTitle.textContent = safety.title || "提醒与边界";
    safetyNoticeText.textContent = safety.notice || "本解读适合作为自我反思参考，不构成职业、投资、法律或心理咨询建议。重大决定建议结合现实信息和专业意见。";
    safetyBulletList.innerHTML = (safety.bullets || [])
      .map((item) => `<li>${escapeHTML(item)}</li>`)
      .join("");
    safetyBulletList.hidden = !(safety.bullets || []).length;
  }
  document.getElementById("actionMeta").textContent = formatReviewDueText(currentCase);
  renderHexagramBoard("resultPrimaryHexagram", currentCase.liuyaoMounting?.primary?.rows || []);
  renderHexagramBoard("resultChangedHexagram", currentCase.liuyaoMounting?.changed?.rows || [], {
    changedFrom: currentCase.liuyaoMounting?.primary?.rows || [],
  });
  renderHexagram("previewHexagram", currentCase.lines);
  renderMounting(currentCase.liuyaoMounting);
  activeSourceIndex = -1;
  renderSourceList(currentCase.sources);
  document.getElementById("coachList").innerHTML = currentCase.coaching
    .map(
      (item, index) =>
        `<div class="coach"><strong>${item.title}</strong><p>${item.body}</p><button class="ghost" data-coach-index="${index}">带回继续想</button></div>`
    )
    .join("");
  bindCoachButtons(currentCase);
  renderFollowUpThread(currentCase);
}

function mountingPalaceLabel(mounting) {
  if (!mounting?.primary?.palace) return "待装卦";
  return `${mounting.primary.palace}宫 · ${mounting.primary.position}`;
}

function mountingDayLabel(mounting) {
  if (!mounting?.dayPillar) return "未记录";
  return `${mounting.dayPillar}日 · ${mounting.xunkong?.join("") || "无空" }空`;
}

function renderMounting(mounting) {
  if (!mounting) return;
  document.getElementById("mountingPrimaryTitle").textContent = `本卦装卦 · ${mounting.primary.name}`;
  document.getElementById("mountingPrimaryMeta").textContent = `${mounting.primary.palace}宫 · ${mounting.primary.position}`;
  document.getElementById("mountingChangedTitle").textContent = `变卦装卦 · ${mounting.changed.name}`;
  document.getElementById("mountingChangedMeta").textContent = `${mounting.changed.palace}宫 · ${mounting.changed.position}`;
  document.getElementById("mountingPrimaryRows").innerHTML = renderMountingRows(mounting.primary.rows);
  document.getElementById("mountingChangedRows").innerHTML = renderMountingRows(mounting.changed.rows);
}

function renderMountingRows(rows = []) {
  const header = `<div class="mounting-row mounting-row--head">
    <div class="mounting-cell">爻位</div>
    <div class="mounting-cell">卦象</div>
    <div class="mounting-cell">纳甲</div>
    <div class="mounting-cell">五行</div>
    <div class="mounting-cell">六亲</div>
    <div class="mounting-cell">六神</div>
    <div class="mounting-cell">动变 / 世应</div>
  </div>`;

  const body = rows
    .slice()
    .reverse()
    .map((row) => {
      const marks = [
        row.isShi ? "世" : "",
        row.isYing ? "应" : "",
        row.moving ? "动" : "",
        row.isXunkong ? "空" : "",
      ].filter(Boolean);
      const signals = [
        row.roleTag,
        row.monthState ? `月${row.monthState}` : "",
        row.dayState ? `日${row.dayState}` : "",
        row.monthBroken ? "月破" : "",
        row.hiddenMoving ? "暗动" : "",
        row.dayBroken ? "日破" : "",
        row.transformEffect || "",
        row.advanceRetreat || "",
        row.hiddenSpiritRelation && row.hiddenSpiritRelation !== "伏神" ? row.hiddenSpiritRelation : "",
      ].filter(Boolean);
      const markerText = [...marks, ...signals].join(" · ") || "静";
      const hiddenText = row.hiddenSpirit
        ? `伏神 ${row.hiddenSpirit.label}${row.hiddenSpirit.sixKin}${row.hiddenSpirit.branch}${row.hiddenSpirit.branchElement}${row.hiddenSpirit.isXunkong ? " · 空" : ""}${row.hiddenSpirit.monthState ? ` · 月${row.hiddenSpirit.monthState}` : ""}${row.hiddenSpirit.dayState ? ` · 日${row.hiddenSpirit.dayState}` : ""}`
        : "";
      return `<div class="mounting-row">
        <div class="mounting-cell mounting-cell--label">
          <strong>${row.label}</strong>
        </div>
        <div class="mounting-cell">
          <span class="mounting-line">${row.lineSymbol}</span>
        </div>
        <div class="mounting-cell">
          <span class="mounting-branch">${row.branch || "—"}</span>
        </div>
        <div class="mounting-cell">
          <span class="mounting-element">${row.branchElement || "—"}</span>
        </div>
        <div class="mounting-cell">
          <span class="mounting-kin">${row.sixKin || "—"}</span>
        </div>
        <div class="mounting-cell">
          <span class="mounting-spirit">${row.sixSpirit || "—"}</span>
        </div>
        <div class="mounting-cell mounting-cell--meta">
          <div class="mounting-meta">${markerText}</div>
          ${hiddenText ? `<div class="mounting-meta mounting-meta--hidden">${hiddenText}</div>` : ""}
        </div>
      </div>`;
    })
    .join("");

  return `${header}${body}`;
}

function renderReviewForm(record = currentCase) {
  const review = record?.review || {};
  const reviewAlignment = review.outcomeAlignment || "";
  document.getElementById("actualOutcome").value = review.actualOutcome || "";
  document.getElementById("helpfulPart").value = review.helpfulPart || "";
  document.getElementById("newUnderstanding").value = review.newUnderstanding || "";
  document.getElementById("reviewAlignment").value = reviewAlignment;
  document.getElementById("reviewRecheckSignal").textContent =
    record?.recheckSignal || "如果后续现实发展更接近反向信号，说明这次判断可能要回头重看。";
}

function openReviewPanel(record) {
  currentCase = ensureCaseTracking(record);
  if (canPersistCaseData()) {
    saveJSON(STORAGE_KEYS.current, currentCase);
  }
  renderReviewForm(currentCase);
  switchView("history");
  const reviewPanel = document.getElementById("reviewPanel");
  reviewPanel?.scrollIntoView({ behavior: "smooth", block: "start" });
  document.getElementById("actualOutcome").focus();
  showToast(record.review ? "已定位到这次卦例的复盘记录" : "已打开这次卦例的复盘表单");
}

function bindCoachButtons(record) {
  document.querySelectorAll("[data-coach-index]").forEach((button) => {
    button.addEventListener("click", () => {
      const item = record.coaching[Number(button.dataset.coachIndex)];
      const subject = record.clarifiedQuestion || record.question;
      questionInput.value = `围绕「${subject}」，我想继续想清楚：${item.body}`;
      clearOriginalQuestion();
      scheduleClarification();
      switchView("cast");
      showToast("已把这条追问带回定问区，可以顺着它继续往下想");
    });
  });
}

function ensureFollowUpThread(record) {
  if (!record || typeof record !== "object") return [];
  if (Array.isArray(record.followUpThread) && record.followUpThread.length) {
    return record.followUpThread;
  }
  record.followUpThread = [
    {
      id: `assistant-${record.id || "reading"}-welcome`,
      role: "assistant",
      content: buildReadingFollowUpWelcome(record),
      createdAt: record.createdAt || new Date().toISOString(),
    },
  ];
  return record.followUpThread;
}

function buildFollowUpQuickAsks(record) {
  const question = record?.clarifiedQuestion || record?.question || "";
  const isTimingQuestion = /几月|几月份|什么时候|何时|多久|应期|获批|审批|批复/u.test(question);
  const prompts = isTimingQuestion
    ? [
        "为什么你把时间落在这个月？",
        "哪条动线在定最终时点？",
        "前面的动静为什么不算最终结果？",
      ]
    : [
        "为什么你会这样断？",
        "哪条动线在主导结果？",
        "那我接下来先盯哪一侧？",
      ];
  return prompts;
}

function renderFollowUpThread(record) {
  const threadEl = document.getElementById("followupThread");
  const quickEl = document.getElementById("followupQuickAsks");
  const metaEl = document.getElementById("followupMeta");
  const latestAnswerEl = document.getElementById("followupLatestAnswer");
  const latestMetaEl = document.getElementById("followupLatestMeta");
  if (!threadEl || !quickEl || !metaEl) return;
  const thread = record ? ensureFollowUpThread(record) : [];
  threadEl.innerHTML = "";

  if (!thread.length) {
    const empty = document.createElement("div");
    empty.className = "followup-empty";
    empty.textContent = "你可以直接围绕这条卦继续问细节，我会顺着当前这条卦往下拆，不重新起卦。";
    threadEl.appendChild(empty);
  } else {
    thread.forEach((entry) => {
      const item = document.createElement("div");
      item.className = `followup-message ${entry.role === "user" ? "user" : "assistant"}`;

      const header = document.createElement("div");
      header.className = "followup-message-header";

      const label = document.createElement("strong");
      label.textContent = entry.role === "user" ? "你继续追问" : "顺着这条卦往下看";
      header.appendChild(label);

      const time = document.createElement("span");
      time.textContent = formatFollowUpTime(entry.createdAt);
      header.appendChild(time);

      const body = document.createElement("p");
      body.textContent = entry.content || "";

      item.appendChild(header);
      item.appendChild(body);
      threadEl.appendChild(item);
    });
  }

  quickEl.innerHTML = "";
  buildFollowUpQuickAsks(record).forEach((prompt) => {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "ghost";
    button.dataset.followupPrompt = prompt;
    button.textContent = prompt;
    quickEl.appendChild(button);
  });

  metaEl.textContent = canPersistCaseData()
    ? "追问会跟着这条卦一起保存，方便你回头继续问。"
    : "匿名模式下可以继续追问，但刷新后不会保留这段对话。";

  const latestAssistant = [...thread].reverse().find((entry) => entry.role === "assistant");
  if (latestAnswerEl) {
    latestAnswerEl.textContent = latestAssistant?.content || "你一旦开始追问，最新的回答会固定显示在这里，方便一眼看到我刚刚是怎么顺着这条卦往下讲的。";
    latestAnswerEl.scrollTop = 0;
  }
  if (latestMetaEl) {
    latestMetaEl.textContent = latestAssistant?.createdAt
      ? `最新回答 · ${formatFollowUpTime(latestAssistant.createdAt)}`
      : "顺着当前这条卦继续拆";
  }

  requestAnimationFrame(() => {
    threadEl.scrollTop = threadEl.scrollHeight;
  });
}

function formatFollowUpTime(value) {
  if (!value) return "刚刚";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "刚刚";
  return date.toLocaleTimeString("zh-CN", { hour: "2-digit", minute: "2-digit" });
}

function submitFollowUpQuestion(questionText) {
  const text = String(questionText || "").trim();
  if (!text) {
    showToast("先写下你想继续追问的细节");
    return;
  }
  if (!currentCase) {
    showToast("这条卦还没准备好，先重新打开卦象解读页");
    return;
  }
  if (followUpBusy) {
    showToast("上一条追问我还在整理，稍等一下");
    return;
  }
  followUpBusy = true;

  const thread = ensureFollowUpThread(currentCase);
  thread.push({
    id: `user-${Date.now()}`,
    role: "user",
    content: text,
    createdAt: new Date().toISOString(),
  });

  const reply = buildReadingFollowUpReply({
    record: currentCase,
    question: text,
    thread,
  });

  thread.push({
    id: `assistant-${Date.now()}-${Math.random().toString(16).slice(2, 6)}`,
    role: "assistant",
    content: reply,
    createdAt: new Date().toISOString(),
  });

  currentCase = ensureCaseTracking({ ...currentCase, followUpThread: thread });
  renderFollowUpThread(currentCase);
  persistCurrentCaseState(currentCase, { includeHistory: true });
  const input = document.getElementById("followupInput");
  if (input) {
    input.value = "";
    input.focus();
  }
  followUpBusy = false;
}

function renderHistoryList(items, { localHistory, loading = false, source = "local" } = {}) {
  const target = document.getElementById("historyList");
  if (loading && !items.length) {
    renderHistoryInsights([], localHistory);
    target.innerHTML = '<div class="history-item"><div><h3>正在同步卦例</h3><p>我在从本地服务端刷新历史复盘列表。</p></div><span class="tag">加载中</span></div>';
    return;
  }
  if (!items.length) {
    renderHistoryInsights([], localHistory);
    target.innerHTML = '<div class="history-item"><div><h3>还没有卦例</h3><p>完成一次起卦后会自动保存到这里。</p></div><span class="tag">空</span></div>';
    return;
  }
  renderHistoryInsights(items, localHistory);
  target.innerHTML = items
    .sort(sortHistoryCases)
    .map((item) => {
      const expanded = expandedHistoryIds.has(item.id);
      const localRecord = localHistory.find((entry) => entry.id === item.id);
      const detailRecord = localRecord && hasFullCaseDetail(localRecord) ? localRecord : item;
      return `
        <div class="history-item" data-id="${item.id}">
          <div class="history-main">
            <div class="history-title-row">
              <h3>${item.clarifiedQuestion || item.question}</h3>
              <span class="tag ${statusTagTone(item.status)}">${item.status}</span>
            </div>
            <p class="history-meta">${historyMetaLine(item, source)}</p>
            ${historySignalTags(item) ? `<div class="history-signals">${historySignalTags(item)}</div>` : ""}
            <p class="history-next">${formatReviewDueText(item)}</p>
            <p class="history-trace">${historyClarificationLabel(item)}</p>
            <p class="history-trace">${historyInterpretationLabel(item)}</p>
            ${expanded ? historySummaryMarkup(detailRecord, { loading: historyExpandingId === item.id }) : ""}
          </div>
          <div class="history-actions">
            <button class="ghost" data-expand-case="${item.id}">${expanded ? "收起摘要" : "展开摘要"}</button>
            <button class="ghost" data-open="${item.id}">查看</button>
            <button class="ghost" data-continue-case="${item.id}">继续</button>
          </div>
        </div>`;
    })
    .join("");
  target.querySelectorAll("[data-expand-case]").forEach((button) => {
    button.addEventListener("click", async () => {
      const caseId = button.dataset.expandCase;
      if (expandedHistoryIds.has(caseId)) {
        expandedHistoryIds.delete(caseId);
        renderHistoryList(items, { localHistory, source });
        return;
      }

      expandedHistoryIds.add(caseId);
      const localRecord = localHistory.find((entry) => entry.id === caseId);
      if (hasFullCaseDetail(localRecord)) {
        renderHistoryList(items, { localHistory, source });
        return;
      }

      historyExpandingId = caseId;
      renderHistoryList(items, { localHistory, source });
      const record = await resolveHistoryRecord(caseId, localHistory);
      historyExpandingId = "";
      if (!record) {
        expandedHistoryIds.delete(caseId);
        renderHistoryList(items, { localHistory: trackedHistory(), source });
        showToast("这条卦例详情暂未同步成功，先保留简版列表");
        return;
      }

      const nextLocalHistory = trackedHistory();
      const nextItems = items.map((entry) => (entry.id === caseId ? ensureCaseTracking({ ...entry, ...record }) : entry));
      renderHistoryList(nextItems, { localHistory: nextLocalHistory, source });
    });
  });
  target.querySelectorAll("[data-review-case]").forEach((button) => {
    button.addEventListener("click", async () => {
      const record = await resolveHistoryRecord(button.dataset.reviewCase, localHistory);
      if (!record) {
        showToast("这条卦例详情暂未同步成功，请稍后再试");
        return;
      }
      openReviewPanel(record);
    });
  });
  target.querySelectorAll("[data-open]").forEach((button) => {
    button.addEventListener("click", async () => {
      const record = await resolveHistoryRecord(button.dataset.open, localHistory);
      if (record) {
        renderReading(record);
        switchView("reading");
      } else {
        showToast("这条卦例详情还没同步到本地，请稍后再试");
      }
    });
  });
  target.querySelectorAll("[data-continue-case]").forEach((button) => {
    button.addEventListener("click", async () => {
      const record = await resolveHistoryRecord(button.dataset.continueCase, localHistory);
      if (!record) {
        showToast("这条卦例详情还没同步到本地，请稍后再试");
        return;
      }
      questionInput.value = record.clarifiedQuestion || record.question;
      if (record.originalQuestion) setOriginalQuestion(record.originalQuestion);
      else clearOriginalQuestion();
      renderReading(record);
      scheduleClarification();
      switchView("cast");
      showToast("已把这次卦例带回定问区，方便继续行动或复盘");
    });
  });
}

async function refreshHistory({ preferLocal = false, quiet = false } = {}) {
  if (!isAuthenticatedUser()) {
    renderHistoryList([], { localHistory: [], source: "local" });
    return;
  }
  const requestId = ++historyRequestId;
  const localHistory = trackedHistory();
  const localFiltered = localHistory.filter((item) => matchesHistoryFilter(item, currentHistoryFilter, historyAdvancedFilters));

  if (preferLocal || localFiltered.length) {
    renderHistoryList(localFiltered, { localHistory, source: "local" });
  } else {
    renderHistoryList([], { localHistory, loading: true });
  }

  try {
    const summaries = await fetchCaseSummaries(historyFilterQuery(currentHistoryFilter, historyAdvancedFilters));
    if (requestId !== historyRequestId) return;
    const merged = mergeHistorySummariesWithLocal(summaries, localHistory);
    renderHistoryList(merged, { localHistory, source: "server" });
  } catch {
    if (requestId !== historyRequestId) return;
    renderHistoryList(localFiltered, { localHistory, source: "local" });
    if (!quiet) {
      showToast("历史卦例暂未从服务端刷新，已先显示本地记录");
    }
  }
}

function matchesHistoryFilter(item, filter, advanced = historyAdvancedFilters) {
  if (filter !== "all") {
    if (filter === "待复盘" || filter === "已复盘") {
      if (item.status !== filter) return false;
    } else if (item.type !== filter) {
      return false;
    }
  }

  if (advanced.interpretRoute && item.interpretRoute !== advanced.interpretRoute) {
    return false;
  }

  const hasReview = parseFilterBoolean(advanced.hasReview);
  if (typeof hasReview === "boolean" && Boolean(item.hasReview) !== hasReview) {
    return false;
  }

  const hasAction = parseFilterBoolean(advanced.hasAction);
  if (typeof hasAction === "boolean" && Boolean(item.hasAction) !== hasAction) {
    return false;
  }

  const reviewAlignment = String(advanced.reviewAlignment || "").trim();
  const itemReviewAlignment = String(item.reviewOutcomeAlignment || item.review?.outcomeAlignment || "").trim();
  if (reviewAlignment && itemReviewAlignment !== reviewAlignment) {
    return false;
  }

  return true;
}

function filteredHistoryRecords() {
  return trackedHistory().filter((item) => matchesHistoryFilter(item, currentHistoryFilter, historyAdvancedFilters));
}

function exportHistoryMarkdown() {
  const records = filteredHistoryRecords();
  if (!records.length) {
    showToast("当前筛选下没有可导出的卦例");
    return;
  }

  const markdown = buildHistoryMarkdown(records, { filter: currentHistoryFilter });
  const blob = new Blob([markdown], { type: "text/markdown;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = suggestedMarkdownFilename({ filter: currentHistoryFilter });
  document.body.append(anchor);
  anchor.click();
  anchor.remove();
  URL.revokeObjectURL(url);
  showToast(`已导出 ${records.length} 条卦例 Markdown`);
}

function sortHistoryCases(a, b) {
  const priority = { "待复盘": 0, "行动进行中": 1, "待行动": 2, "已复盘": 3 };
  const priorityDiff = (priority[a.status] ?? 9) - (priority[b.status] ?? 9);
  if (priorityDiff !== 0) return priorityDiff;
  return new Date(b.createdAt) - new Date(a.createdAt);
}

function showRepeatGuard(record) {
  pendingRepeatCase = record;
  const displayedQuestion = record.clarifiedQuestion || record.question;
  document.getElementById("repeatGuardText").textContent =
    `你在 ${new Date(record.createdAt).toLocaleString("zh-CN")} 已经问过相近问题：「${displayedQuestion}」。同一问题短时间内反复起卦，可能会增加焦虑。建议先回到上一次卦象里的行动实验，完成一个现实验证后再复盘。`;
  document.getElementById("repeatGuard").hidden = false;
}

function hideRepeatGuard() {
  pendingRepeatCase = null;
  document.getElementById("repeatGuard").hidden = true;
}

function authAuditEventLabel(eventType = "", outcome = "") {
  const eventMap = {
    register: "注册",
    login: "登录",
    logout: "退出登录",
  };
  const outcomeMap = {
    success: "成功",
    failed: "失败",
    rate_limited: "已锁定",
  };
  const eventLabel = eventMap[eventType] || eventType || "认证";
  const outcomeLabel = outcomeMap[outcome] || outcome || "记录";
  return `${eventLabel} · ${outcomeLabel}`;
}

function authAuditTone(outcome = "") {
  if (outcome === "success") return "green";
  if (outcome === "rate_limited") return "gold";
  if (outcome === "failed") return "rose";
  return "";
}

function formatAuditTime(value) {
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) return "时间未知";
  return parsed.toLocaleString("zh-CN");
}

function renderAuthAuditPanel() {
  const meta = document.getElementById("authAuditMeta");
  const list = document.getElementById("authAuditList");
  const lockedMeta = document.getElementById("authLockedMeta");
  const lockedList = document.getElementById("authLockedList");
  const securityTitle = document.getElementById("authSecurityTitle");
  const securityBody = document.getElementById("authSecurityBody");
  if (!meta || !list || !lockedMeta || !lockedList || !securityTitle || !securityBody) return;

  if (!isAdminUser()) {
    meta.textContent = "登录审计只对管理员开放。";
    list.innerHTML = "";
    lockedMeta.textContent = "锁定用户名清单只对管理员开放。";
    lockedList.innerHTML = "";
    securityTitle.textContent = "仅管理员可查看";
    securityBody.textContent = "登录保护状态查询只对管理员开放。";
    return;
  }

  const auditFilter = String(document.getElementById("authAuditUsername")?.value || "").trim();

  meta.textContent = currentAuthAuditItems.length
    ? `${auditFilter ? `用户名 ${auditFilter} 的` : "最近"} ${currentAuthAuditItems.length} 条认证事件已经同步，可用来排查登录失败、锁定和退出记录。`
    : auditFilter
      ? `用户名 ${auditFilter} 目前还没有命中的认证事件。`
      : "最近还没有认证事件，等有人注册、登录、输错密码或退出后，这里就会开始出现记录。";

  list.innerHTML = currentAuthAuditItems.length
    ? currentAuthAuditItems
        .map((item) => {
          const actor = item.displayName || item.username || "匿名会话";
          return `<div class="auth-audit-item">
            <div class="auth-audit-head">
              <strong>${escapeHTML(authAuditEventLabel(item.eventType, item.outcome))}</strong>
              <span class="tag ${authAuditTone(item.outcome)}">${escapeHTML(item.role || "anonymous")}</span>
            </div>
            <div class="auth-audit-meta">${escapeHTML(`${actor} · ${formatAuditTime(item.createdAt)}`)}</div>
            <p class="auth-audit-detail">${escapeHTML(item.detail || "无额外说明")}</p>
          </div>`;
        })
        .join("")
    : '<div class="source"><strong>还没有审计记录</strong><p>这说明最近没有新的注册、登录或退出动作，或者服务器刚刚重启。</p></div>';

  lockedMeta.textContent = currentLockedLoginItems.length
    ? `当前共有 ${currentLockedLoginItems.length} 个用户名处于临时锁定中。`
    : "当前没有用户名处于临时锁定中。";
  lockedList.innerHTML = currentLockedLoginItems.length
    ? currentLockedLoginItems
        .map((item) => `<div class="auth-audit-item">
          <div class="auth-audit-head">
            <strong>${escapeHTML(item.attemptKey || "未知用户名")}</strong>
            <span class="tag gold">锁定中</span>
          </div>
          <div class="auth-audit-meta">失败 ${item.failedCount || 0} 次 · 锁定到 ${formatAuditTime(item.lockedUntil)}</div>
          <p class="auth-audit-detail">失败窗口起点：${escapeHTML(item.firstFailedAt ? formatAuditTime(item.firstFailedAt) : "时间未知")}</p>
        </div>`)
        .join("")
    : '<div class="source"><strong>当前没有锁定用户</strong><p>说明最近没有触发登录失败保护，或者锁定窗口已经过期。</p></div>';

  if (!currentAuthSecurityLookup) {
    securityTitle.textContent = "还没有查询用户名";
    securityBody.textContent = "输入用户名后，这里会显示最近失败次数、失败窗口和是否处于临时锁定中。";
  }
}

function renderAuthSecurityLookup(item, username) {
  const title = document.getElementById("authSecurityTitle");
  const body = document.getElementById("authSecurityBody");
  if (!title || !body) return;

  currentAuthSecurityLookup = username;
  if (!item) {
    title.textContent = `${username} 当前没有失败记录`;
    body.textContent = "这个用户名最近没有累计失败次数，也没有临时锁定，说明登录保护目前没有在这条用户名上触发。";
    return;
  }

  const lockedText = item.lockedUntil ? `当前锁定到 ${formatAuditTime(item.lockedUntil)}` : "当前未锁定";
  const firstFailedAt = item.firstFailedAt ? formatAuditTime(item.firstFailedAt) : "时间未知";
  title.textContent = `${username} 的登录保护状态`;
  body.textContent = `最近失败 ${item.failedCount || 0} 次，失败窗口起点是 ${firstFailedAt}，${lockedText}。`;
}

async function refreshAuthAuditPanel({ quiet = false } = {}) {
  renderAuthAuditPanel();
  if (!isAdminUser()) return;

  const requestId = ++authAuditRequestId;
  document.getElementById("authAuditMeta").textContent = "正在同步最近的认证事件。";
  document.getElementById("authLockedMeta").textContent = "正在读取当前被锁定的用户名。";
  try {
    const username = String(document.getElementById("authAuditUsername")?.value || "").trim();
    const [items, lockedItems] = await Promise.all([
      fetchAuthAudit(12, { username }),
      fetchLockedLoginSecurity(12),
    ]);
    if (requestId !== authAuditRequestId) return;
    currentAuthAuditItems = items;
    currentLockedLoginItems = lockedItems;
    renderAuthAuditPanel();
  } catch (error) {
    if (requestId !== authAuditRequestId) return;
    currentAuthAuditItems = [];
    currentLockedLoginItems = [];
    renderAuthAuditPanel();
    if (!quiet) {
      showToast(error.message || "登录审计暂时没同步成功");
    }
  }
}

async function lookupAuthSecurity(username, { quiet = false } = {}) {
  const normalizedUsername = String(username || "").trim();
  if (!normalizedUsername) {
    showToast("先输入要查询的用户名");
    return;
  }
  if (!isAdminUser()) {
    showToast("登录保护状态只对管理员开放");
    return;
  }

  const title = document.getElementById("authSecurityTitle");
  const body = document.getElementById("authSecurityBody");
  title.textContent = `正在查询 ${normalizedUsername}`;
  body.textContent = "我在读取这条用户名最近的失败次数和锁定状态。";

  try {
    const item = await fetchLoginSecurity(normalizedUsername);
    renderAuthSecurityLookup(item, normalizedUsername);
  } catch (error) {
    renderAuthSecurityLookup(null, normalizedUsername);
    if (!quiet) {
      showToast(error.message || "登录保护状态暂时没同步成功");
    }
  }
}

async function renderLibrary() {
  const library = loadJSON(STORAGE_KEYS.library, []);
  const status = await loadLibraryStatus();
  const localDocs = library.map((file) => decorateLocalLibraryRecord(file));

  document.getElementById("docCount").textContent = status.totalDocuments + library.length;
  document.getElementById("chunkCount").textContent = (status.totalChunks + library.reduce((sum, file) => sum + file.chunks, 0)).toLocaleString("zh-CN");
  document.getElementById("readyRate").textContent = `${status.readyRate}%`;

  const allDocs = [...status.documents, ...localDocs];
  const statusFilteredDocs = filterLibraryRecords(allDocs, currentLibraryStatusFilter);
  const filteredDocs = filterLibraryRecordsByMatchedFilenames(
    statusFilteredDocs,
    currentLibraryMatchedFilenames,
    libraryMatchFilterEnabled
  );
  syncLibraryStatusFilterControls(allDocs.length, filteredDocs.length);
  renderLibrarySearchMatchToggle();
  const docs = filteredDocs.slice(0, 18);
  document.getElementById("fileList").innerHTML = docs.length
    ? docs
        .map((file) => {
          const ready = file.status === "可检索" || file.status === "可用" || file.status === "本地模拟可用";
          const focused = pendingLibraryJump?.filename && pendingLibraryJump.filename === file.name;
          const statusTone = file.tagTone || (ready ? "green" : "gold");
          const detail = file.detail || file.status;
          const matchedTerms = currentLibraryMatchedTermsByFilename[file.name] || [];
          return `<div class="file-item${focused ? " focus" : ""}"><div><strong>${file.name}</strong><p>${file.category || file.type} · ${detail} · ${file.chunks || 0} 个片段 · ${(file.characters || 0).toLocaleString("zh-CN")} 字</p>${matchedTerms.length ? `<div class="file-match-row"><span class="screen-note">命中词</span><div class="file-match-tags">${matchedTerms.slice(0, 4).map((term) => `<button class="tag blue clickable-tag" type="button" data-library-term="${escapeHTML(term)}">${escapeHTML(term)}</button>`).join("")}</div></div>` : ""}</div><div class="file-tags"><span class="tag ${statusTone}">${file.status}</span>${file.secondaryTag ? `<span class="tag">${file.secondaryTag}</span>` : ""}</div></div>`;
        })
        .join("")
    : `<div class="file-item"><div><strong>${currentLibraryStatusFilter === "all" ? "暂无资料状态" : "这个筛选下还没有资料"}</strong><p>${
      currentLibraryStatusFilter === "all"
        ? "请先运行 scan/extract/chunk 命令。"
        : "可以切回“全部”查看，或先上传一批新资料。"
    }</p></div><span class="tag">空</span></div>`;

}

async function renderAuthAdminView() {
  renderAuthAuditPanel();
  if (isAdminUser()) {
    void refreshAuthAuditPanel({ quiet: true });
  }
}

function formatAdminOpsDuration(durationMs = 0) {
  const safeMs = Math.max(0, Number(durationMs) || 0);
  const totalSeconds = Math.floor(safeMs / 1000);
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;
  if (hours > 0) return `${hours} 小时 ${minutes} 分`;
  if (minutes > 0) return `${minutes} 分 ${seconds} 秒`;
  return `${seconds} 秒`;
}

function formatAdminOpsBytes(size = 0) {
  const safeSize = Math.max(0, Number(size) || 0);
  if (safeSize >= 1024 * 1024) return `${(safeSize / (1024 * 1024)).toFixed(2)} MB`;
  if (safeSize >= 1024) return `${(safeSize / 1024).toFixed(1)} KB`;
  return `${safeSize} B`;
}

function renderAdminOpsPanel() {
  const meta = document.getElementById("adminOpsMeta");
  const grid = document.getElementById("adminOpsGrid");
  const errorTitle = document.getElementById("adminOpsErrorTitle");
  const errorBody = document.getElementById("adminOpsErrorBody");
  const backupTitle = document.getElementById("adminBackupTitle");
  const backupBody = document.getElementById("adminBackupBody");
  const backupsMeta = document.getElementById("adminBackupsMeta");
  const backupsList = document.getElementById("adminBackupsList");
  const errorLogsMeta = document.getElementById("adminErrorLogsMeta");
  const errorLogsList = document.getElementById("adminErrorLogsList");
  if (!meta || !grid || !errorTitle || !errorBody || !backupTitle || !backupBody || !backupsMeta || !backupsList || !errorLogsMeta || !errorLogsList) return;

  if (!isAdminUser()) {
    meta.textContent = "运行状态只对管理员开放。";
    grid.innerHTML = "";
    errorTitle.textContent = "仅管理员可查看";
    errorBody.textContent = "这里会显示运行概览和最近错误记录。";
    backupTitle.textContent = "仅管理员可创建备份";
    backupBody.textContent = "登录为管理员后，这里可以直接创建运行时数据库备份。";
    backupsMeta.textContent = "最近备份清单只对管理员开放。";
    backupsList.innerHTML = "";
    errorLogsMeta.textContent = "最近错误日志只对管理员开放。";
    errorLogsList.innerHTML = "";
    return;
  }

  const snapshot = currentAdminOpsSnapshot;
  if (!snapshot) {
    meta.textContent = "还没有同步运行状态，点“刷新状态”后这里会显示当前服务概览。";
    grid.innerHTML = "";
  } else {
    const server = snapshot.server || {};
    const operations = snapshot.operations || {};
    const counts = operations.counts || {};
    const database = operations.database || {};
    const provider = snapshot.provider || {};
    meta.textContent = `最近一次同步：${formatAuditTime(new Date().toISOString())}。当前服务已运行 ${formatAdminOpsDuration(server.uptimeMs || 0)}，模型出口是 ${provider.provider || "unknown"} / ${provider.model || "unknown"}。`;
    const metrics = [
      {
        label: "请求总量",
        value: (server.requests?.total || 0).toLocaleString("zh-CN"),
        detail: `状态码分布：${Object.entries(server.requests?.byStatus || {}).map(([status, count]) => `${status} × ${count}`).join("，") || "暂无请求"}`,
      },
      {
        label: "错误数",
        value: (server.errors?.total || 0).toLocaleString("zh-CN"),
        detail: server.errors?.last ? `最近一次错误：${server.errors.last.pathname} · ${server.errors.last.status}` : "最近还没有错误记录",
      },
      {
        label: "运行库大小",
        value: formatAdminOpsBytes(database.sizeBytes || 0),
        detail: database.path ? `数据库：${database.path}` : "运行时数据库路径暂不可用",
      },
      {
        label: "账户与案例",
        value: `${counts.users || 0} 用户 / ${counts.cases || 0} 卦例`,
        detail: `会话 ${counts.sessions || 0} · 审计 ${counts.authAuditLogs || 0} · 锁定用户 ${counts.lockedUsers || 0}`,
      },
    ];
    grid.innerHTML = metrics
      .map(
        (item) => `<div class="history-insight-card admin-ops-metric"><strong>${escapeHTML(item.label)}</strong><p>${escapeHTML(item.value)}</p><span>${escapeHTML(item.detail)}</span></div>`
      )
      .join("");
  }

  const lastError = currentAdminOpsSnapshot?.server?.errors?.last || null;
  if (!lastError) {
    errorTitle.textContent = "最近还没有错误记录";
    errorBody.textContent = "等服务出现异常后，这里会显示最近一次错误的时间、路径、状态码和摘要。";
  } else {
    errorTitle.textContent = `${formatAuditTime(lastError.at)} · ${lastError.status}`;
    errorBody.textContent = `${lastError.method} ${lastError.pathname} · ${lastError.message || "无额外错误说明"}`;
  }

  if (!currentAdminBackup) {
    backupTitle.textContent = "还没有创建运行时备份";
    backupBody.textContent = "点击上面的按钮后，这里会显示最新备份的时间、文件路径和大小。";
  } else {
    backupTitle.textContent = `${formatAuditTime(currentAdminBackup.createdAt)} · ${formatAdminOpsBytes(currentAdminBackup.sizeBytes || 0)}`;
    backupBody.textContent = `${currentAdminBackup.backupFile}（元数据：${currentAdminBackup.metadataFile || "未生成"}）`;
  }

  backupsMeta.textContent = currentAdminBackups.length
    ? `当前共保留 ${currentAdminBackups.length} 份运行时备份，默认按最新时间倒序显示。`
    : "当前还没有运行时备份，先创建一份快照更稳。";
  backupsList.innerHTML = currentAdminBackups.length
    ? currentAdminBackups
        .map(
          (item) => `<div class="auth-audit-item">
            <div class="auth-audit-head">
              <strong>${escapeHTML(formatAuditTime(item.createdAt || ""))}</strong>
              <span class="tag ${item.broken ? "rose" : "green"}">${item.broken ? "元数据损坏" : formatAdminOpsBytes(item.sizeBytes || 0)}</span>
            </div>
            <div class="auth-audit-meta">${escapeHTML(item.backupFile || "备份文件路径未知")}</div>
            <p class="auth-audit-detail">${escapeHTML(item.metadataFile ? `元数据：${item.metadataFile}` : "没有找到元数据文件")}</p>
          </div>`
        )
        .join("")
    : '<div class="source"><strong>还没有备份记录</strong><p>创建第一份运行时备份后，这里会自动列出最近的快照。</p></div>';

  errorLogsMeta.textContent = currentAdminErrorLogs.length
    ? `这里保留最近 ${currentAdminErrorLogs.length} 条落盘错误日志，方便服务重启后继续排查。`
    : "当前还没有落盘错误日志，服务一旦出现异常，这里会开始积累记录。";
  errorLogsList.innerHTML = currentAdminErrorLogs.length
    ? currentAdminErrorLogs
        .map(
          (item) => `<div class="auth-audit-item">
            <div class="auth-audit-head">
              <strong>${escapeHTML(formatAuditTime(item.at || ""))}</strong>
              <span class="tag rose">${escapeHTML(String(item.status || 500))}</span>
            </div>
            <div class="auth-audit-meta">${escapeHTML(`${item.method || "GET"} ${item.pathname || "/"}`)}</div>
            <p class="auth-audit-detail">${escapeHTML(item.message || "无额外错误说明")}</p>
          </div>`
        )
        .join("")
    : '<div class="source"><strong>还没有错误日志</strong><p>这说明最近没有触发会落盘的服务异常，或者日志文件刚刚清空。</p></div>';
}

async function refreshAdminOpsView({ quiet = false } = {}) {
  renderAdminOpsPanel();
  if (!isAdminUser()) return;

  const requestId = ++adminOpsRequestId;
  const meta = document.getElementById("adminOpsMeta");
  const backupsMeta = document.getElementById("adminBackupsMeta");
  const errorLogsMeta = document.getElementById("adminErrorLogsMeta");
  if (meta) meta.textContent = "正在同步服务运行概览和数据库状态。";
  if (backupsMeta) backupsMeta.textContent = "正在读取最近的运行时备份清单。";
  if (errorLogsMeta) errorLogsMeta.textContent = "正在读取最近的落盘错误日志。";
  try {
    const [snapshot, backups, errorLogs] = await Promise.all([fetchAdminOps(), fetchAdminBackups(), fetchAdminErrorLogs(12)]);
    if (requestId !== adminOpsRequestId) return;
    currentAdminOpsSnapshot = snapshot;
    currentAdminBackups = backups;
    currentAdminErrorLogs = errorLogs;
    if (!currentAdminBackup && backups.length) {
      currentAdminBackup = backups[0];
    }
    renderAdminOpsPanel();
  } catch (error) {
    if (requestId !== adminOpsRequestId) return;
    currentAdminOpsSnapshot = null;
    currentAdminBackups = [];
    currentAdminErrorLogs = [];
    renderAdminOpsPanel();
    if (!quiet) {
      showToast(error.message || "运行状态暂时没同步成功");
    }
  }
}

async function runAdminBackup() {
  if (!isAdminUser()) {
    showToast("运行时备份只对管理员开放");
    return;
  }

  const backupTitle = document.getElementById("adminBackupTitle");
  const backupBody = document.getElementById("adminBackupBody");
  if (backupTitle && backupBody) {
    backupTitle.textContent = "正在创建运行时备份";
    backupBody.textContent = "我在复制当前 SQLite 运行库，稍后会把最新快照路径写到这里。";
  }

  try {
    currentAdminBackup = await createAdminBackup();
    currentAdminBackups = await fetchAdminBackups();
    renderAdminOpsPanel();
    void refreshAdminOpsView({ quiet: true });
    showToast("已创建运行时备份");
  } catch (error) {
    currentAdminBackup = null;
    renderAdminOpsPanel();
    showToast(error.message || "运行时备份暂时没创建成功");
  }
}

async function pruneAdminBackupInventory() {
  if (!isAdminUser()) {
    showToast("旧备份清理只对管理员开放");
    return;
  }

  const backupsMeta = document.getElementById("adminBackupsMeta");
  if (backupsMeta) {
    backupsMeta.textContent = "正在按默认保留策略清理旧备份。";
  }

  try {
    const result = await pruneAdminBackups({ keepLatest: 10, maxAgeDays: 30 });
    currentAdminBackups = await fetchAdminBackups();
    renderAdminOpsPanel();
    showToast(`已清理 ${result?.removed?.length || 0} 份旧备份`);
  } catch (error) {
    renderAdminOpsPanel();
    showToast(error.message || "旧备份暂时没清理成功");
  }
}

async function renderAdminOpsView() {
  renderAdminOpsPanel();
  if (isAdminUser()) {
    void refreshAdminOpsView({ quiet: true });
  }
}

function renderLibraryImportFeedback() {
  const summary = summarizeLibraryImport(libraryImportState);
  const title = document.getElementById("importFeedbackTitle");
  const tone = document.getElementById("importFeedbackTone");
  const body = document.getElementById("importFeedbackBody");
  const selection = document.getElementById("importSelectionSummary");
  const list = document.getElementById("importFeedbackList");

  title.textContent = summary.title;
  body.textContent = summary.body;
  tone.textContent = summary.tone === "success" ? "已导入" : summary.tone === "warning" ? "需处理" : summary.tone === "mixed" ? "部分完成" : "未开始";
  tone.className = `tag ${summary.tone === "success" ? "green" : summary.tone === "warning" ? "gold" : summary.tone === "mixed" ? "blue" : ""}`.trim();

  if (!libraryImportState.total) {
    selection.textContent = "还没有选择文件。";
    list.hidden = true;
    list.innerHTML = "";
    return;
  }

  selection.textContent = `本次选择 ${libraryImportState.total} 份文件，可导入 ${libraryImportState.accepted.length} 份，需要处理 ${libraryImportState.rejected.length} 份。`;
  const entries = [
    ...libraryImportState.accepted.map((item) => `<div class="import-item success"><strong>${item.name}</strong><p>${item.type} · 预计 ${item.chunks} 个片段</p></div>`),
    ...libraryImportState.rejected.map((item) => `<div class="import-item warning"><strong>${item.name}</strong><p>${item.reason}</p></div>`),
  ];
  list.hidden = !entries.length;
  list.innerHTML = entries.join("");
}

async function runLibrarySearch(query = document.getElementById("librarySearch").value.trim(), { quiet = false } = {}) {
  if (!query) {
    if (!quiet) {
      showToast("请输入检索词");
    }
    return;
  }
  currentLibrarySearchQuery = query;
  persistUiPreferences({ librarySearchQuery: currentLibrarySearchQuery });
  const results = await searchLocalSources(query, 5);
  currentLibraryMatchedFilenames = collectMatchedFilenames(results);
  currentLibraryMatchedTermsByFilename = collectMatchedTermsByFilename(results);
  libraryMatchFilterEnabled = currentLibraryMatchedFilenames.length > 0;
  document.getElementById("librarySearch").value = query;
  document.getElementById("librarySearchResults").innerHTML = results.length
    ? results
        .map(
          (source) =>
            `<div class="source"><div class="source-header"><strong>${source.title}</strong>${source.score ? `<span class="tag green">score ${source.score}</span>` : ""}</div>${source.matchedTerms?.length ? `<div class="source-match">${source.matchedTerms.map((term) => `<button class="tag clickable-tag" type="button" data-library-term="${escapeHTML(term)}">${escapeHTML(term)}</button>`).join("")}</div>` : ""}<p>${highlightTerms(source.body, source.matchedTerms)}</p></div>`
        )
        .join("")
    : '<div class="source"><strong>没有命中</strong><p>可以换一个关键词，例如“用神 动爻”“世应 官鬼”。</p></div>';
  await renderLibrary();
  if (!quiet) {
    showToast(results.length ? `命中 ${results.length} 条资料` : "没有命中资料");
  }
}

async function performLibrarySearch(query, { quiet = false, trailMode = "replace", trailIndex = -1 } = {}) {
  const normalizedQuery = String(query || "").trim();
  if (!normalizedQuery) {
    if (!quiet) {
      showToast("请输入检索词");
    }
    return;
  }

  if (trailMode === "append") {
    const nextTrail = currentLibrarySearchTrail.slice();
    if (nextTrail[nextTrail.length - 1] !== normalizedQuery) {
      nextTrail.push(normalizedQuery);
    }
    setLibrarySearchTrail(nextTrail);
  } else if (trailMode === "restore" && trailIndex >= 0) {
    setLibrarySearchTrail(currentLibrarySearchTrail.slice(0, trailIndex + 1));
  } else {
    setLibrarySearchTrail([normalizedQuery]);
  }

  renderLibrarySearchTrail();
  await runLibrarySearch(normalizedQuery, { quiet });
}

function clearLibrarySearch({ quiet = false } = {}) {
  currentLibrarySearchQuery = "";
  setLibrarySearchTrail([], { persist: false });
  currentLibraryMatchedFilenames = [];
  currentLibraryMatchedTermsByFilename = {};
  libraryMatchFilterEnabled = false;
  renderLibrarySearchTrail();
  persistUiPreferences({
    librarySearchQuery: currentLibrarySearchQuery,
    librarySearchTrail: currentLibrarySearchTrail,
  });
  document.getElementById("librarySearch").value = "";
  document.getElementById("librarySearchResults").innerHTML = "";
  void renderLibrary();
  if (!quiet) {
    showToast("已清空资料库检索");
  }
}

async function openSourceInLibrary(source) {
  currentLibraryStatusFilter = "all";
  currentLibrarySearchQuery = libraryQueryForSource(source);
  setLibrarySearchTrail([currentLibrarySearchQuery], { persist: false });
  persistUiPreferences({
    libraryStatusFilter: currentLibraryStatusFilter,
    librarySearchQuery: currentLibrarySearchQuery,
    librarySearchTrail: currentLibrarySearchTrail,
  });
  pendingLibraryJump = {
    filename: source.filename || "",
    query: currentLibrarySearchQuery,
  };
  switchView("library");
  await renderLibrary();
  if (pendingLibraryJump.query) {
    await runLibrarySearch(pendingLibraryJump.query, { quiet: true });
  }
  showToast(source.filename ? `已定位到资料库中的 ${source.filename}` : "已带你查看相关资料来源");
}

navButtons.forEach((button) => {
  button.addEventListener("click", () => switchView(button.dataset.view));
});

document.addEventListener("click", (event) => {
  const navButton = closestFromEventTarget(event, ".nav button[data-view]");
  if (!navButton) return;
  event.preventDefault();
  switchView(navButton.dataset.view);
});

document.querySelectorAll("#typeChips .chip").forEach((chip) => {
  chip.addEventListener("click", () => {
    const group = chip.parentElement.querySelectorAll(".chip");
    group.forEach((item) => item.classList.remove("selected"));
    chip.classList.add("selected");
    scheduleClarification();
    hideRepeatGuard();
  });
});

document.querySelectorAll("#historyFilters .chip").forEach((chip) => {
  chip.addEventListener("click", () => {
    currentHistoryFilter = chip.dataset.historyFilter || "all";
    persistHistoryFilterState();
    syncHistoryFilterControls();
    void refreshHistory({ quiet: true });
  });
});

document.querySelectorAll("#libraryStatusFilters .chip").forEach((chip) => {
  chip.addEventListener("click", async () => {
    currentLibraryStatusFilter = normalizeLibraryStatusFilter(chip.dataset.libraryFilter || "all");
    persistUiPreferences({ libraryStatusFilter: currentLibraryStatusFilter });
    await renderLibrary();
  });
});

[
  ["historyRouteFilter", "interpretRoute"],
  ["historyActionFilter", "hasAction"],
  ["historyReviewFilter", "hasReview"],
  ["historyReviewAlignmentFilter", "reviewAlignment"],
].forEach(([id, key]) => {
  const target = document.getElementById(id);
  if (!target) return;
  target.addEventListener("change", (event) => {
    historyAdvancedFilters = {
      ...historyAdvancedFilters,
      [key]: event.target.value,
    };
    persistHistoryFilterState();
    void refreshHistory({ quiet: true });
  });
});

document.getElementById("exportMarkdown").addEventListener("click", exportHistoryMarkdown);

questionInput.addEventListener("input", () => {
  if (!questionInput.value.trim()) {
    clearOriginalQuestion();
  } else {
    updateQuestionTrace();
  }
  scheduleClarification();
});
questionInput.addEventListener("input", hideRepeatGuard);

document.getElementById("clarifyBox").addEventListener("click", (event) => {
  const option = closestFromEventTarget(event, "[data-clarify-option]");
  if (!option) return;
  const current = effectiveQuestion();
  if (current && current !== option.dataset.clarifyOption) {
    setOriginalQuestion(getOriginalQuestion() || current);
  }
  questionInput.value = option.dataset.clarifyOption;
  updateQuestionTrace();
  scheduleClarification();
  showToast("已将澄清后的问题写入定问");
});

document.getElementById("restoreOriginalQuestion").addEventListener("click", () => {
  const original = getOriginalQuestion();
  if (!original) return;
  questionInput.value = original;
  clearOriginalQuestion();
  scheduleClarification();
  showToast("已回到原始问题");
});

const autoMode = document.getElementById("autoMode");
const manualMode = document.getElementById("manualMode");
const manualLines = document.getElementById("manualLines");
const localProvider = document.getElementById("localProvider");
const remoteProvider = document.getElementById("remoteProvider");
const shakeButton = document.getElementById("shakeButton");
let castInFlight = false;

function setCastMode(mode) {
  const isManual = mode === "manual";
  autoMode.classList.toggle("active", !isManual);
  manualMode.classList.toggle("active", isManual);
  manualLines.hidden = !isManual;
}

autoMode.addEventListener("click", () => setCastMode("auto"));

manualMode.addEventListener("click", () => setCastMode("manual"));

localProvider.addEventListener("click", () => {
  currentProvider = LLM_PROVIDER.localRules;
  persistUiPreferences({ providerMode: currentProvider });
  localProvider.classList.add("active");
  remoteProvider.classList.remove("active");
  clarifyRemoteFailed = false;
  showToast("已切换为本地规则解读");
  resetDiagnosticsForProvider(currentProvider);
  renderApiStatus();
  scheduleClarification();
});

remoteProvider.addEventListener("click", () => {
  currentProvider = LLM_PROVIDER.remoteApi;
  persistUiPreferences({ providerMode: currentProvider });
  remoteProvider.classList.add("active");
  localProvider.classList.remove("active");
  clarifyRemoteFailed = false;
  showToast("已切换为远程 API 解读");
  resetDiagnosticsForProvider(currentProvider);
  renderApiStatus();
  scheduleClarification();
});

document.getElementById("remoteModelSelect").addEventListener("change", (event) => {
  selectedRemoteModel = event.target.value;
  saveJSON(STORAGE_KEYS.remoteModel, selectedRemoteModel);
  renderRemoteModelField();
  syncBenchmarkDiagnostic();
  renderApiStatus();
  showToast(`远程模型已切换为 ${selectedRemoteModel}`);
  scheduleClarification();
});

document.getElementById("toggleClassicText").addEventListener("click", () => {
  classicExpanded = !classicExpanded;
  document.getElementById("classicText").hidden = !classicExpanded;
  document.getElementById("toggleClassicText").textContent = classicExpanded ? "收起卦辞 / 象辞 / 动爻" : "查看卦辞 / 象辞 / 动爻";
});

document.getElementById("sendFollowup").addEventListener("click", () => {
  submitFollowUpQuestion(document.getElementById("followupInput").value);
});

document.getElementById("followupInput").addEventListener("keydown", (event) => {
  if (event.key !== "Enter" || event.shiftKey) return;
  event.preventDefault();
  submitFollowUpQuestion(event.currentTarget.value);
});

document.getElementById("followupQuickAsks").addEventListener("click", (event) => {
  const button = closestFromEventTarget(event, "[data-followup-prompt]");
  if (!button) return;
  const prompt = button.dataset.followupPrompt || "";
  const input = document.getElementById("followupInput");
  if (input) {
    input.value = prompt;
  }
  submitFollowUpQuestion(prompt);
});

document.getElementById("toReading").addEventListener("click", () => {
  renderReading(currentCase);
  switchView("reading");
});

document.getElementById("openRepeatCase").addEventListener("click", () => {
  if (!pendingRepeatCase) return;
  renderReading(pendingRepeatCase);
  switchView("reading");
});

document.getElementById("continueRepeatCast").addEventListener("click", () => performCast({ allowRepeat: true }));

shakeButton.addEventListener("click", () => performCast());

function setCastBusyState(isBusy) {
  castInFlight = isBusy;
  shakeButton.disabled = isBusy;
  shakeButton.setAttribute("aria-busy", isBusy ? "true" : "false");
  shakeButton.innerHTML = isBusy
    ? `
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
        <path d="M12 2v20M5 12h14" />
      </svg>
      正在起卦...
    `
    : `
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
        <path d="M12 2v20M5 12h14" />
      </svg>
      开始摇卦
    `;
}

async function performCast({ allowRepeat = false } = {}) {
  if (castInFlight) {
    showToast("这次起卦还没完成，稍等一下");
    return;
  }

  const question = effectiveQuestion();
  if (!question) {
    showToast("请先写下你想问的问题");
    return;
  }
  const originalQuestion = getOriginalQuestion().trim();
  const clarifiedQuestion = question;
  const sourceCount = loadJSON(STORAGE_KEYS.library, []).length;
  const type = selectedType();
  const recentSimilarCase = findRecentSimilarCase({ question, type, history: loadJSON(STORAGE_KEYS.history, []) });
  if (recentSimilarCase && !allowRepeat) {
    showRepeatGuard(recentSimilarCase);
    showToast("检测到近期相似卦例，建议先复盘上一次");
    return;
  }
  hideRepeatGuard();
  const lines = manualLines.hidden ? castLines() : manualValues();
  if (!lines) {
    showToast("请先完整选择初爻到上爻");
    return;
  }

  let retrievedSources = [];
  let record;
  let payload;
  setCastBusyState(true);
  try {
    showToast("正在检索本地资料...");
    retrievedSources = await retrieveSourcesForCast({ question, type, lines, strategy: DEFAULT_RETRIEVAL_STRATEGY });
    payload = buildInterpretPayload({
      question,
      originalQuestion,
      clarifiedQuestion,
      type,
      lines,
      sourceCount,
      retrievedSources,
    });
    try {
      if (currentProvider === LLM_PROVIDER.remoteApi) {
        diagnostics.interpret = { route: "remote", status: "loading", detail: "正在请求远程模型生成卦象解读" };
        renderDiagnostics();
      }
      record = await interpretWithProvider({ provider: currentProvider, payload, remoteModel: selectedRemoteModel });
      record = attachInterpretationMeta(record, currentProvider === LLM_PROVIDER.remoteApi
        ? {
            route: "remote",
            provider: record._remoteMeta?.provider || diagnostics.health.provider || "remote-api",
            model: record._remoteMeta?.model || selectedRemoteModel,
            attemptModel: selectedRemoteModel,
            retrievalStrategy: payload.retrievalStrategy || DEFAULT_RETRIEVAL_STRATEGY,
            retrievalProfile: payload.retrievalProfile || "",
            handbookGuided: true,
          }
        : {
            route: "local",
            provider: LLM_PROVIDER.localRules,
            retrievalStrategy: payload.retrievalStrategy || DEFAULT_RETRIEVAL_STRATEGY,
            retrievalProfile: payload.retrievalProfile || "",
            handbookGuided: true,
          });
      diagnostics.interpret = currentProvider === LLM_PROVIDER.remoteApi
        ? { route: "remote", status: "ready", detail: `这次卦象解读来自远程模型 ${selectedRemoteModel}` }
        : { route: "local", status: "ready", detail: "这次卦象解读来自本地规则" };
    } catch (error) {
      if (currentProvider !== LLM_PROVIDER.remoteApi) {
        throw error;
      }
      showToast(`远程 API 不可用，已回退本地规则：${error.message}`);
      record = await interpretWithProvider({ provider: LLM_PROVIDER.localRules, payload });
      record = attachInterpretationMeta(record, {
        route: "fallback",
        provider: LLM_PROVIDER.localRules,
        attemptModel: selectedRemoteModel,
        retrievalStrategy: payload.retrievalStrategy || DEFAULT_RETRIEVAL_STRATEGY,
        retrievalProfile: payload.retrievalProfile || "",
        handbookGuided: true,
      });
      diagnostics.interpret = { route: "local", status: "fallback", detail: `远程解读失败，已回退本地规则：${error.message}` };
    }
  } catch (error) {
    console.error("performCast failed", error);
    diagnostics.interpret = {
      route: "local",
      status: "error",
      detail: `起卦流程中断：${error?.message || "未知错误"}`,
    };
    renderDiagnostics();
    showToast(`这次起卦没有完成：${error?.message || "请刷新后再试"}`);
    return;
  } finally {
    setCastBusyState(false);
  }
  renderDiagnostics();
  record = attachClarificationMeta(record, clarificationMetaForCast({ originalQuestion, clarifiedQuestion }));
  record = ensureCaseTracking(record);
  renderReading(record);
  if (canPersistCaseData()) {
    saveHistory(record);
    void refreshHistory({ preferLocal: true, quiet: true });
  }

  const steps = document.querySelectorAll("#flow .step");
  steps.forEach((step, index) => {
    step.classList.toggle("done", index < 4);
    step.classList.toggle("active", index === 4);
  });
  document.getElementById("flowNote").textContent = canPersistCaseData()
    ? `已生成六爻：${lines.join("、")}。黄色爻为动爻，结果已保存到历史复盘。`
    : `已生成六爻：${lines.join("、")}。黄色爻为动爻，匿名模式下这次结果不会保留。`;
  showToast(canPersistCaseData()
    ? (retrievedSources.length ? `起卦完成，命中 ${retrievedSources.length} 条资料` : "起卦完成，已生成解读")
    : (retrievedSources.length ? `起卦完成，命中 ${retrievedSources.length} 条资料；匿名模式下这次结果不会保留` : "起卦完成，已生成解读；匿名模式下这次结果不会保留"));
  setTimeout(() => switchView("reading"), 360);
}

document.getElementById("saveDraft").addEventListener("click", () => {
  if (!canPersistCaseData()) {
    showToast("匿名模式下草稿不会保留，登录后再存更稳。");
    return;
  }
  saveJSON(STORAGE_KEYS.draft, {
    question: questionInput.value,
    originalQuestion: getOriginalQuestion(),
    type: selectedType(),
  });
  showToast("草稿已保存到本地");
});

document.getElementById("saveAction").addEventListener("click", () => {
  if (!currentCase) {
    showToast("先完成一次起卦，再保存行动实验。");
    return;
  }
  currentCase.action = document.getElementById("actionInput").value.trim();
  currentCase.criteria = document.getElementById("criteriaInput").value.trim();
  currentCase.recheckSignal = document.getElementById("recheckInput").value.trim();
  currentCase.actionSavedAt = new Date().toISOString();
  currentCase.reviewDueAt = new Date(Date.now() + 72 * 60 * 60 * 1000).toISOString();
  currentCase.status = "行动进行中";
  currentCase = ensureCaseTracking(currentCase);
  renderReading(currentCase);
  if (canPersistCaseData()) {
    saveHistory(currentCase);
    saveJSON(STORAGE_KEYS.current, currentCase);
    void refreshHistory({ preferLocal: true, quiet: true });
    showToast("行动实验已保存，已设定 72 小时复盘提醒");
    return;
  }
  showToast("匿名模式下行动实验不会保留，登录后再保存更稳。");
});

document.getElementById("saveReview").addEventListener("click", () => {
  if (!currentCase) {
    showToast("先完成一次起卦，再填写复盘。");
    return;
  }
  currentCase.review = {
    actualOutcome: document.getElementById("actualOutcome").value.trim(),
    helpfulPart: document.getElementById("helpfulPart").value.trim(),
    newUnderstanding: document.getElementById("newUnderstanding").value.trim(),
    outcomeAlignment: document.getElementById("reviewAlignment").value,
  };
  currentCase.status = "已复盘";
  currentCase = ensureCaseTracking(currentCase);
  renderReading(currentCase);
  if (canPersistCaseData()) {
    saveHistory(currentCase);
    void refreshHistory({ preferLocal: true, quiet: true });
    showToast("复盘已保存");
    return;
  }
  showToast("匿名模式下复盘不会保留，登录后再保存更稳。");
});

document.getElementById("authLoginMode").addEventListener("click", () => {
  setAuthMode("login");
});

document.getElementById("authRegisterMode").addEventListener("click", () => {
  setAuthMode("register");
});

document.getElementById("authOpenButton").addEventListener("click", () => {
  openAuthModal();
});

document.getElementById("authModalClose").addEventListener("click", () => {
  closeAuthModal();
});

document.getElementById("authModal").addEventListener("click", (event) => {
  if (event.target === event.currentTarget) {
    closeAuthModal();
  }
});

document.getElementById("usageGuideClose").addEventListener("click", () => {
  closeUsageGuideModal();
});

document.getElementById("usageGuideConfirm").addEventListener("click", () => {
  closeUsageGuideModal();
});

document.getElementById("usageGuideModal").addEventListener("click", (event) => {
  if (event.target === event.currentTarget) {
    closeUsageGuideModal();
  }
});

document.addEventListener("keydown", (event) => {
  if (event.key !== "Escape") return;
  if (authModalOpen) {
    closeAuthModal();
    return;
  }
  if (usageGuideModalOpen) {
    closeUsageGuideModal();
  }
});

document.getElementById("authForm").addEventListener("submit", async (event) => {
  event.preventDefault();
  const username = document.getElementById("authUsername").value.trim();
  const password = document.getElementById("authPassword").value;
  const displayName = document.getElementById("authDisplayName").value.trim();
  const payload = currentAuthMode === "register" ? { username, password, displayName } : { username, password };

  try {
    if (currentAuthMode === "register") {
      currentAuthState = await registerAuth(payload);
      renderAuthPanel();
      await reloadUserScopedState({ toastMessage: "账户已经建好，当前匿名记录也一起接过去了。" });
      maybeOpenUsageGuideForCurrentUser();
    } else {
      currentAuthState = await loginAuth(payload);
      renderAuthPanel();
      await reloadUserScopedState({ toastMessage: "已经登录，这台设备上的卦例和复盘会继续写到你的账户下。" });
      maybeOpenUsageGuideForCurrentUser();
    }
    document.getElementById("authPassword").value = "";
    closeAuthModal();
  } catch (error) {
    if (error?.status === 429) {
      showToast(authRateLimitMessage(error));
    } else {
      showToast(error.message || "登录暂时没有成功");
    }
  }
});

document.getElementById("authLogoutButton").addEventListener("click", async () => {
  try {
    currentAuthState = await logoutAuth();
    renderAuthPanel();
    await reloadUserScopedState({ toastMessage: "已经退出登录，先回到匿名会话了。" });
    closeAuthModal();
  } catch (error) {
    showToast(error.message || "退出登录暂时没有成功");
  }
});

function reviewAlignmentLabel(value) {
  if (value === "supports") return "现实更接近原判断";
  if (value === "recheck") return "现实更接近反证信号";
  if (value === "reframe") return "需要重新定问或重新起卦";
  return "未标记";
}

document.querySelector(".upload-zone").addEventListener("click", () => {
  document.getElementById("fileInput").click();
});

document.getElementById("fileInput").addEventListener("change", (event) => {
  const files = Array.from(event.target.files || []);
  libraryImportState = {
    total: files.length,
    accepted: [],
    rejected: [],
  };
  renderLibraryImportFeedback();
});

document.getElementById("uploadButton").addEventListener("click", () => {
  const files = Array.from(document.getElementById("fileInput").files);
  if (!files.length) {
    libraryImportState = {
      total: 0,
      accepted: [],
      rejected: [],
    };
    renderLibraryImportFeedback();
    showToast("请先选择要上传的资料文件");
    return;
  }
  const category = document.querySelector("#library select").value;
  const library = loadJSON(STORAGE_KEYS.library, []);
  const plan = buildLibraryImportPlan(files, {
    category,
    existingNames: library.map((item) => item.name),
  });
  libraryImportState = plan;
  renderLibraryImportFeedback();
  if (plan.accepted.length) {
    saveJSON(STORAGE_KEYS.library, [...plan.accepted, ...library]);
  }
  renderLibrary();
  if (plan.accepted.length && plan.rejected.length) {
    showToast(`已导入 ${plan.accepted.length} 份资料，另有 ${plan.rejected.length} 份需要处理`);
  } else if (plan.accepted.length) {
    showToast(`资料已完成本地索引模拟，共 ${plan.accepted.length} 份`);
  } else {
    showToast("这批资料还没有成功导入，请先处理提示的问题");
  }
});

document.getElementById("reindexButton").addEventListener("click", () => {
  const library = loadJSON(STORAGE_KEYS.library, []);
  if (library.length) {
    saveJSON(STORAGE_KEYS.library, markLocalLibraryRecordsReindexed(library));
  }
  renderLibrary();
  showToast(library.length ? "本地资料状态已刷新，刚导入文件已标记为可用" : "索引状态已刷新");
});

document.getElementById("librarySearchButton").addEventListener("click", async () => {
  await performLibrarySearch(document.getElementById("librarySearch").value.trim());
});

document.getElementById("librarySearchClearButton").addEventListener("click", () => {
  clearLibrarySearch();
});

document.getElementById("librarySearchMatchToggleButton").addEventListener("click", async () => {
  if (!currentLibraryMatchedFilenames.length) return;
  libraryMatchFilterEnabled = !libraryMatchFilterEnabled;
  await renderLibrary();
  showToast(libraryMatchFilterEnabled ? "现在只显示本次搜索命中的文档" : "已恢复显示全部文档");
});

document.getElementById("authAuditRefreshButton").addEventListener("click", () => {
  void refreshAuthAuditPanel();
});

document.getElementById("authAuditUsername").addEventListener("keydown", (event) => {
  if (event.key !== "Enter") return;
  event.preventDefault();
  void refreshAuthAuditPanel();
});

document.getElementById("authSecurityLookupButton").addEventListener("click", () => {
  const username = document.getElementById("authSecurityUsername").value;
  void lookupAuthSecurity(username);
});

document.getElementById("authSecurityUsername").addEventListener("keydown", (event) => {
  if (event.key !== "Enter") return;
  event.preventDefault();
  void lookupAuthSecurity(event.currentTarget.value);
});

document.getElementById("adminOpsRefreshButton").addEventListener("click", () => {
  void refreshAdminOpsView();
});

document.getElementById("adminBackupButton").addEventListener("click", () => {
  void runAdminBackup();
});

document.getElementById("adminBackupPruneButton").addEventListener("click", () => {
  void pruneAdminBackupInventory();
});

document.getElementById("fileList").addEventListener("click", async (event) => {
  const termButton = closestFromEventTarget(event, "[data-library-term]");
  if (!termButton) return;
  const term = (termButton.dataset.libraryTerm || "").trim();
  if (!term) return;
  document.getElementById("librarySearch").value = term;
  await performLibrarySearch(term, { trailMode: "append" });
});

document.getElementById("librarySearchResults").addEventListener("click", async (event) => {
  const termButton = closestFromEventTarget(event, "[data-library-term]");
  if (!termButton) return;
  const term = (termButton.dataset.libraryTerm || "").trim();
  if (!term) return;
  document.getElementById("librarySearch").value = term;
  await performLibrarySearch(term, { trailMode: "append" });
});

document.getElementById("librarySearch").addEventListener("keydown", async (event) => {
  if (event.key !== "Enter") return;
  event.preventDefault();
  await performLibrarySearch(document.getElementById("librarySearch").value.trim());
});

document.getElementById("librarySearchTrail").addEventListener("click", async (event) => {
  const backButton = closestFromEventTarget(event, "#librarySearchBackButton");
  if (backButton && currentLibrarySearchTrail.length > 1) {
    const previousIndex = currentLibrarySearchTrail.length - 2;
    const term = currentLibrarySearchTrail[previousIndex];
    document.getElementById("librarySearch").value = term;
    await performLibrarySearch(term, { trailMode: "restore", trailIndex: previousIndex, quiet: true });
    showToast("已回到上一步搜索");
    return;
  }

  const trailButton = closestFromEventTarget(event, "[data-library-trail-index]");
  if (!trailButton) return;
  const index = Number(trailButton.dataset.libraryTrailIndex);
  if (!Number.isInteger(index) || index < 0 || index >= currentLibrarySearchTrail.length) return;
  const term = currentLibrarySearchTrail[index];
  document.getElementById("librarySearch").value = term;
  await performLibrarySearch(term, { trailMode: "restore", trailIndex: index, quiet: true });
  showToast(`已回到「${term}」这一步`);
});

async function initializeApp() {
  closeAuthModal();
  closeUsageGuideModal();
  renderAuthPanel();
  await refreshAuthPanel({ quiet: true });
  if (canPersistCaseData()) {
    await hydrateStorageFromServer();
    currentCase = loadJSON(STORAGE_KEYS.current, null) || currentCase;
  } else {
    clearAnonymousTransientStorage();
    currentCase = null;
  }
  selectedRemoteModel = loadJSON(STORAGE_KEYS.remoteModel, selectedRemoteModel) || "deepseek-v4-flash";
  const uiSession = readStoredUiSession();
  currentProvider = uiSession.ui.providerMode;
  currentLibraryStatusFilter = uiSession.ui.libraryStatusFilter || "all";
  currentLibrarySearchQuery = uiSession.ui.librarySearchQuery || "用神 动爻";
  currentLibrarySearchTrail = uiSession.ui.librarySearchTrail?.length
    ? uiSession.ui.librarySearchTrail
    : (currentLibrarySearchQuery ? [currentLibrarySearchQuery] : []);
  document.getElementById("librarySearch").value = currentLibrarySearchQuery;

  const draft = canPersistCaseData() ? loadJSON(STORAGE_KEYS.draft, null) : null;
  if (draft?.question) {
    questionInput.value = draft.question;
  }
  if (draft?.originalQuestion) {
    setOriginalQuestion(draft.originalQuestion);
  }

  currentHistoryFilter = uiSession.history.primary;
  historyAdvancedFilters = uiSession.history.advanced;
  setCastMode("auto");
  syncHistoryFilterControls();
  localProvider.classList.toggle("active", currentProvider === LLM_PROVIDER.localRules);
  remoteProvider.classList.toggle("active", currentProvider === LLM_PROVIDER.remoteApi);
  resetDiagnosticsForProvider(currentProvider);
  renderLibraryImportFeedback();
  scheduleClarification();
  renderReading(currentCase);
  const initialView = safeViewId(uiSession.ui.currentView);
  if (initialView === "history") {
    await refreshHistory({ quiet: true });
  }
  await renderLibrary();
  renderLibrarySearchTrail();
  if (currentLibrarySearchQuery) {
    await runLibrarySearch(currentLibrarySearchQuery, { quiet: true });
  } else {
    clearLibrarySearch({ quiet: true });
  }
  await renderApiStatus();
  renderNavigationAccess();
  switchView(initialView, { quiet: true });
}

void initializeApp();
