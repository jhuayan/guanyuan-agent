import {
  buildLeadVerdict,
  buildRuleDrivenActionExperiment,
  buildRuleDrivenConclusion,
  buildRuleDrivenInterpretation,
  buildRuleDrivenMeaning,
  createReading,
} from "./agent.js";

export function parseModelJSON(raw) {
  if (typeof raw === "object" && raw !== null) return raw;
  if (typeof raw !== "string") {
    throw new Error("Model response must be a JSON string or object.");
  }

  const trimmed = raw.trim().replace(/^```json\s*/i, "").replace(/^```\s*/i, "").replace(/```$/i, "").trim();
  try {
    return JSON.parse(trimmed);
  } catch (error) {
    throw new Error(`Failed to parse model JSON: ${error.message}`);
  }
}

export function validateModelOutput(output) {
  const required = ["hexagram_summary", "interpretation", "coaching_questions", "action_experiment", "safety_notice"];
  const missing = required.filter((key) => output[key] == null);
  if (missing.length) {
    throw new Error(`Model output missing required field(s): ${missing.join(", ")}`);
  }
  if (!Array.isArray(output.coaching_questions)) {
    throw new Error("Model output coaching_questions must be an array.");
  }
  if (!output.action_experiment?.action || !output.action_experiment?.success_criteria) {
    throw new Error("Model output action_experiment is incomplete.");
  }
  if (output.divination_process != null && typeof output.divination_process !== "object") {
    throw new Error("Model output divination_process must be an object when provided.");
  }
}

export function mergeModelOutputWithReading({ payload, modelOutput }) {
  const output = parseModelJSON(modelOutput);
  validateModelOutput(output);
  const base = createReading(payload);
  const modelSourceBasis = normalizeSourceBasis(output.source_basis, payload.retrievedSources || []);
  const interpretation = finalizeInterpretation(
    output.interpretation || base.interpretation,
    base.interpretation,
    payload,
    modelSourceBasis,
    base
  );
  const divinationProcess = enhanceDivinationProcess(
    normalizeDivinationProcess(output.divination_process, base.divinationProcess),
    base
  );
  const plainConclusion = finalizePlainConclusion(
    output.plain_conclusion || firstSentence(output.interpretation) || "",
    base.plainConclusion,
    payload,
    modelSourceBasis,
    base
  );
  const meaningForYou = finalizeMeaningForYou(output.meaning_for_you || "", base.meaningForYou, payload, modelSourceBasis, base);
  const actionExperiment = finalizeActionExperiment(output.action_experiment, payload, modelSourceBasis, base);
  const leadVerdict = buildLeadVerdict({
    question: payload?.clarifiedQuestion || payload?.question || "",
    plainConclusion,
    resultBasis: base.resultBasis,
  });

  return {
    ...base,
    plainConclusion,
    leadVerdict,
    meaningForYou,
    lineText: output.hexagram_summary || base.lineText,
    divinationProcess,
    interpretation,
    coaching: output.coaching_questions.map((item) => ({
      title: item.title || "教练式追问",
      body: item.question || item.body || "",
    })),
    action: actionExperiment.action,
    criteria: actionExperiment.success_criteria,
    safetyNotice: output.safety_notice || base.safetyNotice,
    modelSourceBasis,
    modelOutput: output,
    liuyaoMounting: base.liuyaoMounting,
  };
}

function normalizeDivinationProcess(value, fallback) {
  const source = value && typeof value === "object" ? value : {};
  return {
    paiguaOverview: normalizeText(source.paigua_overview || source.paiguaOverview) || fallback?.paiguaOverview || "",
    yongshenFocus: normalizeText(source.yongshen_focus || source.yongshenFocus) || fallback?.yongshenFocus || "",
    movingLineFocus: normalizeText(source.moving_line_focus || source.movingLineFocus) || fallback?.movingLineFocus || "",
    judgmentPath: normalizeText(source.judgment_path || source.judgmentPath) || fallback?.judgmentPath || "",
  };
}

function enhanceDivinationProcess(process, base) {
  const mounting = base?.liuyaoMounting;
  const judgment = base?.mountingJudgment;
  const enhanced = { ...process };

  if (!mentionsKeyFacts(enhanced.paiguaOverview)) {
    enhanced.paiguaOverview = mergeProcessText(
      enhanced.paiguaOverview,
      buildMountingFactText(mounting)
    );
  }

  if (!mentionsJudgmentRoles(enhanced.yongshenFocus)) {
    enhanced.yongshenFocus = mergeProcessText(
      enhanced.yongshenFocus,
      [judgment?.yongshen, judgment?.yuanshen].filter(Boolean).join(" ")
    );
  }

  if (!mentionsKeyMovingFacts(enhanced.movingLineFocus)) {
    enhanced.movingLineFocus = mergeProcessText(
      enhanced.movingLineFocus,
      buildMovingFactText(mounting)
    );
  }

  if (!mentionsJudgmentRoles(enhanced.judgmentPath) || !mentionsMonthDayOrVoid(enhanced.judgmentPath)) {
    enhanced.judgmentPath = mergeProcessText(
      enhanced.judgmentPath,
      [judgment?.jishen, judgment?.choushen, buildMountingFactText(mounting)].filter(Boolean).join(" ")
    );
  }

  return enhanced;
}

function firstSentence(text) {
  const value = String(text || "").trim();
  if (!value) return "";
  const match = value.match(/^(.+?[。！？!?])/);
  return match ? match[1].trim() : value;
}

function normalizePlainConclusion(value, fallback) {
  const text = normalizeText(value);
  if (!text) return fallback;
  const compact = firstSentence(text);
  if (isTooAbstract(compact, { maxLength: 38, maxJargonCount: 0 })) {
    return fallback;
  }
  return compact;
}

function normalizeMeaningForYou(value, fallback) {
  const text = normalizeText(value);
  if (!text) return fallback;

  let compact = firstSentences(stripOpeners(text), 2);
  if (!/^放到/.test(compact)) {
    compact = `放到你的问题里，${stripMeaningLead(compact)}`;
  }

  if (isTooAbstract(compact, { maxLength: 88, maxJargonCount: 2 })) {
    return fallback;
  }
  return compact;
}

function finalizePlainConclusion(value, fallback, payload, sourceBasis, base) {
  const ruleGrounded = buildRuleGroundedConclusion(payload, base);
  if (ruleGrounded) {
    return ruleGrounded;
  }

  const normalized = normalizePlainConclusion(value, fallback);
  if (!looksGenericConclusion(normalized) && looksExplicitVerdict(normalized, payload)) {
    return normalized;
  }

  return buildSourceGroundedConclusion(payload, sourceBasis) || normalized;
}

function finalizeMeaningForYou(value, fallback, payload, sourceBasis, base) {
  const normalized = normalizeMeaningForYou(value, fallback);
  if (!looksGenericMeaning(normalized)) {
    return normalized;
  }

  return buildSourceGroundedMeaning(payload, sourceBasis) || buildRuleGroundedMeaning(payload, base) || normalized;
}

function finalizeActionExperiment(value, payload, sourceBasis, base) {
  const normalized = normalizeActionExperiment(value, {
    action: base?.action || "",
    success_criteria: base?.criteria || "",
  });
  if (!looksGenericAction(normalized.action, normalized.success_criteria)) {
    return normalized;
  }

  return buildSourceGroundedActionExperiment(payload, sourceBasis) || buildRuleGroundedActionExperiment(payload, base) || normalized;
}

function normalizeInterpretation(value, fallback) {
  const text = normalizeText(value);
  if (!text) return fallback;

  const stripped = stripOpeners(text);
  const plainSentence = findPlainSentence(stripped);
  if (plainSentence) return plainSentence;

  const compact = firstSentences(stripped, 2);
  if (isTooAbstract(compact, { maxLength: 140, maxJargonCount: 4 })) {
    return fallback;
  }
  return compact;
}

function normalizeActionExperiment(value, fallback) {
  const source = value && typeof value === "object" ? value : {};
  return {
    action: normalizeText(source.action || fallback?.action || ""),
    success_criteria: normalizeText(source.success_criteria || source.successCriteria || fallback?.success_criteria || ""),
    risk_level: normalizeText(source.risk_level || source.riskLevel || "low") || "low",
  };
}

function finalizeInterpretation(value, fallback, payload, sourceBasis, base) {
  const normalized = normalizeInterpretation(value, fallback);
  if (!looksGenericInterpretation(normalized)) {
    return normalized;
  }

  return buildSourceGroundedInterpretation(payload, sourceBasis) || buildRuleGroundedInterpretation(payload, base) || normalized;
}

function normalizeText(value) {
  return String(value || "")
    .replace(/\s+/g, " ")
    .replace(/[ \t]+([，。！？；：])/g, "$1")
    .trim();
}

function mergeProcessText(primary, fallback) {
  const lead = normalizeText(primary);
  const tail = normalizeText(fallback);
  if (!tail) return lead;
  if (!lead) return tail;
  if (lead.includes(tail) || tail.includes(lead)) return lead.length >= tail.length ? lead : tail;
  return `${lead} ${tail}`.trim();
}

function firstSentences(text, limit) {
  const value = normalizeText(text);
  if (!value) return "";
  const parts = splitSentences(value);
  return parts
    .slice(0, limit)
    .join("");
}

function splitSentences(text) {
  const value = normalizeText(text);
  return (value.match(/[^。！？!?]+[。！？!?]?/g) || [value]).map((item) => item.trim()).filter(Boolean);
}

function stripOpeners(text) {
  return normalizeText(text)
    .replace(/^您问[^。！？!?]*[。！？!?]\s*/u, "")
    .replace(/^你问[^。！？!?]*[。！？!?]\s*/u, "")
    .replace(/^(综合来看|整体来看|总的来说)[，,]?\s*/u, "")
    .trim();
}

function stripMeaningLead(text) {
  return normalizeText(text)
    .replace(/^(这意味着|意思是|也就是说|说明|提醒你|其实就是)[，,]?\s*/u, "")
    .trim();
}

function isTooAbstract(text, { maxLength, maxJargonCount }) {
  if (!text) return true;
  if (text.length > maxLength) return true;
  return jargonCount(text) > maxJargonCount;
}

function jargonCount(text) {
  const value = String(text || "");
  const patterns = [/本卦/g, /变卦/g, /动爻/g, /爻辞/g, /卦象/g, /主卦/g, /象征/g, /显示/g, /暗示/g];
  return patterns.reduce((count, pattern) => count + (value.match(pattern)?.length || 0), 0);
}

function findPlainSentence(text) {
  const sentences = splitSentences(text);
  for (let index = sentences.length - 1; index >= 0; index -= 1) {
    const candidate = stripOpeners(sentences[index]);
    if (candidate && candidate.length <= 28 && jargonCount(candidate) === 0) {
      return candidate;
    }
  }
  return "";
}

function looksGenericConclusion(text) {
  const value = normalizeText(text);
  if (!value) return true;
  return [
    /先看清局面，再决定下一步/u,
    /先把关键信息补齐/u,
    /^现在先别急着定结论。?$/u,
    /先观察，再行动/u,
    /^先看清局面。?$/u,
    /^再决定下一步。?$/u,
  ].some((pattern) => pattern.test(value));
}

function looksExplicitVerdict(text, payload) {
  const value = normalizeText(text);
  const question = normalizeText(payload?.clarifiedQuestion || payload?.originalQuestion || payload?.question || "");
  if (!value) return false;
  if (/结论先看：/u.test(value)) return true;
  if (/推迟|延期/u.test(question)) return /(会推迟|不会推迟)/u.test(value);
  if (/分红/u.test(question)) return /(能拿到分红|拿到分红，不成|拿不到分红)/u.test(value);
  if (/落户/u.test(question)) return /(落户能成|落户难成)/u.test(value);
  if (/项目|合作|成功|成吗|成不成|能成/u.test(question)) return /(能成|不成)/u.test(value);
  return /(成。|不成。|能。|不能。|会。|不会。)/u.test(value);
}

function looksGenericMeaning(text) {
  const value = normalizeText(text);
  if (!value) return true;
  return [
    /更适合先做一个小范围验证/u,
    /先去确认岗位、机会和风险/u,
    /先列清风险、回报和承受范围/u,
    /先弄清楚误解、立场和期待差/u,
    /先确认现实安全、专业信息和支持资源/u,
  ].some((pattern) => pattern.test(value));
}

function looksGenericInterpretation(text) {
  const value = normalizeText(text);
  if (!value) return true;
  return [
    /^可以先做低风险验证。?$/u,
    /^先观察，再行动。?$/u,
    /不要只盯着利好因素/u,
    /不要急于定论/u,
    /先分清哪些是现实信息/u,
    /边观察边校准/u,
  ].some((pattern) => pattern.test(value));
}

function looksGenericAction(action, criteria) {
  const merged = `${normalizeText(action)} ${normalizeText(criteria)}`.trim();
  if (!merged) return true;
  return [
    /找一位了解该领域的人聊 30 分钟/u,
    /记录至少三个新的现实事实/u,
    /记录至少三个现实反馈/u,
    /做一个低风险的信息验证动作/u,
    /访谈一位同业朋友/u,
  ].some((pattern) => pattern.test(merged));
}

function mentionsKeyFacts(text) {
  return mentionsMonthDayOrVoid(text) || /(世爻|应爻|用神|月建|日辰|旬空)/u.test(normalizeText(text));
}

function mentionsMonthDayOrVoid(text) {
  return /(月建|日辰|旬空|空亡|庚寅日|辰土)/u.test(normalizeText(text));
}

function mentionsJudgmentRoles(text) {
  return /(用神|元神|忌神|仇神)/u.test(normalizeText(text));
}

function mentionsKeyMovingFacts(text) {
  return /(动爻|发动|回头生|回头克|世应)/u.test(normalizeText(text));
}

function buildMountingFactText(mounting) {
  if (!mounting) return "";
  const parts = [];
  if (mounting.monthBuild) parts.push(`月建${mounting.monthBuild}`);
  if (mounting.dayPillar) parts.push(`${mounting.dayPillar}日`);
  if (mounting.xunkong?.length) parts.push(`旬空${mounting.xunkong.join("、")}`);
  const shiRow = mounting.primary?.rows?.find((row) => row.isShi);
  const yingRow = mounting.primary?.rows?.find((row) => row.isYing);
  if (shiRow) parts.push(`世爻在${formatRowFact(shiRow)}`);
  if (yingRow) parts.push(`应爻在${formatRowFact(yingRow)}`);
  return parts.join("，");
}

function buildMovingFactText(mounting) {
  const movingRows = (mounting?.primary?.rows || []).filter((row) => row.moving);
  if (!movingRows.length) return "";
  return `本卦发动重点在${movingRows.map((row) => formatRowFact(row)).join("、")}。`;
}

function formatRowFact(row) {
  return `${row.label}${row.sixKin}${row.branch}${row.branchElement}`;
}

function buildSourceGroundedConclusion(payload, sourceBasis) {
  const question = normalizeText(payload?.clarifiedQuestion || payload?.originalQuestion || payload?.question || "");
  const basisText = aggregateBasisText(sourceBasis);

  if (/分红|创业/u.test(question) && /(妻财|分红|让利|协调|相克|收获不直接)/u.test(basisText)) {
    return "结论先看：今年要顺利拿到分红，不成。关键卡点在分红规则、让利协调和兑现条件。";
  }
  if (/积分|落户/u.test(question) && /(顺势而为|真实不虚|证明文件|官方证明|自评分数|政策)/u.test(basisText)) {
    return "结论先看：今年落户能成。关键不在分数够不够，而在材料是否扎实、政策证明是否站得住。";
  }
  if (/积分|落户/u.test(question) && /(材料|拘系|受限|上六|最后阶段|差距|审核)/u.test(basisText)) {
    return "结论先看：今年落户能成。真正的卡点在材料和末段审核。";
  }
  if (/集中办公|推迟|办公/u.test(question) && /(无动爻|维持原状|稳定|暂无变化|不会推迟)/u.test(basisText)) {
    return "结论先看：5月集中办公不会推迟。当前更像按原计划走。";
  }
  if (/项目|老师|教练/u.test(question) && /(阻力|反对|警示|张力|相遇|官鬼)/u.test(basisText)) {
    return "结论先看：这个项目不成。关键阻力还没化开。";
  }
  if (/项目|老师|教练/u.test(question) && /(动爻|爻辞|关键一爻|关键信息|核心回应)/u.test(basisText)) {
    return "结论先看：这个项目能成。前提是你们能把真正顾虑聊透。";
  }
  if (/(相克|张力|协调|让利)/u.test(basisText)) {
    return "结论先看：这件事眼下不成。先把关系和规则谈清，再看结果。";
  }
  if (/(受限|拘系|材料|审核|差距)/u.test(basisText)) {
    return "结论先看：这件事能成。只是要先把卡点补齐。";
  }
  if (/(无动爻|稳定|原状|暂无变化)/u.test(basisText)) {
    return "结论先看：这件事不会突然变。当前更像按原节奏走。";
  }
  return "";
}

function buildRuleGroundedConclusion(payload, base) {
  return buildRuleDrivenConclusion({
    question: payload?.clarifiedQuestion || payload?.originalQuestion || payload?.question || "",
    type: payload?.type || "",
    mounting: payload?.liuyaoMounting || base?.liuyaoMounting || null,
    structuredJudgment: payload?.structuredJudgment || base?.structuredJudgment || null,
  });
}

function buildSourceGroundedMeaning(payload, sourceBasis) {
  const question = normalizeText(payload?.clarifiedQuestion || payload?.originalQuestion || payload?.question || "");
  const basisText = aggregateBasisText(sourceBasis);

  if (/分红|创业/u.test(question) && /(妻财|分红|让利|协调|相克|收获不直接)/u.test(basisText)) {
    return `放到「${question}」这件事上，重点不是先问能不能分，而是先谈清分配规则、利润归属和合作张力。`;
  }
  if (/积分|落户/u.test(question) && /(顺势而为|真实不虚|证明文件|官方证明|自评分数|政策)/u.test(basisText)) {
    return `放到「${question}」这件事上，重点不是继续猜概率，而是把材料真实性、政策对照和每一分的依据都坐实。`;
  }
  if (/积分|落户/u.test(question) && /(材料|拘系|受限|上六|最后阶段|差距|审核)/u.test(basisText)) {
    return `放到「${question}」这件事上，现在最该补的是材料、分数差距和最后审核环节，而不是空想概率。`;
  }
  if (/集中办公|推迟|办公/u.test(question) && /(无动爻|维持原状|稳定|暂无变化|不会推迟)/u.test(basisText)) {
    return `放到「${question}」这件事上，更像暂时维持原安排，你要尽快确认有没有正式变更通知。`;
  }
  if (/项目|老师|教练/u.test(question) && /(阻力|反对|警示|张力|相遇|官鬼)/u.test(basisText)) {
    return `放到「${question}」这件事上，真正的成败点不是想法够不够好，而是你能不能提前识别反对意见和合作阻力。`;
  }
  if (/项目|老师|教练/u.test(question) && /(动爻|爻辞|关键一爻|关键信息|核心回应)/u.test(basisText)) {
    return `放到「${question}」这件事上，真正要确认的不是愿景讲得多完整，而是对方最在意的顾虑会不会被说透。`;
  }
  if (/(相克|张力|协调|让利)/u.test(basisText)) {
    return `放到「${question}」这件事上，更该先把关系、分工或利益规则谈清，再判断结果会不会落下来。`;
  }
  if (/(受限|拘系|材料|审核|差距)/u.test(basisText)) {
    return `放到「${question}」这件事上，眼下更该补齐卡点和流程证据，而不是只盯着结果本身。`;
  }
  if (/(无动爻|稳定|原状|暂无变化)/u.test(basisText)) {
    return `放到「${question}」这件事上，当前更像按原节奏推进，你要确认的是是否真的出现了外部变更信号。`;
  }
  return "";
}

function buildSourceGroundedActionExperiment(payload, sourceBasis) {
  const question = normalizeText(payload?.clarifiedQuestion || payload?.originalQuestion || payload?.question || "");
  const basisText = aggregateBasisText(sourceBasis);

  if (/分红|创业/u.test(question) && /(妻财|分红|利润|规则|条款|财来财去|回头克)/u.test(basisText)) {
    return {
      action: "把分红机制、利润明细和预留资金单独列出来，和合伙人或财务核对一次关键条款。",
      success_criteria: "拿到一条明确的分红前提、一个金额口径，或发现一处需要继续澄清的条款。",
      risk_level: "low",
    };
  }
  if (/积分|落户/u.test(question) && /(材料|审核|证明|文书|政策|分数)/u.test(basisText)) {
    return {
      action: "重新核一次积分表和证明材料，把最可能卡审核的一项单独拎出来核对。",
      success_criteria: "明确一项材料缺口、一个审核节点，或纠正一处分数依据。",
      risk_level: "low",
    };
  }
  if (/集中办公|推迟|办公/u.test(question) && /(静卦|无动爻|旬空|出空|原计划|无变动)/u.test(basisText)) {
    return {
      action: "联系负责排期的人确认一次是否已有正式通知，重点问时间节点和前置条件有无变化。",
      success_criteria: "拿到一个正式答复、通知时间，或确认当前没有明确延期安排。",
      risk_level: "low",
    };
  }
  if (/项目|老师|教练/u.test(question) && /(伏神|兄弟|顾虑|资源|角色|阻力|合作)/u.test(basisText)) {
    return {
      action: "在正式谈项目前，先找一位关键相关方问清他最担心的顾虑、角色边界和资源预期。",
      success_criteria: "记录下 2 到 3 条具体顾虑，并知道哪一条最影响项目能不能继续。",
      risk_level: "low",
    };
  }
  return null;
}

function buildSourceGroundedInterpretation(payload, sourceBasis) {
  const question = normalizeText(payload?.clarifiedQuestion || payload?.originalQuestion || payload?.question || "");
  const basisText = aggregateBasisText(sourceBasis);

  if (/分红|创业/u.test(question) && /(妻财|回头克|受阻|规则|成本结构|财来财去|分红)/u.test(basisText)) {
    return "卦里更像不是没财意，而是财意受制，直接落袋不顺。真正卡住结果的，多半不是一句能不能分，而是规则、成本和利益分配有没有先说清。";
  }
  if (/积分|落户/u.test(question) && /(材料|审核|证明|父母爻|文书|政策|分数依据)/u.test(basisText)) {
    return "卦里更像把关键点压在文书和审核，而不是单纯的分数高低。你有条件可争，但真正决定成败的，是材料真实性、政策对照和审核节点能不能都站得住。";
  }
  if (/集中办公|推迟|办公/u.test(question) && /(静卦|无动爻|旬空|出空|维持等待|按原计划|无变动)/u.test(basisText)) {
    return "卦里更像维持原安排，而不是强烈改期。眼下有些空转和等待感，但它更像执行细节还在落位，不像已经形成明确的延期信号。";
  }
  if (/项目|老师|教练/u.test(question) && /(伏神|兄弟|回头克|资源分配|顾虑|反对|合作阻力)/u.test(basisText)) {
    return "卦里真正提醒的，不是项目想法本身够不够好，而是阻力和顾虑有没有提前浮出来。只要角色、资源或利益上的顾虑还没说透，表面顺畅也未必代表真能成。";
  }
  return "";
}

function buildRuleGroundedMeaning(payload, base) {
  return buildRuleDrivenMeaning({
    question: payload?.clarifiedQuestion || payload?.originalQuestion || payload?.question || "",
    type: payload?.type || "",
    mounting: payload?.liuyaoMounting || base?.liuyaoMounting || null,
    structuredJudgment: payload?.structuredJudgment || base?.structuredJudgment || null,
  });
}

function buildRuleGroundedInterpretation(payload, base) {
  return buildRuleDrivenInterpretation({
    question: payload?.clarifiedQuestion || payload?.originalQuestion || payload?.question || "",
    type: payload?.type || "",
    mounting: payload?.liuyaoMounting || base?.liuyaoMounting || null,
    structuredJudgment: payload?.structuredJudgment || base?.structuredJudgment || null,
  });
}

function buildRuleGroundedActionExperiment(payload, base) {
  const result = buildRuleDrivenActionExperiment({
    question: payload?.clarifiedQuestion || payload?.originalQuestion || payload?.question || "",
    type: payload?.type || "",
    mounting: payload?.liuyaoMounting || base?.liuyaoMounting || null,
    structuredJudgment: payload?.structuredJudgment || base?.structuredJudgment || null,
  });
  if (!result) return null;
  return {
    action: result.action,
    success_criteria: result.criteria,
    risk_level: "low",
  };
}

function aggregateBasisText(sourceBasis) {
  return normalizeText(
    (sourceBasis || [])
      .map((item) => item?.summary || "")
      .filter(Boolean)
      .join(" ")
  );
}

function normalizeSourceBasis(sourceBasis, retrievedSources) {
  const normalized = Array.isArray(sourceBasis)
    ? sourceBasis
        .map((item, index) => {
          if (!item || typeof item !== "object") return null;
          const sourceId = String(item.source_id || "").trim();
          const summary = normalizeText(item.summary || "");
          if (!sourceId && !summary) return null;
          return {
            source_id: sourceId || `source-${index + 1}`,
            summary,
          };
        })
        .filter(Boolean)
    : [];

  const meaningful = normalized.filter((item) => item.summary && item.summary !== item.source_id && !looksLikeTitleOnly(item));
  if (meaningful.length) {
    return meaningful;
  }

  return buildFallbackSourceBasis(retrievedSources);
}

function buildFallbackSourceBasis(retrievedSources) {
  return (retrievedSources || [])
    .slice(0, 3)
    .map((source, index) => {
      const matchedTerms = Array.isArray(source.matchedTerms) && source.matchedTerms.length
        ? `命中词：${source.matchedTerms.slice(0, 3).join("、")}。`
        : "";
      const excerpt = compactExcerpt(source.body || source.content || "");
      const summary = normalizeText(`${matchedTerms}${excerpt}`) || source.title || `资料 ${index + 1}`;
      return {
        source_id: source.chunkId || source.title || `source-${index + 1}`,
        summary,
      };
    })
    .filter((item) => item.summary);
}

function compactExcerpt(text) {
  const value = normalizeText(text)
    .replace(/\s+/g, " ")
    .replace(/[【\[][^【\]]*[】\]]/g, "")
    .trim();
  if (!value) return "";
  return value.length > 48 ? `${value.slice(0, 48).trim()}...` : value;
}

function looksLikeTitleOnly(item) {
  const summary = normalizeText(item.summary || "");
  const sourceId = normalizeText(item.source_id || "");
  if (!summary) return true;
  if (summary === sourceId) return true;
  return /\.pdf$|\.docx?$|\.pptx?$/i.test(summary);
}
