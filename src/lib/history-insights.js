const SIGNAL_DEFINITIONS = [
  {
    key: "unstable_opportunity",
    label: "有机会但接不住",
    pattern: /接不住|承接条件|落不下来|接不下来|承接不足/,
  },
  {
    key: "rise_then_stall",
    label: "先起后挫",
    pattern: /先松后紧|先起后挫|后面还会卡|先有动静|先动后卡/,
  },
  {
    key: "unsettled_result",
    label: "能谈未坐实",
    pattern: /未坐实|没坐实|口头[^。；，,\n]{0,12}(?:阶段|反馈|答应|说法)|能谈[^。；，,\n]{0,12}(?:未|没)|还没坐实/,
  },
];

function collectInsightTexts(record = {}) {
  const review = record.review || {};
  return [
    record.action,
    record.criteria,
    record.recheckSignal,
    review.actualOutcome,
    review.helpfulPart,
    review.newUnderstanding,
    record.reviewActualOutcome,
    record.reviewHelpfulPart,
    record.reviewNewUnderstanding,
  ]
    .map((item) => String(item || "").trim())
    .filter(Boolean);
}

export function detectHistorySignals(record = {}) {
  const combined = collectInsightTexts(record).join("\n");
  if (!combined) return [];

  return SIGNAL_DEFINITIONS.filter((signal) => signal.pattern.test(combined)).map((signal) => ({
    key: signal.key,
    label: signal.label,
  }));
}

export function summarizeHistoryInsights(records = []) {
  const alignments = {
    supports: 0,
    recheck: 0,
    reframe: 0,
    unmarked: 0,
  };
  const signalCounts = new Map();
  for (const signal of SIGNAL_DEFINITIONS) {
    signalCounts.set(signal.key, { key: signal.key, label: signal.label, count: 0 });
  }

  let reviewed = 0;
  for (const record of records) {
    const alignment = String(record?.reviewOutcomeAlignment || record?.review?.outcomeAlignment || "").trim();
    if (alignment && Object.prototype.hasOwnProperty.call(alignments, alignment)) {
      alignments[alignment] += 1;
      reviewed += 1;
    } else {
      alignments.unmarked += 1;
    }

    for (const signal of detectHistorySignals(record)) {
      const current = signalCounts.get(signal.key);
      if (current) current.count += 1;
    }
  }

  return {
    total: records.length,
    reviewed,
    alignments,
    signals: Array.from(signalCounts.values())
      .filter((item) => item.count > 0)
      .sort((left, right) => right.count - left.count || left.label.localeCompare(right.label, "zh-CN")),
  };
}

export function summarizeHistoryInsightsByType(records = [], limit = 6) {
  const groups = new Map();
  for (const record of records) {
    const key = String(record?.type || "").trim() || "未分类";
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(record);
  }

  return Array.from(groups.entries())
    .map(([type, items]) => {
      const summary = summarizeHistoryInsights(items);
      return {
        type,
        total: summary.total,
        reviewed: summary.reviewed,
        alignments: summary.alignments,
        topSignals: summary.signals.slice(0, 2),
      };
    })
    .sort((left, right) => right.total - left.total || right.reviewed - left.reviewed || left.type.localeCompare(right.type, "zh-CN"))
    .slice(0, Math.max(1, limit));
}
