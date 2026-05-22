import { HEXAGRAM_NOTES, SOURCE_SEEDS } from "../data/hexagrams.js";
import { buildHexagram } from "./hexagram.js";
import { buildStructuredJudgment } from "./liuyao-judgment.js";
import { coachingQuestions, defaultActionExperiment } from "./coaching.js";
import { buildLiuyaoMounting } from "./liuyao-mounting.js";
import { detectRisk } from "./safety.js";

export function createReading({
  question,
  type,
  lines,
  sourceCount = 0,
  retrievedSources = [],
  originalQuestion = "",
  clarifiedQuestion = "",
  clarifyRoute = "direct",
  clarifyProvider = "",
  clarifyModel = "",
  clarifyAttemptModel = "",
  interpretRoute = "local",
  interpretProvider = "local-rules",
  interpretModel = "",
  interpretAttemptModel = "",
  retrievalStrategy = "",
  retrievalProfile = "",
  handbookGuided = false,
  handbookGuidance = null,
  now = new Date(),
}) {
  const effectiveQuestion = clarifiedQuestion || question;
  const rootQuestion = originalQuestion || effectiveQuestion;
  const hexagram = buildHexagram(lines);
  const risk = detectRisk(rootQuestion);
  const liuyaoMounting = buildLiuyaoMounting({
    question: effectiveQuestion,
    type,
    lines,
    createdAt: now.toISOString(),
  });
  const mountingJudgment = buildMountingJudgment(liuyaoMounting, effectiveQuestion);
  const structuredJudgment = buildStructuredJudgment({
    mounting: liuyaoMounting,
    question: effectiveQuestion,
    type,
  });
  const judgmentNarrative = buildRuleDrivenJudgmentNarrative({
    question: effectiveQuestion,
    type,
    mounting: liuyaoMounting,
    structuredJudgment,
  });
  const basis =
    hexagram.primaryInfo.note ||
    HEXAGRAM_NOTES[hexagram.primary] ||
    `${hexagram.primary}提示你先观察当前局面中的主导力量，再看动爻带出的变化方向。`;
  const changedBasis =
    hexagram.changedInfo.note ||
    HEXAGRAM_NOTES[hexagram.changed] ||
    `${hexagram.changed}可以作为后续趋势的参考，但更适合作为行动校准，而不是确定预测。`;
  const classicalText = buildClassicalText(hexagram);
  const divinationProcess = buildDivinationProcess({
    effectiveQuestion,
    type,
    hexagram,
    classicalText,
    handbookGuidance,
    liuyaoMounting,
    structuredJudgment,
  });
  const action =
    buildRuleDrivenActionExperiment({
      question: effectiveQuestion,
      type,
      mounting: liuyaoMounting,
      structuredJudgment,
    }) || defaultActionExperiment(type);
  const recheckSignal = buildRuleDrivenRecheckSignal({
    question: effectiveQuestion,
    type,
    mounting: liuyaoMounting,
    structuredJudgment,
  });
  const plainConclusion = buildPlainConclusion({
    risk,
    type,
    effectiveQuestion,
    hexagram,
    liuyaoMounting,
    structuredJudgment,
  });
  const resultBasis = buildRuleDrivenResultBasis({
    question: effectiveQuestion,
    type,
    mounting: liuyaoMounting,
    structuredJudgment,
  });
  const leadVerdict = buildLeadVerdict({
    question: effectiveQuestion,
    plainConclusion,
    resultBasis,
  });
  const meaningForYou = buildMeaningForYou({
    risk,
    type,
    effectiveQuestion,
    hexagram,
    liuyaoMounting,
    structuredJudgment,
  });
  const interpretation = buildInterpretation({
    risk,
    type,
    effectiveQuestion,
    hexagram,
    liuyaoMounting,
    structuredJudgment,
  });
  const conclusionSections = buildConclusionSections({
    question: effectiveQuestion,
    type,
    plainConclusion,
    resultBasis,
    meaningForYou,
    action: action.action,
    criteria: action.criteria,
    recheckSignal,
    structuredJudgment,
  });

  return {
    id: makeId(),
    question: effectiveQuestion,
    originalQuestion: rootQuestion !== effectiveQuestion ? rootQuestion : "",
    clarifiedQuestion: effectiveQuestion,
    clarifyRoute,
    clarifyProvider,
    clarifyModel,
    clarifyAttemptModel,
    type,
    lines: hexagram.lines,
    changedLines: hexagram.changedLines,
    primary: hexagram.primary,
    changed: hexagram.changed,
    primaryInfo: hexagram.primaryInfo,
    changedInfo: hexagram.changedInfo,
    moving: hexagram.moving,
    createdAt: now.toISOString(),
    liuyaoMounting,
    mountingJudgment,
    structuredJudgment,
    judgmentNarrative,
    sources: retrievedSources.length ? retrievedSources : SOURCE_SEEDS.slice(0, sourceCount ? 3 : 2),
    classicalText,
    divinationProcess,
    plainConclusion,
    resultBasis,
    leadVerdict,
    conclusionSections,
    meaningForYou,
    lineText: `${classicalText.summary} ${basis} 动爻为${hexagram.moving}，它们代表当前最需要被看见的变化点。变卦为${hexagram.changed}，${changedBasis}`,
    interpretation,
    coaching: coachingQuestions({ type, effectiveQuestion, risk }),
    safety: risk,
    safetyNotice: risk.notice,
    action: action.action,
    criteria: action.criteria,
    recheckSignal,
    status: "待复盘",
    interpretRoute,
    interpretProvider,
    interpretModel,
    interpretAttemptModel,
    retrievalStrategy,
    retrievalProfile,
    handbookGuided,
  };
}

export function buildLeadVerdict({ question = "", plainConclusion = "", resultBasis = "" } = {}) {
  const q = String(question || "");
  const conclusion = String(plainConclusion || "").trim();
  const basis = String(resultBasis || "").trim();
  const isTimingQuestion = /几月|几月份|什么时候|何时|多久|应期|获批|审批|批复|落地时间/u.test(q);

  if (!isTimingQuestion) {
    return rewriteGeneralLeadVerdict(q, conclusion, basis);
  }

  if (!basis) {
    return conclusion;
  }

  const strippedBasis = stripTimingBasisLead(basis);
  if (!strippedBasis) {
    return conclusion;
  }

  return rewriteTimingLeadVerdict(q, conclusion, strippedBasis);
}

export function buildMountingJudgment(mounting, effectiveQuestion) {
  const primaryRows = mounting?.primary?.rows || [];
  const chosenIndex = mounting?.yongshenSelection?.chosenIndex ?? -1;
  const chosenRow = chosenIndex >= 0 ? primaryRows[chosenIndex] : null;
  const hiddenYongshen = mounting?.yongshenSelection?.hiddenCandidate || null;
  const yuanshenRows = primaryRows.filter((row) => row.roleTag === "元神");
  const jishenRows = primaryRows.filter((row) => row.roleTag === "忌神");
  const choushenRows = primaryRows.filter((row) => row.roleTag === "仇神");

  return {
    yongshen: chosenRow
      ? `这次围绕「${effectiveQuestion}」先取 ${mounting.preferredYongshen}，实际落在 ${formatRowLabel(chosenRow)}。${describeRowState(chosenRow)}`
      : hiddenYongshen
        ? `这次围绕「${effectiveQuestion}」先取 ${mounting.preferredYongshen}，卦中不现，改从本宫首卦找伏神，落在 ${formatHiddenLabel(hiddenYongshen)}。${describeHiddenState(hiddenYongshen)}`
      : `这次围绕「${effectiveQuestion}」先取 ${mounting?.preferredYongshen || "世爻"} 为用神，再看它在卦里是否得力。`,
    yuanshen: yuanshenRows.length
      ? `元神重点看 ${formatRowList(yuanshenRows)}，它更像在给用神补气。${describeRoleInfluence(yuanshenRows, "元神")}`
      : "这卦里元神助力不算突出，重点还是先看用神自身状态和世应关系。",
    jishen: jishenRows.length
      ? `忌神落在 ${formatRowList(jishenRows)}，它更像这次判断里的直接牵制点。${describeRoleInfluence(jishenRows, "忌神")}`
      : "这卦里忌神牵制不算强，阻力更多要从动爻和现实流程里看。",
    choushen: choushenRows.length
      ? `仇神落在 ${formatRowList(choushenRows)}，它不一定直接压住结果，但会消耗节奏和稳定性。${describeRoleInfluence(choushenRows, "仇神")}`
      : "这卦里仇神消耗感不强，更关键的是先看用神和动爻是否同向。",
  };
}

function formatRowLabel(row) {
  return `${row.label}${row.sixKin}${row.branch}${row.branchElement}`;
}

function formatRowList(rows) {
  return rows
    .slice(0, 2)
    .map((row) => formatRowLabel(row))
    .join("、");
}

function describeRowState(row) {
  const parts = [];
  if (row.isShi) parts.push("临世");
  if (row.isYing) parts.push("临应");
  if (row.moving) parts.push("发动");
  if (row.hiddenMoving) parts.push("暗动");
  if (row.isXunkong) parts.push("逢旬空");
  if (row.monthBroken) parts.push("月破");
  if (row.dayBroken) parts.push("日破");
  if (row.monthState) parts.push(`月建${row.monthState}`);
  if (row.dayState) parts.push(`日辰${row.dayState}`);
  if (row.transformEffect) parts.push(row.transformEffect);
  if (row.advanceRetreat) parts.push(row.advanceRetreat);
  if (!parts.length) return "先看它和世应、动静的关系。";
  return `${parts.join("，")}。`;
}

function describeHiddenState(row) {
  const parts = [];
  if (row.isXunkong) parts.push("逢旬空");
  if (row.monthBroken) parts.push("月破");
  if (row.monthState) parts.push(`月建${row.monthState}`);
  if (row.dayState) parts.push(`日辰${row.dayState}`);
  return parts.length ? `${parts.join("，")}。` : "先看它后续能不能透出来。";
}

function formatHiddenLabel(row) {
  return `${row.label}${row.sixKin}${row.branch}${row.branchElement}`;
}

function describeRoleInfluence(rows, role) {
  const row = rows[0];
  if (!row) return "";
  const notes = [];
  if (row.moving) notes.push("又在发动");
  if (row.isXunkong) notes.push("但逢旬空");
  if (row.monthState) notes.push(`月建${row.monthState}`);
  if (row.dayState) notes.push(`日辰${row.dayState}`);
  if (!notes.length) {
    return role === "元神"
      ? "它更多像背景助力，需要结合动爻看它会不会真正落到现实。"
      : "它更多像背景因素，要看会不会被动爻或世应关系放大。";
  }
  return `这里它${notes.join("，")}。`;
}

export function createDemoCase() {
  return createReading({
    question: "我想看清换工作的时机和主要风险",
    type: "事业",
    lines: [7, 8, 9, 7, 7, 7],
  });
}

export function buildReadingFollowUpWelcome(record = null) {
  const question = record?.clarifiedQuestion || record?.question || "这次起卦的问题";
  const lead = record?.leadVerdict || record?.plainConclusion || "我会顺着这条卦继续往下拆。";
  return `围绕「${question}」，我们可以继续顺着这条卦往下问。我会尽量先按卦里的用神、世应、动爻和应期来回答，不重新起卦。先给你一个总抓手：${lead}`;
}

export function buildReadingFollowUpReply({ record = null, question = "", thread = [] } = {}) {
  const q = String(question || "").trim();
  if (!record) {
    return "这条卦的上下文我还没接住。先保留当前结果页，再围绕这一条卦继续问，我就能顺着拆。";
  }
  if (!q) {
    return "你可以直接问这条卦里的细节，比如：为什么说还没坐实、用神落在哪一爻、哪条动线在主导结果、我接下来该先盯哪一侧。";
  }

  const contextualQuestion = contextualizeFollowUpQuestion(q, thread);
  const lastAssistantReply = [...(thread || [])].reverse().find((entry) => entry?.role === "assistant" && entry.content)?.content || "";
  const lead = record.leadVerdict || record.plainConclusion || "";
  const basis = record.resultBasis || "";
  const interpretation = record.interpretation || "";
  const meaning = record.meaningForYou || "";
  const narrative = record.judgmentNarrative || "";
  const yongshen = record.mountingJudgment?.yongshen || "";
  const yuanshen = record.mountingJudgment?.yuanshen || "";
  const jishen = record.mountingJudgment?.jishen || "";
  const choushen = record.mountingJudgment?.choushen || "";
  const shiYing = record.structuredJudgment?.shiYing?.summary || "";
  const moving = record.structuredJudgment?.movingLines?.summary || "";
  const tendency = record.structuredJudgment?.tendency?.summary || "";
  const pairSignals = record.structuredJudgment?.pairSignals?.summary || "";
  const process = [
    record.divinationProcess?.paiguaOverview || "",
    record.divinationProcess?.yongshenFocus || "",
    record.divinationProcess?.movingLineFocus || "",
    record.divinationProcess?.judgmentPath || "",
  ].filter(Boolean).join(" ");
  const action = record.action || "";
  const criteria = record.criteria || "";
  const recheck = record.recheckSignal || "";
  const conflictPriority = record.structuredJudgment?.conflictPriority || {};
  const sourceTexts = [basis, yongshen, yuanshen, jishen, choushen, shiYing, moving, tendency, pairSignals, process, narrative, interpretation, meaning].filter(Boolean);
  const termExplanation = buildFollowUpTermExplanation(contextualQuestion, { basis, meaning, narrative, action, recheck });

  if (termExplanation) {
    return termExplanation;
  }

  if (/(前面不是|怎么又说|不是说.*有机会|不是说.*能谈|不是说.*可以动|不是说.*能成)/u.test(contextualQuestion)) {
    return joinFollowUpParts([
      "这两句放在这条卦里并不矛盾。卦里可以同时出现“有机会”和值得谨慎的卡点：前者说的是机会已经露头，后者说的是它还没自动坐实。",
      basis || narrative,
      "换句话说，这条卦不是在说完全没戏，而是在提醒你别把眼前的松动、能谈或先起动静，直接当成已经成局或已经落地。",
      action ? `所以更稳的落法还是先做这一步验证：${action}` : "",
    ]);
  }

  if (/(选a|选b|a和b|a还是b|A和B|A还是B|两个方案|两个选择|两个机会|哪个方案|哪个选择|哪个机会|如果我选|如果选这个|如果选那个)/u.test(contextualQuestion)) {
    return joinFollowUpParts([
      "如果要在两个选项里比，这条卦眼下更适合先比较：哪个选项更能顺着卦里的主导线和承接条件往下走，而不是只看哪个看起来更热闹。",
      basis || meaning || narrative,
      action ? `所以现实里先拿这一步去比两个选项会更稳：${action}` : "",
      recheck ? `如果其中一个选项更快出现这个坐实信号，它就更接近卦里真正能往下承住的那一边：${recheck}` : "",
    ]);
  }

  if (/(如果情况变了|如果已经变了|现在已经变了|如果对方已经松口|如果已经松口|如果我已经拿到正式节点|如果已经进正式节点|如果已经补齐材料|如果我已经推进了|如果现在已经有新进展)/u.test(contextualQuestion)) {
    return joinFollowUpParts([
      "如果现实里已经出现了新进展，这条卦就要回到“原来最薄的那一层有没有真的补上”来重看，而不是只因为气氛变热就直接改判。",
      recheck
        ? `这条卦里最先该拿来重看的，通常就是这条复核信号：${recheck}`
        : "这条卦里最先该重看的，通常是原来那条最容易让结果不稳的承接层。",
      basis || meaning || narrative,
      "如果新变化只是口头松动、阶段性推进，通常还只是过程更新；只有它真的补到了原来那条薄弱层，才更值得往更乐观的结果上调。",
    ]);
  }

  if (/(算过了没有|算通过了吗|正式通过了吗|通过了吗|算正式节点了吗|已经进正式节点了吗|已经落地了吗|算落地了吗|是不是已经稳了|已经稳了吗|现在稳了吗|到底算过了没有|到底算通过了吗)/u.test(contextualQuestion)) {
    const labels = inferTimingStageLabels(record.question || "");
    const settlementBoundary = buildDomainSpecificSettlementBoundary(record.question || "", record.structuredJudgment?.movingLines || "");
    const stageState = inferFollowUpStageState({
      lead,
      basis,
      meaning,
      recheck,
      question: record.question || "",
    });
    const sceneBridge = buildQuestionSceneBridge(record.question || "", record.structuredJudgment?.movingLines || {}, "unsettled");
    const targetBridge = buildQuestionSceneTargetBridge(record.question || "", record.structuredJudgment?.movingLines || {});

    if (stageState === "beforeFormal") {
      return joinFollowUpParts([
        buildFollowUpConflictAnchor({ record, mode: "gates" }),
        `按这条卦现在还不算真正进到「${labels.formalStage}」。`,
        `眼前更像只是先有松动、口头反馈或阶段性推进，离「${labels.formalStage}」本身还差一层。`,
        basis || meaning,
        sceneBridge,
        recheck ? `最稳的确认方式，还是继续盯这条复核信号：${recheck}` : "",
      ]);
    }

    if (stageState === "formalNotFinal") {
      return joinFollowUpParts([
        buildFollowUpConflictAnchor({ record, mode: "stage" }),
        `按这条卦现在更像已经碰到「${labels.formalStage}」，但这还不等于已经走到「${labels.finalStage}」。`,
        settlementBoundary.meaning || `也就是说，现在更像先过了前面的节点，但后面那一步还没真正坐实。`,
        basis || meaning,
        targetBridge,
        recheck ? `所以最该继续看的，不是“有没有松口”，而是会不会很快出现这个真正往后承住的信号：${recheck}` : "",
      ]);
    }

    if (stageState === "finalizing") {
      return joinFollowUpParts([
        buildFollowUpConflictAnchor({ record, mode: "stage" }),
        `按这条卦现在已经不只停在「${labels.formalStage}」，而是在往「${labels.finalStage}」逼近。`,
        `但就算走到这一步，我也不建议把“快成了”直接听成“百分之百已经定了”，最好还是拿现实里的最后承接信号再确认一次。`,
        basis || meaning,
        recheck ? `最值得盯的还是这条：${recheck}` : "",
      ]);
    }

    return joinFollowUpParts([
      buildFollowUpConflictAnchor({ record, mode: "stage" }),
      `顺着这条卦看，现在最关键的是先把「${labels.formalStage}」和「${labels.finalStage}」分开。`,
      `也就是说，先别急着把眼前的松动、受理、拍板、明确安排或继续承接，直接当成已经彻底过关。`,
      basis || meaning || narrative,
      recheck ? `如果后面很快出现这个信号，才更像真的往后面那一步走实了：${recheck}` : "",
    ]);
  }

  if (/(走到哪一步了|现在到哪一步了|现在走到哪一步了|目前走到哪一步了|卡在哪一步|差哪一层|离最后还差哪一层|离落地还差哪一层|还差哪一步|现在缺哪一层)/u.test(contextualQuestion)) {
    const labels = inferTimingStageLabels(record.question || "");
    const stageState = inferFollowUpStageState({
      lead,
      basis,
      meaning,
      recheck,
      question: record.question || "",
    });
    const stageSummary = describeFollowUpStage({
      question: record.question || "",
      movingLines: record.structuredJudgment?.movingLines || {},
      stageState,
      labels,
    });

    return joinFollowUpParts([
      buildFollowUpConflictAnchor({ record, mode: "stage" }),
      stageSummary.current,
      stageSummary.gap,
      basis || meaning || narrative,
      recheck ? `如果你要验证自己是不是已经跨过这一步，最值得继续盯的还是：${recheck}` : "",
    ]);
  }

  if (/(强推|硬推).*(卡在哪|卡在什么|会卡哪层|会卡在哪一层)|如果我现在强推|如果我硬推/u.test(contextualQuestion)) {
    const pushRisk = describePushRiskLayer({
      question: record.question || "",
      movingLines: record.structuredJudgment?.movingLines || {},
    });
    return joinFollowUpParts([
      buildFollowUpConflictAnchor({ record, mode: "dominant" }),
      `如果你现在强推，这条卦最容易卡住的，通常就是${pushRisk.layer}。`,
      pushRisk.explanation,
      basis || meaning || narrative,
      recheck ? `所以强推之前最值得先核的，还是这条会不会松开的信号：${recheck}` : "",
    ]);
  }

  if (/(如果我先补|先补材料|先补资源|先补安排|先把.*补齐|如果我先把.*补齐|补齐以后会不会变|补上以后会不会变|补完会不会变|那判断会不会变)/u.test(contextualQuestion)) {
    const remedyImpact = describeRemedyImpact({
      question: record.question || "",
      movingLines: record.structuredJudgment?.movingLines || {},
      recheck,
    });
    return joinFollowUpParts([
      buildFollowUpConflictAnchor({ record, mode: "gates" }),
      remedyImpact.opening,
      remedyImpact.condition,
      basis || meaning || narrative,
      recheck ? `最像“真的补到了位”的分界，通常还是这条：${recheck}` : "",
    ]);
  }

  if (/(哪个好|哪个更好|哪个更合适|哪个更稳|哪个更值得|相比|推进和.*比|现在推进和.*比|推进还是等|先等还是推进)/u.test(contextualQuestion)) {
    return joinFollowUpParts([
      "如果只顺着这条卦来比，眼下通常不是“哪个更猛”更合适，而是“哪个更顺卦里的承接条件”更合适。",
      action
        ? `就这条卦看，更稳的一侧通常是先按这个动作去验证：${action}`
        : "就这条卦看，更稳的一侧通常不是硬推，而是先把关键承接条件看实。",
      basis || meaning || narrative,
      recheck ? `如果后面出现这个信号，才说明可以把重心从“先验证”切到“继续推进”：${recheck}` : "",
    ]);
  }

  if (/(最该验证哪一句|最值得先验证哪一句|哪一句最值得我先验证|优先验证哪一句|先验证什么|最该先盯什么|哪一句最关键|哪句最关键)/u.test(contextualQuestion)) {
    return joinFollowUpParts([
      recheck
        ? `如果你只能先验证一句，我会优先盯这句：${recheck}`
        : action
          ? `如果你只能先验证一句，我会优先盯和这一步动作直接对应的那层：${action}`
          : "如果你只能先验证一句，我会优先盯那条最容易让结果从“有机会”变成“真坐实”的承接层。",
      basis || moving || meaning,
      "因为这类卦最容易误读的，不是完全没机会，而是把眼前的松动、热度或口头推进，误当成已经落地。所以先验证最薄的那一层，信息增量最大。",
    ]);
  }

  if (/(一句话怎么说|用一句话说|怎么一句话概括|最简一句怎么说|说给别人听|怎么简短地说)/u.test(contextualQuestion)) {
    const shortConclusion = trimTrailingPunctuation(lead || record.plainConclusion || "这条卦眼下更适合先抓主导信号，再决定下一步。");
    const shortReminder = trimTrailingPunctuation(
      basis || meaning || "关键不是眼前有没有动静，而是那层承接条件有没有真正站住。"
    );
    return joinFollowUpParts([
      `如果你要把这条卦简短说给别人听，我会先这么说：${shortConclusion}。`,
      `如果还能再补半句，最值的是这句提醒：${shortReminder}。`,
    ]);
  }

  if (/(如果复核结果不一样|如果复核和你说的不一样|如果现实和现在说的不一样|如果验证出来不一样|如果后面不是这样|那要怎么改判|应该怎么改判|要不要改判)/u.test(contextualQuestion)) {
    return joinFollowUpParts([
      "如果复核出来的现实和现在这版判断不一样，不是整条卦都推翻了，而是要先分清：变的是过程层，还是结果层。",
      recheck
        ? `最先拿来做改判分界的，还是这条复核信号：${recheck}`
        : "最先拿来做改判分界的，是原来那条最薄的承接层有没有真的被现实补上。",
      "如果现实只是比预期更快松动，但还没真正坐实，通常是过程判断要更新；如果原来最薄的那一层已经真的补上，那才更值得把结果判断一起往更乐观或更悲观方向调整。",
      basis || meaning || narrative,
    ]);
  }

  if (/(最不该被误读的是哪一句|哪一句最容易被误读|最容易误读什么|我最容易误读哪句|哪句最不该误读)/u.test(contextualQuestion)) {
    return joinFollowUpParts([
      "这类卦里最不该被误读的，通常不是“有机会”或“能谈”这类松动句，而是后面那句限定条件。",
      basis || moving || meaning,
      "最容易出偏差的地方，是把过程里的松动、热度、口头推进，直接听成最后已经坐实、已经落地。顺着这条卦看，过程和结果一定要分开。",
      recheck ? `所以最不该跳过的，往往就是这条复核句：${recheck}` : "",
    ]);
  }

  if (/(最保守的说法|只听最保守|保守一点怎么说|如果按最保守的口径|往保守了说)/u.test(contextualQuestion)) {
    return joinFollowUpParts([
      "如果按最保守的口径来讲，这条卦不宜把眼前的松动、能谈或先起动静，直接当成已经成局。",
      basis || moving || narrative,
      recheck
        ? `更保守的落法，会先盯这条复核信号有没有真的出现：${recheck}`
        : "更保守的落法，会先把原来最薄的承接层盯实，再决定要不要上调判断。",
      "也就是说，保守说法通常不是“完全没戏”，而是“在最关键那层没补上前，先别把结果说满”。",
    ]);
  }

  if (/(最乐观的说法|只听最乐观|乐观一点怎么说|如果按最乐观的口径|往乐观了说)/u.test(contextualQuestion)) {
    return joinFollowUpParts([
      "如果按最乐观的口径来讲，这条卦至少不是完全没机会，眼下的动静说明事情有松动空间。",
      lead || basis || meaning,
      "但更乐观不等于可以脱离卦里的条件单独成立，它仍然要以主导线、承接条件和后续坐实信号为边界。",
      recheck ? `所以最乐观的说法，顶多也要落到“只要后面很快出现这条信号，就更可能往成局走”：${recheck}` : "",
    ]);
  }

  if (/(哪句是结论|哪一句是结论|哪句只是提醒|哪一句只是提醒|哪句是判断|哪句是提醒|结论和提醒怎么分)/u.test(contextualQuestion)) {
    const conclusionLine = trimTrailingPunctuation(lead || record.plainConclusion || "这条卦眼下的主判断还要先顺着用神和动线看。");
    const reminderLine = trimTrailingPunctuation(
      basis || meaning || "这条卦真正要防的是把过程里的松动听成已经成局。"
    );
    return joinFollowUpParts([
      `更偏结论的是这句：${conclusionLine}。`,
      `更偏提醒的是这句：${reminderLine}。`,
      "简单分法是：结论在说最后更像落到哪边；提醒在说中间最容易误判什么、哪一层最该先盯住。",
    ]);
  }

  if (/(哪条动爻|哪一爻|从哪条线|从哪一爻|从哪句|从哪里看出来|更靠用神还是世应|靠用神还是靠世应|主要看用神还是世应)/u.test(contextualQuestion)) {
    return joinFollowUpParts([
      moving || "这句判断先靠动线来抓主导，再回到用神和世应看它到底碰到了哪一层。",
      yongshen ? `用神这一层是：${trimTrailingPunctuation(yongshen)}` : "",
      shiYing ? `世应这一层是：${trimTrailingPunctuation(shiYing)}` : "",
      "所以不是单靠某一个词断出来，而是先看哪条动线真在改结果，再看它更是碰到用神核心，还是先压自己这边、或先从对面那边起。",
    ]);
  }

  if (/(结果判断还是过程判断|偏结果还是偏过程|这是结果还是过程|这是在说结果吗|这是在说过程吗|更偏结果|更偏过程)/u.test(contextualQuestion)) {
    return joinFollowUpParts([
      "如果顺着这条卦分层来看，结果判断和过程判断不是一回事。",
      lead ? `更偏结果的一层是：${trimTrailingPunctuation(lead)}` : "",
      basis || moving || narrative
        ? `更偏过程的一层是卦里这些主导信号和波动：${trimTrailingPunctuation(basis || moving || narrative)}`
        : "",
      "简单说，结果判断是在说最后更像落到哪边；过程判断是在说中间会先怎么动、卡点先出在哪一层、哪一侧先松口或先接不住。",
    ]);
  }

  if (/(继续说|继续讲|然后呢|那然后呢|再展开|再具体一点|再细一点|多说一点|还有呢)/u.test(q)) {
    return joinFollowUpParts([
      lastAssistantReply ? `顺着我刚才那句继续往下拆：${trimTrailingPunctuation(lastAssistantReply)}` : lead,
      basis || narrative,
      meaning || "",
      action ? `如果你想把这层意思落成动作，先做：${action}` : "",
    ]);
  }

  if (/(如果我现在推进|现在推进会怎样|现在去做会怎样|硬推会怎样|继续推进会怎样)/u.test(contextualQuestion)) {
    return joinFollowUpParts([
      "如果你现在就往前推进，这条卦更像会先把眼前那层动静放大，但不会自动跳过后面那层卡点。",
      basis || narrative,
      recheck ? `所以你推进时最该盯的是这个反向信号：${recheck}` : "",
    ]);
  }

  if (/(如果我不推进|先不推进会怎样|先放一放会怎样|不动会怎样|先等等会怎样)/u.test(contextualQuestion)) {
    return joinFollowUpParts([
      "如果你先不推进，这条卦不一定代表机会立刻消失，更像是在给你时间看清哪一层还没承住、哪一层只是表面松动。",
      meaning || basis || interpretation,
      action ? `所以更稳的做法通常不是完全不动，而是先做这一步低风险验证：${action}` : "",
    ]);
  }

  if (/(另一侧|那另一边呢|对面呢|我这边呢|流程端呢|对象呢)/u.test(contextualQuestion)) {
    return joinFollowUpParts([
      shiYing || "这条卦还是要回到世应去分自己这边和另一侧谁在先动。",
      pairSignals || basis || meaning,
      "如果主导线先压在一侧，另一侧未必完全没事，只是现在还不是决定最后结果的主线。",
    ]);
  }

  if (/(为什么不是|为什么不看|为什么不是另一条|为什么不是别的动爻|为什么不是另一爻|另一条线为什么不算)/u.test(contextualQuestion)) {
    return joinFollowUpParts([
      "不是每条动线一动都算主线。这里优先抓的，是那条直接碰到用神、世爻或应爻、并且最能改结果走向的线。",
      moving || basis || narrative,
      "其余那几条更多像过程波动，会影响节奏，但不一定直接改最后成败或最终时点。",
    ]);
  }

  if (/(时间|几月|几月份|什么时候|何时|多久|应期|批复|获批|落地月|时间点)/u.test(contextualQuestion)) {
    const timingEvidence = collectRelevantSentences(sourceTexts, ["应期", "出空", "出月", "点月", "伏神", "飞神", "旬空", "月破", "批复", "落地", "时间"]);
    return joinFollowUpParts([
      buildFollowUpConflictAnchor({ record, mode: "timing" }),
      lead,
      timingEvidence || basis || narrative,
      recheck ? `如果你要把时间继续盯实，就先看这个复核信号：${recheck}` : "",
    ]);
  }

  if (/(用神|元神|忌神|仇神)/u.test(contextualQuestion)) {
    return joinFollowUpParts([
      yongshen || "这条卦先要把用神落点抓住。",
      /(元神)/u.test(contextualQuestion) ? yuanshen : "",
      /(忌神)/u.test(contextualQuestion) ? jishen : "",
      /(仇神)/u.test(contextualQuestion) ? choushen : "",
    ]);
  }

  if (/(世爻|应爻|世应|自己这边|对面|流程端|对象)/u.test(contextualQuestion)) {
    const sideEvidence = collectRelevantSentences([basis, shiYing, pairSignals, moving, narrative, meaning], ["世爻", "应爻", "自己", "对面", "流程", "对象", "承接", "主导"]);
    return joinFollowUpParts([
      shiYing || "这条卦先要分清自己这边和对面那边谁在先动。",
      sideEvidence || basis || meaning,
      action ? `如果顺着这一侧继续看，动作上先做：${action}` : "",
    ]);
  }

  if (/(动爻|哪条线|哪一爻|主导线|关键动线|背景波动|回头克|回头生|旬空|月破|伏神|飞神)/u.test(contextualQuestion)) {
    const lineEvidence = collectRelevantSentences([moving, basis, narrative, process], ["动爻", "主导", "背景", "回头克", "回头生", "旬空", "月破", "伏神", "飞神"]);
    return joinFollowUpParts([
      buildFollowUpConflictAnchor({ record, mode: "dominant" }),
      moving || "这条卦的变化点主要还是先看动爻落在哪一层。",
      lineEvidence || basis || narrative,
    ]);
  }

  if (/(怎么做|怎么办|下一步|建议|先做什么|我该做什么|要不要推进|如何推进|怎么推进)/u.test(contextualQuestion)) {
    return joinFollowUpParts([
      meaning || interpretation,
      action ? `如果要把这条卦落成动作，我会先建议你做这一步：${action}` : "",
      criteria ? `做到什么程度算这一步真的落地：${criteria}` : "",
      recheck ? `如果后面出现这个反向信号，就要回头重看：${recheck}` : "",
    ]);
  }

  if (/(为什么|怎么判断|怎么看出来|依据|根据什么|为什么这么说|为什么这么断)/u.test(contextualQuestion)) {
    const evidence = collectRelevantSentences(sourceTexts, [
      "用神", "世爻", "应爻", "动爻", "主导", "坐实", "接不住", "回头克", "回头生", "旬空", "月破", "伏神", "飞神",
    ]);
    return joinFollowUpParts([
      buildFollowUpConflictAnchor({ record, mode: "summary" }),
      `如果只抓这一条卦的判断链，先看的是：${lead}`,
      evidence || basis || narrative,
      process ? `再往下拆，排卦和断卦主线是：${process}` : "",
    ]);
  }

  if (/(具体一点|展开|再说细一点|什么意思|怎么理解|放到现实里|落到现实)/u.test(contextualQuestion)) {
    return joinFollowUpParts([
      meaning || interpretation,
      basis || narrative,
      action ? `如果你想把它落到现实里，先从这一步做验证：${action}` : "",
    ]);
  }

  const generalEvidence = collectRelevantSentences(sourceTexts, ["用神", "动爻", "世爻", "应爻", "坐实", "接不住", "主导", "承接"]);
  return joinFollowUpParts([
    buildFollowUpConflictAnchor({ record, mode: "summary" }),
    lead || "先别急着跳出这条卦，眼下还是先抓主导信号。",
    generalEvidence || basis || narrative || interpretation,
    meaning || "",
  ]);
}

function makeId() {
  if (globalThis.crypto?.randomUUID) {
    return globalThis.crypto.randomUUID();
  }
  return `${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

function buildClassicalText(hexagram) {
  const movingIndexes = hexagram.lines
    .map((value, index) => ({ value, index }))
    .filter((item) => item.value === 6 || item.value === 9)
    .map((item) => item.index);
  const movingTexts = movingIndexes
    .map((index) => hexagram.primaryInfo.lineTexts[index])
    .filter(Boolean);
  const hasPrimaryText = Boolean(hexagram.primaryInfo.judgment || hexagram.primaryInfo.image || movingTexts.length);

  return {
    judgment: hexagram.primaryInfo.judgment || "本卦卦辞待补充，可先参考卦象结构和个人资料库。",
    image: hexagram.primaryInfo.image || "本卦象辞待补充。",
    movingTexts,
    summary: hasPrimaryText
      ? `本卦卦辞：${hexagram.primaryInfo.judgment || "待补充"}。`
      : "本卦经典文本尚未补全，以下解读主要依据卦象结构与本地规则。",
  };
}

function contextualizeFollowUpQuestion(question, thread) {
  const text = String(question || "").trim();
  if (!text) return text;
  if (!/^(那|然后|再|继续|具体|展开|什么意思|为什么|怎么理解)/u.test(text)) {
    return text;
  }
  const previousUserQuestion = [...(thread || [])]
    .reverse()
    .find((entry) => entry?.role === "user" && entry.content && String(entry.content).trim() !== text);
  if (!previousUserQuestion) return text;
  return `${previousUserQuestion.content}。${text}`;
}

function inferFollowUpStageState({ lead = "", basis = "", meaning = "", recheck = "", question = "" } = {}) {
  const text = [lead, basis, meaning, recheck].filter(Boolean).join(" ");
  const labels = inferTimingStageLabels(question);
  const escapedFormalStage = escapeRegExp(labels.formalStage);
  const escapedFinalStage = escapeRegExp(labels.finalStage);
  const escapedFinalVerb = escapeRegExp(labels.finalVerb);

  if (new RegExp(`还没进${escapedFormalStage}|没进${escapedFormalStage}`, "u").test(text)) {
    return "beforeFormal";
  }

  if (new RegExp(`已经不只停在${escapedFormalStage}|逼近${escapedFinalStage}|走到${escapedFinalStage}|${escapedFinalVerb}`, "u").test(text)) {
    return "finalizing";
  }

  if (new RegExp(`${escapedFormalStage}|正式节点|正式审核|受理编号|书面口径|拍板节点|明确分工|继续承接|稳定态度`, "u").test(text)) {
    return "formalNotFinal";
  }

  if (/没坐实|未坐实|先松口|有松动|阶段性推进|口头反馈|口头说法|口头安排/u.test(text)) {
    return "beforeFormal";
  }

  return "unknown";
}

function escapeRegExp(text = "") {
  return String(text).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function describeFollowUpStage({ question = "", movingLines = "", stageState = "unknown", labels = null } = {}) {
  const stageLabels = labels || inferTimingStageLabels(question);
  const sceneLabels = inferQuestionSceneLabels(question);
  const target = movingLines?.dominantTarget || "";
  const focus = sceneLabels
    ? (target === "shi" ? sceneLabels.self : target === "ying" ? sceneLabels.other : sceneLabels.core)
    : "最关键的那层承接条件";

  if (stageState === "beforeFormal") {
    return {
      current: `顺着这条卦看，现在更像还停在「${stageLabels.formalStage}」之前。`,
      gap: `离最后还差的，不只是最后一跳，而是先要让${focus}真正走进「${stageLabels.formalStage}」，然后才谈后面的「${stageLabels.finalStage}」。`,
    };
  }

  if (stageState === "formalNotFinal") {
    return {
      current: `顺着这条卦看，现在更像已经走到「${stageLabels.formalStage}」这一层了。`,
      gap: `离最后还差的，是让${focus}从前面的节点继续走到「${stageLabels.finalStage}」，也就是别停在受理、拍板、继续承接或明确安排这里。`,
    };
  }

  if (stageState === "finalizing") {
    return {
      current: `顺着这条卦看，现在已经不只是卡在「${stageLabels.formalStage}」，而是更像在往「${stageLabels.finalStage}」逼近。`,
      gap: `离最后还差的，主要是把${focus}最后那层现实承接补实，别让它停在“快成了”却没完全落下。`,
    };
  }

  return {
    current: `顺着这条卦看，现在最该分清的是：到底停在「${stageLabels.formalStage}」前面，还是已经开始往「${stageLabels.finalStage}」走。`,
    gap: `离最后还差哪一层，还是要回到${focus}这层现实承接去看，而不是只看表面有没有动静。`,
  };
}

function describePushRiskLayer({ question = "", movingLines = "" } = {}) {
  const labels = inferQuestionSceneLabels(question);
  const target = movingLines?.dominantTarget || "";
  if (!labels) {
    return {
      layer: "原来那条最薄的承接层",
      explanation: "也就是说，眼前就算能往前拱一点，后面还是会在真正承接结果的那一层被卡住。",
    };
  }

  if (target === "yongshen") {
    return {
      layer: labels.core,
      explanation: `也就是说，强推并不会自动把核心条件推实，反而更容易在${labels.settlement}前面暴露问题。`,
    };
  }
  if (target === "shi") {
    return {
      layer: labels.self,
      explanation: `也就是说，真正先吃力的多半还是你自己这一侧，眼前先动了，不等于后面${labels.settlement}就能自然跟上。`,
    };
  }
  if (target === "ying") {
    return {
      layer: labels.other,
      explanation: `也就是说，真正容易掉链子的多半还是对面、对象或流程端这一侧，眼前先松口，不等于后面会继续承接到${labels.settlement}。`,
    };
  }

  return {
    layer: `和${labels.settlement}最相关的那层承接条件`,
    explanation: "也就是说，眼前推进可能先有动静，但真正决定成不成的那一层不会因为你着急就自动补实。",
  };
}

function describeRemedyImpact({ question = "", movingLines = "", recheck = "" } = {}) {
  const labels = inferQuestionSceneLabels(question);
  const target = movingLines?.dominantTarget || "";
  const focus = !labels
    ? "原来那条最薄的承接层"
    : (target === "shi" ? labels.self : target === "ying" ? labels.other : labels.core);

  const opening = `如果你先把 ${focus} 这一层补上，这条卦当然可能会往更顺的方向变，但前提不是“做了动作”，而是“那层缺口真的补实了”。`;
  const condition = recheck
    ? "也就是说，只有当现实变化已经碰到原来那条最薄的承接层，这次判断才更值得从“过程更新”往“结果更新”走。"
    : `也就是说，补得有没有用，不看你动没动，而看它有没有真的往${labels?.settlement || "最后那一步"}继续承住。`;

  return { opening, condition };
}

function buildFollowUpConflictAnchor({ record = null, mode = "summary" } = {}) {
  const conflictPriority = record?.structuredJudgment?.conflictPriority || {};
  const timingProgression = record?.structuredJudgment?.timingProgression || {};
  if (!conflictPriority || !conflictPriority.summary) return "";

  if (mode === "gates" && Array.isArray(conflictPriority.gates) && conflictPriority.gates.length) {
    return `先按总裁决顺序看，这里要先分【有没有资格谈结果】；眼下最先要处理的是 ${conflictPriority.gates.join("、")} 这些资格层卡点。`;
  }

  if (mode === "dominant") {
    return `先按总裁决顺序看，这里主要在分【哪条线真在主导】；眼下要先顺 ${trimTrailingPunctuation(conflictPriority.dominantAxis || "主导动线")} 往下看。`;
  }

  if (mode === "stage") {
    return `先按总裁决顺序看，这里主要在分【现在停在节点，还是已经往最后落地走】；${trimTrailingPunctuation(conflictPriority.stageAxis || "先别把节点和最终落地混成一层")}。`;
  }

  if (mode === "timing") {
    return `先按总裁决顺序看，这里最后才轮到【应期层】；${trimTrailingPunctuation(timingProgression.summary || "先解锁，再点月")}。`;
  }

  const parts = [
    Array.isArray(conflictPriority.gates) && conflictPriority.gates.length
      ? `先看资格层卡点：${conflictPriority.gates.join("、")}`
      : "",
    conflictPriority.dominantAxis ? `再看主导线：${trimTrailingPunctuation(conflictPriority.dominantAxis)}` : "",
    conflictPriority.stageAxis ? `再分节点层：${trimTrailingPunctuation(conflictPriority.stageAxis)}` : "",
    timingProgression.summary ? `最后看应期层：${trimTrailingPunctuation(timingProgression.summary)}` : "",
  ].filter(Boolean);
  return parts.length ? `先按总裁决顺序看：${parts.join("；")}。` : "";
}

function buildFollowUpTermExplanation(question, context = {}) {
  const q = String(question || "");
  if (/(什么叫|是什么意思|具体指什么|怎么算)/u.test(q) && /(接不住)/u.test(q)) {
    return joinFollowUpParts([
      "这里说的“接不住”，不是一点机会都没有，而是卦里已经露出机会，但承接这件事真正落地的那层条件还没跟上。",
      context.basis || context.meaning || "",
      context.action ? `所以动作上不要急着只盯结果，先把这层承接条件补上：${context.action}` : "",
    ]);
  }
  if (/(什么叫|是什么意思|具体指什么|怎么算)/u.test(q) && /(未坐实|没坐实|没落地)/u.test(q)) {
    return joinFollowUpParts([
      "这里说的“还没坐实”，意思是卦里已经有松动或推进，但还没进到真正能落地、能兑现、能继续承接的那一步。",
      context.basis || context.narrative || "",
      context.recheck ? `所以你后面重点就看这个复核信号有没有真的出现：${context.recheck}` : "",
    ]);
  }
  if (/(什么叫|是什么意思|具体指什么|怎么算)/u.test(q) && /(先起后挫|先松后紧)/u.test(q)) {
    return joinFollowUpParts([
      "这里说的“先起后挫”，是卦里眼前会先露出动静或推进，但主导线自己带回头克，或者后面的承接节点还会卡住，所以不能把前面的热闹直接当成最后结果。",
      context.basis || context.narrative || "",
    ]);
  }
  return "";
}

function collectRelevantSentences(texts = [], keywords = []) {
  const loweredKeywords = keywords.filter(Boolean);
  const sentences = texts
    .flatMap((text) => splitIntoSentences(text))
    .filter((sentence) => loweredKeywords.some((keyword) => sentence.includes(keyword)));
  if (!sentences.length) return "";
  return dedupeSentences(sentences).slice(0, 3).join("");
}

function trimTrailingPunctuation(text) {
  return String(text || "").trim().replace(/[。！？]+$/u, "");
}

function splitIntoSentences(text) {
  return String(text || "")
    .split(/(?<=[。！？])/u)
    .map((part) => part.trim())
    .filter(Boolean);
}

function dedupeSentences(sentences = []) {
  const seen = new Set();
  return sentences.filter((sentence) => {
    if (seen.has(sentence)) return false;
    seen.add(sentence);
    return true;
  });
}

function joinFollowUpParts(parts = []) {
  return parts
    .map((part) => String(part || "").trim())
    .filter(Boolean)
    .join("\n\n");
}

function buildPlainConclusion({ risk, type, effectiveQuestion, hexagram, liuyaoMounting, structuredJudgment }) {
  if (risk.highRisk) {
    return "这个问题现实风险较高，先不要把卦象当成直接决策答案。";
  }

  const ruleDriven = buildRuleDrivenConclusion({
    question: effectiveQuestion,
    type,
    mounting: liuyaoMounting,
    structuredJudgment,
  });
  if (ruleDriven) {
    return ruleDriven;
  }

  if (type === "事业") {
    return "现在更重要的不是立刻决定走不走，而是先把关键信息补齐。";
  }
  if (type === "感情") {
    return "现在更重要的不是急着下结论，而是先看清关系里的真实状态。";
  }
  if (type === "财务") {
    return "现在更重要的不是马上下注，而是先把风险和证据摆清楚。";
  }
  if (type === "人际") {
    return "现在更重要的不是硬推结果，而是先把互动里的真实卡点看清。";
  }
  return `围绕「${effectiveQuestion}」，这次更适合先看清局面，再决定下一步。`;
}

function buildInterpretation({ risk, type, effectiveQuestion, hexagram, liuyaoMounting, structuredJudgment }) {
  if (risk.highRisk) {
    return risk.notice;
  }

  const ruleDriven = buildRuleDrivenInterpretation({
    question: effectiveQuestion,
    type,
    mounting: liuyaoMounting,
    structuredJudgment,
  });
  if (ruleDriven) {
    return ruleDriven;
  }

  return `这次卦象提醒你的，不是马上求一个确定答案，而是先分清哪些是现实信息、哪些是情绪推测。本卦${hexagram.primary}更像在说“先看清当前处境”，变卦${hexagram.changed}则提醒你，真正有帮助的是边观察边校准。`;
}

function buildMeaningForYou({ risk, type, effectiveQuestion, liuyaoMounting, structuredJudgment }) {
  if (risk.highRisk) {
    return "放到你的问题里，最优先的不是继续追问结果，而是先确认现实安全、专业信息和支持资源。";
  }

  const ruleDriven = buildRuleDrivenMeaning({
    question: effectiveQuestion,
    type,
    mounting: liuyaoMounting,
    structuredJudgment,
  });
  if (ruleDriven) {
    return ruleDriven;
  }

  if (type === "事业") {
    return `放到「${effectiveQuestion}」这件事上，就是先去确认岗位、机会和风险，而不是只凭当下的不满或冲动做决定。`;
  }
  if (type === "感情") {
    return `放到「${effectiveQuestion}」这件事上，就是先确认双方真实想法和互动方式，而不是靠猜测推进关系。`;
  }
  if (type === "财务") {
    return `放到「${effectiveQuestion}」这件事上，就是先列清风险、回报和承受范围，再决定是否行动。`;
  }
  if (type === "人际") {
    return `放到「${effectiveQuestion}」这件事上，就是先弄清楚误解、立场和期待差，而不是急着争输赢。`;
  }
  return `放到「${effectiveQuestion}」这件事上，更适合先做一个小范围验证，再看接下来怎么推进。`;
}

function buildConclusionSections({
  question = "",
  type = "",
  plainConclusion = "",
  resultBasis = "",
  meaningForYou = "",
  action = "",
  criteria = "",
  recheckSignal = "",
  structuredJudgment = null,
} = {}) {
  const movingLines = structuredJudgment?.movingLines || {};
  const tendency = structuredJudgment?.tendency?.summary || "";
  const supports = (structuredJudgment?.supports || []).slice(0, 2).join(" ");
  const constraints = (structuredJudgment?.constraints || []).slice(0, 2).join(" ");
  const movingSummary = movingLines.summary || "";
  const pairSummary = structuredJudgment?.pairSignals?.summary || "";
  const conflictPriority = structuredJudgment?.conflictPriority || {};
  const yongshenSummary = structuredJudgment?.yongshen?.summary || "";
  const labels = inferQuestionSceneLabels(question);
  const dominantMove = buildDominantMoveGuidance(movingLines);
  const targetBridge = buildQuestionSceneTargetBridge(question, movingLines);
  const settlementBoundary = buildDomainSpecificSettlementBoundary(question, movingLines);
  const caseRuleSignals = structuredJudgment?.caseRuleSignals || {};
  const caseRuleText = [
    caseRuleSignals.summary || "",
    ...(caseRuleSignals.supports || []),
    ...(caseRuleSignals.constraints || []),
  ].join(" ");
  const unstableOpportunity = /接得住|承接条件/u.test(caseRuleText);
  const riseThenStall = /先松后紧|先起后挫|先起动静/u.test(caseRuleText);
  const unsettledResult = /意向当成立成|结果(?:未必)?已经坐实|没坐实|未坐实|可谈基础/u.test(caseRuleText);
  const conflictPlain = buildConflictPriorityPlainExplanation(conflictPriority, question, structuredJudgment?.movingLines || "");

  const outcomeExplainParts = [];
  if (yongshenSummary) {
    outcomeExplainParts.push(`卦理上，${trimTrailingPunctuation(yongshenSummary)}。`);
  }
  if (dominantMove.meaningClause) {
    outcomeExplainParts.push(dominantMove.meaningClause);
  } else if (movingSummary) {
    outcomeExplainParts.push(`卦上看，${trimTrailingPunctuation(movingSummary)}。`);
  }
  if (unstableOpportunity) {
    outcomeExplainParts.push(`白话说，这里不是完全没机会，而是 ${labels.core}、${labels.self} 或 ${labels.other} 里，总有一侧还没把结果真正承住。`);
  } else if (unsettledResult) {
    outcomeExplainParts.push(`白话说，这里不是说事情一定不成，而是现在多半还停在“先有松动、还没真正走到 ${labels.settlement}”这一层。`);
  } else if (riseThenStall) {
    outcomeExplainParts.push(`白话说，这里最要防的是眼前先有推进，后面又卡住，所以不能把过程里的热度直接当成最后结果。`);
  } else if (tendency) {
    outcomeExplainParts.push(`白话说，这一节落回你的问题，就是先判断这件事最后更像顺着 ${labels.settlement} 往下走，还是会卡在前面的关键层。`);
  }
  if (conflictPlain) {
    outcomeExplainParts.push(conflictPlain);
  }

  const outcome = [
    plainConclusion || "这件事眼下先别急着一句断死。",
    outcomeExplainParts.join(" "),
  ].filter(Boolean).join("\n\n");

  const processTechnical = [
    resultBasis,
    constraints || supports || pairSummary || movingSummary,
  ].filter(Boolean).join(" ").trim();
  const processPlain = unstableOpportunity
    ? `白话说，这一节讲的是【过程里的卡点】。放到你的问题里，要先看 ${labels.core} 这层是不是只是露出机会，还没真正承住。`
    : unsettledResult
      ? `白话说，这一节讲的是【为什么现在还不能算坐实】。也就是眼前的推进，多半还停在口头、阶段性动作或初步节点上。`
      : riseThenStall
        ? `白话说，这一节讲的是【为什么会先有动静、后面又会卡】。要防的不是完全没反应，而是前面热、后面掉。`
        : `白话说，这一节讲的是【过程与压力】。重点是把卦里最明显的牵制点，翻成你现实里最容易卡住的那一层。`;
  const processPressure = [
    processTechnical || "过程上要先看卦里最明显的牵制点，再看它会不会继续放大。",
    conflictPriority.summary ? `总裁决顺序上，${trimTrailingPunctuation(conflictPriority.summary)}。` : "",
    targetBridge ? trimLeadingPunctuation(targetBridge) : "",
    processPlain,
  ].filter(Boolean).join("\n\n");

  const currentState = [
    `就当前状态看，${meaningForYou || "这件事眼下更适合先把最薄的那层承接条件看实。"} `,
    settlementBoundary.meaning ? `白话说，你现在最该分清的是：事情究竟只是进了前面的节点，还是已经真的开始往 ${labels.settlement} 走。` : `白话说，你现在最该分清的是：眼前这点动静，到底是过程变化，还是已经开始改最后结果。`,
  ].filter(Boolean).join("\n\n");

  const rhythmAdviceParts = [];
  if (action) {
    rhythmAdviceParts.push(`建议上，先做这一步：${action}`);
  }
  if (criteria) {
    rhythmAdviceParts.push(`做到什么程度，才算这一步真的开始有用：${criteria}`);
  }
  if (recheckSignal) {
    rhythmAdviceParts.push(`后面最值得复核的信号是：${recheckSignal}`);
  }
  if (!rhythmAdviceParts.length) {
    rhythmAdviceParts.push("建议上，先别急着扩大动作，先把卦里最关键的验证点盯实。");
  }
  if (settlementBoundary.action) {
    rhythmAdviceParts.push(`放到你这类问题里，最好把“口头推进”“正式节点”“真正落地”这三层分开记。`);
  }
  const rhythmAdvice = rhythmAdviceParts.join("\n\n");

  return {
    outcome,
    processPressure,
    currentState,
    rhythmAdvice,
    titleOutcome: inferConclusionOutcomeTitle(question, type),
  };
}

function trimLeadingPunctuation(text = "") {
  return String(text || "").replace(/^[\s，。；：]+/u, "").trim();
}

function inferConclusionOutcomeTitle(question = "", type = "") {
  const q = String(question || "");
  if (/盈利|分红|赚钱吗|收益/u.test(q) || type === "财务") return "盈利性 / 兑现性";
  if (/项目|合作|老师|教练/u.test(q)) return "成局性 / 落地性";
  if (/落户|积分|审批|批复/u.test(q)) return "成办性 / 批复性";
  if (/感情|关系|复合|婚姻/u.test(q)) return "推进性 / 稳定性";
  if (/换工作|跳槽|离职|裁员/u.test(q) || type === "事业") return "结果判断";
  return "结果判断";
}

function buildDivinationProcess({ effectiveQuestion, type, hexagram, classicalText, handbookGuidance, liuyaoMounting, structuredJudgment }) {
  const preferredYongshen = handbookGuidance?.preferred_yongshen || "世爻";
  const scenarioRules = handbookGuidance?.scenario_focus?.rules || [];
  const strengthChecks = handbookGuidance?.strength_checks || [];
  const chosenLabel = liuyaoMounting?.yongshenSelection?.chosenLabel || preferredYongshen;
  const chosenRow =
    typeof liuyaoMounting?.yongshenSelection?.chosenIndex === "number" && liuyaoMounting.yongshenSelection.chosenIndex >= 0
      ? liuyaoMounting?.primary?.rows?.[liuyaoMounting.yongshenSelection.chosenIndex]
      : null;
  const hiddenCandidate = liuyaoMounting?.yongshenSelection?.hiddenCandidate || null;
  const shiRow = liuyaoMounting?.primary?.rows?.find((row) => row.isShi);
  const yingRow = liuyaoMounting?.primary?.rows?.find((row) => row.isYing);
  const movingRows = (liuyaoMounting?.primary?.rows || []).filter((row) => row.moving);
  const movingLineFocus = movingRows.length
    ? `本卦动爻落在${movingRows.map((row) => `${row.label}${row.sixKin}${row.branch}${row.branchElement}`).join("、")}，先把这些位置当作这次问卦里最会发声的变化点，再看它们把卦势往哪里带。`
    : "本卦无动爻，先以本卦整体卦意和世应用神的稳态关系为主，不急着放大短期突变。";
  const monthAndDayHint = [
    liuyaoMounting?.monthBuild ? `月建为${liuyaoMounting.monthBuild}` : "",
    liuyaoMounting?.dayPillar ? `${liuyaoMounting.dayPillar}日` : "",
    liuyaoMounting?.xunkong?.length ? `旬空${liuyaoMounting.xunkong.join("、")}` : "",
  ]
    .filter(Boolean)
    .join("，");
  const yongshenState = chosenRow
    ? `${chosenLabel}${chosenRow.isXunkong ? "逢旬空，" : "，"}月建${chosenRow.monthState || "待判"}、日辰${chosenRow.dayState || "待判"}`
    : `${chosenLabel}作为优先用神，先看它得力还是受制。`;
  const shiYingHint =
    shiRow && yingRow
      ? `世爻在${shiRow.label}${shiRow.sixKin}${shiRow.branch}${shiRow.branchElement}，应爻在${yingRow.label}${yingRow.sixKin}${yingRow.branch}${yingRow.branchElement}。`
      : "";
  const chosenState = chosenRow ? summarizeConcreteRowState(chosenRow) : "先看它是得力、受制，还是暂时不显。";
  const movingEffect = movingRows.length
    ? movingRows.map((row) => `${row.label}${row.sixKin}${row.branch}${row.branchElement}${summarizeMovingEffect(row)}`).join("；")
    : "本卦无动爻，所以先以本卦格局和世应用神的现状为主。";
  const judgmentTail = buildJudgmentTail({
    chosenLabel,
    chosenRow,
    shiRow,
    yingRow,
    scenarioRules,
    strengthChecks,
  });

  return {
    castingOverview: buildCastingOverview({ mounting: liuyaoMounting }),
    paiguaOverview: `这次六爻自下而上为 ${hexagram.lines.join("、")}，排出本卦 ${hexagram.primary}，变卦 ${hexagram.changed}，${hexagram.moving === "无动爻" ? "本卦无动爻。" : `动爻落在 ${hexagram.moving}。`}${monthAndDayHint ? ` ${monthAndDayHint}。` : ""}`,
    yongshenFocus: `围绕「${effectiveQuestion}」，这次先取 ${preferredYongshen} 为用神，实际落在 ${chosenLabel}。${chosenState}${shiYingHint ? ` ${shiYingHint}` : ""}`,
    movingLineFocus: `${movingLineFocus} ${movingEffect}`.trim(),
    judgmentPath: judgmentTail,
    coreAnalysisYongshenPick: buildCoreAnalysisYongshenPick({
      question: effectiveQuestion,
      preferredYongshen,
      chosenLabel,
      chosenRow,
      hiddenCandidate,
      selectionReason: liuyaoMounting?.yongshenSelection?.selectionReason || "",
      structuredJudgment,
    }),
    coreAnalysisStrength: buildCoreAnalysisStrength({
      question: effectiveQuestion,
      chosenLabel,
      chosenRow,
      hiddenCandidate,
      movingRows,
      mounting: liuyaoMounting,
      structuredJudgment,
    }),
    coreAnalysisShiYingMoving: buildCoreAnalysisShiYingMoving({
      question: effectiveQuestion,
      chosenRow,
      shiRow,
      yingRow,
      movingRows,
      structuredJudgment,
    }),
    coreAnalysisTrend: buildCoreAnalysisTrend({
      question: effectiveQuestion,
      type,
      hexagram,
      mounting: liuyaoMounting,
      structuredJudgment,
    }),
  };
}

function buildCoreAnalysisYongshenPick({ question = "", preferredYongshen = "", chosenLabel = "", chosenRow = null, hiddenCandidate = null, selectionReason = "", structuredJudgment = null }) {
  const labels = inferQuestionSceneLabels(question);
  const conflictPriority = structuredJudgment?.conflictPriority || {};
  const conflictLead = buildCoreAnalysisConflictLead({
    step: "gates",
    question,
    conflictPriority,
  });
  const technical = hiddenCandidate
    ? `这次围绕「${question}」先取 ${preferredYongshen} 为用神，但明爻不现，所以改从伏神去看，实际落在 ${formatHiddenLabel(hiddenCandidate)}。`
    : chosenRow
      ? `这次围绕「${question}」先取 ${preferredYongshen} 为用神，实际落在 ${chosenLabel}，也就是 ${formatDetailedRowLabel(chosenRow)}。`
      : `这次围绕「${question}」先取 ${preferredYongshen} 为用神。`;
  const reason = selectionReason ? `取用依据上，${selectionReason}` : "";
  const plain = `白话解释：这一节说的是你这次问题的【核心条件】。放到现实里，就是先盯 ${labels.core} 这一层，而不是先被表面热闹带走。`;
  return [conflictLead, technical, reason, plain].filter(Boolean).join(" ");
}

function buildCoreAnalysisStrength({ question = "", chosenLabel = "", chosenRow = null, hiddenCandidate = null, movingRows = [], mounting = null, structuredJudgment = null }) {
  const labels = inferQuestionSceneLabels(question);
  const conflictPriority = structuredJudgment?.conflictPriority || {};
  const monthDay = [
    chosenRow?.monthState ? `月建${chosenRow.monthState}` : "",
    chosenRow?.dayState ? `日辰${chosenRow.dayState}` : "",
    chosenRow?.isXunkong ? "逢旬空" : "",
    chosenRow?.monthBroken ? "月破" : "",
    chosenRow?.dayBroken ? "日破" : "",
  ].filter(Boolean).join("、");
  const transform = chosenRow?.transformEffect || hiddenCandidate?.transformEffect || "";
  const movingHint = movingRows.length
    ? `本卦动在 ${movingRows.map((row) => `${row.label}${row.sixKin}${row.branch}${row.branchElement}`).join("、")}，所以要把动变后的生克也一起并看。`
    : "本卦无动爻，旺衰先以原局、月建、日辰为主。";
  const conflictLead = buildCoreAnalysisConflictLead({
    step: "gates",
    question,
    conflictPriority,
  });
  const technical = chosenRow
    ? `${chosenLabel}这一爻眼下${monthDay ? `主要看 ${monthDay}` : "先看月日对它的生扶和牵制"}，${transform ? `并且${transform}` : "再看它有没有真正得力。"}`
    : hiddenCandidate
      ? `伏神这一层眼下先看它是否逢空、月破，后面能不能透出来。`
      : `这一层先看用神旺衰，再看动变。`;
  const plain = `白话解释：这里讲的是【这件事眼下有没有真力气往下走】。放到你的问题里，就是 ${labels.core} 这层现在到底是已经站住，还是只是看起来有动静。`;
  const monthBuildHint = mounting?.monthBuild ? `当前月建为${mounting.monthBuild}，所以先据此定它是得势还是受制。` : "";
  return [conflictLead, technical, monthBuildHint, movingHint, plain].filter(Boolean).join(" ");
}

function buildCoreAnalysisShiYingMoving({ question = "", chosenRow = null, shiRow = null, yingRow = null, movingRows = [], structuredJudgment = null }) {
  const labels = inferQuestionSceneLabels(question);
  const movingSummary = structuredJudgment?.movingLines?.summary || "";
  const shiYingSummary = structuredJudgment?.shiYing?.summary || "";
  const conflictPriority = structuredJudgment?.conflictPriority || {};
  const targetBridge = buildQuestionSceneTargetBridge(question, movingSummary);
  const conflictLead = buildCoreAnalysisConflictLead({
    step: "dominant",
    question,
    conflictPriority,
  });
  const technical = [
    shiRow && yingRow
      ? `世爻在 ${formatDetailedRowLabel(shiRow)}，应爻在 ${formatDetailedRowLabel(yingRow)}。`
      : "",
    movingRows.length
      ? `动爻重点落在 ${movingRows.map((row) => `${row.label}${row.sixKin}${row.branch}${row.branchElement}`).join("、")}，先分哪条主导、哪几条只是背景波动。`
      : "本卦无动爻，这一节更看世应本身的强弱和相互位置。",
    shiYingSummary,
    movingSummary,
  ].filter(Boolean).join(" ");
  const plain = `白话解释：这里讲的是【到底谁先动、哪一侧先卡】。放到现实里，就是先分清是 ${labels.self} 先承不住，还是 ${labels.other} 只松口不承接。`;
  return [conflictLead, technical, targetBridge, plain].filter(Boolean).join(" ");
}

function buildCoreAnalysisTrend({ question = "", type = "", hexagram = null, mounting = null, structuredJudgment = null }) {
  const labels = inferQuestionSceneLabels(question);
  const tendency = structuredJudgment?.tendency?.summary || "";
  const conflictPriority = structuredJudgment?.conflictPriority || {};
  const timingProgression = structuredJudgment?.timingProgression || {};
  const changedName = mounting?.changed?.name || hexagram?.changed || "变卦";
  const primaryName = mounting?.primary?.name || hexagram?.primary || "本卦";
  const pairSummary = structuredJudgment?.pairSignals?.summary || "";
  const conflictLead = buildCoreAnalysisConflictLead({
    step: "stageAndTiming",
    question,
    conflictPriority,
    timingProgression,
  });
  const technical = `本卦 ${primaryName} 变 ${changedName}，最后要看这次变化是把事情往坐实上推，还是只让过程先热起来。${pairSummary ? ` ${pairSummary}` : ""}${tendency ? ` ${tendency}` : ""}`;
  const plain = `白话解释：这里讲的是【总体趋势】。也就是这件事最后更像停在 ${labels.settlement} 前面，还是会继续往真正落地、兑现、批复、稳住那一步走。`;
  if (type === "审批" || /落户|积分|审批|批复/u.test(question)) {
    return [conflictLead, technical, plain, "放到这类题里，最关键的不是有没有松动，而是有没有继续推进到受理、正式审核，再到最后批复。"] .filter(Boolean).join(" ");
  }
  if (type === "财务" || /分红|盈利|创业/u.test(question)) {
    return [conflictLead, technical, plain, "放到这类题里，最关键的不是嘴上说有钱，而是有没有继续推进到书面口径、拍板，再到真正兑现落袋。"] .filter(Boolean).join(" ");
  }
  if (/项目|合作|老师|教练/u.test(question)) {
    return [conflictLead, technical, plain, "放到这类题里，最关键的不是眼前谈得热不热，而是有没有继续推进到明确分工、持续承接，再到真正落地。"] .filter(Boolean).join(" ");
  }
  if (/感情|复合|恋爱/u.test(question)) {
    return [conflictLead, technical, plain, "放到这类题里，最关键的不是一时松口，而是有没有继续推进到明确安排、稳定态度，再到真正稳住关系。"] .filter(Boolean).join(" ");
  }
  return [conflictLead, technical, plain].filter(Boolean).join(" ");
}

function buildCoreAnalysisConflictLead({ step = "", question = "", conflictPriority = {}, timingProgression = {} } = {}) {
  if (!conflictPriority || !conflictPriority.summary) return "";

  if (step === "gates" && Array.isArray(conflictPriority.gates) && conflictPriority.gates.length) {
    return `按总裁决顺序，这一步先看有没有资格谈结果：眼下最先要处理的是 ${conflictPriority.gates.join("、")} 这些资格层卡点。`;
  }

  if (step === "dominant") {
    if (conflictPriority.dominantAxis) {
      return `按总裁决顺序，资格层看过以后，下一步就要分清哪条线真在主导：先顺 ${trimTrailingPunctuation(conflictPriority.dominantAxis)} 往下断。`;
    }
    return "按总裁决顺序，资格层看过以后，下一步就要分清到底是哪条动线真在主导。";
  }

  if (step === "stageAndTiming") {
    const stageText = conflictPriority.stageAxis
      ? `再分它现在更像停在 ${trimTrailingPunctuation(conflictPriority.stageAxis)} 这一层`
      : "再分它现在停在节点，还是已经往真正落地走";
    const timingText = timingProgression?.summary
      ? `应期上则按 ${trimTrailingPunctuation(timingProgression.summary)} 这条顺序去看。`
      : "应期上则继续按先解锁、后点月去看。";
    return `按总裁决顺序，主导线分出来以后，${stageText}；${timingText}`;
  }

  return "";
}

function buildCastingOverview({ mounting = null } = {}) {
  if (!mounting) return "";
  const castTime = mounting.createdAt
    ? new Date(mounting.createdAt).toLocaleString("zh-CN", { timeZone: "Asia/Shanghai" })
    : "";
  const primaryShi = mounting.primary?.rows?.find((row) => row.isShi)?.label || "";
  const primaryYing = mounting.primary?.rows?.find((row) => row.isYing)?.label || "";
  const changedShi = mounting.changed?.rows?.find((row) => row.isShi)?.label || "";
  const changedYing = mounting.changed?.rows?.find((row) => row.isYing)?.label || "";

  const lines = [];
  if (castTime) {
    lines.push(`起卦时间：阳历${castTime}。`);
  }
  lines.push(
    `起卦背景：月建${mounting.monthBuild || "未记录"}，日辰${mounting.dayPillar || "未记录"}，旬空${mounting.xunkong?.length ? mounting.xunkong.join("、") : "未记录"}。`
  );
  if (mounting.primary?.name) {
    lines.push(
      `本卦：${mounting.primary.name}（${mounting.primary.palace || "待判"}宫，${mounting.primary.position || "待判"}，世在${primaryShi || "待判"}，应在${primaryYing || "待判"}）。`
    );
  }
  if (mounting.changed?.name) {
    lines.push(
      `变卦：${mounting.changed.name}（${mounting.changed.palace || "待判"}宫，${mounting.changed.position || "待判"}，世在${changedShi || "待判"}，应在${changedYing || "待判"}）。`
    );
  }
  return lines.join("\n\n");
}

function summarizeConcreteRowState(row) {
  if (!row) return "";
  const parts = [];
  if (row.isShi) parts.push("临世");
  if (row.isYing) parts.push("临应");
  if (row.moving) parts.push("发动");
  if (row.hiddenMoving) parts.push("暗动");
  if (row.isXunkong) parts.push("逢旬空");
  if (row.monthBroken) parts.push("月破");
  if (row.dayBroken) parts.push("日破");
  if (row.monthState) parts.push(`月建${row.monthState}`);
  if (row.dayState) parts.push(`日辰${row.dayState}`);
  if (row.transformEffect) parts.push(row.transformEffect);
  if (row.advanceRetreat) parts.push(row.advanceRetreat);
  return parts.length ? `这里${parts.join("，")}。` : "这里先看它本身有没有得到月日生扶。";
}

function summarizeMovingEffect(row) {
  const parts = [];
  if (row.transformEffect) parts.push(row.transformEffect);
  if (row.advanceRetreat) parts.push(row.advanceRetreat);
  if (row.monthState) parts.push(`月建${row.monthState}`);
  if (row.dayState) parts.push(`日辰${row.dayState}`);
  if (row.isXunkong) parts.push("逢旬空");
  return parts.length ? `，${parts.join("，")}` : "";
}

function buildJudgmentTail({ chosenLabel, chosenRow, shiRow, yingRow, scenarioRules, strengthChecks }) {
  const opening = chosenRow
    ? `先看 ${chosenLabel} 这条线是否得力，再看它和世应、动爻之间是生扶、牵制，还是暂时落空。`
    : `先看 ${chosenLabel} 在卦里有没有真正站住，再看世应和动爻把事情往哪边推。`;
  const shiYing = shiRow && yingRow
    ? `世应这边，自己落在 ${shiRow.label}${shiRow.sixKin}${shiRow.branch}${shiRow.branchElement}，对面落在 ${yingRow.label}${yingRow.sixKin}${yingRow.branch}${yingRow.branchElement}，要看双方是相生、相克，还是只是彼此拉扯。`
    : "";
  const checks = strengthChecks.length
    ? `这次重点继续核 ${strengthChecks.slice(0, 3).join("、")}。`
    : "";
  const scenario = scenarioRules.length
    ? `落到这类题，还要特别看：${scenarioRules.join("；")}。`
    : "";
  return [opening, shiYing, checks, scenario].filter(Boolean).join(" ");
}

export function buildRuleDrivenConclusion({ question = "", type = "", mounting = null, structuredJudgment = null } = {}) {
  const q = String(question || "");
  const tendency = structuredJudgment?.tendency?.level || "";
  const yongshen = structuredJudgment?.yongshen?.summary || "";
  const dominantMove = buildDominantMoveGuidance(structuredJudgment?.movingLines || "");
  const supports = (structuredJudgment?.supports || []).join(" ");
  const constraints = (structuredJudgment?.constraints || []).join(" ");
  const pairSummary = structuredJudgment?.pairSignals?.summary || "";
  const caseSummary = structuredJudgment?.caseSignals?.summary || "";
  const caseRuleSummary = structuredJudgment?.caseRuleSignals?.summary || "";
  const caseLessons = summarizeCaseLessons(structuredJudgment?.caseSignals?.entries || []);
  const caseRuleLessons = summarizeCaseRuleLessons(structuredJudgment?.caseRuleSignals?.entries || []);
  const caseRuleSignals = structuredJudgment?.caseRuleSignals || {};
  const caseRuleEntries = caseRuleSignals.entries || [];
  const caseRuleText = [caseRuleSignals.summary, ...(caseRuleSignals.supports || []), ...(caseRuleSignals.constraints || [])].join(" ");
  const learnedLessons = `${caseLessons} ${caseRuleLessons}`.trim();
  const chosenSource = mounting?.yongshenSelection?.chosenSource || "";
  const unstableOpportunity = /接得住|承接条件/u.test(caseRuleText);
  const riseThenStall = /先松后紧|先起后挫|先起动静/u.test(caseRuleText);
  const unsettledResult = /意向当成立成|结果(?:未必)?已经坐实|没坐实|未坐实|可谈基础/u.test(caseRuleText);
  const settlementBoundary = buildDomainSpecificSettlementBoundary(q, structuredJudgment?.movingLines || "");
  const hasCaseRuleDomain = (domain) => caseRuleEntries.some((entry) => entry.domain === domain);
  const noMoving = !(mounting?.primary?.rows || []).some((row) => row.moving);
  const timingVerdict = buildTimingConclusion({ question: q, mounting, structuredJudgment });

  if (timingVerdict) {
    return timingVerdict;
  }

  if (/分红|创业/u.test(q)) {
    if (unstableOpportunity) {
      return `结论先看：今年分红${buildDominantUnstableLead(structuredJudgment?.movingLines || "") || "不是完全没有机会，但眼下未必接得住"}。关键${dominantMove.keyClause ? `${dominantMove.keyClause}，再看分配规则、兑现条件和承接能力能不能撑住` : "先看分配规则、兑现条件和承接能力能不能撑住"}。`;
    }
    if (riseThenStall) {
      return `结论先看：今年分红${buildDomainSpecificOutcomeLead(q, structuredJudgment?.movingLines || "", "riseThenStall") || "眼下会先有动静，但后面还会卡"}。关键${dominantMove.keyClause ? `${dominantMove.keyClause}，${settlementBoundary.leadWarning || "先别把一时松动当成最后能落袋"}` : (settlementBoundary.leadWarning || "先别把一时松动当成最后能落袋")}。`;
    }
    if (unsettledResult) {
      return `结论先看：今年分红${buildDomainSpecificOutcomeLead(q, structuredJudgment?.movingLines || "", "unsettled") || "现在能谈，但还没坐实"}。关键${dominantMove.keyClause ? `${dominantMove.keyClause}，${settlementBoundary.leadWarning || "先别把口头说法和初步意向当成最后兑现"}` : (settlementBoundary.leadWarning || "先别把口头说法和初步意向当成最后兑现")}。`;
    }
    if (/伏神|不现|旬空|月破|回头克|相冲|受制/u.test(`${yongshen} ${constraints}`)) {
      return "结论先看：今年要顺利拿到分红，不成。关键卡点在分红规则、兑现条件和内部拉扯。";
    }
    return `结论先看：今年能拿到分红。关键${dominantMove.keyClause ? `${dominantMove.keyClause}，再把分配规则、兑现时间和前提条件坐实` : "是分配规则、兑现时间和前提条件要先坐实"}。`;
  }

  if (/积分|落户/u.test(q)) {
    if (unstableOpportunity) {
      return `结论先看：今年落户${buildDominantUnstableLead(structuredJudgment?.movingLines || "") || "不是没机会，但眼下未必接得住"}。关键${dominantMove.keyClause ? `${dominantMove.keyClause}，再把材料、资格和审核承接条件补齐` : "先把材料、资格和审核承接条件补齐"}。`;
    }
    if (riseThenStall) {
      return `结论先看：今年落户${buildDomainSpecificOutcomeLead(q, structuredJudgment?.movingLines || "", "riseThenStall") || "眼下会先有推进，但后面还会卡"}。关键${dominantMove.keyClause ? `${dominantMove.keyClause}，${settlementBoundary.leadWarning || "先防流程先松后紧，别把眼前进展当成最后过关"}` : (settlementBoundary.leadWarning || "先防流程先松后紧，别把眼前进展当成最后过关")}。`;
    }
    if (unsettledResult) {
      return `结论先看：今年落户${buildDomainSpecificOutcomeLead(q, structuredJudgment?.movingLines || "", "unsettled") || "现在有松动，但还没坐实"}。关键${dominantMove.keyClause ? `${dominantMove.keyClause}，${settlementBoundary.leadWarning || "先别把口头反馈和初步受理当成最后审批结果"}` : (settlementBoundary.leadWarning || "先别把口头反馈和初步受理当成最后审批结果")}。`;
    }
    if (/父母/u.test(mounting?.preferredYongshen || "")) {
      if (/偏受阻|拉扯中/u.test(tendency)) {
        return `结论先看：今年落户能成。关键${dominantMove.keyClause ? `${dominantMove.keyClause}，再看材料和审核能不能稳稳过关` : "不在分数够不够，而在材料和审核能不能稳稳过关"}。`;
      }
      return `结论先看：今年落户能成。关键${dominantMove.keyClause ? `${dominantMove.keyClause}，再把材料、证明和流程盯稳` : "是材料、证明和流程别出纰漏"}。`;
    }
    return `结论先看：今年落户能成。${dominantMove.keyClause ? `关键${dominantMove.keyClause}，再盯材料和审核环节。` : "先盯材料和审核环节，比空猜概率更有用。"}`;
  }

  if (/集中办公|推迟|办公/u.test(q)) {
    if (noMoving && /偏有利|拉扯中/u.test(tendency) && !/六冲|月破|回头克/u.test(constraints)) {
      return "结论先看：5月集中办公不会推迟。当前更像按原计划走。";
    }
    if (/旬空|六冲|回头克|月破/u.test(`${yongshen} ${constraints}`)) {
      return "结论先看：5月集中办公会不会推迟，现在还不能说死。关键先看正式通知和执行细节。";
    }
  }

  if (/项目|合作|老师|教练/u.test(q)) {
    if (unstableOpportunity) {
      return `结论先看：这个项目${buildDominantUnstableLead(structuredJudgment?.movingLines || "") || "不是没机会，但眼下未必接得住"}。关键${dominantMove.keyClause ? `${dominantMove.keyClause}，再看资源、边界和承接条件能不能撑住` : "要先看资源、边界和承接条件能不能撑住"}。`;
    }
    if (riseThenStall) {
      return `结论先看：这个项目${buildDomainSpecificOutcomeLead(q, structuredJudgment?.movingLines || "", "riseThenStall") || "眼下会先有动静，但后面还会卡"}。关键${dominantMove.keyClause ? `${dominantMove.keyClause}，${settlementBoundary.leadWarning || "先别把过程里的波动误当成真正推进"}` : (settlementBoundary.leadWarning || "不是先冲进度，而是先防先起后挫")}。`;
    }
    if (unsettledResult) {
      return `结论先看：这个项目${buildDomainSpecificOutcomeLead(q, structuredJudgment?.movingLines || "", "unsettled") || "现在能谈，但还没坐实"}。关键${dominantMove.keyClause ? `${dominantMove.keyClause}，${settlementBoundary.leadWarning || "先别把口头松动当成最后定局"}` : (settlementBoundary.leadWarning || "先别把口头松动当成最后定局")}。`;
    }
    if (/伏神/u.test(yongshen) || /六冲|阻力|牵制|回头克/u.test(`${constraints} ${pairSummary}`)) {
      return `结论先看：这个项目不成。关键${dominantMove.keyClause ? `${dominantMove.keyClause}，眼下先别急着往成局上推` : "阻力还没化开，眼下先别急着往成局上推"}。`;
    }
    if (/六合|应生世|回头生|进神/u.test(`${supports} ${pairSummary}`)) {
      return `结论先看：这个项目能成。关键${dominantMove.keyClause ? `${dominantMove.keyClause}，再把顾虑和合作边界说透` : "是把顾虑和合作边界先说透"}。`;
    }
  }

  if (/裁员|被裁|优化|裁撤|裁掉|精简/u.test(q)) {
    if (unsettledResult) {
      return `结论先看：现在还不能直接断成一定会裁员，眼下更像先有风声和调整意向，但还没坐实成正式名单。关键${dominantMove.keyClause ? `${dominantMove.keyClause}，${settlementBoundary.leadWarning || "先别把口头风声和正式名单当成一回事"}` : (settlementBoundary.leadWarning || "先别把口头风声和正式名单当成一回事")}。`;
    }
    if (riseThenStall) {
      return `结论先看：会有裁员或优化动作，但眼前更像先起风声，后面才会走到正式节点。关键${dominantMove.keyClause ? `${dominantMove.keyClause}，${settlementBoundary.leadWarning || "先别把第一波通知或风声当成最后定局"}` : (settlementBoundary.leadWarning || "先别把第一波通知或风声当成最后定局")}。`;
    }
    if (unstableOpportunity) {
      return `结论先看：暂时不会直接落到裁员名单，但裁员风险已经露出来。关键${dominantMove.keyClause ? `${dominantMove.keyClause}，再看谁那一侧先接不住` : "先看核心条件、自己一侧还是流程端哪边先接不住"}。`;
    }
    if (/偏受阻|拉扯中/u.test(tendency) || /官鬼|忌神|回头克|受制|六冲/u.test(`${constraints} ${pairSummary}`)) {
      return `结论先看：会有裁员或优化压力。关键${dominantMove.keyClause ? `${dominantMove.keyClause}，先别把这件事只当传闻` : "先别把这件事只当传闻，重点看它会不会往正式节点继续走"}。`;
    }
    if (/偏有利/u.test(tendency) && /相生|六合|应生世|回头生/u.test(`${supports} ${pairSummary}`)) {
      return `结论先看：这次不会真的落到裁员名单上。关键${dominantMove.keyClause ? `${dominantMove.keyClause}，但还是要盯正式通知和流程端有没有后续变化` : "但还是要盯正式通知和流程端有没有后续变化"}。`;
    }
    return "结论先看：现在还不能直接断成会不会裁员。关键先看正式通知、名单节点和流程端会不会继续往下承接。";
  }

  if (/换工作|跳槽|离职|辞职|换岗/u.test(q)) {
    if (unstableOpportunity) {
      return `结论先看：这次换工作${buildDominantUnstableLead(structuredJudgment?.movingLines || "") || "不是没机会，但现在还接不住"}。关键${dominantMove.keyClause ? `${dominantMove.keyClause}，再把承接条件补齐` : "先把承接条件补齐，再决定怎么动"}。`;
    }
    if (riseThenStall) {
      return `结论先看：这次换工作${buildDominantOutcomeLead(structuredJudgment?.movingLines || "", "riseThenStall") || "眼下会先有动静，但后面还会卡"}。关键${dominantMove.keyClause ? `${dominantMove.keyClause}，先别把眼前松动当成马上能走` : "先别把眼前松动当成马上能走"}。`;
    }
    if (unsettledResult) {
      return `结论先看：这次换工作${buildDominantOutcomeLead(structuredJudgment?.movingLines || "", "unsettled") || "现在能谈，但还没坐实"}。关键${dominantMove.keyClause ? `${dominantMove.keyClause}，先别把意向和口头松动当成立刻能成` : "先别把意向和口头松动当成立刻能成"}。`;
    }
    if (chosenSource === "伏神" || /六冲|旬空|月破|回头克|受制/u.test(`${constraints} ${yongshen}`) || tendency === "偏受阻") {
      return "结论先看：现在不适合马上换工作。关键是先把卡点处理掉，再试探机会。";
    }
    if (tendency === "偏有利") {
      return "结论先看：适合换工作，但更适合先试探，不适合马上裸辞。";
    }
    return "结论先看：可以开始动换工作的念头，但更适合先试探机会，不适合直接辞。";
  }

  if (/感情|关系|对象|复合|婚姻|暧昧/u.test(q)) {
    if (unsettledResult) {
      return `结论先看：这段关系${buildDomainSpecificOutcomeLead(q, structuredJudgment?.movingLines || "", "unsettled") || "现在能谈，但还没坐实"}。关键${dominantMove.keyClause ? `${dominantMove.keyClause}，${settlementBoundary.leadWarning || "先别把靠近、松动或口头好转当成已经定下"}` : (settlementBoundary.leadWarning || "先别把靠近、松动或口头好转当成已经定下")}。`;
    }
    if (/兄弟爻|第三者|扰局/u.test(learnedLessons) || /相冲|受制|伏神/u.test(`${constraints} ${pairSummary} ${caseRuleSummary}`)) {
      return `结论先看：这段关系现在还难坐实。关键${dominantMove.keyClause ? `${dominantMove.keyClause}，再分清到底是谁或什么在搅局` : "不是急着要答案，而是先分清到底是谁或什么在搅局"}。`;
    }
    if (tendency === "偏有利" && /相生|六合|应生世/u.test(`${supports} ${pairSummary}`)) {
      return "结论先看：这段关系有机会往前走。关键是先把双方真实态度和现实安排说透。";
    }
    return "结论先看：这段关系还在拉扯里。关键是先看彼此态度能不能坐实。";
  }

  if (/健康|病|治疗|身体|恢复|检查/u.test(q)) {
    if (/医嘱|药效|近病久病|方案已经定下/u.test(learnedLessons) || /旬空|月破|回头克/u.test(`${constraints} ${yongshen} ${caseRuleSummary}`)) {
      return "结论先看：这件事不能只看眼前感觉。关键要分清是方案有没有坐实，还是身体效果还没显出来。";
    }
    return "结论先看：恢复不是一下子见分晓。关键先看治疗方案和身体反应是不是同向。";
  }

  if (/搬家|搬迁|迁移|出行|归期|调动|回去|去哪里|方向/u.test(q)) {
    if (unstableOpportunity) {
      return `结论先看：这件事${buildDominantUnstableLead(structuredJudgment?.movingLines || "") || "不是完全不能动，但眼下未必接得住"}。关键${dominantMove.keyClause ? `${dominantMove.keyClause}，再看时间、方向和现实承接条件能不能一起跟上` : "先看时间、方向和现实承接条件能不能一起跟上"}。`;
    }
    if (riseThenStall) {
      return `结论先看：这件事眼下会先有动静，但后面还会反复。关键${dominantMove.keyClause ? `${dominantMove.keyClause}，先别把眼前松动当成已经能顺利成行` : "先别把眼前松动当成已经能顺利成行"}。`;
    }
    if (unsettledResult) {
      return `结论先看：这件事现在能谈能动，但还没坐实。关键${dominantMove.keyClause ? `${dominantMove.keyClause}，先别把口头安排或短暂松动当成最后定下` : "先别把口头安排或短暂松动当成最后定下"}。`;
    }
    if (/方向|归期|空冲反复/u.test(learnedLessons) || /旬空|六冲|回头克/u.test(`${constraints} ${pairSummary} ${caseRuleSummary}`)) {
      return `结论先看：这件事眼下还会有反复。关键${dominantMove.keyClause ? `${dominantMove.keyClause}，再看归期能不能坐实，以及往哪个方向动更顺` : "是先看归期能不能坐实，以及往哪个方向动更顺"}。`;
    }
    return `结论先看：这件事可以动。关键${dominantMove.keyClause ? `${dominantMove.keyClause}，再把时间和方向同时看清` : "是先把时间和方向同时看清"}。`;
  }

  if (/官司|诉讼|仲裁|纠纷|处罚|责任/u.test(q)) {
    if (/证据|责任链/u.test(learnedLessons) || /受制|月破|旬空/u.test(`${constraints} ${yongshen} ${caseRuleSummary}`)) {
      return "结论先看：这件事不只是有理没理。关键要看证据链和责任落点能不能站住。";
    }
    return "结论先看：这件事要看谁更占上风。关键在证据和世应强弱。";
  }

  if (/房子|房宅|失物|丢了|找回|租房|买房|产权/u.test(q)) {
    if (/物类|方向|房宅题兼看父母与卦宫/u.test(learnedLessons) || /房宅|卦宫|物类/u.test(caseRuleSummary)) {
      return "结论先看：这件事不能一句话硬断。关键先分清是物类、方向，还是房宅本身的承接问题。";
    }
    return "结论先看：这件事先别急着问结果。关键是先把对象和落点分准。";
  }

  if (chosenSource === "伏神") {
    return hasCaseRuleDomain("yongshen") || /用神不现|伏神|飞神/u.test(caseRuleText)
      ? "结论先看：这件事现在还不能轻断成败。用神不现不等于没有，先看伏神能不能透出来。"
      : "结论先看：这件事现在还不能轻易判成。关键落点还没完全透出来。";
  }
  if ((hasCaseRuleDomain("strength") || /逢空|旬空|假空/u.test(caseRuleText)) && /旬空/u.test(yongshen) && !/休囚|真空/u.test(yongshen)) {
    return "结论先看：这件事眼下还没坐实，但不宜一见空就断没戏。先看后面能不能出空转实。";
  }
  if ((hasCaseRuleDomain("timing") || /月破|出月/u.test(caseRuleText)) && /月破/u.test(yongshen)) {
    return "结论先看：这件事眼下先别断成定局。月破先弱，往往要等出月后再看结果坐不坐实。";
  }
  const explicitOutcome = buildGenericQuestionOutcome(q, tendency);
  if (tendency === "偏有利") {
    return explicitOutcome
      ? `结论先看：${explicitOutcome}。眼下更像有承接，关键是顺着有利信号去推进。`
      : "结论先看：成。眼下更像有承接，关键是顺着有利信号去推进。";
  }
  if (tendency === "偏受阻") {
    return explicitOutcome
      ? `结论先看：${explicitOutcome}。眼下阻力偏重，先处理卡点比急着要答案更重要。`
      : "结论先看：不成。眼下阻力偏重，先处理卡点比急着要答案更重要。";
  }
  if (/六冲|旬空|月破|回头克/u.test(constraints)) {
    const unsettledOutcome = buildGenericQuestionUnsettledOutcome(q);
    return unsettledOutcome
      ? `结论先看：${unsettledOutcome}。先把最明显的卡点处理掉。`
      : "结论先看：现在还不能轻判成败。先把最明显的卡点处理掉。";
  }
  if (caseSummary || caseRuleSummary) {
    return "结论先看：这件事先别急着一句断死。关键要先抓住类似卦例里反复出现的那层真实卡点。";
  }
  return "";
}

function buildTimingConclusion({ question = "", mounting = null, structuredJudgment = null } = {}) {
  const q = String(question || "");
  if (!/几月|几月份|什么时候|何时|多久|应期|获批|审批|批复|落地时间/u.test(q)) {
    return "";
  }

  const rows = mounting?.primary?.rows || [];
  const chosenIndex = mounting?.yongshenSelection?.chosenIndex ?? -1;
  const chosenRow = chosenIndex >= 0 ? rows[chosenIndex] : null;
  const movingRows = rows.filter((row) => row.moving);
  const hiddenCandidate = mounting?.yongshenSelection?.hiddenCandidate || null;
  const targetBranch =
    chosenRow?.branch ||
    movingRows[0]?.branch ||
    hiddenCandidate?.branch ||
    rows.find((row) => row.isShi)?.branch ||
    "";
  const monthLabel = branchToTimingLabel(targetBranch, mounting?.createdAt);
  const currentMonthBranch = String(mounting?.monthBuild || "").slice(0, 1);
  const outOfMonthLabel = currentMonthBranch ? branchToTimingLabel(nextBranch(currentMonthBranch), mounting?.createdAt) : "";
  const clashLabel = targetBranch ? branchToTimingLabel(opposingBranch(targetBranch), mounting?.createdAt) : "";
  const tendency = structuredJudgment?.tendency?.level || "";
  const yongshen = structuredJudgment?.yongshen?.summary || "";
  const constraints = `${(structuredJudgment?.constraints || []).join(" ")} ${yongshen}`.trim();
  const blocked = /伏神|旬空|月破|回头克|六冲|受制|日破/u.test(constraints);
  const isVoid = Boolean(chosenRow?.isXunkong || hiddenCandidate?.isXunkong);
  const isMonthBroken = Boolean(chosenRow?.monthBroken || hiddenCandidate?.monthBroken);
  const isHidden = Boolean(hiddenCandidate && !chosenRow);
  const singleMove = movingRows.length === 1 ? movingRows[0] : null;
  const singleMoveMonthLabel = singleMove?.branch ? branchToTimingLabel(singleMove.branch, mounting?.createdAt) : "";
  const hiddenCarrierRow = hiddenCandidate ? rows[hiddenCandidate.index] || null : null;
  const hiddenRelation = hiddenCarrierRow?.hiddenSpiritRelation || "";
  const flyingClashLabel = hiddenCarrierRow?.branch
    ? branchToTimingLabel(opposingBranch(hiddenCarrierRow.branch), mounting?.createdAt)
    : "";
  const transformEffect = chosenRow?.transformEffect || singleMove?.transformEffect || "";
  const monthGateLabel = outOfMonthLabel || monthLabel || "";
  const revealLabel = clashLabel || monthLabel || singleMoveMonthLabel || "";
  const hasHardTimingSignal = Boolean(
    isVoid ||
      isMonthBroken ||
      isHidden ||
      singleMove ||
      /回头生|回头克/u.test(transformEffect) ||
      hiddenRelation === "飞来克伏"
  );
  const shiRow = rows.find((row) => row.isShi) || null;
  const yingRow = rows.find((row) => row.isYing) || null;
  const timingKeyRow = pickTimingPriorityMove({ movingRows, chosenRow, hiddenCandidate, shiRow, yingRow });
  const timingKeyMonthLabel = timingKeyRow?.branch ? branchToTimingLabel(timingKeyRow.branch, mounting?.createdAt) : "";
  const timingMoveRoles = describeTimingMoveRoles({ movingRows, keyRow: timingKeyRow });
  const timingPriority = buildTimingUnlockPriority({
    isVoid,
    isMonthBroken,
    isHidden,
    hiddenRelation,
    outOfMonthLabel,
    clashLabel,
    monthLabel,
    flyingClashLabel,
    singleMoveMonthLabel,
  });
  const gateStageLabel = timingPriority.gateLabels.find(Boolean) || timingPriority.gateLabel || "";

  if (/获批|审批|批复/u.test(q)) {
    if (!singleMove && movingRows.length >= 2 && timingKeyMonthLabel && timingPriority.hasPriority) {
      const finalTimingLabel = timingPriority.finalLabel || timingKeyMonthLabel;
      return `结论先看：这件事不会马上获批，应期要${timingPriority.orderText}。${buildTimingStageConclusion({
        question: q,
        gateLabel: gateStageLabel,
        finalLabel: finalTimingLabel,
        rowLabel: formatRowLabel(timingKeyRow),
        blocked: true,
      })}${timingMoveRoles.backgroundText ? `${timingMoveRoles.backgroundText}。` : "其余动爻更像过程里的波动，不先定最后结果。"}`
    }
    if (!singleMove && movingRows.length >= 2 && timingKeyMonthLabel && !timingPriority.hasPriority) {
      return `结论先看：${buildTimingStageConclusion({
        question: q,
        finalLabel: timingKeyMonthLabel,
      })}${timingMoveRoles.keyText ? `${timingMoveRoles.keyText}，` : "关键动线更能定结果时间，"}${timingMoveRoles.backgroundText || "其余动爻先作背景波动"}。`;
    }
    if (singleMoveMonthLabel && timingPriority.hasPriority) {
      return `结论先看：这件事不会马上获批，应期要${timingPriority.orderText}。${buildTimingStageConclusion({
        question: q,
        gateLabel: gateStageLabel,
        finalLabel: singleMoveMonthLabel,
        blocked: true,
      })}`;
    }
    if (isVoid && isMonthBroken && (monthGateLabel || revealLabel)) {
      return `结论先看：这件事当下不会获批，先要出月再出空，更像等到${monthGateLabel || revealLabel}之后，靠近${revealLabel || monthGateLabel}前后才见批复。`;
    }
    if (hiddenRelation === "飞来克伏" && (flyingClashLabel || revealLabel)) {
      return `结论先看：这件事眼前不会获批，关键落点还被飞神压住，更像要等到${flyingClashLabel || revealLabel}前后冲开阻力后再见批复。`;
    }
    if (isVoid && (revealLabel || monthLabel)) {
      return `结论先看：这件事不会马上获批，更像要等到${revealLabel || monthLabel}${clashLabel ? "冲空" : "出空"}后见批复。`;
    }
    if (isMonthBroken && monthGateLabel) {
      return `结论先看：这件事当月不容易获批，更像先出月，再到${monthGateLabel}前后见批复。`;
    }
    if (isHidden && (flyingClashLabel || revealLabel)) {
      return `结论先看：这件事眼前还不会获批，关键落点还伏着，更像到${flyingClashLabel || revealLabel}前后才会透出结果。`;
    }
    if (singleMoveMonthLabel && transformEffect === "回头生" && !blocked) {
      return `结论先看：这件事更像在${singleMoveMonthLabel}前后获批，动爻点月又带回头生，结果会在那时段被坐实。`;
    }
    if (singleMoveMonthLabel && transformEffect === "回头克") {
      return `结论先看：这件事不会很快获批。虽然动爻点在${singleMoveMonthLabel}，但回头克说明先有反复，往往要拖后再批。`;
    }
    if (singleMoveMonthLabel && !blocked) {
      return `结论先看：这件事更像在${singleMoveMonthLabel}前后获批，动爻已经把时间先点出来了。`;
    }
    if (blocked && monthLabel && !hasHardTimingSignal) {
      return `结论先看：这件事短期内不会马上获批，但这卦当前还不能把月份坐实。卦里先露出${monthLabel}这个时点，只能先当参考，不能直接认成最终批复月。`;
    }
    if (blocked && monthLabel) {
      return `结论先看：这件事更像在${monthLabel}前后见批复；如果眼前阻力不化，也可能先拖后批。`;
    }
    if (blocked) {
      return "结论先看：这件事短期内还不会获批，当前卦里还没有把具体月份坐实。";
    }
    if (monthLabel) {
      if (!hasHardTimingSignal) {
        return `结论先看：这件事会获批，但这卦当前还不能把月份坐实。卦里先露出${monthLabel}这个时点，只能先当参考，不宜直接认成最终批复月。`;
      }
      return `结论先看：这件事更像在${monthLabel}前后获批。关键是中间别被材料、流程或对接节点绊住。`;
    }
    return tendency === "偏受阻"
      ? "结论先看：这件事短期内还不会获批，当前卦里还没有把具体时间坐实。"
      : "结论先看：这件事会获批，但当前卦里还没把具体月份钉死。";
  }

  if (!singleMove && movingRows.length >= 2 && timingKeyMonthLabel && timingPriority.hasPriority) {
    const finalTimingLabel = timingPriority.finalLabel || timingKeyMonthLabel;
    return blocked
      ? `结论先看：这件事不会马上见结果，应期要${timingPriority.orderText}。${buildTimingStageConclusion({
        question: q,
        gateLabel: gateStageLabel,
        finalLabel: finalTimingLabel,
        rowLabel: formatRowLabel(timingKeyRow),
        blocked: true,
      })}${timingMoveRoles.backgroundText ? `${timingMoveRoles.backgroundText}。` : "其余动爻更像过程里的波动，不先定最后结果。"}`
      : `结论先看：${buildTimingStageConclusion({
        question: q,
        gateLabel: gateStageLabel,
        finalLabel: finalTimingLabel,
        rowLabel: formatRowLabel(timingKeyRow),
        blocked: false,
      })}${timingMoveRoles.backgroundText ? `${timingMoveRoles.backgroundText}。` : "其余动爻更像过程里的波动，不先定最后结果。"}`
  }

  if (!singleMove && movingRows.length >= 2 && timingKeyMonthLabel && !timingPriority.hasPriority) {
    return blocked
      ? `结论先看：${buildTimingStageConclusion({
        question: q,
        finalLabel: timingKeyMonthLabel,
        blocked: true,
      })}${timingMoveRoles.keyText ? `${timingMoveRoles.keyText}，` : "关键动线更能定结果时间，"}${timingMoveRoles.backgroundText || "其余动爻先作背景波动"}。`
      : `结论先看：${buildTimingStageConclusion({
        question: q,
        finalLabel: timingKeyMonthLabel,
      })}${timingMoveRoles.keyText ? `${timingMoveRoles.keyText}，` : "关键动线更能定结果时间，"}${timingMoveRoles.backgroundText || "其余动爻先作背景波动"}。`;
  }

  if (monthLabel) {
    return blocked
      ? `结论先看：这件事更像在${monthLabel}前后见结果，但眼下还有拖延和反复。`
      : `结论先看：这件事更像在${monthLabel}前后见结果。`;
  }

  return blocked
    ? "结论先看：这件事短期内还不会很快见结果。"
    : "结论先看：这件事会见结果，但当前卦里还没把具体时间钉死。";
}

export function buildRuleDrivenResultBasis({ question = "", type = "", mounting = null, structuredJudgment = null } = {}) {
  const q = String(question || "");
  if (!mounting || !structuredJudgment) return "";

  const rows = mounting.primary?.rows || [];
  const chosenIndex = mounting?.yongshenSelection?.chosenIndex ?? -1;
  const chosenRow = chosenIndex >= 0 ? rows[chosenIndex] : null;
  const hiddenCandidate = mounting?.yongshenSelection?.hiddenCandidate || null;
  const chosenLabel = mounting?.yongshenSelection?.chosenLabel || mounting?.preferredYongshen || "用神";
  const movingRows = rows.filter((row) => row.moving);
  const singleMove = movingRows.length === 1 ? movingRows[0] : null;
  const hiddenCarrierRow = hiddenCandidate ? rows[hiddenCandidate.index] || null : null;
  const hiddenRelation = hiddenCarrierRow?.hiddenSpiritRelation || "";
  const targetBranch =
    chosenRow?.branch ||
    singleMove?.branch ||
    hiddenCandidate?.branch ||
    rows.find((row) => row.isShi)?.branch ||
    "";
  const monthLabel = branchToTimingLabel(targetBranch, mounting?.createdAt);
  const currentMonthBranch = String(mounting?.monthBuild || "").slice(0, 1);
  const outOfMonthLabel = currentMonthBranch ? branchToTimingLabel(nextBranch(currentMonthBranch), mounting?.createdAt) : "";
  const clashLabel = targetBranch ? branchToTimingLabel(opposingBranch(targetBranch), mounting?.createdAt) : "";
  const flyingClashLabel = hiddenCarrierRow?.branch
    ? branchToTimingLabel(opposingBranch(hiddenCarrierRow.branch), mounting?.createdAt)
    : "";
  const transformEffect = chosenRow?.transformEffect || singleMove?.transformEffect || "";
  const isVoid = Boolean(chosenRow?.isXunkong || hiddenCandidate?.isXunkong);
  const isMonthBroken = Boolean(chosenRow?.monthBroken || hiddenCandidate?.monthBroken);
  const isHidden = Boolean(hiddenCandidate && !chosenRow);
  const hardTiming = Boolean(isVoid || isMonthBroken || isHidden || singleMove || /回头生|回头克/u.test(transformEffect) || hiddenRelation === "飞来克伏");
  const constraints = `${(structuredJudgment?.constraints || []).join(" ")} ${structuredJudgment?.yongshen?.summary || ""}`.trim();
  const caseRuleSignals = structuredJudgment?.caseRuleSignals || {};
  const conflictPriority = structuredJudgment?.conflictPriority || {};
  const caseRuleEntries = caseRuleSignals.entries || [];
  const caseRuleText = [caseRuleSignals.summary, ...(caseRuleSignals.supports || []), ...(caseRuleSignals.constraints || [])].join(" ");
  const hasCaseRuleDomain = (domain) => caseRuleEntries.some((entry) => entry.domain === domain);
  const opening = chosenRow
    ? `这次先取${mounting?.preferredYongshen || "用神"}，落在${chosenLabel}。${summarizeTimingRowState(chosenRow)}`
    : hiddenCandidate
      ? `这次先取${mounting?.preferredYongshen || "用神"}，卦中不现，改从伏神看，落在${chosenLabel}。${summarizeTimingHiddenState(hiddenCandidate, hiddenCarrierRow)}`
      : `这次先看${chosenLabel}，再根据动爻、月建、日辰和旬空来推结果落点。`;
  const movingTail = singleMove
    ? `动爻重点落在${singleMove.label}${singleMove.sixKin}${singleMove.branch}${singleMove.branchElement}${transformEffect ? `，并且${transformEffect}` : ""}。`
    : movingRows.length
      ? `这卦动爻有${movingRows.map((row) => `${row.label}${row.sixKin}${row.branch}${row.branchElement}`).join("、")}，要先看哪一爻真正点时间。`
      : "本卦没有独发来单点时间，所以应期不能只凭一条线硬断。";
  const foundationalTail = buildFoundationalBasisTail({
    chosenRow,
    hiddenCandidate,
    hasCaseRuleDomain,
    caseRuleText,
  });
  const caseRuleBasisTail = buildCaseRuleBasisTail(caseRuleText);
  const settlementSideBasisTail = buildSettlementSideBasisTail(caseRuleText, structuredJudgment?.movingLines || "");
  const shiRow = rows.find((row) => row.isShi) || null;
  const yingRow = rows.find((row) => row.isYing) || null;
  const timingKeyRow = pickTimingPriorityMove({ movingRows, chosenRow, hiddenCandidate, shiRow, yingRow });
  const timingKeyMonthLabel = timingKeyRow?.branch ? branchToTimingLabel(timingKeyRow.branch, mounting?.createdAt) : "";
  const timingMoveRoles = describeTimingMoveRoles({ movingRows, keyRow: timingKeyRow });
  const timingPriority = buildTimingUnlockPriority({
    isVoid,
    isMonthBroken,
    isHidden,
    hiddenRelation,
    outOfMonthLabel,
    clashLabel,
    monthLabel,
    flyingClashLabel,
    singleMoveMonthLabel: singleMove?.branch ? branchToTimingLabel(singleMove.branch, mounting?.createdAt) : "",
  });
  const stageLabels = inferTimingStageLabels(q);

  if (/几月|几月份|什么时候|何时|多久|应期|获批|审批|批复|落地时间/u.test(q)) {
    if (singleMove && timingPriority.hasPriority) {
      const gateHint = buildTimingGateHint(timingPriority);
      return `应期依据：${opening} 这卦虽然独发动爻先点在${singleMove.label}${singleMove.branch}${singleMove.branchElement}，但眼前还带${[
        isVoid ? "旬空" : "",
        isMonthBroken ? "月破" : "",
        isHidden ? "伏神未透" : "",
        hiddenRelation === "飞来克伏" ? "飞神压伏" : "",
      ].filter(Boolean).join("、")}，应期要${timingPriority.orderText}。${movingTail}${foundationalTail ? ` ${foundationalTail}` : ""}${gateHint} 白话说，先把${stageLabels.formalStage}这一层等到位，再把动爻点出的月份当成更可能走到${stageLabels.finalStage}的时点。`;
    }
    if (!singleMove && movingRows.length >= 2 && timingKeyRow && timingKeyMonthLabel) {
      if (timingPriority.hasPriority) {
        const gateHint = buildTimingGateHint(timingPriority, {
          finalLabelOverride: timingKeyMonthLabel,
          rowLabel: formatRowLabel(timingKeyRow),
        });
        return `应期依据：${opening} 这卦动爻不止一处，不能把几条动线并排当时间点。${movingTail}${foundationalTail ? ` ${foundationalTail}` : ""} 应期先看${formatRowLabel(timingKeyRow)}这条关键动线，但眼前还要按「${timingPriority.orderText}」的顺序先把前置关口解开；${timingMoveRoles.keyText}${timingMoveRoles.backgroundText ? `，${timingMoveRoles.backgroundText}` : ""}。${gateHint} 白话说，更像先在前面的月份进入${stageLabels.formalStage}，再把后面的关键月份当成真正走到${stageLabels.finalStage}的时点。`;
      }
      return `应期依据：${opening} 这卦动爻不止一处，不能把几条动线并排当时间点。${movingTail}${foundationalTail ? ` ${foundationalTail}` : ""} 应期先看${formatRowLabel(timingKeyRow)}这条关键动线，再把${timingKeyMonthLabel}当作优先参考；${timingMoveRoles.keyText}${timingMoveRoles.backgroundText ? `，${timingMoveRoles.backgroundText}` : ""}。白话说，这个时间点更像真正走到${stageLabels.finalStage}的时候。`;
    }
    if (isVoid) {
      return `应期依据：${opening} 用神逢旬空，这类题先不急着看眼前，而是先看冲空或出空。${movingTail}${foundationalTail ? ` ${foundationalTail}` : ""} 所以当前先把${clashLabel || monthLabel}当作结果较容易落地的时点。`;
    }
    if (isMonthBroken) {
      return `应期依据：${opening} 用神月破，当月不主成，先按出月来推。${movingTail}${foundationalTail ? ` ${foundationalTail}` : ""} 所以这一卦先不看当月，而是把${outOfMonthLabel || monthLabel}放在前面。`;
    }
    if (isHidden) {
      return `应期依据：${opening} 用神不在明处，先看伏神何时透出。${movingTail}${foundationalTail ? ` ${foundationalTail}` : ""} 所以现在只能把${flyingClashLabel || clashLabel || monthLabel}先当可能应期，不能直接钉死。`;
    }
    if (singleMove && transformEffect === "回头生") {
      return `应期依据：${opening} 这卦独发动爻点在${singleMove.label}${singleMove.branch}${singleMove.branchElement}，又带回头生，说明这个时点不只是起念，而是更容易把结果坐实。${foundationalTail ? ` ${foundationalTail}` : ""} 所以时间先落在${branchToTimingLabel(singleMove.branch, mounting?.createdAt)}附近。`;
    }
    if (singleMove && transformEffect === "回头克") {
      return `应期依据：${opening} 这卦虽然独发动爻先点出${branchToTimingLabel(singleMove.branch, mounting?.createdAt)}，但回头克说明先有反复。${foundationalTail ? ` ${foundationalTail}` : ""} 所以这个时点更像先起波折，不一定就是最终落地月。`;
    }
    if (singleMove) {
      return `应期依据：${opening} 这卦以独发动爻为先，动爻落在${singleMove.label}${singleMove.branch}${singleMove.branchElement}。${foundationalTail ? ` ${foundationalTail}` : ""} 所以先把${branchToTimingLabel(singleMove.branch, mounting?.createdAt)}当主要应期参考。`;
    }
    if (!hardTiming && monthLabel) {
      return `应期依据：${opening} ${movingTail}${foundationalTail ? ` ${foundationalTail}` : ""} 卦里目前只露出${monthLabel}这个时点，但没有出空、出月、伏神透出或独发点月这类硬信号。 所以这个月份只能先作参考，不能直接钉死成最后批复月。`;
    }
    return `应期依据：${opening} ${movingTail}${foundationalTail ? ` ${foundationalTail}` : ""} 当前主要还是看用神得失与阻力消长，${constraints ? `卦里显出的牵制是${constraints}。` : "还没有足够硬的应期信号。"}`
  }

  const tendency = structuredJudgment?.tendency?.summary || "";
  const shiYing = structuredJudgment?.shiYing?.summary || "";
  const pairSummary = structuredJudgment?.pairSignals?.summary || "";
  const dominantMoveBasisTail = buildDominantMoveBasisTail(structuredJudgment?.movingLines || "");
  const conflictBasisTail = buildConflictPriorityBasisTail({
    question: q,
    conflictPriority,
    movingLines: structuredJudgment?.movingLines || {},
  });
  return [conflictBasisTail, foundationalTail, caseRuleBasisTail, settlementSideBasisTail, dominantMoveBasisTail, tendency, shiYing, pairSummary].filter(Boolean).join(" ");
}

function buildConflictPriorityBasisTail({ question = "", conflictPriority = {}, movingLines = {} } = {}) {
  if (!conflictPriority || !conflictPriority.summary) return "";
  const labels = inferQuestionSceneLabels(question);
  const target = movingLines?.dominantTarget || "";
  const side = target === "shi"
    ? labels.self
    : target === "ying"
      ? labels.other
      : labels.core;
  if (Array.isArray(conflictPriority.gates) && conflictPriority.gates.length) {
    return `总裁决先看：这卦眼下还带 ${conflictPriority.gates.join("、")} 这些资格层卡点，所以先不把松动、受理、安排或点月直接听成最后结果；要先看 ${side} 这一层有没有真正过门槛。`;
  }
  return `总裁决先看：这卦资格层眼下不算最硬的卡点，先顺 ${trimTrailingPunctuation(conflictPriority.dominantAxis || "主导动线")} 往下断，再分它现在停在节点，还是已经往最后落地走。`;
}

function summarizeTimingRowState(row) {
  const parts = [];
  if (row.isXunkong) parts.push("逢旬空");
  if (row.monthBroken) parts.push("遇月破");
  if (row.dayBroken) parts.push("被日破");
  if (row.monthState) parts.push(`月建${row.monthState}`);
  if (row.dayState) parts.push(`日辰${row.dayState}`);
  return parts.length ? `当前${parts.join("，")}。` : "当前先看它能否得月日生扶。";
}

function summarizeTimingHiddenState(hiddenCandidate, hiddenCarrierRow) {
  const parts = [];
  if (hiddenCandidate?.isXunkong) parts.push("伏神逢旬空");
  if (hiddenCandidate?.monthBroken) parts.push("伏神月破");
  if (hiddenCandidate?.monthState) parts.push(`月建${hiddenCandidate.monthState}`);
  if (hiddenCandidate?.dayState) parts.push(`日辰${hiddenCandidate.dayState}`);
  if (hiddenCarrierRow?.hiddenSpiritRelation) parts.push(hiddenCarrierRow.hiddenSpiritRelation);
  return parts.length ? `当前${parts.join("，")}。` : "当前先看它后面能不能透出来。";
}

function buildFoundationalBasisTail({ chosenRow = null, hiddenCandidate = null, hasCaseRuleDomain = () => false, caseRuleText = "" } = {}) {
  const parts = [];

  if ((hasCaseRuleDomain("yongshen") || /用神不现|伏神|飞神/u.test(caseRuleText)) && hiddenCandidate && !chosenRow) {
    parts.push("用神不现不等于事情没有，先分是伏着未透，还是被飞神压住。");
  }

  if ((hasCaseRuleDomain("strength") || hasCaseRuleDomain("timing") || /逢空|旬空|假空|出空|冲空/u.test(caseRuleText)) && chosenRow?.isXunkong) {
    const hasRoot = ["生", "比和"].includes(chosenRow.monthState) || ["生", "比和"].includes(chosenRow.dayState);
    if (hasRoot) {
      parts.push("这一层更像旺相逢空，眼下未坐实，不宜一见空就断死。");
    }
  }

  if ((hasCaseRuleDomain("timing") || /月破|出月/u.test(caseRuleText)) && (chosenRow?.monthBroken || hiddenCandidate?.monthBroken)) {
    parts.push("月破先主当下不实，多等出月、逢合或再得扶后，时间才往实处落。");
  }

  return parts.join(" ");
}

function buildCaseRuleBasisTail(caseRuleText = "") {
  const text = String(caseRuleText || "");
  if (!text) return "";

  const parts = [];
  if (/关键线/u.test(text)) {
    parts.push("多动并起时，不宜平均分力，要先抓碰到用神、世应的那条主导线。");
  }
  if (/先松后紧|先起动静/u.test(text)) {
    parts.push("这卦眼下虽有动静，但不等于后面就顺，更要防先起后挫。");
  }
  if (/接得住|承接条件/u.test(text)) {
    parts.push("卦上虽露机会，但先看自己和对象能不能真正承住。");
  }
  if (/意向当成立成|结果未必已经坐实|可谈基础/u.test(text)) {
    parts.push("世应就算有可谈基础，也别急着把口头松动当成最后定局。");
  }
  if (/先看出月，再看出空|先看出空，再把独发动爻点出的时点|先看冲开飞神|先看伏神透出/u.test(text)) {
    parts.push("应期多信号并见时，先把锁住结果的那层解开，再把动爻点出的月份当成真正落地时点。");
  }
  if (/关键动线|其余动爻多作背景摇动|不能把几处动爻并排当时间点/u.test(text)) {
    parts.push("应期遇多动爻时，先抓碰到用神、世应的关键动线，其余动爻先作背景。");
  }

  return parts.join(" ");
}

function buildSettlementSideBasisTail(caseRuleText = "", movingLines = "") {
  const text = String(caseRuleText || "");
  if (!text) return "";

  const target = movingLines?.dominantTarget || "";
  const unstableOpportunity = /接得住|承接条件/u.test(text);
  const unsettledResult = /意向当成立成|结果未必已经坐实|没坐实|未坐实|可谈基础/u.test(text);

  if (unstableOpportunity) {
    if (target === "yongshen") return "这卦眼下更像核心条件没站住，不是完全没机会，而是关键承接层还没撑住。";
    if (target === "shi") return "这卦眼下更像自己这边先接不住，不是完全没机会，而是自己这边的承接和退路还没跟上。";
    if (target === "ying") return "这卦眼下更像对面、对象或流程端还接不住，不是完全没机会，而是那一侧还没继续把事情往下承住。";
    return "这卦眼下不是完全没机会，而是承接这一层还没真正站住。";
  }

  if (unsettledResult) {
    if (target === "yongshen") return "这卦眼下更像核心条件有松动，但还没坐实，别把表面推进当成最后结果。";
    if (target === "shi") return "这卦眼下更像自己这边先有松动，但还没坐实，别把眼前动作当成已经稳住。";
    if (target === "ying") return "这卦眼下更像对面、对象或流程端先松口，但还没坐实，别把一时承接当成最后站稳。";
    return "这卦眼下更像已经有松动，但还没坐实，别把口头或阶段性推进当成最后结果。";
  }

  return "";
}

function buildDominantOutcomeLead(movingLines = "", mode = "") {
  const target = movingLines?.dominantTarget || "";
  if (mode === "unsettled") {
    if (target === "yongshen") return "核心条件眼下有松动，但还没进正式节点";
    if (target === "shi") return "自己这边眼下虽有动作，但还没把承接和退路补实";
    if (target === "ying") return "对面、对象或流程端眼下虽有松口，但还没继续往下承接";
    return "眼下有松动，但还没坐实";
  }
  if (mode === "riseThenStall") {
    if (target === "yongshen") return "核心条件眼下会先有推进，但后面还会卡在正式节点上";
    if (target === "shi") return "自己这边眼下会先动起来，但后面还会卡在承接和退路上";
    if (target === "ying") return "对面、对象或流程端眼下会先松口，但后面还会卡在继续承接上";
    return "眼下会先有动静，但后面还会卡";
  }
  return "";
}

function buildDomainSpecificOutcomeLead(question = "", movingLines = "", mode = "") {
  const q = String(question || "");
  const target = movingLines?.dominantTarget || "";

  if (mode === "unsettled") {
    if (/分红|创业/u.test(q)) {
      if (target === "yongshen") return "分红条件眼下有松动，但还没进书面口径和拍板节点";
      if (target === "shi") return "自己这边眼下虽有动作，但还没把兑现承接和退路补实";
      if (target === "ying") return "对面、对象或流程端眼下虽有松口，但还没继续承接到拍板和兑现";
    }
    if (/积分|落户/u.test(q)) {
      if (target === "yongshen") return "核心条件眼下有松动，但还没进受理编号和正式审核节点";
      if (target === "shi") return "自己这边眼下虽有动作，但还没把材料承接和补件退路补实";
      if (target === "ying") return "流程端眼下虽有松口，但还没继续承接到正式审核节点";
    }
    if (/项目|合作|老师|教练/u.test(q)) {
      if (target === "yongshen") return "合作条件眼下有松动，但还没进明确分工和继续承接";
      if (target === "shi") return "自己这边眼下虽有动作，但还没把资源承接和退路补实";
      if (target === "ying") return "对面、对象或流程端眼下虽有松口，但还没继续承接到明确分工";
    }
    if (/感情|关系|对象|复合|婚姻|暧昧/u.test(q)) {
      if (target === "yongshen") return "关系条件眼下有松动，但还没进明确安排和稳定态度";
      if (target === "shi") return "自己这边眼下虽有动作，但还没把承接和退路补实到现实安排";
      if (target === "ying") return "对面、对象眼下虽有松口，但还没继续承接到明确安排和稳定态度";
    }
  }

  if (mode === "riseThenStall") {
    if (/分红|创业/u.test(q)) {
      if (target === "yongshen") return "分红条件眼下会先有推进，但后面还会卡在书面口径和拍板节点上";
      if (target === "shi") return "自己这边眼下会先动起来，但后面还会卡在兑现承接和退路上";
      if (target === "ying") return "对面、对象或流程端眼下会先松口，但后面还会卡在拍板和兑现承接上";
    }
    if (/积分|落户/u.test(q)) {
      if (target === "yongshen") return "核心条件眼下会先有推进，但后面还会卡在受理编号和正式审核节点上";
      if (target === "shi") return "自己这边眼下会先动起来，但后面还会卡在材料承接和补件退路上";
      if (target === "ying") return "流程端眼下会先松口，但后面还会卡在正式审核节点上";
    }
    if (/项目|合作|老师|教练/u.test(q)) {
      if (target === "yongshen") return "合作条件眼下会先有推进，但后面还会卡在明确分工和继续承接上";
      if (target === "shi") return "自己这边眼下会先动起来，但后面还会卡在资源承接和退路上";
      if (target === "ying") return "对面、对象或流程端眼下会先松口，但后面还会卡在继续承接和明确分工上";
    }
    if (/感情|关系|对象|复合|婚姻|暧昧/u.test(q)) {
      if (target === "yongshen") return "关系条件眼下会先有推进，但后面还会卡在明确安排和稳定态度上";
      if (target === "shi") return "自己这边眼下会先动起来，但后面还会卡在承接、退路和现实安排上";
      if (target === "ying") return "对面、对象眼下会先松口，但后面还会卡在明确安排和稳定态度上";
    }
  }

  return buildDominantOutcomeLead(movingLines, mode);
}

function buildDomainSpecificSettlementBoundary(question = "", movingLines = "") {
  const q = String(question || "");
  const target = movingLines?.dominantTarget || "";

  if (/分红|创业/u.test(q)) {
    return {
      leadWarning: "先别把书面口径和拍板当成已经兑现",
      meaning: "就算进了书面口径和拍板，也还要看能不能真正落到兑现",
      action: "把口头说法、书面口径、拍板结论和真正兑现分开记清",
      criteria: "分清现在停在书面口径或拍板，还是已经真正开始往兑现落",
      recheck: "如果很快从书面口径和拍板走到明确兑现，那这层“进节点但未落袋”的判断就要更新",
    };
  }

  if (/积分|落户/u.test(q)) {
    return {
      leadWarning: target === "ying"
        ? "先别把流程松口和正式审核当成最后批复"
        : "先别把受理和正式审核当成最后批复",
      meaning: "就算进了受理和正式审核，也还要看有没有真正落到最后批复",
      action: "把口头反馈、受理编号、正式审核和最后批复分开记清",
      criteria: "分清现在停在受理或正式审核，还是已经真正逼近最后批复",
      recheck: "如果很快从受理和正式审核走到明确批复，那这层“进节点但未批下”的判断就要更新",
    };
  }

  if (/项目|合作|老师|教练/u.test(q)) {
    return {
      leadWarning: "先别把明确分工和继续承接当成已经真正落地",
      meaning: "就算进了明确分工和继续承接，也还要看资源、责任和真正落地有没有继续跟上",
      action: "把口头松动、明确分工、继续承接和真正落地分开记清",
      criteria: "分清现在停在明确分工或继续承接，还是已经真正往资源到位和实开落下去",
      recheck: "如果很快从明确分工和继续承接走到资源到位、角色坐实和真正落地，那这层“进节点但未落地”的判断就要更新",
    };
  }

  if (/感情|关系|对象|复合|婚姻|暧昧/u.test(q)) {
    return {
      leadWarning: "先别把明确安排和稳定态度当成已经长期稳住",
      meaning: "就算有明确安排和稳定态度，也还要看能不能真正落到长期稳定落实",
      action: "把情绪松动、明确安排、稳定态度和真正长期落实分开记清",
      criteria: "分清现在停在明确安排或稳定态度，还是已经真正往长期稳定落实",
      recheck: "如果很快从明确安排和稳定态度走到持续稳定的现实落实，那这层“进节点但未稳住”的判断就要更新",
    };
  }

  return {
    leadWarning: "",
    meaning: "",
    action: "",
    criteria: "",
    recheck: "",
  };
}

function inferTimingStageLabels(question = "") {
  const q = String(question || "");
  if (/获批|审批|批复|积分|落户/u.test(q)) {
    return {
      formalStage: "受理编号和正式审核节点",
      finalStage: "最后批复",
      finalVerb: "真正落批",
    };
  }
  if (/分红|创业/u.test(q)) {
    return {
      formalStage: "书面口径和拍板节点",
      finalStage: "真正兑现落袋",
      finalVerb: "真正兑现",
    };
  }
  if (/项目|合作|老师|教练/u.test(q)) {
    return {
      formalStage: "明确分工和继续承接节点",
      finalStage: "真正落地",
      finalVerb: "真正落地",
    };
  }
  if (/感情|关系|对象|复合|婚姻|暧昧/u.test(q)) {
    return {
      formalStage: "明确安排和稳定态度节点",
      finalStage: "真正稳住关系",
      finalVerb: "真正稳住",
    };
  }
  return {
    formalStage: "前置节点",
    finalStage: "真正落地",
    finalVerb: "真正见结果",
  };
}

function buildTimingStageConclusion({
  question = "",
  gateLabel = "",
  finalLabel = "",
  rowLabel = "",
  blocked = false,
} = {}) {
  const labels = inferTimingStageLabels(question);
  const finalTarget = rowLabel && finalLabel
    ? `${rowLabel}这条关键动线点出的${finalLabel}`
    : finalLabel || rowLabel || "后面真正坐实的时点";
  if (gateLabel && finalLabel) {
    return blocked
      ? `这件事不会马上见结果，更像先在${gateLabel}前后进入${labels.formalStage}，再把${finalTarget}当成更可能${labels.finalVerb}的时点。`
      : `这件事更像先在${gateLabel}前后进入${labels.formalStage}，再把${finalTarget}当成更可能${labels.finalVerb}的时点。`;
  }
  if (gateLabel) {
    return blocked
      ? `这件事不会马上见结果，更像先在${gateLabel}前后进入${labels.formalStage}，后面再看能不能真正走到${labels.finalStage}。`
      : `这件事更像先在${gateLabel}前后进入${labels.formalStage}，后面再看能不能真正走到${labels.finalStage}。`;
  }
  if (finalLabel) {
    return blocked
      ? `这件事不会马上见结果，更像在${finalLabel}前后走到${labels.finalStage}。`
      : `这件事更像在${finalLabel}前后走到${labels.finalStage}。`;
  }
  return "";
}

function inferQuestionSceneLabels(question = "") {
  const q = String(question || "");
  if (/积分|落户/u.test(q)) {
    return {
      core: "材料、资格和审核承接",
      self: "你自己这边的准备、补件和推进动作",
      other: "窗口、审核端、对接人和流程端",
      settlement: "受理编号、正式审核和最后批复",
    };
  }
  if (/分红|创业/u.test(q)) {
    return {
      core: "分配规则、兑现条件、书面口径和拍板",
      self: "你自己这边的承接预期和落袋安排",
      other: "公司、合伙人、财务口径和拍板端",
      settlement: "明确金额、书面口径和真正兑现",
    };
  }
  if (/项目|合作|老师|教练/u.test(q)) {
    return {
      core: "资源、角色边界和承接条件",
      self: "你自己团队的人手、资源和承接动作",
      other: "对方、合作方或关键流程端",
      settlement: "明确分工、继续承接和真正落地",
    };
  }
  if (/感情|关系|对象|复合|婚姻|暧昧/u.test(q)) {
    return {
      core: "关系条件、现实安排和能不能继续靠近",
      self: "你自己这边的态度、承诺和现实承接",
      other: "对方那一侧的态度、回应和继续承接",
      settlement: "明确安排、稳定态度和真正落实",
    };
  }
  if (/换工作|跳槽|离职|辞职|换岗/u.test(q)) {
    return {
      core: "岗位条件、承接要求和现实退路",
      self: "你自己这边的履历匹配、承接和退路",
      other: "用人方、流程端和 offer 条件",
      settlement: "offer、条件确认和真正入职承接",
    };
  }
  if (/搬家|搬迁|迁移|出行|归期|调动|回去|去哪里|方向/u.test(q)) {
    return {
      core: "时间、方向和现实承接条件",
      self: "你自己这边的时间安排和现实准备",
      other: "对面、协调方或流程端的安排承接",
      settlement: "归期、路线和最终落点",
    };
  }
  return {
    core: "这件事真正能不能往下走的核心条件",
    self: "你自己这边的承接、准备和现实动作",
    other: "对面、对象或流程端的继续承接",
    settlement: "正式节点和最后真正落地的那一步",
  };
}

function buildQuestionSceneBridge(question = "", movingLines = "", scene = "") {
  const labels = inferQuestionSceneLabels(question);
  if (!labels) return "";
  const target = movingLines?.dominantTarget || "";
  const focus = target === "shi" ? labels.self : target === "ying" ? labels.other : labels.core;

  if (scene === "unstable") {
    if (target === "ying") {
      return ` 翻成大白话，这里说的“接不住”，放到你问的这件事里，主要就是${focus}眼下还没继续往下承接。`;
    }
    if (target === "shi") {
      return ` 翻成大白话，这里说的“接不住”，放到你问的这件事里，主要就是${focus}这层还没承住。`;
    }
    return ` 翻成大白话，这里说的“接不住”，放到你问的这件事里，主要就是${focus}这层还没站稳。`;
  }

  if (scene === "unsettled") {
    if (target === "ying") {
      return ` 翻成大白话，这里说的“还没坐实”，就是${focus}虽然先松口了，但还没继续走到${labels.settlement}。`;
    }
    if (target === "shi") {
      return ` 翻成大白话，这里说的“还没坐实”，就是${focus}虽然先动了，但还没真正补成能承住结果的那一步。`;
    }
    return ` 翻成大白话，这里说的“还没坐实”，就是${focus}虽然有松动，但还没真正走到${labels.settlement}。`;
  }

  if (scene === "riseThenStall") {
    if (target === "ying") {
      return ` 翻成大白话，这里说的“先起后挫”，就是${focus}眼前也许会先松口，但后面还可能卡在继续承接上。`;
    }
    if (target === "shi") {
      return ` 翻成大白话，这里说的“先起后挫”，就是${focus}眼前也许会先动起来，但后面还可能卡在承接和退路上。`;
    }
    return ` 翻成大白话，这里说的“先起后挫”，就是${focus}眼前也许会先有推进，但后面还可能卡在${labels.settlement}前面。`;
  }

  return "";
}

function buildQuestionSceneTargetBridge(question = "", movingLines = "") {
  const labels = inferQuestionSceneLabels(question);
  if (!labels) return "";
  const target = movingLines?.dominantTarget || "";
  if (target === "shi") {
    return ` 这里说主导线先压在世爻上，放到你这个问题里，就是先看${labels.self}这一侧能不能承住。`;
  }
  if (target === "ying") {
    return ` 这里说主导线先起在应爻上，放到你这个问题里，就是先看${labels.other}会不会继续往下承接。`;
  }
  if (target === "yongshen") {
    return ` 这里说主导线直接碰到用神，放到你这个问题里，就是先看${labels.core}这层有没有真正站住。`;
  }
  return "";
}

function buildDominantUnstableLead(movingLines = "") {
  const target = movingLines?.dominantTarget || "";
  if (target === "yongshen") return "核心条件不是完全没有机会，但眼下还接不住";
  if (target === "shi") return "自己这边不是完全没有机会，但眼下还接不住";
  if (target === "ying") return "对面、对象或流程端不是完全没有机会，但眼下还接不住";
  return "";
}

function buildDominantUnsettledFocus(movingLines = "") {
  const target = movingLines?.dominantTarget || "";
  if (target === "yongshen") {
    return {
      meaning: "先看核心条件只是松了口，还是已经真正进到正式节点",
      action: "先把口头反馈、阶段性推进和正式节点分开核清",
      criteria: "分清核心条件到底只是表面松动，还是已经真正开始坐实",
      recheck: "只要核心条件很快从口头或阶段性推进转进正式节点",
    };
  }
  if (target === "shi") {
    return {
      meaning: "先看自己这边只是先动了，还是已经把承接动作和退路补上",
      action: "先把自己这边的动作、承接和退路分开核清",
      criteria: "分清自己这边到底只是先动了，还是已经把承接动作补实",
      recheck: "只要自己这边很快把原本停在动作层的那部分补成真正承接",
    };
  }
  if (target === "ying") {
    return {
      meaning: "先看对面、对象或流程端只是先松口，还是已经继续往下承接",
      action: "先把对面、对象或流程端的口头松动和继续承接分开核清",
      criteria: "分清对面、对象或流程端到底只是先松口，还是已经继续往下承接",
      recheck: "只要对面、对象或流程端很快从松口走到继续承接",
    };
  }
  return {
    meaning: "",
    action: "",
    criteria: "",
    recheck: "",
  };
}

function buildDominantRiseThenStallFocus(movingLines = "") {
  const target = movingLines?.dominantTarget || "";
  if (target === "yongshen") {
    return {
      meaning: "先看核心条件是不是眼前先松、后面又在正式节点上卡回去",
      action: "先把眼前推进和后面最可能卡住的正式节点分开核清",
      criteria: "确认核心条件到底只是眼前有推进，还是后面会卡在正式节点上",
      recheck: "只要核心条件后面没有再卡在正式节点上，反而一路坐实下去",
    };
  }
  if (target === "shi") {
    return {
      meaning: "先看自己这边是不是眼前先动起来、后面又在承接和退路上卡回去",
      action: "先把自己这边眼前的动作和后面最可能掉链子的承接层分开核清",
      criteria: "确认自己这边到底只是先动了，还是后面会卡在承接和退路上",
      recheck: "只要自己这边后面没有再卡在承接和退路上，反而继续往下补实",
    };
  }
  if (target === "ying") {
    return {
      meaning: "先看对面、对象或流程端是不是眼前先松口、后面又没有继续往下承接",
      action: "先把对面、对象或流程端眼前的松口和后面最可能掉下来的承接动作分开核清",
      criteria: "确认那一侧到底只是先松口，还是后面真的会卡在继续承接上",
      recheck: "只要对面、对象或流程端后面没有再缩回去，反而继续往下承接",
    };
  }
  return {
    meaning: "",
    action: "",
    criteria: "",
    recheck: "",
  };
}

function buildDominantMoveBasisTail(movingLines = "") {
  const value = typeof movingLines === "string"
    ? String(movingLines || "")
    : String(movingLines?.summary || "");
  if (!value) return "";

  const hasBackground = Array.isArray(movingLines?.backgroundLabels)
    ? movingLines.backgroundLabels.length > 0
    : /背景波动|跟着起波动/u.test(value);
  const target = movingLines?.dominantTarget || "";
  const signal = movingLines?.dominantSignal || "";

  if (target === "yongshen") {
    if (signal === "回头克") {
      return hasBackground
        ? "主导线直接碰到用神，变化会先落到问题核心，但这条线动中带回头克，眼前先起动静不等于后面就顺，其余动静多作过程波动。"
        : "主导线直接碰到用神，变化会先落到问题核心，但这条线动中带回头克，眼前先起动静不等于后面就顺。";
    }
    if (signal === "回头生") {
      return hasBackground
        ? "主导线直接碰到用神，变化会先落到问题核心，而且动中带回头生，后劲更容易补上；其余动静多作过程波动。"
        : "主导线直接碰到用神，变化会先落到问题核心，而且动中带回头生，后劲更容易补上。";
    }
    return hasBackground
      ? "主导线直接碰到用神，变化会先落到问题核心；其余动静多作过程波动。"
      : "主导线直接碰到用神，变化会先落到问题核心。";
  }

  if (target === "shi") {
    if (signal === "回头克") {
      return hasBackground
        ? "主导线先压在自己这一侧，而且动中带回头克，眼前就算先起动静，后面也容易先卡在自己这边；其余动静多作过程波动。"
        : "主导线先压在自己这一侧，而且动中带回头克，眼前就算先起动静，后面也容易先卡在自己这边。";
    }
    if (signal === "回头生") {
      return hasBackground
        ? "主导线先压在自己这一侧，但动中带回头生，眼前未必最快，后劲却更可能补上；其余动静多作过程波动。"
        : "主导线先压在自己这一侧，但动中带回头生，后劲更可能补上。";
    }
    return hasBackground
      ? "主导线先压在自己这一侧，先看自己这边能不能继续承住；其余动静多作过程波动。"
      : "主导线先压在自己这一侧，先看自己这边能不能继续承住。";
  }

  if (target === "ying") {
    if (signal === "回头克") {
      return hasBackground
        ? "主导线先从对面、对象或流程端起，而且动中带回头克，眼前就算先有松动，后面也可能卡在那一侧；其余动静多作过程波动。"
        : "主导线先从对面、对象或流程端起，而且动中带回头克，眼前就算先有松动，后面也可能卡在那一侧。";
    }
    if (signal === "回头生") {
      return hasBackground
        ? "主导线先从对面、对象或流程端起，而且动中带回头生，后面更可能继续往下承接；其余动静多作过程波动。"
        : "主导线先从对面、对象或流程端起，而且动中带回头生，后面更可能继续往下承接。";
    }
    return hasBackground
      ? "主导线先从对面、对象或流程端起，先看那一侧会不会继续往下承接；其余动静多作过程波动。"
      : "主导线先从对面、对象或流程端起，先看那一侧会不会继续往下承接。";
  }

  return "";
}

export function buildTimingUnlockPriority({
  isVoid = false,
  isMonthBroken = false,
  isHidden = false,
  hiddenRelation = "",
  outOfMonthLabel = "",
  clashLabel = "",
  monthLabel = "",
  flyingClashLabel = "",
  singleMoveMonthLabel = "",
} = {}) {
  const finalLabel = singleMoveMonthLabel || monthLabel || clashLabel || outOfMonthLabel || "";
  const steps = [];
  const gateLabels = [];

  if (hiddenRelation === "飞来克伏") {
    steps.push("冲开飞神");
    gateLabels.push(flyingClashLabel || clashLabel || monthLabel || outOfMonthLabel || finalLabel);
  } else if (isHidden) {
    steps.push("伏神透出");
    gateLabels.push(clashLabel || monthLabel || outOfMonthLabel || finalLabel);
  }

  if (isMonthBroken) {
    steps.push("出月");
    gateLabels.push(outOfMonthLabel || monthLabel || finalLabel);
  }

  if (isVoid) {
    steps.push("出空");
    gateLabels.push(clashLabel || monthLabel || finalLabel);
  }

  if (steps.length) {
    const orderText = steps.length === 1
      ? `先${steps[0]}，再看点月`
      : `先${steps[0]}，再${steps.slice(1).join("，再")}，最后再看点月`;
    return {
      hasPriority: true,
      orderText,
      gateLabel: gateLabels.find(Boolean) || "",
      gateLabels: gateLabels.filter(Boolean),
      finalLabel,
    };
  }

  return {
    hasPriority: false,
    orderText: "",
    gateLabel: "",
    gateLabels: [],
    finalLabel,
  };
}

function buildTimingGateHint(timingPriority = {}, options = {}) {
  const gateTrail = (timingPriority.gateLabels || []).filter(Boolean);
  const finalLabel = options.finalLabelOverride || timingPriority.finalLabel || "";
  const rowLabel = options.rowLabel || "";
  const pointedTarget = rowLabel && finalLabel
    ? `${rowLabel}这条关键动线点出的${finalLabel}`
    : finalLabel
      ? finalLabel
      : rowLabel
        ? `${rowLabel}这条关键动线点出的时点`
        : "后面真正坐实的时点";

  if (gateTrail.length >= 3) {
    return ` 所以现在先把${gateTrail[0]}这一段当作第一道关口，再盯${gateTrail[1]}这一层有没有解开，随后看${gateTrail[2]}这一层是否跟上，最后再把${pointedTarget}当成更可能坐实的时点。`;
  }
  if (gateTrail.length === 2) {
    return ` 所以现在先把${gateTrail[0]}这一段当作第一道关口，再盯${gateTrail[1]}这一层有没有解开，最后再把${pointedTarget}当成更可能坐实的时点。`;
  }
  if (gateTrail.length === 1) {
    return ` 所以现在先把${gateTrail[0]}这一段当作前置关口，再把${pointedTarget}当作解锁后更可能坐实的时点。`;
  }
  return finalLabel ? ` 所以后面还是要把${pointedTarget}当成更可能坐实的时点。` : "";
}

function pickTimingPriorityMove({ movingRows = [], chosenRow = null, hiddenCandidate = null, shiRow = null, yingRow = null } = {}) {
  if (!movingRows.length) return null;
  const visibleYongshen = chosenRow || hiddenCandidate;
  const matches = [
    visibleYongshen ? movingRows.find((row) => formatRowLabel(row) === formatRowLabel(visibleYongshen)) : null,
    shiRow ? movingRows.find((row) => formatRowLabel(row) === formatRowLabel(shiRow)) : null,
    yingRow ? movingRows.find((row) => formatRowLabel(row) === formatRowLabel(yingRow)) : null,
  ].filter(Boolean);
  return matches[0] || movingRows[0] || null;
}

function describeTimingMoveRoles({ movingRows = [], keyRow = null } = {}) {
  if (!movingRows.length || !keyRow) {
    return {
      keyText: "",
      backgroundText: "",
    };
  }
  const backgroundRows = movingRows.filter((row) => formatRowLabel(row) !== formatRowLabel(keyRow));
  const keyText = `${formatRowLabel(keyRow)}这一线更像在定结果时间`;
  const backgroundText = backgroundRows.length
    ? `${backgroundRows.map((row) => formatRowLabel(row)).join("、")}更像过程里的先起波动`
    : "";
  return { keyText, backgroundText };
}

function branchToTimingLabel(branch = "", createdAt = "") {
  const mapping = {
    子: { month: 12, label: "子月" },
    丑: { month: 1, label: "丑月" },
    寅: { month: 2, label: "寅月" },
    卯: { month: 3, label: "卯月" },
    辰: { month: 4, label: "辰月" },
    巳: { month: 5, label: "巳月" },
    午: { month: 6, label: "午月" },
    未: { month: 7, label: "未月" },
    申: { month: 8, label: "申月" },
    酉: { month: 9, label: "酉月" },
    戌: { month: 10, label: "戌月" },
    亥: { month: 11, label: "亥月" },
  };
  const entry = mapping[branch];
  if (!entry) return "";

  const castDate = createdAt ? new Date(createdAt) : null;
  const castValid = castDate && !Number.isNaN(castDate.getTime());
  if (!castValid) {
    return `${entry.label}（约公历${entry.month}月）`;
  }

  const castYear = castDate.getFullYear();
  const castMonth = castDate.getMonth() + 1;
  const targetYear = castMonth > entry.month ? castYear + 1 : castYear;
  return `${entry.label}（约${targetYear}年${entry.month}月）`;
}

function opposingBranch(branch = "") {
  const mapping = {
    子: "午",
    午: "子",
    丑: "未",
    未: "丑",
    寅: "申",
    申: "寅",
    卯: "酉",
    酉: "卯",
    辰: "戌",
    戌: "辰",
    巳: "亥",
    亥: "巳",
  };
  return mapping[branch] || "";
}

function nextBranch(branch = "") {
  const order = ["子", "丑", "寅", "卯", "辰", "巳", "午", "未", "申", "酉", "戌", "亥"];
  const index = order.indexOf(branch);
  if (index === -1) return "";
  return order[(index + 1) % order.length];
}

export function buildRuleDrivenMeaning({ question = "", type = "", mounting = null, structuredJudgment = null } = {}) {
  const q = String(question || "");
  const tendency = structuredJudgment?.tendency?.level || "";
  const yongshen = structuredJudgment?.yongshen?.summary || "";
  const dominantMove = buildDominantMoveGuidance(structuredJudgment?.movingLines || "");
  const sceneTargetBridge = buildQuestionSceneTargetBridge(q, structuredJudgment?.movingLines || "");
  const constraints = (structuredJudgment?.constraints || []).join(" ");
  const pairSummary = structuredJudgment?.pairSignals?.summary || "";
  const caseLessons = summarizeCaseLessons(structuredJudgment?.caseSignals?.entries || []);
  const caseRuleSummary = structuredJudgment?.caseRuleSignals?.summary || "";
  const caseRuleLessons = summarizeCaseRuleLessons(structuredJudgment?.caseRuleSignals?.entries || []);
  const caseRuleSignals = structuredJudgment?.caseRuleSignals || {};
  const learnedLessons = `${caseLessons} ${caseRuleLessons}`.trim();
  const chosenSource = mounting?.yongshenSelection?.chosenSource || "";
  const caseRuleText = [
    caseRuleSummary,
    ...(caseRuleSignals.supports || []),
    ...(caseRuleSignals.constraints || []),
    caseRuleLessons,
  ].join(" ");
  const unstableOpportunity = /接得住|承接条件/u.test(caseRuleText);
  const riseThenStall = /先松后紧|先起后挫|先起动静/u.test(caseRuleText);
  const unsettledResult = /意向当成立成|结果(?:未必)?已经坐实|没坐实|未坐实|可谈基础/u.test(caseRuleText);
  const unsettledFocus = buildDominantUnsettledFocus(structuredJudgment?.movingLines || "");
  const riseThenStallFocus = buildDominantRiseThenStallFocus(structuredJudgment?.movingLines || "");
  const settlementBoundary = buildDomainSpecificSettlementBoundary(q, structuredJudgment?.movingLines || "");

  if (/分红|创业/u.test(q)) {
    if (unstableOpportunity) {
      return `放到「${q}」这件事上，重点不是先问账上有没有利润，而是这层分红机会你接不接得住：规则、兑现条件、拍板人和内部承接链要先撑住。${buildQuestionSceneBridge(q, structuredJudgment?.movingLines || {}, "unstable")}${dominantMove.meaningClause ? ` ${dominantMove.meaningClause}` : ""}`;
    }
    if (riseThenStall) {
      return `放到「${q}」这件事上，最要防的是眼前先有分红动静，后面又因为规则、预留资金或内部拉扯卡住。${buildQuestionSceneBridge(q, structuredJudgment?.movingLines || {}, "riseThenStall")}${settlementBoundary.meaning ? ` ${settlementBoundary.meaning}。` : ""}${dominantMove.meaningClause ? ` ${dominantMove.meaningClause}` : ""}`;
    }
    if (unsettledResult) {
      return `放到「${q}」这件事上，重点不是有没有人在聊分红，而是这层说法能不能坐实成明确金额、兑现时间、书面口径和真正拍板。${buildQuestionSceneBridge(q, structuredJudgment?.movingLines || {}, "unsettled")}${settlementBoundary.meaning ? ` ${settlementBoundary.meaning}。` : ""}${dominantMove.meaningClause ? ` ${dominantMove.meaningClause}` : ""}`;
    }
    return `放到「${q}」这件事上，重点不是先问有没有钱分，而是先把分红前提、利润归属和合作张力谈清。${sceneTargetBridge}${dominantMove.meaningClause ? ` ${dominantMove.meaningClause}` : ""}`;
  }
  if (/积分|落户/u.test(q)) {
    if (unstableOpportunity) {
      return `放到「${q}」这件事上，眼下不是完全没机会，而是先看材料、资格、审核条件和流程承接你接不接得住。${buildQuestionSceneBridge(q, structuredJudgment?.movingLines || {}, "unstable")}${dominantMove.meaningClause ? ` ${dominantMove.meaningClause}` : ""}`;
    }
    if (riseThenStall) {
      return `放到「${q}」这件事上，最要防的是流程眼前在动、后面又卡在审核和补件上。先别把松动当成已经过关。${buildQuestionSceneBridge(q, structuredJudgment?.movingLines || {}, "riseThenStall")}${settlementBoundary.meaning ? ` ${settlementBoundary.meaning}。` : ""}${riseThenStallFocus.meaning ? ` ${riseThenStallFocus.meaning}。` : ""}${dominantMove.meaningClause ? ` ${dominantMove.meaningClause}` : ""}`;
    }
    if (unsettledResult) {
      return `放到「${q}」这件事上，重点不是有没有口头反馈，而是这层松动能不能真正坐实成受理编号、正式审核节点和最后批复结果。${buildQuestionSceneBridge(q, structuredJudgment?.movingLines || {}, "unsettled")}${settlementBoundary.meaning ? ` ${settlementBoundary.meaning}。` : ""}${unsettledFocus.meaning ? ` ${unsettledFocus.meaning}。` : ""}${dominantMove.meaningClause ? ` ${dominantMove.meaningClause}` : ""}`;
    }
    return `放到「${q}」这件事上，更该先把材料、证明、审核节点和分数依据逐项坐实，而不是只盯概率。${sceneTargetBridge}${dominantMove.meaningClause ? ` ${dominantMove.meaningClause}` : ""}`;
  }
  if (/集中办公|推迟|办公/u.test(q)) {
    return `放到「${q}」这件事上，当前更像先维持原安排，你最该确认的是有没有正式通知或执行细节上的变更。`;
  }
  if (/项目|合作|老师|教练/u.test(q)) {
    if (unstableOpportunity) {
      return `放到「${q}」这件事上，眼下真正要看的不是有没有机会，而是这层机会你们接不接得住：资源、人手、边界和承接条件是不是能撑住。${buildQuestionSceneBridge(q, structuredJudgment?.movingLines || {}, "unstable")}${dominantMove.meaningClause ? ` ${dominantMove.meaningClause}` : ""}`;
    }
    if (riseThenStall) {
      return `放到「${q}」这件事上，最要防的不是没人理，而是眼前先有动静、后面又卡住。先把后续会反复的那层阻力拆出来，比继续往前冲更重要。${buildQuestionSceneBridge(q, structuredJudgment?.movingLines || {}, "riseThenStall")}${settlementBoundary.meaning ? ` ${settlementBoundary.meaning}。` : ""}${riseThenStallFocus.meaning ? ` ${riseThenStallFocus.meaning}。` : ""}${dominantMove.meaningClause ? ` ${dominantMove.meaningClause}` : ""}`;
    }
    if (unsettledResult) {
      return `放到「${q}」这件事上，重点不是对方肯不肯聊，而是这层松动能不能真正坐实成资源、角色和下一步安排。${buildQuestionSceneBridge(q, structuredJudgment?.movingLines || {}, "unsettled")}${settlementBoundary.meaning ? ` ${settlementBoundary.meaning}。` : ""}${unsettledFocus.meaning ? ` ${unsettledFocus.meaning}。` : ""}${dominantMove.meaningClause ? ` ${dominantMove.meaningClause}` : ""}`;
    }
    if (/六冲|阻力|牵制|回头克/u.test(`${constraints} ${pairSummary}`)) {
      return `放到「${q}」这件事上，真正的成败点不是愿景讲得多好，而是你能不能先识别并化解反对意见。${dominantMove.meaningClause ? ` ${dominantMove.meaningClause}` : ""}`;
    }
    return `放到「${q}」这件事上，关键不是继续空谈机会，而是尽快把对方最在意的顾虑聊出来。${sceneTargetBridge}${dominantMove.meaningClause ? ` ${dominantMove.meaningClause}` : ""}`;
  }
  if (/感情|关系|对象|复合|婚姻|暧昧/u.test(q)) {
    if (unstableOpportunity) {
      return `放到「${q}」这件事上，眼下不是完全没机会，而是这层靠近你们未必接得住：现实安排、承诺能力和继续往下走的承接动作要先撑住。${buildQuestionSceneBridge(q, structuredJudgment?.movingLines || {}, "unstable")}${dominantMove.meaningClause ? ` ${dominantMove.meaningClause}` : ""}`;
    }
    if (riseThenStall) {
      return `放到「${q}」这件事上，最要防的不是毫无反应，而是眼前先有靠近、后面又卡回去。先有联系或松动，不等于后面就能顺着坐实。${buildQuestionSceneBridge(q, structuredJudgment?.movingLines || {}, "riseThenStall")}${riseThenStallFocus.meaning ? ` ${riseThenStallFocus.meaning}。` : ""}${dominantMove.meaningClause ? ` ${dominantMove.meaningClause}` : ""}`;
    }
    if (unsettledResult) {
      return `放到「${q}」这件事上，重点不是先问有没有希望，而是先分清眼前这层靠近到底是认真坐实，还是只停在口头和情绪上。${buildQuestionSceneBridge(q, structuredJudgment?.movingLines || {}, "unsettled")}${settlementBoundary.meaning ? ` ${settlementBoundary.meaning}。` : ""}${unsettledFocus.meaning ? ` ${unsettledFocus.meaning}。` : ""}${dominantMove.meaningClause ? ` ${dominantMove.meaningClause}` : ""}`;
    }
    return `放到「${q}」这件事上，重点不是先问有没有结果，而是先分清扰局的是第三者、现实安排，还是彼此态度本身。${/兄弟爻|扰局|第三者/u.test(learnedLessons) ? "类似卦例反复提醒，这一步分不清，后面就很容易断偏。" : ""}${sceneTargetBridge}${dominantMove.meaningClause ? ` ${dominantMove.meaningClause}` : ""}`;
  }
  if (/健康|病|治疗|身体|恢复|检查/u.test(q)) {
    return `放到「${q}」这件事上，更该分清现在卡在方案、检查，还是身体效果本身。${/医嘱|药效|近病久病/u.test(learnedLessons) ? "这类题常见方案先定、效果后到，不宜混成一句。" : ""}${dominantMove.meaningClause ? ` ${dominantMove.meaningClause}` : ""}`;
  }
  if (/搬家|搬迁|迁移|出行|归期|调动|回去|去哪里|方向/u.test(q)) {
    if (unstableOpportunity) {
      return `放到「${q}」这件事上，眼下不是完全不能动，而是先看你能不能接住：方向、时间和现实承接条件是不是能一起跟上。${buildQuestionSceneBridge(q, structuredJudgment?.movingLines || {}, "unstable")}${dominantMove.meaningClause ? ` ${dominantMove.meaningClause}` : ""}`;
    }
    if (riseThenStall) {
      return `放到「${q}」这件事上，最要防的是眼前看着能动，后面又因为时间、方向或流程反复拖住。${buildQuestionSceneBridge(q, structuredJudgment?.movingLines || {}, "riseThenStall")}${riseThenStallFocus.meaning ? ` ${riseThenStallFocus.meaning}。` : ""}${dominantMove.meaningClause ? ` ${dominantMove.meaningClause}` : ""}`;
    }
    if (unsettledResult) {
      return `放到「${q}」这件事上，重点不是有没有口头安排，而是这层安排能不能真正坐实成归期、路线或迁移落点。${buildQuestionSceneBridge(q, structuredJudgment?.movingLines || {}, "unsettled")}${dominantMove.meaningClause ? ` ${dominantMove.meaningClause}` : ""}`;
    }
    return `放到「${q}」这件事上，不只是问能不能动，还要一起看归期和方向是不是同向得力。${/方向|归期|空冲反复/u.test(learnedLessons) || /迁移出行题/u.test(caseRuleSummary) ? "类似卦例里，这两层一旦不同步，事情就容易来回拖。" : ""}${sceneTargetBridge}${dominantMove.meaningClause ? ` ${dominantMove.meaningClause}` : ""}`;
  }
  if (/官司|诉讼|仲裁|纠纷|处罚|责任/u.test(q)) {
    return `放到「${q}」这件事上，真正要确认的不是情绪上谁更委屈，而是证据链和责任落点能不能站住。${/证据|责任链/u.test(learnedLessons) ? "类似卦例里，这一步没坐实，再有道理也容易先吃亏。" : ""}${dominantMove.meaningClause ? ` ${dominantMove.meaningClause}` : ""}`;
  }
  if (/房子|房宅|失物|丢了|找回|租房|买房|产权/u.test(q)) {
    return `放到「${q}」这件事上，先把对象分准，再谈结果：是物品本身、方向位置，还是房宅承接问题。${/物类|房宅|卦宫/u.test(learnedLessons || caseRuleSummary) ? "类似卦例里，最容易错的就是对象没先分准。" : ""}${dominantMove.meaningClause ? ` ${dominantMove.meaningClause}` : ""}`;
  }
  if (chosenSource === "伏神" || /伏神/u.test(yongshen)) {
    return `放到「${q}」这件事上，眼下最重要的不是催结果，而是先把藏着没露出来的关键条件找清楚。`;
  }
  if (/换工作|跳槽|离职|辞职|换岗/u.test(q)) {
    if (unstableOpportunity) {
      return `放到「${q}」这件事上，眼下不是完全没机会，而是先看你能不能接住：岗位要求、承接条件和现实退路要先补齐。${buildQuestionSceneBridge(q, structuredJudgment?.movingLines || {}, "unstable")}${dominantMove.meaningClause ? ` ${dominantMove.meaningClause}` : ""}`;
    }
    if (riseThenStall) {
      return `放到「${q}」这件事上，最要防的是眼前看着有动静，后面又因为条件不稳卡住。先别把松动当成已经能走。${buildQuestionSceneBridge(q, structuredJudgment?.movingLines || {}, "riseThenStall")}${riseThenStallFocus.meaning ? ` ${riseThenStallFocus.meaning}。` : ""}${dominantMove.meaningClause ? ` ${dominantMove.meaningClause}` : ""}`;
    }
    if (unsettledResult) {
      return `放到「${q}」这件事上，重点不是有没有意向，而是这层意向能不能坐实成 offer、条件和真正能接的下一步。${buildQuestionSceneBridge(q, structuredJudgment?.movingLines || {}, "unsettled")}${dominantMove.meaningClause ? ` ${dominantMove.meaningClause}` : ""}`;
    }
  }
  if (tendency === "偏受阻") {
    return `放到「${q}」这件事上，现在更该先拆开卡点、逐项验证，而不是急着往下推进。${sceneTargetBridge}${dominantMove.meaningClause ? ` ${dominantMove.meaningClause}` : ""}`;
  }
  if (tendency === "偏有利") {
    return `放到「${q}」这件事上，当前更像有承接空间，你该做的是顺着最有力的信号去确认落地条件。${sceneTargetBridge}${dominantMove.meaningClause ? ` ${dominantMove.meaningClause}` : ""}`;
  }
  return "";
}

export function buildRuleDrivenInterpretation({ question = "", type = "", mounting = null, structuredJudgment = null } = {}) {
  const q = String(question || "");
  const tendency = structuredJudgment?.tendency?.level || "";
  const yongshen = structuredJudgment?.yongshen?.summary || "";
  const dominantMove = buildDominantMoveGuidance(structuredJudgment?.movingLines || "");
  const sceneTargetBridge = buildQuestionSceneTargetBridge(q, structuredJudgment?.movingLines || "");
  const supports = (structuredJudgment?.supports || []).join(" ");
  const constraints = (structuredJudgment?.constraints || []).join(" ");
  const pairSummary = structuredJudgment?.pairSignals?.summary || "";
  const caseSummary = structuredJudgment?.caseSignals?.summary || "";
  const caseRuleSummary = structuredJudgment?.caseRuleSignals?.summary || "";
  const caseRuleLessons = summarizeCaseRuleLessons(structuredJudgment?.caseRuleSignals?.entries || []);
  const caseRuleSignals = structuredJudgment?.caseRuleSignals || {};
  const caseRuleEntries = caseRuleSignals.entries || [];
  const caseRuleText = [caseRuleSignals.summary, ...(caseRuleSignals.supports || []), ...(caseRuleSignals.constraints || [])].join(" ");
  const unstableOpportunity = /接得住|承接条件/u.test(caseRuleText);
  const riseThenStall = /先松后紧|先起后挫|先起动静/u.test(caseRuleText);
  const unsettledResult = /意向当成立成|结果(?:未必)?已经坐实|没坐实|未坐实|可谈基础/u.test(caseRuleText);
  const hasCaseRuleDomain = (domain) => caseRuleEntries.some((entry) => entry.domain === domain);
  const chosenSource = mounting?.yongshenSelection?.chosenSource || "";

  if (/分红|创业/u.test(q)) {
    if (unstableOpportunity) {
      return `这次卦不是说完全没有分红机会，而是机会露出来以后，分配规则、兑现条件和内部承接未必撑得住。真正要断的，不是有没有利润，而是能不能真正落袋。${buildQuestionSceneBridge(q, structuredJudgment?.movingLines || {}, "unstable")}`;
    }
    if (riseThenStall) {
      return `这次卦最怕的不是没动静，而是分红眼前先有松动、后面又因为规则或内部拉扯卡住。先起一阵风，不等于最后真能兑现。${buildQuestionSceneBridge(q, structuredJudgment?.movingLines || {}, "riseThenStall")}`;
    }
    if (unsettledResult) {
      return `这次卦更像分红已经能谈，但还没坐实。现在看到的松动，多半还停在口头、预期或初步说法上，离真正分钱还有一段。${buildQuestionSceneBridge(q, structuredJudgment?.movingLines || {}, "unsettled")}`;
    }
    return `这次卦更像在说，分红不是单看有没有利润，而是先看妻财能不能真正落袋。眼下更大的卡点在规则、分配和内部张力，财意虽有，但受制也很明显。${sceneTargetBridge}`;
  }
  if (/积分|落户/u.test(q)) {
    if (unstableOpportunity) {
      return `这次卦不是说落户完全没有机会，而是材料、资格和审核承接未必已经撑住。眼下真正要断的，不是分数够不够，而是这层机会你能不能接得住。${buildQuestionSceneBridge(q, structuredJudgment?.movingLines || {}, "unstable")}`;
    }
    if (riseThenStall) {
      return `这次卦最怕的是眼前有推进、后面又卡在审核和补件上。流程一时松动不等于最后过关，所以先别把进度当结果。${buildQuestionSceneBridge(q, structuredJudgment?.movingLines || {}, "riseThenStall")}`;
    }
    if (unsettledResult) {
      return `这次卦更像落户已经有松动，但还没坐实。现在看到的反馈，多半还停在受理、口头或阶段性进展上，离最终批复还有距离。${buildQuestionSceneBridge(q, structuredJudgment?.movingLines || {}, "unsettled")}`;
    }
    return `这次卦更像把重点压在父母爻一侧，也就是材料、证明、审核这些文书环节。你不是完全没机会，但成败更看材料是否扎实、审核节点会不会出纰漏。${sceneTargetBridge}`;
  }
  if (/集中办公|推迟|办公/u.test(q)) {
    return "这次卦更像维持原节奏的卦，不像强烈改期的卦。就算内部还有空转和等待，眼下最值得盯的也不是先猜延期，而是看正式通知和执行条件会不会真的变。";
  }
  if (/项目|合作|老师|教练/u.test(q)) {
    if (unstableOpportunity) {
      return `这次卦不是说项目没有机会，而是机会露出来以后，资源、边界和承接条件未必撑得住。眼下真正要断的，不是有没有人愿意谈，而是这层机会你们接不接得住。${buildQuestionSceneBridge(q, structuredJudgment?.movingLines || {}, "unstable")}`;
    }
    if (riseThenStall) {
      return `这次卦最怕的不是没动静，而是先有动静、后面再卡住。动中带回头克时，表面推进不等于后面顺，所以要先把会反复的阻力拆出来。${buildQuestionSceneBridge(q, structuredJudgment?.movingLines || {}, "riseThenStall")}`;
    }
    if (unsettledResult) {
      return `这次卦更像已经能谈，但还没坐实。现在看到的松动，多半还停在口头、意向或表层共识上，离真正定下来还有一段。${buildQuestionSceneBridge(q, structuredJudgment?.movingLines || {}, "unsettled")}`;
    }
    if (/六冲|阻力|牵制|回头克/u.test(`${constraints} ${pairSummary}`)) {
      return "这次卦不是说项目完全没戏，而是先把阻力看得比愿景更重要。真正影响成败的不是你说得多完整，而是隐藏的顾虑、资源分配和反对意见能不能先被摊开。";
    }
    return `这次卦更像有推进空间，但前提不是表面聊顺，而是关键顾虑要被说透。只要对方真正担心的点还没浮出来，项目就还谈不上稳。${sceneTargetBridge}`;
  }
  if (/感情|关系|对象|复合|婚姻|暧昧/u.test(q)) {
    if (unsettledResult) {
      return `这次卦更像关系有松动，但还没坐实。眼前就算能谈、能靠近，也先别急着把这种靠近当成已经定下，真正要看的是后面能不能落到现实安排和稳定态度上。${buildQuestionSceneBridge(q, structuredJudgment?.movingLines || {}, "unsettled")}${dominantMove.meaningClause ? ` ${dominantMove.meaningClause}` : ""}`;
    }
    return `这次卦更像先看关系能不能坐实，而不是先急着断有没有结果。${caseSummary || caseRuleSummary || "类似卦例常见的误判，就是把扰局都粗暴断成第三者。"} 真正要分清的是谁在牵动这段关系、哪层现实安排在拖。${sceneTargetBridge}${dominantMove.meaningClause ? ` ${dominantMove.meaningClause}` : ""}`;
  }
  if (/健康|病|治疗|身体|恢复|检查/u.test(q)) {
    return `这次卦不适合只看一时好坏，更像要把检查、医嘱、用药和身体反应拆开看。${caseSummary || caseRuleSummary || "类似卦例里，方案已定不等于马上见效。"} 先分清卡在流程还是卡在效果，结论才不会跑偏。${dominantMove.meaningClause ? ` ${dominantMove.meaningClause}` : ""}`;
  }
  if (/搬家|搬迁|迁移|出行|归期|调动|回去|去哪里|方向/u.test(q)) {
    if (unstableOpportunity) {
      return `这次卦不是完全不能动，而是方向、时间和现实承接未必同时撑得住。眼下真正要断的，不只是能不能走，而是这层动意你接不接得住。${buildQuestionSceneBridge(q, structuredJudgment?.movingLines || {}, "unstable")}`;
    }
    if (riseThenStall) {
      return `这次卦最怕的是眼前先有动静、后面又因为方向、归期或流程反复卡住。动起来不等于能顺到底，所以先别把一时松动当成成局。${buildQuestionSceneBridge(q, structuredJudgment?.movingLines || {}, "riseThenStall")}`;
    }
    if (unsettledResult) {
      return `这次卦更像迁移或出行已经能谈能动，但还没坐实。现在看到的松动，多半还停在口头安排或阶段性意向上，离真正定下来还有一截。${buildQuestionSceneBridge(q, structuredJudgment?.movingLines || {}, "unsettled")}`;
    }
    return `这次卦不是只问能不能动，更像在同时看什么时候动、往哪里动才顺。${caseSummary || caseRuleSummary || "类似卦例里，归期和方向常常要一起断。"} 如果时间信号和方向信号不同步，事情就容易一边说要动，一边又拖。${sceneTargetBridge}`;
  }
  if (/官司|诉讼|仲裁|纠纷|处罚|责任/u.test(q)) {
    return `这次卦更像要把规则、责任和证据链摆在前面。${caseSummary || caseRuleSummary || "类似卦例里，有理和占优不是一回事。"} 光凭主观觉得委屈不够，关键还是哪边在卦上更站得住。${dominantMove.meaningClause ? ` ${dominantMove.meaningClause}` : ""}`;
  }
  if (/房子|房宅|失物|丢了|找回|租房|买房|产权/u.test(q)) {
    return `这次卦更像要先把对象分清，再谈结果。${caseSummary || caseRuleSummary || "类似卦例里，失物、房宅、产权常常不是同一套断法。"} 先分物类、方向和房宅承接，后面的结论才会更准。${dominantMove.meaningClause ? ` ${dominantMove.meaningClause}` : ""}`;
  }

  if (chosenSource === "伏神" || /伏神/u.test(yongshen)) {
    return hasCaseRuleDomain("yongshen") || /用神不现|伏神|飞神/u.test(caseRuleText)
      ? "这次卦里真正关键的落点还藏着，没有完全透出来。用神不现不等于事情没有，更像被遮住、被拖住，所以先别急着断死，要先看伏神和飞神把结果压在哪里。"
      : "这次卦里真正关键的落点还藏着，没有完全透出来。与其急着给结果，不如先找出那个暂时没浮到台面上的条件。";
  }
  if ((hasCaseRuleDomain("strength") || /逢空|旬空|假空/u.test(caseRuleText)) && /旬空/u.test(yongshen) && !/休囚|真空/u.test(yongshen)) {
    return "这次卦不是一见空亡就能断没戏。更像旺相逢空、眼下未坐实，后面还要看它出空后能不能重新起势。";
  }
  if ((hasCaseRuleDomain("timing") || /月破|出月/u.test(caseRuleText)) && /月破/u.test(yongshen)) {
    return "这次卦先别把当下看成定局。月破多主先弱后复，要等出月、逢合或再得扶后，结果才更容易坐实。";
  }
  if (/换工作|跳槽|离职|辞职|换岗/u.test(q)) {
    if (unstableOpportunity) {
      return `这次卦不是完全不能动，而是机会露出来以后，你眼下未必接得住。先把岗位要求、现实退路和承接条件补齐，再谈怎么换，会比现在就硬跳稳得多。${buildQuestionSceneBridge(q, structuredJudgment?.movingLines || {}, "unstable")}`;
    }
    if (riseThenStall) {
      return `这次卦最怕的是眼前有松动、后面又卡住。动静先起不等于后面就顺，所以别把一时机会当成已经能走，先看后手能不能撑住。${buildQuestionSceneBridge(q, structuredJudgment?.movingLines || {}, "riseThenStall")}`;
    }
    if (unsettledResult) {
      return `这次卦更像已经有意向或松动，但还没坐实。现在更该确认的是这层松动能不能落到 offer、条件和真正可接的下一步，而不是先替结果下结论。${buildQuestionSceneBridge(q, structuredJudgment?.movingLines || {}, "unsettled")}${unsettledFocus.meaning ? ` ${unsettledFocus.meaning}。` : ""}`;
    }
  }
  if (tendency === "偏受阻") {
    return `这次卦更像阻力先露头，推进时别只看表面顺不顺。先拆清卡点、牵制和现实条件，比急着判断吉凶更重要。${sceneTargetBridge}${dominantMove.meaningClause ? ` ${dominantMove.meaningClause}` : ""}`;
  }
  if (tendency === "偏有利") {
    return `这次卦更像有承接条件，不是完全空转。接下来更关键的是顺着助力信号确认能不能真正落地，而不是只停在感觉不错。${sceneTargetBridge}${dominantMove.meaningClause ? ` ${dominantMove.meaningClause}` : ""}`;
  }
  if (/六冲|旬空|月破|回头克/u.test(constraints)) {
    return "这次卦里拉扯和变数比较明显，结论不会特别干脆。先看清哪一侧在牵制、哪一步容易落空，再决定怎么推进会更稳。";
  }

  return "";
}

export function buildRuleDrivenActionExperiment({ question = "", type = "", mounting = null, structuredJudgment = null } = {}) {
  const q = String(question || "");
  const tendency = structuredJudgment?.tendency?.level || "";
  const yongshen = structuredJudgment?.yongshen?.summary || "";
  const constraints = (structuredJudgment?.constraints || []).join(" ");
  const pairSummary = structuredJudgment?.pairSignals?.summary || "";
  const caseLessons = summarizeCaseLessons(structuredJudgment?.caseSignals?.entries || []);
  const caseRuleSummary = structuredJudgment?.caseRuleSignals?.summary || "";
  const caseRuleLessons = summarizeCaseRuleLessons(structuredJudgment?.caseRuleSignals?.entries || []);
  const caseRuleSignals = structuredJudgment?.caseRuleSignals || {};
  const learnedLessons = `${caseLessons} ${caseRuleLessons}`.trim();
  const caseRuleText = [
    caseRuleSummary,
    ...(caseRuleSignals.supports || []),
    ...(caseRuleSignals.constraints || []),
    caseRuleLessons,
  ].join(" ");
  const unstableOpportunity = /接得住|承接条件/u.test(caseRuleText);
  const riseThenStall = /先松后紧|先起后挫|先起动静/u.test(caseRuleText);
  const unsettledResult = /意向当成立成|结果(?:未必)?已经坐实|没坐实|未坐实|可谈基础/u.test(caseRuleText);
  const chosenSource = mounting?.yongshenSelection?.chosenSource || "";
  const dominantFollowthrough = buildDominantMoveFollowthrough(structuredJudgment?.movingLines || "");
  const unsettledFocus = buildDominantUnsettledFocus(structuredJudgment?.movingLines || "");
  const riseThenStallFocus = buildDominantRiseThenStallFocus(structuredJudgment?.movingLines || "");
  const settlementBoundary = buildDomainSpecificSettlementBoundary(q, structuredJudgment?.movingLines || "");
  const conflictPriority = structuredJudgment?.conflictPriority || {};
  const timingProgression = structuredJudgment?.timingProgression || {};
  const conflictActionLead = buildConflictPriorityActionLead({
    question: q,
    conflictPriority,
    timingProgression,
    movingLines: structuredJudgment?.movingLines || {},
  });

  if (/分红|创业/u.test(q)) {
    if (unstableOpportunity) {
      return {
        action: `${conflictActionLead.actionLead ? `${conflictActionLead.actionLead}；` : ""}别先盯账上有没有利润，先把分红承接条件拆开核一次：分配口径、兑现时间、预留资金、书面规则和谁拍板，72 小时内至少问清两项。`,
        criteria: `${conflictActionLead.criteriaLead ? `${conflictActionLead.criteriaLead}；` : ""}明确两条分红承接条件，并确认现在到底卡在规则、资金、书面口径，还是内部拍板。`,
      };
    }
    if (riseThenStall) {
      return {
        action: `${conflictActionLead.actionLead ? `${conflictActionLead.actionLead}；` : ""}${settlementBoundary.action ? `${settlementBoundary.action}，` : ""}再把最近一次看起来要推进分红的信号单独拎出来，追问后面最可能卡住它的是规则、现金流，还是内部意见。`,
        criteria: `${conflictActionLead.criteriaLead ? `${conflictActionLead.criteriaLead}；` : ""}${settlementBoundary.criteria ? `${settlementBoundary.criteria}，` : ""}确认一条“先有动静、后面会卡”的真实证据，别把松动误当能落袋。`,
      };
    }
    if (unsettledResult) {
      return {
        action: `${conflictActionLead.actionLead ? `${conflictActionLead.actionLead}；` : ""}${settlementBoundary.action ? `${settlementBoundary.action}，` : ""}再核一次哪些已经成书面、哪些还只是意向。`,
        criteria: `${conflictActionLead.criteriaLead ? `${conflictActionLead.criteriaLead}；` : ""}${settlementBoundary.criteria ? `${settlementBoundary.criteria}，` : ""}再分清一条已经坐实的分红条件，和一条仍停在口头或未拍板阶段的说法。`,
      };
    }
    return {
      action: `${conflictActionLead.actionLead ? `${conflictActionLead.actionLead}；` : ""}这周内和合伙人或财务核对一次利润表、预留资金和分红触发条件，并把模糊条款单独记下来。`,
      criteria: `${conflictActionLead.criteriaLead ? `${conflictActionLead.criteriaLead}；` : ""}拿到至少一个明确的数字或时间点，并确认一条分红前提是否已经满足。`,
    };
  }
  if (/积分|落户/u.test(q)) {
    if (unstableOpportunity) {
      return {
        action: `${conflictActionLead.actionLead ? `${conflictActionLead.actionLead}；` : ""}${dominantFollowthrough.actionFocus ? `${dominantFollowthrough.actionFocus}，` : ""}把落户承接条件拆成三栏：资格、材料、审核节点，72 小时内逐项核一遍，先找出真正接不住的那一层。`,
        criteria: `${conflictActionLead.criteriaLead ? `${conflictActionLead.criteriaLead}；` : ""}${dominantFollowthrough.criteriaFocus ? `${dominantFollowthrough.criteriaFocus}，` : ""}明确一项当前最薄弱的承接条件，并知道要补的是材料、资格、审核节点，还是流程承接。`,
      };
    }
    if (riseThenStall) {
      return {
        action: `${conflictActionLead.actionLead ? `${conflictActionLead.actionLead}；` : ""}${settlementBoundary.action ? `${settlementBoundary.action}，` : ""}${riseThenStallFocus.action ? `${riseThenStallFocus.action}，` : ""}${dominantFollowthrough.actionFocus ? `${dominantFollowthrough.actionFocus}，` : ""}把最近一次流程推进的迹象单独记下来，再追问它后面最可能卡住的环节，是补件、审核，还是政策口径。`,
        criteria: `${conflictActionLead.criteriaLead ? `${conflictActionLead.criteriaLead}；` : ""}${settlementBoundary.criteria ? `${settlementBoundary.criteria}，` : ""}${riseThenStallFocus.criteria ? `${riseThenStallFocus.criteria}，` : ""}${dominantFollowthrough.criteriaFocus ? `${dominantFollowthrough.criteriaFocus}，` : ""}确认一条“眼前在动、后面会卡”的真实流程风险，而不是只看当前进度。 `,
      };
    }
    if (unsettledResult) {
      return {
        action: `${conflictActionLead.actionLead ? `${conflictActionLead.actionLead}；` : ""}${settlementBoundary.action ? `${settlementBoundary.action}，` : ""}${unsettledFocus.action ? `${unsettledFocus.action}，` : ""}${dominantFollowthrough.actionFocus ? `${dominantFollowthrough.actionFocus}，` : ""}再核清哪一层已经坐实、哪一层还只是松动。`,
        criteria: `${conflictActionLead.criteriaLead ? `${conflictActionLead.criteriaLead}；` : ""}${settlementBoundary.criteria ? `${settlementBoundary.criteria}，` : ""}${unsettledFocus.criteria ? `${unsettledFocus.criteria}，` : ""}${dominantFollowthrough.criteriaFocus ? `${dominantFollowthrough.criteriaFocus}，` : ""}分清一条已经进入正式流程的节点，和一条仍停在口头或未编号阶段的反馈。`,
      };
    }
    return {
      action: `${conflictActionLead.actionLead ? `${conflictActionLead.actionLead}；` : ""}${dominantFollowthrough.actionFocus ? `${dominantFollowthrough.actionFocus}，` : ""}把积分表、证明材料和政策细则对一遍，找出当前最可能卡审核的那一项，在 72 小时内补核一次。`,
      criteria: `${conflictActionLead.criteriaLead ? `${conflictActionLead.criteriaLead}；` : ""}${dominantFollowthrough.criteriaFocus ? `${dominantFollowthrough.criteriaFocus}，` : ""}明确一项分数差距、一个审核节点，或发现并纠正一处材料缺口。`,
    };
  }
  if (/集中办公|推迟|办公/u.test(q)) {
    return {
      action: "向负责排期的人确认一次 5 月集中办公的正式时间和前置条件，重点问有没有待定环节或变更信号。",
      criteria: "拿到一个正式答复、通知节点，或确认当前没有明确延期安排。",
    };
  }
  if (/项目|合作|老师|教练/u.test(q)) {
    if (unstableOpportunity) {
      return {
        action: `${dominantFollowthrough.actionFocus ? `${dominantFollowthrough.actionFocus}，` : ""}先把这次合作真正要承住的三件事写下来：资源、人手、边界，再核一次哪一层眼下最接不住，不急着先讲愿景。`,
        criteria: `${dominantFollowthrough.criteriaFocus ? `${dominantFollowthrough.criteriaFocus}，` : ""}明确一条当前最薄弱的承接条件，并分清是资源、人手还是角色边界在拖后腿。`,
      };
    }
    if (riseThenStall) {
      return {
        action: `${settlementBoundary.action ? `${settlementBoundary.action}，` : ""}${riseThenStallFocus.action ? `${riseThenStallFocus.action}，` : ""}${dominantFollowthrough.actionFocus ? `${dominantFollowthrough.actionFocus}，` : ""}把最近一次看起来要推进的信号单独记下来，再追问后面最可能卡住它的是谁、哪层资源，还是哪条边界没说透。`,
        criteria: `${settlementBoundary.criteria ? `${settlementBoundary.criteria}，` : ""}${riseThenStallFocus.criteria ? `${riseThenStallFocus.criteria}，` : ""}${dominantFollowthrough.criteriaFocus ? `${dominantFollowthrough.criteriaFocus}，` : ""}确认一条“眼前在动、后面会卡”的真实阻力，而不是把过程里的热闹误当成成局。`,
      };
    }
    if (unsettledResult) {
      return {
        action: `${settlementBoundary.action ? `${settlementBoundary.action}，` : ""}${unsettledFocus.action ? `${unsettledFocus.action}，` : ""}${dominantFollowthrough.actionFocus ? `${dominantFollowthrough.actionFocus}，` : ""}再核清哪些已经坐实、哪些还只是口头松动。`,
        criteria: `${settlementBoundary.criteria ? `${settlementBoundary.criteria}，` : ""}${unsettledFocus.criteria ? `${unsettledFocus.criteria}，` : ""}${dominantFollowthrough.criteriaFocus ? `${dominantFollowthrough.criteriaFocus}，` : ""}分清一条已经坐实的合作安排，和一条仍停在口头阶段的意向。`,
      };
    }
    if (/六冲|阻力|牵制|回头克/u.test(`${constraints} ${pairSummary}`)) {
      return {
        action: `${dominantFollowthrough.actionFocus ? `${dominantFollowthrough.actionFocus}，` : ""}在正式沟通前，先找一位关键相关方聊 20 分钟，只问他最担心的阻力、资源和角色边界，不急着说服。`,
        criteria: `${dominantFollowthrough.criteriaFocus ? `${dominantFollowthrough.criteriaFocus}，` : ""}记录下 2 到 3 条具体顾虑，并分清哪条能协商、哪条是硬限制。`,
      };
    }
    return {
      action: `${dominantFollowthrough.actionFocus ? `${dominantFollowthrough.actionFocus}，` : ""}在正式聊项目前，先验证一次对方最在意的顾虑和资源预期，避免只讲愿景。`,
      criteria: `${dominantFollowthrough.criteriaFocus ? `${dominantFollowthrough.criteriaFocus}，` : ""}确认至少一条核心顾虑已经被说透，并知道下一步该补哪块条件。`,
    };
  }
  if (/感情|关系|对象|复合|婚姻|暧昧/u.test(q)) {
    if (unstableOpportunity) {
      return {
        action: `${dominantFollowthrough.actionFocus ? `${dominantFollowthrough.actionFocus}，` : ""}先把这段关系真正要承住的三件事写下来：现实安排、承诺能力和继续往下走的动作，再核一次哪一层眼下最接不住。`,
        criteria: `${dominantFollowthrough.criteriaFocus ? `${dominantFollowthrough.criteriaFocus}，` : ""}明确一条当前最薄弱的承接条件，并分清卡在现实安排、承诺能力，还是后续动作跟不上。`,
      };
    }
    if (riseThenStall) {
      return {
        action: `${riseThenStallFocus.action ? `${riseThenStallFocus.action}，` : ""}${dominantFollowthrough.actionFocus ? `${dominantFollowthrough.actionFocus}，` : ""}把最近一次关系松动或靠近的信号单独写下来，再核一次后面最可能把它拖回去的是态度、安排，还是外部人事。`,
        criteria: `${riseThenStallFocus.criteria ? `${riseThenStallFocus.criteria}，` : ""}${dominantFollowthrough.criteriaFocus ? `${dominantFollowthrough.criteriaFocus}，` : ""}确认一条“眼前在靠近、后面会卡回去”的真实牵制，而不是把情绪松动当成关系坐实。`,
      };
    }
    if (unsettledResult) {
      return {
        action: `${settlementBoundary.action ? `${settlementBoundary.action}，` : ""}${unsettledFocus.action ? `${unsettledFocus.action}，` : ""}${dominantFollowthrough.actionFocus ? `${dominantFollowthrough.actionFocus}，` : ""}再核清哪一层已经坐实、哪一层还只是情绪或口头松动。`,
        criteria: `${settlementBoundary.criteria ? `${settlementBoundary.criteria}，` : ""}${unsettledFocus.criteria ? `${unsettledFocus.criteria}，` : ""}${dominantFollowthrough.criteriaFocus ? `${dominantFollowthrough.criteriaFocus}，` : ""}分清一条已经坐实的关系安排，和一条仍停在口头或情绪阶段的松动。`,
      };
    }
    return {
      action: /兄弟爻|扰局|第三者/u.test(learnedLessons)
        ? `${dominantFollowthrough.actionFocus ? `${dominantFollowthrough.actionFocus}，` : ""}先把这段关系里最现实的一个扰局点写下来，并在 72 小时内核清它到底是第三者、家人朋友、时间安排，还是彼此态度没坐实。`
        : `${dominantFollowthrough.actionFocus ? `${dominantFollowthrough.actionFocus}，` : ""}先把双方现在最悬而未决的一层现实问题写下来，再核清它究竟卡在态度、安排，还是外部人事。`,
      criteria: `${dominantFollowthrough.criteriaFocus ? `${dominantFollowthrough.criteriaFocus}，` : ""}把一个模糊的关系阻力核成具体事实，而不是继续靠猜。`,
    };
  }
  if (/健康|病|治疗|身体|恢复|检查/u.test(q)) {
    return {
      action: /医嘱|药效|近病久病/u.test(learnedLessons)
        ? `${dominantFollowthrough.actionFocus ? `${dominantFollowthrough.actionFocus}，` : ""}把医嘱、检查结果和身体反应分成三列写下来，确认现在卡在方案、检查，还是效果本身。`
        : `${dominantFollowthrough.actionFocus ? `${dominantFollowthrough.actionFocus}，` : ""}在 72 小时内补一次关键检查、复诊或记录一次清晰的身体反应，别只凭感觉判断恢复。`,
      criteria: `${dominantFollowthrough.criteriaFocus ? `${dominantFollowthrough.criteriaFocus}，` : ""}明确一条医嘱、一项检查结果，或一个真实的身体变化信号。`,
    };
  }
  if (/搬家|搬迁|迁移|出行|归期|调动|回去|去哪里|方向/u.test(q)) {
    if (unstableOpportunity) {
      return {
        action: `${dominantFollowthrough.actionFocus ? `${dominantFollowthrough.actionFocus}，` : ""}把这次迁移/出行的承接条件拆开核一次：时间、方向、落点、现实配套，先找出哪一层现在最接不住。`,
        criteria: `${dominantFollowthrough.criteriaFocus ? `${dominantFollowthrough.criteriaFocus}，` : ""}明确一条当前最薄弱的承接条件，并知道是时间、方向还是现实配套在拖后腿。`,
      };
    }
    if (riseThenStall) {
      return {
        action: `${riseThenStallFocus.action ? `${riseThenStallFocus.action}，` : ""}${dominantFollowthrough.actionFocus ? `${dominantFollowthrough.actionFocus}，` : ""}把眼前看起来能动的信号和后面最可能反复的地方分开写下，再核一次到底是归期、方向还是流程在卡。`,
        criteria: `${riseThenStallFocus.criteria ? `${riseThenStallFocus.criteria}，` : ""}${dominantFollowthrough.criteriaFocus ? `${dominantFollowthrough.criteriaFocus}，` : ""}确认一条“先有动静、后面会反复”的现实信号，而不是把一时松动当成成行。 `,
      };
    }
    if (unsettledResult) {
      return {
        action: `${dominantFollowthrough.actionFocus ? `${dominantFollowthrough.actionFocus}，` : ""}把现在的口头安排、初步路线和真正坐实的归期分开确认一次，不要把临时意向当成最后落点。`,
        criteria: `${dominantFollowthrough.criteriaFocus ? `${dominantFollowthrough.criteriaFocus}，` : ""}分清一条已经坐实的时间或方向安排，和一条仍停在口头阶段的迁移动意。`,
      };
    }
    return {
      action: /方向|归期|空冲反复/u.test(learnedLessons) || /迁移出行题/u.test(caseRuleSummary)
        ? `${dominantFollowthrough.actionFocus ? `${dominantFollowthrough.actionFocus}，` : ""}把“时间节点”和“方向选择”分开确认一次：先核清最早能动的时点，再核哪一个方向或城市对你更有承接。`
        : `${dominantFollowthrough.actionFocus ? `${dominantFollowthrough.actionFocus}，` : ""}先确认一次现实上最早能动的时间，再问清楚哪条路线、地点或调动方向更顺。`,
      criteria: `${dominantFollowthrough.criteriaFocus ? `${dominantFollowthrough.criteriaFocus}，` : ""}明确一个可动时间点，以及一个更适合的方向或地点。`,
    };
  }
  if (/官司|诉讼|仲裁|纠纷|处罚|责任/u.test(q)) {
    return {
      action: /证据|责任链/u.test(learnedLessons)
        ? `${dominantFollowthrough.actionFocus ? `${dominantFollowthrough.actionFocus}，` : ""}先把这件事的证据链列成 3 条：手里已有的、对方掌握的、目前缺失的，不急着先下情绪判断。`
        : `${dominantFollowthrough.actionFocus ? `${dominantFollowthrough.actionFocus}，` : ""}先把责任落点和规则依据列出来，再补一条最关键的证据，不急着先争输赢。`,
      criteria: `${dominantFollowthrough.criteriaFocus ? `${dominantFollowthrough.criteriaFocus}，` : ""}明确至少一条关键证据是否在手，以及责任更可能落在哪一边。`,
    };
  }
  if (/房子|房宅|失物|丢了|找回|租房|买房|产权/u.test(q)) {
    return {
      action: /物类|房宅|卦宫/u.test(learnedLessons || caseRuleSummary)
        ? `${dominantFollowthrough.actionFocus ? `${dominantFollowthrough.actionFocus}，` : ""}先把对象分准：是证件、财物、杂物，还是房宅本身，再据此补一次方向、位置或产权流程核对。`
        : `${dominantFollowthrough.actionFocus ? `${dominantFollowthrough.actionFocus}，` : ""}先分清对象属于物品、房宅还是产权流程，再据此追一条最具体的线索。`,
      criteria: `${dominantFollowthrough.criteriaFocus ? `${dominantFollowthrough.criteriaFocus}，` : ""}确定对象类别，并拿到一个更具体的位置、方向或流程线索。`,
    };
  }

  if (chosenSource === "伏神" || /伏神/u.test(yongshen)) {
    return {
      action: "先找出这件事里还没浮到台面的那个关键条件，围绕它补一次事实核对。",
      criteria: "明确一个之前没说透的条件，并判断它会不会影响最终结果。",
    };
  }
  if (tendency === "偏受阻") {
    return {
      action: "把当前最明显的 1 个卡点拆开，补一条事实、问一个人，或核一次流程，不急着整体推进。",
      criteria: "拿到一个能验证卡点真伪的现实反馈，而不是只增加主观判断。",
    };
  }
  if (tendency === "偏有利") {
    return {
      action: "顺着当前最有利的信号做一次小确认，优先验证落地条件和承接方是否真的到位。",
      criteria: "确认一条助力是否真实存在，并知道下一步是推进还是继续观察。",
    };
  }

  return null;
}

function summarizeCaseLessons(entries = []) {
  return entries
    .map((entry) => entry.lesson || "")
    .filter(Boolean)
    .join(" ");
}

function summarizeCaseRuleLessons(entries = []) {
  return entries
    .map((entry) => entry.rule || "")
    .filter(Boolean)
    .join(" ");
}

export function buildRuleDrivenRecheckSignal({ question = "", type = "", mounting = null, structuredJudgment = null } = {}) {
  const q = String(question || "");
  const yongshen = structuredJudgment?.yongshen?.summary || "";
  const constraints = (structuredJudgment?.constraints || []).join(" ");
  const pairSummary = structuredJudgment?.pairSignals?.summary || "";
  const caseRuleSignals = structuredJudgment?.caseRuleSignals || {};
  const caseRuleText = [
    caseRuleSignals.summary || "",
    ...((caseRuleSignals.supports || [])),
    ...((caseRuleSignals.constraints || [])),
    summarizeCaseRuleLessons(caseRuleSignals.entries || []),
  ].join(" ");
  const unstableOpportunity = /接得住|承接条件/u.test(caseRuleText);
  const riseThenStall = /先松后紧|先起后挫|先起动静/u.test(caseRuleText);
  const unsettledResult = /意向当成立成|结果(?:未必)?已经坐实|没坐实|未坐实|可谈基础/u.test(caseRuleText);
  const chosenSource = mounting?.yongshenSelection?.chosenSource || "";
  const dominantFollowthrough = buildDominantMoveFollowthrough(structuredJudgment?.movingLines || "");
  const unsettledFocus = buildDominantUnsettledFocus(structuredJudgment?.movingLines || "");
  const riseThenStallFocus = buildDominantRiseThenStallFocus(structuredJudgment?.movingLines || "");
  const settlementBoundary = buildDomainSpecificSettlementBoundary(q, structuredJudgment?.movingLines || "");
  const conflictPriority = structuredJudgment?.conflictPriority || {};
  const timingProgression = structuredJudgment?.timingProgression || {};
  const conflictRecheckLead = buildConflictPriorityRecheckLead({
    question: q,
    conflictPriority,
    timingProgression,
    movingLines: structuredJudgment?.movingLines || {},
  });

  if (/分红|创业/u.test(q)) {
    if (unstableOpportunity) {
      return `${conflictRecheckLead ? `${conflictRecheckLead} ` : ""}如果分红承接条件很快被补齐，比如拍板人明确、兑现时间坐实、预留资金落实、书面口径也补上，那这次“机会在、眼下接不住”的判断就要往更有利方向重看。`;
    }
    if (riseThenStall) {
      return `${conflictRecheckLead ? `${conflictRecheckLead} ` : ""}${settlementBoundary.recheck ? `${settlementBoundary.recheck}；` : ""}如果眼前推进后并没有再卡在规则、现金流或内部意见上，反而一路坐实，那这次“先起后挫”的判断就要往更顺方向修正。`;
    }
    if (unsettledResult) {
      return `${conflictRecheckLead ? `${conflictRecheckLead} ` : ""}${settlementBoundary.recheck ? `${settlementBoundary.recheck}；` : ""}如果原本停在口头的分红说法很快变成明确金额、书面口径、兑现时间和拍板结论，那这次“能谈未坐实”的判断就要更新。`;
    }
    return `${conflictRecheckLead ? `${conflictRecheckLead} ` : ""}如果对方很快给出清晰的分红口径、兑现时间和书面规则，而且不存在明显回避或反复，那这次“先谈规则才有结果”的判断就要往更有利方向重看。`;
  }
  if (/积分|落户/u.test(q)) {
    if (unstableOpportunity) {
      return `${conflictRecheckLead ? `${conflictRecheckLead} ` : ""}${dominantFollowthrough.recheckFocus ? `${dominantFollowthrough.recheckFocus}；` : ""}如果资格、材料、审核承接和流程衔接很快都补齐，原本最薄的那一层也站住了，那这次“机会在、眼下接不住”的判断就要往更乐观方向重看。`;
    }
    if (riseThenStall) {
      return `${conflictRecheckLead ? `${conflictRecheckLead} ` : ""}${settlementBoundary.recheck ? `${settlementBoundary.recheck}；` : ""}${riseThenStallFocus.recheck ? `${riseThenStallFocus.recheck}；` : ""}${dominantFollowthrough.recheckFocus ? `${dominantFollowthrough.recheckFocus}；` : ""}如果流程后面没有再卡在补件、审核或政策口径上，反而一路顺下去，那这次“先松后紧”的判断就要往更顺方向修正。`;
    }
    if (unsettledResult) {
      return `${conflictRecheckLead ? `${conflictRecheckLead} ` : ""}${settlementBoundary.recheck ? `${settlementBoundary.recheck}；` : ""}${unsettledFocus.recheck ? `${unsettledFocus.recheck}；` : ""}${dominantFollowthrough.recheckFocus ? `${dominantFollowthrough.recheckFocus}；` : ""}如果原本只是口头反馈或初步受理，很快升级成受理编号、正式审核和批复节点，那这次“有松动但未坐实”的判断就要更新。`;
    }
    return `${conflictRecheckLead ? `${conflictRecheckLead} ` : ""}${dominantFollowthrough.recheckFocus ? `${dominantFollowthrough.recheckFocus}；` : ""}如果你核对后发现材料早已齐全、审核节点也没有明显卡点，反而是分数已明显超过门槛，那这次“重点在材料和审核”的判断就要往更乐观方向修正。`;
  }
  if (/集中办公|推迟|办公/u.test(q)) {
    return "如果很快出现正式延期通知、场地排期变动，或关键负责人明确表示计划要改，那这次“按原计划走”的判断就要立刻重看。";
  }
  if (/项目|合作|老师|教练/u.test(q)) {
    if (unstableOpportunity) {
      return `${dominantFollowthrough.recheckFocus ? `${dominantFollowthrough.recheckFocus}；` : ""}如果资源、人手和边界这些原本最薄的承接条件很快补齐，事情不再卡在接不住这一层，那这次“机会在、眼下接不住”的判断就要往更顺方向重看。`;
    }
    if (riseThenStall) {
      return `${settlementBoundary.recheck ? `${settlementBoundary.recheck}；` : ""}${riseThenStallFocus.recheck ? `${riseThenStallFocus.recheck}；` : ""}${dominantFollowthrough.recheckFocus ? `${dominantFollowthrough.recheckFocus}；` : ""}如果眼前推进后并没有再卡在资源、角色边界或关键相关方那一侧，反而一路往下坐实，那这次“先起后挫”的判断就要往更顺方向修正。`;
    }
    if (unsettledResult) {
      return `${settlementBoundary.recheck ? `${settlementBoundary.recheck}；` : ""}${unsettledFocus.recheck ? `${unsettledFocus.recheck}；` : ""}${dominantFollowthrough.recheckFocus ? `${dominantFollowthrough.recheckFocus}；` : ""}如果原本只是口头松动的角色、资源和下一步安排，很快都变成明确分工和继续承接，那这次“能谈未坐实”的判断就要更新。`;
    }
    return `${dominantFollowthrough.recheckFocus ? `${dominantFollowthrough.recheckFocus}；` : ""}如果对方几乎没有顾虑、资源边界也很快说清，而且关键相关方主动给出支持，那这次“先化解阻力”的判断就要往更顺推进的方向修正。`;
  }
  if (/感情|关系|对象|复合|婚姻|暧昧/u.test(q)) {
    if (unstableOpportunity) {
      return `${dominantFollowthrough.recheckFocus ? `${dominantFollowthrough.recheckFocus}；` : ""}如果现实安排、承诺能力和继续往下走的动作很快补齐，关系不再卡在接不住这一层，那这次“有机会但眼下接不住”的判断就要往更顺方向重看。`;
    }
    if (riseThenStall) {
      return `${riseThenStallFocus.recheck ? `${riseThenStallFocus.recheck}；` : ""}${dominantFollowthrough.recheckFocus ? `${dominantFollowthrough.recheckFocus}；` : ""}如果眼前靠近之后并没有再退回去，反而继续落到现实安排和稳定态度上，那这次“先起后挫”的判断就要往更顺方向修正。`;
    }
    if (unsettledResult) {
      return `${settlementBoundary.recheck ? `${settlementBoundary.recheck}；` : ""}${unsettledFocus.recheck ? `${unsettledFocus.recheck}；` : ""}${dominantFollowthrough.recheckFocus ? `${dominantFollowthrough.recheckFocus}；` : ""}如果原本只是口头、情绪上的靠近，很快变成明确安排和稳定态度，那这次“能谈未坐实”的判断就要更新。`;
    }
    return `${dominantFollowthrough.recheckFocus ? `${dominantFollowthrough.recheckFocus}；` : ""}如果原本最模糊的扰局来源很快被说清，而且关系没有再停在口头或情绪松动上，反而继续往现实安排和稳定态度落下去，那这次偏谨慎的判断就要更新。`;
  }
  if (/健康|病|治疗|身体|恢复|检查/u.test(q)) {
    return `${dominantFollowthrough.recheckFocus ? `${dominantFollowthrough.recheckFocus}；` : ""}如果原本最薄弱的那一层很快坐实，比如检查结果出来、方案明确、身体反应持续转好，那这次“还要拆开看”的判断就要往更顺方向修正。`;
  }
  if (/搬家|搬迁|迁移|出行|归期|调动|回去|去哪里|方向/u.test(q)) {
    if (unstableOpportunity) {
      return `${dominantFollowthrough.recheckFocus ? `${dominantFollowthrough.recheckFocus}；` : ""}如果时间、方向和现实承接条件很快一起坐实，原本最薄的那一层也被补上，那这次“能动但接不住”的判断就要往更顺方向重看。`;
    }
    if (riseThenStall) {
      return `${riseThenStallFocus.recheck ? `${riseThenStallFocus.recheck}；` : ""}${dominantFollowthrough.recheckFocus ? `${dominantFollowthrough.recheckFocus}；` : ""}如果眼前动静之后并没有再出现归期、方向或流程反复，反而一路坐实，那这次“先起后挫”的判断就要往更顺方向修正。`;
    }
    if (unsettledResult) {
      return `${dominantFollowthrough.recheckFocus ? `${dominantFollowthrough.recheckFocus}；` : ""}如果原本只是口头安排或阶段性意向，很快变成明确归期、方向和落点，那这次“能动未坐实”的判断就要更新。`;
    }
    return `${dominantFollowthrough.recheckFocus ? `${dominantFollowthrough.recheckFocus}；` : ""}如果时间、方向和现实承接条件很快都被坐实，而且没有再出现反复，那这次偏谨慎的迁移判断就值得回头再看。`;
  }
  if (/官司|诉讼|仲裁|纠纷|处罚|责任/u.test(q)) {
    return `${dominantFollowthrough.recheckFocus ? `${dominantFollowthrough.recheckFocus}；` : ""}如果关键证据链很快补齐，而且责任落点也明显往有利的一侧站住，那这次偏谨慎的官非判断就值得回头再看。`;
  }
  if (/房子|房宅|失物|丢了|找回|租房|买房|产权/u.test(q)) {
    return `${dominantFollowthrough.recheckFocus ? `${dominantFollowthrough.recheckFocus}；` : ""}如果对象类别很快分准，位置、方向或产权流程也继续往下坐实，那这次偏谨慎的判断就要往更顺方向更新。`;
  }
  if (chosenSource === "伏神" || /伏神/u.test(yongshen)) {
    return "如果那个原本没浮出来的关键条件突然被明确说透或直接落地，这次“关键落点未透出”的判断就要及时更新。";
  }
  if (/六冲|旬空|月破|回头克/u.test(`${constraints} ${pairSummary}`)) {
    return "如果原本判断里的牵制项很快消失，或者出现了明确的反向助力信号，这次偏谨慎的判断就值得回头再看。";
  }
  return `${conflictRecheckLead ? `${conflictRecheckLead} ` : ""}如果接下来出现与当前判断相反的明确信号，比如关键条件被快速坐实、阻力突然消失，建议回到这条卦重新校准判断。`;
}

function buildConflictPriorityActionLead({ question = "", conflictPriority = {}, timingProgression = {}, movingLines = {} } = {}) {
  if (!conflictPriority || !conflictPriority.summary) {
    return { actionLead: "", criteriaLead: "" };
  }
  const labels = inferQuestionSceneLabels(question);
  const dominantTarget = movingLines?.dominantTarget || "";
  const focus = dominantTarget === "shi"
    ? labels.self
    : dominantTarget === "ying"
      ? labels.other
      : labels.core;

  if (Array.isArray(conflictPriority.gates) && conflictPriority.gates.length) {
    return {
      actionLead: `先按总裁决顺序，别急着整体推进，先核 ${conflictPriority.gates.join("、")} 这些资格层卡点在 ${focus} 这一侧有没有过门槛`,
      criteriaLead: `优先不是看结果漂不漂亮，而是先确认 ${focus} 这一层有没有真过资格门槛`,
    };
  }

  const timingTail = timingProgression?.summary
    ? `，时间上再按${trimTrailingPunctuation(timingProgression.summary)}去排先后`
    : "";

  return {
    actionLead: `先按总裁决顺序，先顺 ${trimTrailingPunctuation(conflictPriority.dominantAxis || "主导动线")} 去核 ${focus} 这一层，再分它现在停在节点还是已经往落地走${timingTail}`,
    criteriaLead: `优先确认 ${focus} 这一层是真在往下承，还是只停在节点或表面推进`,
  };
}

function buildConflictPriorityRecheckLead({ question = "", conflictPriority = {}, timingProgression = {}, movingLines = {} } = {}) {
  if (!conflictPriority || !conflictPriority.summary) return "";
  const labels = inferQuestionSceneLabels(question);
  const dominantTarget = movingLines?.dominantTarget || "";
  const focus = dominantTarget === "shi"
    ? labels.self
    : dominantTarget === "ying"
      ? labels.other
      : labels.core;

  if (Array.isArray(conflictPriority.gates) && conflictPriority.gates.length) {
    return `复核也先按总裁决顺序看：先别急着拿松动当结果，先看 ${conflictPriority.gates.join("、")} 这些资格层卡点在 ${focus} 这一侧有没有真解开。`;
  }

  if (timingProgression?.summary) {
    return `复核也先按总裁决顺序看：先顺 ${trimTrailingPunctuation(conflictPriority.dominantAxis || "主导动线")} 看 ${focus} 这一层有没有继续往下承，再分它是只进节点，还是已经往最后落地走；时间上再按 ${trimTrailingPunctuation(timingProgression.summary)} 去校。`;
  }

  return `复核也先按总裁决顺序看：先顺 ${trimTrailingPunctuation(conflictPriority.dominantAxis || "主导动线")} 看 ${focus} 这一层有没有继续往下承，再分它是只进节点，还是已经往最后落地走。`;
}

export function buildRuleDrivenJudgmentNarrative({ question = "", type = "", mounting = null, structuredJudgment = null } = {}) {
  const q = String(question || "");
  const isTimingQuestion = /几月|几月份|什么时候|何时|多久|应期|获批|审批|批复|落地时间/u.test(q);
  const preferredYongshen = mounting?.preferredYongshen || "世爻";
  const chosenLabel = mounting?.yongshenSelection?.chosenLabel || preferredYongshen;
  const chosenIndex = mounting?.yongshenSelection?.chosenIndex ?? -1;
  const chosenRow = chosenIndex >= 0 ? mounting?.primary?.rows?.[chosenIndex] : null;
  const hiddenCandidate = mounting?.yongshenSelection?.hiddenCandidate || null;
  const shiRow = mounting?.primary?.rows?.find((row) => row.isShi);
  const yingRow = mounting?.primary?.rows?.find((row) => row.isYing);
  const movingRows = (mounting?.primary?.rows || []).filter((row) => row.moving);
  const tendency = structuredJudgment?.tendency?.level || "";
  const supports = structuredJudgment?.supports || [];
  const constraints = structuredJudgment?.constraints || [];
  const pairSummary = structuredJudgment?.pairSignals?.summary || "";
  const caseRuleSignals = structuredJudgment?.caseRuleSignals || {};
  const conflictPriority = structuredJudgment?.conflictPriority || {};
  const primaryName = mounting?.primary?.name || "本卦";
  const changedName = mounting?.changed?.name || "变卦";
  const movingLabel = movingRows.length
    ? movingRows.map((row) => `${row.label}${row.sixKin}${row.branch}${row.branchElement}`).join("、")
    : "无动爻";
  const verdict = stripLeadingVerdict(buildRuleDrivenConclusion({
    question: q,
    type,
    mounting,
    structuredJudgment,
  }));
  const opening = `一、先定排卦背景。这次起卦得本卦 ${primaryName}，变卦 ${changedName}。${buildNarrativeHexagramContext(mounting)}${movingLabel === "无动爻" ? " 本卦无动爻，先以本卦原局审其旺衰与世应。" : ` 动爻落在 ${movingLabel}，这几爻就是这次卦里最先发声、最先起变化的地方。`}${buildNarrativeCalendarContext(mounting)}`;
  const conflictAnchor = buildNarrativeConflictAnchor({
    question: q,
    conflictPriority,
    movingLines: structuredJudgment?.movingLines || {},
  });

  const yongshenFocus = hiddenCandidate
      ? `二、次取用神。围绕「${q}」这件事，先取 ${preferredYongshen} 为用神，但明爻不现，所以改从本宫首卦寻伏神。伏神落在 ${formatHiddenLabel(hiddenCandidate)}，${stripTrailingPeriod(describeHiddenState(hiddenCandidate))}。`
      : chosenRow
      ? `二、次取用神。围绕「${q}」这件事，先取 ${preferredYongshen} 为用神，实际落在 ${formatDetailedRowLabel(chosenRow)}，${stripTrailingPeriod(describeRowState(chosenRow))}。`
      : `二、次取用神。围绕「${q}」这件事，先围绕 ${preferredYongshen} 来看。`;
  const foundationalAnchor = buildNarrativeFoundationAnchor({
    chosenRow,
    hiddenCandidate,
    caseRuleSignals,
  });
  const roleChain = buildNarrativeRoleChain({ mounting, chosenRow });
  const yongshenReason = mounting?.yongshenSelection?.selectionReason
    ? `取用依据上，${mounting.yongshenSelection.selectionReason}`
    : "";

  const shiYing = buildNarrativeShiYing({
    shiRow,
    yingRow,
    shiYingSummary: structuredJudgment?.shiYing?.summary || "",
  });
  const moving = buildNarrativeMoving({
    movingRows,
    chosenRow,
    shiRow,
    yingRow,
  });
  const relation = buildNarrativeRelation({
    pairSummary,
    movingRows,
    chosenRow,
    shiRow,
    yingRow,
  });
  const strength = buildNarrativeSupportConstraint(supports, constraints);
  const timingBasis = isTimingQuestion
    ? stripTimingBasisLead(buildRuleDrivenResultBasis({ question: q, type, mounting, structuredJudgment }))
    : "";

  const landing = buildNarrativeLanding({
    question: q,
    type,
    isTimingQuestion,
    tendency,
    timingBasis,
    movingLines: structuredJudgment?.movingLines || "",
  });

  const verdictLine = verdict ? `最后落断，${verdict}` : "";
  const sectionOne = [opening, conflictAnchor].filter(Boolean).join(" ");
  const sectionTwo = [yongshenFocus, yongshenReason, foundationalAnchor, roleChain, "白话说，这一段在讲【核心条件】。也就是你这次问题真正落在哪一层。用神取错，后面世应、动爻讲得再热闹，也很容易把整卦断偏。"] .filter(Boolean).join(" ");
  const sectionThree = [`三、再审世应、动变与生克主线。`, shiYing, moving, relation, strength, "白话说，这一段在讲【双方位置和主导动线】。也就是这件事到底先卡在你自己这边、对面那边，还是直接卡在问题核心上；谁先动、谁更受制、哪条线真在主导结果，都在这一段里看。"] .filter(Boolean).join(" ");
  const sectionFour = [`四、综合落断。`, landing, verdictLine, buildNarrativePlainVerdict({ question: q, verdict, isTimingQuestion, timingBasis, tendency })].filter(Boolean).join(" ");

  return [sectionOne, sectionTwo, sectionThree, sectionFour]
    .filter(Boolean)
    .join("\n\n");
}

function buildNarrativeHexagramContext(mounting = null) {
  const primaryPalace = mounting?.primary?.palace ? `${mounting.primary.palace}宫${mounting.primary.palaceElement || ""}` : "";
  const primaryPosition = mounting?.primary?.position || "";
  const changedPalace = mounting?.changed?.palace ? `${mounting.changed.palace}宫${mounting.changed.palaceElement || ""}` : "";
  const changedPosition = mounting?.changed?.position || "";
  const parts = [];
  if (primaryPalace || primaryPosition) {
    parts.push(`本卦属${[primaryPalace, primaryPosition].filter(Boolean).join("")}`);
  }
  if (changedPalace || changedPosition) {
    parts.push(`变卦属${[changedPalace, changedPosition].filter(Boolean).join("")}`);
  }
  if (!parts.length) return "";
  return ` ${parts.join("，")}。`;
}

function buildNarrativeCalendarContext(mounting = null) {
  const parts = [];
  if (mounting?.monthBuild) parts.push(`月建 ${mounting.monthBuild}`);
  if (mounting?.dayPillar) parts.push(`日辰 ${mounting.dayPillar}`);
  if (mounting?.xunkong?.length) parts.push(`旬空 ${mounting.xunkong.join("、")}`);
  if (!parts.length) return "";
  return ` 月日时令上，${parts.join("，")}，先据此定旺衰、定空破、定这卦眼下是易成、易迟，还是先有反复。 白话说，这一段在讲【时间背景】。也就是事情现在是在顺风、逆风，还是会先拖一下、反复一下。`;
}

function buildNarrativeRoleChain({ mounting = null, chosenRow = null } = {}) {
  const rows = mounting?.primary?.rows || [];
  const yuanshenRows = rows.filter((row) => row.roleTag === "元神");
  const jishenRows = rows.filter((row) => row.roleTag === "忌神");
  const choushenRows = rows.filter((row) => row.roleTag === "仇神");
  const parts = [];

  if (chosenRow) {
    parts.push(`这一爻既是这次断卦的着力点，后面就要顺着它与月建、日辰、世应、动变之间的生克制化一路往下看。`);
  }
  if (yuanshenRows.length) {
    parts.push(`元神落在 ${formatDetailedRowList(yuanshenRows)}，先看它能不能真正生扶用神，还是只是名义上帮身、实际上帮不上。`);
  }
  if (jishenRows.length) {
    parts.push(`忌神落在 ${formatDetailedRowList(jishenRows)}，这是直接牵制结果的一层，要防它临近用神、世应或发动来搅局。`);
  }
  if (choushenRows.length) {
    parts.push(`仇神落在 ${formatDetailedRowList(choushenRows)}，它不一定迎面冲克，却常常耗节奏、拖稳定，使事情看着能谈、其实难落。`);
  }

  return parts.join(" ");
}

function buildNarrativeShiYing({ shiRow = null, yingRow = null, shiYingSummary = "" } = {}) {
  if (!shiRow || !yingRow) return "";
  const summary = stripLeadingPhrase(shiYingSummary || "先看自己和对面到底是谁在主动、谁在受制。");
  return `世爻落在 ${formatDetailedRowLabel(shiRow)}，应爻落在 ${formatDetailedRowLabel(yingRow)}。断世应，先分自己一侧和对面一侧各自站在什么位置；${summary}。`;
}

function buildNarrativeMoving({ movingRows = [], chosenRow = null, shiRow = null, yingRow = null } = {}) {
  if (!movingRows.length) {
    return "本卦无动爻，眼下先以本卦格局、用神旺衰、世应现状为主，不急着往突发变化上放大。";
  }

  const labels = movingRows.map((row) => formatDetailedRowLabel(row)).join("、");
  const focusRow = movingRows.find((row) => chosenRow && formatRowLabel(row) === formatRowLabel(chosenRow))
    || movingRows.find((row) => shiRow && formatRowLabel(row) === formatRowLabel(shiRow))
    || movingRows.find((row) => yingRow && formatRowLabel(row) === formatRowLabel(yingRow))
    || movingRows[0];
  const backgroundRows = movingRows.filter((row) => formatRowLabel(row) !== formatRowLabel(focusRow));
  const backgroundText = backgroundRows.length
    ? `，${backgroundRows.map((row) => formatDetailedRowLabel(row)).join("、")}更像跟着起波动，先不当主线`
    : "";

  if (movingRows.length >= 2) {
    if (chosenRow && formatRowLabel(focusRow) === formatRowLabel(chosenRow)) {
      return `动爻从 ${labels} 发声，但先别平均看力，主导的是 ${formatDetailedRowLabel(focusRow)} 这一线，因为它直接碰到用神${backgroundText}。`;
    }
    if (shiRow && formatRowLabel(focusRow) === formatRowLabel(shiRow)) {
      return `动爻从 ${labels} 发声，但先别平均看力，主导的是 ${formatDetailedRowLabel(focusRow)} 这一线，变化会先压到自己这一侧${backgroundText}。`;
    }
    if (yingRow && formatRowLabel(focusRow) === formatRowLabel(yingRow)) {
      return `动爻从 ${labels} 发声，但先别平均看力，主导的是 ${formatDetailedRowLabel(focusRow)} 这一线，对面、对象或流程端会先起变化${backgroundText}。`;
    }
    return `动爻从 ${labels} 发声，但先别平均看力，主导的是 ${formatDetailedRowLabel(focusRow)} 这一线${backgroundText}。`;
  }

  if (chosenRow && formatRowLabel(focusRow) === formatRowLabel(chosenRow)) {
    return `动爻从 ${labels} 发声，其中最要紧的是用神这一爻先动，事情的起落要先顺着这条线看。`;
  }
  if (shiRow && formatRowLabel(focusRow) === formatRowLabel(shiRow)) {
    return `动爻从 ${labels} 发声，其中世爻先动，说明变化先落在自己这一侧，不是只等对面给结果。`;
  }
  if (yingRow && formatRowLabel(focusRow) === formatRowLabel(yingRow)) {
    return `动爻从 ${labels} 发声，其中应爻先动，说明对面、对象或流程端先起变化，要先盯那一侧怎么动。`;
  }
  return `动爻从 ${labels} 发声，事情的变化先从这些位置起来，所以不能只拿静态格局硬断。`;
}

function buildNarrativeRelation({ pairSummary = "", movingRows = [], chosenRow = null, shiRow = null, yingRow = null } = {}) {
  if (!pairSummary) return "";
  const summary = stripLeadingPhrase(pairSummary);
  if (!summary) return "";

  const touchesChosen = chosenRow && movingRows.some((row) => formatRowLabel(row) === formatRowLabel(chosenRow));
  const touchesShiYing =
    (shiRow && movingRows.some((row) => formatRowLabel(row) === formatRowLabel(shiRow)))
    || (yingRow && movingRows.some((row) => formatRowLabel(row) === formatRowLabel(yingRow)));

  if (touchesChosen) {
    return `再顺着关系看，${summary}，而且这层关系直接碰到用神，所以它不是背景气氛，而是这次判断里的正面主轴。`;
  }
  if (touchesShiYing) {
    return `再顺着关系看，${summary}，这层拉扯已经落到世应上，所以现实里很难绕开双方位置直接谈结果。`;
  }
  return `再顺着关系看，${summary}，它更多像在给整卦定调，提醒这件事不会只按一条线单独推进。`;
}

function buildNarrativeFoundationAnchor({ chosenRow = null, hiddenCandidate = null, caseRuleSignals = null } = {}) {
  const text = [
    caseRuleSignals?.summary || "",
    ...((caseRuleSignals?.supports || []).slice(0, 2)),
    ...((caseRuleSignals?.constraints || []).slice(0, 2)),
  ].join(" ");

  if ((hiddenCandidate && !chosenRow) || /用神不现|伏神|飞神/u.test(text)) {
    return "这卦眼下先不急着断成败，主导信号在伏神一层，要先分清是伏着未透，还是被飞神压住。";
  }

  if (/关键线/u.test(text)) {
    return "这卦眼下先别把几条动线平均看力，主导信号在关键线一层，要先抓碰到用神、世应的那一条。";
  }

  if (/先松后紧|先起动静/u.test(text)) {
    return "这卦眼下虽有动静，但主导信号在回头克这一层，要防先起后挫，不能只看眼前那一下松动。";
  }

  if (/接得住|承接条件/u.test(text)) {
    return "这卦眼下主导信号不在有没有机会，而在机会露出来以后，自己和对象接不接得住。";
  }

  if (/意向当成立成|结果未必已经坐实|可谈基础/u.test(text)) {
    return "这卦眼下先别把能谈当成立成，主导信号在结果未实这一层，口头松动还不算真正坐实。";
  }

  if (chosenRow?.isXunkong && /逢空|旬空|假空|出空|冲空/u.test(text)) {
    return "这卦眼下先不把空亡当成没戏，更像旺相逢空、暂时未实，要看后面出空后会不会转实。";
  }

  if ((chosenRow?.monthBroken || hiddenCandidate?.monthBroken) && /月破|出月/u.test(text)) {
    return "这卦眼下先按月破看，当前不主坐实，要等出月、逢合或再得扶后，再把结果往实处落。";
  }

  return "";
}

function buildNarrativeConflictAnchor({ question = "", conflictPriority = {}, movingLines = {} } = {}) {
  if (!conflictPriority || !conflictPriority.summary) return "";
  const labels = inferQuestionSceneLabels(question);
  const target = movingLines?.dominantTarget || "";
  const mainSide = target === "shi"
    ? labels.self
    : target === "ying"
      ? labels.other
      : labels.core;
  if (Array.isArray(conflictPriority.gates) && conflictPriority.gates.length) {
    return `这一步先按总裁决顺序看：先别急着谈最后结果，得先处理 ${conflictPriority.gates.join("、")} 这些资格层卡点；卡点没解开前，后面哪怕有松动、有点月，也只先算过程信号。白话说，这一段是在先分【有没有资格谈结果】。放到你的问题里，就是先看 ${mainSide} 这一层能不能过门槛，再谈后面成不成。`;
  }
  return `这一步先按总裁决顺序看：资格层眼下不算最硬的卡点，所以先顺 ${trimTrailingPunctuation(conflictPriority.dominantAxis || "主导动线")} 往下看，再分它停在节点还是已经往落地走。白话说，这一段是在先分【哪条线真在主导】。放到你的问题里，就是先抓 ${mainSide} 这一层，不被旁边更热闹的波动带跑。`;
}

function buildNarrativeSupportConstraint(supports = [], constraints = []) {
  const leadSupports = (supports || []).slice(0, 2);
  const leadConstraints = (constraints || []).slice(0, 2);

  if (!leadSupports.length && !leadConstraints.length) {
    return "";
  }

  if (leadSupports.length && leadConstraints.length) {
    return `综合生克看，卦里一头有 ${leadSupports.join("、")} 这股承接力，另一头又有 ${leadConstraints.join("、")} 这层牵制，所以事情不是单向推进，而是边有机会、边被拽住。`;
  }

  if (leadSupports.length) {
    return `综合生克看，卦里承接这件事的，主要是 ${leadSupports.join("、")} 这层生扶，所以后面并不是完全没有路。`;
  }

  return `综合生克看，卦里先拽住结果的，主要是 ${leadConstraints.join("、")} 这层牵制，所以眼下更像先卡住、后面再看能不能松动。`;
}

function buildNarrativeLanding({ question = "", type = "", isTimingQuestion = false, tendency = "", timingBasis = "", movingLines = "" } = {}) {
  const sceneTargetBridge = buildQuestionSceneTargetBridge(question, movingLines);
  if (isTimingQuestion) {
    return timingBasis
      ? `顺着这几层往下看，应期就不能只凭一个地支硬报月，而要照着用神现状、动爻和空破去推；${timingBasis}`
      : "顺着这几层往下看，这类题还得继续照着用神、动爻和空破去推应期，不能只看表面月份。";
  }
  if (/积分|落户/u.test(question)) {
    return tendency === "偏有利"
      ? `顺着卦往下落，这件事不是没有机会，真正要守住的还是材料、流程和审核环节。${sceneTargetBridge}`
      : `顺着卦往下落，这件事当前更像卡在材料、流程或审核环节，不只是分数够不够。${sceneTargetBridge}`;
  }
  if (/分红|创业/u.test(question)) {
    return /偏有利/.test(tendency)
      ? `顺着卦往下落，分红不是完全没戏，但前提、口径和兑现条件必须先谈实。${sceneTargetBridge}`
      : `顺着卦往下落，这次更像分红条件还没成熟，不能当成自然落袋的事。${sceneTargetBridge}`;
  }
  if (/集中办公|推迟|办公/u.test(question)) {
    return /偏受阻/.test(tendency)
      ? "顺着卦往下落，这件事不是完全没有变数，但眼下更像先盯正式通知和关键执行节点。"
      : "顺着卦往下落，这件事目前更像按原计划推进，推迟信号不算强。";
  }
  if (/项目|合作|老师|教练/u.test(question)) {
    return /偏受阻|拉扯中/.test(tendency)
      ? `顺着卦往下落，这次项目能不能成，不是先看愿望，而是先看阻力和顾虑能不能化开。${sceneTargetBridge}`
      : `顺着卦往下落，这次项目有推进空间，但要先确认关键相关方是否真正同向。${sceneTargetBridge}`;
  }
  if (/换工作|跳槽|离职|辞职|换岗/u.test(question)) {
    return /偏有利/.test(tendency)
      ? `顺着卦往下落，这次不是不能换，而是更适合先试机会、先看岗位和条件，别一上来就把退路掐死。${sceneTargetBridge}`
      : `顺着卦往下落，这次不是完全不能动，而是先把压住结果的那层条件拆开，再决定换不换、怎么换。${sceneTargetBridge}`;
  }
  if (/感情|关系|对象|复合|婚姻|暧昧/u.test(question)) {
    return /偏有利/.test(tendency)
      ? `顺着卦往下落，这段关系不是完全没有路，关键是先把双方态度和现实安排坐实，再谈往前走。${sceneTargetBridge}`
      : `顺着卦往下落，这段关系眼下更像有人或有事在中间搅局，不先把扰局来源分清，就很难把结果断实。${sceneTargetBridge}`;
  }
  if (/健康|病|治疗|身体|恢复|检查/u.test(question)) {
    return /偏有利/.test(tendency)
      ? "顺着卦往下落，这件事不是没恢复空间，关键是方案、检查和身体反应能不能慢慢对上。"
      : "顺着卦往下落，这件事眼下别急着拿感觉当结果，要先分清卡在方案、检查，还是身体反应本身。";
  }
  if (/搬家|迁移|出行|归期|调动|回去|去哪里|方向/u.test(question)) {
    return /偏有利/.test(tendency)
      ? `顺着卦往下落，这件事可以动，但归期和方向要一起看，不能只见一头顺就急着定。${sceneTargetBridge}`
      : `顺着卦往下落，这件事眼下更像时间和方向还没完全对上，所以先别急着把行程或迁移坐死。${sceneTargetBridge}`;
  }
  if (/官司|诉讼|仲裁|纠纷|处罚|责任/u.test(question)) {
    return /偏有利/.test(tendency)
      ? "顺着卦往下落，这件事不是不能争，但想占上风，先要把证据链和责任落点稳稳摆住。"
      : "顺着卦往下落，这件事先别急着争输赢，眼下更要先看证据和责任链到底站不站得住。";
  }
  if (/房子|房宅|失物|丢了|找回|租房|买房|产权/u.test(question)) {
    return /偏有利/.test(tendency)
      ? "顺着卦往下落，这件事不是完全没着落，但要先把对象、方向和承接位置分准，再谈结果。"
      : "顺着卦往下落，这件事眼下最怕对象没分准、方向看偏，所以先别急着一句话断有无。";
  }
  if (type === "事业") {
    return /偏有利/.test(tendency)
      ? `顺着卦往下落，这件事可以推进，但要先把关键条件坐实。${sceneTargetBridge}`
      : `顺着卦往下落，这件事当前不是不能动，而是先把卡点和阻力看清。${sceneTargetBridge}`;
  }
  return `顺着卦往下落，围绕「${question}」这件事，先不要急着只看结果，而要先把最关键的用神、世应和动爻信号看清。`;
}

function buildConflictPriorityPlainExplanation(conflictPriority = {}, question = "", movingLines = "") {
  if (!conflictPriority || (!conflictPriority.summary && !conflictPriority.dominantAxis)) return "";
  const labels = inferQuestionSceneLabels(question);
  const dominantTarget = movingLines?.dominantTarget || "";
  const sideText = dominantTarget === "shi"
    ? labels.self
    : dominantTarget === "ying"
      ? labels.other
      : labels.core;
  if (Array.isArray(conflictPriority.gates) && conflictPriority.gates.length) {
    return `白话说，先别急着谈最后成不成，眼下得先把 ${conflictPriority.gates.join("、")} 这些卡点解开，再看 ${sideText} 这一层到底能不能顺着往下承。`;
  }
  return `白话说，这一卦不能先看热闹信号，而是要先抓 ${sideText} 这条主线，再分它现在停在节点，还是已经开始往最后落地走。`;
}

function buildNarrativePlainVerdict({ question = "", verdict = "", isTimingQuestion = false, timingBasis = "", tendency = "" } = {}) {
  const plain = isTimingQuestion
    ? inferTimingPlainExplanation({
        question,
        conclusion: verdict,
        basis: timingBasis,
        outcome: inferTimingOutcome(verdict),
        timeHint: inferTimingHint(`${verdict} ${timingBasis}`),
        keyPoint: inferTimingKeyPoint(timingBasis),
      })
    : inferGeneralPlainExplanation({
        question,
        conclusion: verdict,
        outcome: inferGeneralOutcome(verdict),
        keyPoint: inferGeneralKeyPoint(verdict, timingBasis),
        signal: "",
      });

  if (plain) {
    return `大白话说，这一段在讲【最后结果和落地方向】。${plain}。`;
  }

  if (isTimingQuestion) {
    return "大白话说，这一段在讲【最后结果和落地方向】。这类题不能只看某一个月份名称，更要看前面的卡点有没有先解开，最后那个时点才算真正落地。";
  }

  if (/偏受阻/u.test(tendency)) {
    return "大白话说，这一段在讲【最后结果和落地方向】。眼下不是完全没路，但先别急着把结果往好处想满，最卡的那一层还没有松开。";
  }
  if (/偏有利/u.test(tendency)) {
    return "大白话说，这一段在讲【最后结果和落地方向】。这件事不是空乐观，而是有机会往前走，只是要把关键条件一层层坐实。";
  }
  return "大白话说，这一段在讲【最后结果和落地方向】。这一卦不是让你空猜好坏，而是先把真正主导结果的那一层看清。";
}

function stripTrailingPeriod(text) {
  return String(text || "").replace(/[。！？!?]\s*$/u, "");
}

function formatDetailedRowLabel(row) {
  if (!row) return "";
  return `${row.label}${row.sixSpirit || ""}${row.sixKin}${row.branch}${row.branchElement}`;
}

function formatDetailedRowList(rows) {
  return rows
    .slice(0, 2)
    .map((row) => formatDetailedRowLabel(row))
    .join("、");
}

function stripLeadingPhrase(text) {
  return String(text || "")
    .replace(/^(世应这边[，,]?|助力上主要看|牵制上主要看)/u, "")
    .trim();
}

function stripLeadingVerdict(text) {
  return String(text || "")
    .replace(/^结论先看[:：]/u, "")
    .trim();
}

export function stripTimingBasisLead(text) {
  return String(text || "")
    .replace(/^应期依据[:：]/u, "")
    .trim();
}

function polishTimingBasisForLead(text) {
  return String(text || "")
    .replace(/^这次先取/u, "应期上先取")
    .replace(/^这卦以独发动爻为先/u, "应期上以独发动爻为先")
    .replace(/^这卦虽然独发动爻先点出/u, "应期上虽由独发动爻先点出")
    .replace(/^这卦独发动爻点在/u, "应期上独发动爻点在")
    .replace(/^当前/u, "眼下")
    .replace(/\s+/g, " ")
    .trim();
}

function rewriteTimingLeadVerdict(question, conclusion, basis) {
  const normalizedConclusion = String(conclusion || "").trim();
  const normalizedBasis = polishTimingBasisForLead(basis);
  const outcome = inferTimingOutcome(normalizedConclusion);
  const timeHint = inferTimingHint(`${normalizedConclusion} ${normalizedBasis}`);
  const keyPoint = inferTimingKeyPoint(normalizedBasis);
  const plainExplanation = inferTimingPlainExplanation({
    question,
    conclusion: normalizedConclusion,
    basis: normalizedBasis,
    outcome,
    timeHint,
    keyPoint,
  });

  const parts = [];
  if (outcome) {
    parts.push(`结论先看：${outcome}。`);
  } else if (normalizedConclusion) {
    parts.push(normalizedConclusion.endsWith("。") ? normalizedConclusion : `${normalizedConclusion}。`);
  }

  if (timeHint) {
    parts.push(timeHint.endsWith("。") ? timeHint : `${timeHint}。`);
  }

  if (plainExplanation) {
    parts.push(`大白话说：${plainExplanation}。`);
  }

  if (keyPoint) {
    parts.push(keyPoint.endsWith("。") ? keyPoint : `${keyPoint}。`);
  } else if (normalizedBasis) {
    parts.push(normalizedBasis.endsWith("。") ? normalizedBasis : `${normalizedBasis}。`);
  }

  return parts.join(" ").trim();
}

function rewriteGeneralLeadVerdict(question, conclusion, basis) {
  const normalizedConclusion = String(conclusion || "").trim();
  const normalizedBasis = String(basis || "").trim();
  if (!normalizedConclusion) return normalizedBasis;
  if (!normalizedBasis) return normalizedConclusion;

  const outcome = inferGeneralOutcome(normalizedConclusion);
  const keyPoint = inferGeneralKeyPoint(normalizedConclusion, normalizedBasis);
  const signal = inferGeneralSignal(normalizedBasis);
  const plainExplanation = inferGeneralPlainExplanation({
    question,
    conclusion: normalizedConclusion,
    basis: normalizedBasis,
    outcome,
    keyPoint,
    signal,
  });

  const parts = [];
  if (outcome) {
    parts.push(`结论先看：${outcome}。`);
  } else {
    parts.push(normalizedConclusion.endsWith("。") ? normalizedConclusion : `${normalizedConclusion}。`);
  }
  if (plainExplanation) {
    parts.push(`大白话说：${plainExplanation}。`);
  }
  if (keyPoint) {
    parts.push(keyPoint.endsWith("。") ? keyPoint : `${keyPoint}。`);
  }
  if (signal) {
    parts.push(signal.endsWith("。") ? signal : `${signal}。`);
  }
  return parts.join(" ").trim();
}

function inferGeneralOutcome(text) {
  const value = String(text || "").replace(/^结论先看[:：]/u, "").trim();
  if (!value) return "";
  if (value.includes("。")) {
    return value.split("。")[0].trim();
  }
  if (/关键/u.test(value)) {
    return value.split(/关键/u)[0].replace(/[，,]$/u, "").trim();
  }
  return value;
}

function inferGeneralPlainExplanation({ question = "", conclusion = "", basis = "", outcome = "", keyPoint = "", signal = "" } = {}) {
  const source = `${outcome} ${conclusion}`.trim();
  if (!source) return "";
  const conflictLead = inferConflictPriorityPlainLead(question, basis, signal);
  if (/会裁员|会被裁|会优化|会裁撤/u.test(source)) {
    return [conflictLead, "这卦更像公司或流程端会先动，后面人事调整真的有可能落到人头上，不适合当成只是风声"].filter(Boolean).join(" ");
  }
  if (/不会裁员|不会被裁|不会优化|不会裁撤|不会直接落到裁员名单/u.test(source)) {
    return [conflictLead, "这卦更像暂时还不会真的落到裁员名单上，眼下别先把自己吓到"].filter(Boolean).join(" ");
  }
  if (/还不能直接断成一定会裁员/u.test(source)) {
    return [conflictLead, "这卦是在说风声和压力已经露出来了，但还没走到正式名单那一步，先别把传闻直接听成定局"].filter(Boolean).join(" ");
  }
  if (/不成/u.test(source)) {
    return [conflictLead, "这不是说一点机会都没有，而是说眼下最关键的那层条件还撑不住，先别往成局上想得太满"].filter(Boolean).join(" ");
  }
  if (/能成/u.test(source)) {
    return [conflictLead, "这卦不是空乐观，而是在说关键条件有机会逐步站稳，只要后面别自己把节奏弄乱"].filter(Boolean).join(" ");
  }
  if (/不适合马上换工作/u.test(source)) {
    return [conflictLead, "这不是劝你一直别动，而是说现在硬跳风险偏大，更适合先探机会、再决定走不走"].filter(Boolean).join(" ");
  }
  if (/适合换工作/u.test(source)) {
    return [conflictLead, "这卦更像可以动，但不是闭眼裸辞，先把岗位、收入和退路摸实再动更顺"].filter(Boolean).join(" ");
  }
  if (/现在能谈，但还没坐实|有松动，但还没坐实/u.test(source)) {
    return [conflictLead, "意思就是眼前已经有点动静了，但还停在口头、意向或阶段性推进，离真正落地还差一层"].filter(Boolean).join(" ");
  }
  if (/眼下会先有动静，但后面还会卡|先有推进，但后面还会卡/u.test(source)) {
    return [conflictLead, "意思就是前面会先热一下、推一下，但别把这一波热度当成最后一定成，后面还有卡口"].filter(Boolean).join(" ");
  }
  if (/不是没机会，但眼下未必接得住|不是完全没有机会，但眼下还接不住/u.test(source)) {
    return [conflictLead, "意思不是没戏，而是机会来了以后，你这边、对面那边，或者核心条件那边还未必承得住"].filter(Boolean).join(" ");
  }
  const explicitPlain = inferQuestionSpecificPlainExplanation(question, source);
  if (explicitPlain) {
    return [conflictLead, explicitPlain].filter(Boolean).join(" ");
  }
  if (keyPoint || signal) {
    return [conflictLead, "这卦重点不是空谈好坏，而是先把最卡的那一层和最先起变化的那一侧看明白"].filter(Boolean).join(" ");
  }
  return conflictLead || "";
}

function inferQuestionSpecificPlainExplanation(question = "", source = "") {
  const q = String(question || "");
  const text = String(source || "");
  if (!q || !text) return "";
  const subject = extractQuestionSubject(q);
  if (!subject) return "";

  if (/^会/u.test(text)) {
    return `意思就是这件事更像会${subject}，不是只有一点风声，而是后面真有可能往这个结果走`;
  }
  if (/^不会/u.test(text)) {
    return `意思就是这件事眼下更像不会${subject}，至少现在还不必把最坏结果先当成已经发生`;
  }
  if (/^能/u.test(text)) {
    return `意思就是这件事更像能${subject}，只是还要把中间那层承接和正式节点走实`;
  }
  if (/^不能/u.test(text)) {
    return `意思就是这件事眼下更像还不能${subject}，最关键那层条件还没有真正站住`;
  }
  if (/^适合/u.test(text)) {
    return `意思就是现在更适合${subject}，但也不是闭眼往前冲，还是要把承接条件先摸实`;
  }
  if (/^不适合/u.test(text)) {
    return `意思就是现在还不适合${subject}，不是永远不行，而是眼下最关键那层还没准备好`;
  }
  return "";
}

function extractQuestionSubject(question = "") {
  const q = String(question || "").trim();
  const patterns = [
    /会不会([^，。？?]+)/u,
    /能不能([^，。？?]+)/u,
    /适不适合([^，。？?]+)/u,
  ];
  for (const pattern of patterns) {
    const match = q.match(pattern);
    if (match?.[1]) {
      return match[1].trim();
    }
  }
  return "";
}

function buildGenericQuestionOutcome(question = "", tendency = "") {
  const q = String(question || "").trim();
  if (!q) return "";
  const subject = extractQuestionSubject(q);
  if (!subject) return "";

  if (/会不会/u.test(q)) {
    return tendency === "偏有利" ? `会${subject}` : `不会${subject}`;
  }
  if (/能不能/u.test(q)) {
    return tendency === "偏有利" ? `能${subject}` : `不能${subject}`;
  }
  if (/适不适合/u.test(q)) {
    return tendency === "偏有利" ? `适合${subject}` : `不适合${subject}`;
  }
  return "";
}

function buildGenericQuestionUnsettledOutcome(question = "") {
  const q = String(question || "").trim();
  if (!q) return "";
  const subject = extractQuestionSubject(q);
  if (!subject) return "";

  if (/会不会/u.test(q)) {
    return `现在还不能直接断成会不会${subject}`;
  }
  if (/能不能/u.test(q)) {
    return `现在还不能直接断成能不能${subject}`;
  }
  if (/适不适合/u.test(q)) {
    return `现在还不能直接断成适不适合${subject}`;
  }
  return "";
}

function inferTimingPlainExplanation({ question = "", conclusion = "", basis = "", outcome = "", timeHint = "", keyPoint = "" } = {}) {
  const source = `${outcome} ${conclusion} ${basis}`.trim();
  if (!source) return "";
  const conflictLead = inferConflictPriorityPlainLead(question, basis, "");
  if (/不会马上获批|短期内还不会获批|眼前不会获批/u.test(source)) {
    return [conflictLead, "意思不是彻底没戏，而是前面的空破、压伏或流程卡点还没解开，眼下还到不了真正批下来那一步"].filter(Boolean).join(" ");
  }
  if (/会获批|见批复/u.test(source) && /还不能把月份坐实|只能先当参考/u.test(source)) {
    return [conflictLead, "意思是后面大方向还有机会，但现在只能先看到一个大概时间窗，不能把某个月说得太死"].filter(Boolean).join(" ");
  }
  if (/更像在.+前后获批|更像在.+前后见结果/u.test(source)) {
    return [conflictLead, "意思是卦里已经露出一个更像落地的时间点，但前面那些过程里的动静不一定就是最后结果"].filter(Boolean).join(" ");
  }
  if (timeHint || keyPoint) {
    return [conflictLead, "时间题要先分清眼前是在走过程，还是已经走到真正落地的时点，不能一见动爻就把月份钉死"].filter(Boolean).join(" ");
  }
  return conflictLead || "";
}

function inferConflictPriorityPlainLead(question = "", basis = "", signal = "") {
  const text = `${basis} ${signal}`.trim();
  if (!text) return "";
  const labels = inferQuestionSceneLabels(question);
  const sideHints = [
    { pattern: /变化会先压到自己这一侧|主导线先压在自己这一侧/u, text: labels.self },
    { pattern: /变化会先从对面、对象或流程端起|主导线先从对面、对象或流程端起/u, text: labels.other },
    { pattern: /主导线直接碰到用神|直接碰到用神|变化会先落到问题核心/u, text: labels.core },
  ];
  const focus = sideHints.find((item) => item.pattern.test(text))?.text || labels.core;

  const gatesMatch = text.match(/总裁决先看：这卦眼下还带\s*([^。；]+?)\s*这些资格层卡点/u);
  if (gatesMatch?.[1]) {
    return `先别急着把眼前动静当成最后结果，先看${focus}这层能不能过 ${gatesMatch[1]} 这道门槛。`;
  }

  if (/总裁决先看/u.test(text) && /主导动线|哪条线真在主导/u.test(text)) {
    return `先别被表面热闹带跑，眼下更该先抓 ${focus} 这条主线，再分它只是走到节点，还是已经往最后落地走。`;
  }

  if (/正式节点|最后落地|受理编号|正式审核|书面口径|拍板节点|明确分工|继续承接|稳定态度/u.test(text)) {
    return `先别把眼前的受理、拍板、安排或继续承接直接当成已经成了，先分清现在只是进了节点，还是已经真往最后落地走。`;
  }

  return "";
}

function inferGeneralKeyPoint(text, basis = "") {
  const value = String(text || "");
  const normalizedBasis = String(basis || "");
  const match = value.match(/关键[^。]+/u);
  if (match) {
    const picked = match[0].trim();
    if (!/卡点处理掉|卡点处理|先抓住类似卦例里反复出现的那层真实卡点/u.test(picked)) {
      return picked;
    }
  }
  const basisDriven = inferGeneralBasisKeyPoint(normalizedBasis);
  if (basisDriven) return basisDriven;
  if (/不能轻判成败/u.test(value)) {
    return "关键先把最明显的卡点处理掉";
  }
  return "";
}

function inferGeneralSignal(text) {
  const value = String(text || "").trim();
  if (!value) return "";
  const sentences = value
    .split(/[。！？!?]/u)
    .map((item) => item.trim())
    .filter(Boolean);
  const picked =
    sentences.find((item) => /主导线直接碰到用神|直接碰到用神|主导线先压在自己这一侧|变化会先压到自己这一侧|主导线先从对面、对象或流程端起|变化会先从对面、对象或流程端起/u.test(item)) ||
    sentences.find((item) => /关键线|先松后紧|先起后挫|接得住|承接条件|口头松动|结果未实/u.test(item)) ||
    sentences.find((item) => /伏神|飞神|旬空|月破|出空|出月|假空/u.test(item)) ||
    sentences.find((item) => /世爻|应爻|六合|六冲|相合|相冲/u.test(item)) ||
    sentences.find((item) => /用神|动爻/u.test(item)) ||
    sentences[0] ||
    "";
  return picked ? `卦上看，${picked}` : "";
}

function inferGeneralBasisKeyPoint(text) {
  const value = String(text || "");
  if (!value) return "";
  if (/主导线直接碰到用神|直接碰到用神|变化会先落到问题核心/u.test(value)) {
    return "关键先看主导线是不是已经直接碰到核心条件";
  }
  if (/主导线先压在自己这一侧|变化会先压到自己这一侧/u.test(value)) {
    return "关键先看是不是自己这边先被主导线压住";
  }
  if (/主导线先从对面、对象或流程端起|变化会先从对面、对象或流程端起/u.test(value)) {
    return "关键先看对面、对象或流程端有没有继续往下承接";
  }
  if (/关键线/u.test(value)) {
    return "关键先抓碰到用神、世应的那条主导线";
  }
  if (/先松后紧|先起后挫|先起动静/u.test(value)) {
    return "关键先防这卦先起后挫，别只看眼前那一下动";
  }
  if (/接得住|承接条件/u.test(value)) {
    return "关键先看机会露出来后，自己和对象接不接得住";
  }
  if (/意向当成立成|结果未必已经坐实|可谈基础/u.test(value)) {
    return "关键先别把能谈当成立成，要先看结果有没有真正坐实";
  }
  if (/伏神|飞神|用神不现/u.test(value)) {
    return "关键先看伏神是暂时未透，还是仍被飞神压住";
  }
  if (/旬空|假空|出空|冲空/u.test(value)) {
    return "关键先分清这层空亡是暂时未实，还是结果真空";
  }
  if (/月破|出月/u.test(value)) {
    return "关键先等出月，再看结果能不能重新坐实";
  }
  if (/世爻|应爻|相冲|六冲/u.test(value)) {
    return "关键先看这层拉扯到底是自己这边先动，还是对面和流程端先起波动";
  }
  if (/用神|动爻/u.test(value)) {
    return "关键先看用神和动爻是不是同向发力";
  }
  return "";
}

function buildDominantMoveGuidance(movingLines = "") {
  const value = typeof movingLines === "string"
    ? String(movingLines || "")
    : String(movingLines?.summary || "");
  const match = value.match(/先看(.+?)这条主导动线/u);
  if (!match) {
    return {
      keyLabel: "",
      keyClause: "",
      meaningClause: "",
    };
  }
  const keyLabel = match[1].trim();
  const hasBackground = Array.isArray(movingLines?.backgroundLabels)
    ? movingLines.backgroundLabels.length > 0
    : /背景波动|跟着起波动/u.test(value);
  const hasBackClash = movingLines?.dominantSignal === "回头克" || /动中带回头克|回头克/u.test(value);
  const targetClause = movingLines?.dominantTarget === "yongshen"
    ? "它直接碰到用神，变化会先落到问题核心"
    : movingLines?.dominantTarget === "shi"
      ? "变化会先压到自己这一侧"
      : movingLines?.dominantTarget === "ying"
        ? "变化会先从对面、对象或流程端起"
        : "";
  return {
    keyLabel,
    keyClause: hasBackClash
      ? hasBackground
        ? `先看${keyLabel}这条主导动线；${targetClause ? `${targetClause}，` : ""}它虽在主结果线上，却动中带回头克，别把其余过程波动和眼前松动一起当成最后结果`
        : `先看${keyLabel}这条主导动线；${targetClause ? `${targetClause}，` : ""}它虽在主结果线上，却动中带回头克，别把眼前松动当成最后结果`
      : movingLines?.dominantSignal === "回头生" || /动化回头生|回头生/u.test(value)
        ? hasBackground
          ? `先看${keyLabel}这条主导动线；${targetClause ? `${targetClause}，` : ""}它虽不是眼前最快的那一下，却动中带回头生，后劲更可能补上，其余过程波动先别当成最后结果`
          : `先看${keyLabel}这条主导动线；${targetClause ? `${targetClause}，` : ""}它动中带回头生，后劲更可能补上`
      : hasBackground
        ? `先看${keyLabel}这条主导动线；${targetClause ? `${targetClause}，` : ""}别把其余过程波动一起当成最后结果`
        : `先看${keyLabel}这条主导动线`,
    meaningClause: hasBackClash
      ? hasBackground
        ? `卦上真正主导结果的是${keyLabel}这一线，${targetClause ? `${targetClause}；` : ""}而且它动中带回头克，眼前先起动静，不等于后面就顺；其余动静更像过程波动，不宜一并当成最后成败。`
        : `卦上真正主导结果的是${keyLabel}这一线，${targetClause ? `${targetClause}；` : ""}而且它动中带回头克，眼前先起动静，不等于后面就顺。`
      : movingLines?.dominantSignal === "回头生" || /动化回头生|回头生/u.test(value)
        ? hasBackground
          ? `卦上真正主导结果的是${keyLabel}这一线，${targetClause ? `${targetClause}；` : ""}而且它动中带回头生，眼前也许不算最快，但后劲更容易补上；其余动静更像过程波动，不宜一并当成最后成败。`
          : `卦上真正主导结果的是${keyLabel}这一线，${targetClause ? `${targetClause}；` : ""}而且它动中带回头生，后劲更容易补上。`
      : hasBackground
        ? `卦上真正主导结果的是${keyLabel}这一线，${targetClause ? `${targetClause}；` : ""}其余动静更像过程波动，不宜一并当成最后成败。`
        : `卦上真正主导结果的是${keyLabel}这一线。${targetClause ? ` ${targetClause}。` : ""}`,
  };
}

function buildDominantMoveFollowthrough(movingLines = "") {
  const target = movingLines?.dominantTarget || "";
  const hasBackClash = movingLines?.dominantSignal === "回头克";
  const hasBackSupport = movingLines?.dominantSignal === "回头生";

  if (target === "yongshen") {
    return {
      actionFocus: hasBackClash
        ? "先盯直接碰到用神的那条主导线，别只看眼前推进，要先补核心承接条件"
        : hasBackSupport
          ? "先盯直接碰到用神的那条主导线，把核心承接条件补稳"
          : "先盯直接碰到用神的那条主导线，把核心承接条件核清",
      criteriaFocus: "判断到底是核心条件先站住了，还是还停在口头和表面推进",
      recheckFocus: "只要直接碰到用神的那条主导线很快转实、并把核心条件带稳",
    };
  }
  if (target === "shi") {
    return {
      actionFocus: hasBackClash
        ? "先盯自己这边的承接、退路和执行动作，别让主导线先把自己这边压垮"
        : hasBackSupport
          ? "先盯自己这边的承接、退路和执行动作，把能接住结果的那层先补上"
          : "先盯自己这边的承接、退路和执行动作",
      criteriaFocus: "看清到底是自己这边先补上了承接，还是还在被动挨压",
      recheckFocus: "只要自己这边原本最薄的承接层很快补上，主导线压身的判断就要往更顺方向回看",
    };
  }
  if (target === "ying") {
    return {
      actionFocus: hasBackClash
        ? "先盯对面、对象或流程端会不会继续往下走，别把一时松口当成最后站队"
        : hasBackSupport
          ? "先盯对面、对象或流程端会不会继续往下走，并把后续承接动作坐实"
          : "先盯对面、对象或流程端会不会继续往下走",
      criteriaFocus: "分清对面或流程端是一时松口，还是已经继续往下承接",
      recheckFocus: "只要对面、对象或流程端很快继续往下承接，不再停在口头或卡在半路",
    };
  }

  return {
    actionFocus: "",
    criteriaFocus: "",
    recheckFocus: "",
  };
}

function inferTimingOutcome(text) {
  const value = String(text || "");
  if (/眼前还不会获批|当下不会获批|短期内还不会获批/u.test(value)) {
    return "这件事眼前不会获批";
  }
  if (/不会马上获批/u.test(value)) {
    return "这件事不会马上获批";
  }
  if (/不会很快获批/u.test(value)) {
    return "这件事不会很快获批";
  }
  if (/会获批/u.test(value)) {
    return "这件事会获批";
  }
  if (/见批复|获批/u.test(value)) {
    return "这件事后面会见批复";
  }
  return "";
}

function inferTimingHint(text) {
  const value = String(text || "");
  const monthMatches = [...value.matchAll(/[子丑寅卯辰巳午未申酉戌亥]月（约\d{4}年\d+月）/gu)].map((match) => match[0]);
  const uniqueMonths = [...new Set(monthMatches)];
  if (uniqueMonths.length >= 2 && /之后|再到|靠近/u.test(value)) {
    return `时间上先看${uniqueMonths[0]}之后，靠近${uniqueMonths[1]}前后。`;
  }
  if (uniqueMonths.length >= 1) {
    if (/只能先当参考|不能直接钉死|还不能把月份坐实/u.test(value)) {
      return `时间上先露出${uniqueMonths[0]}这个时点，但眼下还不能把它钉死。`;
    }
    return `时间上先看${uniqueMonths[0]}前后。`;
  }
  if (/还不能把具体时间坐实|还没把具体月份钉死/u.test(value)) {
    return "时间上眼下还不能把具体月份坐实。";
  }
  return "";
}

function inferTimingKeyPoint(text) {
  const value = String(text || "");
  if (/同时逢旬空与月破/u.test(value)) {
    return "关键在用神同时旬空又月破，先出月，再出空，结果才容易落下。";
  }
  if (/先出月，再出空，最后再看点月/u.test(value)) {
    return "关键在这卦既月破又旬空，要先出月，再出空，最后再把动爻点出的月份当成落地月。";
  }
  if (/先出空，再看点月/u.test(value)) {
    return "关键在这卦先要出空，出空后再看动爻点出的月份能不能坐实。";
  }
  if (/先出月，再看点月/u.test(value)) {
    return "关键在这卦先要出月，出月后再看动爻点出的月份能不能坐实。";
  }
  if (/先冲开飞神，再看点月/u.test(value)) {
    return "关键在飞神还压着结果，先冲开这层阻力，再看动爻点出的月份。";
  }
  if (/先等伏神透出，再看点月/u.test(value)) {
    return "关键在结果还伏着，得先等伏神透出，再看动爻点出的月份。";
  }
  if (/应期要先看解锁，再看点月/u.test(value) || /先看解锁，再看点月/u.test(value)) {
    return "关键在卦里先有点月，但空破或伏神压着结果，得先解锁，再把那个时点当成真正落地月。";
  }
  if (/伏神不透|飞神压伏/u.test(value)) {
    return "关键在用神伏而不透，又被飞神压住，得先把这层阻力冲开。";
  }
  if (/逢旬空/u.test(value)) {
    return "关键在用神逢旬空，要先看冲空或出空，不能把眼前当成结果月。";
  }
  if (/月破/u.test(value)) {
    return "关键在用神月破，当月不主成，要先等出月再看结果。";
  }
  if (/独发动爻/u.test(value) && /回头生/u.test(value)) {
    return "关键在独发动爻点月，又见回头生，所以那个时点更像结果坐实的月份。";
  }
  if (/独发动爻/u.test(value) && /回头克/u.test(value)) {
    return "关键在独发动爻虽然点了时间，但回头克说明先反复后落定。";
  }
  if (/独发动爻/u.test(value)) {
    return "关键在独发动爻先把时间点了出来，应期先顺着这一爻去看。";
  }
  if (/只能先作参考|不能直接钉死/u.test(value)) {
    return "关键在卦里虽露出时点，但硬应期信号还不够，只能先作参考。";
  }
  if (/牵制/u.test(value)) {
    return value;
  }
  return "";
}
