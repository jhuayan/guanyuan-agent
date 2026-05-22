import { detectKnowledgeDomains, orderDomains } from "./liuyao-knowledge-cards.js";

export const LIUYAO_CASE_INDEX = [
  {
    id: "case-foundation-mount-before-verdict",
    domains: ["foundation", "examples"],
    title: "装卦一步错后面全偏",
    cue: "排卦顺序、世应、六亲、六神",
    lesson:
      "基础卦例里，装卦顺序一乱，后面取用神、看世应、生克旺衰都会跟着偏；遇到断不稳的卦，常要先回头核装卦而不是急着补解释。",
    source: "六爻装卦断卦手册.md",
    weight: 10,
  },
  {
    id: "case-yongshen-hidden-not-equal-no-result",
    domains: ["yongshen", "examples"],
    title: "用神不现不等于事情没有",
    cue: "用神不现、伏神、飞神",
    lesson:
      "用神类卦例里，用神不现不等于事情无着落，常要先从伏神、飞神关系看真落点；若飞来压伏，事情多是被遮住、拖住，不是彻底没有。",
    source: "六爻装卦断卦手册.md",
    weight: 9,
  },
  {
    id: "case-strength-empty-not-always-empty",
    domains: ["strength", "examples"],
    title: "旺相逢空不一定真空",
    cue: "旬空、旺相、出空",
    lesson:
      "旺衰卦例里，旺相逢空常是假空，眼下未落地但后面一出空就起；休囚逢空才更像真空，所以不能一见空亡就直接断死。",
    source: "王虎应老师问答录.doc",
    weight: 9,
  },
  {
    id: "case-strength-month-break-needs-release",
    domains: ["strength", "timing", "examples"],
    title: "月破先弱后复",
    cue: "月破、出月、逢合",
    lesson:
      "旺衰与应期交叉卦例里，月破之爻当月先弱，不宜当下硬断成事；常要等出月、逢合或得日辰扶起后，力量才重新坐实。",
    source: "王虎应-六爻的技法与运用（整理）.txt",
    weight: 8,
  },
  {
    id: "case-career-move-needs-official-support",
    domains: ["career", "examples"],
    title: "换工作先看官鬼能否承位",
    cue: "跳槽、离职、岗位去留",
    lesson:
      "工作去留类卦例里，常先看官鬼是否得生扶、是否能承接职位责任；世爻再旺，若官鬼空破受制，也多主眼下不宜硬跳。",
    source: "王虎应－六爻卦例说真（整理）.doc",
    weight: 9,
  },
  {
    id: "case-project-blocked-by-peer-friction",
    domains: ["project", "examples"],
    title: "项目合作常卡在兄弟阻力",
    cue: "合作谈判、项目推进、顾虑不明",
    lesson:
      "项目类卦例中，兄弟爻旺动常不只是竞争，也可能是内部意见分叉、资源分利、同层掣肘；先化解阻力再谈成败更准。",
    source: "六爻分类占验技法王虎应.doc",
    weight: 9,
  },
  {
    id: "case-approval-parents-line-documents",
    domains: ["approval", "examples"],
    title: "审批多先卡文书与流程",
    cue: "落户、申报、获批、合同审核",
    lesson:
      "审批文书类卦例里，父母爻空破或伏而不透时，多不是结果绝对不成，而是材料、流程或签批环节先拖住。",
    source: "王虎应-六爻的技法与运用（整理）.txt",
    weight: 9,
  },
  {
    id: "case-wealth-money-not-equal-to-pocket",
    domains: ["wealth", "examples"],
    title: "见财不等于财能落袋",
    cue: "分红、回款、利润、投资收益",
    lesson:
      "财题卦例里，妻财出现只说明钱在场，不等于钱能到手；兄弟旺动、父母牵制或忌神贴财时，多主分钱、卡款、额外成本。",
    source: "六爻分类预测断语（王虎应）.txt",
    weight: 9,
  },
  {
    id: "case-relationship-needs-world-response-balance",
    domains: ["relationship", "examples"],
    title: "感情先看世应有没有坐实",
    cue: "关系推进、复合、对象态度",
    lesson:
      "感情卦例里，世应不只看相生相克，还要看谁旺、谁空、谁主动；世应难承接时，多主态度反复或关系难马上坐实。",
    source: "王虎应老师问答录.doc",
    weight: 9,
  },
  {
    id: "case-relationship-brother-line-disturbs-progress",
    domains: ["relationship", "examples"],
    title: "兄弟爻扰局不止是第三者",
    cue: "暧昧拖延、关系被外缘打断、推进反复",
    lesson:
      "感情卦例里兄弟爻旺动，不一定就是第三者，也可能是朋友、家人、现实安排或别的牵扯在扰局；先分清是什么在插手，比直接断桃花更准。",
    source: "王虎应－六爻卦例说真（整理）.doc",
    weight: 8,
  },
  {
    id: "case-health-split-acute-and-chronic",
    domains: ["health", "examples"],
    title: "健康题先分近病久病",
    cue: "身体恢复、治疗效果、病势转变",
    lesson:
      "疾病卦例里，近病与久病用神侧重点不同；近病重官鬼与子孙，久病更要看元气、空破与回头克，不能混成一条判断。",
    source: "六爻分类占验技法王虎应.doc",
    weight: 8,
  },
  {
    id: "case-health-parents-and-children-lines-split-treatment",
    domains: ["health", "examples"],
    title: "治疗效果要分医嘱与药效",
    cue: "看医生、检查、用药、方案是否见效",
    lesson:
      "治疗类卦例里，父母爻多主检查、医嘱、方案，子孙爻多主缓解与药效；二者不同步时，常见方案已经定下，但身体见效还慢。",
    source: "王虎应-六爻的技法与运用（整理）.txt",
    weight: 8,
  },
  {
    id: "case-travel-return-move-and-direction",
    domains: ["travel", "examples"],
    title: "迁移归期兼看动处与方向",
    cue: "搬迁、归期、出差、城市选择",
    lesson:
      "出行迁移卦例里，既要看何时动，也要看往哪边动更得力；动爻、卦宫方位与世爻生扶，常一起决定结果。",
    source: "王虎应－六爻卦例说真（整理）.doc",
    weight: 8,
  },
  {
    id: "case-travel-delay-shows-as-empty-or-conflict",
    domains: ["travel", "examples"],
    title: "归期拖延常见空冲反复",
    cue: "行程改期、归期不定、调动延后",
    lesson:
      "出行归期卦例里，用神逢空、世应相冲或动而回头克时，常主行程口头有影、实际仍拖；先看何时坐实，再谈准点。",
    source: "王虎应老师问答录.doc",
    weight: 8,
  },
  {
    id: "case-lawsuit-proof-chain-decides",
    domains: ["lawsuit", "examples"],
    title: "官非多看证据与责任链",
    cue: "官司、纠纷、处罚、仲裁",
    lesson:
      "官非卦例里，官鬼不只是压力，也常是规则与责任；父母爻若弱空，证据链不足时，即便自己有理也难立刻占优。",
    source: "王虎应老师问答录.doc",
    weight: 8,
  },
  {
    id: "case-lawsuit-world-response-decides-advantage",
    domains: ["lawsuit", "examples"],
    title: "世应旺衰常定谁更占上风",
    cue: "责任归属、仲裁输赢、谁更有理",
    lesson:
      "官非卦例里，世应谁旺、谁得月日生扶，常决定眼下哪边更占上风；有理无凭与有凭无势，要分开看。",
    source: "六爻分类占验技法王虎应.doc",
    weight: 8,
  },
  {
    id: "case-property-lost-item-needs-object-type",
    domains: ["property", "examples"],
    title: "失物先分物类再断方向",
    cue: "房宅、证件、物品遗失、租售",
    lesson:
      "失物房宅类卦例里，要先分是财物、证件还是杂物，再定妻财、父母或子孙为主；不同物类的找回概率与方向并不一样。",
    source: "王虎应－六爻卦例说真（整理）.doc",
    weight: 8,
  },
  {
    id: "case-property-house-needs-parents-and-palace",
    domains: ["property", "examples"],
    title: "房宅题兼看父母与卦宫",
    cue: "租售、住宅、产权、家宅是否安稳",
    lesson:
      "房宅卦例里只盯父母爻不够，还要看卦宫、世爻和动变方向；父母爻得力但卦宫相冲时，常主能成但住得不安稳。",
    source: "王虎应-六爻的技法与运用（整理）.txt",
    weight: 8,
  },
  {
    id: "case-timing-hard-signals-first",
    domains: ["timing", "examples"],
    title: "应期先看硬信号再报月",
    cue: "几月、何时、多久见结果",
    lesson:
      "应期卦例里，先看出空、出月、独发动爻、伏神透出这些硬信号；没有硬信号时，宁可只给范围，也不应硬钉具体月份。",
    source: "朱辰彬内部讲座六爻实战古筮真诠实战（728页）.pdf",
    weight: 10,
  },
  {
    id: "case-approval-result-follows-document-release",
    domains: ["approval", "timing", "examples"],
    title: "批复常在文书坐实后才真正落地",
    cue: "获批时间、通知节点、手续补齐",
    lesson:
      "审批应期卦例里，先出现口头松动不算真正批下；往往要等父母爻出空、出月或独发动爻点期后，正式批文才算坐实。",
    source: "朱辰彬内部讲座六爻实战古筮真诠实战（728页）.pdf",
    weight: 9,
  },
  {
    id: "case-approval-formal-node-not-final-approval",
    domains: ["approval", "examples"],
    title: "进审核节点不等于最后批复",
    cue: "受理、正式审核、窗口松口、还没批下",
    lesson:
      "审批卦例里，窗口松口、进入受理或正式审核，只说明事情进了节点，不等于已经批下；若父母爻仍受牵制、用神未实，结果常停在流程推进，最后批复还要另看。",
    source: "王虎应老师问答录.doc",
    weight: 10,
  },
  {
    id: "case-examples-confirm-leading-signal-first",
    domains: ["examples"],
    title: "卦例先抓主导信号",
    cue: "伏神、空亡、月破、独发动爻",
    lesson:
      "高价值卦例里，先抓主导信号比先套题型更稳：先分清这卦到底是伏神主导、空亡未实、月破待复，还是动爻点期，再去翻译现实问题，结论更不容易跑偏。",
    source: "王虎应－六爻卦例说真（整理）.doc",
    weight: 9,
  },
  {
    id: "case-examples-contradiction-return-to-yongshen-chain",
    domains: ["examples", "yongshen", "strength"],
    title: "卦例前后打架先回用神生克链",
    cue: "结论冲突、资料互相打架、断语发飘",
    lesson:
      "卦例学习里，一旦不同资料给出的解释互相打架，往往不是先选自己喜欢的说法，而是回到用神、元神、忌神、旺衰和空破这条主链重新核，主链一稳，断语才不飘。",
    source: "古筮真诠.doc",
    weight: 9,
  },
  {
    id: "case-examples-dont-force-lucky-or-bad-sign",
    domains: ["examples", "strength"],
    title: "见一处吉凶不急着定全局",
    cue: "一见吉象就断成、一见凶象就断败",
    lesson:
      "实战卦例里，单见一处生扶或一处受制，都不足以立刻定全局；常要合看世应承接、用神旺衰、动变去处和现实对象，才知道这股信号是主轴还是枝节。",
    source: "朱辰彬内部讲座六爻实战古筮真诠实战（728页）.pdf",
    weight: 8,
  },
  {
    id: "case-examples-bearing-matters-more-than-surface-opportunity",
    domains: ["examples", "career", "project", "approval"],
    title: "有机会不等于接得住",
    cue: "用神得生、世爻受制、世应不承",
    lesson:
      "卦例里常见“机会在，但自己或对象暂时接不住”的局面：用神得生不等于马上落地，若世爻受制、世应不承，先看承接条件能否补上，比急着断成更准。",
    source: "王虎应－六爻卦例说真（整理）.doc",
    weight: 9,
  },
  {
    id: "case-examples-moving-line-back-clash-first-rise-then-stall",
    domains: ["examples", "strength", "timing"],
    title: "动而回头克，多先起后挫",
    cue: "发动、回头克、先松后紧、先动后卡",
    lesson:
      "实战卦例里，动爻看着把事情拎起来，但若化回头克，常主先有动静、后面又被卡住；这种卦不能只看发动那一下，要把后手一起算进结果。",
    source: "王虎应-六爻的技法与运用（整理）.txt",
    weight: 8,
  },
  {
    id: "case-examples-many-moving-lines-prioritize-touching-key-lines",
    domains: ["examples", "foundation", "yongshen"],
    title: "多动爻先看碰关键线者",
    cue: "多动爻、用神、世爻、应爻、谁先断",
    lesson:
      "多动爻卦例里，不是每个动爻都同等重要；先看谁直接碰到用神、世爻、应爻，谁就更可能是主导线，其余多半只作背景和旁证。",
    source: "古筮真诠.doc",
    weight: 8,
  },
  {
    id: "case-examples-world-response-harmony-not-equal-result-settled",
    domains: ["examples", "relationship", "project", "approval"],
    title: "世应能谈不等于结果坐实",
    cue: "世应相生相合、用神空破、口头有戏",
    lesson:
      "卦例里世应相生相合，只说明双方有谈拢或靠近的基础；若用神仍空破、伏而不透，结果往往停在口头或意向，未必已经坐实。",
    source: "朱辰彬内部讲座六爻实战古筮真诠实战（728页）.pdf",
    weight: 8,
  },
  {
    id: "case-wealth-formal-node-not-final-payout",
    domains: ["wealth", "examples"],
    title: "进拍板节点不等于已经兑现",
    cue: "书面口径、拍板、分红要发、还没落袋",
    lesson:
      "财题卦例里，出现书面口径、拍板意向或内部通过，不等于钱已经到手；若妻财仍受兄弟分利、父母手续或兑现条件牵制，结果常停在能谈、能算，未必已经落袋。",
    source: "六爻分类预测断语（王虎应）.txt",
    weight: 10,
  },
  {
    id: "case-project-node-not-final-landing",
    domains: ["project", "relationship", "examples"],
    title: "进承接节点不等于已经落地稳住",
    cue: "明确分工、继续承接、明确安排、还没真正落地",
    lesson:
      "项目与感情卦例里，出现明确分工、继续承接、明确安排或态度松动，只说明事情进了下一节点，不等于已经真正落地或稳住；还要再看资源、责任、现实安排能否持续跟上。",
    source: "王虎应－六爻卦例说真（整理）.doc",
    weight: 10,
  },
  {
    id: "case-career-move-can-succeed-but-not-immediate-resign",
    domains: ["career", "examples"],
    title: "工作能动不等于立刻裸辞",
    cue: "适不适合换工作、现在要不要走",
    lesson:
      "工作卦例里，官鬼有承接而世爻仍被牵制时，多主机会在，但不宜立刻辞；先试探、先谈条件，常比马上动身更贴卦。",
    source: "六爻分类预测断语（王虎应）.txt",
    weight: 8,
  },
];

export function selectCaseIndex({ question = "", type = "", limit = 3 } = {}) {
  const domains = orderDomains(detectKnowledgeDomains({ question, type }));
  const promptText = `${question || ""} ${type || ""}`;
  const prefersExamples = /案例|卦例|实战|断法|怎么裁|如何裁/u.test(promptText);
  const selectionOrder = orderCaseSelectionDomains(domains, promptText);
  const related = LIUYAO_CASE_INDEX.filter((entry) =>
    entry.domains.some((domain) => domains.includes(domain)),
  ).sort((a, b) => b.weight - a.weight || a.title.localeCompare(b.title, "zh-Hans-CN"));

  const chosen = [];
  const coveredDomains = new Set();

  for (const domain of selectionOrder) {
    const first = related.find(
      (entry) => entry.domains.includes(domain) && !chosen.some((picked) => picked.id === entry.id),
    );
    if (first && chosen.length < limit) {
      chosen.push(first);
      for (const item of first.domains) coveredDomains.add(item);
    }
  }

  for (const entry of related) {
    if (chosen.length >= limit) break;
    if (!chosen.some((picked) => picked.id === entry.id)) chosen.push(entry);
  }

  if (prefersExamples && domains.includes("examples")) {
    const exampleEntries = related.filter((entry) => entry.domains.includes("examples"));
    const selectedExampleCount = chosen.filter((entry) => entry.domains.includes("examples")).length;
    if (selectedExampleCount < Math.min(2, limit)) {
      for (const entry of exampleEntries) {
        if (chosen.length >= limit && chosen.filter((item) => item.domains.includes("examples")).length >= 2) break;
        if (chosen.some((picked) => picked.id === entry.id)) continue;
        const replaceIndex = chosen.findIndex((item) => !item.domains.includes("examples"));
        if (replaceIndex >= 0) {
          chosen.splice(replaceIndex, 1, entry);
        } else if (chosen.length < limit) {
          chosen.push(entry);
        }
        if (chosen.filter((item) => item.domains.includes("examples")).length >= Math.min(2, limit)) break;
      }
    }
  }

  return chosen;
}

export function summarizeCaseIndex(entries = []) {
  return entries.map((entry) => ({
    id: entry.id,
    title: entry.title,
    cue: entry.cue,
    lesson: entry.lesson,
    source: entry.source,
    domains: entry.domains,
  }));
}

export function deriveCaseRules({ question = "", type = "", limit = 3 } = {}) {
  return selectCaseIndex({ question, type, limit }).map((entry) => ({
    id: `rule-${entry.id}`,
    domain: primaryRuleDomain(entry.domains),
    title: entry.title,
    rule: normalizeCaseLesson(entry.lesson),
    cue: entry.cue,
    source: entry.source,
  }));
}

export function summarizeCaseRules(rules = []) {
  return rules.map((rule) => ({
    id: rule.id,
    domain: rule.domain,
    title: rule.title,
    rule: rule.rule,
  }));
}

export function summarizeCaseCoverage(entries = LIUYAO_CASE_INDEX) {
  const coverage = new Map();
  for (const entry of entries) {
    for (const domain of entry.domains) {
      if (!coverage.has(domain)) coverage.set(domain, { domain, count: 0, titles: [] });
      const current = coverage.get(domain);
      current.count += 1;
      current.titles.push(entry.title);
    }
  }
  return Array.from(coverage.values()).sort(
    (a, b) => b.count - a.count || a.domain.localeCompare(b.domain, "zh-Hans-CN"),
  );
}

function primaryRuleDomain(domains = []) {
  return domains.find((domain) => !["examples"].includes(domain)) || domains[0] || "examples";
}

function orderCaseSelectionDomains(domains = [], text = "") {
  const prefersExamples = /案例|卦例|实战|断法|怎么裁|如何裁/u.test(text);
  const specialty = domains.filter((domain) => !["foundation", "yongshen", "strength", "timing", "examples"].includes(domain));
  const timing = domains.filter((domain) => domain === "timing");
  const base = domains.filter((domain) => ["foundation", "yongshen", "strength"].includes(domain));
  const examples = domains.filter((domain) => domain === "examples");
  return prefersExamples ? [...examples, ...specialty, ...timing, ...base] : [...specialty, ...timing, ...base, ...examples];
}

function normalizeCaseLesson(lesson = "") {
  return String(lesson || "")
    .replace(/^.+?里，/u, "")
    .replace(/^.+?中，/u, "")
    .replace(/\s+/g, " ")
    .trim();
}
