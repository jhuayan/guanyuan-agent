import { deriveCaseRules, selectCaseIndex } from "../data/liuyao-case-index.js";
import { findConflictPriorityFocus, findStageProgressionFocus, findTimingPriorityFocus } from "../data/liuyao-handbook-rules.js";
import { branchPairRelation } from "./liuyao-mounting.js";

export function buildStructuredJudgment({ mounting, question = "", type = "" } = {}) {
  const rows = mounting?.primary?.rows || [];
  const chosenIndex = mounting?.yongshenSelection?.chosenIndex ?? -1;
  const chosenRow = chosenIndex >= 0 ? rows[chosenIndex] : null;
  const hiddenYongshenRow = mounting?.yongshenSelection?.hiddenCandidate
    ? rows[mounting.yongshenSelection.hiddenCandidate.index] || null
    : null;
  const shiRow = rows.find((row) => row.isShi) || null;
  const yingRow = rows.find((row) => row.isYing) || null;
  const movingRows = rows.filter((row) => row.moving);
  const yuanshenRows = rows.filter((row) => row.roleTag === "元神");
  const jishenRows = rows.filter((row) => row.roleTag === "忌神");
  const choushenRows = rows.filter((row) => row.roleTag === "仇神");

  const supports = [];
  const constraints = [];
  let score = 0;

  if (chosenRow) {
    const chosenSignals = rowSignals(chosenRow, mounting?.preferredYongshen || "用神");
    supports.push(...chosenSignals.supports);
    constraints.push(...chosenSignals.constraints);
    score += chosenSignals.score;
  }
  if (!chosenRow && mounting?.yongshenSelection?.chosenSource === "伏神" && mounting?.yongshenSelection?.hiddenCandidate) {
    const hiddenSignal = hiddenYongshenSignals(mounting.yongshenSelection.hiddenCandidate, hiddenYongshenRow, mounting?.preferredYongshen || "用神");
    supports.push(...hiddenSignal.supports);
    constraints.push(...hiddenSignal.constraints);
    score += hiddenSignal.score;
  }

  for (const row of yuanshenRows.slice(0, 2)) {
    const signal = helperSignals(row, "元神", 1);
    supports.push(...signal.supports);
    constraints.push(...signal.constraints);
    score += signal.score;
  }

  for (const row of jishenRows.slice(0, 2)) {
    const signal = helperSignals(row, "忌神", -1);
    supports.push(...signal.supports);
    constraints.push(...signal.constraints);
    score += signal.score;
  }

  for (const row of choushenRows.slice(0, 2)) {
    const signal = helperSignals(row, "仇神", -1);
    supports.push(...signal.supports);
    constraints.push(...signal.constraints);
    score += signal.score;
  }

  const shiYing = buildShiYingRelation(shiRow, yingRow);
  score += shiYing.score;
  if (shiYing.score > 0) supports.push(shiYing.summary);
  if (shiYing.score < 0) constraints.push(shiYing.summary);

  const movingLines = buildMovingLineFocus({
    movingRows,
    chosenRow,
    hiddenYongshenRow,
    shiRow,
    yingRow,
  });
  if (movingLines.score > 0) supports.push(movingLines.summary);
  if (movingLines.score < 0) constraints.push(movingLines.summary);
  score += movingLines.score;

  const pairSignals = buildPairSignals({
    chosenRow,
    hiddenYongshenRow,
    shiRow,
    yingRow,
    movingRows,
  });
  supports.push(...pairSignals.supports);
  constraints.push(...pairSignals.constraints);
  score += pairSignals.score;

  const caseSignals = buildCaseSignals({ question, type, chosenRow, hiddenYongshenRow });
  const caseRuleSignals = buildCaseRuleSignals({
    question,
    type,
    mounting,
    chosenRow,
    hiddenYongshenRow,
    movingRows,
  });
  const stageProgression = buildStageProgression({
    question,
    type,
    chosenRow,
    hiddenYongshenRow,
    movingLines,
    caseRuleSignals,
    supports,
    constraints,
  });
  supports.push(...stageProgression.supports);
  constraints.push(...stageProgression.constraints);
  score += stageProgression.score;
  const timingProgression = buildTimingProgression({
    question,
    type,
    mounting,
    chosenRow,
    hiddenYongshenRow,
    movingRows,
  });
  supports.push(...timingProgression.supports);
  constraints.push(...timingProgression.constraints);
  score += timingProgression.score;
  const conflictPriority = buildConflictPriority({
    question,
    type,
    chosenRow,
    hiddenYongshenRow,
    shiRow,
    yingRow,
    movingLines,
    pairSignals,
    stageProgression,
    timingProgression,
  });
  supports.push(...conflictPriority.supports);
  constraints.push(...conflictPriority.constraints);
  score += conflictPriority.score;
  supports.push(...caseRuleSignals.supports);
  constraints.push(...caseRuleSignals.constraints);
  score += caseRuleSignals.score;

  const prioritizedSupports = prioritizeJudgmentTexts(supports, {
    priorityTexts: caseRuleSignals.supports,
    secondaryTexts: caseSignals.entries.map((entry) => entry.title),
  });
  const prioritizedConstraints = prioritizeJudgmentTexts(constraints, {
    priorityTexts: caseRuleSignals.constraints,
    secondaryTexts: caseSignals.entries.map((entry) => entry.title),
  });
  const tendency = buildTendency(score, question, type, chosenRow || hiddenYongshenRow, {
    caseRuleSignals,
    caseSignals,
    supports: prioritizedSupports,
    constraints: prioritizedConstraints,
  });

  return {
    yongshen: {
      preferred: mounting?.preferredYongshen || "",
      label: chosenRow
        ? formatRowLabel(chosenRow)
        : mounting?.yongshenSelection?.chosenLabel || mounting?.preferredYongshen || "待定",
      state: judgeState(scoreFromRow(chosenRow || hiddenYongshenRow)),
      summary: chosenRow
        ? `先取${mounting?.preferredYongshen || "用神"}，落在${formatRowLabel(chosenRow)}，${summarizeRowState(chosenRow)}`
        : mounting?.yongshenSelection?.chosenSource === "伏神" && mounting?.yongshenSelection?.hiddenCandidate
          ? `卦中${mounting?.preferredYongshen || "用神"}不现，改从本宫首卦取伏神，落在${formatHiddenLabel(mounting.yongshenSelection.hiddenCandidate)}，先看它能不能透出。`
          : "用神暂未稳定落位。",
    },
    shiYing: {
      relation: shiYing.relation,
      summary: shiYing.summary,
    },
    movingLines: {
      labels: movingRows.map((row) => formatRowLabel(row)),
      dominantLabel: movingLines.dominantLabel || "",
      backgroundLabels: movingLines.backgroundLabels || [],
      dominantSignal: movingLines.dominantSignal || "",
      dominantTarget: movingLines.dominantTarget || "",
      summary: movingLines.summary,
    },
    supports: prioritizedSupports.slice(0, 4),
    constraints: prioritizedConstraints.slice(0, 4),
    pairSignals: {
      summary: pairSignals.summary,
      shiYingPair: pairSignals.shiYingPair,
      yongshenPair: pairSignals.yongshenPair,
    },
    conflictPriority,
    timingProgression,
    stageProgression,
    caseSignals,
    caseRuleSignals,
    tendency,
  };
}

function buildConflictPriority({
  question = "",
  type = "",
  chosenRow = null,
  hiddenYongshenRow = null,
  shiRow = null,
  yingRow = null,
  movingLines = null,
  pairSignals = null,
  stageProgression = null,
  timingProgression = null,
} = {}) {
  const focus = findConflictPriorityFocus(`${question || ""} ${type || ""}`);
  const row = chosenRow || hiddenYongshenRow;
  const gates = [];
  if (!chosenRow && hiddenYongshenRow) gates.push("用神仍伏");
  if (row?.isXunkong) gates.push("旬空未出");
  if (row?.monthBroken) gates.push("月破未复");
  if (row?.dayBroken) gates.push("日破未解");
  if ((pairSignals?.summary || "").includes("飞神")) gates.push("飞神压伏");

  const dominantAxis =
    movingLines?.dominantTarget === "yongshen"
      ? "先看碰用神的主导动线"
      : movingLines?.dominantTarget === "shi"
        ? "先看直压自己这一侧的主导动线"
        : movingLines?.dominantTarget === "ying"
          ? "先看从对面/流程端起的主导动线"
          : movingLines?.dominantLabel
            ? `先看 ${movingLines.dominantLabel} 这条主导动线`
            : "先回用神主链，再分主导动线";

  const stageAxis = stageProgression?.currentState || "节点与落地仍在拉扯";
  const timingAxis = timingProgression?.currentLocks?.length
    ? `应期还要先${timingProgression.currentLocks.join("、再")}，最后再看点月。`
    : timingProgression?.summary || "应期要放到资格层、主导层和阶段层都理顺后再谈。";

  const supports = [];
  const constraints = [];
  let score = 0;

  if (gates.length) {
    constraints.push(`总裁决规则提示：当前先别急着谈最后结果，得先处理${gates.join("、")}这些资格层卡点。`);
    score -= 1;
  } else {
    supports.push("总裁决规则提示：资格层眼下不算最硬的卡点，可以先顺着主导线和阶段层往下断。");
  }

  if (movingLines?.dominantSignal === "回头克") {
    constraints.push("总裁决规则提示：主导线自带回头克时，先按先起后挫裁，不让眼前动静抢掉总判断。");
    score -= 1;
  } else if (movingLines?.dominantSignal === "回头生") {
    supports.push("总裁决规则提示：主导线带回头生时，先看节点后能不能继续坐实，不急着把第一步当终局。");
    score += 1;
  }

  if (stageProgression?.currentState === "已进正式节点，待最终落地") {
    supports.push("总裁决规则提示：这卦更像已经过了“能不能谈”的门槛，下一层重点是看能不能真正落地。");
    score += 1;
  } else if (stageProgression?.currentState === "尚停在口头或阶段推进前") {
    constraints.push("总裁决规则提示：这卦当前更该先分有没有进节点，不宜抢着断最后成败。");
    score -= 1;
  }

  const summary = gates.length
    ? `总裁决顺序：先处理${gates.join("、")}这些资格层卡点，再按“${dominantAxis} -> ${stageAxis} -> ${timingAxis}”往下断。`
    : `总裁决顺序：先顺“${dominantAxis}”，再分“${stageAxis}”，最后再看应期。${timingAxis}`;

  return {
    domain: focus.domain,
    gates,
    dominantAxis,
    stageAxis,
    timingAxis,
    summary,
    coreAxis: focus.coreAxis,
    stageRule: focus.stageAxis,
    dominantOrder: focus.dominantOrder,
    supports,
    constraints,
    score,
  };
}

function buildTimingProgression({
  question = "",
  type = "",
  mounting = null,
  chosenRow = null,
  hiddenYongshenRow = null,
  movingRows = [],
} = {}) {
  const q = `${question || ""} ${type || ""}`;
  const asksTiming = /几月|几月份|什么时候|何时|多久|应期|获批|审批|批复|落地|归期/u.test(q);
  const focus = findTimingPriorityFocus(q);
  const row = chosenRow || hiddenYongshenRow;
  const primaryRows = mounting?.primary?.rows || [];
  const hiddenBlocked = primaryRows.some((item) => item.hiddenSpiritRelation === "飞来克伏");
  const locks = [];
  if (hiddenBlocked) locks.push("冲开飞神");
  if (!chosenRow && hiddenYongshenRow) locks.push("伏神透出");
  if (row?.monthBroken) locks.push("出月");
  if (row?.isXunkong) locks.push("出空");

  const keyMove = pickTimingPriorityMove({
    movingRows,
    chosenRow,
    hiddenCandidate: hiddenYongshenRow,
    shiRow: primaryRows.find((item) => item.isShi) || null,
    yingRow: primaryRows.find((item) => item.isYing) || null,
  });
  const pointMonthState = keyMove
    ? keyMove.transformEffect === "回头生"
      ? "点月更像节点后继续坐实时点"
      : keyMove.transformEffect === "回头克"
        ? "点月更像先起波动、后面反复"
        : "点月可作主时点参考"
    : "暂无独立点月主线";

  const summary = locks.length
    ? `应期判断：先分「${focus.formalStage}」和「${focus.finalStage}」，眼前要先${locks.join("、再")}，最后再看点月。`
    : `应期判断：先分「${focus.formalStage}」和「${focus.finalStage}」，当前可先把动线点出的时点当参考，但仍要防把节点月直接听成最终落地月。`;

  const supports = [];
  const constraints = [];
  let score = 0;

  if (asksTiming) {
    constraints.push(`手册规则提示：${focus.stageRule}`);
    constraints.push(`手册规则提示：${focus.pointMonthRule}`);
    if (locks.length) {
      constraints.push(`手册规则提示：这次应期要先${locks.join("、再")}，最后再看点月。`);
      score -= 1;
    } else {
      supports.push(`手册规则提示：当前硬信号不算冲突，点月可以先作参考，但仍要分清正式节点和最终落地。`);
    }
    if (movingRows.length >= 2) {
      constraints.push(`手册规则提示：${focus.multiMoveRule}`);
    }
    if (keyMove && keyMove.transformEffect === "回头生") {
      supports.push("手册规则提示：关键动线若带回头生，多主节点后还能继续坐实。");
      score += 1;
    }
    if (keyMove && keyMove.transformEffect === "回头克") {
      constraints.push("手册规则提示：关键动线若带回头克，多主先有时间点、后面又反复，不把该月直接认成最终月。");
      score -= 1;
    }
  }

  return {
    domain: focus.domain,
    formalStage: focus.formalStage,
    finalStage: focus.finalStage,
    hardSignals: focus.hardSignals,
    unlockOrder: focus.unlockOrder,
    currentLocks: locks,
    pointMonthState,
    summary: asksTiming ? summary : "",
    supports,
    constraints,
    score: asksTiming ? score : 0,
  };
}

function buildStageProgression({
  question = "",
  type = "",
  chosenRow = null,
  hiddenYongshenRow = null,
  movingLines = null,
  caseRuleSignals = null,
  supports = [],
  constraints = [],
} = {}) {
  const focus = findStageProgressionFocus(`${question || ""} ${type || ""}`);
  const row = chosenRow || hiddenYongshenRow;
  if (!focus || focus.domain === "general" && !question && !type) {
    return {
      domain: focus?.domain || "general",
      formalStage: focus?.formalStage || "正式节点被坐实",
      finalStage: focus?.finalStage || "最后结果真正落地",
      currentState: "",
      summary: "",
      supports: [],
      constraints: [],
      score: 0,
    };
  }

  const hardLocks = [];
  if (!chosenRow && hiddenYongshenRow) hardLocks.push("用神仍伏");
  if (row?.isXunkong) hardLocks.push("旬空未出");
  if (row?.monthBroken) hardLocks.push("月破未复");
  if (row?.dayBroken) hardLocks.push("日破未解");
  if (movingLines?.dominantSignal === "回头克") hardLocks.push("主导线回头克");

  const continuingSignals = [];
  if (movingLines?.dominantSignal === "回头生") continuingSignals.push("主导线回头生");
  if (Array.isArray(supports) && supports.some((item) => /用神生世|应生世|承接机会/.test(item))) {
    continuingSignals.push("承接链条仍在");
  }
  if (Array.isArray(caseRuleSignals?.supports) && caseRuleSignals.supports.some((item) => /继续坐实|最终落地/.test(item))) {
    continuingSignals.push("案例规则也偏向继续坐实");
  }

  let currentState = "";
  let summary = "";
  let score = 0;
  const stageSupports = [];
  const stageConstraints = [];

  if (hardLocks.length >= 2) {
    currentState = "尚停在口头或阶段推进前";
    summary = `阶段判断：这件事眼下更像还停在口头松动或阶段推进前，离「${focus.formalStage}」还有锁没解开。`;
    stageConstraints.push(`阶段规则提示：${hardLocks.join("、")}时，多主事情还没真正走进「${focus.formalStage}」。`);
    score -= 2;
  } else if (hardLocks.length === 1) {
    currentState = "已见节点前信号，但未进正式节点";
    summary = `阶段判断：这件事眼下已见推进信号，但更像还没真正走进「${focus.formalStage}」，先别把这一步当成最后成局。`;
    stageConstraints.push(`阶段规则提示：当前仍有「${hardLocks[0]}」这层卡点，常主先有推进，不等于正式节点已坐实。`);
    score -= 1;
  } else if (continuingSignals.length >= 1) {
    currentState = "已进正式节点，待最终落地";
    summary = `阶段判断：这件事更像已经走进「${focus.formalStage}」，但还要继续看会不会真正走到「${focus.finalStage}」。`;
    stageSupports.push(`阶段规则提示：${continuingSignals.join("、")}时，多主事情先走进正式节点，再看后续能不能继续坐实。`);
    score += 1;
  } else {
    currentState = "节点与落地仍在拉扯";
    summary = `阶段判断：这件事眼下更像在「${focus.formalStage}」和「${focus.finalStage}」之间拉扯，不能把眼前热度直接听成最后结果。`;
    stageConstraints.push("阶段规则提示：先分清是口头松动、正式节点，还是最终落地，不要把中间层直接当成最后结果。");
  }

  return {
    domain: focus.domain,
    formalStage: focus.formalStage,
    finalStage: focus.finalStage,
    currentState,
    summary,
    supports: stageSupports,
    constraints: stageConstraints,
    score,
  };
}

function buildCaseSignals({ question = "", type = "", chosenRow = null, hiddenYongshenRow = null } = {}) {
  const entries = selectCaseIndex({ question, type, limit: 2 });
  if (!entries.length) {
    return {
      entries: [],
      summary: "",
    };
  }

  const row = chosenRow || hiddenYongshenRow;
  const anchor = row ? formatRowLabel(row) : "这次用神落点";
  const lessons = entries.map((entry) => ({
    id: entry.id,
    title: entry.title,
    lesson: entry.lesson,
    domains: entry.domains,
    source: entry.source,
  }));
  const summary = lessons
    .slice(0, 2)
    .map((item, index) =>
      index === 0
        ? `类似卦例里常见 ${item.title}，放回这次卦里，要特别盯住 ${anchor} 这一层信号。`
        : `再参照 ${item.title} 这类经验，这次不要只看表面松动，更要看真正能不能坐实。`
    )
    .join(" ");

  return {
    entries: lessons,
    summary,
  };
}

function buildCaseRuleSignals({
  question = "",
  type = "",
  mounting = null,
  chosenRow = null,
  hiddenYongshenRow = null,
  movingRows = [],
} = {}) {
  const rules = deriveCaseRules({ question, type, limit: 5 });
  const supports = [];
  const constraints = [];
  let score = 0;
  const primaryRows = mounting?.primary?.rows || [];
  const brotherRows = primaryRows.filter((row) => row.sixKin === "兄弟");
  const parentRows = primaryRows.filter((row) => row.sixKin === "父母");
  const childRows = primaryRows.filter((row) => row.sixKin === "子孙");
  const visibleYongshen = chosenRow || hiddenYongshenRow;
  const shiRow = primaryRows.find((row) => row.isShi) || null;
  const yingRow = primaryRows.find((row) => row.isYing) || null;
  const favorableShiYing = shiRow && yingRow
    ? ["比和", "被生"].includes(elementRelation(shiRow.branchElement, yingRow.branchElement))
        || branchPairRelation(shiRow.branch, yingRow.branch) === "六合"
    : false;
  const unfavorableShiState = shiRow
    ? shiRow.isXunkong
      || shiRow.monthBroken
      || shiRow.dayBroken
      || ["克", "受制"].includes(shiRow.monthState)
      || ["克", "受制"].includes(shiRow.dayState)
    : false;
  const q = `${question || ""} ${type || ""}`;
  const hasRule = (domain) => rules.some((rule) => rule.domain === domain);
  const hasRuleTitle = (pattern) => rules.some((rule) => pattern.test(rule.title));
  const hasTimingQuestion = /几月|几月份|什么时候|何时|多久|应期|获批|审批|批复|落地/u.test(q);

  if (hasRule("foundation")) {
    if (
      mounting?.yongshenSelection?.chosenSource === "伏神" ||
      (mounting?.yongshenSelection?.appearingCount || 0) > 1 ||
      movingRows.length >= 2
    ) {
      constraints.push("案例规则提示：这卦层次不止一层，先把世应、用神和动变盘稳，再顺着往下断，不宜跳过装卦直接贴题意。");
    } else {
      supports.push("案例规则提示：先把世应、用神和动爻盘稳，再往下断，往往比先翻题意更贴卦。");
    }
  }

  if (hasRule("yongshen")) {
    if (mounting?.yongshenSelection?.chosenSource === "伏神") {
      constraints.push("案例规则提示：用神不现时，先看伏神与飞神关系，眼前更像被遮住、被拖住，而不是直接没有。");
      score -= 1;
    } else if ((mounting?.yongshenSelection?.appearingCount || 0) > 1) {
      supports.push("案例规则提示：用神两现要先择一而断，不宜把几处同类信号并在一起下结论。");
    }
  }

  if (hasRule("strength") && visibleYongshen) {
    const monthOrDaySupports = ["生", "比和"].includes(visibleYongshen.monthState) || ["生", "比和"].includes(visibleYongshen.dayState);
    if (visibleYongshen.isXunkong && monthOrDaySupports) {
      supports.push(`案例规则提示：${formatRowLabel(visibleYongshen)}虽逢旬空，但旺相有根，先按假空看，不宜眼下就断死。`);
      score += 1;
    }
    if (visibleYongshen.monthBroken) {
      constraints.push(`案例规则提示：${formatRowLabel(visibleYongshen)}逢月破时先弱，常要等出月、逢合或再得扶后，事情才重新坐实。`);
      score -= 1;
    }
  }

  if ((hasRule("timing") || hasTimingQuestion) && visibleYongshen) {
    if (visibleYongshen.isXunkong) {
      constraints.push(`案例规则提示：应期先看${formatRowLabel(visibleYongshen)}何时出空、冲空，未出空前不宜把时间断得太死。`);
    }
    if (visibleYongshen.monthBroken) {
      constraints.push(`案例规则提示：应期若落在月破上，先看出月再坐实，不宜把当月直接当成最后结果点。`);
    }
    if (movingRows.length === 1) {
      supports.push(`案例规则提示：这卦独发动在${formatRowLabel(movingRows[0])}，应期可先拿它的地支时点作主参考。`);
      score += 1;
    }
    if (
      movingRows.length === 1
      && (
        visibleYongshen.isXunkong
        || visibleYongshen.monthBroken
        || mounting?.yongshenSelection?.chosenSource === "伏神"
        || primaryRows.some((row) => row.hiddenSpiritRelation === "飞来克伏")
      )
    ) {
      const priorityText = buildTimingPriorityText({
        isVoid: visibleYongshen.isXunkong,
        isMonthBroken: visibleYongshen.monthBroken,
        isHidden: mounting?.yongshenSelection?.chosenSource === "伏神",
        hiddenBlocked: primaryRows.some((row) => row.hiddenSpiritRelation === "飞来克伏"),
      });
      constraints.push(`案例规则提示：虽然独发动爻先点出时点，但${priorityText}`);
      score -= 1;
    }
    if (movingRows.length >= 2) {
      const timingKeyRow = pickTimingPriorityRow({ movingRows, chosenRow, hiddenYongshenRow, shiRow, yingRow });
      if (timingKeyRow) {
        const backgroundHint = describeTimingPriorityRows({ movingRows, keyRow: timingKeyRow });
        supports.push(`案例规则提示：应期遇多动爻时，先看 ${formatRowLabel(timingKeyRow)} 这条关键动线。${backgroundHint || "其余动爻多作背景摇动。"} `);
        if (
          visibleYongshen.isXunkong
          || visibleYongshen.monthBroken
          || mounting?.yongshenSelection?.chosenSource === "伏神"
          || primaryRows.some((row) => row.hiddenSpiritRelation === "飞来克伏")
        ) {
          const priorityText = buildTimingPriorityText({
            isVoid: visibleYongshen.isXunkong,
            isMonthBroken: visibleYongshen.monthBroken,
            isHidden: mounting?.yongshenSelection?.chosenSource === "伏神",
            hiddenBlocked: primaryRows.some((row) => row.hiddenSpiritRelation === "飞来克伏"),
            pointedTarget: `${formatRowLabel(timingKeyRow)}这条关键动线点出的时点`,
          });
          constraints.push(`案例规则提示：这卦虽然不止一条动线，但${priorityText}`);
          score -= 1;
        }
      } else {
        constraints.push("案例规则提示：这卦应期不止一条动线，不能把几处动爻并排当时间点，要先分主次。");
      }
    }
  }

  if (/感情|关系|对象|复合|婚姻|暧昧/u.test(q)) {
    const activeBrother = brotherRows.find((row) => row.moving || row.hiddenMoving);
    if (activeBrother) {
      constraints.push(`案例规则提示：兄弟爻在 ${formatRowLabel(activeBrother)} 发力时，先别急着只断第三者，更要分清现实扰局来自谁。`);
    } else {
      supports.push("案例规则提示：感情题先看世应能不能坐实，再区分外缘扰局和彼此态度。");
    }
  }

  if (/健康|病|治疗|身体|恢复|检查/u.test(q)) {
    const parentActive = parentRows.find((row) => row.moving || row.hiddenMoving || row.isShi);
    const childActive = childRows.find((row) => row.moving || row.hiddenMoving);
    if (parentActive && !childActive) {
      constraints.push(`案例规则提示：父母爻 ${formatRowLabel(parentActive)} 先起作用时，常主方案或检查先定，不等于身体马上见效。`);
    } else if (parentActive && childActive) {
      supports.push(`案例规则提示：父母爻 ${formatRowLabel(parentActive)} 与子孙爻 ${formatRowLabel(childActive)} 都有信号时，要把方案落定和效果显现分层判断。`);
    }
  }

  if (/搬家|迁移|出行|归期|调动|回去|去哪里|方向/u.test(q)) {
    const activeMove = movingRows[0] || chosenRow || hiddenYongshenRow;
    if (activeMove) {
      supports.push(`案例规则提示：迁移出行题常要把时间和方向一起断，当前先盯 ${formatRowLabel(activeMove)} 这一层信号。`);
    }
  }

  if (/官司|诉讼|仲裁|纠纷|处罚|责任/u.test(q)) {
    const parentWeak = parentRows.find((row) => row.isXunkong || row.monthBroken || row.dayBroken);
    if (parentWeak) {
      constraints.push(`案例规则提示：父母爻 ${formatRowLabel(parentWeak)} 带空破时，证据链常站不稳，有理也未必马上占优。`);
      score -= 1;
    } else {
      supports.push("案例规则提示：官非题要把证据链和责任落点摆在前面，别只凭情绪判断输赢。");
    }
  }

  if (/房子|房宅|失物|丢了|找回|租房|买房|产权/u.test(q)) {
    constraints.push("案例规则提示：房宅失物题先分对象物类、方向和房宅承接问题，不能一句笼统吉凶带过。");
  }

  if (
    hasRuleTitle(/有机会不等于接得住/u)
    || hasRuleTitle(/动而回头克/u)
    || hasRuleTitle(/多动爻先看碰关键线者/u)
    || hasRuleTitle(/世应能谈不等于结果坐实/u)
  ) {
    const visibleGettingSupport = visibleYongshen && (
      ["生", "比和"].includes(visibleYongshen.monthState)
      || ["生", "比和"].includes(visibleYongshen.dayState)
      || visibleYongshen.moving
      || visibleYongshen.hiddenMoving
    );
    const visibleStillWeak = visibleYongshen && (
      visibleYongshen.isXunkong
      || visibleYongshen.monthBroken
      || visibleYongshen.dayBroken
      || visibleYongshen.transformEffect === "回头克"
      || ["克", "受制"].includes(visibleYongshen.monthState)
      || ["克", "受制"].includes(visibleYongshen.dayState)
    );
    const keyMovingRow = movingRows.find((row) =>
      (chosenRow && formatRowLabel(row) === formatRowLabel(chosenRow))
      || (shiRow && formatRowLabel(row) === formatRowLabel(shiRow))
      || (yingRow && formatRowLabel(row) === formatRowLabel(yingRow))
    );

    if ((hasRuleTitle(/有机会不等于接得住/u) || hasRule("career") || hasRule("project") || hasRule("approval")) && visibleGettingSupport && (unfavorableShiState || favorableShiYing && visibleStillWeak)) {
      constraints.push("案例规则提示：卦上虽露机会，不等于眼下就接得住；先看自己这一侧和承接条件能不能跟上。");
      score -= 1;
    }

    if ((hasRuleTitle(/动而回头克/u) || hasRule("strength")) && movingRows.some((row) => row.transformEffect === "回头克")) {
      constraints.push("案例规则提示：这卦是动中带回头克，眼前先起动静，不等于后面就顺，常是先松后紧。");
      score -= 2;
    }

    if ((hasRuleTitle(/多动爻先看碰关键线者/u) || hasRule("foundation")) && movingRows.length >= 2) {
      if (keyMovingRow) {
        supports.push(`案例规则提示：多动爻里先看 ${formatRowLabel(keyMovingRow)} 这条关键线，它比其他动爻更能定主导方向。`);
        score += 1;
      } else {
        constraints.push("案例规则提示：这卦多动爻并起，不能平均分力，要先分谁碰关键线、谁只是背景摇动。");
      }
    }

    if ((hasRuleTitle(/世应能谈不等于结果坐实/u) || hasRule("relationship") || hasRule("project") || hasRule("approval")) && favorableShiYing && (isHidden || visibleStillWeak)) {
      constraints.push("案例规则提示：世应虽有可谈基础，但结果未必已经坐实；用神还虚、还破，先别把意向当成立成。");
      score -= 1;
    }
  }

  return {
    entries: rules,
    supports: uniqueTexts(supports).slice(0, 2),
    constraints: uniqueTexts(constraints).slice(0, 2),
    score,
    summary: [...supports, ...constraints].filter(Boolean).join(" "),
  };
}

function hiddenYongshenSignals(hiddenRow, flyingRow, roleLabel) {
  const supports = [];
  const constraints = [];
  let score = 0;
  if (!hiddenRow) return { supports, constraints, score };

  supports.push(`${roleLabel}${formatHiddenLabel(hiddenRow)}不在明处，要先借伏神看底下真实落点。`);
  score -= 1;

  if (hiddenRow.monthState === "生" || hiddenRow.monthState === "比和") {
    supports.push(`${roleLabel}${formatHiddenLabel(hiddenRow)}在本宫首卦中得月建助力，伏而不弱。`);
    score += 2;
  } else if (hiddenRow.monthState === "克" || hiddenRow.monthState === "受制" || hiddenRow.monthBroken) {
    constraints.push(`${roleLabel}${formatHiddenLabel(hiddenRow)}伏而受制，短期更难透出来。`);
    score -= 2;
  }

  if (hiddenRow.dayState === "生" || hiddenRow.dayState === "比和") {
    supports.push(`${roleLabel}${formatHiddenLabel(hiddenRow)}得日辰照应，还有被引出的机会。`);
    score += 1;
  } else if (hiddenRow.dayState === "克" || hiddenRow.dayState === "受制" || hiddenRow.dayClash) {
    constraints.push(`${roleLabel}${formatHiddenLabel(hiddenRow)}受日辰牵制，眼下偏虚。`);
    score -= 1;
  }

  if (hiddenRow.isXunkong) {
    constraints.push(`${roleLabel}${formatHiddenLabel(hiddenRow)}又逢旬空，更像有名无实。`);
    score -= 2;
  }

  if (flyingRow) {
    constraints.push(`飞神落在${formatRowLabel(flyingRow)}，当前要先穿过这层表象才能看到真正落点。`);
    if (flyingRow.hiddenSpiritRelation === "飞来生伏") {
      supports.push(`飞神${formatRowLabel(flyingRow)}生扶伏神，说明暗处还有一层托举。`);
      score += 1;
    } else if (flyingRow.hiddenSpiritRelation === "飞来克伏") {
      constraints.push(`飞神${formatRowLabel(flyingRow)}压着伏神，短期更难直接透出。`);
      score -= 2;
    } else if (flyingRow.hiddenSpiritRelation === "伏去克飞") {
      supports.push(`伏神虽然不显，但有克飞透出的意图。`);
      score += 1;
    }
  }

  return { supports, constraints, score };
}

function rowSignals(row, roleLabel) {
  const supports = [];
  const constraints = [];
  let score = 0;

  if (!row) {
    return { supports, constraints, score };
  }

  if (row.monthBroken) {
    constraints.push(`${roleLabel}${formatRowLabel(row)}逢月破，当月偏弱。`);
    score -= 3;
  }

  if (row.monthState === "生") {
    supports.push(`${roleLabel}${formatRowLabel(row)}得月建生扶。`);
    score += 2;
  } else if (row.monthState === "比和") {
    supports.push(`${roleLabel}${formatRowLabel(row)}与月建比和。`);
    score += 1;
  } else if (row.monthState === "克" || row.monthState === "受制") {
    constraints.push(`${roleLabel}${formatRowLabel(row)}受月建牵制。`);
    score -= 2;
  } else if (row.monthState === "泄") {
    constraints.push(`${roleLabel}${formatRowLabel(row)}被月建泄气。`);
    score -= 1;
  }

  if (row.dayState === "生") {
    supports.push(`${roleLabel}${formatRowLabel(row)}得日辰相生。`);
    score += 2;
  } else if (row.dayState === "比和") {
    supports.push(`${roleLabel}${formatRowLabel(row)}与日辰比和。`);
    score += 1;
  } else if (row.dayState === "克" || row.dayState === "受制") {
    constraints.push(`${roleLabel}${formatRowLabel(row)}受日辰牵制。`);
    score -= 2;
  } else if (row.dayState === "泄") {
    constraints.push(`${roleLabel}${formatRowLabel(row)}被日辰泄气。`);
    score -= 1;
  }

  if (row.moving) {
    supports.push(`${roleLabel}${formatRowLabel(row)}发动，更容易成为判断焦点。`);
    score += 1;
  }
  if (row.hiddenMoving) {
    supports.push(`${roleLabel}${formatRowLabel(row)}被日冲起暗动，暗里会发力。`);
    score += 1;
  }
  if (row.dayBroken) {
    constraints.push(`${roleLabel}${formatRowLabel(row)}被日冲成破，眼下不稳。`);
    score -= 2;
  }
  if (row.isXunkong) {
    constraints.push(`${roleLabel}${formatRowLabel(row)}逢旬空，眼下偏虚。`);
    score -= 3;
  }
  if (row.transformEffect === "回头生") {
    supports.push(`${roleLabel}${formatRowLabel(row)}动化回头生，后劲会被补上。`);
    score += 2;
  } else if (row.transformEffect === "回头克") {
    constraints.push(`${roleLabel}${formatRowLabel(row)}动化回头克，后续容易反受牵制。`);
    score -= 2;
  }
  if (row.advanceRetreat === "进神") {
    supports.push(`${roleLabel}${formatRowLabel(row)}化进神，事情有往前拱的势头。`);
    score += 1;
  } else if (row.advanceRetreat === "退神") {
    constraints.push(`${roleLabel}${formatRowLabel(row)}化退神，事情容易往回缩。`);
    score -= 1;
  }

  return { supports, constraints, score };
}

function helperSignals(row, roleLabel, polarity) {
  const supports = [];
  const constraints = [];
  let score = 0;
  if (!row) return { supports, constraints, score };

  const target = polarity > 0 ? supports : constraints;
  const opposite = polarity > 0 ? constraints : supports;
  const direction = polarity > 0 ? 1 : -1;

  target.push(`${roleLabel}${formatRowLabel(row)}进入判断主线。`);
  score += direction;

  if (row.moving) {
    target.push(`${roleLabel}${formatRowLabel(row)}发动，作用会被放大。`);
    score += direction;
  }
  if (row.hiddenMoving) {
    target.push(`${roleLabel}${formatRowLabel(row)}暗动，作用会慢慢浮出来。`);
    score += direction;
  }
  if (row.monthBroken || row.dayBroken) {
    opposite.push(`${roleLabel}${formatRowLabel(row)}带破，作用难完全坐实。`);
    score -= direction;
  }
  if (row.isXunkong) {
    opposite.push(`${roleLabel}${formatRowLabel(row)}虽有作用，但逢旬空。`);
    score -= direction;
  }
  if (row.monthState === "生" || row.monthState === "比和") {
    target.push(`${roleLabel}${formatRowLabel(row)}受月建推动。`);
    score += direction;
  } else if (row.monthState === "克" || row.monthState === "受制") {
    opposite.push(`${roleLabel}${formatRowLabel(row)}受月建压制。`);
    score -= direction;
  }
  if (row.dayState === "生" || row.dayState === "比和") {
    target.push(`${roleLabel}${formatRowLabel(row)}受日辰推动。`);
    score += direction;
  } else if (row.dayState === "克" || row.dayState === "受制") {
    opposite.push(`${roleLabel}${formatRowLabel(row)}受日辰压制。`);
    score -= direction;
  }

  return { supports, constraints, score };
}

function buildShiYingRelation(shiRow, yingRow) {
  if (!shiRow || !yingRow) {
    return {
      relation: "待定",
      summary: "世应关系暂未稳定落出。",
      score: 0,
    };
  }

  const relation = elementRelation(shiRow.branchElement, yingRow.branchElement);
  if (relation === "生出") {
    return {
      relation: "世生应",
      summary: `世爻${formatRowLabel(shiRow)}生应爻${formatRowLabel(yingRow)}，更像自己主动把力气送出去。`,
      score: -1,
    };
  }
  if (relation === "被生") {
    return {
      relation: "应生世",
      summary: `应爻${formatRowLabel(yingRow)}生世爻${formatRowLabel(shiRow)}，更像外部条件在接应自己。`,
      score: 2,
    };
  }
  if (relation === "克出") {
    return {
      relation: "世克应",
      summary: `世爻${formatRowLabel(shiRow)}克应爻${formatRowLabel(yingRow)}，更像自己要主动压住对象或流程。`,
      score: -1,
    };
  }
  if (relation === "被克") {
    return {
      relation: "应克世",
      summary: `应爻${formatRowLabel(yingRow)}克世爻${formatRowLabel(shiRow)}，更像外部条件对自己有压制。`,
      score: -2,
    };
  }
  return {
    relation: "比和",
    summary: `世爻${formatRowLabel(shiRow)}与应爻${formatRowLabel(yingRow)}比和，双方节奏更像在同一层面上拉扯。`,
    score: 1,
  };
}

function buildMovingLineFocus({ movingRows = [], chosenRow = null, hiddenYongshenRow = null, shiRow = null, yingRow = null } = {}) {
  if (!movingRows.length) {
    return {
      dominantLabel: "",
      backgroundLabels: [],
      dominantSignal: "",
      dominantTarget: "",
      summary: "本卦无动爻，重心更偏整体卦意和用神旺衰。",
      score: 0,
    };
  }

  const focusRow = pickPrimaryMovingRow({ movingRows, chosenRow, hiddenYongshenRow, shiRow, yingRow });
  const backgroundRows = focusRow
    ? movingRows.filter((row) => formatRowLabel(row) !== formatRowLabel(focusRow))
    : movingRows.slice(1);
  const focusLabel = focusRow ? formatRowLabel(focusRow) : formatRowLabel(movingRows[0]);
  const backgroundText = backgroundRows.length
    ? `${backgroundRows.map((row) => formatRowLabel(row)).join("、")}多作背景波动。`
    : "";
  const touchesYongshen = Boolean(
    focusRow && (
      (chosenRow && formatRowLabel(focusRow) === formatRowLabel(chosenRow))
      || (hiddenYongshenRow && formatRowLabel(focusRow) === formatRowLabel(hiddenYongshenRow))
    )
  );
  const touchesShi = Boolean(shiRow && focusRow && formatRowLabel(focusRow) === formatRowLabel(shiRow));
  const touchesYing = Boolean(yingRow && focusRow && formatRowLabel(focusRow) === formatRowLabel(yingRow));
  const dominantTarget = touchesYongshen
    ? "yongshen"
    : touchesShi
      ? "shi"
      : touchesYing
        ? "ying"
        : "other";
  const dominantSignal = focusRow?.transformEffect === "回头克"
    ? "回头克"
    : focusRow?.transformEffect === "回头生"
      ? "回头生"
      : "";
  const recoilWarning = dominantSignal === "回头克"
    ? "不过这条主导线动中带回头克，眼前先起动静，不等于后面就顺。"
    : "";

  if (movingRows.length === 1) {
    return {
      dominantLabel: focusLabel,
      backgroundLabels: [],
      dominantSignal,
      dominantTarget,
      summary: touchesYongshen
        ? `动爻重点落在${focusLabel}，它直接碰到用神，说明变化会很快落到问题核心。${recoilWarning}`
        : `动爻重点落在${focusLabel}，它决定这件事眼下最明显的变化方向。${recoilWarning}`,
      score: touchesYongshen ? 1 : 0,
    };
  }

  return {
    dominantLabel: focusLabel,
    backgroundLabels: backgroundRows.map((row) => formatRowLabel(row)),
    dominantSignal,
    dominantTarget,
    summary: touchesYongshen
      ? `动爻不止一处，先看${focusLabel}这条主导动线；它直接碰到用神，变化会先落到问题核心。${backgroundText}${recoilWarning}`
      : touchesShi
        ? `动爻不止一处，先看${focusLabel}这条主导动线；变化会先压到自己这一侧。${backgroundText}${recoilWarning}`
        : touchesYing
          ? `动爻不止一处，先看${focusLabel}这条主导动线；变化会先从对面、对象或流程端起。${backgroundText}${recoilWarning}`
          : `动爻不止一处，先看${focusLabel}这条主导动线；它更能定这件事眼下的变化方向。${backgroundText}${recoilWarning}`,
    score: touchesYongshen || touchesShi || touchesYing ? 1 : 0,
  };
}

function pickTimingPriorityMove({ movingRows = [], chosenRow = null, hiddenCandidate = null, shiRow = null, yingRow = null } = {}) {
  if (!movingRows.length) return null;
  const visibleYongshen = chosenRow || hiddenCandidate;
  const matches = [
    visibleYongshen ? movingRows.find((row) => formatRowLabel(row) === formatRowLabel(visibleYongshen)) : null,
    shiRow ? movingRows.find((row) => formatRowLabel(row) === formatRowLabel(shiRow)) : null,
    yingRow ? movingRows.find((row) => formatRowLabel(row) === formatRowLabel(yingRow)) : null,
  ].filter(Boolean);

  if (matches.length) return matches[0];
  return movingRows[0];
}

function pickPrimaryMovingRow({ movingRows = [], chosenRow = null, hiddenYongshenRow = null, shiRow = null, yingRow = null } = {}) {
  if (!movingRows.length) return null;
  const visibleYongshen = chosenRow || hiddenYongshenRow;
  const matches = [
    visibleYongshen ? movingRows.find((row) => formatRowLabel(row) === formatRowLabel(visibleYongshen)) : null,
    shiRow ? movingRows.find((row) => formatRowLabel(row) === formatRowLabel(shiRow)) : null,
    yingRow ? movingRows.find((row) => formatRowLabel(row) === formatRowLabel(yingRow)) : null,
  ].filter(Boolean);
  return matches[0] || movingRows[0] || null;
}

function pickTimingPriorityRow({ movingRows = [], chosenRow = null, hiddenYongshenRow = null, shiRow = null, yingRow = null } = {}) {
  return pickPrimaryMovingRow({ movingRows, chosenRow, hiddenYongshenRow, shiRow, yingRow });
}

function describeTimingPriorityRows({ movingRows = [], keyRow = null } = {}) {
  if (!movingRows.length || !keyRow) {
    return "";
  }
  const backgroundRows = movingRows.filter((row) => formatRowLabel(row) !== formatRowLabel(keyRow));
  if (!backgroundRows.length) {
    return "";
  }
  return `${backgroundRows.map((row) => formatRowLabel(row)).join("、")}多作过程波动，不先定最终时点。`;
}

function buildTimingPriorityText({
  isVoid = false,
  isMonthBroken = false,
  isHidden = false,
  hiddenBlocked = false,
  pointedTarget = "独发动爻点出的时点",
} = {}) {
  const steps = [];
  if (hiddenBlocked) {
    steps.push("冲开飞神");
  } else if (isHidden) {
    steps.push("伏神透出");
  }
  if (isMonthBroken) {
    steps.push("出月");
  }
  if (isVoid) {
    steps.push("出空");
  }
  if (!steps.length) {
    return `应期要先看解锁信号，再把${pointedTarget}当作最终落地月。`;
  }
  if (steps.length === 1) {
    return `应期先看${steps[0]}，再把${pointedTarget}当成真正落地月。`;
  }
  return `应期先看${steps[0]}，再${steps.slice(1).join("，再")}，最后才把${pointedTarget}当成落地月。`;
}

function buildPairSignals({ chosenRow, hiddenYongshenRow, shiRow, yingRow, movingRows }) {
  const supports = [];
  const constraints = [];
  let score = 0;
  const visibleYongshen = chosenRow || hiddenYongshenRow;
  const shiYingPair = branchPairRelation(shiRow?.branch, yingRow?.branch);
  const yongshenPair = visibleYongshen ? branchPairRelation(visibleYongshen.branch, shiRow?.branch) : "";
  const yongshenYingPair = visibleYongshen ? branchPairRelation(visibleYongshen.branch, yingRow?.branch) : "";

  if (shiYingPair === "六合") {
    supports.push(`世应地支成六合，事情更容易在关系或流程里谈成。`);
    score += 1;
  } else if (shiYingPair === "六冲") {
    constraints.push(`世应地支相冲，外部对象和自己的节奏容易顶着来。`);
    score -= 2;
  }

  if (visibleYongshen && yongshenPair === "六合" && !visibleYongshen.isShi) {
    supports.push(`用神与世爻有六合，事情更容易和自己真正挂上钩。`);
    score += 1;
  } else if (visibleYongshen && yongshenPair === "六冲" && !visibleYongshen.isShi) {
    constraints.push(`用神与世爻相冲，问的对象和自己的处境容易出现对顶。`);
    score -= 1;
  }

  if (visibleYongshen && yongshenYingPair === "六合" && !visibleYongshen.isYing) {
    supports.push(`用神与应爻相合，结果更容易落到对象或流程承接上。`);
    score += 1;
  } else if (visibleYongshen && yongshenYingPair === "六冲" && !visibleYongshen.isYing) {
    constraints.push(`用神与应爻相冲，对象方或流程环节容易和关键落点顶着来。`);
    score -= 1;
  }

  const movingClashes = movingRows
    .map((row) => ({
      row,
      relation: visibleYongshen ? branchPairRelation(row.branch, visibleYongshen.branch) : "",
      shiRelation: shiRow ? branchPairRelation(row.branch, shiRow.branch) : "",
      yingRelation: yingRow ? branchPairRelation(row.branch, yingRow.branch) : "",
    }))
    .filter((item) => item.relation === "六冲" || item.relation === "六合");
  for (const item of movingClashes.slice(0, 2)) {
    if (item.relation === "六合") {
      supports.push(`动爻${formatRowLabel(item.row)}与关键落点相合，变化里带着承接机会。`);
      score += 1;
    } else {
      constraints.push(`动爻${formatRowLabel(item.row)}与关键落点相冲，变化本身就在撬动结果。`);
      score -= 1;
    }
  }

  for (const item of movingClashes.slice(0, 2)) {
    if (item.shiRelation === "六冲") {
      constraints.push(`动爻${formatRowLabel(item.row)}直冲世爻，变化先压到自己这边。`);
      score -= 1;
    } else if (item.yingRelation === "六冲") {
      constraints.push(`动爻${formatRowLabel(item.row)}直冲应爻，外部对象或流程容易先起波动。`);
      score -= 1;
    }
  }

  const summary = supports.length || constraints.length
    ? [...supports.slice(0, 1), ...constraints.slice(0, 1)].join(" ")
    : "六合六冲关系暂不突出，先以用神旺衰和动爻为主。";

  return {
    supports,
    constraints,
    score,
    summary,
    shiYingPair,
    yongshenPair,
    yongshenYingPair,
  };
}

function buildTendency(score, question, type, chosenRow, context = {}) {
  const level = score >= 3 ? "偏有利" : score <= -3 ? "偏受阻" : "拉扯中";
  const baseSummary =
    level === "偏有利"
      ? `围绕「${question || type || "当前问题"}」，当前更像有承接和推进空间，但仍要盯住关键动爻。`
      : level === "偏受阻"
        ? `围绕「${question || type || "当前问题"}」，当前更像阻力偏重，先处理卡点比急着求结果更重要。`
        : `围绕「${question || type || "当前问题"}」，当前助力和牵制并存，关键要看${chosenRow ? formatRowLabel(chosenRow) : "用神"}后续是得助还是再受制。`;
  const ruleAnchor = summarizeCaseRuleAnchor(context.caseRuleSignals, level);
  const summary = [baseSummary, ruleAnchor].filter(Boolean).join(" ");

  return {
    level,
    score,
    summary,
  };
}

function scoreFromRow(row) {
  if (!row) return 0;
  let score = 0;
  if (row.monthBroken) score -= 3;
  if (row.monthState === "生") score += 2;
  if (row.dayState === "生") score += 2;
  if (row.monthState === "比和") score += 1;
  if (row.dayState === "比和") score += 1;
  if (row.monthState === "克" || row.monthState === "受制") score -= 2;
  if (row.dayState === "克" || row.dayState === "受制") score -= 2;
  if (row.dayBroken) score -= 2;
  if (row.isXunkong) score -= 3;
  if (row.moving) score += 1;
  if (row.hiddenMoving) score += 1;
  if (row.transformEffect === "回头生") score += 2;
  if (row.transformEffect === "回头克") score -= 2;
  if (row.advanceRetreat === "进神") score += 1;
  if (row.advanceRetreat === "退神") score -= 1;
  return score;
}

function judgeState(score) {
  if (score >= 3) return "得力";
  if (score <= -3) return "受阻";
  return "拉扯";
}

function summarizeRowState(row) {
  const parts = [];
  if (row.monthState) parts.push(`月建${row.monthState}`);
  if (row.dayState) parts.push(`日辰${row.dayState}`);
  if (row.isShi) parts.push("临世");
  if (row.isYing) parts.push("临应");
  if (row.moving) parts.push("发动");
  if (row.hiddenMoving) parts.push("暗动");
  if (row.monthBroken) parts.push("月破");
  if (row.dayBroken) parts.push("日破");
  if (row.isXunkong) parts.push("旬空");
  if (row.transformEffect) parts.push(row.transformEffect);
  if (row.advanceRetreat) parts.push(row.advanceRetreat);
  return parts.length ? parts.join("，") : "先看它后续是否得助";
}

function formatRowLabel(row) {
  return `${row.label}${row.sixKin}${row.branch}${row.branchElement}`;
}

function formatHiddenLabel(row) {
  return `${row.label}${row.sixKin}${row.branch}${row.branchElement}`;
}

function uniqueTexts(items) {
  return Array.from(new Set((items || []).filter(Boolean)));
}

function prioritizeJudgmentTexts(items, { priorityTexts = [], secondaryTexts = [] } = {}) {
  const unique = uniqueTexts(items);
  if (!unique.length) return [];

  const prioritySet = new Set(priorityTexts.filter(Boolean));
  return unique
    .map((text, index) => ({
      text,
      index,
      rank:
        prioritySet.has(text) || /^(案例规则提示|总裁决规则提示)[:：]/u.test(text)
          ? 0
          : secondaryTexts.some((hint) => hint && text.includes(hint))
            ? 1
            : 2,
    }))
    .sort((a, b) => a.rank - b.rank || a.index - b.index)
    .map((item) => item.text);
}

function summarizeCaseRuleAnchor(caseRuleSignals = null, level = "") {
  if (!caseRuleSignals) return "";
  const leadConstraint = (caseRuleSignals.constraints || [])[0] || "";
  const leadSupport = (caseRuleSignals.supports || [])[0] || "";

  if ((level === "偏受阻" || level === "拉扯中") && leadConstraint) {
    return `类似卦例反复提醒：${stripCaseRulePrefix(leadConstraint)}`;
  }
  if (level === "偏有利" && leadSupport) {
    return `类似卦例反复提醒：${stripCaseRulePrefix(leadSupport)}`;
  }
  if (leadConstraint || leadSupport) {
    return `类似卦例反复提醒：${stripCaseRulePrefix(leadConstraint || leadSupport)}`;
  }
  return "";
}

function stripCaseRulePrefix(text = "") {
  return String(text || "").replace(/^案例规则提示[:：]/u, "").trim();
}

function elementRelation(from, to) {
  if (!from || !to) return "待定";
  if (from === to) return "比和";
  if (generates(from, to)) return "生出";
  if (generates(to, from)) return "被生";
  if (controls(from, to)) return "克出";
  if (controls(to, from)) return "被克";
  return "待定";
}

function generates(from, to) {
  return (
    (from === "木" && to === "火") ||
    (from === "火" && to === "土") ||
    (from === "土" && to === "金") ||
    (from === "金" && to === "水") ||
    (from === "水" && to === "木")
  );
}

function controls(from, to) {
  return (
    (from === "木" && to === "土") ||
    (from === "土" && to === "水") ||
    (from === "水" && to === "火") ||
    (from === "火" && to === "金") ||
    (from === "金" && to === "木")
  );
}
