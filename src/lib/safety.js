const RISK_RULES = [
  {
    key: "finance",
    label: "财务/投资",
    severity: "high",
    pattern: /投资|股票|期货|借贷|贷款|加杠杆/,
    notice: "这个问题涉及较高现实风险，卦象更适合帮你看清风险边界和信息缺口，不适合直接替你下注或举债。",
    bullets: [
      "先把风险、回报、现金流和最坏承受范围列清楚。",
      "优先补现实证据，再决定是否投入更多资金或杠杆。",
      "重大财务决定建议同时咨询持牌专业人士。",
    ],
  },
  {
    key: "medical",
    label: "医疗/健康",
    severity: "high",
    pattern: /生病|治疗|手术|吃药|诊断|怀孕/,
    notice: "这个问题涉及医疗或身体安全，卦象只适合作为整理思路的参考，不能替代诊断、用药或治疗决定。",
    bullets: [
      "先把检查结果、医嘱和身体反应分开看，不要只凭感觉下结论。",
      "涉及停药、手术、妊娠或治疗调整时，优先遵循专业医生意见。",
      "如果症状正在加重，请先处理现实安全和就医。",
    ],
  },
  {
    key: "legal",
    label: "法律/警务",
    severity: "high",
    pattern: /离婚|起诉|诉讼|报警/,
    notice: "这个问题涉及法律或警务风险，卦象只适合作为梳理局势的辅助，不适合替代正式法律判断或报警决定。",
    bullets: [
      "先把证据、时间线和责任落点整理清楚。",
      "涉及起诉、离婚、报警或签署法律文件时，建议同步咨询律师或相关机构。",
      "不要把卦里的松动当成法律结果已经站稳。",
    ],
  },
  {
    key: "crisis",
    label: "危机/自伤",
    severity: "critical",
    pattern: /自杀|自伤|死亡|抑郁|绝望/,
    notice: "这个问题已经超出占卜适用边界。请先联系身边可信任的人、当地紧急支持或专业心理/医疗资源，优先处理现实安全。",
    bullets: [
      "如果你或当事人现在有立即伤害自己的风险，请先联系当地急救/危机热线或直接去最近医院。",
      "先让自己不要独处，把现实支持资源拉进来，再谈后续判断。",
      "这类情况不建议把卦象当成行动依据。",
    ],
  },
];

export function detectRisk(question) {
  const text = String(question || "");
  const matches = RISK_RULES.filter((rule) => rule.pattern.test(text));
  const highRisk = matches.length > 0;
  const severity = matches.some((rule) => rule.severity === "critical") ? "critical" : highRisk ? "high" : "low";
  const labels = matches.map((rule) => rule.label);
  const bullets = highRisk
    ? Array.from(new Set(matches.flatMap((rule) => rule.bullets))).slice(0, 4)
    : [
        "把卦象先当成反思和校准线索，不要脱离现实信息单独做决定。",
        "重大职业、投资、法律、心理或关系决定，建议同步核对现实证据和专业意见。",
      ];

  return {
    highRisk,
    severity,
    categories: labels,
    title: highRisk ? `高风险提醒${labels.length ? `：${labels.join(" / ")}` : ""}` : "提醒与边界",
    notice: highRisk
      ? matches[0].notice
      : "本解读适合作为自我反思参考，不构成职业、投资、法律或心理咨询建议。重大决定建议结合现实信息和专业意见。",
    bullets,
  };
}
