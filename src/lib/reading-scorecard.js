function uniqueTitles(sources = []) {
  return [...new Set((sources || []).map((source) => source.title).filter(Boolean))];
}

function diffTitles(left = [], right = []) {
  const rightSet = new Set(right);
  return left.filter((title) => !rightSet.has(title));
}

function compareText(left = "", right = "") {
  return String(left || "").trim() === String(right || "").trim();
}

export function buildReadingScorecardEntry({ caseItem, report }) {
  const core = (report.variants || []).find((item) => item.strategy === "core-first");
  const full = (report.variants || []).find((item) => item.strategy === "full-library");
  if (!core || !full) {
    throw new Error(`Expected core-first and full-library variants for ${report.question || caseItem?.question || "unknown case"}`);
  }

  const coreTitles = uniqueTitles(core.sources);
  const fullTitles = uniqueTitles(full.sources);
  const conclusionSame = compareText(core.reading.plain_conclusion, full.reading.plain_conclusion);
  const actionSame = compareText(core.reading.action, full.reading.action);
  const meaningSame = compareText(core.reading.meaning_for_you, full.reading.meaning_for_you);

  let focusHint = "优先比较两版引用的资料依据，看看哪版更像真正抓到了问题关键。";
  if (!conclusionSame && !actionSame) {
    focusHint = "两版连结论和行动都分叉了，优先看哪一版更贴你的真实处境。";
  } else if (!conclusionSame) {
    focusHint = "两版第一句话已经分叉，先看哪句更像你会认可的判断。";
  } else if (!actionSame) {
    focusHint = "两版顶层判断接近，重点比较行动建议哪条更值得执行。";
  } else if (!meaningSame) {
    focusHint = "两版结论和行动很接近，重点比较“放到问题里”的翻译是否更贴你的处境。";
  }

  return {
    id: caseItem.id,
    question: report.question,
    type: report.type,
    lines: report.lines,
    reportJsonPath: caseItem.reportJsonPath || "",
    conclusionSame,
    actionSame,
    meaningSame,
    focusHint,
    coreOnlyTitles: diffTitles(coreTitles, fullTitles),
    fullOnlyTitles: diffTitles(fullTitles, coreTitles),
    core,
    full,
    review: {
      chosen: "",
      reason: "",
      inaccurate: "",
    },
  };
}

export function buildReadingScorecard({ cases = [], reports = [] }) {
  const entries = reports.map((report, index) =>
    buildReadingScorecardEntry({
      caseItem: cases[index] || {},
      report,
    })
  );

  return {
    generated_at: new Date().toISOString(),
    entry_count: entries.length,
    entries,
  };
}

export function buildReadingReviewTemplate(scorecard) {
  return {
    generated_at: new Date().toISOString(),
    scorecard_generated_at: scorecard.generated_at,
    reviews: (scorecard.entries || []).map((entry) => ({
      id: entry.id,
      question: entry.question,
      chosen: "",
      reason: "",
      inaccurate: "",
    })),
  };
}

function normalizeChosen(value) {
  if (value === "core-first" || value === "full-library" || value === "tie") return value;
  if (value === "核心资料优先") return "core-first";
  if (value === "全库检索") return "full-library";
  if (value === "平手") return "tie";
  return "";
}

export function applyReadingReviews(scorecard, reviewTemplate) {
  const reviewMap = new Map(
    (reviewTemplate?.reviews || []).map((item) => [
      item.id,
      {
        chosen: normalizeChosen(item.chosen),
        reason: item.reason || "",
        inaccurate: item.inaccurate || "",
      },
    ])
  );

  return {
    ...scorecard,
    entries: (scorecard.entries || []).map((entry) => ({
      ...entry,
      review: reviewMap.get(entry.id) || entry.review,
    })),
  };
}

export function summarizeReadingReviews(scorecard) {
  const summary = {
    total: 0,
    reviewed: 0,
    coreFirstWins: 0,
    fullLibraryWins: 0,
    ties: 0,
    pending: 0,
    recommendedDefault: "undecided",
  };

  for (const entry of scorecard.entries || []) {
    summary.total += 1;
    const chosen = normalizeChosen(entry.review?.chosen);
    if (!chosen) {
      summary.pending += 1;
      continue;
    }
    summary.reviewed += 1;
    if (chosen === "core-first") summary.coreFirstWins += 1;
    if (chosen === "full-library") summary.fullLibraryWins += 1;
    if (chosen === "tie") summary.ties += 1;
  }

  if (summary.coreFirstWins > summary.fullLibraryWins) {
    summary.recommendedDefault = "core-first";
  } else if (summary.fullLibraryWins > summary.coreFirstWins) {
    summary.recommendedDefault = "full-library";
  } else if (summary.reviewed > 0) {
    summary.recommendedDefault = "tie";
  }

  return summary;
}

export function renderReadingScorecardMarkdown(scorecard) {
  const lines = [];
  const reviewSummary = summarizeReadingReviews(scorecard);
  lines.push("# 真实问题解读判断表");
  lines.push("");
  lines.push(`- 生成时间：${scorecard.generated_at}`);
  lines.push("- 默认链路：`core-first + handbook_guidance + deepseek-v4-flash`");
  lines.push("- 用途：快速比较真实问题在“核心资料优先”和“全库检索”下的差异，并留下人工判断。");
  lines.push("");
  lines.push("## 使用方法");
  lines.push("");
  lines.push("每条问题重点看三件事：");
  lines.push("");
  lines.push("1. 哪个版本更贴你真正关心的点");
  lines.push("2. 哪个版本更像按六爻规则在断，而不是泛泛安慰");
  lines.push("3. 哪个版本给出的下一步更值得执行");
  lines.push("");
  lines.push("## 当前统计");
  lines.push("");
  lines.push(`- 总题数：${reviewSummary.total}`);
  lines.push(`- 已填写：${reviewSummary.reviewed}`);
  lines.push(`- 核心资料优先胜出：${reviewSummary.coreFirstWins}`);
  lines.push(`- 全库检索胜出：${reviewSummary.fullLibraryWins}`);
  lines.push(`- 平手：${reviewSummary.ties}`);
  lines.push(`- 待填写：${reviewSummary.pending}`);
  lines.push("");

  for (const [index, entry] of scorecard.entries.entries()) {
    lines.push("---");
    lines.push("");
    lines.push(`## ${index + 1}. ${entry.question}`);
    lines.push("");
    lines.push(`- 类型：${entry.type}`);
    lines.push(`- 爻值：\`${entry.lines.join(", ")}\``);
    lines.push(`- 对比报告：[查看 A/B 详情](/Users/huahua/Documents/code/agent/${entry.reportJsonPath.replace(/\.json$/, ".md")})`);
    lines.push(`- 当前提示：${entry.focusHint}`);
    lines.push("");
    lines.push("### 核心资料优先");
    lines.push("");
    lines.push(`- 一句话结论：${entry.core.reading.plain_conclusion}`);
    lines.push(`- 放到问题里：${entry.core.reading.meaning_for_you}`);
    lines.push(`- 行动建议：${entry.core.reading.action}`);
    lines.push("");
    lines.push("### 全库检索");
    lines.push("");
    lines.push(`- 一句话结论：${entry.full.reading.plain_conclusion}`);
    lines.push(`- 放到问题里：${entry.full.reading.meaning_for_you}`);
    lines.push(`- 行动建议：${entry.full.reading.action}`);
    lines.push("");
    lines.push("### 资料分叉");
    lines.push("");
    lines.push(`- 仅核心资料优先出现：${entry.coreOnlyTitles.length ? entry.coreOnlyTitles.join("；") : "无明显独有资料"}`);
    lines.push(`- 仅全库检索出现：${entry.fullOnlyTitles.length ? entry.fullOnlyTitles.join("；") : "无明显独有资料"}`);
    lines.push("");
    lines.push("### 你的判断");
    lines.push("");
    lines.push(`- 你选哪版：${entry.review?.chosen || ""}`);
    lines.push(`- 原因：${entry.review?.reason || ""}`);
    lines.push(`- 哪里还不准：${entry.review?.inaccurate || ""}`);
    lines.push("");
  }

  return `${lines.join("\n").trim()}\n`;
}

export function renderReadingReviewSummaryMarkdown(scorecard) {
  const summary = summarizeReadingReviews(scorecard);
  const lines = [];
  lines.push("# 真实问题评审汇总");
  lines.push("");
  lines.push(`- 基于判断表：${scorecard.generated_at}`);
  lines.push(`- 总题数：${summary.total}`);
  lines.push(`- 已填写：${summary.reviewed}`);
  lines.push(`- 核心资料优先胜出：${summary.coreFirstWins}`);
  lines.push(`- 全库检索胜出：${summary.fullLibraryWins}`);
  lines.push(`- 平手：${summary.ties}`);
  lines.push(`- 待填写：${summary.pending}`);
  lines.push(`- 当前建议默认链路：${recommendedDefaultLabel(summary.recommendedDefault)}`);
  lines.push("");

  for (const entry of scorecard.entries || []) {
    lines.push(`## ${entry.question}`);
    lines.push("");
    lines.push(`- 你的选择：${entry.review?.chosen || "待填写"}`);
    lines.push(`- 原因：${entry.review?.reason || "待填写"}`);
    lines.push(`- 还不准的地方：${entry.review?.inaccurate || "待填写"}`);
    lines.push("");
  }

  return `${lines.join("\n").trim()}\n`;
}

function recommendedDefaultLabel(value) {
  if (value === "core-first") return "core-first";
  if (value === "full-library") return "full-library";
  if (value === "tie") return "暂时平手";
  return "待更多人工评审";
}
