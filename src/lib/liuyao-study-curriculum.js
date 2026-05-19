export function buildLiuyaoStudyCurriculum({ ledger }) {
  const domainCoverage = Array.isArray(ledger?.domainCoverage) ? ledger.domainCoverage : [];
  const entries = Array.isArray(ledger?.entries) ? ledger.entries : [];

  const domains = domainCoverage
    .map((domain) => ({
      ...domain,
      priority: scoreDomainPriority(domain),
      focus: recommendDomainFocus(domain),
      sources: rankSourcesForDomain(
        entries.filter((entry) => Array.isArray(entry.domains) && entry.domains.includes(domain.id)),
      ),
    }))
    .sort((a, b) => b.priority - a.priority || a.name.localeCompare(b.name, "zh-Hans-CN"));

  const phases = [
    {
      id: "phase-1",
      name: "规则骨架补完",
      domains: domains.filter((domain) => ["foundation", "yongshen", "strength", "timing"].includes(domain.id)),
    },
    {
      id: "phase-2",
      name: "案例体系内化",
      domains: domains.filter((domain) => ["examples"].includes(domain.id)),
    },
    {
      id: "phase-3",
      name: "领域断法扩展",
      domains: domains.filter(
        (domain) => !["foundation", "yongshen", "strength", "timing", "examples"].includes(domain.id),
      ),
    },
  ];

  return {
    generatedAt: new Date().toISOString(),
    totalDomains: domains.length,
    phases,
  };
}

function scoreDomainPriority(domain) {
  let score = 0;
  score += domain.structured ? 1 : 0;
  score += domain.core * 4;
  score += domain.retrievalOnly * 1;
  score += (domain.knowledgeCards || 0) * 2;
  score += (domain.caseRuleCards || 0) * 3;
  score -= domain.unavailable * 2;

  if (["foundation", "yongshen", "strength", "timing"].includes(domain.id)) score += 50;
  if (domain.id === "examples") score += 30;
  if (["relationship", "health", "travel", "lawsuit", "property"].includes(domain.id)) score += 10;

  return score;
}

function recommendDomainFocus(domain) {
  const layeredHint =
    domain.caseRuleCards > 0
      ? "当前已沉淀出案例规则卡，下一步应继续把它们反哺成更硬的结构化判断件。"
      : domain.knowledgeCards > 0
        ? "当前已有正式知识卡，下一步应继续补案例记忆和案例规则层。"
        : "当前主要还是资料覆盖，下一步要先做正式知识卡。";
  if (domain.id === "foundation") return `继续把装卦、六亲、六神、纳甲、世应全部做成可计算规则。${layeredHint}`;
  if (domain.id === "yongshen") return `继续补用神不现、两现、伏飞、生克链和题型取用神优先级。${layeredHint}`;
  if (domain.id === "strength") return `继续补旺衰、月日作用、暗动、墓绝、回头生克的硬判断。${layeredHint}`;
  if (domain.id === "timing") return `继续补应期优先级，避免在信号不硬时过度报月份。${layeredHint}`;
  if (domain.id === "examples") return `把高价值卦例做成案例索引和反例库，服务校验与回归。${layeredHint}`;
  return `先做该知识域的规则清单，再做案例索引，最后再接入结论层。${layeredHint}`;
}

function rankSourcesForDomain(entries) {
  return entries
    .slice()
    .sort((a, b) => scoreSource(a) - scoreSource(b))
    .map((entry) => ({
      filename: entry.filename,
      absorptionStatus: entry.absorptionStatus,
      coreRole: entry.coreRole || "",
      note: entry.note,
    }));
}

function scoreSource(entry) {
  const order = {
    structured_rules: 0,
    core_retrieval: 1,
    retrieval_only: 2,
    core_missing_text: 3,
    unavailable: 4,
  };
  return (order[entry.absorptionStatus] ?? 9) * 1000 - (entry.coreBoost || 0);
}

export function renderLiuyaoStudyCurriculumMarkdown(curriculum) {
  const lines = [
    "# 六爻资料内化课程表",
    "",
    `- 生成时间：${curriculum.generatedAt}`,
    `- 知识域数量：${curriculum.totalDomains}`,
    "",
    "这份课程表的目的不是列文件，而是约束后续工作：所有开发都要先回答“这条规则来自哪份资料、属于哪个知识域、是否已经真正内化”。",
  ];

  for (const phase of curriculum.phases) {
    lines.push("", `## ${phase.name}`, "");
    for (const domain of phase.domains) {
      lines.push(`### ${domain.name}`);
      lines.push(`- 当前成熟度：${domain.maturity}`);
      lines.push(`- 当前重点：${domain.focus}`);
      lines.push(`- 覆盖概况：已结构化 ${domain.structured} / 知识卡 ${domain.knowledgeCards || 0} / 案例规则卡 ${domain.caseRuleCards || 0} / 核心资料 ${domain.core} / 仅检索 ${domain.retrievalOnly} / 不可用 ${domain.unavailable}`);
      if (domain.sources.length) {
        lines.push("- 优先资料：");
        for (const source of domain.sources.slice(0, 6)) {
          lines.push(`  - ${source.filename}（${source.absorptionStatus}${source.coreRole ? ` / ${source.coreRole}` : ""}）`);
        }
      }
      lines.push("");
    }
  }

  return `${lines.join("\n")}\n`;
}
