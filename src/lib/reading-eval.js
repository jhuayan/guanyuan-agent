export function buildReadingEvalVariant({
  id,
  label,
  strategy,
  sources = [],
  reading,
}) {
  return {
    id,
    label,
    strategy,
    source_count: sources.length,
    sources: sources.map((source) => ({
      title: source.title,
      filename: source.filename || "",
      category: source.category || "",
      chunk_id: source.chunkId || "",
      score: source.score || 0,
      library_tier: source.libraryTier || "",
      retrieval_strategy: source.retrievalStrategy || strategy,
      core_role: source.coreRole || "",
      matched_terms: source.matchedTerms || [],
      excerpt: source.body || "",
    })),
    reading: {
      plain_conclusion: reading.plainConclusion || "",
      meaning_for_you: reading.meaningForYou || "",
      interpretation: reading.interpretation || "",
      hexagram_summary: reading.lineText || "",
      action: reading.action || "",
      criteria: reading.criteria || "",
      coaching: (reading.coaching || []).map((item) => ({
        title: item.title || "",
        body: item.body || "",
      })),
      safety_notice: reading.safetyNotice || "",
      primary: reading.primary || "",
      changed: reading.changed || "",
      moving: reading.moving || "",
      model_source_basis: reading.modelSourceBasis || [],
    },
  };
}

export function renderReadingEvalMarkdown(report) {
  const lines = [];
  lines.push(`# 解读 A/B 对比`);
  lines.push("");
  lines.push(`- 时间：${report.generated_at}`);
  lines.push(`- 问题：${report.question}`);
  lines.push(`- 类型：${report.type}`);
  lines.push(`- 爻值：${report.lines.join(", ")}`);
  lines.push(`- 提供方：${report.provider}`);
  lines.push(`- 模型：${report.model || "local-rules"}`);
  lines.push("");

  for (const variant of report.variants || []) {
    lines.push(`## ${variant.label}`);
    lines.push("");
    lines.push(`- 检索策略：${variant.strategy}`);
    lines.push(`- 命中资料：${variant.source_count}`);
    lines.push(`- 一句话结论：${variant.reading.plain_conclusion}`);
    lines.push(`- 放到问题里：${variant.reading.meaning_for_you}`);
    lines.push(`- 解读：${variant.reading.interpretation}`);
    lines.push(`- 行动实验：${variant.reading.action}`);
    lines.push(`- 完成标志：${variant.reading.criteria}`);
    lines.push("");
    lines.push(`### 模型使用的资料摘要`);
    lines.push("");
    if (!(variant.reading.model_source_basis || []).length) {
      lines.push(`- 无`);
    } else {
      for (const item of variant.reading.model_source_basis) {
        lines.push(`- ${item.source_id}：${item.summary}`);
      }
    }
    lines.push("");
    lines.push(`### 资料依据`);
    lines.push("");
    if (!variant.sources.length) {
      lines.push(`- 无`);
    } else {
      for (const source of variant.sources) {
        const tags = [
          source.library_tier,
          source.core_role,
          source.category,
          source.score ? `score ${source.score}` : "",
        ].filter(Boolean).join(" · ");
        lines.push(`- ${source.title}${tags ? ` (${tags})` : ""}`);
      }
    }
    lines.push("");
  }

  return `${lines.join("\n").trim()}\n`;
}
