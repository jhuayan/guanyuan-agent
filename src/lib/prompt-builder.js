import { buildHexagram } from "./hexagram.js";
import { buildMountingJudgment, buildRuleDrivenJudgmentNarrative } from "./agent.js";
import { buildHandbookGuidance } from "./liuyao-handbook.js";
import { buildStructuredJudgment } from "./liuyao-judgment.js";
import { buildLiuyaoMounting } from "./liuyao-mounting.js";
import { detectRisk } from "./safety.js";

export function buildPromptPackage(
  {
    question,
    type,
    lines,
    retrievedSources = [],
    originalQuestion = "",
    clarifiedQuestion = "",
    handbookGuidance = null,
    retrievalStrategy = "",
    retrievalProfile = "",
    liuyaoMounting = null,
    mountingJudgment = null,
    structuredJudgment = null,
    createdAt = "",
  },
  options = {}
) {
  const {
    sourceExcerptLimit = 0,
    includeJudgment = true,
    includeImage = true,
    includeMovingLineTexts = true,
  } = options;
  const effectiveQuestion = clarifiedQuestion || question;
  const rootQuestion = originalQuestion || effectiveQuestion;
  const hexagram = buildHexagram(lines);
  const risk = detectRisk(rootQuestion);
  const handbook = handbookGuidance || buildHandbookGuidance({ question: effectiveQuestion, type, lines });
  const mounting =
    liuyaoMounting ||
    buildLiuyaoMounting({
      question: effectiveQuestion,
      type,
      lines,
      createdAt,
    });
  const judgment = mountingJudgment || buildMountingJudgment(mounting, effectiveQuestion);
  const structured =
    structuredJudgment ||
    buildStructuredJudgment({
      mounting,
      question: effectiveQuestion,
      type,
    });
  const judgmentNarrative = buildRuleDrivenJudgmentNarrative({
    question: effectiveQuestion,
    type,
    mounting,
    structuredJudgment: structured,
  });
  const sourceContext = retrievedSources.map((source, index) => ({
    id: source.chunkId || `source-${index + 1}`,
    title: source.title,
    filename: source.filename || "",
    category: source.category || "unknown",
    library_tier: source.libraryTier || "",
    core_role: source.coreRole || "",
    retrieval_strategy: source.retrievalStrategy || "",
    matched_terms: source.matchedTerms || [],
    score: source.score || 0,
    excerpt: clipText(source.body, sourceExcerptLimit),
  }));

  const context = {
    question: effectiveQuestion,
    original_question: rootQuestion !== effectiveQuestion ? rootQuestion : "",
    clarified_question: effectiveQuestion,
    type,
    hexagram: {
      lines,
      changed_lines: hexagram.changedLines,
      primary: hexagram.primary,
      changed: hexagram.changed,
      moving: hexagram.moving,
      primary_number: hexagram.primaryInfo.number,
      changed_number: hexagram.changedInfo.number,
      judgment: includeJudgment ? hexagram.primaryInfo.judgment : "",
      image: includeImage ? hexagram.primaryInfo.image : "",
      moving_line_texts: includeMovingLineTexts ? movingLineTexts(hexagram) : [],
    },
    retrieved_sources: sourceContext,
    retrieval_strategy: retrievalStrategy || sourceContext[0]?.retrieval_strategy || "",
    retrieval_profile: retrievalProfile || sourceContext[0]?.retrieval_profile || "",
    handbook_guidance: handbook,
    liuyao_mounting: serializeMountingForPrompt(mounting),
    mounting_judgment: serializeMountingJudgment(judgment),
    judgment_narrative: judgmentNarrative,
    structured_judgment: serializeStructuredJudgment(structured),
    safety: risk,
  };

  return {
    version: "prompt-package-v1",
    messages: [
      { role: "system", content: systemPrompt() },
      { role: "developer", content: developerPrompt() },
      { role: "user", content: userPrompt(context) },
    ],
    context,
    expected_schema: expectedSchema(),
  };
}

function systemPrompt() {
  return [
    "你是一个以《周易》六爻起卦为基础，并结合教练式沟通的文化反思 Agent。",
    "你不能自行编造摇卦结果，必须使用提供的卦象、动爻、卦辞、爻辞和资料来源。",
    "你要将卦象作为反思入口，而不是命令或确定预测。",
    "涉及医疗、法律、投资、心理健康等高风险问题时，必须提醒用户寻求专业意见。",
  ].join("\n");
}

function developerPrompt() {
  return [
    "输出必须是 JSON，不要输出 Markdown。",
    "只允许使用以下顶层键名：plain_conclusion、meaning_for_you、hexagram_summary、divination_process、source_basis、interpretation、coaching_questions、action_experiment、safety_notice。",
    "source_basis 必须是数组；coaching_questions 必须是数组；action_experiment 必须包含 action、success_criteria、risk_level。",
    "divination_process 必须是对象，并包含 paigua_overview、yongshen_focus、moving_line_focus、judgment_path 四个键。",
    "如果提供了 retrieved_sources，source_basis 必须优先使用这些资料；当资料不少于 2 条时，尽量给出 2 到 3 条资料依据。",
    "source_basis 里的 source_id 必须来自 retrieved_sources.id；summary 不能只写标题，必须写出这条资料里与你判断相关的具体点。",
    "如果 retrieved_sources 中带有 matched_terms、library_tier、core_role，请把这些信息吸收进判断，但不要原样机械复述字段名。",
    "如果提供了 handbook_guidance，请把它当作断卦顺序提示：先围绕 preferred_yongshen，再看旺衰、动静、世应与场景规则，不要只做泛泛总结。",
    "如果提供了 handbook_guidance.timing_progression，请把它当作应期优先级手册：先分正式节点和最终落地，再按硬信号与点月顺序判断，不要把节点月直接写成最后结果月。",
    "如果提供了 handbook_guidance.conflict_priority，请把它当作多信号冲突时的总裁决顺序：先看有没有资格谈结果，再分谁在主导，再分节点与落地，最后才谈时间。",
    "如果提供了 handbook_guidance.knowledge_cards，请把它当作已经内化过的知识卡片。优先吸收其中的断法句，而不是临时发明一套说法。",
    "如果某些 knowledge_cards 带有 learned_from_cases=true，说明它们是从类似卦例里沉淀出来的稳定教训；优先把它们当成经验校验，而不是孤立材料句子。",
    "如果提供了 handbook_guidance.knowledge_focus_order，请把它当作这次断卦最该先后展开的知识域顺序。",
    "如果提供了 handbook_guidance.knowledge_digest，请把它当作按知识域整理好的断法摘要。优先沿这些摘要组织判断顺序。",
    "如果提供了 handbook_guidance.case_index，请把它当作已内化的类似卦例索引。可以借它们提醒自己常见落点，但不要伪造未提供的具体案情。",
    "如果提供了 handbook_guidance.case_digest，请优先吸收其中的案例教训，用来校验这次判断有没有偏离常见断法。",
    "如果提供了 handbook_guidance.case_rules 或 case_rule_digest，请把它们当成已经从卦例里抽出来的稳定规则。优先参考这些规则，而不是只引用案例标题。",
    "如果提供了 liuyao_mounting，请把它当作已经装好的卦。divination_process 必须明确使用其中的月建、日辰旬空、世应、动爻、用神落点，不要只复述卦名。",
    "如果提供了 mounting_judgment，请把它当作已经整理好的断卦判断骨架。优先围绕其中的 用神 / 元神 / 忌神 / 仇神 去组织 yongshen_focus 和 judgment_path。",
    "如果提供了 judgment_narrative，请把它当作这一次卦的断语草案。interpretation 和 divination_process 要优先沿着这条判断链展开，而不是另起一套教学式说明。",
    "如果提供了 structured_judgment，请把它当作结构化判断结果。优先吸收其中的 世应关系、动爻重点、助力项、牵制项、structured_judgment.conflict_priority、structured_judgment.timing_progression、structured_judgment.stage_progression、structured_judgment.case_signals、structured_judgment.case_rule_signals 和 初步倾向。",
    "如果提供了 retrieval_strategy 和 retrieval_profile，请把它理解为资料进入场的方式说明：core-first 表示核心资料优先，full-library 表示全库检索对比。",
    "不要使用“必然”“一定”“注定”等绝对化表达。",
    "资料不足时要说明依据有限，不要编造典故或规则。",
    "如果同时提供了原始问题和澄清后的定问，请以澄清后的定问为主进行解释，并把原始问题作为理解背景。",
    "plain_conclusion 必须先用一句人话告诉用户“这件事现在最该怎么理解”，避免术语和古文口气，长度尽量控制在 20 到 30 个字。",
    "plain_conclusion 不能只是“先看清局面”“先补信息”“再决定下一步”这类放之四海而皆准的话，必须带出一个和资料或卦象直接相关的具体张力、卡点或趋势。",
    "plain_conclusion 中不要出现“本卦、变卦、动爻、爻辞、卦象、象征、显示、暗示”等术语。",
    "interpretation 要解释“这次卦象在提醒你什么”；meaning_for_you 要解释“放到你的问题里是什么意思”。",
    "meaning_for_you 最好以“放到你的问题里”开头，用 1 到 2 句话把提醒翻译成现实处境。",
    "meaning_for_you 不能只说“先验证、先确认、先观察”，要指出到底该确认哪类现实信息、哪种关系张力、哪一处流程卡点。",
    "interpretation 请用 2 到 3 句说明提醒，不要先复述主卦、变卦、爻辞；如果要交代这些依据，请放进 hexagram_summary。",
    "divination_process 要像老师在现场解卦，针对这一次具体卦来写，不要写成教学提纲。要让用户看到：这次怎么排出卦、用神落在哪里、动爻和世应怎样作用、最后为什么落到这个结论。",
    "如果 liuyao_mounting 中已经给出了 chosenLabel、month_build、day_pillar、xunkong、rows，请优先引用这些具体信息，例如“父母未土为用神，逢旬空”“世爻在四爻，月建辰土生扶”等。",
    "divination_process 里的 paigua_overview 和 judgment_path 可以出现卦象术语，但语气要像在记录这一次卦的判断过程，不要像在教别人怎么学六爻。",
    "当有资料来源时，meaning_for_you 和 action_experiment 至少各自体现一个资料里的具体点，不要只给放之四海而皆准的建议。",
    "coaching_questions 请写成 3 个继续思考的问题，像在陪用户往下想，不要写成空泛模板，也不要重复卦象术语。",
    "coaching_questions 的标题尽量短，优先使用“先看事实 / 先看在意什么 / 先做小验证”这类用户一眼能懂的表达。",
    "解释应包含人话结论、卦象提醒、现实含义、资料依据、教练式追问、行动实验和安全提醒。",
    "行动实验必须低风险、可验证，并适合在 72 小时内完成。",
    "请优先返回与 expected_schema 完全匹配的空格缩进 JSON 对象，不要改用中文键名。",
  ].join("\n");
}

function userPrompt(context) {
  return JSON.stringify(
    {
      task: "请基于以下起卦结果和资料来源，生成结构化解读。",
      style_requirement:
        "先讲用户一眼能懂的人话结论，再解释卦象提醒和现实含义，最后再给依据与行动。不要一上来复述主卦、变卦、动爻或爻辞。",
      source_requirement:
        "如果提供了资料来源，请先吸收 retrieved_sources.excerpt 里的具体信息，再形成判断。source_basis 不要只列标题，要概括这些资料里与你判断有关的具体点。",
      handbook_requirement:
        "如果提供了 handbook_guidance，请把它当作分析顺序提示，而不是装饰信息。优先围绕 preferred_yongshen、strength_checks 和 scenario_focus 组织判断。",
      handbook_timing_requirement:
        "如果提供了 handbook_guidance.timing_progression，请优先用它来区分：这次是在报正式节点，还是在报最终落地；没有解锁信号时，不把点月直接写成最后结果月。",
      handbook_conflict_requirement:
        "如果提供了 handbook_guidance.conflict_priority，请先按它分清：现在有没有资格谈结果、谁在主导、这是节点还是落地，最后再谈时间与成败。",
      knowledge_card_requirement:
        "如果提供了 handbook_guidance.knowledge_cards，请优先吸收这些知识卡片里的断法句，把它们自然转成这一次卦的判断链，不要原样照抄字段名。若某张卡 learned_from_cases=true，要把它当作类似卦例反复出现的经验教训。",
      knowledge_focus_requirement:
        "如果提供了 handbook_guidance.knowledge_focus_order，请优先沿这个顺序展开：先基础规则，再当前问题最相关的专项域，最后再落到案例印证。",
      knowledge_digest_requirement:
        "如果提供了 handbook_guidance.knowledge_digest，请优先顺着这些知识域摘要来组织断语，先基础规则，再题型落点，再案例印证。",
      case_index_requirement:
        "如果提供了 handbook_guidance.case_index 或 case_digest，请把它当作类似卦例的记忆索引。可以吸收其中的常见落点和教训，但不要把案例内容硬套成这一次的具体事实。",
      case_rule_requirement:
        "如果提供了 handbook_guidance.case_rules 或 case_rule_digest，请把它们当作已经从类似卦例里抽出来的稳定规则。优先沿这些规则组织判断，不要只停在“像某个案例”。",
      mounting_requirement:
        "如果提供了 liuyao_mounting，请优先把它视作已经装好的卦表。divination_process 要显式说出这一次卦里的用神落点、世应位置、月建/日辰/旬空或动爻里的至少两个关键事实。",
      mounting_judgment_requirement:
        "如果提供了 mounting_judgment，请把它当作老师已经整理出来的判断骨架。不要机械照抄，但要让 yongshen_focus 和 judgment_path 明显吸收这些判断。",
      judgment_narrative_requirement:
        "如果提供了 judgment_narrative，请把它当作这一次卦的断语草案。优先沿着它的顺序写，不要把结果改写成讲义口气。",
      structured_judgment_requirement:
        "如果提供了 structured_judgment，请优先参考 tendency、supports、constraints、shi_ying、structured_judgment.conflict_priority、structured_judgment.timing_progression、structured_judgment.stage_progression、structured_judgment.case_signals 和 structured_judgment.case_rule_signals。它们可以帮助你把结论写得更像断卦，而不是空泛建议。",
      retrieval_requirement:
        "如果提供了 retrieval_strategy，请意识到这次资料是按某种检索策略进入场的；不要忽略 core-first 与 full-library 的差异。",
      context,
      output_contract: {
        required_top_level_keys: [
          "plain_conclusion",
          "meaning_for_you",
          "hexagram_summary",
          "divination_process",
          "source_basis",
          "interpretation",
          "coaching_questions",
          "action_experiment",
          "safety_notice",
        ],
      },
    },
    null,
    2
  );
}

function expectedSchema() {
  return {
    plain_conclusion: "string",
    meaning_for_you: "string",
    hexagram_summary: "string",
    divination_process: {
      paigua_overview: "string",
      yongshen_focus: "string",
      moving_line_focus: "string",
      judgment_path: "string",
    },
    source_basis: [{ source_id: "string", summary: "string" }],
    interpretation: "string",
    coaching_questions: [{ title: "string", question: "string" }],
    action_experiment: {
      action: "string",
      success_criteria: "string",
      risk_level: "low | medium | high",
    },
    safety_notice: "string",
  };
}

function movingLineTexts(hexagram) {
  return hexagram.lines
    .map((value, index) => ({ value, index }))
    .filter((item) => item.value === 6 || item.value === 9)
    .map((item) => hexagram.primaryInfo.lineTexts[item.index])
    .filter(Boolean);
}

function clipText(text, limit) {
  if (!text || !limit || text.length <= limit) return text || "";
  return `${text.slice(0, limit).trim()}...`;
}

function serializeMountingForPrompt(mounting) {
  if (!mounting) return null;
  return {
    summary: mounting.summary || "",
    day_pillar: mounting.dayPillar || "",
    month_build: mounting.monthBuild || "",
    xunkong: mounting.xunkong || [],
    preferred_yongshen: mounting.preferredYongshen || "",
    yongshen_selection: mounting.yongshenSelection || null,
    primary: serializeMountingBoard(mounting.primary),
    changed: serializeMountingBoard(mounting.changed),
  };
}

function serializeMountingBoard(board) {
  if (!board) return null;
  return {
    name: board.name || "",
    palace: board.palace || "",
    palace_element: board.palaceElement || "",
    position: board.position || "",
    rows: (board.rows || []).map((row) => ({
      label: row.label,
      line_symbol: row.lineSymbol,
      moving: row.moving,
      branch: row.branch,
      branch_element: row.branchElement,
      six_kin: row.sixKin,
      six_spirit: row.sixSpirit,
      is_shi: row.isShi,
      is_ying: row.isYing,
      month_state: row.monthState,
      day_state: row.dayState,
      is_xunkong: row.isXunkong,
      month_broken: row.monthBroken || false,
      hidden_moving: row.hiddenMoving || false,
      day_broken: row.dayBroken || false,
      transform_effect: row.transformEffect || "",
      advance_retreat: row.advanceRetreat || "",
      role_tag: row.roleTag || "",
      hidden_spirit: row.hiddenSpirit
        ? {
            label: row.hiddenSpirit.label,
            six_kin: row.hiddenSpirit.sixKin,
            branch: row.hiddenSpirit.branch,
            branch_element: row.hiddenSpirit.branchElement,
            month_state: row.hiddenSpirit.monthState || "",
            day_state: row.hiddenSpirit.dayState || "",
            is_xunkong: row.hiddenSpirit.isXunkong || false,
          }
        : null,
      hidden_spirit_relation: row.hiddenSpiritRelation || "",
    })),
  };
}

function serializeMountingJudgment(judgment) {
  if (!judgment) return null;
  return {
    yongshen: judgment.yongshen || "",
    yuanshen: judgment.yuanshen || "",
    jishen: judgment.jishen || "",
    choushen: judgment.choushen || "",
  };
}

function serializeStructuredJudgment(judgment) {
  if (!judgment) return null;
  return {
    yongshen: judgment.yongshen || null,
    shi_ying: judgment.shiYing || null,
    moving_lines: judgment.movingLines || null,
    pair_signals: judgment.pairSignals || null,
    conflict_priority: judgment.conflictPriority || null,
    timing_progression: judgment.timingProgression || null,
    stage_progression: judgment.stageProgression || null,
    case_signals: judgment.caseSignals || null,
    case_rule_signals: judgment.caseRuleSignals || null,
    supports: judgment.supports || [],
    constraints: judgment.constraints || [],
    tendency: judgment.tendency || null,
  };
}
