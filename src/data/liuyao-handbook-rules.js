export const LIUYAO_HANDBOOK_RULES = {
  source: "六爻装卦断卦手册",
  version: "2026-04-30",
  positioning: "面向六爻装卦、断卦的顺序化实操规则表。",
  casting: {
    principle: "一事一卦，从下往上记录六次摇卦结果。",
    lineOrder: ["初爻", "二爻", "三爻", "四爻", "五爻", "上爻"],
    abnormalRestart: [
      "钱币滑落地下",
      "被杂物绊住无法看清",
      "记录顺序混乱",
    ],
    timeNotes: [
      "23-24时按次日子时取日辰",
      "海外起卦先换算北京时间",
    ],
    coinMapping: [
      { yangFaces: 3, label: "老阳", line: "yang", moving: true, changedTo: "少阴" },
      { yangFaces: 0, label: "老阴", line: "yin", moving: true, changedTo: "少阳" },
      { yangFaces: 1, label: "少阳", line: "yang", moving: false, changedTo: "" },
      { yangFaces: 2, label: "少阴", line: "yin", moving: false, changedTo: "" },
    ],
  },
  bagua: {
    trigrams: [
      { name: "乾", symbol: "☰", element: "金", mnemonic: "干三连" },
      { name: "坤", symbol: "☷", element: "土", mnemonic: "坤六断" },
      { name: "震", symbol: "☳", element: "木", mnemonic: "震仰盂" },
      { name: "艮", symbol: "☶", element: "土", mnemonic: "艮覆碗" },
      { name: "离", symbol: "☲", element: "火", mnemonic: "离中虚" },
      { name: "坎", symbol: "☵", element: "水", mnemonic: "坎中满" },
      { name: "兑", symbol: "☱", element: "金", mnemonic: "兑上缺" },
      { name: "巽", symbol: "☴", element: "木", mnemonic: "巽下断" },
    ],
  },
  workflow: [
    "摇卦并判定六爻阴阳与动静",
    "确认主卦、变卦、上下卦",
    "查卦宫并安世应",
    "纳甲装地支与五行",
    "按主卦卦宫五行装六亲",
    "按日干安六神",
    "取用神，再看元神、忌神、仇神",
    "综合日月、旬空、月破、动变判断旺衰",
    "最后才判断吉凶与应期",
  ],
  sixKin: [
    { relation: "同我", sixKin: "兄弟", meaning: "同类、竞争者、朋友" },
    { relation: "生我", sixKin: "父母", meaning: "长辈、文书、房屋、庇护" },
    { relation: "克我", sixKin: "官鬼", meaning: "上司、官府、疾病、灾祸" },
    { relation: "我生", sixKin: "子孙", meaning: "下属、晚辈、药、福神" },
    { relation: "我克", sixKin: "妻财", meaning: "钱财、妻子、物资" },
  ],
  yongshenByTopic: [
    { topic: "自身运气、出行吉凶、比赛我方胜负", yongshen: "世爻" },
    { topic: "邻居、合作伙伴、陌生人、比赛对方", yongshen: "应爻" },
    { topic: "父母、长辈、文书、契约、房屋、车船", yongshen: "父母爻" },
    { topic: "妻子、女友、财运、买卖、失物(钱)", yongshen: "妻财爻" },
    { topic: "丈夫、工作、升官、官司、疾病", yongshen: "官鬼爻" },
    { topic: "子女、晚辈、动物、医生、药品", yongshen: "子孙爻" },
    { topic: "兄弟、姐妹、朋友、同事", yongshen: "兄弟爻" },
  ],
  yongshenSelection: {
    duplicatePriority: [
      "发动之爻优先",
      "临旬空/月破之爻",
      "逢冲/逢合之爻",
      "临世应之爻",
      "离世应近的爻",
    ],
    missingYongshen: [
      "卦中不用神时，到本宫首卦找伏神",
      "伏神旺相且得生扶为可用",
      "伏神休囚受克且无元神则不利",
    ],
  },
  relationshipRoles: [
    {
      role: "元神",
      definition: "生用神的爻",
      favorable: ["旺相", "发动", "化进", "回头生", "得日月生扶"],
      unfavorable: ["休囚安静", "空破", "化退", "化绝", "入墓", "被合住"],
    },
    {
      role: "忌神",
      definition: "克用神的爻",
      favorable: ["休囚安静", "空破", "化退", "化绝", "入墓"],
      unfavorable: ["旺相", "发动", "化进", "回头生", "得日月生扶"],
    },
    {
      role: "仇神",
      definition: "生忌神、克元神的爻",
      favorable: ["安静", "休囚", "空破"],
      unfavorable: ["旺相发动"],
    },
  ],
  strengthSignals: {
    monthBuild: [
      "月建掌一月之权，以节令为界",
      "月建生扶爻则旺，克冲爻则休囚",
      "月破之爻当月无力，出月可恢复",
    ],
    dayBuild: [
      "日辰四时俱旺，可生克所有爻",
      "静爻旺相被日冲为暗动",
      "静爻休囚被日冲为日破",
      "动爻旺相被日冲仍可视作暗动",
      "动爻休囚被日冲为日破",
    ],
    xunkong: [
      "旺相逢空为假空，出空可发力",
      "休囚逢空为真空，实际无力",
      "近病逢空偏吉，久病逢空偏凶",
    ],
    movingLine: [
      "动化回头生、化进神为增强",
      "动化回头克、化退神、化绝、化破为减弱",
      "动化墓视为中性，不单独定吉凶",
    ],
  },
  judgmentFrame: [
    "用神旺相 + 元神有力 + 忌神受制 -> 吉",
    "用神休囚 + 元神无力 + 忌神旺动 -> 凶",
    "用神过旺也要防物极必反，需遇克或入墓方吉",
  ],
  sixKinHoldingWorld: [
    { sixKin: "子孙持世", favorable: ["生意", "出行", "消灾"], unfavorable: ["升学", "官职", "女命婚姻"] },
    { sixKin: "兄弟持世", favorable: ["买房", "获奖", "文书"], unfavorable: ["财运", "失物"] },
    { sixKin: "父母持世", favorable: ["升学", "文书", "长辈"], unfavorable: ["子女", "生育"] },
    { sixKin: "妻财持世", favorable: ["财运", "男命婚姻", "失物"], unfavorable: ["文书", "父母缘分"] },
    { sixKin: "官鬼持世", favorable: ["官职", "升迁", "女命婚姻"], unfavorable: ["疾病", "兄弟安危"] },
  ],
  scenarioRules: [
    {
      topic: "疾病",
      rules: [
        "近病逢空或六冲偏吉，逢合或六合偏凶",
        "久病逢空、六冲、用神受克偏凶，逢合或六合反偏吉",
      ],
    },
    {
      topic: "婚姻",
      rules: [
        "用神旺相生合世爻偏吉",
        "用神克世或生应偏凶",
        "世应相生合易成，相克易散",
        "六合卦偏稳，六冲卦偏不和",
      ],
    },
    {
      topic: "考试",
      rules: [
        "官鬼与父母旺相并生合世爻偏吉",
        "子孙发动克官鬼偏凶",
      ],
    },
    {
      topic: "财运",
      rules: [
        "妻财旺相、应爻生世偏有利",
        "兄弟发动、忌神克用神偏破财",
        "子孙旺相常示财源长久",
      ],
    },
    {
      topic: "出行/行人",
      rules: [
        "子孙持世、世爻旺相偏平安",
        "官鬼克世、世爻入墓偏有灾",
        "行人用神克世或动而克世偏归家快",
        "行人生世或安静偏归期晚",
      ],
    },
  ],
  responseTiming: [
    "用神安静 -> 看用神地支对应时间或冲用神时间",
    "用神发动 -> 看用神地支对应时间或合用神时间",
    "月破 -> 看合用神时间或出月",
    "旬空 -> 看出空时间或冲空时间",
    "入墓 -> 看冲墓或冲用神时间",
    "伏藏 -> 看用神地支对应时间或冲飞神时间",
    "独发卦 -> 看动爻地支时间",
    "独静卦 -> 看独静爻地支时间",
  ],
  timingPriorityLadder: [
    "先分这次要断的是“进入正式节点”还是“最终落地”，两者不可混成同一个月份。",
    "应期先看硬信号：出空、出月、冲开飞神、伏神透出、冲墓；硬信号不到位时，不把点月直接当最终月份。",
    "若同时见飞神压伏、伏神不现、月破、旬空，优先级依次多作：先冲开飞神，再等伏神透出，再看出月、出空，最后才看点月。",
    "独发动爻点期时，若又见回头生，多作节点后继续坐实时点；若见回头克，多作先起波动、后面反复，不直接当最终落地月。",
    "多动爻并见时，不把几条动线平均当时间点；先看谁碰到用神、世爻、应爻，谁更像主时点，其余多作过程波动。",
    "只有点月、没有解锁与坐实信号时，只能先报“有转机或有节点”，不能硬报“最后结果就在某月”。",
  ],
  conflictPriorityLadder: [
    "多信号打架时，先分有没有资格谈结果：用神不现、伏神未透、飞神压伏、旬空未出、月破未复、日破未解，这些锁未解前，不把眼前松动直接当结果。",
    "资格层未过时，先回用神主链：先看用神与元神、忌神、仇神，再看世应、动爻，不拿热闹信号压过主链。",
    "资格层过后，再分谁在主导：先看碰到用神的动线，其次看直压世爻、直起于应爻的动线，其余多作背景波动。",
    "主导线定出后，再分这次是在报口头松动、阶段推进、正式节点，还是最终落地，不把节点月、松口、受理、安排直接并成最后成局。",
    "只有资格层、主导层、阶段层都理顺后，才看应期；应期仍按先解锁、后点月处理，不能让时间点反过来抢结果判断。",
    "若主导线带回头克、兄弟阻隔、世应不承，即便世应用神看似可谈，也先按先起后挫、防中途反复来裁。",
  ],
  stageProgression: [
    "先分口头松动、阶段推进、正式节点、最终落地，不把其中任何一层混成最后结果。",
    "用神空破、伏藏、被飞神压住时，多主事情仍停在口头或阶段性推进，尚未真正进节点。",
    "父母文书、流程承接、明确分工、稳定安排先被坐实，多主事情先走进正式节点，不等于结果已经落地。",
    "动化回头生、元神接续、世应用神同向，多主节点之后还能继续坐实；动化回头克、兄弟阻隔、世应不承，多主进节点后又反复。",
    "断结果时要把“先有节点”与“最后落地”分开报，不可把松口、受理、拍板、安排直接当成最终成局。",
  ],
};

export function findPreferredYongshen(topic = "") {
  const text = String(topic || "");
  if (/城市|目的地|去哪个|去哪|何处|方位/.test(text)) return "应爻";
  if (/创业|分红|财运|收入|买卖|奖金|失物|钱/.test(text)) return "妻财爻";
  if (/积分落户|考试|成绩|证书|文书|合同|房屋|车/.test(text)) return "父母爻";
  if (/项目|工作|升职|官司|疾病|老师/.test(text)) return "官鬼爻";
  if (/孩子|子女|医生|药|宠物/.test(text)) return "子孙爻";
  if (/朋友|同事|兄弟|姐妹/.test(text)) return "兄弟爻";
  if (/合作方|对方|对象|伴侣|邻居/.test(text)) return "应爻";
  return "世爻";
}

export function summarizeHandbookRuleSignals() {
  return {
    workflow: LIUYAO_HANDBOOK_RULES.workflow,
    yongshenTopics: LIUYAO_HANDBOOK_RULES.yongshenByTopic.length,
    scenarioTopics: LIUYAO_HANDBOOK_RULES.scenarioRules.length,
    timingRules: LIUYAO_HANDBOOK_RULES.responseTiming.length,
    timingPriorityRules: LIUYAO_HANDBOOK_RULES.timingPriorityLadder.length,
    conflictPriorityRules: LIUYAO_HANDBOOK_RULES.conflictPriorityLadder.length,
    stageRules: LIUYAO_HANDBOOK_RULES.stageProgression.length,
  };
}

export function findTimingPriorityFocus(topic = "") {
  const text = String(topic || "");
  const base = {
    hardSignals: ["出空", "出月", "冲开飞神", "伏神透出", "冲墓"],
    unlockOrder: ["冲开飞神", "伏神透出", "出月", "出空", "最后再看点月"],
    pointMonthRule: "先解锁，再点月；未解锁前，点月多只是转机或节点，不轻认成最终月份。",
    multiMoveRule: "多动爻先分主时点与背景波动，碰到用神、世应者优先。",
    stageRule: "先分进入正式节点还是最终落地，不把两个阶段并成一个月份。",
  };

  if (/审批|获批|批复|落户|申报|合同|证书|文书|考试/u.test(text)) {
    return {
      domain: "approval",
      formalStage: "进入正式审核、受理编号或文书流程坐实",
      finalStage: "最后批复真正下来",
      ...base,
    };
  }
  if (/财|分红|回款|收入|买卖|奖金|投资/u.test(text)) {
    return {
      domain: "wealth",
      formalStage: "进入书面口径、拍板或兑现流程节点",
      finalStage: "真正兑现落袋",
      ...base,
    };
  }
  if (/项目|合作|谈判|签约|老师|教练式|客户|工作|换工作|跳槽|岗位/u.test(text)) {
    return {
      domain: "project",
      formalStage: "进入明确分工、继续承接或岗位流程节点",
      finalStage: "真正落地成局",
      ...base,
    };
  }
  if (/感情|关系|对象|婚|复合|伴侣/u.test(text)) {
    return {
      domain: "relationship",
      formalStage: "进入明确安排、稳定态度或现实承接节点",
      finalStage: "真正稳住关系",
      ...base,
    };
  }
  if (/病|健康|治疗|身体|手术|用药/u.test(text)) {
    return {
      domain: "health",
      formalStage: "进入方案、检查或治疗执行节点",
      finalStage: "身体反应真正见效并稳定",
      ...base,
    };
  }
  if (/出行|归期|行程|搬迁|搬家|调动|城市|去哪|方向/u.test(text)) {
    return {
      domain: "travel",
      formalStage: "进入时间、方向或承接安排节点",
      finalStage: "真正动身或真正落位",
      ...base,
    };
  }
  return {
    domain: "general",
    formalStage: "进入正式节点",
    finalStage: "最后结果真正落地",
    ...base,
  };
}

export function findStageProgressionFocus(topic = "") {
  const text = String(topic || "");
  if (/审批|获批|批复|落户|申报|合同|证书|文书|考试/u.test(text)) {
    return {
      domain: "approval",
      formalStage: "正式审核、受理编号或文书流程坐实",
      finalStage: "最后批复真正下来",
      rules: LIUYAO_HANDBOOK_RULES.stageProgression.slice(),
    };
  }
  if (/财|分红|回款|收入|买卖|奖金|投资/u.test(text)) {
    return {
      domain: "wealth",
      formalStage: "书面口径、拍板节点或兑现流程坐实",
      finalStage: "真正兑现落袋",
      rules: LIUYAO_HANDBOOK_RULES.stageProgression.slice(),
    };
  }
  if (/项目|合作|谈判|签约|老师|教练式|客户|工作|换工作|跳槽|岗位/u.test(text)) {
    return {
      domain: "project",
      formalStage: "明确分工、继续承接或岗位流程坐实",
      finalStage: "真正落地成局",
      rules: LIUYAO_HANDBOOK_RULES.stageProgression.slice(),
    };
  }
  if (/感情|关系|对象|婚|复合|伴侣/u.test(text)) {
    return {
      domain: "relationship",
      formalStage: "明确安排、稳定态度或现实承接坐实",
      finalStage: "真正稳住关系",
      rules: LIUYAO_HANDBOOK_RULES.stageProgression.slice(),
    };
  }
  if (/病|健康|治疗|身体|手术|用药/u.test(text)) {
    return {
      domain: "health",
      formalStage: "方案、检查或治疗执行坐实",
      finalStage: "身体反应真正见效并稳定",
      rules: LIUYAO_HANDBOOK_RULES.stageProgression.slice(),
    };
  }
  if (/出行|归期|行程|搬迁|搬家|调动|城市|去哪|方向/u.test(text)) {
    return {
      domain: "travel",
      formalStage: "时间、方向或承接安排坐实",
      finalStage: "真正动身或真正落位",
      rules: LIUYAO_HANDBOOK_RULES.stageProgression.slice(),
    };
  }
  return {
    domain: "general",
    formalStage: "正式节点被坐实",
    finalStage: "最后结果真正落地",
    rules: LIUYAO_HANDBOOK_RULES.stageProgression.slice(),
  };
}

export function findConflictPriorityFocus(topic = "") {
  const text = String(topic || "");
  const base = {
    gates: [
      "用神不现/伏神未透",
      "飞神压伏",
      "旬空未出",
      "月破未复",
      "日破未解",
    ],
    dominantOrder: [
      "先看碰用神的动线",
      "再看直压世爻的动线",
      "再看从应爻/流程端起的动线",
      "最后再看背景波动",
    ],
    stageOrder: [
      "先分口头松动",
      "再分阶段推进",
      "再分正式节点",
      "最后分最终落地",
    ],
    timingOrder: "资格层、主导层、阶段层都理顺后，再按先解锁后点月判断应期。",
    rules: LIUYAO_HANDBOOK_RULES.conflictPriorityLadder.slice(),
  };

  if (/审批|获批|批复|落户|申报|合同|证书|文书|考试/u.test(text)) {
    return {
      domain: "approval",
      coreAxis: "先看父母文书与用神主链能不能站住，再看流程端是否继续承接。",
      stageAxis: "先分受理/正式审核，再分最后批复。",
      ...base,
    };
  }
  if (/财|分红|回款|收入|买卖|奖金|投资/u.test(text)) {
    return {
      domain: "wealth",
      coreAxis: "先看财爻主链和兑现条件，再看拍板口径能不能继续坐实。",
      stageAxis: "先分书面口径/拍板节点，再分真正兑现落袋。",
      ...base,
    };
  }
  if (/项目|合作|谈判|签约|老师|教练式|客户|工作|换工作|跳槽|岗位/u.test(text)) {
    return {
      domain: "project",
      coreAxis: "先看用神主链和承接条件，再看谁在主导结果线，谁只是过程波动。",
      stageAxis: "先分明确分工/继续承接，再分真正落地成局。",
      ...base,
    };
  }
  if (/感情|关系|对象|婚|复合|伴侣/u.test(text)) {
    return {
      domain: "relationship",
      coreAxis: "先看世应用神能不能坐实，再分对方松口、现实安排和真正稳住关系。",
      stageAxis: "先分态度松动/明确安排，再分真正稳住。",
      ...base,
    };
  }
  if (/出行|归期|行程|搬迁|搬家|调动|城市|去哪|方向/u.test(text)) {
    return {
      domain: "travel",
      coreAxis: "先看时间、方向和承接安排这条主链，再分谁在主导推进或拖延。",
      stageAxis: "先分时间/方向安排，再分真正动身或真正落位。",
      ...base,
    };
  }
  return {
    domain: "general",
    coreAxis: "先回用神主链，再分主导线和背景波动。",
    stageAxis: "先分阶段推进，再分最终落地。",
    ...base,
  };
}
