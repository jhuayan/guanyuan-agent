import { matchCoreLibraryEntry } from "../data/core-library.js";
import { LIUYAO_CASE_RULE_CARDS } from "../data/liuyao-case-rule-cards.js";
import { LIUYAO_KNOWLEDGE_CARDS } from "../data/liuyao-knowledge-cards.js";
import { lookupLiuyaoKnowledgeSource } from "../data/liuyao-knowledge-sources.js";
import { LIUYAO_KNOWLEDGE_DOMAINS } from "../data/liuyao-knowledge-domains.js";

export function buildLiuyaoKnowledgeLedger({ manifest = {}, extractionReport = {} } = {}) {
  const manifestDocs = Array.isArray(manifest.documents) ? manifest.documents : [];
  const extractionResults = Array.isArray(extractionReport.results) ? extractionReport.results : [];
  const extractionById = new Map(extractionResults.map((item) => [item.id, item]));

  const liuyaoDocs = manifestDocs
    .filter((doc) => String(doc.path || "").includes("/liuyao/"))
    .map((doc) => toLedgerEntry(doc, extractionById.get(doc.id)))
    .sort((a, b) => a.filename.localeCompare(b.filename, "zh-Hans-CN"));

  const summary = summarizeEntries(liuyaoDocs);
  const domainCoverage = summarizeDomainCoverage(liuyaoDocs);

  return {
    generatedAt: new Date().toISOString(),
    manifestGeneratedAt: manifest.generated_at || "",
    extractionGeneratedAt: extractionReport.generated_at || "",
    total: liuyaoDocs.length,
    summary,
    domainCoverage,
    entries: liuyaoDocs,
  };
}

function toLedgerEntry(document, extraction) {
  const sourceMeta = lookupLiuyaoKnowledgeSource(document.filename);
  const coreEntry = matchCoreLibraryEntry(document.filename);
  const extractionStatus = extraction?.status || "unknown";

  return {
    id: document.id,
    filename: document.filename,
    sourcePath: document.path,
    extension: document.extension,
    type: document.type,
    sizeBytes: document.size_bytes,
    extractionStatus,
    extractedCharacters: extraction?.characters || 0,
    extractionReason: extraction?.reason || "",
    isCoreLibrary: Boolean(coreEntry),
    coreRole: coreEntry?.role || "",
    coreBoost: coreEntry?.boost || 0,
    absorptionStatus: sourceMeta?.status || inferAbsorptionStatus(coreEntry, extractionStatus),
    domains: sourceMeta?.domains || [],
    coverage: sourceMeta?.coverage || [],
    note: sourceMeta?.note || inferNote(coreEntry, extractionStatus),
  };
}

function inferAbsorptionStatus(coreEntry, extractionStatus) {
  if (coreEntry) return extractionStatus === "extracted" ? "core_retrieval" : "core_missing_text";
  if (extractionStatus === "extracted") return "retrieval_only";
  return "unavailable";
}

function inferNote(coreEntry, extractionStatus) {
  if (coreEntry && extractionStatus !== "extracted") {
    return "核心资料已入白名单，但当前抽取文本不可用，后续需要补抽取或清洗。";
  }
  if (coreEntry) {
    return "核心白名单资料，当前主要通过检索与 prompt grounding 参与。";
  }
  if (extractionStatus === "extracted") {
    return "资料已可检索，但尚未纳入核心白名单或结构化规则层。";
  }
  return "资料尚未形成可用文本，暂时不能稳定参与知识系统。";
}

function summarizeEntries(entries) {
  const byAbsorptionStatus = countBy(entries, (item) => item.absorptionStatus);
  const byCoreRole = countBy(entries.filter((item) => item.coreRole), (item) => item.coreRole);
  const byExtractionStatus = countBy(entries, (item) => item.extractionStatus);
  const caseRuleCardCount = LIUYAO_CASE_RULE_CARDS.length;
  const knowledgeCardCount = LIUYAO_KNOWLEDGE_CARDS.length;

  return {
    structuredRules: byAbsorptionStatus.structured_rules || 0,
    coreRetrieval: byAbsorptionStatus.core_retrieval || 0,
    retrievalOnly: byAbsorptionStatus.retrieval_only || 0,
    unavailable: (byAbsorptionStatus.unavailable || 0) + (byAbsorptionStatus.core_missing_text || 0),
    knowledgeCardCount,
    caseRuleCardCount,
    byAbsorptionStatus,
    byCoreRole,
    byExtractionStatus,
  };
}

function summarizeDomainCoverage(entries) {
  return LIUYAO_KNOWLEDGE_DOMAINS.map((domain) => {
    const matched = entries.filter((entry) => entry.domains.includes(domain.id));
    const knowledgeCards = LIUYAO_KNOWLEDGE_CARDS.filter((card) => card.domain === domain.id).length;
    const caseRuleCards = LIUYAO_CASE_RULE_CARDS.filter((card) => card.domain === domain.id).length;
    const structured = matched.filter((entry) => entry.absorptionStatus === "structured_rules").length;
    const core = matched.filter((entry) => entry.absorptionStatus === "core_retrieval").length;
    const retrievalOnly = matched.filter((entry) => entry.absorptionStatus === "retrieval_only").length;
    const unavailable = matched.filter((entry) => ["core_missing_text", "unavailable"].includes(entry.absorptionStatus)).length;

    let maturity = "空白";
    if (structured > 0 && caseRuleCards > 0) maturity = core > 0 ? "规则骨架+案例规则+核心资料" : "规则骨架+案例规则";
    else if (structured > 0) maturity = core > 0 ? "已有规则骨架+核心资料" : "已有规则骨架";
    else if (caseRuleCards > 0 && core > 0) maturity = "案例规则已沉淀+核心资料待继续内化";
    else if (core >= 2) maturity = "核心资料待内化";
    else if (knowledgeCards > 0 || matched.length > 0) maturity = "仅资料/卡片覆盖";

    return {
      id: domain.id,
      name: domain.name,
      description: domain.description,
      structured,
      core,
      retrievalOnly,
      unavailable,
      knowledgeCards,
      caseRuleCards,
      total: matched.length,
      maturity,
    };
  });
}

function countBy(items, keyFn) {
  return items.reduce((accumulator, item) => {
    const key = keyFn(item);
    if (!key) return accumulator;
    accumulator[key] = (accumulator[key] || 0) + 1;
    return accumulator;
  }, {});
}

export function renderLiuyaoKnowledgeLedgerMarkdown(ledger) {
  const lines = [
    "# 六爻知识底账",
    "",
    `- 生成时间：${ledger.generatedAt}`,
    `- 六爻资料总数：${ledger.total}`,
    `- 已结构化规则：${ledger.summary.structuredRules}`,
    `- 核心检索资料：${ledger.summary.coreRetrieval}`,
    `- 仅检索未内化：${ledger.summary.retrievalOnly}`,
    `- 当前不可用：${ledger.summary.unavailable}`,
    `- 正式知识卡：${ledger.summary.knowledgeCardCount}`,
    `- 案例规则卡：${ledger.summary.caseRuleCardCount}`,
    "",
    "## 当前判断",
    "",
    "- 已经形成一套可计算的六爻骨架，但真正程序化的核心来源仍然很少。",
    "- 当前最值得继续内化的是王虎应分类断法、古筮真诠框架、朱辰彬教材/实战案例。",
    "- 资料可检索不等于已吃透；`retrieval_only` 与 `core_retrieval` 仍然大量依赖模型解释层。",
    "- 下一步不应只盯住少数业务场景，而要按完整知识域推进内化。",
    "",
    "## 知识域覆盖",
    "",
    "| 知识域 | 成熟度 | 已结构化 | 知识卡 | 案例规则卡 | 核心资料 | 仅检索 | 不可用 | 说明 |",
    "| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | --- |",
    "",
    "## 资料明细",
    "",
    "| 文件 | 吸收状态 | 核心角色 | 抽取 | 字数 | 说明 |",
    "| --- | --- | --- | --- | ---: | --- |",
  ];

  for (const domain of ledger.domainCoverage || []) {
    lines.splice(
      lines.indexOf("## 资料明细"),
      0,
      `| ${domain.name} | ${domain.maturity} | ${domain.structured} | ${domain.knowledgeCards} | ${domain.caseRuleCards} | ${domain.core} | ${domain.retrievalOnly} | ${domain.unavailable} | ${domain.description} |`,
    );
  }

  for (const entry of ledger.entries) {
    lines.push(
      `| ${entry.filename} | ${entry.absorptionStatus} | ${entry.coreRole || "-"} | ${entry.extractionStatus} | ${entry.extractedCharacters || 0} | ${entry.note} |`,
    );
  }

  lines.push("", "## 建议下一步", "");
  lines.push("- 先按完整知识域推进：基础装卦、用神体系、旺衰生克、应期判断、案例索引。");
  lines.push("- 再按题型域补：事业、项目、审批、财运、感情、健康、出行、官非、房宅。");
  lines.push("- 把 `core_retrieval` 资料按知识域拆成规则条目，而不是只围着少数业务题做模板。");
  lines.push("- 把 `retrieval_only` 中价值高的卦例资料做案例索引，而不是全文模糊检索。");
  lines.push("- 对 `core_missing_text` 或 `unavailable` 的核心资料补 OCR/清洗，否则知识系统会有盲区。");

  return `${lines.join("\n")}\n`;
}
