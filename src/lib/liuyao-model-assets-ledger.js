import { LIUYAO_CASE_INDEX } from "../data/liuyao-case-index.js";
import { LIUYAO_CASE_RULE_CARDS } from "../data/liuyao-case-rule-cards.js";
import { LIUYAO_HANDBOOK_RULES } from "../data/liuyao-handbook-rules.js";
import { LIUYAO_KNOWLEDGE_CARDS } from "../data/liuyao-knowledge-cards.js";
import { LIUYAO_KNOWLEDGE_DOMAINS } from "../data/liuyao-knowledge-domains.js";

const MODEL_AGNOSTIC_ASSETS = [
  {
    id: "handbook-rules",
    layer: "structured_rules",
    title: "六爻手册结构化规则",
    path: "src/data/liuyao-handbook-rules.js",
    portability: "full",
    note: "规则已写成数据结构，换模型后仍可直接参与装卦、用神、旺衰、应期判断。",
  },
  {
    id: "knowledge-cards",
    layer: "knowledge_cards",
    title: "正式知识卡片库",
    path: "src/data/liuyao-knowledge-cards.js",
    portability: "full",
    note: "资料已抽成稳定知识卡，换模型后仍可通过 prompt/context 直接调用。",
  },
  {
    id: "case-memory",
    layer: "case_memory",
    title: "类似卦例记忆卡",
    path: "src/data/liuyao-case-index.js",
    portability: "full",
    note: "类似卦例已变成结构化索引，不依赖当前模型记忆。",
  },
  {
    id: "case-rule-cards",
    layer: "case_rule_cards",
    title: "案例派生规则卡",
    path: "src/data/liuyao-case-rule-cards.js",
    portability: "full",
    note: "稳定案例教训已沉淀成正式规则卡，换模型后可直接继承。",
  },
  {
    id: "judgment-engine",
    layer: "judgment_engine",
    title: "结构化判断骨架",
    path: "src/lib/liuyao-judgment.js",
    portability: "full",
    note: "支持项、牵制项、世应关系、动爻重点、案例规则排序都在本地规则层完成。",
  },
  {
    id: "mounting-engine",
    layer: "mounting_engine",
    title: "装卦计算骨架",
    path: "src/lib/liuyao-mounting.js",
    portability: "full",
    note: "卦宫、世应、六亲、六神、旬空、月破等装卦结果由本地逻辑计算。",
  },
  {
    id: "prompt-wiring",
    layer: "prompt_context",
    title: "知识与规则接入层",
    path: "src/lib/prompt-builder.js",
    portability: "partial",
    note: "换模型后仍能接入同一批知识资产，但具体吃得多深取决于新模型的遵循度。",
  },
  {
    id: "output-translation",
    layer: "output_translation",
    title: "规则主导的结论翻译层",
    path: "src/lib/agent.js",
    portability: "full",
    note: "题型结论翻译、行动建议、反证信号等已大量规则化，换模型时仍可保底输出。",
  },
];

export function buildLiuyaoModelAssetsLedger() {
  const assetEntries = MODEL_AGNOSTIC_ASSETS.map((asset) => ({
    ...asset,
    status: inferAssetStatus(asset.id),
  }));

  return {
    generatedAt: new Date().toISOString(),
    summary: {
      assets: assetEntries.length,
      structuredRuleCount: LIUYAO_HANDBOOK_RULES.workflow.length,
      knowledgeCardCount: LIUYAO_KNOWLEDGE_CARDS.length,
      caseMemoryCount: LIUYAO_CASE_INDEX.length,
      caseRuleCardCount: LIUYAO_CASE_RULE_CARDS.length,
      domainCount: LIUYAO_KNOWLEDGE_DOMAINS.length,
    },
    byLayer: summarizeByLayer(assetEntries),
    portabilitySummary: summarizeByPortability(assetEntries),
    entries: assetEntries,
  };
}

function inferAssetStatus(assetId) {
  if (assetId === "handbook-rules") {
    return LIUYAO_HANDBOOK_RULES?.workflow?.length ? "active" : "missing";
  }
  if (assetId === "knowledge-cards") {
    return LIUYAO_KNOWLEDGE_CARDS.length ? "active" : "missing";
  }
  if (assetId === "case-memory") {
    return LIUYAO_CASE_INDEX.length ? "active" : "missing";
  }
  if (assetId === "case-rule-cards") {
    return LIUYAO_CASE_RULE_CARDS.length ? "active" : "missing";
  }
  return "active";
}

function summarizeByLayer(entries) {
  const buckets = new Map();
  for (const entry of entries) {
    if (!buckets.has(entry.layer)) buckets.set(entry.layer, { layer: entry.layer, count: 0, full: 0, partial: 0 });
    const current = buckets.get(entry.layer);
    current.count += 1;
    if (entry.portability === "full") current.full += 1;
    if (entry.portability === "partial") current.partial += 1;
  }
  return Array.from(buckets.values());
}

function summarizeByPortability(entries) {
  return entries.reduce(
    (accumulator, entry) => {
      accumulator[entry.portability] = (accumulator[entry.portability] || 0) + 1;
      return accumulator;
    },
    { full: 0, partial: 0 },
  );
}

export function renderLiuyaoModelAssetsLedgerMarkdown(ledger) {
  const lines = [
    "# 六爻模型无关资产清单",
    "",
    `- 生成时间：${ledger.generatedAt}`,
    `- 资产项总数：${ledger.summary.assets}`,
    `- 结构化规则条数：${ledger.summary.structuredRuleCount}`,
    `- 正式知识卡：${ledger.summary.knowledgeCardCount}`,
    `- 类似卦例记忆卡：${ledger.summary.caseMemoryCount}`,
    `- 案例规则卡：${ledger.summary.caseRuleCardCount}`,
    `- 知识域数：${ledger.summary.domainCount}`,
    "",
    "## 这份清单回答什么",
    "",
    "- 它回答的是：如果以后换模型，哪些六爻知识和判断骨架可以被新模型直接继承。",
    "- 只要知识已经落进规则文件、知识卡片、案例记忆、案例规则卡或结构化判断逻辑，就不依赖当前模型的“临时记住”。",
    "- `full` 表示换模型后可直接继承；`partial` 表示资产本身可继承，但效果仍部分取决于新模型对 prompt/context 的遵循度。",
    "",
    "## 分层概况",
    "",
    "| 层级 | 资产数 | full | partial |",
    "| --- | ---: | ---: | ---: |",
  ];

  for (const layer of ledger.byLayer) {
    lines.push(`| ${layer.layer} | ${layer.count} | ${layer.full} | ${layer.partial} |`);
  }

  lines.push("", "## 资产明细", "", "| 资产 | 层级 | 可继承性 | 状态 | 路径 | 说明 |", "| --- | --- | --- | --- | --- | --- |");

  for (const entry of ledger.entries) {
    lines.push(`| ${entry.title} | ${entry.layer} | ${entry.portability} | ${entry.status} | ${entry.path} | ${entry.note} |`);
  }

  lines.push("", "## 当前判断", "");
  lines.push("- 当前已经有一批真正模型无关的六爻资产：规则骨架、知识卡、案例记忆、案例规则卡、装卦与判断引擎。");
  lines.push("- 真正还会受模型影响的，主要是 prompt 接入层和最后的人话组织层。");
  lines.push("- 所以后续继续“吃透资料”的重点，应该是把更多知识往 `full` 资产里沉，而不是只让模型在对话里临时理解。");

  return `${lines.join("\n")}\n`;
}
