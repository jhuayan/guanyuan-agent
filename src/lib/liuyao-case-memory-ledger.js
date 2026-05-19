import { LIUYAO_CASE_INDEX, summarizeCaseCoverage } from "../data/liuyao-case-index.js";
import { LIUYAO_KNOWLEDGE_DOMAINS } from "../data/liuyao-knowledge-domains.js";
import { lookupLiuyaoKnowledgeSource } from "../data/liuyao-knowledge-sources.js";

export function buildLiuyaoCaseMemoryLedger() {
  const entries = LIUYAO_CASE_INDEX.map((entry) => {
    const sourceMeta = lookupLiuyaoKnowledgeSource(entry.source);
    return {
      ...entry,
      sourceStatus: sourceMeta?.status || "unknown",
      sourceDomains: sourceMeta?.domains || [],
      sourceCoverage: sourceMeta?.coverage || [],
      sourceNote: sourceMeta?.note || "",
    };
  }).sort((a, b) => b.weight - a.weight || a.title.localeCompare(b.title, "zh-Hans-CN"));

  const coverage = LIUYAO_KNOWLEDGE_DOMAINS.map((domain) => {
    const matched = entries.filter((entry) => entry.domains.includes(domain.id));
    return {
      id: domain.id,
      name: domain.name,
      count: matched.length,
      maturity: scoreCoverageMaturity(matched.length),
      titles: matched.map((entry) => entry.title),
    };
  });

  return {
    generatedAt: new Date().toISOString(),
    total: entries.length,
    coverage,
    rankedCoverage: summarizeCaseCoverage(entries),
    entries,
  };
}

function scoreCoverageMaturity(count) {
  if (count >= 3) return "案例较厚";
  if (count >= 2) return "已有基础案例";
  if (count >= 1) return "仅有少量案例";
  return "暂无案例记忆";
}

export function renderLiuyaoCaseMemoryLedgerMarkdown(ledger) {
  const lines = [
    "# 六爻案例记忆底账",
    "",
    `- 生成时间：${ledger.generatedAt}`,
    `- 案例记忆卡总数：${ledger.total}`,
    "",
    "## 当前判断",
    "",
    "- 这份底账关注的不是规则是否存在，而是系统是否已经积累了足够多的“类似卦例记忆”。",
    "- 后续继续学习资料时，优先补“暂无案例记忆”或“仅有少量案例”的知识域。",
    "- 案例记忆不是拿来生搬硬套的，而是用来提醒系统：类似问题里，卦上常见的真实落点是什么。",
    "",
    "## 知识域案例覆盖",
    "",
    "| 知识域 | 案例数 | 成熟度 |",
    "| --- | ---: | --- |",
  ];

  for (const domain of ledger.coverage) {
    lines.push(`| ${domain.name} | ${domain.count} | ${domain.maturity} |`);
  }

  lines.push("", "## 案例记忆明细", "", "| 标题 | 知识域 | 来源资料 | 来源状态 | 提醒点 |", "| --- | --- | --- | --- | --- |");

  for (const entry of ledger.entries) {
    lines.push(
      `| ${entry.title} | ${entry.domains.join(" / ")} | ${entry.source} | ${entry.sourceStatus} | ${entry.cue} |`,
    );
  }

  lines.push("", "## 建议下一步", "");
  lines.push("- 先补案例稀薄的知识域，让系统面对非常见问题时也有卦例记忆。");
  lines.push("- 把高频重复出现的案例教训继续下沉成知识卡片与规则条目。");
  lines.push("- 对案例来源还停留在 `core_retrieval` 的资料，继续抽更细的卦例索引卡。");

  return `${lines.join("\n")}\n`;
}
