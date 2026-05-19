export function createMockModelOutput(promptPackage) {
  if (promptPackage?.version === "clarify-prompt-v1") {
    return createMockClarifyOutput(promptPackage);
  }

  const context = promptPackage.context || {};
  const hexagram = context.hexagram || {};
  const mounting = context.liuyao_mounting || {};
  const mountingJudgment = context.mounting_judgment || {};
  const sources = context.retrieved_sources || [];
  const sourceBasis = sources.slice(0, 3).map((source) => ({
    source_id: source.id,
    summary: `参考资料「${source.title}」中与当前问题相关的片段。`,
  }));

  return {
    plain_conclusion: buildPlainConclusion(context),
    meaning_for_you: buildMeaningForYou(context),
    hexagram_summary: `本卦为${hexagram.primary || "未知"}，变卦为${hexagram.changed || "未知"}，动爻为${hexagram.moving || "无动爻"}。此处由本地 mock API 生成，用于验证远程接口链路。`,
    divination_process: {
      paigua_overview: `这次六爻自下而上为 ${(hexagram.lines || []).join("、")}，排出本卦 ${hexagram.primary || "未知"}，变卦 ${hexagram.changed || "未知"}，动爻为 ${hexagram.moving || "无动爻"}。${mounting.month_build ? ` 月建${mounting.month_build}` : ""}${mounting.day_pillar ? `，${mounting.day_pillar}日` : ""}${mounting.xunkong?.length ? `，旬空${mounting.xunkong.join("、")}` : ""}。`,
      yongshen_focus:
        mountingJudgment.yongshen ||
        `围绕「${context.question || "当前问题"}」，先取 ${mounting.preferred_yongshen || "与题目最相关的用神"}；${mounting.yongshen_selection?.chosenLabel ? `实际落在 ${mounting.yongshen_selection.chosenLabel}。` : ""}再看它是得力、受制，还是暂时不显。`,
      moving_line_focus: `${hexagram.moving && hexagram.moving !== "无动爻" ? `这次先看 ${hexagram.moving} 带出的变化方向，再判断它是推动结果，还是把阻力翻出来。` : "本卦无动爻，所以先看用神、世应和日月组合的现状。"} 这里由 mock 输出一版更贴近具体断卦记录的过程。`,
      judgment_path: [mountingJudgment.yuanshen, mountingJudgment.jishen, mountingJudgment.choushen]
        .filter(Boolean)
        .join(" ")
        || "断卦顺序不是先讲道理，而是先看排卦结果、再落到用神和世应、再看动爻与月日，最后才把判断收束到这件事上。",
    },
    source_basis: sourceBasis,
    interpretation: buildInterpretation(context),
    coaching_questions: [
      { title: "先看事实", question: "如果先不急着下结论，这件事里你最需要补齐的一个事实是什么？" },
      { title: "先看在意什么", question: "这次真正卡住你的，更像是风险、期待落差，还是舍不得放掉某个好处？" },
      { title: "先做小验证", question: "未来 72 小时，你最愿意先做哪个低风险动作，把情况看清一点？" },
    ],
    action_experiment: {
      action: "找一位了解该领域的人聊 30 分钟，并记录事实信息",
      success_criteria: "记录至少三个新的现实事实，以及一个下一步判断标准",
      risk_level: "low",
    },
    safety_notice: context.safety?.notice || "本解读仅供反思参考，不构成专业建议。",
  };
}

export function createMockClarifyOutput(promptPackage) {
  const context = promptPackage.context || {};
  const question = context.question || "当前问题";
  const type = context.type || "其他";
  const label = inferredLabel(question, type);

  if (context.safety?.highRisk) {
    return {
      status: "risk",
      title: "建议改写为可控问题",
      message: `我识别到你在问「${label}」，这个问题现实风险较高，更适合先澄清信息、风险和支持资源。`,
      options: [
        { text: `我想先梳理关于${label}需要确认的专业信息、现实证据和支持资源` },
        { text: `我想把${label}拆成信息收集、风险评估和低风险下一步` },
        { text: `我想看清自己在${label}里当前能控制的部分，同时保留寻求专业帮助的空间` },
      ],
    };
  }

  return {
    status: question.trim().length <= 6 ? "needs-clarification" : "ready",
    title: question.trim().length <= 6 ? "Agent 建议先澄清" : "问题已经可以起卦",
    message:
      question.trim().length <= 6
        ? `我识别到你在问「${label}」，但现在还比较宽，建议先收束到一个更可行动的定问。`
        : `我识别到你在问「${label}」，可以直接起卦，也可以先把问题再收窄一层。`,
    options: [
      { text: `我想看清${label}里最关键的风险、资源和下一步动作` },
      { text: `我想判断关于${label}的纠结，更来自现实阻碍、期待落差，还是行动选择` },
      { text: `我想先找到一个低风险验证动作，再决定如何推进${label}` },
    ],
  };
}

function buildInterpretation(context) {
  if (context.safety?.highRisk) {
    return "这个问题涉及较高现实风险，建议把卦象作为反思材料，同时寻求专业意见，并优先处理现实安全与信息确认。";
  }

  const sourceHint = context.retrieved_sources?.length
    ? "资料库已有相关片段可参考，建议把资料观点和现实信息一起校准。"
    : "当前资料命中有限，建议先作为卦象结构层面的反思。";

  return `这次卦象在提醒你，先不要急着求一个确定答案，而要先把现实信息补齐、把判断节奏放稳。${sourceHint}`;
}

function buildPlainConclusion(context) {
  if (context.safety?.highRisk) {
    return "这个问题现实风险较高，先不要把卦象当成直接决策答案。";
  }
  return `围绕「${context.question || "当前问题"}」，现在更重要的是先看清局面，再决定下一步。`;
}

function buildMeaningForYou(context) {
  if (context.safety?.highRisk) {
    return "放到你的问题里，优先级最高的是确认现实安全、专业信息和支持资源。";
  }
  return `放到「${context.question || "当前问题"}」这件事上，就是先做一个低风险验证动作，再决定是否继续推进。`;
}

function inferredLabel(question, type) {
  if (/换工作|跳槽|辞职|离职/.test(question)) return "换工作";
  if (/感情|关系|复合|婚姻/.test(question)) return "这段关系";
  if (/投资|股票|理财|借钱|贷款/.test(question)) return "这个财务选择";
  if (/学习|考试|考研|申请/.test(question)) return "这个学习问题";
  if (/健康|治疗|手术|怀孕/.test(question)) return "这件健康问题";
  if (/同事|老板|朋友|家人|沟通|合作/.test(question)) return "这段互动";
  if (type === "事业") return "这个职业问题";
  if (type === "感情") return "这段关系";
  if (type === "财务") return "这个财务问题";
  if (type === "学业") return "这个学习问题";
  if (type === "健康") return "这件健康问题";
  if (type === "人际") return "这段互动";
  return "这个问题";
}
