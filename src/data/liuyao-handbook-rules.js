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
  };
}
